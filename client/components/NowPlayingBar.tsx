import React from 'react';
import { View, StyleSheet, Pressable, Image, Platform } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { ThemedText } from '@/components/ThemedText';
import { usePlayer } from '@/contexts/PlayerContext';
import { useTheme } from '@/hooks/useTheme';
import { Spacing, BorderRadius, Gradients } from '@/constants/theme';
import { RootStackParamList } from '@/navigation/RootStackNavigator';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface NowPlayingBarProps {
  bottomOffset?: number;
}

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function NowPlayingBar({ bottomOffset = 0 }: NowPlayingBarProps) {
  const navigation = useNavigation<NavigationProp>();
  const { playerState, pause, resume, skipNext, skipPrevious } = usePlayer();
  const { theme, isDark } = useTheme();
  const { currentSong, isPlaying, musicKitStatus } = playerState;

  if (!currentSong) {
    return null;
  }

  const handleOpenFullScreen = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    navigation.navigate('NowPlaying');
  };

  const handlePlayPause = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    if (isPlaying) {
      pause();
    } else {
      resume();
    }
  };

  const handleSkipNext = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    skipNext();
  };

  const handleSkipPrevious = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    skipPrevious();
  };

  const getOpacityColor = (color: string, opacity: number): string => {
    const hex = color.replace('#', '');
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${opacity})`;
  };

  const content = (
    <View style={styles.content}>
      {/* Top border accent */}
      <View style={[styles.topBorder, { backgroundColor: getOpacityColor(theme.primary, 0.4) }]} />

      {/* Main content row */}
      <View style={styles.songInfoRow}>
        <Pressable onPress={handleOpenFullScreen} style={styles.songInfo} testID="button-open-fullscreen">
          {currentSong.artworkUrl ? (
            <Image source={{ uri: currentSong.artworkUrl }} style={[styles.artwork, { borderColor: getOpacityColor(theme.primary, 0.3), borderWidth: 2 }]} />
          ) : (
            <View style={[styles.artwork, { backgroundColor: theme.backgroundTertiary, alignItems: 'center', justifyContent: 'center', borderColor: getOpacityColor(theme.primary, 0.3), borderWidth: 2 }]}>
              <Feather name="music" size={20} color={theme.textSecondary} />
            </View>
          )}
          <View style={styles.textContainer}>
            <ThemedText type="caption" style={[styles.nowPlayingLabel, { color: theme.primary }]} numberOfLines={1}>
              {musicKitStatus ? musicKitStatus : 'Now Playing'}
            </ThemedText>
            <ThemedText type="small" numberOfLines={1} style={styles.title}>
              {currentSong.title}
            </ThemedText>
            <ThemedText type="caption" secondary numberOfLines={1}>
              {currentSong.artist}
            </ThemedText>
          </View>
        </Pressable>

        {/* Controls */}
        <View style={styles.controls}>
          <Pressable onPress={handleSkipPrevious} style={styles.controlButton} testID="button-skip-previous">
            <Feather name="skip-back" size={20} color={theme.text} />
          </Pressable>
          <View style={[styles.playButtonWrapper, { backgroundColor: theme.primary }]}>
            <Pressable onPress={handlePlayPause} style={styles.playButton} testID="button-play-pause">
              <Feather
                name={isPlaying ? 'pause' : 'play'}
                size={22}
                color="#FFFFFF"
              />
            </Pressable>
          </View>
          <Pressable onPress={handleSkipNext} style={styles.controlButton} testID="button-skip-next">
            <Feather name="skip-forward" size={20} color={theme.text} />
          </Pressable>
        </View>
      </View>
    </View>
  );

  const gradientColors: [string, string] = isDark
    ? ["#1A0A2E", "#2D1B69"]
    : ["#F3E8FF", "#EDE9FE"];

  return (
    <Animated.View
      entering={SlideInDown.springify().damping(20)}
      exiting={SlideOutDown.springify().damping(20)}
      style={[styles.container, { bottom: bottomOffset }]}
      testID="now-playing-bar"
    >
      <LinearGradient
        colors={gradientColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradientContainer}
      >
        {Platform.OS === 'ios' ? (
          <BlurView intensity={80} tint={isDark ? "dark" : "light"} style={styles.blurContainer}>
            {content}
          </BlurView>
        ) : (
          <View style={styles.solidContainer}>
            {content}
          </View>
        )}
      </LinearGradient>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: Spacing.md,
    right: Spacing.md,
    zIndex: 100,
  },
  gradientContainer: {
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
  },
  blurContainer: {
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
  },
  solidContainer: {
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
  },
  content: {
    flexDirection: 'column',
  },
  topBorder: {
    height: 2,
    width: '100%',
  },
  songInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    gap: Spacing.md,
  },
  songInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flex: 1,
  },
  artwork: {
    width: 48,
    height: 48,
    borderRadius: 10,
  },
  placeholderArtwork: {},
  textContainer: {
    marginLeft: Spacing.md,
    flex: 1,
  },
  nowPlayingLabel: {
    fontWeight: '600',
    marginBottom: Spacing.xs,
  },
  title: {
    fontWeight: '600',
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  controlButton: {
    padding: Spacing.sm,
  },
  playButtonWrapper: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playButton: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
