import { filmMix, gainFloor, type Film } from "./film-playback";

type Note = {
  frequency: number;
  delay: number;
  duration: number;
  peak: number;
  initial?: number;
  attack?: number;
};

const entrance = [110, 164.81, 220, 277.18, 329.63, 440];
const reading = [110, 164.81, 220, 261.63, 329.63, 440];
const atlas = [130.81, 196, 261.63, 329.63, 392, 523.25];
const heritage = [98, 146.83, 196, 246.94, 293.66, 392];

export function createSound() {
  const context = new AudioContext();
  const master = context.createGain();
  const mix = context.createGain();
  const pad = context.createGain();
  const room = context.createGain();
  const wet = context.createGain();
  const filmGain = context.createGain();
  master.gain.value = 0;
  pad.gain.value = .48;
  wet.gain.value = .16;
  filmGain.gain.value = 0;

  // Ambient voices and their stereo echoes share the silent film switch.
  // An explicit sound test still goes through the listener's master volume.
  mix.connect(master);
  room.connect(wet);
  wet.connect(mix);
  for (const [time, position] of [[.17, -.65], [.29, .65]] as const) {
    const delay = context.createDelay(1);
    const feedback = context.createGain();
    const filter = context.createBiquadFilter();
    const pan = context.createStereoPanner();
    delay.delayTime.value = time;
    feedback.gain.value = .22;
    filter.type = "lowpass";
    filter.frequency.value = 1800;
    pan.pan.value = position;
    room.connect(delay).connect(filter);
    filter.connect(feedback).connect(delay);
    filter.connect(pan).connect(wet);
  }
  pad.connect(mix);
  pad.connect(room);
  filmGain.connect(mix);
  filmGain.connect(room);
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -12;
  limiter.knee.value = 6;
  limiter.ratio.value = 8;
  limiter.attack.value = .005;
  limiter.release.value = .18;
  master.connect(limiter).connect(context.destination);

  const voices = reading.map((frequency, i) => {
    const osc = context.createOscillator();
    const voice = context.createGain();
    const pan = context.createStereoPanner();
    osc.type = "sine";
    osc.frequency.value = frequency;
    osc.detune.value = [-3, 2, 4, -4, 1, -2][i] ?? 0;
    voice.gain.value = [.17, .09, .10, .08, .035, .018][i] ?? .02;
    pan.pan.value = [0, -.45, .45, -.3, .3, 0][i] ?? 0;
    osc.connect(voice).connect(pan).connect(pad);
    osc.start();
    return osc;
  });
  const lfo = context.createOscillator();
  const depth = context.createGain();
  lfo.frequency.value = .075;
  depth.gain.value = .035;
  lfo.connect(depth).connect(pad.gain);
  lfo.start();

  function scene(path: string) {
    const now = context.currentTime;
    const notes = path.includes("/volume") ? reading : path.includes("/atlas") ? atlas
      : path.includes("/heritage") ? heritage : entrance;
    voices.forEach((voice, i) => voice.frequency.setTargetAtTime(notes[i] ?? 220, now, 1.4));
    pad.gain.setTargetAtTime(notes === reading ? .32 : .48, now, 1.2);
  }

  const chimes = new Set<OscillatorNode>();
  const score = new Set<OscillatorNode>();
  function stop(notes: Set<OscillatorNode>) {
    for (const note of notes) note.stop();
    notes.clear();
  }

  function tone(notes: Set<OscillatorNode>, destination: AudioNode, now: number, note: Note) {
    const { frequency, delay, duration, peak, initial = gainFloor, attack = duration * .19 } = note;
    const start = now + delay;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = "sine";
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(initial, start);
    if (attack > 0) gain.gain.exponentialRampToValueAtTime(peak, start + attack);
    gain.gain.exponentialRampToValueAtTime(gainFloor, start + duration);
    osc.connect(gain).connect(destination);
    osc.onended = () => {
      notes.delete(osc);
      osc.disconnect();
      gain.disconnect();
    };
    notes.add(osc);
    osc.start(start);
    osc.stop(start + duration + .02);
  }

  function chime(test = false) {
    if (context.state !== "running") return;
    const now = context.currentTime;
    stop(chimes);
    if (test) {
      [440, 660, 880].forEach((frequency, i) => tone(chimes, master, now, {
        frequency, delay: .16 + i * .24, duration: .75, peak: .12 / (1 + i * .3),
      }));
    } else {
      [329.63, 493.88, 659.25].forEach((frequency, i) => tone(chimes, mix, now, {
        frequency, delay: i * .13, duration: 1.8, peak: .085 / (i + 1),
      }));
    }
  }

  function syncFilm(film: Film | null) {
    const now = context.currentTime;
    const { silent, notes } = filmMix(film);
    stop(score);
    if (silent) stop(chimes);
    mix.gain.setTargetAtTime(silent ? 0 : 1, now, .01);
    filmGain.gain.setTargetAtTime(notes.length ? .85 : 0, now, .15);
    if (context.state !== "running") return;
    for (const note of notes) tone(score, filmGain, now, note);
  }

  function volume(level: number) {
    master.gain.setTargetAtTime(level / 100 * .85, context.currentTime, .08);
  }
  function suspend() {
    stop(chimes);
    stop(score);
    master.gain.setValueAtTime(0, context.currentTime);
    return context.suspend();
  }

  return { context, scene, volume, syncFilm, chime, suspend };
}
