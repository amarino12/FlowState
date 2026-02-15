import React, { useState, useEffect, useRef, useCallback } from "react";
import { StyleSheet, View, ScrollView, Alert, Platform, ActivityIndicator } from "react-native";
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

  useEffect(() => {
    appleMusic.checkStatus();
    spotify.checkStatus();
  }, []);

  const handleConnectAppleMusic = async () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    if (appleMusic.state.isConnected) {
      Alert.alert(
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
      Alert.alert(
        "Apple Music Not Configured",
        "Apple Music integration requires MusicKit credentials to be set up on the server. You'll need an Apple Developer account with a MusicKit key.\n\nRequired credentials:\n- Team ID\n- Key ID\n- MusicKit Private Key",
        [{ text: "OK" }]
      );
      return;
    }

    const devToken = await appleMusic.getDeveloperToken();
    if (devToken) {
      Alert.alert(
        "Apple Music Ready",
        "The server is configured for Apple Music. On a real device, MusicKit JS will prompt you to authorize. For now, the integration is ready to accept your Music User Token.",
        [{ text: "OK" }]
      );
    }
  };

  const getAppleMusicDescription = () => {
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
          Alert.alert("Spotify Connected", "Your Spotify account has been connected successfully!");
        } catch (e: any) {
          Alert.alert("Connection Failed", e.message || "Could not connect to Spotify.");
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
      Alert.alert(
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
      Alert.alert(
        "Spotify Not Configured",
        "Spotify integration requires a Spotify Developer app to be set up. You'll need a Spotify Developer account with Client ID and Client Secret.\n\nRequired credentials:\n- Client ID\n- Client Secret",
        [{ text: "OK" }]
      );
      return;
    }

    const authUrl = await spotify.getAuthUrl(spotifyRedirectUri);
    if (!authUrl) {
      Alert.alert("Error", "Could not generate Spotify authorization URL.");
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
      Alert.alert(
        "Sync Complete",
        `Imported ${result.playlistCount} playlist${result.playlistCount !== 1 ? 's' : ''} with ${result.songCount} song${result.songCount !== 1 ? 's' : ''} from Spotify.`
      );
    } catch (e: any) {
      Alert.alert("Sync Failed", e.message || "Could not sync your Spotify library.");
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
    Alert.alert(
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
});
