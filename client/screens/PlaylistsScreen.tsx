import React, { useState, useCallback } from "react";
import { StyleSheet, View, FlatList, RefreshControl, TextInput, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import Animated, { FadeInUp } from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { EmptyState } from "@/components/EmptyState";
import { PlaylistCard, ViewMode } from "@/components/PlaylistCard";
import { useTheme } from "@/hooks/useTheme";
import { usePlaylists } from "@/contexts/PlaylistContext";
import { Spacing, BorderRadius } from "@/constants/theme";
import { RootStackParamList } from "@/navigation/RootStackNavigator";
import { Playlist } from "@/types/music";

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function PlaylistsScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const tabBarHeight = useBottomTabBarHeight();
  const { theme } = useTheme();
  const navigation = useNavigation<NavigationProp>();
  const { playlists } = usePlaylists();

  const [searchQuery, setSearchQuery] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("grid");

  const filteredPlaylists = playlists.filter((playlist) =>
    playlist.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setTimeout(() => {
      setRefreshing(false);
    }, 1000);
  }, []);

  const handlePlaylistPress = (playlist: Playlist) => {
    navigation.navigate("PlaylistDetail", { playlistId: playlist.id });
  };

  const handleCreatePlaylist = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigation.navigate("CreatePlaylist");
  };

  const toggleViewMode = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setViewMode(viewMode === "grid" ? "list" : "grid");
  };

  const renderHeader = () => (
    <Animated.View entering={FadeInUp.duration(400)} style={styles.header}>
      <View style={styles.playlistCountRow}>
        <View style={[styles.accentBar, { backgroundColor: theme.primary }]} />
        <ThemedText type="caption" secondary>
          {playlists.length} {playlists.length === 1 ? "playlist" : "playlists"}
        </ThemedText>
      </View>
      <View style={styles.headerRow}>
        <View style={[styles.searchContainer, { backgroundColor: theme.backgroundDefault, borderColor: theme.border }]}>
          <Feather name="search" size={18} color={theme.textSecondary} />
          <TextInput
            style={[styles.searchInput, { color: theme.text }]}
            placeholder="Search playlists..."
            placeholderTextColor={theme.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 ? (
            <Pressable onPress={() => setSearchQuery("")}>
              <Feather name="x" size={18} color={theme.textSecondary} />
            </Pressable>
          ) : null}
        </View>
        <Pressable 
          onPress={toggleViewMode} 
          style={[styles.viewToggle, { backgroundColor: theme.backgroundDefault, borderColor: theme.border, borderWidth: 1 }]}
        >
          <Feather 
            name={viewMode === "grid" ? "list" : "grid"} 
            size={20} 
            color={theme.text} 
          />
        </Pressable>
      </View>
      <Pressable
        onPress={handleCreatePlaylist}
        style={[styles.createButton, { backgroundColor: theme.primarySubtle }]}
      >
        <Feather name="plus-circle" size={20} color={theme.primary} />
        <ThemedText type="body" style={{ color: theme.primary }}>
          Create Playlist
        </ThemedText>
      </Pressable>
    </Animated.View>
  );

  const renderEmptyPlaylists = () => (
    <EmptyState
      image={require("../../assets/images/empty-playlists.png")}
      title="No playlists yet"
      description="Create your first playlist to start shuffling"
      actionLabel="Create Playlist"
      onAction={handleCreatePlaylist}
    />
  );

  const renderEmptySearch = () => (
    <View style={styles.emptySearch}>
      <Feather name="search" size={40} color={theme.textSecondary} />
      <ThemedText type="body" secondary style={styles.emptySearchText}>
        No playlists match "{searchQuery}"
      </ThemedText>
    </View>
  );

  const renderGridItem = ({ item, index }: { item: Playlist; index: number }) => (
    <PlaylistCard
      playlist={item}
      onPress={() => handlePlaylistPress(item)}
      index={index}
      viewMode="grid"
    />
  );

  const renderListItem = ({ item, index }: { item: Playlist; index: number }) => (
    <PlaylistCard
      playlist={item}
      onPress={() => handlePlaylistPress(item)}
      index={index}
      viewMode="list"
    />
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
      {viewMode === "grid" ? (
        <FlatList
          key="grid"
          style={styles.list}
          contentContainerStyle={[
            styles.listContent,
            {
              paddingTop: headerHeight + Spacing.xl,
              paddingBottom: tabBarHeight + Spacing.xl,
            },
            playlists.length === 0 && styles.emptyListContent,
          ]}
          scrollIndicatorInsets={{ bottom: insets.bottom }}
          data={filteredPlaylists}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={styles.row}
          renderItem={renderGridItem}
          ListHeaderComponent={playlists.length > 0 ? renderHeader : null}
          ListEmptyComponent={
            playlists.length === 0
              ? renderEmptyPlaylists
              : searchQuery.length > 0
              ? renderEmptySearch
              : null
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.primary}
            />
          }
        />
      ) : (
        <FlatList
          key="list"
          style={styles.list}
          contentContainerStyle={[
            styles.listContent,
            {
              paddingTop: headerHeight + Spacing.xl,
              paddingBottom: tabBarHeight + Spacing.xl,
            },
            playlists.length === 0 && styles.emptyListContent,
          ]}
          scrollIndicatorInsets={{ bottom: insets.bottom }}
          data={filteredPlaylists}
          keyExtractor={(item) => item.id}
          renderItem={renderListItem}
          ItemSeparatorComponent={() => <View style={styles.listSeparator} />}
          ListHeaderComponent={playlists.length > 0 ? renderHeader : null}
          ListEmptyComponent={
            playlists.length === 0
              ? renderEmptyPlaylists
              : searchQuery.length > 0
              ? renderEmptySearch
              : null
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.primary}
            />
          }
        />
      )}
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
    marginBottom: Spacing.lg,
  },
  playlistCountRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  accentBar: {
    width: 4,
    height: 16,
    borderRadius: 2,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  searchContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.md,
    height: 44,
    borderRadius: BorderRadius.md,
    gap: Spacing.sm,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
  },
  viewToggle: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  createButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    borderRadius: BorderRadius.sm,
    padding: Spacing.md,
    marginTop: Spacing.md,
  },
  row: {
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  listSeparator: {
    height: Spacing.sm,
  },
  emptySearch: {
    paddingVertical: Spacing["4xl"],
    alignItems: "center",
    gap: Spacing.md,
  },
  emptySearchText: {
    textAlign: "center",
  },
});
