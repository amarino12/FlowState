import React, { useState, useEffect, useMemo } from "react";
import { StyleSheet, View, FlatList, Image, Pressable, Modal } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRoute, RouteProp, useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import Animated, { FadeIn } from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { Button } from "@/components/Button";
import { SongItem } from "@/components/SongItem";
import { useTheme } from "@/hooks/useTheme";
import { usePlayer } from "@/contexts/PlayerContext";
import { usePlaylists } from "@/contexts/PlaylistContext";
import { Spacing, Colors, BorderRadius } from "@/constants/theme";
import { RootStackParamList } from "@/navigation/RootStackNavigator";
import { smartShuffle } from "@/data/mockData";
import { Song } from "@/types/music";

function calculateFactorial(n: number): number {
  if (n <= 1) return 1;
  if (n > 20) return Infinity;
  let result = 1;
  for (let i = 2; i <= n; i++) {
    result *= i;
  }
  return result;
}

function formatLargeNumber(num: number): string {
  if (num === Infinity) return "virtually infinite";
  if (num >= 1e12) return `${(num / 1e12).toFixed(1)}T`;
  if (num >= 1e9) return `${(num / 1e9).toFixed(1)}B`;
  if (num >= 1e6) return `${(num / 1e6).toFixed(1)}M`;
  if (num >= 1e3) return `${(num / 1e3).toFixed(1)}K`;
  return num.toLocaleString();
}

