import React, { useState, useCallback, useMemo } from "react";
import { StyleSheet, View, FlatList, RefreshControl, Pressable, Modal } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import Animated, { FadeInUp } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";

import { ThemedText } from "@/components/ThemedText";
import { ShuffleHistoryCard } from "@/components/ShuffleHistoryCard";
import { Card } from "@/components/Card";
import { useTheme } from "@/hooks/useTheme";
import { usePlayer } from "@/contexts/PlayerContext";
import { usePlaylists } from "@/contexts/PlaylistContext";
import { Spacing, BorderRadius, Gradients } from "@/constants/theme";
import { RootStackParamList } from "@/navigation/RootStackNavigator";
import { smartShuffle } from "@/data/mockData";
import { ShuffleHistory } from "@/types/music";
import { Feather } from "@expo/vector-icons";

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const tabBarHeight = useBottomTabBarHeight();
  const { theme } = useTheme();
  const navigation = useNavigation<NavigationProp>();
  const { play } = usePlayer();
  const { playlists, shuffleHistory, favoriteShuffles, addShuffleHistory, toggleShuffleFavorite, clearShuffleHistory } = usePlaylists();
  
  const [refreshing, setRefreshing] = useState(false);
  const [isShuffling, setIsShuffling] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const greeting = useMemo(() => getGreeting(), []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setTimeout(() => {
      setRefreshing(false);
    }, 1000);
  }, []);

  const handleShuffleAll = () => {
    const allSongs = playlists.flatMap(p => p.songs);
    if (allSongs.length > 0) {
      setIsShuffling(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      
      const shuffled = smartShuffle(allSongs);
      
      addShuffleHistory("all", "All Songs", shuffled.length);
      
      if (shuffled.length > 0) {
        play(shuffled[0], shuffled);
      }
      
      setTimeout(() => {
        setIsShuffling(false);
        navigation.navigate("ShuffleResult", {
          playlistId: "all",
          playlistName: "All Songs",
        });
      }, 500);
    }
  };

  const handleHistoryPress = (item: ShuffleHistory) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    const songsToShuffle = item.playlistId === "all"
      ? playlists.flatMap(p => p.songs)
      : playlists.find(p => p.id === item.playlistId)?.songs || [];

    if (songsToShuffle.length > 0) {
      const shuffled = smartShuffle(songsToShuffle);
      addShuffleHistory(item.playlistId, item.playlistName, shuffled.length);
      play(shuffled[0], shuffled);
      navigation.navigate("ShuffleResult", {
        playlistId: item.playlistId,
        playlistName: item.playlistName,
      });
    }
  };

  const totalSongs = playlists.reduce((acc, p) => acc + p.songs.length, 0);
  const totalShuffles = shuffleHistory.length;

  const renderHeader = () => (
    <View style={styles.header}>
      <Animated.View entering={FadeInUp.duration(400).delay(0)} style={styles.welcomeSection}>
        <ThemedText type="h3">{greeting}</ThemedText>
        <ThemedText type="body" secondary style={styles.subtitle}>
          {"Let's find your perfect mix"}
        </ThemedText>
      </Animated.View>

      <Animated.View entering={FadeInUp.duration(400).delay(100)} style={styles.statsRow}>
        <View style={[styles.statCard, { backgroundColor: theme.backgroundDefault }]}>
          <Feather name="list" size={20} color={theme.primary} />
          <ThemedText type="h4" style={styles.statNumber}>{playlists.length}</ThemedText>
          <ThemedText type="caption" secondary>{"Playlists"}</ThemedText>
        </View>
        <View style={[styles.statCard, { backgroundColor: theme.backgroundDefault }]}>
          <Feather name="music" size={20} color={theme.primary} />
          <ThemedText type="h4" style={styles.statNumber}>{totalSongs}</ThemedText>
          <ThemedText type="caption" secondary>{"Songs"}</ThemedText>
        </View>
        <View style={[styles.statCard, { backgroundColor: theme.backgroundDefault }]}>
          <Feather name="shuffle" size={20} color={theme.primary} />
          <ThemedText type="h4" style={styles.statNumber}>{totalShuffles}</ThemedText>
          <ThemedText type="caption" secondary>{"Shuffles"}</ThemedText>
        </View>
      </Animated.View>

      <Animated.View entering={FadeInUp.duration(400).delay(200)}>
        <Pressable
          onPress={handleShuffleAll}
          disabled={isShuffling || totalSongs === 0}
          style={[styles.heroCard, { opacity: isShuffling || totalSongs === 0 ? 0.5 : 1 }]}
        >
          <LinearGradient
            colors={Gradients.primaryButton as unknown as string[]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroGradient}
          >
            <Feather name="shuffle" size={28} color="#FFFFFF" />
            <View style={styles.heroTextContainer}>
              <ThemedText type="headline" style={styles.heroTitle}>
                {"Shuffle All Songs"}
              </ThemedText>
              <ThemedText type="small" style={styles.heroSubtitle}>
                {totalSongs > 0 ? `Mix all ${totalSongs} songs together` : "Add songs to get started"}
              </ThemedText>
            </View>
          </LinearGradient>
        </Pressable>
      </Animated.View>

      <Animated.View entering={FadeInUp.duration(400).delay(300)}>
        <Card
          elevation={1}
          style={styles.quickActionCard}
          onPress={() => navigation.navigate("Main", { screen: "PlaylistsTab" })}
        >
          <View style={styles.quickActionContent}>
            <View style={[styles.quickActionIcon, { backgroundColor: theme.primarySubtle }]}>
              <Feather name="music" size={20} color={theme.primary} />
            </View>
            <View style={styles.quickActionText}>
              <ThemedText type="headline">{"Your Playlists"}</ThemedText>
              <ThemedText type="caption" secondary>
                {`${playlists.length} playlists with ${totalSongs} songs`}
              </ThemedText>
            </View>
            <Feather name="chevron-right" size={20} color={theme.textSecondary} />
          </View>
        </Card>
      </Animated.View>

      <Animated.View entering={FadeInUp.duration(400).delay(400)} style={styles.favoritesSection}>
        <ThemedText type="headline" style={styles.sectionTitle}>
          {"Favorite Shuffles"}
        </ThemedText>
        {favoriteShuffles.length > 0 ? (
          favoriteShuffles.map((fav, i) => (
            <View key={fav.id} style={i < favoriteShuffles.length - 1 ? styles.favoriteItem : undefined}>
              <ShuffleHistoryCard
                history={fav}
                onPress={() => handleHistoryPress(fav)}
                onToggleFavorite={() => toggleShuffleFavorite(fav.id)}
                index={0}
              />
            </View>
          ))
        ) : (
          <ThemedText type="body" secondary style={styles.emptyFavoritesText}>
            {"Tap the heart on any shuffle to save it here"}
          </ThemedText>
        )}
      </Animated.View>

      {shuffleHistory.length > 0 ? (
        <Animated.View entering={FadeInUp.duration(400).delay(500)}>
          <View style={styles.sectionHeaderRow}>
            <View style={[styles.accentBar, { backgroundColor: theme.primary }]} />
            <ThemedText type="headline" style={{ flex: 1 }}>{"Recent Shuffles"}</ThemedText>
            <Pressable
              onPress={() => setShowClearConfirm(true)}
              hitSlop={8}
              testID="button-clear-history"
            >
              <Feather name="trash-2" size={18} color="#EF4444" />
            </Pressable>
          </View>
        </Animated.View>
      ) : null}
    </View>
  );

  const renderEmptyHistory = () => (
    <View style={styles.emptyHistoryContainer}>
      <View style={[styles.emptyIconContainer, { backgroundColor: theme.primarySubtle }]}>
        <Feather name="shuffle" size={28} color={theme.primary} />
      </View>
      <ThemedText type="body" secondary style={styles.emptyHistoryText}>
        {"Hit shuffle to start mixing your music!"}
      </ThemedText>
      <ThemedText type="caption" secondary style={styles.emptyHistorySubtext}>
        {"Your recent shuffles will appear here"}
      </ThemedText>
    </View>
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
        ]}
        scrollIndicatorInsets={{ bottom: insets.bottom }}
        data={shuffleHistory.slice(0, 5)}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          <ShuffleHistoryCard
            history={item}
            onPress={() => handleHistoryPress(item)}
            onToggleFavorite={() => toggleShuffleFavorite(item.id)}
            index={index}
          />
        )}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmptyHistory}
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
        visible={showClearConfirm}
        transparent
        animationType="fade"
        onRequestClose={() => setShowClearConfirm(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setShowClearConfirm(false)}
        >
          <Pressable
            style={[styles.modalContent, { backgroundColor: theme.cardBackground }]}
            onPress={(e) => e.stopPropagation()}
          >
            <ThemedText type="title" style={styles.modalTitle}>
              {"Clear Shuffle History?"}
            </ThemedText>
            <ThemedText type="body" secondary style={styles.modalMessage}>
              {"This will remove all your recent shuffle entries. This cannot be undone."}
            </ThemedText>
            <View style={styles.modalButtons}>
              <Pressable
                style={[styles.modalButton, { backgroundColor: theme.backgroundSecondary }]}
                onPress={() => setShowClearConfirm(false)}
                testID="button-cancel-clear"
              >
                <ThemedText type="body" style={{ fontWeight: "600" }}>{"Cancel"}</ThemedText>
              </Pressable>
              <Pressable
                style={[styles.modalButton, { backgroundColor: "#EF4444" }]}
                onPress={async () => {
                  await clearShuffleHistory();
                  setShowClearConfirm(false);
                }}
                testID="button-confirm-clear"
              >
                <ThemedText type="body" style={{ fontWeight: "600", color: "#FFFFFF" }}>{"Clear"}</ThemedText>
              </Pressable>
            </View>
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
  header: {
    marginBottom: Spacing.lg,
  },
  welcomeSection: {
    marginBottom: Spacing.lg,
  },
  subtitle: {
    marginTop: Spacing.xs,
  },
  statsRow: {
    flexDirection: "row",
    gap: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  statCard: {
    flex: 1,
    alignItems: "center",
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    gap: Spacing.xs,
  },
  statNumber: {
    fontWeight: "700",
  },
  heroCard: {
    marginBottom: Spacing["2xl"],
    borderRadius: BorderRadius.xl,
    overflow: "hidden",
  },
  heroGradient: {
    height: 120,
    borderRadius: BorderRadius.xl,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.xl,
    gap: Spacing.lg,
  },
  heroTextContainer: {
    flex: 1,
  },
  heroTitle: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  heroSubtitle: {
    color: "rgba(255,255,255,0.8)",
    marginTop: Spacing.xs,
  },
  quickActionCard: {
    marginBottom: Spacing["2xl"],
  },
  quickActionContent: {
    flexDirection: "row",
    alignItems: "center",
  },
  quickActionIcon: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.sm,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Spacing.md,
  },
  quickActionText: {
    flex: 1,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  accentBar: {
    width: 4,
    height: 20,
    borderRadius: 2,
  },
  sectionTitle: {
    marginBottom: Spacing.md,
  },
  separator: {
    height: Spacing.md,
  },
  emptyHistoryContainer: {
    paddingVertical: Spacing["3xl"],
    alignItems: "center",
  },
  emptyIconContainer: {
    width: 56,
    height: 56,
    borderRadius: BorderRadius.full,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.md,
  },
  emptyHistoryText: {
    textAlign: "center",
  },
  emptyHistorySubtext: {
    textAlign: "center",
    marginTop: Spacing.xs,
  },
  favoriteItem: {
    marginBottom: Spacing.md,
  },
  favoritesSection: {
    marginBottom: Spacing.xl,
  },
  emptyFavoritesText: {
    textAlign: "center",
    paddingVertical: Spacing.lg,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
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
    gap: Spacing.sm,
  },
  modalButton: {
    flex: 1,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    alignItems: "center",
  },
});
