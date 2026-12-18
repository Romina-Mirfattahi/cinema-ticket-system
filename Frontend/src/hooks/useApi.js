import { useCallback, useEffect, useRef, useState } from "react";
import api, { allPages, errorText, publicApi } from "../lib/apiClient";

async function request(method, url, data, config = {}) {
  return (await api({ ...config, method, url, data })).data;
}

export default function useApi() {
  return { request };
}

export function useResource(endpoint, { guest = false, all = false } = {}) {
  const [result, setResult] = useState(null);
  const [version, setVersion] = useState(0);
  const refetch = useCallback(() => setVersion(v => v + 1), []);
  useEffect(() => {
    if (!endpoint) return;
    const controller = new AbortController();
    const { signal } = controller;
    const client = guest ? publicApi : api;
    const promise = all ? allPages(client, endpoint, signal) : client.get(endpoint, { signal }).then(r => r.data);
    promise.then(data => {
      if (!signal.aborted) setResult({ endpoint, data, received: Date.now() });
    }).catch(error => {
      if (!signal.aborted) setResult({ endpoint, error: errorText(error) });
    });
    return () => controller.abort();
  }, [endpoint, guest, all, version]);
  const current = result?.endpoint === endpoint ? result : null;
  return { ...current, loading: Boolean(endpoint && !current), refetch };
}

export function usePage(endpoint) {
  const [page, setPage] = useState(1);
  const separator = endpoint?.includes("?") ? "&" : "?";
  const { data, refetch, ...state } = useResource(endpoint && `${endpoint}${separator}page=${page}`);
  const pageSize = 5;
  const count = data?.count ?? data?.length ?? 0;
  const rows = Array.isArray(data) ? data.slice((page - 1) * pageSize, page * pageSize) : data?.results ?? [];
  const totalPages = Math.max(1, Math.ceil(count / pageSize));
  return { ...state, rows, page, setPage, count, pageSize, totalPages, hasPrev: page > 1,
    hasNext: page < totalPages, refetch };
}

export function useMutation() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  async function run(action) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return { run, error, busy };
}
