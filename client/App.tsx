import React, { useEffect } from "react";
import { StyleSheet, View, ActivityIndicator } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import {
  useFonts,
  Inter_400Regular,
  Inter_600SemiBold,
  Inter_700Bold,
} from "@expo-google-fonts/inter";

import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/query-client";

import RootStackNavigator from "@/navigation/RootStackNavigator";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { PlayerProvider } from "@/contexts/PlayerContext";
import { PlaylistProvider } from "@/contexts/PlaylistContext";
import { AppleMusicProvider } from "@/contexts/AppleMusicContext";
import { SpotifyProvider } from "@/contexts/SpotifyContext";
import { Colors } from "@/constants/theme";

SplashScreen.preventAutoHideAsync();

function AppContent() {
  const { isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.dark.primary} />
      </View>
    );
  }

  return <RootStackNavigator />;
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <SafeAreaProvider>
          <GestureHandlerRootView style={styles.root}>
            <KeyboardProvider>
              <AuthProvider>
                <SpotifyProvider>
                <AppleMusicProvider>
                <PlaylistProvider>
                <PlayerProvider>
                  <NavigationContainer
                    theme={{
                      dark: true,
                      colors: {
                        primary: Colors.dark.primary,
                        background: Colors.dark.backgroundRoot,
                        card: Colors.dark.backgroundDefault,
                        text: Colors.dark.text,
                        border: Colors.dark.border,
                        notification: Colors.dark.primary,
                      },
                      fonts: {
                        regular: {
                          fontFamily: "Inter_400Regular",
                          fontWeight: "400",
                        },
                        medium: {
                          fontFamily: "Inter_600SemiBold",
                          fontWeight: "600",
                        },
                        bold: {
                          fontFamily: "Inter_700Bold",
                          fontWeight: "700",
                        },
                        heavy: {
                          fontFamily: "Inter_700Bold",
                          fontWeight: "700",
                        },
                      },
                    }}
                  >
                    <AppContent />
                  </NavigationContainer>
                  <StatusBar style="light" />
                  </PlayerProvider>
                  </PlaylistProvider>
                </AppleMusicProvider>
                </SpotifyProvider>
              </AuthProvider>
            </KeyboardProvider>
          </GestureHandlerRootView>
        </SafeAreaProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.dark.backgroundRoot,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Colors.dark.backgroundRoot,
  },
});
