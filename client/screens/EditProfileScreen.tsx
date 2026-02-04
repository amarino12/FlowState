import React, { useState } from "react";
import { StyleSheet, View, TextInput, ScrollView, Image, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useNavigation } from "@react-navigation/native";
import Animated, { FadeIn } from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { Button } from "@/components/Button";
import { useTheme } from "@/hooks/useTheme";
import { useAuth } from "@/contexts/AuthContext";
import { Spacing, Colors, BorderRadius } from "@/constants/theme";

export default function EditProfileScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const { theme } = useTheme();
  const navigation = useNavigation();
  const { user, updateProfile, isGuest } = useAuth();

  const [displayName, setDisplayName] = useState(user?.displayName || "");

  const handleSave = () => {
    if (displayName.trim()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      updateProfile(displayName.trim());
      navigation.goBack();
    }
  };

  const hasChanges = displayName.trim() !== user?.displayName;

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
        <View style={styles.avatarSection}>
          <View style={styles.avatarContainer}>
            <Image
              source={
                user?.avatarUrl
                  ? { uri: user.avatarUrl }
                  : require("../../assets/images/default-avatar.png")
              }
              style={styles.avatar}
            />
            <View style={[styles.editBadge, { backgroundColor: Colors.dark.primary }]}>
              <Feather name="camera" size={14} color={theme.buttonText} />
            </View>
          </View>
          <ThemedText type="caption" secondary style={styles.avatarHint}>
            Tap to change photo
          </ThemedText>
        </View>

        <ThemedText type="caption" secondary style={styles.label}>
          DISPLAY NAME
        </ThemedText>
        <TextInput
          style={[
            styles.input,
            {
              backgroundColor: theme.backgroundDefault,
              color: theme.text,
            },
          ]}
          placeholder="Enter your name"
          placeholderTextColor={theme.textSecondary}
          value={displayName}
          onChangeText={setDisplayName}
          autoCapitalize="words"
        />

        <ThemedText type="caption" secondary style={styles.label}>
          EMAIL
        </ThemedText>
        <View style={[styles.input, styles.disabledInput, { backgroundColor: theme.backgroundDefault }]}>
          <ThemedText type="body" secondary>
            {user?.email}
          </ThemedText>
        </View>

        {isGuest ? (
          <View style={styles.guestNotice}>
            <Feather name="info" size={16} color={Colors.dark.primary} />
            <ThemedText type="caption" secondary style={styles.guestNoticeText}>
              Sign up to save your profile permanently
            </ThemedText>
          </View>
        ) : null}

        <Button
          onPress={handleSave}
          disabled={!hasChanges || !displayName.trim()}
          style={styles.saveButton}
        >
          Save Changes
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
  avatarSection: {
    alignItems: "center",
    marginBottom: Spacing["2xl"],
  },
  avatarContainer: {
    position: "relative",
    marginBottom: Spacing.sm,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  editBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarHint: {
    opacity: 0.6,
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
    justifyContent: "center",
  },
  disabledInput: {
    opacity: 0.6,
  },
  guestNotice: {
    flexDirection: "row",
    alignItems: "center",
    padding: Spacing.md,
    backgroundColor: "rgba(168, 85, 247, 0.1)",
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.xl,
    gap: Spacing.sm,
  },
  guestNoticeText: {
    flex: 1,
  },
  saveButton: {
    marginTop: Spacing.lg,
  },
});
