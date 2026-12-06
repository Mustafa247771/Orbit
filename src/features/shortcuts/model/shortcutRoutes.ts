export type ShortcutVisibility = { settings: boolean; camera: boolean };

const NONE: ShortcutVisibility = { settings: false, camera: false };

// Screens with their own layout or their own form. The globe is left out on
// purpose: it draws the shortcuts itself, lined up with its menu button. Sky
// Finder's camera view is a full-screen modal, which covers the buttons anyway.
const HIDDEN_ON = ["/", "/earth", "/login", "/sightings/new"];

/** Which of the corner shortcuts a screen shows, from its path. */
export function shortcutsFor(pathname: string): ShortcutVisibility {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (HIDDEN_ON.includes(path)) return NONE;
  // Community has its own "Log sighting" button in the same corner.
  if (path === "/community") return { settings: true, camera: false };
  // Profile already lists every one of these settings under "App".
  if (path === "/profile") return { settings: false, camera: true };
  return { settings: true, camera: true };
}
