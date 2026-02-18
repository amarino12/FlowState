import React from "react";
import { StyleSheet, View, Pressable } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  FadeIn,
} from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius, Gradients } from "@/constants/theme";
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
          { backgroundColor: theme.backgroundDefault, borderColor: theme.border },
          animatedStyle,
        ]}
      >
        <LinearGradient
          colors={Gradients.primaryButton}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.iconContainer}
        >
          <Feather name="shuffle" size={20} color="white" />
        </LinearGradient>
        <View style={styles.info}>
          <ThemedText type="body" numberOfLines={1}>
            {history.playlistName}
          </ThemedText>
          <View style={[styles.songCountPill, { backgroundColor: theme.primarySubtle }]}>
            <ThemedText type="caption" style={{ color: theme.primary }}>
              {history.songCount} songs
            </ThemedText>
          </View>
        </View>
        {onToggleFavorite ? (
          <Pressable
            onPress={handleFavorite}
            hitSlop={8}
            style={styles.favoriteButton}
            testID={`favorite-shuffle-${history.id}`}
          >
            <Feather
              name={history.isFavorite ? "heart" : "heart"}
              size={history.isFavorite ? 20 : 18}
              color={history.isFavorite ? theme.primary : theme.textSecondary}
              style={history.isFavorite ? { opacity: 1 } : { opacity: 0.5 }}
            />
          </Pressable>
        ) : null}
        <View style={styles.timeContainer}>
          <Feather name="clock" size={11} color={theme.textSecondary} style={styles.clockIcon} />
          <ThemedText type="caption" secondary>
            {formatRelativeTime(history.timestamp)}
          </ThemedText>
        </View>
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
    borderWidth: 1,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  info: {
    flex: 1,
    gap: Spacing.xs,
  },
  songCountPill: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.xs,
    alignSelf: "flex-start",
  },
  favoriteButton: {
    padding: Spacing.xs,
  },
  timeContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  clockIcon: {
    marginRight: 2,
  },
});
