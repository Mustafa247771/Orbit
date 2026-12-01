import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

type ListRowProps = {
  children: ReactNode;
  /** A fixed-width block on the left: a date box, a thumbnail. */
  leading?: ReactNode;
  /** The last row of a list has no divider under it. */
  last?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
};

/** One row of a divided list: optional leading block, then stacked content. */
export function ListRow({
  children,
  leading,
  last = false,
  onPress,
  accessibilityLabel,
}: ListRowProps) {
  const className = `flex-row gap-3.5 py-3.5 ${last ? "" : "border-b border-line"}`;
  const body = (
    <>
      {leading}
      <View className="flex-1 gap-1.5">{children}</View>
    </>
  );

  if (!onPress) return <View className={className}>{body}</View>;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      className={`${className} active:opacity-70`}
    >
      {body}
    </Pressable>
  );
}
