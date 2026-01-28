import React, { useState, useCallback } from "react";
import { StyleSheet, View, FlatList, RefreshControl } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import Animated, { FadeIn } from "react-native-reanimated";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { EmptyState } from "@/components/EmptyState";
import { DiscoverCard } from "@/components/DiscoverCard";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, Colors } from "@/constants/theme";
import { mockDiscoverSongs } from "@/data/mockData";
import { DiscoverSong } from "@/types/music";

export default function DiscoverScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const tabBarHeight = useBottomTabBarHeight();
  const { theme } = useTheme();

  const [songs, setSongs] = useState<DiscoverSong[]>(mockDiscoverSongs);
  const [refreshing, setRefreshing] = useState(false);
  const [addedSongs, setAddedSongs] = useState<Set<string>>(new Set());

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setTimeout(() => {
      const shuffled = [...mockDiscoverSongs].sort(() => Math.random() - 0.5);
      setSongs(shuffled);
      setRefreshing(false);
    }, 1000);
  }, []);

  const handleSongPress = (song: DiscoverSong) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleAddSong = (song: DiscoverSong) => {
    setAddedSongs((prev) => new Set([...prev, song.id]));
  };

  const renderHeader = () => (
    <Animated.View entering={FadeIn.duration(400)} style={styles.header}>
      <ThemedText type="body" secondary>
        Fresh picks based on your listening history
      </ThemedText>
    </Animated.View>
  );

  const renderEmptyDiscover = () => (
    <EmptyState
      image={require("../../assets/images/empty-discover.png")}
      title="Building your recommendations"
      description="Keep shuffling to help us understand your taste"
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
          />
        )}
        ListHeaderComponent={songs.length > 0 ? renderHeader : null}
        ListEmptyComponent={renderEmptyDiscover}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.dark.primary}
          />
        }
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
  },
  emptyListContent: {
    flex: 1,
    justifyContent: "center",
  },
  header: {
    marginBottom: Spacing.xl,
  },
  separator: {
    height: Spacing.md,
  },
});
