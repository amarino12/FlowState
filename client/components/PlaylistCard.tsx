import React from "react";
import { StyleSheet, View, Image, Pressable, Dimensions } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  FadeIn,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";
import { Playlist } from "@/types/music";

export type ViewMode = "grid" | "list";

interface PlaylistCardProps {
  playlist: Playlist;
  onPress: () => void;
  index?: number;
  viewMode?: ViewMode;
}

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CARD_GAP = Spacing.md;
const GRID_CARD_WIDTH = (SCREEN_WIDTH - Spacing.lg * 2 - CARD_GAP) / 2;
const GRID_IMAGE_SIZE = 140;
const LIST_IMAGE_SIZE = 56;

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function PlaylistCard({ playlist, onPress, index = 0, viewMode = "grid" }: PlaylistCardProps) {
  const { theme } = useTheme();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.96, { damping: 15, stiffness: 150 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15, stiffness: 150 });
  };

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };

  if (viewMode === "list") {
    return (
      <Animated.View
        entering={FadeIn.delay(index * 30).duration(200)}
        style={styles.listWrapper}
      >
        <AnimatedPressable
          onPress={handlePress}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          style={[
            styles.listContainer,
            { backgroundColor: theme.backgroundDefault },
            animatedStyle,
          ]}
        >
          <Image
            source={
              playlist.artworkUrl
                ? { uri: playlist.artworkUrl }
                : require("../../assets/images/default-playlist-cover.png")
            }
            style={styles.listArtwork}
          />
          <View style={styles.listInfo}>
            <ThemedText type="headline" numberOfLines={1}>
              {playlist.name}
            </ThemedText>
            <ThemedText type="caption" secondary numberOfLines={1}>
              {playlist.songs.length} songs
            </ThemedText>
          </View>
        </AnimatedPressable>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      entering={FadeIn.delay(index * 50).duration(300)}
      style={styles.gridWrapper}
    >
      <AnimatedPressable
        onPress={handlePress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={[
          styles.gridContainer,
          { backgroundColor: theme.backgroundDefault },
          animatedStyle,
        ]}
      >
        <Image
          source={
            playlist.artworkUrl
              ? { uri: playlist.artworkUrl }
              : require("../../assets/images/default-playlist-cover.png")
          }
          style={styles.gridArtwork}
        />
        <View style={styles.gridInfo}>
          <ThemedText type="small" numberOfLines={1} style={styles.gridTitle}>
            {playlist.name}
          </ThemedText>
          <ThemedText type="caption" secondary numberOfLines={1}>
            {playlist.songs.length} songs
          </ThemedText>
        </View>
      </AnimatedPressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  gridWrapper: {
    width: GRID_CARD_WIDTH,
  },
  gridContainer: {
    borderRadius: BorderRadius.md,
    overflow: "hidden",
    alignItems: "center",
    paddingTop: Spacing.sm,
  },
  gridArtwork: {
    width: GRID_IMAGE_SIZE,
    height: GRID_IMAGE_SIZE,
    borderRadius: BorderRadius.sm,
  },
  gridInfo: {
    padding: Spacing.sm,
    alignItems: "center",
    width: "100%",
  },
  gridTitle: {
    fontWeight: "600",
  },
  listWrapper: {
    width: "100%",
  },
  listContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: BorderRadius.sm,
    padding: Spacing.sm,
  },
  listArtwork: {
    width: LIST_IMAGE_SIZE,
    height: LIST_IMAGE_SIZE,
    borderRadius: BorderRadius.xs,
  },
  listInfo: {
    flex: 1,
    marginLeft: Spacing.md,
  },
});
