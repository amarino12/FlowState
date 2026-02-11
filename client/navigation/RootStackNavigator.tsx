import React from "react";
import { Platform } from "react-native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { HeaderButton } from "@react-navigation/elements";
import { Feather } from "@expo/vector-icons";

import MainTabNavigator from "@/navigation/MainTabNavigator";
import PlaylistDetailScreen from "@/screens/PlaylistDetailScreen";
import ShuffleResultScreen from "@/screens/ShuffleResultScreen";
import SettingsScreen from "@/screens/SettingsScreen";
import CreatePlaylistScreen from "@/screens/CreatePlaylistScreen";
import EditProfileScreen from "@/screens/EditProfileScreen";
import NowPlayingScreen from "@/screens/NowPlayingScreen";
import LoginScreen from "@/screens/LoginScreen";
import { useScreenOptions } from "@/hooks/useScreenOptions";
import { useAuth } from "@/contexts/AuthContext";
import { Colors } from "@/constants/theme";

export type RootStackParamList = {
  Login: undefined;
  Main: { screen?: string } | undefined;
  PlaylistDetail: { playlistId: string };
  ShuffleResult: { playlistId: string; playlistName: string };
  Settings: undefined;
  CreatePlaylist: undefined;
  EditProfile: undefined;
  NowPlaying: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootStackNavigator() {
  const screenOptions = useScreenOptions({ transparent: false });
  const { isAuthenticated } = useAuth();

  return (
    <Stack.Navigator
      screenOptions={{
        ...screenOptions,
        headerStyle: {
          backgroundColor: Colors.dark.backgroundRoot,
        },
        headerTintColor: Colors.dark.text,
        contentStyle: {
          backgroundColor: Colors.dark.backgroundRoot,
        },
      }}
    >
      {!isAuthenticated ? (
        <Stack.Screen
          name="Login"
          component={LoginScreen}
          options={{ headerShown: false }}
        />
      ) : (
        <>
          <Stack.Screen
            name="Main"
            component={MainTabNavigator}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="PlaylistDetail"
            component={PlaylistDetailScreen}
            options={({ navigation }) => ({
              headerTitle: "Playlist",
              headerTransparent: false,
              headerLeft: () => (
                <HeaderButton onPress={() => navigation.goBack()}>
                  <Feather name="chevron-left" size={24} color={Colors.dark.text} />
                </HeaderButton>
              ),
            })}
          />
          <Stack.Screen
            name="ShuffleResult"
            component={ShuffleResultScreen}
            options={{
              headerTitle: "Shuffle Complete",
              headerTransparent: false,
              presentation: "modal",
            }}
          />
          <Stack.Screen
            name="Settings"
            component={SettingsScreen}
            options={({ navigation }) => ({
              headerTitle: "Settings",
              headerTransparent: true,
              presentation: "modal",
              headerLeft: () => (
                <HeaderButton onPress={() => navigation.goBack()}>
                  <Feather name="chevron-left" size={24} color={Colors.dark.text} />
                </HeaderButton>
              ),
            })}
          />
          <Stack.Screen
            name="CreatePlaylist"
            component={CreatePlaylistScreen}
            options={{
              headerTitle: "New Playlist",
              headerTransparent: true,
              presentation: "modal",
            }}
          />
          <Stack.Screen
            name="EditProfile"
            component={EditProfileScreen}
            options={{
              headerTitle: "Edit Profile",
              headerTransparent: true,
              presentation: "modal",
            }}
          />
          <Stack.Screen
            name="NowPlaying"
            component={NowPlayingScreen}
            options={{
              headerShown: false,
              presentation: "fullScreenModal",
              animation: "slide_from_bottom",
            }}
          />
        </>
      )}
    </Stack.Navigator>
  );
}
