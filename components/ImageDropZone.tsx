"use client";
import React, { useCallback, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface ImageDropZoneProps {
  onImage?: (img: HTMLImageElement, file: File, dataURL: string) => void;
  onFiles?: (files: FileList) => void;
  multiple?: boolean;
  accept?: string;
  label?: string;
  className?: string;
  showMeta?: boolean;
}

export default function ImageDropZone({ onImage, onFiles, multiple=false, accept='image/*', label, className='', showMeta=true }: ImageDropZoneProps){
  const inputRef = useRef<HTMLInputElement|null>(null);
  const [drag, setDrag] = useState(false);
  const [preview, setPreview] = useState<string>('');
  const [info, setInfo] = useState<{w:number; h:number; name:string}|null>(null);

  const readFile = useCallback((file: File) => {
    if(!file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width; canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img,0,0);
      const dataURL = canvas.toDataURL(file.type || 'image/png');
      setPreview(dataURL);
      setInfo({ w: img.width, h: img.height, name: file.name });
      onImage && onImage(img, file, dataURL);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }, [onImage]);

  const readFilePreview = useCallback((file: File) => {
    if(!file?.type?.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width; canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img,0,0);
      const dataURL = canvas.toDataURL(file.type || 'image/png');
      setPreview(dataURL);
      setInfo({ w: img.width, h: img.height, name: file.name });
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }, []);

  const onFilesHandler = useCallback((files: FileList | null) => {
    if(!files || !files[0]) return;
    if(multiple){
      onFiles && onFiles(files);
      readFilePreview(files[0]);
    } else {
      readFile(files[0]);
    }
  },[multiple, onFiles, readFile, readFilePreview]);

  function onInputChange(e: React.ChangeEvent<HTMLInputElement>){
    onFilesHandler(e.target.files);
  }

  function openDialog(){ inputRef.current?.click(); }

  function handleDrag(e: React.DragEvent){
    e.preventDefault(); e.stopPropagation();
    if(e.type === 'dragenter' || e.type === 'dragover') setDrag(true);
    else if(e.type === 'dragleave') setDrag(false);
  }

  function handleDrop(e: React.DragEvent){
    e.preventDefault(); e.stopPropagation();
    setDrag(false);
    const dt = e.dataTransfer;
    if(dt?.files) onFilesHandler(dt.files);
  }

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <motion.div
        role="button"
        tabIndex={0}
        onClick={openDialog}
        onKeyDown={(e)=> (e.key==='Enter'||e.key===' ') && openDialog()}
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        animate={ drag ? { scale:1.02, boxShadow:'0 0 0 2px var(--color-retro-accent)' } : { scale:1, boxShadow:'0 0 0 0px transparent' } }
        transition={{ type:'spring', stiffness:260, damping:20 }}
        className={`relative cursor-pointer border-2 border-dashed rounded pixel-border p-4 flex flex-col items-center justify-center text-center transition-colors ${drag? 'border-retro-accent bg-gray-800/60':'border-gray-600 bg-gray-800/30'} ${preview ? 'min-h-[140px]' : 'h-40'}`}
      >
        <AnimatePresence mode="wait">
      {!preview && (
            <motion.div key="placeholder" initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }} className="flex flex-col gap-2 items-center">
        <span className="font-pixel text-[10px] text-retro-accent2">{label ?? (multiple? 'Drop images or click to select' : 'Drop image or click to select')}</span>
              <span className="text-[10px] text-gray-400">{multiple? 'Drop multiple images — JPEG / PNG / GIF' : 'JPEG / PNG / GIF'}</span>
            </motion.div>
          )}
          {preview && (
            <motion.div key="preview" initial={{ opacity:0, scale:0.95 }} animate={{ opacity:1, scale:1 }} exit={{ opacity:0 }} className="flex flex-col gap-2 items-center w-full">
              <img src={preview} alt="preview" className="max-h-40 object-contain" style={{ imageRendering:'pixelated' }} />
              {showMeta && info && (
                <div className="text-[10px] font-mono text-gray-400">{info.name} — {info.w}x{info.h}</div>
              )}
              <button type="button" onClick={(e)=> { e.stopPropagation(); openDialog(); }} className="text-[10px] font-pixel px-2 py-1 bg-retro-accent text-black">Replace</button>
            </motion.div>
          )}
        </AnimatePresence>
  <input ref={inputRef} type="file" accept={accept} multiple={multiple} className="hidden" onChange={onInputChange} />
      </motion.div>
    </div>
  );
}
