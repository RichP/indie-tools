"use client";
import Panel from '@/components/ui/Panel';
import type { Issue } from '../types';

type Props = {
  issues: Issue[];
  summary: { total:number; error:number; warn:number };
  onJump: (where: Issue['where']) => void;
  onFix: (iss: Issue) => void;
};

export default function ValidationPanel({ issues, summary, onJump, onFix }: Props){
  return (
    <Panel className="p-2">
      <div className="uppercase text-[10px] opacity-70 flex items-center gap-2">
        <span className="flex-1">Validation {issues.length>0 && <span className="ml-1">• {issues.length}</span>}</span>
        {issues.length>0 && (
          <span className="text-[10px] opacity-80">{summary.error} errors, {summary.warn} warnings</span>
        )}
      </div>
      <div className="text-[10px] font-pixel flex flex-col gap-1 py-2">
        {issues.length===0 && <div className="opacity-60">No issues found.</div>}
        {issues.map((iss, i)=> (
          <div key={i} className={`flex items-start gap-2 ${iss.severity==='error'?'text-red-400':'text-yellow-300'}`}>
            <span className="uppercase">{iss.severity}</span>
            <span className="opacity-70">[{iss.where}]</span>
            <span className="flex-1">{iss.message}</span>
            <button className="ml-auto border border-gray-700 px-1" onClick={()=> onJump(iss.where)}>Jump</button>
            {iss.fix && <button className="border border-gray-700 px-1" onClick={()=> onFix(iss)}>Fix</button>}
          </div>
        ))}
      </div>
    </Panel>
  );
}
