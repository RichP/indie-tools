import { useEffect } from 'react';

type Args = {
  getActiveTab: () => 'plan' | 'data' | 'analyze';
  setActiveTab: (t: 'plan' | 'data' | 'analyze') => void;
  focusRecipeFilter?: () => void;
  runOptimization?: () => void;
  toggleCmd?: () => void;
};

export function usePlannerShortcuts({ getActiveTab, setActiveTab, focusRecipeFilter, runOptimization, toggleCmd }: Args){
  useEffect(()=>{
    const onKey = (e: KeyboardEvent)=>{
      const target = e.target as HTMLElement | null;
      const isTyping = !!target && (['INPUT','TEXTAREA','SELECT'].includes(target.tagName) || target.isContentEditable);
      if(isTyping) return;
      if((e.key.toLowerCase()==='k' && (e.metaKey || e.ctrlKey))){ e.preventDefault(); toggleCmd && toggleCmd(); return; }
      if(e.key === 'g'){ setActiveTab('plan'); }
      else if(e.key === 'd'){ setActiveTab('data'); }
      else if(e.key === 'a'){ setActiveTab('analyze'); }
      else if(e.key === '/' && getActiveTab()==='data'){ e.preventDefault(); focusRecipeFilter && focusRecipeFilter(); }
      else if(e.key === 'o' && getActiveTab()==='analyze'){ runOptimization && runOptimization(); }
    };
    window.addEventListener('keydown', onKey);
    return ()=> window.removeEventListener('keydown', onKey);
  }, [getActiveTab, setActiveTab, focusRecipeFilter, runOptimization, toggleCmd]);
}
