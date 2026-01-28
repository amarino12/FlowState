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

interface PlaylistCardProps {
  playlist: Playlist;
  onPress: () => void;
  index?: number;
}

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CARD_GAP = Spacing.md;
const CARD_WIDTH = (SCREEN_WIDTH - Spacing.lg * 2 - CARD_GAP) / 2;

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function PlaylistCard({ playlist, onPress, index = 0 }: PlaylistCardProps) {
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

  return (
    <Animated.View
      entering={FadeIn.delay(index * 50).duration(300)}
      style={styles.wrapper}
    >
      <AnimatedPressable
        onPress={handlePress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={[
          styles.container,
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
          style={styles.artwork}
        />
        <View style={styles.info}>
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

const styles = StyleSheet.create({
  wrapper: {
    width: CARD_WIDTH,
  },
  container: {
    borderRadius: BorderRadius.md,
    overflow: "hidden",
  },
  artwork: {
    width: "100%",
    aspectRatio: 1,
  },
  info: {
    padding: Spacing.md,
  },
});
