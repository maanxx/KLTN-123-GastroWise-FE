import { useEffect, useState } from 'react';

/**
 * Trả `true` khi `active` giữ nguyên `true` lâu hơn `delayMs`
 * (ví dụ: đang tải quá 8 giây thì hiện gợi ý máy chủ đang khởi động).
 */
export function useDelayedFlag(active: boolean, delayMs: number): boolean {
  const [flag, setFlag] = useState(false);

  useEffect(() => {
    setFlag(false);
    if (!active) return undefined;
    const timer = window.setTimeout(() => setFlag(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [active, delayMs]);

  return flag;
}
