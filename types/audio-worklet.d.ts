interface AudioWorklet {
  addModule(moduleURL: string): Promise<void>;
}
interface BaseAudioContext {
  audioWorklet: AudioWorklet;
}