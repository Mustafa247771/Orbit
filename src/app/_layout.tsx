import "@/components/three/expoGl";
import "fast-text-encoding";

import "@/theme/interop";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";
import "../../global.css";

import { StateMessage } from "@/components/ui/StateMessage";
import { AudioHost } from "@/components/AudioHost";
import { loadDevicePreferences } from "@/core/preferences";
import {
  AuthProvider,
  useAuthSession,
} from "@/features/auth/viewmodels/AuthProvider";
import { AchievementsProvider } from "@/features/achievements/viewmodels/AchievementsProvider";
import { CommunityNotificationsProvider } from "@/features/community/viewmodels/CommunityNotificationsProvider";
import { NotificationSync } from "@/features/notifications/viewmodels/NotificationSync";
import { ProfileProvider } from "@/features/profile/viewmodels/ProfileProvider";
import { RootQuickShortcuts } from "@/features/shortcuts/components/RootQuickShortcuts";
import colors from "@/theme/colors";
import { JetBrainsMono_500Medium } from "@expo-google-fonts/jetbrains-mono";
import { SpaceGrotesk_600SemiBold } from "@expo-google-fonts/space-grotesk";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";

export const unstable_settings = {
  anchor: "(main)/index",
};

function AppNavigator() {
  const { ready, canAccessAccount } = useAuthSession();
  if (!ready) {
    return (
      <View className="flex-1 justify-center bg-space">
        <StateMessage loading message="Restoring your session…" />
      </View>
    );
  }

  return (
    <>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.space },
        }}
      >
        <Stack.Protected guard={canAccessAccount}>
          <Stack.Screen name="profile/index" />
          <Stack.Screen name="passes/[id]" />
          <Stack.Screen name="sky-finder/[id]" />
          <Stack.Screen name="sightings/new" />
          <Stack.Screen name="sightings/index" />
          <Stack.Screen name="launches/index" />
          <Stack.Screen name="spaceflight/index" />
          <Stack.Screen name="apod/index" />
          <Stack.Screen name="community/index" />
          <Stack.Screen name="achievements/index" />
        </Stack.Protected>
      </Stack>
      {/* Above every screen, so Settings and the camera are always one tap away. */}
      <RootQuickShortcuts />
    </>
  );
}

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    SpaceGrotesk_600SemiBold,
    JetBrainsMono_500Medium,
  });

  const ready = fontsLoaded || fontError !== null;

  useEffect(() => {
    void loadDevicePreferences();
  }, []);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <AuthProvider>
      <ProfileProvider>
        <AchievementsProvider>
          <CommunityNotificationsProvider>
            <StatusBar style="light" />
            <AudioHost />
            <NotificationSync />
            <View className="flex-1 bg-space">
              <AppNavigator />
            </View>
          </CommunityNotificationsProvider>
        </AchievementsProvider>
      </ProfileProvider>
    </AuthProvider>
  );
}
