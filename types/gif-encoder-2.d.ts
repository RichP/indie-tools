declare module 'gif-encoder-2' {
  export default class GIFEncoder {
    constructor(width:number, height:number);
    setDelay(ms:number): void;
    setRepeat(rep:number): void;
    start(): void;
    addFrame(data:Uint8ClampedArray|Uint8Array): void;
    finish(): void;
    on(ev:'data', cb:(chunk:Uint8Array)=>void): void;
  }
}
