import { describe, expect, it, vi } from "vitest";
import { filmMix, gainFloor, watchFilm, type Film, type FilmMode } from "./film-playback";

function player(mode: FilmMode = "scored") {
  const video = Object.assign(new EventTarget(), {
    currentTime: 0, playbackRate: 1, paused: true, ended: false, seeking: false, readyState: 4,
  });
  const cue = vi.fn<(film: Film | null) => void>();
  const close = watchFilm(video, mode, cue);
  function emit(event: string, properties = {}) {
    Object.assign(video, properties);
    video.dispatchEvent(new Event(event));
  }
  function play() { emit("playing", { paused: false, ended: false }); }
  function mix() { return filmMix(cue.mock.lastCall?.[0] ?? null); }
  return { video, cue, close, emit, play, mix };
}

describe("entrance film playback", () => {
  it("keeps film-only playback silent until it ends or closes, including on replay", () => {
    const { mix, play, emit, close } = player("silent");
    const quiet = { silent: true, notes: [] };
    expect(mix()).toEqual(quiet);
    play();
    expect(mix()).toEqual(quiet);
    emit("pause", { paused: true });
    expect(mix()).toEqual(quiet);
    play();
    emit("ended", { ended: true, paused: true });
    expect(mix()).toEqual({ silent: false, notes: [] });
    play();
    expect(mix()).toEqual(quiet);
    close();
    expect(mix()).toEqual({ silent: false, notes: [] });
  });

  it("waits for playback and handles buffering without layering duplicate cues", () => {
    const { mix, play, cue, emit } = player();
    expect(mix().notes).toHaveLength(0);
    play();
    expect(mix().notes).toHaveLength(7);
    emit("waiting");
    expect(mix().notes).toHaveLength(0);
    emit("ratechange", { playbackRate: 2 });
    expect(mix().notes).toHaveLength(0);
    play();
    expect(mix().notes).toHaveLength(7);
    cue.mockClear();
    play();
    expect(cue).not.toHaveBeenCalled();
  });

  it("resumes partway through the attack or decay, dropping notes that already ended", () => {
    const { mix, play, emit, video } = player();
    play();
    const first = mix().notes[0]!;
    expect(first.initial).toBeCloseTo(gainFloor, 8);
    emit("pause", { paused: true });
    expect(mix().notes).toHaveLength(0);
    video.currentTime = first.attack / 2;
    play();
    expect(mix().notes[0]!.initial).toBeCloseTo(Math.sqrt(gainFloor * first.peak), 8);
    expect(mix().notes[0]!.attack).toBeCloseTo(first.attack / 2);
    // The sound context may resume later than the media element.
    video.currentTime = 5.7;
    expect(mix().notes.map(note => note.frequency)).toEqual([110, 220, 329.63]);
    expect(mix().notes[0]!.attack).toBe(0);
    expect(mix().notes[0]!.duration).toBeCloseTo(.1);
    video.currentTime = 6;
    expect(mix().notes).toHaveLength(0);
  });

  it("does not start notes on a paused seek or before enough media has buffered", () => {
    const { mix, play, emit } = player();
    emit("seeked", { currentTime: 1 });
    expect(mix().notes).toHaveLength(0);
    play();
    emit("seeking", { seeking: true });
    expect(mix().notes).toHaveLength(0);
    emit("seeked", { seeking: false, currentTime: 3, readyState: 2 });
    expect(mix().notes).toHaveLength(0);
    emit("playing", { readyState: 4 });
    expect(mix().notes).toHaveLength(7);
    expect(mix().notes.every(note => note.delay === 0)).toBe(true);
  });

  it("rescales remaining note timings without transposing the music", () => {
    const { mix, play, emit, cue } = player();
    play();
    const normal = mix().notes;
    cue.mockClear();
    emit("ratechange", { playbackRate: 2 });
    expect(cue).toHaveBeenCalledOnce();
    expect(mix().notes).toEqual(normal.map(note => ({
      ...note, delay: note.delay / 2, duration: note.duration / 2, attack: note.attack / 2,
    })));
    emit("ratechange", { playbackRate: 0 });
    expect(mix().notes).toHaveLength(0);
  });

  it("releases the film on error and ignores events from a detached player", () => {
    const { mix, play, emit, close, cue } = player("silent");
    play();
    emit("error");
    expect(mix()).toEqual({ silent: false, notes: [] });
    close();
    cue.mockClear();
    play();
    emit("ratechange");
    expect(cue).not.toHaveBeenCalled();
  });
});
