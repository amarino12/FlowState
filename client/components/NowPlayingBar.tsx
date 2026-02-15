import React from 'react';
import { View, StyleSheet, Pressable, Image, Platform } from 'react-native';
import { BlurView } from 'expo-blur';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { ThemedText } from '@/components/ThemedText';
import { usePlayer } from '@/contexts/PlayerContext';
import { useTheme } from '@/hooks/useTheme';
import { Spacing, BorderRadius } from '@/constants/theme';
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
  const { currentSong, isPlaying } = playerState;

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

  const content = (
    <View style={styles.content}>
      <Pressable onPress={handleOpenFullScreen} style={styles.songInfo} testID="button-open-fullscreen">
        {currentSong.artworkUrl ? (
          <Image source={{ uri: currentSong.artworkUrl }} style={styles.artwork} />
        ) : (
          <View style={[styles.artwork, { backgroundColor: theme.backgroundTertiary, alignItems: 'center', justifyContent: 'center' }]}>
            <Feather name="music" size={16} color={theme.textSecondary} />
          </View>
        )}
        <View style={styles.textContainer}>
          <ThemedText type="small" numberOfLines={1} style={styles.title}>
            {currentSong.title}
          </ThemedText>
          <ThemedText type="caption" secondary numberOfLines={1}>
            {currentSong.artist}
          </ThemedText>
        </View>
      </Pressable>

      <View style={styles.controls}>
        <Pressable onPress={handleSkipPrevious} style={styles.controlButton} testID="button-skip-previous">
          <Feather name="skip-back" size={20} color={theme.text} />
        </Pressable>
        <Pressable onPress={handlePlayPause} style={[styles.playButton, { backgroundColor: theme.primary }]} testID="button-play-pause">
          <Feather
            name={isPlaying ? 'pause' : 'play'}
            size={22}
            color={theme.buttonText}
          />
        </Pressable>
        <Pressable onPress={handleSkipNext} style={styles.controlButton} testID="button-skip-next">
          <Feather name="skip-forward" size={20} color={theme.text} />
        </Pressable>
      </View>
    </View>
  );

  return (
    <Animated.View
      entering={SlideInDown.springify().damping(20)}
      exiting={SlideOutDown.springify().damping(20)}
      style={[styles.container, { bottom: bottomOffset }]}
      testID="now-playing-bar"
    >
      {Platform.OS === 'ios' ? (
        <BlurView intensity={80} tint={isDark ? "dark" : "light"} style={styles.blurContainer}>
          {content}
        </BlurView>
      ) : (
        <View style={[styles.solidContainer, { backgroundColor: theme.backgroundSecondary, borderColor: theme.border }]}>
          {content}
        </View>
      )}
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
  blurContainer: {
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
  },
  solidContainer: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  songInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: Spacing.md,
  },
  artwork: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.xs,
  },
  placeholderArtwork: {},
  textContainer: {
    marginLeft: Spacing.md,
    flex: 1,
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
  playButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
