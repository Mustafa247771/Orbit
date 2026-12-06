import { Pressable } from "react-native";

import { Icon } from "@/components/ui/Icon";
import { selectionHaptic } from "@/core/preferences";
import colors from "@/theme/colors";

type SaveArticleButtonProps = {
  saved: boolean;
  onPress: () => void;
  /** Spacing only, e.g. "-mr-2.5". */
  className?: string;
};

/** The bookmark that saves a story to, or removes it from, the reader's list. */
export function SaveArticleButton({ saved, onPress, className = "" }: SaveArticleButtonProps) {
  return (
    <Pressable
      onPress={() => {
        selectionHaptic();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={saved ? "Remove from saved" : "Save article"}
      accessibilityState={{ selected: saved }}
      className={`h-11 w-11 items-center justify-center active:opacity-60 ${className}`}
    >
      <Icon
        name={saved ? "bookmarkFilled" : "bookmark"}
        color={saved ? colors.cyan : colors.muted}
      />
    </Pressable>
  );
}
