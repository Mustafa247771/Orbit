import { Pressable } from "react-native";
import Animated, {
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import { Icon, type IconName } from "@/components/ui/Icon";

type QuickActionsProps = {
  hidden: boolean;
  reduceMotion: boolean;
  signedIn: boolean;
  onCamera: () => void;
  onSettings: () => void;
};

type ShortcutProps = {
  icon: IconName;
  label: string;
  onPress: () => void;
};

function Shortcut({ icon, label, onPress }: ShortcutProps) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-14 w-14 items-center justify-center rounded-full border border-line bg-surface/80 active:opacity-60"
    >
      <Icon name={icon} size={24} />
    </Pressable>
  );
}

// Each margin centres the h-14 buttons on the control in the middle, which sits
// elsewhere for each: MenuButton is mb-6 + h-16, the guest Log in button is mb-4 + h-11.
const CENTRED_ON_MENU_BUTTON = "mb-7";
const CENTRED_ON_LOGIN_BUTTON = "mb-2.5";

/** Settings (left) and camera (right) shortcuts at the bottom corners, level with the centre control. */
export function QuickActions({
  hidden,
  reduceMotion,
  signedIn,
  onCamera,
  onSettings,
}: QuickActionsProps) {
  const fade = useAnimatedStyle(() => ({
    opacity: reduceMotion
      ? hidden
        ? 0
        : 1
      : withTiming(hidden ? 0 : 1, { duration: hidden ? 200 : 300 }),
  }));

  return (
    <SafeAreaView
      edges={["bottom"]}
      pointerEvents={hidden ? "none" : "box-none"}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}
      className="absolute inset-x-0 bottom-0"
    >
      <Animated.View
        pointerEvents="box-none"
        style={fade}
        className={`flex-row justify-between px-6 ${signedIn ? CENTRED_ON_MENU_BUTTON : CENTRED_ON_LOGIN_BUTTON}`}
      >
        <Shortcut icon="settings" label="Settings" onPress={onSettings} />
        <Shortcut
          icon="camera"
          label={signedIn ? "Log a sighting" : "Log in to log a sighting"}
          onPress={onCamera}
        />
      </Animated.View>
    </SafeAreaView>
  );
}
