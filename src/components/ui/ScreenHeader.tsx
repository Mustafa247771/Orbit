import { router } from "expo-router";
import type { ReactNode } from "react";
import { Text, View } from "react-native";

import type { IconName } from "./Icon";
import { IconButton } from "./IconButton";
import { Label } from "./Label";
import { textTone, type Tone } from "./tones";

type HeaderAction = {
  icon: IconName;
  label: string;
  onPress: () => void;
  badge?: number;
};

/** "bar" is the back/wordmark/actions row, "title" the big title block below it. */
export type HeaderPart = "bar" | "title";

type ScreenHeaderProps = {
  /** Render only one part; StarryScreen pins the bar and scrolls the title. */
  part?: HeaderPart;
  title?: string;
  eyebrow?: string;
  subtitle?: ReactNode;
  /** Sits to the right of the title, e.g. a small emblem. */
  trailing?: ReactNode;
  action?: HeaderAction;
  /** A second button, left of `action`. */
  secondaryAction?: HeaderAction;
  /** The screen's accent colour: the wordmark star and the eyebrow. */
  tone?: Extract<Tone, "mint" | "cyan" | "violet" | "gold">;
  children?: ReactNode;
};

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace("/");
}

/** Top of every screen: back, orbit wordmark, optional action, then the big title. */
export function ScreenHeader({
  part,
  title,
  eyebrow,
  subtitle,
  trailing,
  action,
  secondaryAction,
  tone = "mint",
  children,
}: ScreenHeaderProps) {
  const bar = (
    <View className="relative h-14 flex-row items-center justify-between px-3">
      <View
        pointerEvents="none"
        className="absolute inset-0 items-center justify-center"
      >
        <View
          accessible
          accessibilityLabel="Orbit"
          className="flex-row items-start"
        >
          <Text className="font-display text-[23px] tracking-[-1px] text-ink">
            orbit
          </Text>
          <Text className={`ml-0.5 text-[12px] ${textTone[tone]}`}>✦</Text>
        </View>
      </View>

      <IconButton bare icon="back" label="Back" onPress={goBack} />
      <View className="flex-row">
        {secondaryAction ? <IconButton bare {...secondaryAction} /> : null}
        {action ? <IconButton bare {...action} /> : <View className="h-11 w-11" />}
      </View>
    </View>
  );
  const heading = title ? (
    <View className="flex-row items-center gap-3 px-5 pt-7">
      <View className="flex-1 gap-3">
        {eyebrow ? <Label tone={tone}>{eyebrow}</Label> : null}
        <Text
          accessibilityRole="header"
          className="font-display text-[40px] leading-[42px] tracking-[-1.5px] text-ink"
        >
          {title}
        </Text>
        {subtitle ? (
          <Text className="text-[15px] leading-[22px] text-muted">
            {subtitle}
          </Text>
        ) : null}
        {children ? (
          <View className="flex-row flex-wrap gap-2">{children}</View>
        ) : null}
      </View>
      {trailing}
    </View>
  ) : null;

  if (part === "bar") return bar;
  if (part === "title") return heading;
  return (
    <View>
      {bar}
      {heading}
    </View>
  );
}
