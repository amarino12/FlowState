import React, { useState } from "react";
import { StyleSheet, View, TextInput, ScrollView, Image, Pressable, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useNavigation } from "@react-navigation/native";
import Animated, { FadeIn } from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";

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
  const [avatarUri, setAvatarUri] = useState<string | undefined>(user?.avatarUrl);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handlePickImage = async () => {
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      setErrorMessage("Photo library access is needed to change your avatar.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (!result.canceled && result.assets[0]) {
      setAvatarUri(result.assets[0].uri);
      setErrorMessage("");
    }
  };

  const handleSave = async () => {
    if (!displayName.trim() || isSaving) return;
    setIsSaving(true);
    setErrorMessage("");
    try {
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      await updateProfile(displayName.trim(), avatarUri);
      navigation.goBack();
    } catch (error: any) {
      setErrorMessage(error.message || "Failed to save changes");
    } finally {
      setIsSaving(false);
    }
  };

  const hasChanges =
    displayName.trim() !== user?.displayName ||
    avatarUri !== user?.avatarUrl;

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
          <Pressable onPress={handlePickImage} style={styles.avatarContainer}>
            <Image
              source={
                avatarUri
                  ? { uri: avatarUri }
                  : require("../../assets/images/default-avatar.png")
              }
              style={styles.avatar}
            />
            <View style={[styles.editBadge, { backgroundColor: Colors.dark.primary }]}>
              <Feather name="camera" size={14} color={theme.buttonText} />
            </View>
          </Pressable>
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
          testID="input-display-name"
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

        {errorMessage ? (
          <View style={styles.errorContainer}>
            <Feather name="alert-circle" size={14} color={Colors.dark.error} />
            <ThemedText type="caption" style={styles.errorText}>
              {errorMessage}
            </ThemedText>
          </View>
        ) : null}

        <Button
          onPress={handleSave}
          disabled={!hasChanges || !displayName.trim() || isSaving}
          style={styles.saveButton}
          testID="button-save-profile"
        >
          {isSaving ? "Saving..." : "Save Changes"}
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
  errorContainer: {
    flexDirection: "row",
    alignItems: "center",
    padding: Spacing.md,
    backgroundColor: "rgba(239, 68, 68, 0.1)",
    borderRadius: BorderRadius.sm,
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  errorText: {
    color: Colors.dark.error,
    flex: 1,
  },
  saveButton: {
    marginTop: Spacing.lg,
  },
});
