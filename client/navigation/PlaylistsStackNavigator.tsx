import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { HeaderButton } from "@react-navigation/elements";
import { Feather } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import * as Haptics from "expo-haptics";

import PlaylistsScreen from "@/screens/PlaylistsScreen";
import { useScreenOptions } from "@/hooks/useScreenOptions";
import { Colors } from "@/constants/theme";
import { RootStackParamList } from "@/navigation/RootStackNavigator";

export type PlaylistsStackParamList = {
  Playlists: undefined;
};

const Stack = createNativeStackNavigator<PlaylistsStackParamList>();

function AddPlaylistButton() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigation.navigate("CreatePlaylist");
  };

  return (
    <HeaderButton onPress={handlePress}>
      <Feather name="plus" size={22} color={Colors.dark.primary} />
    </HeaderButton>
  );
}

export default function PlaylistsStackNavigator() {
  const screenOptions = useScreenOptions();

  return (
    <Stack.Navigator
      screenOptions={{
        ...screenOptions,
        headerStyle: {
          backgroundColor: Colors.dark.backgroundRoot,
        },
        contentStyle: {
          backgroundColor: Colors.dark.backgroundRoot,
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
