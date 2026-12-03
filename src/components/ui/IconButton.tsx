import { Pressable, Text, View } from "react-native";

import { Icon, type IconName } from "./Icon";

type IconButtonProps = {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** No border or fill, e.g. in a header. */
  bare?: boolean;
  /** A count in a small gold dot on the corner, capped at "9+"; nothing at zero. */
  badge?: number;
};

export function IconButton({
  icon,
  label,
  onPress,
  disabled = false,
  bare = false,
  badge = 0,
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
      {badge > 0 ? (
        <View
          pointerEvents="none"
          className="absolute right-0 top-1 h-[18px] min-w-[18px] items-center justify-center rounded-full bg-gold px-1"
        >
          <Text className="text-[10px] font-semibold text-space">
            {badge > 9 ? "9+" : badge}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}
