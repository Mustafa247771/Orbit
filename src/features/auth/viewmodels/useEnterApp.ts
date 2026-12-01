import { router } from "expo-router";
import { useEffect } from "react";

import { useAuthSession } from "./AuthProvider";

export function enterApp() {
  router.replace("./earth");
}

/** Leaves for the app as soon as someone is signed in, while `active`. */
export function useEnterAppWhenSignedIn(active = true) {
  const { user } = useAuthSession();

  useEffect(() => {
    if (active && user) {
      if (router.canDismiss()) router.dismissAll();
      enterApp();
    }
  }, [active, user]);
}
