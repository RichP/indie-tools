export function encodeCfgToHash(cfg: any): string {
  try {
    const json = JSON.stringify(cfg);
    const bytes = new TextEncoder().encode(json);
    let base64 = btoa(String.fromCharCode(...bytes));
    base64 = base64.replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
    return `#cfg=${base64}`;
  } catch {
    return '';
  }
}

export function decodeCfgFromHash(hash: string): any | null {
  try {
    const m = hash.match(/#cfg=([A-Za-z0-9\-_]+)/);
    if (!m) return null;
    let base64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
    // pad base64
    while (base64.length % 4 !== 0) base64 += '=';
    const bin = atob(base64);
    const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json);
  } catch {
    return null;
  }
}
