import { useEffect, useState } from 'react';
import { useAccount } from '../context/useAccount';
import { live } from './session';

// Pass a service function, or a useCallback when the request depends on an ID.
export default function useApi(load, enabled = live) {
  const { endSession } = useAccount();
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const { signal } = controller;

    async function fetchData() {
      try {
        const data = await load(signal);
        if (!signal.aborted) setResult({ load, attempt, data });
      } catch (error) {
        if (signal.aborted) return;
        if (error.status === 401) {
          endSession('Your session expired. Please log in again.');
          return;
        }
        setResult({ load, attempt, error });
      }
    }

    fetchData();
    return () => controller.abort();
  }, [load, attempt, enabled, endSession]);

  // Keep old data out of view while a new date, ID or retry is loading.
  const current = enabled && result?.load === load && result.attempt === attempt ? result : null;

  return {
    data: current?.data,
    error: current?.error,
    loading: enabled && !current,
    reload: () => setAttempt(value => value + 1),
    replace: data => setResult({ load, attempt, data }),
  };
}
