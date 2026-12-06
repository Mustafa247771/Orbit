import type { Href } from "expo-router";

export type LabelSide = "left" | "right" | "above";

export type MenuStar = {
  label: string;
  star: string;
  href: Href;
  /** 0–1 across the chart. */
  x: number;
  /** 0–1 down the chart. */
  y: number;
  side: LabelSide;
};

// The Big Dipper with Polaris, then "arc to Arcturus, spike to Spica" off the end of
// the handle. Dubhe is left out, so Polaris joins Merak straight along the pointer line.
// prettier-ignore
export const MENU_STARS: readonly MenuStar[] = [
  { label: "Profile", star: "Polaris", href: "/profile", x: 0.06, y: 0.16, side: "above" },
  { label: "Passes", star: "Merak", href: "/passes/25544", x: 0.6, y: 0.02, side: "right" },
  { label: "Sky Finder", star: "Phecda", href: "/sky-finder/25544", x: 0.64, y: 0.19, side: "right" },
  { label: "Log sighting", star: "Megrez", href: "/sightings/new", x: 0.38, y: 0.24, side: "left" },
  { label: "Launches", star: "Alioth", href: "/launches", x: 0.34, y: 0.39, side: "left" },
  { label: "News", star: "Mizar", href: "/spaceflight", x: 0.4, y: 0.52, side: "left" },
  { label: "Space picture", star: "Alkaid", href: "/apod", x: 0.53, y: 0.63, side: "left" },
  { label: "Community", star: "Arcturus", href: "/community", x: 0.7, y: 0.77, side: "left" },
  { label: "Achievements", star: "Spica", href: "/achievements", x: 0.48, y: 1, side: "right" },
];

// Star index pairs, in the order the line draws them. [3, 1] closes the Dipper's bowl.
// prettier-ignore
export const MENU_LINES: readonly (readonly [number, number])[] = [
  [0, 1], [1, 2], [2, 3], [3, 1],
  [3, 4], [4, 5], [5, 6], [6, 7], [7, 8],
];
