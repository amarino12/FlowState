import React, { useState, useEffect, useCallback } from "react";
import { StyleSheet, View, ScrollView, Platform, ActivityIndicator, Modal, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RootStackParamList } from "@/navigation/RootStackNavigator";
import Animated, { FadeIn } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";

import { ThemedText } from "@/components/ThemedText";
import { SettingsRow } from "@/components/SettingsRow";
import { useTheme } from "@/hooks/useTheme";
import { useThemeContext } from "@/contexts/ThemeContext";
import { useAuth } from "@/contexts/AuthContext";
import { useAppleMusic } from "@/contexts/AppleMusicContext";
import { useSpotify } from "@/contexts/SpotifyContext";
import { usePlaylists } from "@/contexts/PlaylistContext";
import { getApiUrl } from "@/lib/query-client";
import { Spacing, Colors } from "@/constants/theme";

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

declare global {
  interface Window {
    MusicKit: any;
  }
}

interface ModalButton {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

interface ModalConfig {
  title: string;
  message: string;
  buttons: ModalButton[];
}

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const { theme } = useTheme();
  const { isDark, toggleTheme } = useThemeContext();
  const navigation = useNavigation<NavigationProp>();
  const { logout } = useAuth();
  const appleMusic = useAppleMusic();
  const spotify = useSpotify();
  const { refreshPlaylists } = usePlaylists();

  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isAppleSyncing, setIsAppleSyncing] = useState(false);
  const [isAppleConnecting, setIsAppleConnecting] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalConfig, setModalConfig] = useState<ModalConfig>({
    title: '',
    message: '',
    buttons: [],
  });

  const showModal = useCallback((title: string, message: string, buttons?: ModalButton[]) => {
    setModalConfig({
      title,
      message,
      buttons: buttons || [{ text: 'OK', style: 'default' }],
    });
    setModalVisible(true);
  }, []);

  const handleModalButtonPress = useCallback((button: ModalButton) => {
    setModalVisible(false);
    if (button.onPress) {
      button.onPress();
    }
  }, []);

  useEffect(() => {
    appleMusic.checkStatus();
    spotify.checkStatus();
  }, []);

  const loadMusicKitJS = useCallback((): Promise<void> => {
    return new Promise((resolve, reject) => {
      if (typeof window !== 'undefined' && window.MusicKit && typeof window.MusicKit.configure === 'function') {
        resolve();
        return;
      }

      const onLoaded = () => {
        document.removeEventListener('musickitloaded', onLoaded);
        resolve();
      };

      document.addEventListener('musickitloaded', onLoaded);

      const existingScript = document.querySelector('script[src*="musickit"]');
      if (!existingScript) {
        const script = document.createElement('script');
        script.src = 'https://js-cdn.music.apple.com/musickit/v3/musickit.js';
        script.async = true;
        script.onerror = () => {
          document.removeEventListener('musickitloaded', onLoaded);
          reject(new Error('Failed to load MusicKit JS'));
        };
        document.head.appendChild(script);
      }

      setTimeout(() => {
        document.removeEventListener('musickitloaded', onLoaded);
        if (window.MusicKit && typeof window.MusicKit.configure === 'function') {
          resolve();
        } else {
          reject(new Error('MusicKit JS timed out loading. Please try again.'));
        }
      }, 15000);
    });
  }, []);

  const handleConnectAppleMusic = async () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    if (appleMusic.state.isConnected) {
      showModal(
        "Disconnect Apple Music",
        "This will remove your Apple Music connection. Your local playlists will not be affected.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Disconnect",
            style: "destructive",
            onPress: async () => {
              await appleMusic.disconnect();
            },
          },
        ]
      );
      return;
    }

    if (!appleMusic.state.isConfigured) {
      showModal(
        "Apple Music Not Configured",
        "Apple Music integration requires MusicKit credentials to be set up on the server. You'll need an Apple Developer account with a MusicKit key.\n\nRequired credentials:\n- Team ID\n- Key ID\n- MusicKit Private Key"
      );
      return;
    }

    if (Platform.OS === "web") {
      setIsAppleConnecting(true);
      try {
        const devToken = await appleMusic.getDeveloperToken();
        if (!devToken) {
          setIsAppleConnecting(false);
          showModal("Error", "Could not get Apple Music developer token.");
          return;
        }

        await loadMusicKitJS();

        await window.MusicKit.configure({
          developerToken: devToken,
          app: { name: 'FlowState', build: '1.0.0' },
        });

        const music = window.MusicKit.getInstance();
        const userToken = await music.authorize();
        await appleMusic.connect(userToken);
        setIsAppleConnecting(false);
        showModal("Apple Music Connected", "Your Apple Music account has been connected successfully!");
      } catch (e: any) {
        setIsAppleConnecting(false);
        showModal("Connection Failed", e.message || "Could not connect to Apple Music.");
      }
    } else {
      showModal(
        "Apple Music",
        "Apple Music authorization works best on the web version of FlowState. Please open the app in a web browser to connect your Apple Music account."
      );
    }
  };

  const handleSyncAppleMusic = async () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    setIsAppleSyncing(true);
    try {
      const result = await appleMusic.syncLibrary();
      await refreshPlaylists();
      showModal(
        "Sync Complete",
        `Imported ${result.playlistCount} playlist${result.playlistCount !== 1 ? 's' : ''} with ${result.songCount} song${result.songCount !== 1 ? 's' : ''} from Apple Music.`
      );
    } catch (e: any) {
      showModal("Sync Failed", e.message || "Could not sync your Apple Music library.");
    } finally {
      setIsAppleSyncing(false);
    }
  };

  const getAppleMusicDescription = () => {
    if (isAppleConnecting) return "Connecting...";
    if (appleMusic.state.isConnected) return "Connected";
    if (appleMusic.state.isConfigured) return "Tap to connect";
    return "Credentials needed";
  };

  const getAppleMusicValue = () => {
    if (appleMusic.state.isConnected) return "Connected";
    if (appleMusic.state.isConfigured) return "Ready";
    return "Not configured";
  };

  const spotifyRedirectUri = `${getApiUrl()}api/spotify/callback`.replace(/\/\//g, '/').replace(':/', '://');

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const handleMessage = async (event: MessageEvent) => {
      if (event.data?.type === "spotify-callback" && event.data.code) {
        try {
          await spotify.handleAuthCallback(event.data.code, spotifyRedirectUri);
          showModal("Spotify Connected", "Your Spotify account has been connected successfully!");
        } catch (e: any) {
          showModal("Connection Failed", e.message || "Could not connect to Spotify.");
        }
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [spotifyRedirectUri]);

  const handleConnectSpotify = async () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    if (spotify.state.isConnected) {
      showModal(
        "Disconnect Spotify",
        "This will remove your Spotify connection. Your local playlists will not be affected.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Disconnect",
            style: "destructive",
            onPress: async () => {
              await spotify.disconnect();
            },
          },
        ]
      );
      return;
    }

    if (!spotify.state.isConfigured) {
      showModal(
        "Spotify Not Configured",
        "Spotify integration requires a Spotify Developer app to be set up. You'll need a Spotify Developer account with Client ID and Client Secret.\n\nRequired credentials:\n- Client ID\n- Client Secret"
      );
      return;
    }

    const authUrl = await spotify.getAuthUrl(spotifyRedirectUri);
    if (!authUrl) {
      showModal("Error", "Could not generate Spotify authorization URL.");
      return;
    }

    if (Platform.OS === "web") {
      window.open(authUrl, "spotify-auth", "width=500,height=700,left=200,top=100");
    } else {
      await WebBrowser.openBrowserAsync(authUrl);
    }
  };

  const handleSyncSpotify = async () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    setIsSyncing(true);
    try {
      const result = await spotify.syncLibrary();
      await refreshPlaylists();
      showModal(
        "Sync Complete",
        `Imported ${result.playlistCount} playlist${result.playlistCount !== 1 ? 's' : ''} with ${result.songCount} song${result.songCount !== 1 ? 's' : ''} from Spotify.`
      );
    } catch (e: any) {
      showModal("Sync Failed", e.message || "Could not sync your Spotify library.");
    } finally {
      setIsSyncing(false);
    }
  };

  const getSpotifyDescription = () => {
    if (spotify.state.isConnected) return "Connected";
    if (spotify.state.isConfigured) return "Tap to connect";
    return "Credentials needed";
  };

  const getSpotifyValue = () => {
    if (spotify.state.isConnected) return "Connected";
    if (spotify.state.isConfigured) return "Ready";
    return "Not configured";
  };

  const handleLogout = () => {
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    }
    showModal(
      "Sign Out",
      "Are you sure you want to sign out?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Sign Out",
          style: "destructive",
          onPress: async () => {
            await logout();
          },
        },
      ]
    );
  };

  const getButtonStyle = (button: ModalButton) => {
    if (button.style === 'destructive') {
      return { color: Colors.dark.error };
    }
    if (button.style === 'cancel') {
      return { color: theme.textSecondary };
    }
    return { color: Colors.dark.primary };
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.backgroundRoot }]}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: headerHeight + Spacing.xl,
          paddingBottom: insets.bottom + Spacing.xl,
        },
      ]}
    >
      <Animated.View entering={FadeIn.duration(400)}>
        <ThemedText type="caption" secondary style={styles.sectionLabel}>
          APPEARANCE
        </ThemedText>
        <View style={styles.section}>
          <SettingsRow
            icon={isDark ? "moon" : "sun"}
            label="Dark Mode"
            description={isDark ? "Currently using dark theme" : "Currently using light theme"}
            toggle
            toggleValue={isDark}
            onToggle={toggleTheme}
          />
        </View>

        <ThemedText type="caption" secondary style={styles.sectionLabel}>
          NOTIFICATIONS
        </ThemedText>
        <View style={styles.section}>
          <SettingsRow
            icon="bell"
            label="Push Notifications"
            description="Get notified about new recommendations"
            toggle
            toggleValue={notificationsEnabled}
            onToggle={setNotificationsEnabled}
          />
        </View>

        <ThemedText type="caption" secondary style={styles.sectionLabel}>
          MUSIC SERVICES
        </ThemedText>
        <View style={styles.section}>
          <SettingsRow
            icon="headphones"
            label="Apple Music"
            description={getAppleMusicDescription()}
            onPress={handleConnectAppleMusic}
            value={getAppleMusicValue()}
          />
          {appleMusic.state.isConnected ? (
            <>
              <View style={styles.rowSeparator} />
              <SettingsRow
                icon="refresh-cw"
                label={isAppleSyncing ? "Syncing..." : "Sync Apple Music Library"}
                description={isAppleSyncing ? "Importing playlists and songs" : "Pull playlists, songs, and artwork from Apple Music"}
                onPress={isAppleSyncing ? undefined : handleSyncAppleMusic}
              />
            </>
          ) : null}
          {!appleMusic.state.isConfigured ? (
            <View style={styles.configNote}>
              <ThemedText type="caption" secondary>
                To enable Apple Music, add your MusicKit credentials (Team ID, Key ID, Private Key) to the server environment.
              </ThemedText>
            </View>
          ) : null}
          <View style={styles.rowSeparator} />
          <SettingsRow
            icon="music"
            label="Spotify"
            description={getSpotifyDescription()}
            onPress={handleConnectSpotify}
            value={getSpotifyValue()}
          />
          {spotify.state.isConnected ? (
            <>
              <View style={styles.rowSeparator} />
              <SettingsRow
                icon="refresh-cw"
                label={isSyncing ? "Syncing..." : "Sync Spotify Library"}
                description={isSyncing ? "Importing playlists and songs" : "Pull playlists, songs, and artwork from Spotify"}
                onPress={isSyncing ? undefined : handleSyncSpotify}
              />
            </>
          ) : null}
          {!spotify.state.isConfigured ? (
            <View style={styles.configNote}>
              <ThemedText type="caption" secondary>
                To enable Spotify, add your Spotify Developer credentials (Client ID, Client Secret) to the server environment.
              </ThemedText>
            </View>
          ) : null}
        </View>

        <ThemedText type="caption" secondary style={styles.sectionLabel}>
          ACCOUNT
        </ThemedText>
        <View style={styles.section}>
          <SettingsRow
            icon="user"
            label="Edit Profile"
            onPress={() => navigation.navigate("EditProfile")}
          />
        </View>

        <ThemedText type="caption" secondary style={styles.sectionLabel}>
          DANGER ZONE
        </ThemedText>
        <View style={styles.section}>
          <SettingsRow
            icon="log-out"
            label="Sign Out"
            onPress={handleLogout}
            destructive
          />
        </View>

        <View style={styles.footer}>
          <ThemedText type="caption" secondary style={styles.version}>
            FlowState v1.0.0
          </ThemedText>
        </View>
      </Animated.View>

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setModalVisible(false)}
        >
          <Pressable
            style={[styles.modalContainer, { backgroundColor: theme.backgroundSecondary }]}
            onPress={(e) => e.stopPropagation()}
          >
            <ThemedText type="headline" style={[styles.modalTitle, { color: theme.text }]}>
              {modalConfig.title}
            </ThemedText>
            <ThemedText type="body" style={[styles.modalMessage, { color: theme.textSecondary }]}>
              {modalConfig.message}
            </ThemedText>
            <View style={[styles.modalButtons, { borderTopColor: theme.border }]}>
              {modalConfig.buttons.map((button, index) => (
                <Pressable
                  key={index}
                  style={[
                    styles.modalButton,
                    index > 0 ? { borderLeftWidth: 1, borderLeftColor: theme.border } : null,
                  ]}
                  onPress={() => handleModalButtonPress(button)}
                >
                  <ThemedText
                    type="body"
                    style={[
                      styles.modalButtonText,
                      getButtonStyle(button),
                      button.style === 'cancel' ? { fontWeight: '400' } : { fontWeight: '600' },
                    ]}
                  >
                    {button.text}
                  </ThemedText>
                </Pressable>
              ))}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.lg,
  },
  sectionLabel: {
    marginBottom: Spacing.sm,
    marginLeft: Spacing.xs,
    letterSpacing: 0.5,
  },
  section: {
    marginBottom: Spacing.xl,
  },
  configNote: {
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: 'rgba(168, 85, 247, 0.08)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.2)',
  },
  rowSeparator: {
    height: Spacing.sm,
  },
  footer: {
    alignItems: "center",
    marginTop: Spacing["2xl"],
  },
  version: {
    opacity: 0.5,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  modalContainer: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 14,
    overflow: 'hidden',
  },
  modalTitle: {
    textAlign: 'center',
    paddingTop: Spacing.xl,
    paddingHorizontal: Spacing.lg,
  },
  modalMessage: {
    textAlign: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xl,
    fontSize: 14,
    lineHeight: 20,
  },
  modalButtons: {
    flexDirection: 'row',
    borderTopWidth: 1,
  },
  modalButton: {
    flex: 1,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalButtonText: {
    fontSize: 16,
    textAlign: 'center',
  },
});
