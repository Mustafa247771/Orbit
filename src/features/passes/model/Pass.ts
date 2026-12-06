export type PassQuality = "Good" | "Not visible" | "Unknown";

/** One predicted pass over the observer's location. */
export type Pass = {
  id: string;
  day: string;
  time: string;
  direction: string;
  duration: string;
  elevation: string;
  quality: PassQuality;
};

/** The next pass, shown big with a countdown. */
export type NextPass = {
  quality: PassQuality;
  time: string;
  when: string;
  visible: string;
  maxElevation: string;
  clouds: string;
};

/** The details sheet for one predicted pass. */
export type PassDetails = {
  title: string;
  rows: { label: string; value: string }[];
  reason: string;
};
