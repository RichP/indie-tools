"use client";
import { useMemo, useState } from 'react';
import ToolCard from './ToolCard';
import FeaturedToolsRotator from './FeaturedToolsRotator';

interface ToolMeta { name:string; slug:string; href:Route; description:string; category:string; tags:string[]; popularity:number; dateAdded:string; icon:string; }
import toolsData from '@/components/toolsData';
import { Route } from 'next';

function normalize(str:string){ return str.toLowerCase(); }

export default function ToolExplorer(){
  const tools = toolsData;
  const [query,setQuery]=useState('');
  const [category,setCategory]=useState('All');
  const [sort,setSort]=useState<'pop'|'name'>('pop');
  const [tag,setTag]=useState('All');
  const categories = useMemo<string[]>(()=> ['All', ...Array.from(new Set(tools.map((t:ToolMeta)=> t.category)))] as string[], [tools]);
  const tags = useMemo<string[]>(()=> ['All', ...Array.from(new Set(tools.flatMap((t:ToolMeta)=> t.tags)))] as string[], [tools]);
  const filtered = useMemo(()=> tools.filter((t:ToolMeta)=>{
    if(category!=='All' && t.category!==category) return false;
    if(tag!=='All' && !t.tags.includes(tag)) return false;
    if(query && !normalize(t.name).includes(normalize(query)) && !t.tags.some((g:string)=> normalize(g).includes(normalize(query)))) return false;
    return true;
  }).sort((a:ToolMeta,b:ToolMeta)=> sort==='pop'? b.popularity - a.popularity : a.name.localeCompare(b.name)), [query, category, sort, tag, tools]);
  return (
    <section className="flex flex-col gap-4">
      <div className="hud-panel p-4 flex flex-col gap-3">
        <div className="flex flex-wrap gap-3 items-end text-[10px] font-pixel">
          <label className="flex flex-col gap-1">
            <span>Search</span>
            <input value={query} onChange={(e)=> setQuery(e.target.value)} placeholder="name or tag" className="bg-retro-panel border border-gray-700 px-2 py-1 text-[10px]" />
          </label>
          <label className="flex flex-col gap-1">
            <span>Category</span>
            <select value={category} onChange={(e)=> setCategory(e.target.value)} className="bg-retro-panel border border-gray-700 px-2 py-1 text-[10px]">
              {categories.map((c:string)=> <option key={c}>{c}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span>Tag</span>
            <select value={tag} onChange={(e)=> setTag(e.target.value)} className="bg-retro-panel border border-gray-700 px-2 py-1 text-[10px]">
              {tags.map((t:string)=> <option key={t}>{t}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span>Sort</span>
            <select value={sort} onChange={(e)=> setSort(e.target.value as any)} className="bg-retro-panel border border-gray-700 px-2 py-1 text-[10px]">
              <option value="pop">Popularity</option>
              <option value="name">Name</option>
            </select>
          </label>
          <div className="ml-auto text-gray-400">{filtered.length} / {tools.length}</div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((t:ToolMeta)=> <ToolCard key={t.href} {...t} />)}
          {filtered.length===0 && (
            <div className="col-span-full text-[10px] font-pixel text-center text-gray-500">No tools found.</div>
          )}
        </div>
      </div>
      <div className="grid gap-6 md:grid-cols-3">
        <div className="md:col-span-2" />
        <FeaturedToolsRotator tools={tools} />
      </div>
    </section>
  );
}
