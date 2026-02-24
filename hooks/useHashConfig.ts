"use client";
import { useEffect } from 'react';
import { decodeCfgFromHash, encodeCfgToHash } from '@/lib/hashcfg';

export default function useHashConfig<T extends object>(apply: (cfg: T) => void) {
  useEffect(() => {
    try {
      const cfg = decodeCfgFromHash(window.location.hash);
      if (cfg) apply(cfg as T);
    } catch {}
    const onHash = () => {
      try {
        const cfg = decodeCfgFromHash(window.location.hash);
        if (cfg) apply(cfg as T);
      } catch {}
    };
    window.addEventListener('hashchange', onHash);
    window.addEventListener('popstate', onHash);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('popstate', onHash);
    };
  }, [apply]);

  function setHash(cfg: T) {
    try {
      const u = new URL(window.location.href);
      u.hash = encodeCfgToHash(cfg);
      history.replaceState(null, '', u.toString());
    } catch {}
  }

  return { setHash };
}
