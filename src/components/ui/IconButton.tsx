import { Pressable } from "react-native";

import { Icon, type IconName } from "./Icon";

type IconButtonProps = {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** No border or fill, e.g. in a header. */
  bare?: boolean;
};

export function IconButton({
  icon,
  label,
  onPress,
  disabled = false,
  bare = false,
}: IconButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      className={`h-11 w-11 items-center justify-center active:opacity-60 disabled:opacity-40 ${bare ? "" : "rounded-full border border-line bg-surface/80"}`}
    >
      <Icon name={icon} />
    </Pressable>
  );
}
