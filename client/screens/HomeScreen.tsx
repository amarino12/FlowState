import React, { useState, useCallback } from "react";
import { StyleSheet, View, FlatList, RefreshControl } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import Animated, { FadeIn } from "react-native-reanimated";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { EmptyState } from "@/components/EmptyState";
import { ShuffleHistoryCard } from "@/components/ShuffleHistoryCard";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, Colors, BorderRadius } from "@/constants/theme";
import { RootStackParamList } from "@/navigation/RootStackNavigator";
import { mockShuffleHistory, mockPlaylists, smartShuffle } from "@/data/mockData";
import { ShuffleHistory } from "@/types/music";
import { Feather } from "@expo/vector-icons";

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const tabBarHeight = useBottomTabBarHeight();
  const { theme } = useTheme();
  const navigation = useNavigation<NavigationProp>();
  
  const [history, setHistory] = useState<ShuffleHistory[]>(mockShuffleHistory);
  const [refreshing, setRefreshing] = useState(false);
  const [isShuffling, setIsShuffling] = useState(false);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setTimeout(() => {
      setRefreshing(false);
    }, 1000);
  }, []);

  const handleShuffleAll = () => {
    const allSongs = mockPlaylists.flatMap(p => p.songs);
    if (allSongs.length > 0) {
      setIsShuffling(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      
      const shuffled = smartShuffle(allSongs);
      
      const newHistory: ShuffleHistory = {
        id: Date.now().toString(),
        playlistId: "all",
        playlistName: "All Songs",
        timestamp: new Date(),
        songCount: shuffled.length,
      };
      
      setHistory([newHistory, ...history]);
      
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
    navigation.navigate("PlaylistDetail", { playlistId: item.playlistId });
  };

  const renderHeader = () => (
    <Animated.View entering={FadeIn.duration(400)} style={styles.header}>
      <View style={styles.welcomeSection}>
        <ThemedText type="h3">Welcome back</ThemedText>
        <ThemedText type="body" secondary style={styles.subtitle}>
          Ready for a fresh shuffle?
        </ThemedText>
      </View>

      <Card
        elevation={1}
        style={styles.quickActionCard}
        onPress={() => navigation.navigate("Main", { screen: "PlaylistsTab" })}
      >
        <View style={styles.quickActionContent}>
          <View style={[styles.quickActionIcon, { backgroundColor: theme.backgroundSecondary }]}>
            <Feather name="music" size={20} color={Colors.dark.primary} />
          </View>
          <View style={styles.quickActionText}>
            <ThemedText type="headline">Your Playlists</ThemedText>
            <ThemedText type="caption" secondary>
              {mockPlaylists.length} playlists ready to shuffle
            </ThemedText>
          </View>
          <Feather name="chevron-right" size={20} color={theme.textSecondary} />
        </View>
      </Card>

      <Button 
        onPress={handleShuffleAll} 
        style={styles.shuffleAllButton}
        disabled={isShuffling || mockPlaylists.length === 0}
      >
        <View style={styles.shuffleAllContent}>
          <Feather name="shuffle" size={20} color={theme.buttonText} />
          <ThemedText type="body" style={{ color: theme.buttonText, fontWeight: "600", marginLeft: Spacing.sm }}>
            Shuffle All Songs
          </ThemedText>
        </View>
      </Button>

      <ThemedText type="headline" style={styles.sectionTitle}>
        Recent Shuffles
      </ThemedText>
    </Animated.View>
  );

  const renderEmptyHistory = () => (
    <EmptyState
      image={require("../../assets/images/empty-shuffle.png")}
      title="No shuffle history yet"
      description="Tap the shuffle button to start mixing up your playlists"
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
          history.length === 0 && styles.emptyListContent,
        ]}
        scrollIndicatorInsets={{ bottom: insets.bottom }}
        data={history}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          <ShuffleHistoryCard
            history={item}
            onPress={() => handleHistoryPress(item)}
            index={index}
          />
        )}
        ListHeaderComponent={history.length > 0 ? renderHeader : null}
        ListEmptyComponent={renderEmptyHistory}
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
    marginBottom: Spacing.lg,
  },
  welcomeSection: {
    marginBottom: Spacing.xl,
  },
  subtitle: {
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
  sectionTitle: {
    marginBottom: Spacing.md,
  },
  separator: {
    height: Spacing.md,
  },
  shuffleAllButton: {
    marginBottom: Spacing["2xl"],
  },
  shuffleAllContent: {
    flexDirection: "row",
    alignItems: "center",
  },
});
