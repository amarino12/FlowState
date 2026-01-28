import React from "react";
import { StyleSheet, View, Image, ScrollView, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { StatCard } from "@/components/StatCard";
import { Card } from "@/components/Card";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, Colors, BorderRadius } from "@/constants/theme";
import { RootStackParamList } from "@/navigation/RootStackNavigator";
import { mockUserProfile } from "@/data/mockData";

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const tabBarHeight = useBottomTabBarHeight();
  const { theme } = useTheme();
  const navigation = useNavigation<NavigationProp>();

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

  const handleSettingsPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigation.navigate("Settings");
  };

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
      <Animated.View entering={FadeIn.duration(400)} style={styles.profileSection}>
        <AnimatedPressable
          onPressIn={handleAvatarPressIn}
          onPressOut={handleAvatarPressOut}
          style={[styles.avatarContainer, avatarAnimatedStyle]}
        >
          <Image
            source={
              mockUserProfile.avatarUrl
                ? { uri: mockUserProfile.avatarUrl }
                : require("../../assets/images/default-avatar.png")
            }
            style={styles.avatar}
          />
          <View style={[styles.editBadge, { backgroundColor: Colors.dark.primary }]}>
            <Feather name="edit-2" size={12} color={theme.buttonText} />
          </View>
        </AnimatedPressable>

        <ThemedText type="h3" style={styles.displayName}>
          {mockUserProfile.displayName}
        </ThemedText>
        <ThemedText type="body" secondary>
          {mockUserProfile.email}
        </ThemedText>
      </Animated.View>

      <View style={styles.statsRow}>
        <StatCard
          icon="shuffle"
          label="Total Shuffles"
          value={mockUserProfile.totalShuffles}
          index={0}
        />
        <StatCard
          icon="heart"
          label="Favorite Artists"
          value={mockUserProfile.favoriteArtists.length}
          index={1}
        />
      </View>

      <Animated.View entering={FadeIn.delay(200).duration(400)}>
        <ThemedText type="headline" style={styles.sectionTitle}>
          Top Artists
        </ThemedText>
        <Card elevation={1} style={styles.artistsCard}>
          {mockUserProfile.favoriteArtists.map((artist, index) => (
            <View
              key={artist}
              style={[
                styles.artistRow,
                index < mockUserProfile.favoriteArtists.length - 1 && {
                  borderBottomWidth: 1,
                  borderBottomColor: theme.border,
                },
              ]}
            >
              <View
                style={[
                  styles.artistRank,
                  { backgroundColor: theme.backgroundSecondary },
                ]}
              >
                <ThemedText type="small" style={{ color: Colors.dark.primary }}>
                  {index + 1}
                </ThemedText>
              </View>
              <ThemedText type="body">{artist}</ThemedText>
            </View>
          ))}
        </Card>
      </Animated.View>

      <Animated.View entering={FadeIn.delay(300).duration(400)}>
        <Card
          elevation={1}
          style={styles.settingsCard}
          onPress={handleSettingsPress}
        >
          <View style={styles.settingsContent}>
            <View
              style={[
                styles.settingsIcon,
                { backgroundColor: theme.backgroundSecondary },
              ]}
            >
              <Feather name="settings" size={20} color={Colors.dark.primary} />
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
  profileSection: {
    alignItems: "center",
    marginBottom: Spacing["2xl"],
  },
  avatarContainer: {
    position: "relative",
    marginBottom: Spacing.lg,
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
  sectionTitle: {
    marginBottom: Spacing.md,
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
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  settingsCard: {
    marginTop: Spacing.md,
  },
  settingsContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
  },
  settingsIcon: {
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
