import React, { useState } from "react";
import { StyleSheet, View, ScrollView, Alert } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useNavigation } from "@react-navigation/native";
import Animated, { FadeIn } from "react-native-reanimated";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { SettingsRow } from "@/components/SettingsRow";
import { Button } from "@/components/Button";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/contexts/AuthContext";
import { Spacing, Colors } from "@/constants/theme";

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const { theme } = useTheme();
  const navigation = useNavigation();
  const { logout } = useAuth();

  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [spotifyConnected, setSpotifyConnected] = useState(false);
  const [appleMusicConnected, setAppleMusicConnected] = useState(false);

  const handleConnectSpotify = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSpotifyConnected(!spotifyConnected);
  };

  const handleConnectAppleMusic = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setAppleMusicConnected(!appleMusicConnected);
  };

  const handleLogout = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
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
          CONNECTED SERVICES
        </ThemedText>
        <View style={styles.section}>
          <SettingsRow
            icon="music"
            label="Spotify"
            description={spotifyConnected ? "Connected" : "Tap to connect"}
            onPress={handleConnectSpotify}
            value={spotifyConnected ? "Connected" : ""}
          />
          <View style={styles.rowSeparator} />
          <SettingsRow
            icon="headphones"
            label="Apple Music"
            description={appleMusicConnected ? "Connected" : "Tap to connect"}
            onPress={handleConnectAppleMusic}
            value={appleMusicConnected ? "Connected" : ""}
          />
        </View>

        <ThemedText type="caption" secondary style={styles.sectionLabel}>
          ACCOUNT
        </ThemedText>
        <View style={styles.section}>
          <SettingsRow
            icon="user"
            label="Edit Profile"
            onPress={() => {}}
          />
          <View style={styles.rowSeparator} />
          <SettingsRow
            icon="shield"
            label="Privacy"
            onPress={() => {}}
          />
          <View style={styles.rowSeparator} />
          <SettingsRow
            icon="help-circle"
            label="Help & Support"
            onPress={() => {}}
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
