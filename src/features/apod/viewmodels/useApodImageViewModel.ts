import { useState } from "react";

export function useApodImageViewModel() {
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  return {
    status,
    onLoad: () => setStatus("ready"),
    onError: () => setStatus("error"),
  };
}
