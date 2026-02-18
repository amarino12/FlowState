import React from "react";
import { StyleSheet, View, Image, ScrollView, Pressable, Alert, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import Animated, { FadeInUp, useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";

import { ThemedText } from "@/components/ThemedText";
import { StatCard } from "@/components/StatCard";
import { Card } from "@/components/Card";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/contexts/AuthContext";
import { usePlaylists } from "@/contexts/PlaylistContext";
import { Spacing, BorderRadius, Gradients } from "@/constants/theme";
import { RootStackParamList } from "@/navigation/RootStackNavigator";

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const tabBarHeight = useBottomTabBarHeight();
  const { theme, isDark } = useTheme();
  const navigation = useNavigation<NavigationProp>();
  const { user, isGuest, logout } = useAuth();
  const { playlists, shuffleHistory } = usePlaylists();

  const avatarScale = useSharedValue(1);

  const avatarAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: avatarScale.value }],
  }));

  const handleAvatarPressIn = () => {
    avatarScale.value = withSpring(0.95, { damping: 15, stiffness: 150 });
  };

  const handleAvatarPressOut = () => {
    avatarScale.value = withSpring(1, { damping: 15, stiffness: 150 });
  };

  const handleAvatarPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigation.navigate("EditProfile");
  };

  const handleSettingsPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigation.navigate("Settings");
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

  const totalSongs = playlists.reduce((acc, p) => acc + p.songs.length, 0);
  const favoriteArtists = getFavoriteArtists(playlists);

  const gradientColors = isDark ? Gradients.heroDark : Gradients.heroLight;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.backgroundRoot }]}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: headerHeight + Spacing.xl,
          paddingBottom: tabBarHeight + Spacing.xl,
        },
      ]}
      scrollIndicatorInsets={{ bottom: insets.bottom }}
    >
      <View style={styles.gradientWrapper}>
        <LinearGradient
          colors={[...gradientColors]}
          style={styles.gradientBackdrop}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        />
      </View>

      <Animated.View entering={FadeInUp.duration(400)} style={styles.profileSection}>
        <AnimatedPressable
          onPress={handleAvatarPress}
          onPressIn={handleAvatarPressIn}
          onPressOut={handleAvatarPressOut}
          style={[styles.avatarContainer, avatarAnimatedStyle]}
        >
          <View style={[styles.avatarRing, { borderColor: theme.primary }]}>
            <Image
              source={
                user?.avatarUrl
                  ? { uri: user.avatarUrl }
                  : require("../../assets/images/default-avatar.png")
              }
              style={styles.avatar}
            />
          </View>
          <View style={[styles.editBadge, { backgroundColor: theme.primary }]}>
            <Feather name="edit-2" size={12} color={theme.buttonText} />
          </View>
        </AnimatedPressable>

        <ThemedText type="h3" style={styles.displayName}>
          {user?.displayName || "Music Lover"}
        </ThemedText>
        <ThemedText type="body" secondary>
          {isGuest ? "Guest Mode" : user?.email}
        </ThemedText>
      </Animated.View>

      <Animated.View entering={FadeInUp.delay(100).duration(400)} style={styles.statsRow}>
        <StatCard
          icon="list"
          label="Playlists"
          value={playlists.length}
          index={0}
        />
        <StatCard
          icon="music"
          label="Songs"
          value={totalSongs}
          index={1}
        />
        <StatCard
          icon="shuffle"
          label="Shuffles"
          value={shuffleHistory.length}
          index={2}
        />
      </Animated.View>

      {favoriteArtists.length > 0 ? (
        <Animated.View entering={FadeInUp.delay(200).duration(400)}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionAccent, { backgroundColor: theme.primary }]} />
            <ThemedText type="headline">
              {"Top Artists"}
            </ThemedText>
          </View>
          <Card elevation={1} style={styles.artistsCard}>
            {favoriteArtists.slice(0, 4).map((artist, index) => (
              <View
                key={artist.name}
                style={[
                  styles.artistRow,
                  index < Math.min(favoriteArtists.length, 4) - 1 ? {
                    borderBottomWidth: 1,
                    borderBottomColor: theme.border,
                  } : undefined,
                ]}
              >
                <LinearGradient
                  colors={[...Gradients.primaryButton]}
                  style={styles.artistRank}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                >
                  <ThemedText type="small" style={{ color: "#FFFFFF", fontWeight: "700" }}>
                    {index + 1}
                  </ThemedText>
                </LinearGradient>
                <View style={styles.artistInfo}>
                  <ThemedText type="body">{artist.name}</ThemedText>
                  <ThemedText type="caption" secondary>
                    {artist.count} songs
                  </ThemedText>
                </View>
              </View>
            ))}
          </Card>
        </Animated.View>
      ) : null}

      <Animated.View entering={FadeInUp.delay(300).duration(400)}>
        <Card
          elevation={1}
          style={styles.menuCard}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            navigation.navigate("EditProfile");
          }}
        >
          <View style={styles.menuContent}>
            <View
              style={[
                styles.menuIcon,
                { backgroundColor: theme.backgroundSecondary },
              ]}
            >
              <Feather name="edit-2" size={20} color={theme.primary} />
            </View>
            <ThemedText type="body">Edit Profile</ThemedText>
            <Feather
              name="chevron-right"
              size={20}
              color={theme.textSecondary}
              style={styles.chevron}
            />
          </View>
        </Card>

        <Card
          elevation={1}
          style={styles.menuCard}
          onPress={handleSettingsPress}
        >
          <View style={styles.menuContent}>
            <View
              style={[
                styles.menuIcon,
                { backgroundColor: theme.backgroundSecondary },
              ]}
            >
              <Feather name="settings" size={20} color={theme.primary} />
            </View>
            <ThemedText type="body">Settings</ThemedText>
            <Feather
              name="chevron-right"
              size={20}
              color={theme.textSecondary}
              style={styles.chevron}
            />
          </View>
        </Card>

        <Card
          elevation={1}
          style={styles.menuCard}
          onPress={handleLogout}
        >
          <View style={styles.menuContent}>
            <View
              style={[
                styles.menuIcon,
                { backgroundColor: 'rgba(239, 68, 68, 0.15)' },
              ]}
            >
              <Feather name="log-out" size={20} color={theme.error} />
            </View>
            <ThemedText type="body" style={{ color: theme.error }}>Sign Out</ThemedText>
            <Feather
              name="chevron-right"
              size={20}
              color={theme.textSecondary}
              style={styles.chevron}
            />
          </View>
        </Card>
      </Animated.View>
    </ScrollView>
  );
}

