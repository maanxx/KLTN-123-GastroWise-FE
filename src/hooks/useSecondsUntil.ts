import { useEffect, useState } from 'react';

/** Số giây còn lại tới `deadlineMs` (làm tròn lên, không âm). `null` → 0. */
export function secondsUntil(deadlineMs: number | null, nowMs: number): number {
  if (deadlineMs === null) return 0;
  return Math.max(0, Math.ceil((deadlineMs - nowMs) / 1000));
}

/**
 * Đếm ngược theo giây tới một mốc thời gian (dùng cho thời gian chờ sau lỗi 429).
 * Tự dừng khi về 0.
 */
export function useSecondsUntil(deadlineMs: number | null): number {
  const [remaining, setRemaining] = useState(() => secondsUntil(deadlineMs, Date.now()));

  useEffect(() => {
    setRemaining(secondsUntil(deadlineMs, Date.now()));
    if (deadlineMs === null) return undefined;

    const timer = window.setInterval(() => {
      const next = secondsUntil(deadlineMs, Date.now());
      setRemaining(next);
      if (next <= 0) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [deadlineMs]);

  return remaining;
}
