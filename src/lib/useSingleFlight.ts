import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Wraps an action so repeated taps can't run it twice.
 *
 * - While the action is running (sync or async), further calls are ignored.
 * - After it finishes, calls stay ignored for `cooldownMs`. A second tap often
 *   lands before React re-renders, and would otherwise reuse stale values (for
 *   example the journal text that was just saved).
 *
 * Returns `[run, busy]`; pass `busy` to the button's `disabled` prop.
 */
export function useSingleFlight<A extends unknown[]>(fn: (...args: A) => unknown, cooldownMs = 600) {
  const locked = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const run = useCallback(
    async (...args: A) => {
      if (locked.current) return;
      locked.current = true;
      setBusy(true);
      try {
        await fn(...args);
      } finally {
        timer.current = setTimeout(() => {
          locked.current = false;
          setBusy(false);
        }, cooldownMs);
      }
    },
    [fn, cooldownMs],
  );

  return [run, busy] as const;
}
