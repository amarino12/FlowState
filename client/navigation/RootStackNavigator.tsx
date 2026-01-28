import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { HeaderButton } from "@react-navigation/elements";
import { Feather } from "@expo/vector-icons";

import MainTabNavigator from "@/navigation/MainTabNavigator";
import PlaylistDetailScreen from "@/screens/PlaylistDetailScreen";
import ShuffleResultScreen from "@/screens/ShuffleResultScreen";
import SettingsScreen from "@/screens/SettingsScreen";
import CreatePlaylistScreen from "@/screens/CreatePlaylistScreen";
import { useScreenOptions } from "@/hooks/useScreenOptions";
import { useTheme } from "@/hooks/useTheme";
import { Colors } from "@/constants/theme";

export type RootStackParamList = {
  Main: { screen?: string } | undefined;
  PlaylistDetail: { playlistId: string };
  ShuffleResult: { playlistId: string; playlistName: string };
  Settings: undefined;
  CreatePlaylist: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootStackNavigator() {
  const screenOptions = useScreenOptions({ transparent: false });
  const { theme } = useTheme();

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
      <Stack.Screen
        name="Main"
        component={MainTabNavigator}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="PlaylistDetail"
        component={PlaylistDetailScreen}
        options={{
          headerTitle: "Playlist",
          headerTransparent: false,
        }}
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
        options={{
          headerTitle: "Settings",
          headerTransparent: true,
          presentation: "modal",
        }}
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
    </Stack.Navigator>
  );
}
