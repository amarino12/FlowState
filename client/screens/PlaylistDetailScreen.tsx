import React, { useState } from "react";
import { StyleSheet, View, FlatList, Image } from "react-native";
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
import { Spacing, Colors, BorderRadius } from "@/constants/theme";
import { RootStackParamList } from "@/navigation/RootStackNavigator";
import { mockPlaylists, smartShuffle, formatDuration } from "@/data/mockData";
import { Song } from "@/types/music";

type RouteProps = RouteProp<RootStackParamList, "PlaylistDetail">;
type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function PlaylistDetailScreen() {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const route = useRoute<RouteProps>();
  const navigation = useNavigation<NavigationProp>();

  const playlist = mockPlaylists.find((p) => p.id === route.params.playlistId);
  const [songs, setSongs] = useState<Song[]>(playlist?.songs || []);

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
    navigation.navigate("ShuffleResult", {
      playlistId: playlist.id,
      playlistName: playlist.name,
    });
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
      <Button onPress={handleShuffle} style={styles.shuffleButton}>
        <View style={styles.shuffleButtonContent}>
          <Feather name="shuffle" size={18} color={theme.buttonText} />
          <ThemedText type="body" style={{ color: theme.buttonText, fontWeight: "600", marginLeft: Spacing.sm }}>
            Smart Shuffle
          </ThemedText>
        </View>
      </Button>
      <ThemedText type="headline" style={styles.songsTitle}>
        Songs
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
        data={songs}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          <SongItem song={item} index={index} />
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
    marginBottom: Spacing["2xl"],
  },
  shuffleButtonContent: {
    flexDirection: "row",
    alignItems: "center",
  },
  songsTitle: {
    alignSelf: "flex-start",
  },
});