function getFavoriteArtists(playlists: any[]): { name: string; count: number }[] {
  const artistCount: Record<string, number> = {};
  
  playlists.forEach(playlist => {
    playlist.songs.forEach((song: any) => {
      artistCount[song.artist] = (artistCount[song.artist] || 0) + 1;
    });
  });
  
  return Object.entries(artistCount)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.lg,
  },
  gradientWrapper: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 200,
  },
  gradientBackdrop: {
    flex: 1,
  },
  profileSection: {
    alignItems: "center",
    marginBottom: Spacing["2xl"],
  },
  avatarContainer: {
    position: "relative",
    marginBottom: Spacing.lg,
  },
  avatarRing: {
    borderWidth: 3,
    borderRadius: 53,
    padding: 0,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  editBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  displayName: {
    marginBottom: Spacing.xs,
  },
  statsRow: {
    flexDirection: "row",
    gap: Spacing.md,
    marginBottom: Spacing["2xl"],
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  sectionAccent: {
    width: 4,
    height: 20,
    borderRadius: 2,
  },
  artistsCard: {
    marginBottom: Spacing.xl,
  },
  artistRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: Spacing.md,
    gap: Spacing.md,
  },
  artistRank: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  artistInfo: {
    flex: 1,
  },
  menuCard: {
    marginBottom: Spacing.sm,
  },
  menuContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
  },
  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.xs,
    alignItems: "center",
    justifyContent: "center",
  },
  chevron: {
    marginLeft: "auto",
  },
});
