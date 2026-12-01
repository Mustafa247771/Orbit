import { ActivityIndicator, Pressable, Text } from "react-native";

import colors from "@/theme/colors";
import { Icon, type IconName } from "./Icon";
import { outlineTone, solidTone, textTone, type Tone } from "./tones";

type ButtonTone = Extract<Tone, "accent" | "cyan" | "danger" | "gold">;

const SIZES = {
  md: "h-11 px-5",
  lg: "h-14 px-6",
};

type ButtonProps = {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  icon?: IconName;
  /** solid: filled, outline: bordered, ghost: text only. */
  variant?: "solid" | "outline" | "ghost";
  tone?: ButtonTone;
  size?: keyof typeof SIZES;
  loading?: boolean;
  disabled?: boolean;
  /** Spacing only, e.g. "mt-4". */
  className?: string;
};

export function Button({
  label,
  accessibilityLabel,
  onPress,
  icon,
  variant = "solid",
  tone = "accent",
  size = "md",
  loading = false,
  disabled = false,
  className = "",
}: ButtonProps) {
  const solid = variant === "solid";
  const box = solid
    ? solidTone[tone]
    : variant === "outline"
      ? outlineTone[tone]
      : "";
  const tint = solid ? colors.space : colors[tone];
  const inactive = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: inactive, busy: loading }}
      className={`flex-row items-center justify-center gap-2 rounded-full active:opacity-60 ${SIZES[size]} ${box} ${disabled && !loading ? "opacity-40" : ""} ${className}`}
    >
      {loading ? (
        <ActivityIndicator color={tint} />
      ) : icon ? (
        <Icon name={icon} color={tint} />
      ) : null}
      <Text
        className={`text-[15px] font-semibold ${solid ? "text-space" : textTone[tone]}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}