type RouteProps = RouteProp<RootStackParamList, "PlaylistDetail">;
type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function PlaylistDetailScreen() {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const route = useRoute<RouteProps>();
  const navigation = useNavigation<NavigationProp>();
  const { play } = usePlayer();
  const { getPlaylistById, deletePlaylist, removeSongFromPlaylist, addShuffleHistory, getShuffleCount } = usePlaylists();

  const playlist = getPlaylistById(route.params.playlistId);
  const [songs, setSongs] = useState<Song[]>(playlist?.songs || []);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  
  const shuffleCount = getShuffleCount(route.params.playlistId);
  const totalPossibleShuffles = useMemo(() => calculateFactorial(songs.length), [songs.length]);

  useEffect(() => {
    if (playlist) {
      setSongs(playlist.songs);
    }
  }, [playlist]);

  if (!playlist) {
    return (
      <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
        <ThemedText>Playlist not found</ThemedText>
      </View>
    );
  }

  const totalDuration = songs.reduce((acc, song) => acc + song.duration, 0);

  const handleShuffle = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const shuffled = smartShuffle(songs);
    setSongs(shuffled);
    if (shuffled.length > 0) {
      play(shuffled[0], shuffled);
    }
    addShuffleHistory(playlist.id, playlist.name, shuffled.length);
    navigation.navigate("ShuffleResult", {
      playlistId: playlist.id,
      playlistName: playlist.name,
    });
  };

  const handleSongPress = (song: Song, index: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    play(song, songs);
  };

  const handleDeletePlaylist = () => {
    setShowDeleteModal(true);
  };

  const confirmDeletePlaylist = async () => {
    setShowDeleteModal(false);
    await deletePlaylist(playlist.id);
    navigation.goBack();
  };

  const renderHeader = () => (
    <Animated.View entering={FadeIn.duration(400)} style={styles.header}>
      <Image
        source={
          playlist.artworkUrl
            ? { uri: playlist.artworkUrl }
            : require("../../assets/images/default-playlist-cover.png")
        }
        style={styles.artwork}
      />
      <ThemedText type="h2" style={styles.title}>
        {playlist.name}
      </ThemedText>
      {playlist.description ? (
        <ThemedText type="body" secondary style={styles.description}>
          {playlist.description}
        </ThemedText>
      ) : null}
      <View style={styles.meta}>
        <ThemedText type="small" secondary>
          {songs.length} songs
        </ThemedText>
        <View style={styles.dot} />
        <ThemedText type="small" secondary>
          {Math.floor(totalDuration / 60)} min
        </ThemedText>
      </View>
      {songs.length > 0 ? (
        <View style={styles.shuffleTracker}>
          <View style={styles.shuffleTrackerRow}>
            <View style={styles.shuffleTrackerIcon}>
              <Feather name="repeat" size={20} color={Colors.dark.primary} />
            </View>
            <View style={styles.shuffleTrackerContent}>
              <ThemedText type="small" style={styles.shuffleTrackerTitle}>
                Shuffle Tracker
              </ThemedText>
              <View style={styles.shuffleTrackerStats}>
                <ThemedText type="h3" style={styles.shuffleCountNumber}>
                  {shuffleCount}
                </ThemedText>
                <ThemedText type="caption" secondary style={styles.shuffleCountLabel}>
                  {" "}of {formatLargeNumber(totalPossibleShuffles)} unique
                </ThemedText>
              </View>
            </View>
          </View>
          {totalPossibleShuffles !== Infinity ? (
            <View style={styles.progressBarContainer}>
              <View style={styles.progressBar}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${Math.max(Math.min((shuffleCount / totalPossibleShuffles) * 100, 100), shuffleCount > 0 ? 3 : 0)}%` }
                  ]}
                />
              </View>
              <ThemedText type="caption" secondary style={styles.progressPercent}>
                {((shuffleCount / totalPossibleShuffles) * 100).toFixed(1)}%
              </ThemedText>
            </View>
          ) : (
            <View style={styles.infiniteContainer}>
              <ThemedText type="body" style={styles.infiniteSymbol}>
                {'\u221E'}
              </ThemedText>
              <ThemedText type="caption" style={styles.infiniteText}>
                Virtually unlimited combinations
              </ThemedText>
            </View>
          )}
        </View>
      ) : null}
      <Button onPress={handleShuffle} style={styles.shuffleButton} disabled={songs.length === 0}>
        <View style={styles.shuffleButtonContent}>
          <Feather name="shuffle" size={18} color={theme.buttonText} />
          <ThemedText type="body" style={{ color: theme.buttonText, fontWeight: "600", marginLeft: Spacing.sm }}>
            Smart Shuffle
          </ThemedText>
        </View>
      </Button>
      <View style={styles.actionRow}>
        <Pressable onPress={handleDeletePlaylist} style={styles.deleteButton}>
          <Feather name="trash-2" size={16} color={Colors.dark.error} />
          <ThemedText type="small" style={{ color: Colors.dark.error, marginLeft: Spacing.xs }}>
            Delete Playlist
          </ThemedText>
        </Pressable>
      </View>
      <ThemedText type="headline" style={styles.songsTitle}>
        Songs
      </ThemedText>
    </Animated.View>
  );

  const renderEmptySongs = () => (
    <View style={styles.emptyContainer}>
      <ThemedText type="body" secondary style={styles.emptyText}>
        No songs in this playlist yet.
      </ThemedText>
      <ThemedText type="caption" secondary>
        Add songs from the Discover tab!
      </ThemedText>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
      <FlatList
        style={styles.list}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: insets.bottom + Spacing.xl },
        ]}
        data={songs}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          <SongItem 
            song={item} 
            index={index} 
            onPress={() => handleSongPress(item, index)}
          />
        )}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmptySongs}
      />
      <Modal
        visible={showDeleteModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDeleteModal(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setShowDeleteModal(false)}>
          <View style={[styles.modalContent, { backgroundColor: theme.backgroundElevated }]}>
            <ThemedText type="h3" style={styles.modalTitle}>Delete Playlist</ThemedText>
            <ThemedText type="body" secondary style={styles.modalMessage}>
              Are you sure you want to delete "{playlist.name}"? This cannot be undone.
            </ThemedText>
            <View style={styles.modalButtons}>
              <Pressable
                testID="button-cancel-delete"
                style={[styles.modalButton, { backgroundColor: theme.backgroundSecondary }]}
                onPress={() => setShowDeleteModal(false)}
              >
                <ThemedText type="body" style={{ fontWeight: "600" }}>Cancel</ThemedText>
              </Pressable>
              <Pressable
                testID="button-confirm-delete"
                style={[styles.modalButton, { backgroundColor: Colors.dark.error }]}
                onPress={confirmDeletePlaylist}
              >
                <ThemedText type="body" style={{ fontWeight: "600", color: "#fff" }}>Delete</ThemedText>
              </Pressable>
            </View>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xl,
  },
  header: {
    alignItems: "center",
    marginBottom: Spacing.xl,
  },
  artwork: {
    width: 200,
    height: 200,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.xl,
  },
  title: {
    textAlign: "center",
    marginBottom: Spacing.xs,
  },
  description: {
    textAlign: "center",
    marginBottom: Spacing.md,
  },
  meta: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: Spacing.xl,
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.dark.textSecondary,
    marginHorizontal: Spacing.sm,
  },
  shuffleButton: {
    width: "100%",
    marginBottom: Spacing.lg,
  },
  shuffleButtonContent: {
    flexDirection: "row",
    alignItems: "center",
  },
  actionRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginBottom: Spacing["2xl"],
  },
  deleteButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  songsTitle: {
    alignSelf: "flex-start",
  },
  emptyContainer: {
    paddingVertical: Spacing["3xl"],
    alignItems: "center",
  },
  emptyText: {
    marginBottom: Spacing.xs,
  },
  shuffleTracker: {
    width: "100%",
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.3)',
    backgroundColor: 'rgba(168, 85, 247, 0.08)',
  },
  shuffleTrackerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: Spacing.md,
  },
  shuffleTrackerIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(168, 85, 247, 0.2)',
    justifyContent: "center",
    alignItems: "center",
    marginRight: Spacing.md,
  },
  shuffleTrackerContent: {
    flex: 1,
  },
  shuffleTrackerTitle: {
    color: Colors.dark.textSecondary,
    marginBottom: 2,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    fontSize: 10,
  },
  shuffleTrackerStats: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  shuffleCountNumber: {
    color: Colors.dark.primary,
    fontWeight: "700",
  },
  shuffleCountLabel: {
    marginLeft: 2,
  },
  progressBarContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  progressBar: {
    flex: 1,
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 3,
    overflow: "hidden",
    marginRight: Spacing.sm,
  },
  progressFill: {
    height: "100%",
    borderRadius: 3,
    backgroundColor: Colors.dark.primary,
  },
  progressPercent: {
    width: 45,
    textAlign: "right",
  },
  infiniteContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingTop: Spacing.xs,
  },
  infiniteSymbol: {
    color: Colors.dark.primary,
    fontSize: 20,
    fontWeight: "700",
  },
  infiniteText: {
    color: Colors.dark.primary,
    marginLeft: Spacing.sm,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: Spacing.xl,
  },
  modalContent: {
    width: "100%",
    maxWidth: 340,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
  },
  modalTitle: {
    marginBottom: Spacing.sm,
  },
  modalMessage: {
    marginBottom: Spacing.xl,
  },
  modalButtons: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  modalButton: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: "center",
  },
});
