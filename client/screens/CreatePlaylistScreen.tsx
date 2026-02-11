import React, { useState } from "react";
import { StyleSheet, View, TextInput, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useNavigation } from "@react-navigation/native";
import Animated, { FadeIn } from "react-native-reanimated";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { Button } from "@/components/Button";
import { useTheme } from "@/hooks/useTheme";
import { usePlaylists } from "@/contexts/PlaylistContext";
import { Spacing, Colors, BorderRadius } from "@/constants/theme";

export default function CreatePlaylistScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const { theme } = useTheme();
  const navigation = useNavigation();
  const { createPlaylist } = usePlaylists();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const [isCreating, setIsCreating] = useState(false);

  const handleCreate = async () => {
    if (name.trim() && !isCreating) {
      setIsCreating(true);
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        await createPlaylist(name.trim(), description.trim() || undefined);
        navigation.goBack();
      } catch (error) {
        console.error('Failed to create playlist:', error);
      } finally {
        setIsCreating(false);
      }
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.backgroundRoot }]}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: headerHeight + Spacing.xl,
          paddingBottom: insets.bottom + Spacing.xl,
        },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <Animated.View entering={FadeIn.duration(400)}>
        <ThemedText type="caption" secondary style={styles.label}>
          PLAYLIST NAME
        </ThemedText>
        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: theme.backgroundDefault,
              color: theme.text,
            },
          ]}
          placeholder="Enter playlist name"
          placeholderTextColor={theme.textSecondary}
          value={name}
          onChangeText={setName}
          autoFocus
        />

        <ThemedText type="caption" secondary style={styles.label}>
          DESCRIPTION (OPTIONAL)
        </ThemedText>
        <TextInput
          style={[
            styles.input,
            styles.textArea,
            {
              backgroundColor: theme.backgroundDefault,
              color: theme.text,
            },
          ]}
          placeholder="Add a description..."
          placeholderTextColor={theme.textSecondary}
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={4}
          textAlignVertical="top"
        />

        <Button
          onPress={handleCreate}
          disabled={!name.trim()}
          style={styles.createButton}
        >
          Create Playlist
        </Button>
      </Animated.View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.lg,
  },
  label: {
    marginBottom: Spacing.sm,
    marginLeft: Spacing.xs,
    letterSpacing: 0.5,
  },
  input: {
    height: Spacing.inputHeight,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.md,
    fontSize: 16,
    marginBottom: Spacing.xl,
  },
  textArea: {
    height: 120,
    paddingTop: Spacing.md,
  },
  createButton: {
    marginTop: Spacing.lg,
  },
});
