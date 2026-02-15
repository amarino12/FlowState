import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { HeaderButton } from "@react-navigation/elements";
import { Feather } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import * as Haptics from "expo-haptics";

import PlaylistsScreen from "@/screens/PlaylistsScreen";
import { useScreenOptions } from "@/hooks/useScreenOptions";
import { useTheme } from "@/hooks/useTheme";
import { RootStackParamList } from "@/navigation/RootStackNavigator";

export type PlaylistsStackParamList = {
  Playlists: undefined;
};

const Stack = createNativeStackNavigator<PlaylistsStackParamList>();

function AddPlaylistButton() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { theme } = useTheme();

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigation.navigate("CreatePlaylist");
  };

  return (
    <HeaderButton onPress={handlePress}>
      <Feather name="plus" size={22} color={theme.primary} />
    </HeaderButton>
  );
}

export default function PlaylistsStackNavigator() {
  const screenOptions = useScreenOptions();
  const { theme } = useTheme();

  return (
    <Stack.Navigator
      screenOptions={{
        ...screenOptions,
        headerStyle: {
          backgroundColor: theme.backgroundRoot,
        },
        contentStyle: {
          backgroundColor: theme.backgroundRoot,
        },
      }}
    >
      <Stack.Screen
        name="Playlists"
        component={PlaylistsScreen}
        options={{
          headerTitle: "Playlists",
          headerRight: () => <AddPlaylistButton />,
        }}
      />
    </Stack.Navigator>
  );
}
