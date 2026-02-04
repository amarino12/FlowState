import React, { useState, useEffect } from "react";
import { StyleSheet, View, FlatList, Image, Pressable, Alert } from "react-native";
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

type RouteProps = RouteProp<RootStackParamList, "PlaylistDetail">;
type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function PlaylistDetailScreen() {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const route = useRoute<RouteProps>();
  const navigation = useNavigation<NavigationProp>();
  const { play } = usePlayer();
  const { getPlaylistById, deletePlaylist, removeSongFromPlaylist, addShuffleHistory } = usePlaylists();

  const playlist = getPlaylistById(route.params.playlistId);
  const [songs, setSongs] = useState<Song[]>(playlist?.songs || []);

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
    Alert.alert(
      "Delete Playlist",
      `Are you sure you want to delete "${playlist.name}"?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            deletePlaylist(playlist.id);
            navigation.goBack();
          },
        },
      ]
    );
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
});
