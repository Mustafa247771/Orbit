import { View } from "react-native";

import { Label, type LabelTone } from "./Label";
import { solidTone, type Tone } from "./tones";

const TONES: Record<string, { box: string; label: LabelTone; dot: Tone }> = {
  neutral: { box: "border-line", label: "muted", dot: "muted" },
  accent: { box: "border-accent/40 bg-accent/10", label: "accent", dot: "accent" },
  gold: { box: "border-gold/40 bg-gold/10", label: "gold", dot: "gold" },
  cyan: { box: "border-cyan/40 bg-space/70", label: "cyan", dot: "cyan" },
  dark: { box: "border-line bg-space/80", label: "ink", dot: "ink" },
};

type TagProps = {
  label: string;
  tone?: "neutral" | "accent" | "gold" | "cyan" | "dark";
  /** A small dot before the label, for live status. */
  dot?: boolean;
};

export function Tag({ label, tone = "neutral", dot = false }: TagProps) {
  const style = TONES[tone];
  return (
    <View
      className={`h-7 flex-row items-center gap-1.5 rounded-full border px-2.5 ${style.box}`}
    >
      {dot ? (
        <View className={`h-1.5 w-1.5 rounded-full ${solidTone[style.dot]}`} />
      ) : null}
      <Label tone={style.label}>{label}</Label>
    </View>
  );
}
