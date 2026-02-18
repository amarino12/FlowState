import React, { useState, useCallback, useEffect, useRef } from "react";
import { StyleSheet, View, FlatList, RefreshControl, Modal, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import Animated, { FadeInUp } from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { EmptyState } from "@/components/EmptyState";
import { DiscoverCard } from "@/components/DiscoverCard";
import { Card } from "@/components/Card";
import { useTheme } from "@/hooks/useTheme";
import { usePlayer } from "@/contexts/PlayerContext";
import { usePlaylists } from "@/contexts/PlaylistContext";
import { getApiUrl } from "@/lib/query-client";
import { Spacing, BorderRadius } from "@/constants/theme";
import { DiscoverSong, Song, Playlist } from "@/types/music";

export default function DiscoverScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const tabBarHeight = useBottomTabBarHeight();
  const { theme } = useTheme();
  const { play } = usePlayer();
  const { playlists, addSongToPlaylist, allSongs } = usePlaylists();

  const buildRecommendations = useCallback((): DiscoverSong[] => {
    if (allSongs.length === 0) return [];
    const artists = [...new Set(allSongs.map(s => s.artist))];
    const shuffled = [...allSongs].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, Math.min(6, shuffled.length)).map(s => ({
      ...s,
      matchReason: `From your library`,
    }));
  }, [allSongs]);

  const [songs, setSongs] = useState<DiscoverSong[]>(() => buildRecommendations());
  const [refreshing, setRefreshing] = useState(false);
  const [addedSongs, setAddedSongs] = useState<Set<string>>(new Set());
  const [selectedSong, setSelectedSong] = useState<DiscoverSong | null>(null);
  const [showPlaylistPicker, setShowPlaylistPicker] = useState(false);
  const artworkCache = useRef<Record<string, string>>({});

  const fetchArtwork = useCallback(async (songList: DiscoverSong[]) => {
    const songsNeedingArt = songList.filter(s => {
      const key = `${s.title}|||${s.artist}`;
      return !s.artworkUrl && !artworkCache.current[key];
    });
    if (songsNeedingArt.length === 0) {
      const updated = songList.map(s => {
        const key = `${s.title}|||${s.artist}`;
        return artworkCache.current[key] ? { ...s, artworkUrl: artworkCache.current[key] } : s;
      });
      if (updated.some((s, i) => s.artworkUrl !== songList[i].artworkUrl)) {
        setSongs(updated);
      }
      return;
    }

    try {
      const baseUrl = getApiUrl();
      const url = new URL("/api/artwork/lookup", baseUrl);
      const res = await fetch(url.toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          songs: songsNeedingArt.map(s => ({ title: s.title, artist: s.artist })),
        }),
      });
      if (!res.ok) return;
      const data = await res.json();
      const artwork: Record<string, string> = data.artwork || {};

      Object.assign(artworkCache.current, artwork);

      setSongs(prev =>
        prev.map(s => {
          const key = `${s.title}|||${s.artist}`;
          return artwork[key] ? { ...s, artworkUrl: artwork[key] } : s;
        })
      );
    } catch {}
  }, []);

  useEffect(() => {
    if (songs.length > 0) {
      fetchArtwork(songs);
    }
  }, [songs.length]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setTimeout(() => {
      const newSongs = buildRecommendations();
      setSongs(newSongs);
      fetchArtwork(newSongs);
      setRefreshing(false);
    }, 500);
  }, [buildRecommendations, fetchArtwork]);

  const handleSongPress = (song: DiscoverSong) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const playSong: Song = {
      id: song.id,
      title: song.title,
      artist: song.artist,
      album: song.album,
      duration: song.duration,
    };
    play(playSong, [playSong]);
  };

  const handleAddSong = (song: DiscoverSong) => {
    setSelectedSong(song);
    setShowPlaylistPicker(true);
  };

  const handleSelectPlaylist = (playlist: Playlist) => {
    if (selectedSong) {
      const songToAdd: Song = {
        id: selectedSong.id,
        title: selectedSong.title,
        artist: selectedSong.artist,
        album: selectedSong.album,
        duration: selectedSong.duration,
      };
      addSongToPlaylist(playlist.id, songToAdd);
      setAddedSongs((prev) => new Set([...prev, selectedSong.id]));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    setShowPlaylistPicker(false);
    setSelectedSong(null);
  };

  const renderHeader = () => (
    <Animated.View entering={FadeInUp.duration(400)} style={styles.header}>
      <View style={styles.headerTopRow}>
        <View style={styles.headerTitleRow}>
          <Feather name="compass" size={20} color={theme.primary} />
          <ThemedText type="h4">Discover</ThemedText>
        </View>
        <Pressable
          onPress={onRefresh}
          style={[styles.refreshPill, { backgroundColor: theme.primarySubtle }]}
        >
          <Feather name="refresh-cw" size={14} color={theme.primary} />
          <ThemedText type="caption" style={{ color: theme.primary }}>
            Refresh
          </ThemedText>
        </Pressable>
      </View>
      <ThemedText type="body" secondary>
        Fresh picks from your library
      </ThemedText>
    </Animated.View>
  );

  const renderEmptyDiscover = () => (
    <EmptyState
      image={require("../../assets/images/empty-discover.png")}
      title="No songs yet"
      description="Add songs to your playlists or connect Spotify to discover new music"
    />
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
      <FlatList
        style={styles.list}
        contentContainerStyle={[
          styles.listContent,
          {
            paddingTop: headerHeight + Spacing.xl,
            paddingBottom: tabBarHeight + Spacing.xl,
          },
          songs.length === 0 && styles.emptyListContent,
        ]}
        scrollIndicatorInsets={{ bottom: insets.bottom }}
        data={songs}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          <DiscoverCard
            song={item}
            onPress={() => handleSongPress(item)}
            onAddPress={() => handleAddSong(item)}
            index={index}
            isAdded={addedSongs.has(item.id)}
          />
        )}
        ListHeaderComponent={songs.length > 0 ? renderHeader : null}
        ListEmptyComponent={renderEmptyDiscover}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.primary}
          />
        }
      />

      <Modal
        visible={showPlaylistPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowPlaylistPicker(false)}
      >
        <Pressable 
          style={styles.modalOverlay} 
          onPress={() => setShowPlaylistPicker(false)}
        >
          <Pressable style={[styles.modalContent, { backgroundColor: theme.backgroundDefault }]}>
            <View style={styles.modalHeader}>
              <ThemedText type="h3">Add to Playlist</ThemedText>
              <Pressable onPress={() => setShowPlaylistPicker(false)}>
                <Feather name="x" size={24} color={theme.text} />
              </Pressable>
            </View>
            
            {selectedSong ? (
              <View style={styles.selectedSongInfo}>
                <ThemedText type="body" numberOfLines={1}>
                  {selectedSong.title}
                </ThemedText>
                <ThemedText type="caption" secondary numberOfLines={1}>
                  {selectedSong.artist}
                </ThemedText>
              </View>
            ) : null}

            {playlists.length === 0 ? (
              <View style={styles.emptyPlaylistsContainer}>
                <ThemedText type="body" secondary>
                  No playlists yet. Create one first!
                </ThemedText>
              </View>
            ) : (
              <FlatList
                data={playlists}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                  <Pressable
                    style={[styles.playlistItem, { borderBottomColor: theme.border }]}
                    onPress={() => handleSelectPlaylist(item)}
                  >
                    <View style={styles.playlistItemContent}>
                      <View style={[styles.playlistIcon, { backgroundColor: theme.primarySubtle }]}>
                        <Feather name="music" size={18} color={theme.primary} />
                      </View>
                      <View style={styles.playlistInfo}>
                        <ThemedText type="body" numberOfLines={1}>
                          {item.name}
                        </ThemedText>
                        <ThemedText type="caption" secondary>
                          {item.songs.length} songs
                        </ThemedText>
                      </View>
                      <Feather name="plus-circle" size={24} color={theme.primary} />
                    </View>
                  </Pressable>
                )}
                style={styles.playlistList}
              />
            )}
          </Pressable>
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
  },
  emptyListContent: {
    flex: 1,
    justifyContent: "center",
  },
  header: {
    marginBottom: Spacing.xl,
  },
  headerTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.xs,
  },
  headerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  refreshPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
  },
  separator: {
    height: Spacing.md,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "flex-end",
  },
  modalContent: {
    borderTopLeftRadius: BorderRadius.lg,
    borderTopRightRadius: BorderRadius.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing["3xl"],
    maxHeight: "70%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  selectedSongInfo: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.1)",
    marginBottom: Spacing.md,
  },
  playlistList: {
    paddingHorizontal: Spacing.lg,
  },
  playlistItem: {
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
  },
  playlistItemContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
  },
  playlistIcon: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  playlistInfo: {
    flex: 1,
  },
  emptyPlaylistsContainer: {
    padding: Spacing["2xl"],
    alignItems: "center",
  },
});
