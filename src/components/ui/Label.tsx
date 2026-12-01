import { Text, type TextProps } from "react-native";

import { textTone, type Tone } from "./tones";

export type LabelTone = Tone;


type LabelProps = TextProps & {
  tone?: LabelTone;
};

/** Small mono caps text for eyebrows, captions and metadata. className is for spacing only. */
export function Label({
  tone = "muted",
  className = "",
  ...props
}: LabelProps) {
  return (
    <Text
      className={`font-mono text-[11px] uppercase tracking-[1.5px] ${textTone[tone]} ${className}`}
      {...props}
    />
  );
}
