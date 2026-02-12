import React from "react";
import { StyleSheet, View, Pressable } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  FadeIn,
} from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius, Colors } from "@/constants/theme";
import { ShuffleHistory } from "@/types/music";
import { formatRelativeTime } from "@/data/mockData";

interface ShuffleHistoryCardProps {
  history: ShuffleHistory;
  onPress: () => void;
  onToggleFavorite?: () => void;
  index?: number;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function ShuffleHistoryCard({
  history,
  onPress,
  onToggleFavorite,
  index = 0,
}: ShuffleHistoryCardProps) {
  const { theme } = useTheme();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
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

  const handleFavorite = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onToggleFavorite?.();
  };

  return (
    <Animated.View entering={FadeIn.delay(index * 80).duration(300)}>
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
        <View style={[styles.iconContainer, { backgroundColor: theme.backgroundSecondary }]}>
          <Feather name="shuffle" size={20} color={Colors.dark.primary} />
        </View>
        <View style={styles.info}>
          <ThemedText type="body" numberOfLines={1}>
            {history.playlistName}
          </ThemedText>
          <ThemedText type="caption" secondary>
            {history.songCount} songs shuffled
          </ThemedText>
        </View>
        {onToggleFavorite ? (
          <Pressable
            onPress={handleFavorite}
            hitSlop={8}
            style={styles.favoriteButton}
            testID={`favorite-shuffle-${history.id}`}
          >
            <Feather
              name="heart"
              size={18}
              color={history.isFavorite ? Colors.dark.primary : theme.textSecondary}
              style={history.isFavorite ? { opacity: 1 } : { opacity: 0.5 }}
            />
          </Pressable>
        ) : null}
        <ThemedText type="caption" secondary>
          {formatRelativeTime(history.timestamp)}
        </ThemedText>
      </AnimatedPressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    gap: Spacing.md,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  info: {
    flex: 1,
  },
  favoriteButton: {
    padding: Spacing.xs,
  },
});
