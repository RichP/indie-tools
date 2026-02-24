import { MutableRefObject } from 'react';

export const createBlobUrl = (blob: Blob, prevRef?: MutableRefObject<string | undefined>, setState?: (u?: string) => void) => {
  try {
    if (prevRef && prevRef.current) {
      URL.revokeObjectURL(prevRef.current);
    }
  } catch (e) {}
  const url = URL.createObjectURL(blob);
  if (prevRef) prevRef.current = url;
  if (setState) setState(url);
  return url;
};

export const revokeBlobUrl = (prevRef?: MutableRefObject<string | undefined>) => {
  try {
    if (prevRef && prevRef.current) {
      URL.revokeObjectURL(prevRef.current);
      prevRef.current = undefined;
    }
  } catch (e) {}
};

export const downloadBlobTemporary = (blob: Blob, name = 'download', revokeAfterMs = 1500) => {
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  } catch (e) {}
  setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) {} }, revokeAfterMs);
};
