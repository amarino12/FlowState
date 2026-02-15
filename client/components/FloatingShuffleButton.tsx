import React from "react";
import { StyleSheet, Pressable, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withSequence,
  WithSpringConfig,
} from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { useTheme } from "@/hooks/useTheme";
import { Spacing, Shadows } from "@/constants/theme";

interface FloatingShuffleButtonProps {
  onPress: () => void;
  disabled?: boolean;
}

const springConfig: WithSpringConfig = {
  damping: 12,
  mass: 0.4,
  stiffness: 200,
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function FloatingShuffleButton({
  onPress,
  disabled = false,
}: FloatingShuffleButtonProps) {
  const { theme } = useTheme();
  const scale = useSharedValue(1);
  const rotation = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: scale.value },
      { rotate: `${rotation.value}deg` },
    ],
  }));

  const handlePressIn = () => {
    if (!disabled) {
      scale.value = withSpring(0.9, springConfig);
    }
  };

  const handlePressOut = () => {
    if (!disabled) {
      scale.value = withSpring(1, springConfig);
    }
  };

  const handlePress = () => {
    if (!disabled) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      rotation.value = withSequence(
        withSpring(180, { damping: 15, stiffness: 300 }),
        withSpring(360, { damping: 15, stiffness: 300 })
      );
      setTimeout(() => {
        rotation.value = 0;
      }, 600);
      onPress();
    }
  };

  return (
    <View style={styles.container}>
      <AnimatedPressable
        onPress={handlePress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled}
        style={[
          styles.button,
          animatedStyle,
          disabled && styles.disabled,
        ]}
      >
        <Feather name="shuffle" size={28} color={theme.buttonText} />
      </AnimatedPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: "center",
    pointerEvents: "box-none",
  },
  button: {
    width: Spacing.floatingButtonSize,
    height: Spacing.floatingButtonSize,
    borderRadius: Spacing.floatingButtonSize / 2,
    backgroundColor: "#A855F7",
    alignItems: "center",
    justifyContent: "center",
    ...Shadows.floating,
  },
  disabled: {
    opacity: 0.5,
  },
});
