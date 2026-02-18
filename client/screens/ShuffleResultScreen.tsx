import React, { useState, useEffect } from "react";
import { StyleSheet, View, FlatList } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRoute, RouteProp, useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import Animated, { FadeIn, FadeInUp } from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { Button } from "@/components/Button";
import { SongItem } from "@/components/SongItem";
import { useTheme } from "@/hooks/useTheme";
import { usePlayer } from "@/contexts/PlayerContext";
import { usePlaylists } from "@/contexts/PlaylistContext";
import { Spacing, BorderRadius } from "@/constants/theme";
import { RootStackParamList } from "@/navigation/RootStackNavigator";
import { smartShuffle } from "@/data/mockData";
import { Song } from "@/types/music";

type RouteProps = RouteProp<RootStackParamList, "ShuffleResult">;
type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function ShuffleResultScreen() {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const route = useRoute<RouteProps>();
  const navigation = useNavigation<NavigationProp>();
  const { play } = usePlayer();
  const { playlists, getPlaylistById, addShuffleHistory } = usePlaylists();

  const [shuffledSongs, setShuffledSongs] = useState<Song[]>([]);

  useEffect(() => {
    let songsToShuffle: Song[] = [];
    
    if (route.params.playlistId === "all") {
      songsToShuffle = playlists.flatMap(p => p.songs);
    } else {
      const playlist = getPlaylistById(route.params.playlistId);
      if (playlist) {
        songsToShuffle = playlist.songs;
      }
    }
    
    const shuffled = smartShuffle(songsToShuffle);
    setShuffledSongs(shuffled);
  }, [route.params.playlistId, playlists, getPlaylistById]);

  const handleReshuffle = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    
    let songsToShuffle: Song[] = [];
    if (route.params.playlistId === "all") {
      songsToShuffle = playlists.flatMap(p => p.songs);
    } else {
      const playlist = getPlaylistById(route.params.playlistId);
      if (playlist) {
        songsToShuffle = playlist.songs;
      }
    }
    
    const shuffled = smartShuffle(songsToShuffle);
    setShuffledSongs(shuffled);

    const playlistName = route.params.playlistId === "all"
      ? "All Songs"
      : getPlaylistById(route.params.playlistId)?.name || "Playlist";
    addShuffleHistory(route.params.playlistId, playlistName, shuffled.length);
  };

  const handleStartPlaying = () => {
    if (shuffledSongs.length > 0) {
      play(shuffledSongs[0], shuffledSongs);
    }
    navigation.goBack();
  };

  const handleSongPress = (song: Song) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    play(song, shuffledSongs);
  };

  const renderHeader = () => (
    <Animated.View entering={FadeIn.duration(400)} style={styles.header}>
      <View style={[styles.successIcon, { backgroundColor: theme.primary + "20" }]}>
        <Feather name="check-circle" size={40} color={theme.primary} />
      </View>
      <ThemedText type="h3" style={styles.title}>
        Shuffled!
      </ThemedText>
      <ThemedText type="body" secondary style={styles.subtitle}>
        {route.params.playlistName} - {shuffledSongs.length} songs
      </ThemedText>
      <ThemedText type="small" secondary style={styles.info}>
        No artist or album repeats in a row
      </ThemedText>
      <View style={styles.buttonRow}>
        <Button
          variant="secondary"
          onPress={handleReshuffle}
          style={styles.button}
        >
          <View style={styles.buttonContent}>
            <Feather name="refresh-cw" size={16} color={theme.text} />
            <ThemedText type="small" style={{ marginLeft: Spacing.xs }}>
              Reshuffle
            </ThemedText>
          </View>
        </Button>
        <Button
          onPress={handleStartPlaying}
          style={[styles.button, styles.primaryButton]}
        >
          <View style={styles.buttonContent}>
            <Feather name="play" size={16} color={theme.buttonText} />
            <ThemedText
              type="small"
              style={{ color: theme.buttonText, marginLeft: Spacing.xs }}
            >
              Start Playing
            </ThemedText>
          </View>
        </Button>
      </View>
      <ThemedText type="headline" style={styles.songsTitle}>
        Your Queue
      </ThemedText>
    </Animated.View>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
      <FlatList
        style={styles.list}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: insets.bottom + Spacing.xl },
        ]}
        data={shuffledSongs}
        keyExtractor={(item, index) => `${item.id}-${index}`}
        renderItem={({ item, index }) => (
          <Animated.View entering={FadeInUp.delay(index * 50).duration(300)}>
            <SongItem 
              song={item} 
              index={index} 
              onPress={() => handleSongPress(item)}
            />
          </Animated.View>
        )}
        ListHeaderComponent={renderHeader}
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
    paddingTop: Spacing["3xl"],
  },
  header: {
    alignItems: "center",
    marginBottom: Spacing.xl,
  },
  successIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.lg,
  },
  title: {
    marginBottom: Spacing.xs,
  },
  subtitle: {
    marginBottom: Spacing.xs,
  },
  info: {
    marginBottom: Spacing.xl,
  },
  buttonRow: {
    flexDirection: "row",
    gap: Spacing.md,
    marginBottom: Spacing["2xl"],
  },
  button: {
    flex: 1,
    height: 48,
  },
  primaryButton: {},
  buttonContent: {
    flexDirection: "row",
    alignItems: "center",
  },
  songsTitle: {
    alignSelf: "flex-start",
  },
});
