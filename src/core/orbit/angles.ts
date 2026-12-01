export const normalizeDegrees = (angle: number) => ((angle % 360) + 360) % 360;

// Signed shortest turn from one bearing to another, in -180..180.
export const angularDelta = (from: number, to: number) =>
  ((to - from + 540) % 360) - 180;
