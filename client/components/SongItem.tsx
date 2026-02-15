import React from "react";
import { StyleSheet, View, Pressable, Image } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius, Colors } from "@/constants/theme";
import { Song } from "@/types/music";
import { formatDuration } from "@/data/mockData";

interface SongItemProps {
  song: Song;
  index?: number;
  onPress?: () => void;
  showArtwork?: boolean;
  rightAction?: React.ReactNode;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function SongItem({
  song,
  index,
  onPress,
  showArtwork = false,
  rightAction,
}: SongItemProps) {
  const { theme } = useTheme();
  const scale = useSharedValue(1);
  const bgOpacity = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    backgroundColor: `rgba(168, 85, 247, ${bgOpacity.value * 0.1})`,
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.98, { damping: 15, stiffness: 150 });
    bgOpacity.value = withSpring(1, { damping: 15, stiffness: 150 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15, stiffness: 150 });
    bgOpacity.value = withSpring(0, { damping: 15, stiffness: 150 });
  };

  const handlePress = () => {
    if (onPress) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      onPress();
    }
  };

  return (
    <AnimatedPressable
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={!onPress}
      style={[styles.container, animatedStyle]}
    >
      {index !== undefined ? (
        <View style={styles.indexContainer}>
          <ThemedText type="small" secondary>
            {index + 1}
          </ThemedText>
        </View>
      ) : null}
      
      {showArtwork ? (
        <Image
          source={song.artworkUrl ? { uri: song.artworkUrl } : require("../../assets/images/default-playlist-cover.png")}
          style={styles.artwork}
        />
      ) : null}

      <View style={styles.info}>
        <ThemedText type="body" numberOfLines={1}>
          {song.title}
        </ThemedText>
        <ThemedText type="caption" secondary numberOfLines={1}>
          {song.artist} - {song.album}
        </ThemedText>
      </View>

      <View style={styles.right}>
        <ThemedText type="caption" secondary>
          {formatDuration(song.duration)}
        </ThemedText>
        {rightAction}
      </View>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderRadius: BorderRadius.xs,
  },
  indexContainer: {
    width: 28,
    alignItems: "center",
  },
  artwork: {
    width: 48,
    height: 48,
    borderRadius: BorderRadius.xs,
    marginRight: Spacing.md,
  },
  info: {
    flex: 1,
    marginRight: Spacing.md,
  },
  right: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
});
