import { Pressable, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import { Icon, type IconName } from "@/components/ui/Icon";

/** What the buttons line up with: the globe's centre control, or nothing. */
export type QuickActionsLevel = "menu" | "login" | "plain";

type QuickActionsProps = {
  hidden: boolean;
  reduceMotion: boolean;
  signedIn: boolean;
  /** Profile already lists the same settings. */
  showSettings: boolean;
  /** Some screens already have their own way to log a sighting. */
  showCamera: boolean;
  level: QuickActionsLevel;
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

// On the globe each margin centres the h-14 buttons on the control in the middle:
// MenuButton is mb-6 + h-16, the guest Log in button is mb-4 + h-11.
const BOTTOM_MARGIN: Record<QuickActionsLevel, string> = {
  menu: "mb-7",
  login: "mb-2.5",
  plain: "mb-4",
};

/** Settings (left) and camera (right) shortcuts at the bottom corners. */
export function QuickActions({
  hidden,
  reduceMotion,
  signedIn,
  showSettings,
  showCamera,
  level,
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
      className="absolute bottom-0 left-0 right-0"
    >
      {/* The animated view only fades. Layout classes on it, next to an animated
          style, left both buttons bunched at the left. */}
      <Animated.View pointerEvents="box-none" style={fade}>
        <View
          pointerEvents="box-none"
          // Alone, the camera still belongs in the right corner.
          className={`flex-row px-6 ${showSettings ? "justify-between" : "justify-end"} ${BOTTOM_MARGIN[level]}`}
        >
          {showSettings ? (
            <Shortcut icon="settings" label="Settings" onPress={onSettings} />
          ) : null}
          {showCamera ? (
            <Shortcut
              icon="camera"
              label={signedIn ? "Log a sighting" : "Log in to log a sighting"}
              onPress={onCamera}
            />
          ) : null}
        </View>
      </Animated.View>
    </SafeAreaView>
  );
}
