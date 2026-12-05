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
  const [state, setState] = useState({ data: null, meta: null, loading: enabled, error: null });
  const latest = useRef(0);

  const run = useCallback(async () => {
    const id = ++latest.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const res = await request();
      if (id === latest.current) {
        setState({ data: res.data.data, meta: res.data.meta ?? null, loading: false, error: null });
      }
    } catch (err) {
      if (id === latest.current) setState((s) => ({ ...s, loading: false, error: getErrorMessage(err) }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    if (enabled) run();
  }, [run, enabled]);

  return { ...state, refetch: run };
}
