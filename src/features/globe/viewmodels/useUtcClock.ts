import { useEffect, useState } from "react";

const utcClock = () => new Date().toISOString().slice(11, 16);

export function useUtcClock(): string {
  const [time, setTime] = useState(utcClock);
  useEffect(() => {
    const timer = setInterval(() => setTime(utcClock()), 1000);
    return () => clearInterval(timer);
  }, []);
  return time;
}
