import * as Haptics from "expo-haptics";

import { hapticsEnabled } from "./devicePreferences";

function run(task: () => Promise<void>): void {
  if (!hapticsEnabled()) return;
  task().catch(() => undefined);
}

export function selectionHaptic(): void {
  run(() => Haptics.selectionAsync());
}

const IMPACT = {
  light: Haptics.ImpactFeedbackStyle.Light,
  medium: Haptics.ImpactFeedbackStyle.Medium,
};

export function impactHaptic(strength: keyof typeof IMPACT): void {
  run(() => Haptics.impactAsync(IMPACT[strength]));
}

export function tapHaptic(): void {
  impactHaptic("light");
}

export function successHaptic(): void {
  run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
}
