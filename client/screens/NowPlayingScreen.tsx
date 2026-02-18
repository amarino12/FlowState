import React, { useState } from "react";
import {
  StyleSheet,
  View,
  Image,
  Pressable,
  ScrollView,
  Platform,
  FlatList,
  Modal,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn, SlideInUp } from "react-native-reanimated";

import { ThemedText } from "@/components/ThemedText";
import { usePlayer } from "@/contexts/PlayerContext";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";
import { Song } from "@/types/music";

export default function NowPlayingScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const {
    playerState,
    pause,
    resume,
    skipNext,
    skipPrevious,
    toggleShuffle,
    cycleRepeat,
    toggleLike,
    isLiked,
    play,
    seekTo,
  } = usePlayer();
  const { currentSong, isPlaying, queue, currentIndex, isShuffled, repeatMode, currentTime, duration } = playerState;
  const { theme } = useTheme();
  const [showQueue, setShowQueue] = useState(false);

  if (!currentSong) {
    navigation.goBack();
    return null;
  }

  const haptic = (style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(style);
    }
  };

  const handlePlayPause = () => {
    haptic(Haptics.ImpactFeedbackStyle.Medium);
    if (isPlaying) {
      pause();
    } else {
      resume();
    }
  };

  const handleSkipNext = () => {
    haptic();
    skipNext();
  };

  const handleSkipPrevious = () => {
    haptic();
    skipPrevious();
  };

  const handleClose = () => {
    haptic();
    navigation.goBack();
  };

  const handleShuffle = () => {
    haptic();
    toggleShuffle();
  };

  const handleRepeat = () => {
    haptic();
    cycleRepeat();
  };

  const handleLike = () => {
    haptic(Haptics.ImpactFeedbackStyle.Medium);
    toggleLike(currentSong.id);
  };

  const handleToggleQueue = () => {
    haptic();
    setShowQueue(true);
  };

  const handleQueueSongPress = (song: Song, index: number) => {
    haptic();
    play(song, queue);
    setShowQueue(false);
  };

  const liked = isLiked(currentSong.id);

  const repeatIcon = repeatMode === "one" ? "repeat" : "repeat";
  const repeatColor =
    repeatMode === "off" ? theme.textSecondary : theme.primary;

  const formatDuration = (seconds: number) => {
    if (!seconds || !isFinite(seconds) || isNaN(seconds) || seconds < 0) {
      return "0:00";
    }
    const s = Math.floor(seconds);
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins}:${String(secs).padStart(2, "0")}`;
  };

  const renderQueueItem = ({ item, index }: { item: Song; index: number }) => {
    const isCurrentSong = index === currentIndex;
    return (
      <Pressable
        style={[styles.queueItem, isCurrentSong ? [styles.queueItemActive, { backgroundColor: theme.backgroundSecondary }] : null]}
        onPress={() => handleQueueSongPress(item, index)}
      >
        <View style={styles.queueItemNumber}>
          <ThemedText
            type="caption"
            style={{ color: isCurrentSong ? theme.primary : theme.textSecondary }}
          >
            {index + 1}
          </ThemedText>
        </View>
        {item.artworkUrl ? (
          <Image source={{ uri: item.artworkUrl }} style={styles.queueItemArt} />
        ) : (
          <View style={[styles.queueItemArt, styles.queueItemArtPlaceholder]}>
            <Feather name="music" size={14} color={theme.textSecondary} />
          </View>
        )}
        <View style={styles.queueItemInfo}>
          <ThemedText
            type="body"
            numberOfLines={1}
            style={isCurrentSong ? { color: theme.primary } : undefined}
          >
            {item.title}
          </ThemedText>
          <ThemedText type="caption" secondary numberOfLines={1}>
            {item.artist}
          </ThemedText>
        </View>
        <ThemedText type="caption" secondary>
          {formatDuration(item.duration)}
        </ThemedText>
      </Pressable>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: theme.backgroundRoot }]}>
      <View style={styles.header}>
        <Pressable onPress={handleClose} style={styles.closeButton} testID="button-close-player">
          <Feather name="chevron-down" size={28} color={theme.text} />
        </Pressable>
        <ThemedText type="small" secondary style={styles.headerTitle}>
          NOW PLAYING
        </ThemedText>
        <View style={styles.closeButton} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.xl }]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={FadeIn.delay(100)} style={styles.artworkContainer}>
          {currentSong.artworkUrl ? (
            <Image source={{ uri: currentSong.artworkUrl }} style={styles.artwork} />
          ) : (
            <View style={[styles.artwork, styles.placeholderArtwork, { backgroundColor: theme.backgroundSecondary }]}>
              <Feather name="music" size={80} color={theme.textSecondary} />
            </View>
          )}
        </Animated.View>

        <Animated.View entering={FadeIn.delay(200)} style={styles.songInfo}>
          <ThemedText type="h2" style={styles.songTitle} numberOfLines={2}>
            {currentSong.title}
          </ThemedText>
          <ThemedText type="body" style={styles.artistName} secondary>
            {currentSong.artist}
          </ThemedText>
          {currentSong.album ? (
            <ThemedText type="small" style={styles.albumName} secondary>
              {currentSong.album}
            </ThemedText>
          ) : null}
        </Animated.View>

        <View style={styles.progressContainer}>
          <Pressable
            style={[styles.progressBar, { backgroundColor: theme.backgroundTertiary }]}
            onPress={(e) => {
              const { locationX } = e.nativeEvent as any;
              const barWidth = (e.nativeEvent as any).target?.offsetWidth;
              if (barWidth && barWidth > 0 && duration > 0) {
                const fraction = locationX / barWidth;
                seekTo(fraction * duration);
              }
            }}
          >
            <View style={[styles.progressFill, { width: `${duration > 0 ? Math.min((currentTime / duration) * 100, 100) : 0}%`, backgroundColor: theme.primary }]} />
          </Pressable>
          <View style={styles.timeRow}>
            <ThemedText type="caption" secondary>
              {formatDuration(Math.floor(currentTime))}
            </ThemedText>
            <ThemedText type="caption" secondary>
              {formatDuration(duration > 0 ? Math.floor(duration) : currentSong.duration)}
            </ThemedText>
          </View>
        </View>

        <Animated.View entering={SlideInUp.delay(300)} style={styles.controls}>
          <Pressable onPress={handleSkipPrevious} style={styles.controlButton} testID="button-previous">
            <Feather name="skip-back" size={32} color={theme.text} />
          </Pressable>
          <Pressable onPress={handlePlayPause} style={[styles.playButton, { backgroundColor: theme.primary }]} testID="button-play">
            <Feather
              name={isPlaying ? "pause" : "play"}
              size={36}
              color={theme.buttonText}
            />
          </Pressable>
          <Pressable onPress={handleSkipNext} style={styles.controlButton} testID="button-next">
            <Feather name="skip-forward" size={32} color={theme.text} />
          </Pressable>
        </Animated.View>

        <View style={styles.extraControls}>
          <Pressable onPress={handleShuffle} style={styles.extraButton} testID="button-shuffle">
            <Feather
              name="shuffle"
              size={22}
              color={isShuffled ? theme.primary : theme.textSecondary}
            />
            {isShuffled ? <View style={[styles.activeIndicator, { backgroundColor: theme.primary }]} /> : null}
          </Pressable>
          <Pressable onPress={handleRepeat} style={styles.extraButton} testID="button-repeat">
            <Feather name={repeatIcon} size={22} color={repeatColor} />
            {repeatMode === "one" ? (
              <View style={[styles.repeatOneBadge, { backgroundColor: theme.primary }]}>
                <ThemedText type="caption" style={[styles.repeatOneText, { color: theme.buttonText }]}>1</ThemedText>
              </View>
            ) : null}
            {repeatMode !== "off" ? <View style={[styles.activeIndicator, { backgroundColor: theme.primary }]} /> : null}
          </Pressable>
          <Pressable onPress={handleLike} style={styles.extraButton} testID="button-like">
            <Feather
              name={liked ? "heart" : "heart"}
              size={22}
              color={liked ? theme.primary : theme.textSecondary}
            />
          </Pressable>
          <Pressable onPress={handleToggleQueue} style={styles.extraButton} testID="button-queue">
            <Feather name="list" size={22} color={theme.textSecondary} />
          </Pressable>
        </View>

        {queue.length > 1 ? (
          <View style={styles.queueInfo}>
            <ThemedText type="caption" secondary>
              Playing {currentIndex + 1} of {queue.length} songs
              {isShuffled ? " (Shuffled)" : ""}
              {repeatMode !== "off" ? ` (Repeat ${repeatMode})` : ""}
            </ThemedText>
          </View>
        ) : null}
      </ScrollView>

      <Modal
        visible={showQueue}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowQueue(false)}
      >
        <View style={[styles.queueModal, { paddingTop: insets.top, backgroundColor: theme.backgroundRoot }]}>
          <View style={styles.queueHeader}>
            <ThemedText type="h3">Queue</ThemedText>
            <Pressable onPress={() => setShowQueue(false)} style={styles.closeButton}>
              <Feather name="x" size={24} color={theme.text} />
            </Pressable>
          </View>
          <ThemedText type="caption" secondary style={styles.queueSubtitle}>
            {queue.length} song{queue.length !== 1 ? "s" : ""}
            {isShuffled ? " (Shuffled)" : ""}
          </ThemedText>
          <FlatList
            data={queue}
            keyExtractor={(item, index) => `${item.id}-${index}`}
            renderItem={renderQueueItem}
            contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.xl }}
            showsVerticalScrollIndicator={false}
          />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
  },
  closeButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    letterSpacing: 2,
    fontWeight: "600",
  },
  content: {
    paddingHorizontal: Spacing.xl,
    alignItems: "center",
  },
  artworkContainer: {
    width: "100%",
    aspectRatio: 1,
    marginBottom: Spacing.xl,
  },
  artwork: {
    width: "100%",
    height: "100%",
    borderRadius: BorderRadius.lg,
  },
  placeholderArtwork: {
    alignItems: "center",
    justifyContent: "center",
  },
  songInfo: {
    width: "100%",
    alignItems: "center",
    marginBottom: Spacing.xl,
  },
  songTitle: {
    textAlign: "center",
    marginBottom: Spacing.xs,
  },
  artistName: {
    fontSize: 18,
    marginBottom: Spacing.xs,
  },
  albumName: {
    opacity: 0.7,
  },
  progressContainer: {
    width: "100%",
    marginBottom: Spacing.xl,
  },
  progressBar: {
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 2,
  },
  timeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: Spacing.sm,
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.xl,
    marginBottom: Spacing.xl,
  },
  controlButton: {
    width: 64,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
  },
  playButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  extraControls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.xl,
    marginBottom: Spacing.xl,
  },
  extraButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  activeIndicator: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginTop: 2,
  },
  repeatOneBadge: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 14,
    height: 14,
    borderRadius: 7,
    alignItems: "center",
    justifyContent: "center",
  },
  repeatOneText: {
    fontSize: 8,
    fontWeight: "700",
  },
  queueInfo: {
    alignItems: "center",
  },
  queueModal: {
    flex: 1,
    paddingHorizontal: Spacing.md,
  },
  queueHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: Spacing.md,
  },
  queueSubtitle: {
    marginBottom: Spacing.md,
  },
  queueItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.sm,
    gap: Spacing.sm,
  },
  queueItemActive: {},
  queueItemNumber: {
    width: 28,
    alignItems: "center",
  },
  queueItemArt: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.xs,
  },
  queueItemArtPlaceholder: {
    backgroundColor: "#353535",
    alignItems: "center",
    justifyContent: "center",
  },
  queueItemInfo: {
    flex: 1,
  },
});
