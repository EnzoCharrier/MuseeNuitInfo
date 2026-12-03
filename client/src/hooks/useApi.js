import { useEffect, useState } from 'react';

export function useApi(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch(path, { signal: ctrl.signal })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then(setData)
      .catch((e) => { if (e.name !== 'AbortError') setError(e); });
    return () => ctrl.abort();
  }, [path]);

  return { data, error };
}
