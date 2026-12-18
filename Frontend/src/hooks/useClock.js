import { useEffect, useState } from "react";

export default function useClock(refetch) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    window.addEventListener("focus", refetch);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refetch);
    };
  }, [refetch]);
  return now;
}
