"use client";
import { useEffect, useRef, useState } from 'react';
import Panel from '@/components/ui/Panel';
import Button from '@/components/ui/Button';
import ImageDropZone from '@/components/ImageDropZone';
import JSZip from 'jszip';

const IOS_SIZES = [20,29,40,60,76,83.5,1024];
const ANDROID_SIZES = [48,72,96,144,192,512];
const STEAM_SIZES = [32,64,128,256,460];

function drawResized(src:HTMLImageElement, size:number){
  const cvs = document.createElement('canvas');
  cvs.width = cvs.height = Math.round(size);
  const ctx = cvs.getContext('2d')!;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0,0, src.width, src.height, 0,0, cvs.width, cvs.height);
  return cvs;
}

export default function Client(){
  const [img, setImg] = useState<HTMLImageElement|null>(null);
  const [platforms, setPlatforms] = useState({ ios:true, android:true, steam:true });
  const [zipUrl, setZipUrl] = useState<string|undefined>();
  const [appName, setAppName] = useState('Your App');
  const [shortName, setShortName] = useState('YourApp');
  const [themeColor, setThemeColor] = useState('#000000');
  const [bgColor, setBgColor] = useState('#000000');

  useEffect(()=>{
    try{
      const s = localStorage.getItem('iconResizerManifest');
      if(s){ const v = JSON.parse(s); setAppName(v.appName||'Your App'); setShortName(v.shortName||'YourApp'); setThemeColor(v.themeColor||'#000000'); setBgColor(v.bgColor||'#000000'); }
    } catch{}
  },[]);
  useEffect(()=>{
    try{ localStorage.setItem('iconResizerManifest', JSON.stringify({ appName, shortName, themeColor, bgColor })); } catch{}
  },[appName, shortName, themeColor, bgColor]);

  function onImageDropped(image:HTMLImageElement){ setImg(image); }

  async function exportAll(){
    if(!img) return;
    const zip = new JSZip();
    const added: Set<string> = new Set();
    async function addPng(path:string, cnv:HTMLCanvasElement){
      const blob: Blob | null = await new Promise(res=> cnv.toBlob(b=> res(b), 'image/png'));
      if(!blob) return; const buf = new Uint8Array(await blob.arrayBuffer());
      zip.file(path, buf);
      added.add(path);
    }
    const sets: Array<[string, number[]]> = [];
    if(platforms.ios) sets.push(['iOS', IOS_SIZES]);
    if(platforms.android) sets.push(['Android', ANDROID_SIZES]);
    if(platforms.steam) sets.push(['Steam', STEAM_SIZES]);
    for(const [label, sizes] of sets){
      for(const s of sizes){
        const cnv = drawResized(img, s);
        if(label==='iOS'){
          await addPng(`iOS/${Math.round(s)}.png`, cnv);
          await addPng(`iOS/AppIcon.appiconset/${Math.round(s)}.png`, cnv);
        } else {
          await addPng(`${label}/${Math.round(s)}.png`, cnv);
        }
      }
    }
    // Ensure PWA web icons and manifest
    const pwaSizes = [192,512];
    for(const s of pwaSizes){
      const path = `Web/${s}.png`;
      if(!added.has(path)){
        const cnv = drawResized(img, s);
        await addPng(path, cnv);
      }
    }
    const manifest = {
      name: appName,
      short_name: shortName,
      icons: pwaSizes.map(s=> ({ src: `Web/${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose: 'any maskable' })),
      start_url: '.', display: 'standalone', background_color: bgColor, theme_color: themeColor
    };
    zip.file('manifest.json', JSON.stringify(manifest, null, 2));

    // iOS AppIcon.appiconset Contents.json (common sizes with scales)
    const iosDefs = [
      { size: 20, idioms: ['iphone','ipad'], scales: ['2x','3x','1x','2x'] },
      { size: 29, idioms: ['iphone','ipad'], scales: ['2x','3x','1x','2x'] },
      { size: 40, idioms: ['iphone','ipad'], scales: ['2x','3x','1x','2x'] },
      { size: 60, idioms: ['iphone'], scales: ['2x','3x'] },
      { size: 76, idioms: ['ipad'], scales: ['1x','2x'] },
      { size: 83.5, idioms: ['ipad'], scales: ['2x'] },
      { size: 1024, idioms: ['ios-marketing'], scales: ['1x'] },
    ];
    const iosImages = [] as any[];
    for(const def of iosDefs){
      for(const idiom of def.idioms){
        for(const scale of def.scales){
          const mult = parseInt(scale);
          const px = Math.round(def.size * mult);
          iosImages.push({ size: `${def.size}x${def.size}`, idiom, scale, filename: `${px}.png` });
        }
      }
    }
    zip.file('iOS/AppIcon.appiconset/Contents.json', JSON.stringify({ images: iosImages, info: { version:1, author:'xcode' } }, null, 2));
    const blob = await zip.generateAsync({ type:'blob' });
    const url = URL.createObjectURL(blob);
    setZipUrl(url);
  }

  return (
    <div className="hud-panel p-4 flex flex-col gap-4">
      <h1 className="font-pixel text-retro-accent text-sm">App Icon & Splash Resizer</h1>
      <div className="flex flex-col sm:flex-row gap-6 items-start">
        <div className="flex flex-col gap-2 w-full sm:w-72 sm:flex-shrink-0 text-[10px] font-pixel">
          <ImageDropZone onImage={(img)=> onImageDropped(img)} />
          <label className="flex items-center gap-2"><input type="checkbox" checked={platforms.ios} onChange={e=> setPlatforms(p=>({...p, ios:e.target.checked}))} /><span>iOS</span></label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={platforms.android} onChange={e=> setPlatforms(p=>({...p, android:e.target.checked}))} /><span>Android</span></label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={platforms.steam} onChange={e=> setPlatforms(p=>({...p, steam:e.target.checked}))} /><span>Steam</span></label>
          <div className="flex gap-2 mt-2">
            <Button size="sm" variant="primary" onClick={exportAll} disabled={!img}>Export</Button>
            {zipUrl && <a className="text-retro-accent underline" href={zipUrl} download="icons.zip">Download</a>}
          </div>
        </div>
        <div className="flex flex-col gap-2 w-full sm:flex-1">
          <Panel className="p-2">
            <span className="uppercase text-[10px] opacity-70">Preview</span>
            {!img && <div className="opacity-60 text-[10px]">Upload an image to preview sizes.</div>}
            {img && (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mt-2">
                {([...IOS_SIZES, ...ANDROID_SIZES, ...STEAM_SIZES].slice(0, 12)).map((s,i)=>{
                  const cnv = drawResized(img, s);
                  return <div key={i} className="flex flex-col items-center text-[9px] opacity-80"><span>{Math.round(s)}px</span><img src={cnv.toDataURL('image/png')} alt="preview" className="bg-black/40"/></div>
                })}
              </div>
            )}
          </Panel>
          <Panel className="p-2 mt-2">
            <span className="uppercase text-[10px] opacity-70">PWA Manifest</span>
            <div className="grid grid-cols-2 gap-2 mt-2 text-[10px] font-pixel">
              <label className="flex flex-col gap-1"><span>App Name</span><input value={appName} onChange={e=> setAppName(e.target.value)} className="bg-retro-panel border border-gray-700 px-2 py-1" /></label>
              <label className="flex flex-col gap-1"><span>Short Name</span><input value={shortName} onChange={e=> setShortName(e.target.value)} className="bg-retro-panel border border-gray-700 px-2 py-1" /></label>
              <label className="flex flex-col gap-1"><span>Theme Color</span><input type="color" value={themeColor} onChange={e=> setThemeColor(e.target.value)} className="bg-retro-panel border border-gray-700 px-2 py-1 h-8" /></label>
              <label className="flex flex-col gap-1"><span>Background Color</span><input type="color" value={bgColor} onChange={e=> setBgColor(e.target.value)} className="bg-retro-panel border border-gray-700 px-2 py-1 h-8" /></label>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
