import { useEffect, useState } from 'react';

/** 防抖；清空时立即同步，避免结果列表延迟消失 */
export function useDebouncedValue<T>(value: T, delayMs = 200): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const isEmpty = typeof value === 'string' && value.trim() === '';
    if (isEmpty) {
      setDebounced(value);
      return;
    }

    const id = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(id);
  }, [value, delayMs]);

  return debounced;
}
