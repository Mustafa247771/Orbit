import { playSound } from "@/core/audio";
import { selectionHaptic } from "@/core/preferences";
import { useAuthSession } from "@/features/auth/viewmodels/AuthProvider";
import { router, type Href } from "expo-router";
import { useCallback, useRef, useState } from "react";

import { MENU_LINES, MENU_STARS } from "../model/menuStars";

// A second tap on a star while its screen is still opening would push it twice.
const OPEN_LOCK_MS = 800;

export function useGlobeMenu() {
  const { canAccessAccount } = useAuthSession();
  // Login dismisses the stack then replaces Earth, remounting it with a closed menu.
  const [open, setOpen] = useState(false);
  const openedAt = useRef(0);

  const toggleMenu = useCallback(() => {
    if (!canAccessAccount) return;
    selectionHaptic();
    playSound("menuSwoosh");
    setOpen((current) => !current);
  }, [canAccessAccount]);

  const openMenuItem = useCallback((href: Href) => {
    const now = Date.now();
    if (now - openedAt.current < OPEN_LOCK_MS) return;
    openedAt.current = now;
    selectionHaptic();
    router.push(href);
  }, []);

  const openLogin = useCallback(() => router.push("./login"), []);

  return {
    menuOpen: canAccessAccount && open,
    toggleMenu,
    canAccessMenu: canAccessAccount,
    openLogin,
    openMenuItem,
    menuStars: MENU_STARS,
    menuLines: MENU_LINES,
  };
}
