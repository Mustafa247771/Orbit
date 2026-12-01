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

export const solidTone: Record<Tone, string> = {
  accent: "bg-accent",
  cyan: "bg-cyan",
  danger: "bg-danger",
  gold: "bg-gold",
  mint: "bg-mint",
  violet: "bg-violet",
  muted: "bg-muted",
  ink: "bg-ink",
};

export const outlineTone: Record<Tone, string> = {
  accent: "border border-accent/50",
  cyan: "border border-cyan/50",
  danger: "border border-danger/50",
  gold: "border border-gold/50",
  mint: "border border-mint/50",
  violet: "border border-violet/50",
  muted: "border border-muted/50",
  ink: "border border-ink/50",
};

export const softBoxTone: Record<Tone, string> = {
  accent: "border-accent/50 bg-accent/15",
  cyan: "border-cyan/50 bg-cyan/15",
  danger: "border-danger/50 bg-danger/15",
  gold: "border-gold/50 bg-gold/15",
  mint: "border-mint/50 bg-mint/15",
  violet: "border-violet/50 bg-violet/15",
  muted: "border-muted/50 bg-muted/15",
  ink: "border-ink/50 bg-ink/15",
};
