"use client";
import { useState, useEffect, useRef } from 'react';
import Button from '@/components/ui/Button';
import Toggle from '@/components/ui/Toggle';
import Panel from '@/components/ui/Panel';
import useXpAwarder from '@/hooks/useXpAwarder';

export default function Client() {
  const [freq, setFreq] = useState(440);
  const [sweepSemitones, setSweepSemitones] = useState(0); // pitch change over note (-24..24)
  const [sweepCurve, setSweepCurve] = useState<'linear'|'exp'>('linear');
  const [duration, setDuration] = useState(0.4);
  const [wave, setWave] = useState<'square'|'triangle'|'sawtooth'|'sine'|'noise'>('square');
  const [attack, setAttack] = useState(0.01);
  const [decay, setDecay] = useState(0.08);
  const [sustain, setSustain] = useState(0.4);
  const [release, setRelease] = useState(0.15);
  const [seed, setSeed] = useState(Math.floor(Math.random()*9999));
  const [vibratoDepthSt, setVibratoDepthSt] = useState(0); // semitones peak
  const [vibratoRateHz, setVibratoRateHz] = useState(0); // Hz
  const [filterEnabled, setFilterEnabled] = useState(true);
  const [filterType, setFilterType] = useState<'lowpass'|'highpass'>('lowpass');
  const [filterStartHz, setFilterStartHz] = useState(8000);
  const [filterEndHz, setFilterEndHz] = useState(1200);
  const [filterQ, setFilterQ] = useState(0.7);
  const [sustainPunch, setSustainPunch] = useState(0); // 0..1
  const [pitchJumpAmount, setPitchJumpAmount] = useState(0); // 0..1 mapped to semitones
  const [pitchJumpSpeed, setPitchJumpSpeed] = useState(0); // 0..1 timing factor
  const [pwmDuty, setPwmDuty] = useState(0.5); // 0..1, for square only
  const [pwmSweep, setPwmSweep] = useState(0); // -1..1 end-duty delta
  const [repeatSpeed, setRepeatSpeed] = useState(0); // 0..1, 0=no repeat
  const [fxFlangerEnabled, setFxFlangerEnabled] = useState(false);
  const [fxFlangerRateHz, setFxFlangerRateHz] = useState(0.25);
  const [fxFlangerDepthMs, setFxFlangerDepthMs] = useState(2); // ms
  const [fxFlangerFeedback, setFxFlangerFeedback] = useState(0.2);
  const [fxPhaserEnabled, setFxPhaserEnabled] = useState(false);
  const [fxPhaserRateHz, setFxPhaserRateHz] = useState(0.3);
  const [fxPhaserDepthHz, setFxPhaserDepthHz] = useState(500);
  const [fxPhaserStages, setFxPhaserStages] = useState(4);
  const [fxPhaserFeedback, setFxPhaserFeedback] = useState(0.2);
  const [bitcrushEnabled, setBitcrushEnabled] = useState(false);
  const [crushBits, setCrushBits] = useState(8); // 4..16
  const [downsampleFactor, setDownsampleFactor] = useState(1); // 1..16
  const [minFreqRel, setMinFreqRel] = useState(0); // 0..1 of start freq, clamp down-sweeps
  const [currentPreset, setCurrentPreset] = useState<string | null>(null);
  const [autoPlay, setAutoPlay] = useState<boolean>(true);
  const [customName, setCustomName] = useState("");
  type PresetParams = { freq:number; duration:number; wave:'square'|'triangle'|'sawtooth'|'sine'|'noise'; attack:number; decay:number; sustain:number; release:number; sweepSemitones?:number; sweepCurve?:'linear'|'exp'; vibratoDepthSt?:number; vibratoRateHz?:number; filterEnabled?:boolean; filterType?:'lowpass'|'highpass'; filterStartHz?:number; filterEndHz?:number; filterQ?:number; sustainPunch?:number; pitchJumpAmount?:number; pitchJumpSpeed?:number; pwmDuty?:number; pwmSweep?:number; repeatSpeed?:number; fxFlangerEnabled?:boolean; fxFlangerRateHz?:number; fxFlangerDepthMs?:number; fxFlangerFeedback?:number; fxPhaserEnabled?:boolean; fxPhaserRateHz?:number; fxPhaserDepthHz?:number; fxPhaserStages?:number; fxPhaserFeedback?:number; bitcrushEnabled?:boolean; crushBits?:number; downsampleFactor?:number; minFreqRel?:number };
  type PresetDef = PresetParams | (()=>PresetParams);
  const [customPresets, setCustomPresets] = useState<Record<string, PresetParams>>({});
  const audioCtxRef = useRef<AudioContext|null>(null);
  const playingRef = useRef(false);
  const [safeMode, setSafeMode] = useState(false);
  const [disableAudio, setDisableAudio] = useState(false);
  const [lastAction, setLastAction] = useState<string>('idle');
  const diagRef = useRef(0);
  const isSafari = typeof navigator !== 'undefined' && /safari/i.test(navigator.userAgent) && !/chrome|chromium|crios/i.test(navigator.userAgent);
  const [mounted, setMounted] = useState(false);
  const [debugVisible, setDebugVisible] = useState(false);
  const award = useXpAwarder('8-bit-sound-generator');

  useEffect(()=>{ setMounted(true); },[]);
  // Preload bitcrusher worklet if available
  useEffect(()=>{
    const ctx = getCtx();
    if(!ctx) return;
    // @ts-ignore
    if (ctx.audioWorklet && typeof ctx.audioWorklet.addModule === 'function'){
      ctx.audioWorklet.addModule('/audio-worklets/bitcrusher-processor.js').catch(()=>{});
    }
  },[]);
  // Allow enabling debug via ?sgdebug=1 or keyboard shortcut Ctrl/Cmd+Alt+D
  useEffect(()=>{
    if(typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    if(sp.get('sgdebug') === '1') setDebugVisible(true);
    const handler = (e:KeyboardEvent)=>{
      const meta = e.metaKey || e.ctrlKey;
      if(meta && e.altKey && (e.key === 'd' || e.key === 'D')){
        setDebugVisible(v=> !v);
      }
    };
    window.addEventListener('keydown', handler);
    return ()=> window.removeEventListener('keydown', handler);
  },[]);

  // Global click capture diagnostic
  useEffect(()=>{
    function clickCap(e:MouseEvent){
      // minimal work
      diagRef.current++; if(diagRef.current < 40) console.log('[SG] document click', diagRef.current);
    }
    document.addEventListener('click', clickCap, true);
    return ()=> document.removeEventListener('click', clickCap, true);
  },[]);

  function getCtx(){
    if(typeof window === 'undefined') return null;
    if(!audioCtxRef.current){
  try { audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)(); }
  catch (e){ console.error('AudioContext init failed', e); return null; }
    }
    return audioCtxRef.current;
  }

  useEffect(()=>{
    try {
      const stored = localStorage.getItem('soundGenCustomPresets');
      if(stored) setCustomPresets(JSON.parse(stored));
    } catch { /* storage blocked */ }
    try {
      const ap = localStorage.getItem('soundGenAutoPlay');
      if(ap!==null) setAutoPlay(ap === '1');
    } catch {}
  },[]);

  useEffect(()=>{
  try { localStorage.setItem('soundGenCustomPresets', JSON.stringify(customPresets)); } catch {}
  },[customPresets]);

  useEffect(()=>{
  try { localStorage.setItem('soundGenAutoPlay', autoPlay ? '1':'0'); } catch {}
  },[autoPlay]);

  function hzFromNorm(x:number){
    // Map 0..1 to ~55..2200 Hz exponentially for musical spacing
    return 55 * Math.pow(2, x * 6);
  }
  function makeBfxrCoin(): PresetParams {
    // Closer to Bfxr pickup_coin / Coin2 behavior
    const coin2 = Math.random() < 0.5; // alternate variant with pitch jump and occasional non-square for more bell-like ring
    const freqNorm = 0.4 + 0.5 * Math.random(); // .4..9
    const baseHz = Math.max(60, Math.min(3000, hzFromNorm(freqNorm)));
    const sustainTime = 0.0169 + Math.random() * (0.10333 - 0.0169);
    const decayTime = 0.163 + Math.random() * (0.50333 - 0.163);
    const sustainPunchV = 0.303 + Math.random() * (0.60333 - 0.303);
    // Coin: no sweep; Coin2: slight sweep and a mid-note upward jump ~ +4..5 semis at ~30% onset
    let sweepSt = 0;
    let pjAmt = 0; // as fraction of octave, mapped to semitones later
    let pjSpeed = 0; // interpret as onset percent ~0.3
    let w: PresetParams['wave'] = 'square';
    if(coin2){
      w = (Math.random()<0.5) ? 'square' : (Math.random()<0.5 ? 'sine' : 'triangle');
      sweepSt = Math.random() < 0.5 ? 0 : (Math.random()*2.5); // up to ~+2.5 st
      pjAmt = 0.346 + Math.random() * (0.3867 - 0.346); // ~+4.15..+4.64 st
      pjSpeed = 0.29 + Math.random() * (0.33 - 0.29);   // ~30% onset
    }
    const dur = Math.max(0.12, Math.min(0.6, sustainTime + decayTime + 0.02));
    return {
      freq: Math.round(baseHz),
      duration: dur,
      wave: w,
      attack: 0.0,
      decay: decayTime,
      sustain: 0.22 + Math.random()*0.16,
      release: 0.06 + Math.random()*0.06,
      sweepSemitones: sweepSt,
      sweepCurve: 'linear',
      vibratoDepthSt: 0,
      vibratoRateHz: 0,
      filterEnabled: false,
      filterType: 'lowpass',
      filterStartHz: 14000,
      filterEndHz: 14000,
      filterQ: 0.0,
      sustainPunch: sustainPunchV,
      pitchJumpAmount: pjAmt,
      pitchJumpSpeed: pjSpeed,
      pwmDuty: 0.5,
      pwmSweep: 0,
      repeatSpeed: 0,
      fxFlangerEnabled: false,
      bitcrushEnabled: false,
      minFreqRel: 0,
    };
  }
  function makeBfxrLaser(): PresetParams {
  // Wave type: bias toward square for PWM character
  let wave: PresetParams['wave'] = (Math.random() < 0.65) ? 'square' : 'sawtooth';
  if (wave !== 'square' && Math.random() < 0.25) wave = 'triangle';
    // Two modes for start freq and slide
    const modeA = Math.random() < 0.33; // lower start, steeper slide
    const freqStart = modeA ? (0.1 + 0.5*Math.random()) : (0.5 + 0.5*Math.random());
    const baseHz = Math.max(80, Math.min(4000, hzFromNorm(freqStart)));
    let sweepSt: number;
    if (modeA) {
      // strong downward slide
      sweepSt = -18 - Math.random()*12; // -18..-30 st
    } else {
      // moderate downward slide
      sweepSt = -7 - Math.random()*12; // -7..-19 st
    }
    // Ensure not too low
    if (freqStart < 0.15) {
      sweepSt = Math.max(sweepSt, -12);
    }
    // Emphasize PWM/repeat when square
    const sustainTime = 0.1 + 0.2*Math.random();
    const decayTime = Math.random()*0.4;
    const punch = (Math.random()<0.5) ? (0.3*Math.random()) : 0;
    const hp = Math.random() < 0.5;
    const minRel = modeA ? 0.2 : Math.max(0.2, freqStart - 0.2 - 0.6*Math.random());
    const useFlanger = Math.random() < 0.45;
  const usePhaser = !useFlanger && Math.random() < 0.4;
    const duty = 0.15 + 0.6*Math.random();
    const dutySweep = (Math.random()<0.6 ? 1 : -1) * (0.6*Math.random());
    const useRepeat = wave==='square' && Math.random() < 0.55;
    return {
      freq: Math.round(baseHz),
      duration: Math.max(0.12, sustainTime + decayTime + 0.05),
      wave,
      attack: 0.0,
      decay: decayTime,
      sustain: 0.15 + Math.random()*0.15,
      release: 0.06 + Math.random()*0.08,
      sweepSemitones: sweepSt,
      sweepCurve: 'exp',
      vibratoDepthSt: 0.2 + Math.random()*0.4,
      vibratoRateHz: 8 + Math.random()*10,
      filterEnabled: true,
      filterType: hp ? 'highpass' : 'lowpass',
      filterStartHz: hp ? 200 + Math.random()*1500 : 12000,
      filterEndHz:   hp ? 800 + Math.random()*2500 : 2500 + Math.random()*4500,
      filterQ: hp ? 0.7 : 1.0,
      sustainPunch: punch,
      pwmDuty: duty,
      pwmSweep: dutySweep,
      repeatSpeed: useRepeat ? (0.35 + Math.random()*0.45) : 0,
      fxFlangerEnabled: useFlanger,
      fxFlangerRateHz: 0.2 + Math.random()*0.8,
      fxFlangerDepthMs: 1 + Math.random()*3,
      fxFlangerFeedback: 0.1 + Math.random()*0.3,
  fxPhaserEnabled: usePhaser,
  fxPhaserRateHz: 0.25 + Math.random()*0.6,
  fxPhaserDepthHz: 300 + Math.random()*700,
  fxPhaserStages: (Math.random()<0.5? 4:6),
  fxPhaserFeedback: 0.15 + Math.random()*0.35,
      minFreqRel: minRel,
    };
  }
  function makeBfxrShoot(): PresetParams {
    // Shorter, snappier than Laser; encourage PWM and repeats
    const wave: PresetParams['wave'] = 'square';
    const baseHz = Math.max(200, Math.min(3500, hzFromNorm(0.4 + 0.5*Math.random())));
    const sweepSt = -8 - Math.random()*16;
    const duty = 0.1 + 0.5*Math.random();
    const dutySweep = (Math.random()<0.7 ? 1 : -1) * (0.7*Math.random());
    const useRepeat = Math.random() < 0.7;
    const hp = Math.random() < 0.6;
    return {
      freq: Math.round(baseHz),
      duration: 0.12 + Math.random()*0.18,
      wave,
      attack: 0.0,
      decay: 0.05 + Math.random()*0.15,
      sustain: 0.08 + Math.random()*0.12,
      release: 0.04 + Math.random()*0.08,
      sweepSemitones: sweepSt,
      sweepCurve: 'exp',
      vibratoDepthSt: 0,
      vibratoRateHz: 0,
      filterEnabled: true,
      filterType: hp ? 'highpass' : 'lowpass',
      filterStartHz: hp ? 400 + Math.random()*1500 : 10000,
      filterEndHz:   hp ? 900 + Math.random()*2500 : 4000 + Math.random()*4000,
      filterQ: hp ? 0.8 : 0.9,
      sustainPunch: 0.1 + Math.random()*0.2,
      pwmDuty: duty,
      pwmSweep: dutySweep,
      repeatSpeed: useRepeat ? (0.45 + Math.random()*0.45) : 0,
      fxFlangerEnabled: Math.random() < 0.25,
      fxFlangerRateHz: 0.3 + Math.random()*0.8,
      fxFlangerDepthMs: 0.8 + Math.random()*2.5,
      fxFlangerFeedback: 0.1 + Math.random()*0.25,
      minFreqRel: 0.25,
    };
  }
  function makePhaserPreset(): PresetParams {
    // A soft whoosh with strong phaser movement
    const wave: PresetParams['wave'] = (Math.random()<0.5) ? 'sine' : 'triangle';
    const baseHz = Math.max(120, Math.min(1800, hzFromNorm(0.25 + 0.5*Math.random())));
    const dur = 0.25 + Math.random()*0.5;
    return {
      wave,
      freq: Math.round(baseHz),
      duration: dur,
      attack: 0.0,
      decay: 0.08 + Math.random()*0.18,
      sustain: 0.25 + Math.random()*0.25,
      release: 0.12 + Math.random()*0.18,
      sweepSemitones: (Math.random()<0.5 ? -6 - Math.random()*10 : 5 + Math.random()*10),
      sweepCurve: 'linear',
      vibratoDepthSt: 0,
      vibratoRateHz: 0,
      filterEnabled: true,
      filterType: 'lowpass',
      filterStartHz: 11000,
      filterEndHz: 5000 + Math.random()*3000,
      filterQ: 0.8,
      fxPhaserEnabled: true,
      fxPhaserRateHz: 0.2 + Math.random()*0.7,
      fxPhaserDepthHz: 300 + Math.random()*900,
      fxPhaserStages: (Math.random()<0.5 ? 4 : 6),
      fxPhaserFeedback: 0.15 + Math.random()*0.35,
      repeatSpeed: Math.random()<0.2 ? (0.35 + Math.random()*0.4) : 0,
      bitcrushEnabled: Math.random()<0.2,
      crushBits: 7 + Math.round(Math.random()*3),
      downsampleFactor: 1 + Math.round(Math.random()*3),
      minFreqRel: 0.3,
    };
  }
  function makeBfxrExplosion(): PresetParams {
    const wave: PresetParams['wave'] = (Math.random() < 0.5) ? 'noise' : 'sawtooth';
    let fstart = (Math.random() < 0.5) ? (0.1 + 0.4*Math.random()) : (0.2 + 0.7*Math.random());
    let slide = (Math.random() < 0.5) ? (Math.random()*0.4 - 0.1) : (-0.2 - 0.2*Math.random());
    fstart = fstart * fstart; // square
    const baseHz = Math.max(60, Math.min(3000, hzFromNorm(fstart)));
    const downSt = (slide >= 0) ? -6 - Math.random()*8 : -10 - Math.random()*14; // mostly downward
    const sustainTime = 0.1 + 0.3*Math.random();
    const decayTime = Math.random()*0.5;
    const punch = 0.2 + 0.6*Math.random();
    // Optional pitch jump up or down
    let pjSpeed = 0, pjAmt = 0;
    if (Math.random() < 0.33) {
      pjSpeed = 0.6 + 0.3*Math.random();
      pjAmt = 0.8 - 1.6*Math.random(); // negative or positive
    }
    const doRepeat = Math.random() < 0.33;
  return {
      wave,
      freq: Math.round(baseHz),
      duration: Math.max(0.2, sustainTime + decayTime + 0.15),
      attack: 0.0,
      decay: decayTime,
      sustain: 0.2 + Math.random()*0.25,
      release: 0.25 + Math.random()*0.3,
      sweepSemitones: downSt,
      sweepCurve: 'exp',
      vibratoDepthSt: 0,
      vibratoRateHz: 0,
      filterEnabled: true,
      filterType: 'lowpass',
      filterStartHz: 10000,
      filterEndHz: 1000 + Math.random()*800,
      filterQ: 0.8 + Math.random()*0.2,
      sustainPunch: punch,
      pitchJumpAmount: pjAmt,
      pitchJumpSpeed: pjSpeed,
      repeatSpeed: doRepeat ? (0.3 + 0.5*Math.random()) : 0,
  bitcrushEnabled: Math.random() < 0.45,
  crushBits: 5 + Math.round(Math.random()*5),
  downsampleFactor: 1 + Math.round(Math.random()*8),
    };
  }
  function makeBfxrPowerUp(): PresetParams {
    const useSquare = Math.random() < 0.5;
    const wave: PresetParams['wave'] = useSquare ? 'square' : (Math.random()<0.5 ? 'sawtooth' : 'sine');
    const fstart = 0.2 + 0.3*Math.random();
    const baseHz = Math.max(120, Math.min(2500, hzFromNorm(fstart)));
    const upSlide = Math.random() < 0.5 ? (12 + Math.random()*10) : (5 + Math.random()*10);
    const sustainTime = 0.4*Math.random();
    const decayTime = 0.1 + 0.4*Math.random();
    // optional vibrato
    const vib = Math.random() < 0.5 ? { d: 0.7*Math.random()*2, r: 2 + 10*Math.random() } : { d: 0, r: 0 };
  const doRepeat = Math.random() < 0.5;
  const usePhaser = Math.random() < 0.35;
    return {
      wave,
      freq: Math.round(baseHz),
      duration: Math.max(0.25, sustainTime + decayTime + 0.15),
      attack: 0.0,
      decay: decayTime,
      sustain: 0.35 + Math.random()*0.25,
      release: 0.18 + Math.random()*0.18,
      sweepSemitones: upSlide,
      sweepCurve: 'exp',
      vibratoDepthSt: vib.d,
      vibratoRateHz: vib.r,
      filterEnabled: true,
      filterType: 'lowpass',
      filterStartHz: 10000,
      filterEndHz: 6000,
      filterQ: 0.7,
      repeatSpeed: doRepeat ? (0.4 + 0.4*Math.random()) : 0,
  fxPhaserEnabled: usePhaser,
  fxPhaserRateHz: 0.2 + Math.random()*0.6,
  fxPhaserDepthHz: 200 + Math.random()*600,
  fxPhaserStages: (Math.random()<0.5? 4:8),
  fxPhaserFeedback: 0.1 + Math.random()*0.3,
    };
  }
  function makeBfxrHit(): PresetParams {
    const waves: PresetParams['wave'][] = ['noise','sawtooth','square','triangle'];
    const wave = waves[Math.floor(Math.random()*waves.length)];
    const fstart = 0.2 + 0.6*Math.random();
    const baseHz = Math.max(100, Math.min(3000, hzFromNorm(fstart)));
    const downSt = -6 - Math.random()*18;
    const sustainTime = 0.1*Math.random();
    const decayTime = 0.1 + 0.2*Math.random();
    const hp = Math.random() < 0.5;
  const usePhaser = Math.random() < 0.25;
  return {
      wave,
      freq: Math.round(baseHz),
      duration: Math.max(0.12, sustainTime + decayTime + 0.08),
      attack: 0.0,
      decay: decayTime,
      sustain: 0.1 + Math.random()*0.1,
      release: 0.08 + Math.random()*0.08,
      sweepSemitones: downSt,
      sweepCurve: 'linear',
      filterEnabled: true,
      filterType: hp ? 'highpass' : 'lowpass',
      filterStartHz: hp ? 400 + Math.random()*1000 : 10000,
      filterEndHz:   hp ? 1000 + Math.random()*3000 : 3500 + Math.random()*2000,
  filterQ: 0.8,
  fxPhaserEnabled: usePhaser,
  fxPhaserRateHz: 0.3 + Math.random()*0.6,
  fxPhaserDepthHz: 250 + Math.random()*500,
  fxPhaserStages: 4,
  fxPhaserFeedback: 0.1 + Math.random()*0.25,
    };
  }
  function makeBfxrJump(): PresetParams {
    const wave: PresetParams['wave'] = (Math.random()<0.5) ? 'square' : 'sawtooth';
    const fstart = 0.3 + 0.3*Math.random();
    const baseHz = Math.max(120, Math.min(2500, hzFromNorm(fstart)));
    const upSlide = 5 + Math.random()*12;
    const sustainTime = 0.1 + 0.3*Math.random();
    const decayTime = 0.1 + 0.2*Math.random();
    const hp = Math.random() < 0.5;
    const lp = Math.random() < 0.5;
    return {
      wave,
      freq: Math.round(baseHz),
      duration: Math.max(0.18, sustainTime + decayTime + 0.12),
      attack: 0.0,
      decay: decayTime,
      sustain: 0.25 + Math.random()*0.2,
      release: 0.14 + Math.random()*0.1,
      sweepSemitones: upSlide,
      sweepCurve: 'linear',
      filterEnabled: true,
      filterType: hp ? 'highpass' : 'lowpass',
      filterStartHz: hp ? 300 + Math.random()*1000 : 10000,
      filterEndHz:   hp ? 800 + Math.random()*2000 : (lp ? 6000 : 8000),
      filterQ: 0.7,
    };
  }
  function makeBfxrBlip(): PresetParams {
    const wave: PresetParams['wave'] = (Math.random()<0.4) ? 'square' : (Math.random()<0.5?'sawtooth':'sine');
    const fstart = 0.2 + 0.4*Math.random();
    const baseHz = Math.max(150, Math.min(3000, hzFromNorm(fstart)));
    const sustainTime = 0.1 + 0.1*Math.random();
    const decayTime = 0.2*Math.random();
  const usePhaser = Math.random() < 0.2;
  return {
      wave,
      freq: Math.round(baseHz),
      duration: Math.max(0.12, sustainTime + decayTime + 0.06),
      attack: 0.0,
      decay: decayTime,
      sustain: 0.18 + Math.random()*0.12,
      release: 0.06 + Math.random()*0.06,
      sweepSemitones: -4 - Math.random()*6,
      sweepCurve: 'linear',
      filterEnabled: true,
      filterType: 'highpass',
      filterStartHz: 300,
      filterEndHz: 1200,
  filterQ: 0.7,
  fxPhaserEnabled: usePhaser,
  fxPhaserRateHz: 0.4 + Math.random()*0.6,
  fxPhaserDepthHz: 150 + Math.random()*400,
  fxPhaserStages: 4,
  fxPhaserFeedback: 0.1 + Math.random()*0.2,
    };
  }
  const presets: Record<string, PresetDef> = {
    Coin:        makeBfxrCoin,
    Jump:        makeBfxrJump,
    Laser:       makeBfxrLaser,
  Shoot:       makeBfxrShoot,
  Phaser:      makePhaserPreset,
    Fall:        { freq: 400,  duration:0.65, wave:'triangle', attack:0.02,  decay:0.22, sustain:0.30, release:0.26, sweepSemitones:-10, sweepCurve:'exp',    vibratoDepthSt:0,    vibratoRateHz:0,   filterEnabled:true, filterType:'lowpass', filterStartHz:8000,  filterEndHz:1800, filterQ:0.7 },
    Explosion:   makeBfxrExplosion,
    PowerUp:     makeBfxrPowerUp,
    Hit:         makeBfxrHit,
    Blip:        makeBfxrBlip,
  };

  function applyPreset(name:string, custom=false){
  setLastAction('applyPreset:'+name);
  console.log('[SG] applyPreset start', name);
    const raw = custom ? customPresets[name] : presets[name];
    const p = (typeof raw === 'function' ? (raw as ()=>PresetParams)() : raw) as PresetParams;
    if(!p) return;
    setFreq(p.freq); setDuration(p.duration); setWave(p.wave);
  setAttack(p.attack); setDecay(p.decay); setSustain(p.sustain); setRelease(p.release);
  setSweepSemitones(p.sweepSemitones ?? 0); setSweepCurve(p.sweepCurve ?? 'linear');
  setVibratoDepthSt(p.vibratoDepthSt ?? 0); setVibratoRateHz(p.vibratoRateHz ?? 0);
  setFilterEnabled(p.filterEnabled ?? true); setFilterType(p.filterType ?? 'lowpass');
  setFilterStartHz(p.filterStartHz ?? 8000); setFilterEndHz(p.filterEndHz ?? 1200); setFilterQ(p.filterQ ?? 0.7);
  setSustainPunch(p.sustainPunch ?? 0);
  setPitchJumpAmount(p.pitchJumpAmount ?? 0);
  setPitchJumpSpeed(p.pitchJumpSpeed ?? 0);
  setPwmDuty(Math.min(0.95, Math.max(0.05, p.pwmDuty ?? pwmDuty)));
  setPwmSweep(p.pwmSweep ?? 0);
  setRepeatSpeed(p.repeatSpeed ?? 0);
  setFxFlangerEnabled(p.fxFlangerEnabled ?? false);
  setFxFlangerRateHz(p.fxFlangerRateHz ?? 0.25);
  setFxFlangerDepthMs(p.fxFlangerDepthMs ?? 2);
  setFxFlangerFeedback(p.fxFlangerFeedback ?? 0.2);
  setFxPhaserEnabled(p.fxPhaserEnabled ?? false);
  setFxPhaserRateHz(p.fxPhaserRateHz ?? 0.3);
  setFxPhaserDepthHz(p.fxPhaserDepthHz ?? 500);
  setFxPhaserStages(p.fxPhaserStages ?? 4);
  setFxPhaserFeedback(p.fxPhaserFeedback ?? 0.2);
  setBitcrushEnabled(p.bitcrushEnabled ?? false);
  setCrushBits(p.crushBits ?? 8);
  setDownsampleFactor(p.downsampleFactor ?? 1);
  setMinFreqRel(p.minFreqRel ?? 0);
    setSeed(Math.floor(Math.random()*9999));
    setCurrentPreset(name + (custom ? ' (custom)':''));
  if(!safeMode) setTimeout(()=> award('applyPreset', custom ? 3 : 2, 8000), 0);
    if(autoPlay) setTimeout(()=> playTone(), 10);
  console.log('[SG] applyPreset queued autoplay');
  }

  function saveCurrentAsPreset(){
    const name = customName.trim();
    if(!name) return;
    setCustomPresets(prev => {
  const next = { ...prev, [name]: { freq, duration, wave, attack, decay, sustain, release, sweepSemitones, sweepCurve, vibratoDepthSt, vibratoRateHz, filterEnabled, filterType, filterStartHz, filterEndHz, filterQ, sustainPunch, pitchJumpAmount, pitchJumpSpeed, pwmDuty, pwmSweep, repeatSpeed, fxFlangerEnabled, fxFlangerRateHz, fxFlangerDepthMs, fxFlangerFeedback, fxPhaserEnabled, fxPhaserRateHz, fxPhaserDepthHz, fxPhaserStages, fxPhaserFeedback, bitcrushEnabled, crushBits, downsampleFactor, minFreqRel } };
      try { localStorage.setItem('soundGenCustomPresets', JSON.stringify(next)); } catch {}
      return next;
    });
    setCustomName("");
    setCurrentPreset(name + ' (custom)');
  if(!safeMode) setTimeout(()=> award('savePreset', 4, 12000),0);
  }

  function deleteCustom(name:string){
  setCustomPresets(prev => { const cp = { ...prev }; delete cp[name]; try { localStorage.setItem('soundGenCustomPresets', JSON.stringify(cp)); } catch {}; return cp; });
    if(currentPreset === name + ' (custom)') setCurrentPreset(null);
  }

  function randomizeInCategory(){
    if(!currentPreset) return;
    const name = currentPreset.endsWith(' (custom)') ? null : currentPreset;
    if(!name) return;
    const def = presets[name];
    if(typeof def === 'function'){
      applyPreset(name);
    }
  }

  function randomize(){
  setLastAction('randomize'); console.log('[SG] randomize start');
    setFreq([220,330,440,660,880][Math.floor(Math.random()*5)]);
  setWave(['square','triangle','sawtooth','sine','noise'][Math.floor(Math.random()*5)] as any);
    setAttack(parseFloat((Math.random()*0.05).toFixed(3)));
    setDecay(parseFloat((0.05 + Math.random()*0.2).toFixed(3)));
    setSustain(parseFloat((0.2 + Math.random()*0.6).toFixed(2)));
    setRelease(parseFloat((0.05 + Math.random()*0.3).toFixed(3)));
    setDuration(parseFloat((0.2 + Math.random()*0.6).toFixed(2)));
  // random modest sweep
  const sweepOpts = [0,0,0,-4,4,-7,7,12,-12];
  setSweepSemitones(sweepOpts[Math.floor(Math.random()*sweepOpts.length)]);
  setSweepCurve(Math.random()<0.5? 'linear':'exp');
  setVibratoDepthSt(parseFloat((Math.random()<0.6 ? (Math.random()*0.6) : 0).toFixed(2)));
  setVibratoRateHz(parseFloat((Math.random()<0.6 ? (5 + Math.random()*10) : 0).toFixed(2)));
  setFilterEnabled(true);
  setFilterType('lowpass');
  setFilterStartHz(6000 + Math.floor(Math.random()*7000));
  setFilterEndHz(800 + Math.floor(Math.random()*5000));
  setFilterQ(parseFloat((0.5 + Math.random()*1.5).toFixed(2)));
    setSeed(Math.floor(Math.random()*9999));
  if(!safeMode) setTimeout(()=> award('randomize', 3, 12000),0);
  console.log('[SG] randomize done');
  }

  function applyEnvelope(gain:GainNode, ctx:AudioContext, now:number){
    applyEnvelopeCustom(gain, ctx, now, duration);
  }
  function applyEnvelopeCustom(gain:GainNode, ctx:AudioContext, now:number, dur:number){
    const peak = 0.35 * (1 + 0.8 * (sustainPunch||0));
    const atkEnd = now + attack;
    const effDecay = Math.max(0.005, decay * (1 - 0.5 * (sustainPunch||0)));
    const decEnd = atkEnd + effDecay;
    const relStart = now + dur;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(peak, atkEnd);
    gain.gain.linearRampToValueAtTime(peak * sustain, decEnd);
    gain.gain.setValueAtTime(peak * sustain, relStart);
    gain.gain.linearRampToValueAtTime(0.0001, relStart + release);
  }
  function clampTargetFreq(startHz:number, targetHz:number){
    const minHz = Math.max(1, startHz * Math.max(0, Math.min(1, minFreqRel||0)));
    return Math.max(minHz, targetHz);
  }
  function createFlanger(ctx:AudioContext, input:AudioNode, startTime:number){
    const inG = ctx.createGain();
    const outG = ctx.createGain();
    const del = ctx.createDelay(0.05);
    const fb = ctx.createGain();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    input.connect(inG);
    inG.connect(outG); // dry
    inG.connect(del);
    del.connect(outG); // wet
    del.connect(fb); fb.connect(del); // feedback loop
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(fxFlangerRateHz, startTime);
    lfoGain.gain.setValueAtTime((fxFlangerDepthMs/1000), startTime);
    fb.gain.setValueAtTime(Math.max(0, Math.min(0.9, fxFlangerFeedback)), startTime);
    del.delayTime.setValueAtTime(0.001, startTime); // base delay
    lfo.connect(lfoGain); lfoGain.connect(del.delayTime);
    lfo.start(startTime);
    return { in: inG, out: outG };
  }
  function createBitcrusher(ctx:AudioContext){
    try {
      // @ts-ignore
      if (ctx.audioWorklet){
        // @ts-ignore
        const node = new AudioWorkletNode(ctx, 'bitcrusher-processor');
        const bp = node.parameters.get('bits');
        const ds = node.parameters.get('downsample');
        if (bp) bp.value = crushBits;
        if (ds) ds.value = downsampleFactor;
        return node;
      }
    } catch {}
    return null;
  }
  function createPhaser(ctx:AudioContext, input:AudioNode, startTime:number){
    const inG = ctx.createGain();
    const outG = ctx.createGain();
    const fbG = ctx.createGain();
    const stages = Math.max(2, Math.min(12, Math.round(fxPhaserStages)));
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const allpass: BiquadFilterNode[] = [];
    input.connect(inG);
    inG.connect(outG);
    let chainIn: AudioNode = inG;
    for(let i=0;i<stages;i++){
      const ap = ctx.createBiquadFilter();
      ap.type = 'allpass';
      ap.Q.value = 0.7 + i*0.1;
      ap.frequency.setValueAtTime(800, startTime);
      allpass.push(ap);
      chainIn.connect(ap);
      chainIn = ap;
    }
    chainIn.connect(outG);
    // feedback loop
    outG.connect(fbG); fbG.connect(inG);
    fbG.gain.setValueAtTime(Math.max(0, Math.min(0.9, fxPhaserFeedback)), startTime);
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(fxPhaserRateHz, startTime);
    lfoGain.gain.setValueAtTime(Math.max(10, fxPhaserDepthHz), startTime);
    lfo.connect(lfoGain);
    // Modulate each allpass frequency
    for(const ap of allpass){ lfoGain.connect(ap.frequency); }
    lfo.start(startTime);
    return { in: inG, out: outG };
  }
  function schedulePulseChain(ctx:AudioContext, hz:number, startTime:number, localDuration:number){
    // PWM via two saws and delay-based subtraction
    const period = 1/Math.max(1, hz);
    const startDuty = Math.max(0.05, Math.min(0.95, pwmDuty||0.5));
    const endDuty = Math.max(0.05, Math.min(0.95, (pwmDuty||0.5) + (pwmSweep||0)));
    const d0 = Math.max(0.0002, Math.min(period*0.95, startDuty * period));
    const d1 = Math.max(0.0002, Math.min(period*0.95, endDuty * period));
    const oscA = ctx.createOscillator(); oscA.type = 'sawtooth'; oscA.frequency.setValueAtTime(hz, startTime);
    const oscB = ctx.createOscillator(); oscB.type = 'sawtooth'; oscB.frequency.setValueAtTime(hz, startTime);
    const del = ctx.createDelay(Math.max(d0, d1) + 0.01);
    const gA = ctx.createGain(); gA.gain.setValueAtTime(1, startTime);
    const gB = ctx.createGain(); gB.gain.setValueAtTime(-1, startTime);
    const mix = ctx.createGain();
    oscA.connect(gA); gA.connect(mix);
    oscB.connect(del); del.connect(gB); gB.connect(mix);
    del.delayTime.setValueAtTime(d0, startTime);
    del.delayTime.linearRampToValueAtTime(d1, startTime + localDuration);
    oscA.start(startTime); oscB.start(startTime);
    oscA.stop(startTime + localDuration + release + 0.05);
    oscB.stop(startTime + localDuration + release + 0.05);
    return { oscA, oscB, mix };
  }

  function createNoiseBuffer(ctx:AudioContext, lengthSec:number, seedVal:number){
    const length = Math.floor(ctx.sampleRate * lengthSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let s = seedVal || 1;
    for(let i=0;i<length;i++){
      // simple LCG
      s = (s * 16807) % 2147483647;
      data[i] = ((s/2147483647)*2 - 1) * 0.6;
    }
    return buffer;
  }

  async function exportWav(){
  setLastAction('export'); console.log('[SG] export start');
    if(playingRef.current) return; // avoid overlapping heavy tasks
    const baseCtx = getCtx();
    const sampleRate = baseCtx?.sampleRate || 44100;
    const offline = new OfflineAudioContext(1, Math.floor(sampleRate * (duration + release + 0.5)), sampleRate);
    const now = 0;
    // ensure worklet available offline for bitcrusher
    try { /* @ts-ignore */ await offline.audioWorklet.addModule('/audio-worklets/bitcrusher-processor.js'); } catch {}
    const masterIn = offline.createGain();
    let postNode: AudioNode = masterIn;
    if(filterEnabled){
      const filter = offline.createBiquadFilter();
      filter.type = filterType;
      filter.Q.value = filterQ;
      filter.frequency.setValueAtTime(filterStartHz, now);
      filter.frequency.linearRampToValueAtTime(filterEndHz, now + duration);
      postNode.connect(filter); postNode = filter;
    }
    if(fxFlangerEnabled){
      const flg = createFlanger(offline as any, postNode, now);
      postNode = flg.out;
    }
    if(fxPhaserEnabled){
      const ph = createPhaser(offline as any, postNode, now);
      postNode = ph.out;
    }
    if(bitcrushEnabled){
      const bc = createBitcrusher(offline as any);
      if(bc){ postNode.connect(bc); postNode = bc; }
    }
    postNode.connect(offline.destination);

    const scheduleOne = (startT:number, localDur:number)=>{
      const gain = offline.createGain();
      gain.connect(masterIn);
      if(wave==='noise'){
        const buf = createNoiseBuffer(offline as any, localDur + release, seed);
        const src = offline.createBufferSource();
        src.buffer = buf; src.connect(gain);
        src.start(startT);
        src.stop(startT + localDur + release + 0.05);
      } else if(wave==='square' && (Math.abs((pwmDuty||0.5) - 0.5) > 0.01 || Math.abs(pwmSweep||0) > 0.001)){
        const { oscA, oscB, mix } = schedulePulseChain(offline as any, freq, startT, localDur);
        // pitch sweep
        if(sweepSemitones !== 0){
          const targetRaw = Math.max(1, freq * Math.pow(2, sweepSemitones/12));
          const target = clampTargetFreq(freq, targetRaw);
          const endT = startT + localDur;
          const exp = (sweepCurve === 'exp' && target>0 && freq>0);
          if(exp){ try { oscA.frequency.exponentialRampToValueAtTime(target, endT); oscB.frequency.exponentialRampToValueAtTime(target, endT); } catch { oscA.frequency.linearRampToValueAtTime(target, endT); oscB.frequency.linearRampToValueAtTime(target, endT); } }
          else { oscA.frequency.linearRampToValueAtTime(target, endT); oscB.frequency.linearRampToValueAtTime(target, endT); }
        }
        if(vibratoDepthSt > 0 && vibratoRateHz > 0){
          const lfo = offline.createOscillator();
          const lfoGain = offline.createGain();
          lfo.type = 'sine'; lfo.frequency.setValueAtTime(vibratoRateHz, startT);
          lfoGain.gain.setValueAtTime(vibratoDepthSt * 100, startT);
          lfo.connect(lfoGain);
          lfoGain.connect(oscA.detune); lfoGain.connect(oscB.detune);
          lfo.start(startT); lfo.stop(startT + localDur + release + 0.05);
        }
        mix.connect(gain);
      } else {
        const osc = offline.createOscillator();
        osc.type = wave as OscillatorType;
        osc.frequency.setValueAtTime(freq, startT);
        if(sweepSemitones !== 0){
          const targetRaw = Math.max(1, freq * Math.pow(2, sweepSemitones/12));
          const target = clampTargetFreq(freq, targetRaw);
          const endT = startT + localDur;
          if(sweepCurve === 'exp' && target>0 && freq>0){
            try { osc.frequency.exponentialRampToValueAtTime(target, endT); } catch { osc.frequency.linearRampToValueAtTime(target, endT); }
          } else {
            osc.frequency.linearRampToValueAtTime(target, endT);
          }
        }
        if(vibratoDepthSt > 0 && vibratoRateHz > 0){
          const lfo = offline.createOscillator();
          const lfoGain = offline.createGain();
          lfo.type = 'sine';
          lfo.frequency.setValueAtTime(vibratoRateHz, startT);
          lfoGain.gain.setValueAtTime(vibratoDepthSt * 100, startT);
          lfo.connect(lfoGain);
          lfoGain.connect(osc.detune);
          lfo.start(startT);
          lfo.stop(startT + localDur + release + 0.05);
        }
        // Pitch jump can be positive or negative
        if(pitchJumpAmount && pitchJumpSpeed){
          const jumpSemis = Math.round(pitchJumpAmount * 12);
          if(jumpSemis !== 0){
            const tJump = startT + Math.max(0.03, Math.min(localDur - 0.04, 0.05 + pitchJumpSpeed * (localDur - 0.1)));
            const slide = Math.max(0.01, Math.min(0.12, 0.02 + (1 - Math.abs(pitchJumpSpeed)) * 0.08));
            osc.detune.setValueAtTime(0, startT);
            osc.detune.linearRampToValueAtTime(jumpSemis * 100, tJump + slide);
          }
        }
        osc.connect(gain);
        osc.start(startT);
        osc.stop(startT + localDur + release + 0.05);
      }
      applyEnvelopeCustom(gain, offline as any, startT, localDur);
    };

    if(repeatSpeed > 0){
      const interval = 0.03 + (0.3 - 0.03) * (1 - Math.min(1, repeatSpeed));
      const total = duration + release;
      for(let t=0; t< total; t+= interval){
        const rem = total - t;
        const ld = Math.max(0.06, Math.min(duration, rem));
        scheduleOne(now + t, ld);
      }
    } else {
      scheduleOne(now, duration);
    }
    const rendered = await offline.startRendering();
    // Convert to WAV
    const chData = rendered.getChannelData(0);
    const wavBuffer = encodeWav([chData], rendered.sampleRate);
    const blob = new Blob([wavBuffer], { type:'audio/wav' });
    const url = URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='sound.wav'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  if(!safeMode) setTimeout(()=> award('export', 8, 20000),0);
  console.log('[SG] export complete');
  }

  function encodeWav(channels:Float32Array[], sampleRate:number){
    const numChannels = channels.length;
    const length = channels[0].length * numChannels * 2;
    const buffer = new ArrayBuffer(44 + length);
    const view = new DataView(buffer);
    function writeString(off:number, str:string){ for(let i=0;i<str.length;i++) view.setUint8(off+i, str.charCodeAt(i)); }
    let offset = 0;
    writeString(offset, 'RIFF'); offset+=4;
    view.setUint32(offset, 36 + length, true); offset+=4;
    writeString(offset, 'WAVE'); offset+=4;
    writeString(offset, 'fmt '); offset+=4;
    view.setUint32(offset, 16, true); offset+=4; // PCM chunk size
    view.setUint16(offset, 1, true); offset+=2; // PCM
    view.setUint16(offset, numChannels, true); offset+=2;
    view.setUint32(offset, sampleRate, true); offset+=4;
    view.setUint32(offset, sampleRate * numChannels * 2, true); offset+=4; // byte rate
    view.setUint16(offset, numChannels * 2, true); offset+=2; // block align
    view.setUint16(offset, 16, true); offset+=2; // bits per sample
    writeString(offset, 'data'); offset+=4;
    view.setUint32(offset, length, true); offset+=4;
    // interleave
    const interleaved = new Float32Array(channels[0].length * numChannels);
    for(let i=0;i<channels[0].length;i++){
      for(let ch=0; ch<numChannels; ch++) interleaved[i*numChannels+ch] = channels[ch][i];
    }
    // write PCM
    let idx=0;
    for(let i=0;i<interleaved.length;i++, offset+=2){
      const s = Math.max(-1, Math.min(1, interleaved[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
      idx++;
    }
    return buffer;
  }

  function playTone() {
  setLastAction('play'); console.log('[SG] playTone start');
  if(disableAudio){ console.log('[SG] audio disabled, skipping'); if(!safeMode) try { award('playDisabled', 1, 6000); } catch {}; return; }
    const ctx = getCtx();
  if(!ctx){ console.warn('No audio context available'); return; }
    if(ctx.state === 'suspended'){ ctx.resume().catch(()=>{}); }
    const now = ctx.currentTime;
    const masterIn = ctx.createGain();
    let postNode: AudioNode = masterIn;
    if(filterEnabled){
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.Q.value = filterQ;
      filter.frequency.setValueAtTime(filterStartHz, now);
      filter.frequency.linearRampToValueAtTime(filterEndHz, now + duration);
      postNode.connect(filter); postNode = filter;
    }
    if(fxFlangerEnabled){
      const flg = createFlanger(ctx, postNode, now);
      postNode = flg.out;
    }
    if(fxPhaserEnabled){
      const ph = createPhaser(ctx, postNode, now);
      postNode = ph.out;
    }
    if(bitcrushEnabled){
      const bc = createBitcrusher(ctx);
      if(bc){ postNode.connect(bc); postNode = bc; }
    }
    postNode.connect(ctx.destination);

    const scheduleOne = (startT:number, localDur:number)=>{
      const gain = ctx.createGain();
      gain.connect(masterIn);
      if(wave==='noise'){
        const buf = createNoiseBuffer(ctx, localDur + release, seed);
        const src = ctx.createBufferSource(); src.buffer = buf; src.connect(gain); src.start(startT);
        src.stop(startT + localDur + release + 0.02);
      } else if(wave==='square' && (Math.abs((pwmDuty||0.5) - 0.5) > 0.01 || Math.abs(pwmSweep||0) > 0.001)){
        const { oscA, oscB, mix } = schedulePulseChain(ctx, freq, startT, localDur);
        if(sweepSemitones !== 0){
          const targetRaw = Math.max(1, freq * Math.pow(2, sweepSemitones/12));
          const target = clampTargetFreq(freq, targetRaw);
          const endT = startT + localDur;
          const exp = (sweepCurve === 'exp' && target>0 && freq>0);
          if(exp){ try { oscA.frequency.exponentialRampToValueAtTime(target, endT); oscB.frequency.exponentialRampToValueAtTime(target, endT); } catch { oscA.frequency.linearRampToValueAtTime(target, endT); oscB.frequency.linearRampToValueAtTime(target, endT); } }
          else { oscA.frequency.linearRampToValueAtTime(target, endT); oscB.frequency.linearRampToValueAtTime(target, endT); }
        }
        if(vibratoDepthSt > 0 && vibratoRateHz > 0){
          const lfo = ctx.createOscillator();
          const lfoGain = ctx.createGain();
          lfo.type = 'sine';
          lfo.frequency.setValueAtTime(vibratoRateHz, startT);
          lfoGain.gain.setValueAtTime(vibratoDepthSt * 100, startT);
          lfo.connect(lfoGain);
          lfoGain.connect(oscA.detune); lfoGain.connect(oscB.detune);
          lfo.start(startT);
          lfo.stop(startT + localDur + release + 0.02);
        }
        mix.connect(gain);
      } else {
        const osc = ctx.createOscillator();
        osc.type = wave as OscillatorType;
        osc.frequency.setValueAtTime(freq, startT);
        if(sweepSemitones !== 0){
          const targetRaw = Math.max(1, freq * Math.pow(2, sweepSemitones/12));
          const target = clampTargetFreq(freq, targetRaw);
          const endT = startT + localDur;
          if(sweepCurve === 'exp' && target>0 && freq>0){
            try { osc.frequency.exponentialRampToValueAtTime(target, endT); } catch { osc.frequency.linearRampToValueAtTime(target, endT); }
          } else {
            osc.frequency.linearRampToValueAtTime(target, endT);
          }
        }
        if(vibratoDepthSt > 0 && vibratoRateHz > 0){
          const lfo = ctx.createOscillator();
          const lfoGain = ctx.createGain();
          lfo.type = 'sine';
          lfo.frequency.setValueAtTime(vibratoRateHz, startT);
          lfoGain.gain.setValueAtTime(vibratoDepthSt * 100, startT);
          lfo.connect(lfoGain);
          lfoGain.connect(osc.detune);
          lfo.start(startT);
          lfo.stop(startT + localDur + release + 0.02);
        }
        if(pitchJumpAmount && pitchJumpSpeed){
          const jumpSemis = Math.round(pitchJumpAmount * 12);
          if(jumpSemis !== 0){
            const tJump = startT + Math.max(0.03, Math.min(localDur - 0.04, 0.05 + pitchJumpSpeed * (localDur - 0.1)));
            const slide = Math.max(0.01, Math.min(0.12, 0.02 + (1 - Math.abs(pitchJumpSpeed)) * 0.08));
            osc.detune.setValueAtTime(0, startT);
            osc.detune.linearRampToValueAtTime(jumpSemis * 100, tJump + slide);
          }
        }
        osc.connect(gain); osc.start(startT); osc.stop(startT + localDur + release + 0.02);
      }
      applyEnvelopeCustom(gain, ctx, startT, localDur);
    };

    if(repeatSpeed > 0){
      const interval = 0.03 + (0.3 - 0.03) * (1 - Math.min(1, repeatSpeed));
      const total = duration + release;
      for(let t=0; t< total; t+= interval){
        const rem = total - t;
        const ld = Math.max(0.06, Math.min(duration, rem));
        scheduleOne(now + t, ld);
      }
    } else {
      scheduleOne(now, duration);
    }
  try { if(!safeMode) setTimeout(()=> award('play', 2, 6000),0); } catch(e){ console.warn('XP add failed', e); }
  console.log('[SG] playTone scheduled');
  }
  return (
    <div className="flex flex-col gap-4 hud-panel p-4" onMouseDown={()=>{ diagRef.current++; if(diagRef.current<40) console.log('[SG] root mousedown', diagRef.current); }}>
      <div className="flex items-center justify-between">
        <h1 className="font-pixel text-retro-accent text-sm flex items-center gap-2">8-Bit Sound Generator
          <Button size="xs" variant="primary" aria-label={debugVisible? 'Hide debug panel':'Show debug panel'} onClick={()=> setDebugVisible(v=> !v)}>⚙︎</Button>
        </h1>
      </div>
      {debugVisible && (
        <Panel className="p-2">
          <div className="flex flex-wrap items-center gap-3 text-[9px] opacity-70">
            <Toggle checked={safeMode} onChange={v=> setSafeMode(v)} label={<span>Safe Mode</span>} />
            <span>Storage {mounted ? (function(){ try{ localStorage.setItem('__t','1'); localStorage.removeItem('__t'); return 'OK'; } catch { return 'BLOCKED'; } })() : ''}</span>
            <Toggle checked={disableAudio} onChange={v=> setDisableAudio(v)} label={<span>Disable Audio</span>} />
            {mounted && isSafari && <span className="text-orange-300">Safari detected</span>}
            <span>Action: {lastAction}</span>
            <Button size="xs" variant="primary" onClick={()=> { setLastAction('test'); console.log('[SG] test button clicked'); }}>Test Button</Button>
            <span className="text-[8px] opacity-50">Shortcut: Ctrl/Cmd+Alt+D</span>
          </div>
        </Panel>
      )}
  {(() => {
        // Compute envelope preview points
        const sustainHold = Math.max(duration - (attack + decay), 0);
        const total = attack + decay + sustainHold + release || 1;
        const width = 240;
        const height = 80;
        const peakA = 1; // normalized peak amplitude
        const sustainAmp = sustain * peakA;
        const pts: Array<[number, number]> = [];
        // Start
        pts.push([0, height]);
        // Attack end
        const atkX = (attack / total) * width;
        pts.push([atkX, (1 - peakA) * height]);
        // Decay end
        const decX = ((attack + decay) / total) * width;
        pts.push([decX, (1 - sustainAmp) * height]);
        // Sustain end
        const susX = ((attack + decay + sustainHold) / total) * width;
        pts.push([susX, (1 - sustainAmp) * height]);
        // Release end
        const relX = width; // end of full timeline
        pts.push([relX, height]);
        const pointString = pts.map(p=> p[0].toFixed(2)+","+p[1].toFixed(2)).join(" ");
    const canReroll = !!(currentPreset && !currentPreset.endsWith(' (custom)') && typeof presets[currentPreset] === 'function');
    return (
          <div className="flex flex-col sm:flex-row gap-8 items-start">
      <div className="flex flex-col gap-3 text-[10px] font-pixel w-full sm:w-72 sm:flex-shrink-0">
              <label className="flex flex-col gap-1 w-full">
                <span className="uppercase tracking-wide">Frequency ({freq} Hz)</span>
                <input aria-label="Frequency" type="range" min="110" max="1760" step="10" value={freq} onChange={(e)=> setFreq(parseInt(e.target.value)||440)} className="w-full accent-retro-accent" />
              </label>
              <label className="flex flex-col gap-1 w-full">
                <span className="uppercase tracking-wide">Pitch Sweep ({sweepSemitones} st)</span>
                <input aria-label="Pitch Sweep" type="range" min="-24" max="24" step="1" value={sweepSemitones} onChange={(e)=> setSweepSemitones(parseInt(e.target.value)||0)} className="w-full accent-retro-accent" />
                <select aria-label="Pitch Sweep Curve" value={sweepCurve} onChange={(e)=> setSweepCurve(e.target.value as any)} className="bg-retro-panel border border-gray-700 px-2 py-1 text-[9px] mt-1">
                  <option value="linear">Linear</option>
                  <option value="exp">Exponential</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 w-full">
                <span className="uppercase tracking-wide">Duration ({duration.toFixed(2)}s)</span>
                <input aria-label="Duration" type="range" min="0.1" max="1.5" step="0.05" value={duration} onChange={(e)=> setDuration(parseFloat(e.target.value)||0.4)} className="w-full accent-retro-accent" />
              </label>
              <label className="flex flex-col gap-1 w-full">
                <span className="uppercase tracking-wide">Waveform</span>
                <select aria-label="Waveform" value={wave} onChange={(e)=> setWave(e.target.value as any)} className="bg-retro-panel border border-gray-700 px-2 py-1">
                  <option value="square">Square</option>
                  <option value="triangle">Triangle</option>
                  <option value="sawtooth">Sawtooth</option>
                  <option value="sine">Sine</option>
                  <option value="noise">Noise</option>
                </select>
              </label>
              {wave==='square' && (
                <>
                  <label className="flex flex-col gap-1 w-full">
                    <span className="uppercase tracking-wide">Pulse Width ({(pwmDuty*100).toFixed(0)}%)</span>
                    <input aria-label="Pulse Width" type="range" min="0.05" max="0.95" step="0.01" value={pwmDuty} onChange={(e)=> setPwmDuty(parseFloat(e.target.value)||0.5)} className="w-full accent-retro-accent" />
                  </label>
                  <label className="flex flex-col gap-1 w-full">
                    <span className="uppercase tracking-wide">PW Sweep ({pwmSweep.toFixed(2)})</span>
                    <input aria-label="Pulse Width Sweep" type="range" min="-0.5" max="0.5" step="0.01" value={pwmSweep} onChange={(e)=> setPwmSweep(parseFloat(e.target.value)||0)} className="w-full accent-retro-accent" />
                  </label>
                </>
              )}
              <label className="flex flex-col gap-1 w-full">
                <span className="uppercase tracking-wide">Repeat Speed ({repeatSpeed.toFixed(2)})</span>
                <input aria-label="Repeat Speed" type="range" min="0" max="1" step="0.01" value={repeatSpeed} onChange={(e)=> setRepeatSpeed(parseFloat(e.target.value)||0)} className="w-full accent-retro-accent" />
              </label>
              <div className="flex items-center justify-between">
                <span className="uppercase tracking-wide">Flanger</span>
                <Toggle checked={fxFlangerEnabled} onChange={setFxFlangerEnabled} label={<span className="text-[9px]">Enabled</span>} />
              </div>
              {fxFlangerEnabled && (
                <div className="flex flex-col gap-2">
                  <label className="flex flex-col gap-1 w-full">
                    <span className="uppercase tracking-wide">Rate ({fxFlangerRateHz.toFixed(2)} Hz)</span>
                    <input aria-label="Flanger Rate" type="range" min="0.05" max="5" step="0.05" value={fxFlangerRateHz} onChange={(e)=> setFxFlangerRateHz(parseFloat(e.target.value)||0.25)} className="w-full accent-retro-accent" />
                  </label>
                  <label className="flex flex-col gap-1 w-full">
                    <span className="uppercase tracking-wide">Depth ({fxFlangerDepthMs.toFixed(1)} ms)</span>
                    <input aria-label="Flanger Depth" type="range" min="0" max="8" step="0.1" value={fxFlangerDepthMs} onChange={(e)=> setFxFlangerDepthMs(parseFloat(e.target.value)||2)} className="w-full accent-retro-accent" />
                  </label>
                  <label className="flex flex-col gap-1 w-full">
                    <span className="uppercase tracking-wide">Feedback ({fxFlangerFeedback.toFixed(2)})</span>
                    <input aria-label="Flanger Feedback" type="range" min="0" max="0.9" step="0.01" value={fxFlangerFeedback} onChange={(e)=> setFxFlangerFeedback(parseFloat(e.target.value)||0)} className="w-full accent-retro-accent" />
                  </label>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="uppercase tracking-wide">Phaser</span>
                <Toggle checked={fxPhaserEnabled} onChange={setFxPhaserEnabled} label={<span className="text-[9px]">Enabled</span>} />
              </div>
              {fxPhaserEnabled && (
                <div className="flex flex-col gap-2">
                  <label className="flex flex-col gap-1 w-full">
                    <span className="uppercase tracking-wide">Rate ({fxPhaserRateHz.toFixed(2)} Hz)</span>
                    <input aria-label="Phaser Rate" type="range" min="0.05" max="5" step="0.05" value={fxPhaserRateHz} onChange={(e)=> setFxPhaserRateHz(parseFloat(e.target.value)||0.3)} className="w-full accent-retro-accent" />
                  </label>
                  <label className="flex flex-col gap-1 w-full">
                    <span className="uppercase tracking-wide">Depth ({Math.round(fxPhaserDepthHz)} Hz)</span>
                    <input aria-label="Phaser Depth" type="range" min="50" max="2000" step="10" value={fxPhaserDepthHz} onChange={(e)=> setFxPhaserDepthHz(parseFloat(e.target.value)||500)} className="w-full accent-retro-accent" />
                  </label>
                  <label className="flex flex-col gap-1 w-full">
                    <span className="uppercase tracking-wide">Stages ({fxPhaserStages})</span>
                    <input aria-label="Phaser Stages" type="range" min="2" max="12" step="1" value={fxPhaserStages} onChange={(e)=> setFxPhaserStages(parseInt(e.target.value)||4)} className="w-full accent-retro-accent" />
                  </label>
                  <label className="flex flex-col gap-1 w-full">
                    <span className="uppercase tracking-wide">Feedback ({fxPhaserFeedback.toFixed(2)})</span>
                    <input aria-label="Phaser Feedback" type="range" min="0" max="0.9" step="0.01" value={fxPhaserFeedback} onChange={(e)=> setFxPhaserFeedback(parseFloat(e.target.value)||0.2)} className="w-full accent-retro-accent" />
                  </label>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="uppercase tracking-wide">Bitcrush</span>
                <Toggle checked={bitcrushEnabled} onChange={setBitcrushEnabled} label={<span className="text-[9px]">Enabled</span>} />
              </div>
              {bitcrushEnabled && (
                <div className="flex flex-col gap-2">
                  <label className="flex flex-col gap-1 w-full">
                    <span className="uppercase tracking-wide">Bits ({crushBits})</span>
                    <input aria-label="Crush Bits" type="range" min="4" max="16" step="1" value={crushBits} onChange={(e)=> setCrushBits(parseInt(e.target.value)||8)} className="w-full accent-retro-accent" />
                  </label>
                  <label className="flex flex-col gap-1 w-full">
                    <span className="uppercase tracking-wide">Downsample (x{downsampleFactor})</span>
                    <input aria-label="Downsample Factor" type="range" min="1" max="16" step="1" value={downsampleFactor} onChange={(e)=> setDownsampleFactor(parseInt(e.target.value)||1)} className="w-full accent-retro-accent" />
                  </label>
                </div>
              )}
              <label className="flex flex-col gap-1 w-full">
                <span className="uppercase tracking-wide">Min Freq Clamp ({(minFreqRel*100).toFixed(0)}%)</span>
                <input aria-label="Min Frequency Clamp" type="range" min="0" max="1" step="0.01" value={minFreqRel} onChange={(e)=> setMinFreqRel(parseFloat(e.target.value)||0)} className="w-full accent-retro-accent" />
              </label>
              <label className="flex flex-col gap-1 w-full">
                <span className="uppercase tracking-wide">Vibrato Depth ({vibratoDepthSt.toFixed(2)} st)</span>
                <input aria-label="Vibrato Depth" type="range" min="0" max="12" step="0.05" value={vibratoDepthSt} onChange={(e)=> setVibratoDepthSt(parseFloat(e.target.value)||0)} className="w-full accent-retro-accent" />
              </label>
              <label className="flex flex-col gap-1 w-full">
                <span className="uppercase tracking-wide">Vibrato Rate ({vibratoRateHz.toFixed(2)} Hz)</span>
                <input aria-label="Vibrato Rate" type="range" min="0" max="20" step="0.1" value={vibratoRateHz} onChange={(e)=> setVibratoRateHz(parseFloat(e.target.value)||0)} className="w-full accent-retro-accent" />
              </label>
              <div className="flex items-center justify-between">
                <span className="uppercase tracking-wide">Filter</span>
                <Toggle checked={filterEnabled} onChange={setFilterEnabled} label={<span className="text-[9px]">Enabled</span>} />
              </div>
              {filterEnabled && (
                <div className="flex flex-col gap-2">
                  <label className="flex flex-col gap-1 w-full">
                    <span className="uppercase tracking-wide">Type</span>
                    <select aria-label="Filter Type" value={filterType} onChange={(e)=> setFilterType(e.target.value as any)} className="bg-retro-panel border border-gray-700 px-2 py-1">
                      <option value="lowpass">Lowpass</option>
                      <option value="highpass">Highpass</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 w-full">
                    <span className="uppercase tracking-wide">Cutoff Start ({Math.round(filterStartHz)} Hz)</span>
                    <input aria-label="Filter Cutoff Start" type="range" min="200" max="14000" step="50" value={filterStartHz} onChange={(e)=> setFilterStartHz(parseFloat(e.target.value)||200)} className="w-full accent-retro-accent" />
                  </label>
                  <label className="flex flex-col gap-1 w-full">
                    <span className="uppercase tracking-wide">Cutoff End ({Math.round(filterEndHz)} Hz)</span>
                    <input aria-label="Filter Cutoff End" type="range" min="50" max="14000" step="50" value={filterEndHz} onChange={(e)=> setFilterEndHz(parseFloat(e.target.value)||200)} className="w-full accent-retro-accent" />
                  </label>
                  <label className="flex flex-col gap-1 w-full">
                    <span className="uppercase tracking-wide">Resonance Q ({filterQ.toFixed(2)})</span>
                    <input aria-label="Filter Resonance" type="range" min="0.1" max="20" step="0.1" value={filterQ} onChange={(e)=> setFilterQ(parseFloat(e.target.value)||0.1)} className="w-full accent-retro-accent" />
                  </label>
                </div>
              )}
              <label className="flex flex-col gap-1 w-full">
                <span className="uppercase tracking-wide">Attack ({attack.toFixed(2)}s)</span>
                <input aria-label="Attack" type="range" min="0" max="0.2" step="0.005" value={attack} onChange={(e)=> setAttack(parseFloat(e.target.value)||0)} className="w-full accent-retro-accent" />
              </label>
              <label className="flex flex-col gap-1 w-full">
                <span className="uppercase tracking-wide">Decay ({decay.toFixed(2)}s)</span>
                <input aria-label="Decay" type="range" min="0.01" max="0.5" step="0.005" value={decay} onChange={(e)=> setDecay(parseFloat(e.target.value)||0)} className="w-full accent-retro-accent" />
              </label>
              <label className="flex flex-col gap-1 w-full">
                <span className="uppercase tracking-wide">Sustain ({(sustain*100).toFixed(0)}%)</span>
                <input aria-label="Sustain" type="range" min="0" max="1" step="0.01" value={sustain} onChange={(e)=> setSustain(parseFloat(e.target.value)||0)} className="w-full accent-retro-accent" />
              </label>
              <label className="flex flex-col gap-1 w-full">
                <span className="uppercase tracking-wide">Release ({release.toFixed(2)}s)</span>
                <input aria-label="Release" type="range" min="0.01" max="0.6" step="0.005" value={release} onChange={(e)=> setRelease(parseFloat(e.target.value)||0)} className="w-full accent-retro-accent" />
              </label>
            </div>
            <div className="flex flex-col gap-4 w-full sm:flex-1">
              <div className="bg-retro-panel border border-gray-700 p-3 flex flex-col gap-2">
                <span className="uppercase text-[10px] tracking-wide">Envelope Preview</span>
                <svg width={width} height={height} role="img" aria-label="Envelope preview" className="bg-black/30">
                  <polyline points={pointString} fill="none" stroke="var(--retro-accent, #f5d742)" strokeWidth="2" />
                </svg>
                <div className="flex flex-wrap gap-2 text-[9px] opacity-70">
                  <span>A:{attack.toFixed(2)}</span>
                  <span>D:{decay.toFixed(2)}</span>
                  <span>S:{(sustain*100).toFixed(0)}%</span>
                  <span>R:{release.toFixed(2)}</span>
                </div>
              </div>
        <Panel className="p-2 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="uppercase text-[10px] tracking-wide">Presets</span>
          <div className="flex items-center gap-2">
            <Button size="xs" variant="accent2" onClick={randomizeInCategory} disabled={!canReroll} aria-disabled={!canReroll}>Re-roll</Button>
            <Toggle checked={autoPlay} onChange={setAutoPlay} label={<span className="text-[9px]">Auto-Play</span>} />
          </div>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[10px] font-pixel">
                  {Object.keys(presets).map(k => {
                    const active = currentPreset === k;
                    return (
            <Button size="xs" variant="primary" aria-pressed={active} key={k} onClick={()=> applyPreset(k)} className={`${active ? 'outline outline-2 outline-retro-accent2' : ''}`}>{k}</Button>
                    );
                  })}
                </div>
                {Object.keys(customPresets).length > 0 && (
                  <div className="mt-2 flex flex-col gap-2">
                    <span className="uppercase text-[9px] opacity-70">Custom</span>
                    <div className="grid grid-cols-3 gap-2 text-[10px] font-pixel">
                      {Object.keys(customPresets).map(k => {
                        const active = currentPreset === k + ' (custom)';
                        return (
                          <div key={k} className="flex flex-col gap-1">
              <Button size="xs" variant="accent2" aria-pressed={active} onClick={()=> applyPreset(k, true)} className={`${active ? 'outline outline-2 outline-retro-accent' : ''}`}>{k}</Button>
              <Button size="xs" variant="danger" onClick={()=> deleteCustom(k)} className="text-[8px]">del</Button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                <div className="mt-2 flex flex-col gap-1">
                  <input placeholder="Preset name" value={customName} onChange={(e)=> setCustomName(e.target.value)} className="bg-retro-panel border border-gray-700 px-2 py-1 text-[10px]" />
          <Button size="xs" variant="primary" onClick={saveCurrentAsPreset} disabled={!customName.trim()}>Save Preset</Button>
                  {currentPreset && <span className="text-[9px] opacity-60">Active: {currentPreset}</span>}
                </div>
        </Panel>
              <div className="flex flex-col gap-2 min-w-[160px]">
        <Button variant="primary" onClick={playTone}>Play</Button>
        <Button variant="accent2" onClick={randomize}>Random</Button>
        <Button variant="primary" onClick={exportWav}>Export WAV</Button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
