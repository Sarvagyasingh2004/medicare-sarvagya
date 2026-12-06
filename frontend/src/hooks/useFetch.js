// Load data from the API with loading / error / retry handled for you.
//
//   const { data, meta, loading, error, refetch } =
//     useFetch(() => api.get('/doctors', { params: { page } }), [page]);
//
// When `deps` change, it loads again. If an older request finishes after a
// newer one (fast typing in a search box), the older result is ignored.
import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage } from '../api/client';

export default function useFetch(request, deps = [], { enabled = true } = {}) {
  // `started` = a request has been sent at least once. Until then we report
  // loading: true whenever fetching is enabled - otherwise the render right
  // after `enabled` flips to true would show "not loading, no data" and crash
  // components that read data.something (e.g. picking a date in the slot picker).
  const [state, setState] = useState({ data: null, meta: null, loading: enabled, error: null, started: false });
  const latest = useRef(0);

  const run = useCallback(async () => {
    const id = ++latest.current;
    setState((s) => ({ ...s, loading: true, error: null, started: true }));
    try {
      const res = await request();
      if (id === latest.current) {
        setState({ data: res.data.data, meta: res.data.meta ?? null, loading: false, error: null, started: true });
      }
    } catch (err) {
      if (id === latest.current) setState((s) => ({ ...s, loading: false, error: getErrorMessage(err) }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    if (enabled) run();
  }, [run, enabled]);

  const { started, ...rest } = state;
  return { ...rest, loading: rest.loading || (enabled && !started), refetch: run };
}
