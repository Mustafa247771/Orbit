import { useCallback, useState } from "react";

/**
 * An error message that also knows whether the system permission behind it is
 * blocked. `show(message, blocked)` replaces both; `show(null)` clears them.
 */
export function useBlockableError() {
  const [state, setState] = useState<{ message: string | null; blocked: boolean }>({
    message: null,
    blocked: false,
  });
  const show = useCallback(
    (message: string | null, blocked = false) => setState({ message, blocked }),
    [],
  );
  return { message: state.message, blocked: state.blocked, show };
}
