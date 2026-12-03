/** Tone to class maps shared by the small UI components. Full class names, so Tailwind finds them. */
export type Tone =
  | "accent"
  | "cyan"
  | "danger"
  | "gold"
  | "mint"
  | "violet"
  | "muted"
  | "ink";

export const textTone: Record<Tone, string> = {
  accent: "text-accent",
  cyan: "text-cyan",
  danger: "text-danger",
  gold: "text-gold",
  mint: "text-mint",
  violet: "text-violet",
  muted: "text-muted",
  ink: "text-ink",
};

export const solidTone = {
  accent: "bg-accent",
  cyan: "bg-cyan",
  danger: "bg-danger",
  gold: "bg-gold",
  muted: "bg-muted",
};

export const outlineTone = {
  accent: "border border-accent/50",
  cyan: "border border-cyan/50",
  danger: "border border-danger/50",
  gold: "border border-gold/50",
};

export const softBoxTone = {
  accent: "border-accent/50 bg-accent/15",
  cyan: "border-cyan/50 bg-cyan/15",
  violet: "border-violet/50 bg-violet/15",
};
