import { useState, useCallback } from 'react';
export default function useCopy(timeout=1200){
  const [copied,setCopied]=useState(false);
  const copy = useCallback((text:string)=>{
    try { navigator.clipboard.writeText(text); setCopied(true); setTimeout(()=> setCopied(false), timeout); } catch {}
  },[timeout]);
  return { copy, copied };
}
