import React from "react";
import {
  StyleSheet,
  View,
  Image,
  Pressable,
  ScrollView,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn, SlideInUp } from "react-native-reanimated";

import { ThemedText } from "@/components/ThemedText";
import { usePlayer } from "@/contexts/PlayerContext";
import { Colors, Spacing, BorderRadius } from "@/constants/theme";

export default function NowPlayingScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { playerState, pause, resume, skipNext, skipPrevious } = usePlayer();
  const { currentSong, isPlaying, queue, currentIndex } = playerState;

  if (!currentSong) {
    navigation.goBack();
    return null;
  }

  const handlePlayPause = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    if (isPlaying) {
      pause();
    } else {
      resume();
    }
  };

  const handleSkipNext = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    skipNext();
  };

  const handleSkipPrevious = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    skipPrevious();
  };

  const handleClose = () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    navigation.goBack();
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={handleClose} style={styles.closeButton} testID="button-close-player">
          <Feather name="chevron-down" size={28} color={Colors.dark.text} />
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
            <View style={[styles.artwork, styles.placeholderArtwork]}>
              <Feather name="music" size={80} color={Colors.dark.textSecondary} />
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
          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { width: "35%" }]} />
          </View>
          <View style={styles.timeRow}>
            <ThemedText type="caption" secondary>
              1:24
            </ThemedText>
            <ThemedText type="caption" secondary>
              {Math.floor(currentSong.duration / 60)}:{String(currentSong.duration % 60).padStart(2, "0")}
            </ThemedText>
          </View>
        </View>

        <Animated.View entering={SlideInUp.delay(300)} style={styles.controls}>
          <Pressable onPress={handleSkipPrevious} style={styles.controlButton} testID="button-previous">
            <Feather name="skip-back" size={32} color={Colors.dark.text} />
          </Pressable>
          <Pressable onPress={handlePlayPause} style={styles.playButton} testID="button-play">
            <Feather
              name={isPlaying ? "pause" : "play"}
              size={36}
              color={Colors.dark.buttonText}
            />
          </Pressable>
          <Pressable onPress={handleSkipNext} style={styles.controlButton} testID="button-next">
            <Feather name="skip-forward" size={32} color={Colors.dark.text} />
          </Pressable>
        </Animated.View>

        <View style={styles.extraControls}>
          <Pressable style={styles.extraButton}>
            <Feather name="shuffle" size={22} color={Colors.dark.textSecondary} />
          </Pressable>
          <Pressable style={styles.extraButton}>
            <Feather name="repeat" size={22} color={Colors.dark.textSecondary} />
          </Pressable>
          <Pressable style={styles.extraButton}>
            <Feather name="heart" size={22} color={Colors.dark.textSecondary} />
          </Pressable>
          <Pressable style={styles.extraButton}>
            <Feather name="list" size={22} color={Colors.dark.textSecondary} />
          </Pressable>
        </View>

        {queue.length > 1 ? (
          <View style={styles.queueInfo}>
            <ThemedText type="caption" secondary>
              Playing {currentIndex + 1} of {queue.length} songs
            </ThemedText>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.backgroundRoot,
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
    shadowColor: Colors.dark.primary,
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.4,
    shadowRadius: 30,
  },
  artwork: {
    width: "100%",
    height: "100%",
    borderRadius: BorderRadius.lg,
  },
  placeholderArtwork: {
    backgroundColor: Colors.dark.backgroundSecondary,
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
    backgroundColor: Colors.dark.backgroundTertiary,
    borderRadius: 2,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: Colors.dark.primary,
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
    backgroundColor: Colors.dark.primary,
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
  queueInfo: {
    alignItems: "center",
  },
});
