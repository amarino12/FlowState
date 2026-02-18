import React from "react";
import { StyleSheet, View, Image, Pressable } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  FadeInUp,
} from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";
import { DiscoverSong } from "@/types/music";
import { formatDuration } from "@/data/mockData";

interface DiscoverCardProps {
  song: DiscoverSong;
  onPress: () => void;
  onAddPress: () => void;
  index?: number;
  isAdded?: boolean;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function DiscoverCard({
  song,
  onPress,
  onAddPress,
  index = 0,
  isAdded = false,
}: DiscoverCardProps) {
  const { theme } = useTheme();
  const scale = useSharedValue(1);
  const addScale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const addAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: addScale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.98, { damping: 15, stiffness: 150 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15, stiffness: 150 });
  };

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };

  const handleAddPressIn = () => {
    addScale.value = withSpring(0.85, { damping: 15, stiffness: 150 });
  };

  const handleAddPressOut = () => {
    addScale.value = withSpring(1, { damping: 15, stiffness: 150 });
  };

  const handleAddPress = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onAddPress();
  };

  return (
    <Animated.View entering={FadeInUp.delay(index * 80).duration(300)}>
      <AnimatedPressable
        onPress={handlePress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={[
          styles.container,
          { backgroundColor: theme.backgroundDefault, borderColor: theme.border },
          animatedStyle,
        ]}
      >
        <Image
          source={song.artworkUrl ? { uri: song.artworkUrl } : require("../../assets/images/default-playlist-cover.png")}
          style={styles.artwork}
        />
        <View style={styles.content}>
          <View style={styles.info}>
            <ThemedText type="headline" numberOfLines={1}>
              {song.title}
            </ThemedText>
            <ThemedText type="body" secondary numberOfLines={1}>
              {song.artist}
            </ThemedText>
            <View style={[styles.matchRow, { backgroundColor: theme.primarySubtle }]}>
              <Feather name="zap" size={12} color={theme.primary} />
              <ThemedText type="caption" style={{ color: theme.primary }}>
                {song.matchReason}
              </ThemedText>
            </View>
          </View>
          <View style={styles.actions}>
            <ThemedText type="caption" secondary>
              {formatDuration(song.duration)}
            </ThemedText>
            <AnimatedPressable
              onPress={isAdded ? undefined : handleAddPress}
              onPressIn={isAdded ? undefined : handleAddPressIn}
              onPressOut={isAdded ? undefined : handleAddPressOut}
              style={[
                styles.addButton, 
                addAnimatedStyle,
                isAdded ? [styles.addedButton, { backgroundColor: "#22C55E" }] : null,
              ]}
            >
              <Feather 
                name={isAdded ? "check" : "plus"} 
                size={20} 
                color={isAdded ? "#fff" : theme.primary} 
              />
            </AnimatedPressable>
          </View>
        </View>
      </AnimatedPressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  artwork: {
    width: 100,
    height: 100,
    borderRadius: 12,
    marginLeft: Spacing.sm,
    marginTop: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  content: {
    flex: 1,
    flexDirection: "row",
    padding: Spacing.md,
  },
  info: {
    flex: 1,
    justifyContent: "center",
  },
  matchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    marginTop: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.xs,
    alignSelf: "flex-start",
  },
  actions: {
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  addButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(168, 85, 247, 0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  addedButton: {
    backgroundColor: "#22C55E",
  },
});
