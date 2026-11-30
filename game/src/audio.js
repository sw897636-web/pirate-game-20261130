// Sound, synthesized at run time with WebAudio: no audio files ship with
// the game. A cannon boom, a splash, a coin chime and a low creak of the
// rigging. Everything is guarded: no AudioContext exists until the player
// first presses a key or clicks, and M mutes it all.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let creakTimer = 0;

  function ensure() {
    if (ctx === null) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx !== null && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function noiseBurst(duration, filterFreq, gain) {
    const ac = ensure();
    if (ac === null || muted) return;
    const len = Math.floor(ac.sampleRate * duration);
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const source = ac.createBufferSource();
    source.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const amp = ac.createGain();
    amp.gain.value = gain;
    source.connect(filter);
    filter.connect(amp);
    amp.connect(ac.destination);
    source.start();
  }

  function tone(freq, duration, type, gain, slideTo) {
    const ac = ensure();
    if (ac === null || muted) return;
    const osc = ac.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + duration);
    const amp = ac.createGain();
    amp.gain.setValueAtTime(gain, ac.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
    osc.connect(amp);
    amp.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + duration);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    boom() {
      noiseBurst(0.5, 320, 0.5);
      tone(70, 0.4, 'sine', 0.5, 38);
    },
    splash() {
      noiseBurst(0.25, 900, 0.18);
    },
    coin() {
      tone(880, 0.12, 'triangle', 0.16);
      tone(1318, 0.18, 'triangle', 0.14);
    },
    thud() {
      tone(120, 0.15, 'sine', 0.3, 60);
    },
    // A soft creak now and then while sailing, so the sea never goes silent.
    ambience(dt, speed) {
      if (muted || speed < 30) return;
      creakTimer -= dt;
      if (creakTimer <= 0) {
        creakTimer = 5 + Math.random() * 6;
        tone(90 + Math.random() * 60, 0.7, 'sawtooth', 0.02, 60);
      }
    },
  };
}
