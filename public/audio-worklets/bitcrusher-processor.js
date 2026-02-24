class BitcrusherProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'bits', defaultValue: 8, minValue: 1, maxValue: 16, automationRate: 'k-rate' },
      { name: 'downsample', defaultValue: 1, minValue: 1, maxValue: 32, automationRate: 'k-rate' },
    ];
  }
  constructor(){
    super();
    this._phaser = 0;
    this._last = 0;
    this._count = 0;
  }
  process(inputs, outputs, parameters) {
    const input = inputs[0];
    const output = outputs[0];
    if (!input || input.length === 0) return true;
    const channelCount = Math.min(input.length, output.length);
    const bits = parameters.bits[0] | 0;
    const steps = Math.max(1, (1 << Math.max(1, Math.min(16, bits))) );
    const ds = Math.max(1, Math.floor(parameters.downsample[0] | 0));
    for (let ch = 0; ch < channelCount; ch++){
      const inCh = input[ch];
      const outCh = output[ch];
      for (let i = 0; i < inCh.length; i++){
        if ((this._count++ % ds) === 0){
          const s = Math.max(-1, Math.min(1, inCh[i]));
          this._last = Math.round(s * (steps/2 - 1)) / (steps/2 - 1);
        }
        outCh[i] = this._last;
      }
    }
    return true;
  }
}

registerProcessor('bitcrusher-processor', BitcrusherProcessor);
