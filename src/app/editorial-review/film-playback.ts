export type FilmMode = "silent" | "scored";
type Player = Pick<HTMLMediaElement,
  "currentTime" | "playbackRate" | "paused" | "ended" | "seeking" | "readyState" |
  "addEventListener" | "removeEventListener"
>;
export type Film = { mode: FilmMode; video: Player; playing: boolean };

function canPlay(video: Player) {
  return !video.paused && !video.ended && !video.seeking && video.readyState >= 3; // HAVE_FUTURE_DATA
}

// Keep a live media clock so an asynchronous AudioContext.resume() can join
// at the current frame, even if the video has advanced since the last event.
export function watchFilm(video: Player, mode: FilmMode, cue: (film: Film | null) => void) {
  let playing = false;
  function update(active: boolean) {
    playing = active;
    cue(video.ended ? null : { mode, video, playing });
  }
  function play() {
    if (!playing && canPlay(video)) update(true);
  }
  function stop() { update(false); }
  function clear() { playing = false; cue(null); }
  function changeRate() { if (playing) update(true); }

  const events = {
    playing: play, seeked: play, ratechange: changeRate,
    waiting: stop, seeking: stop, pause: stop, ended: clear, error: clear,
  };
  for (const [event, handler] of Object.entries(events)) video.addEventListener(event, handler);
  update(canPlay(video));
  return () => {
    for (const [event, handler] of Object.entries(events)) video.removeEventListener(event, handler);
    clear();
  };
}

const score = [
  ...[110, 220, 329.63].map((frequency, i) => ({
    frequency, start: i * .18, length: 5.8 - i * .22, peak: .14 / (i + 1),
  })),
  ...[440, 659.25, 880, 987.77].map((frequency, i) => ({
    frequency, start: 1.5 + i * .44, length: 2.6, peak: .08 / (i + 1),
  })),
];
export const gainFloor = .0001;

export function filmMix(film: Film | null) {
  const silent = film?.mode === "silent";
  const notes = film?.mode === "scored" && film.playing && canPlay(film.video)
    ? overtureAt(film.video.currentTime, film.video.playbackRate)
    : [];
  return { silent, notes };
}

// Resume the original exponential envelope partway through each note.
// Scale times alone so the pitch stays the same at other playback rates.
function overtureAt(position: number, rate: number) {
  if (!Number.isFinite(position) || position < 0 || !Number.isFinite(rate) || rate <= 0) return [];
  return score.flatMap(({ frequency, start, length, peak }) => {
    const elapsed = Math.max(0, position - start);
    if (elapsed >= length) return [];
    const attack = length * .19;
    const progress = elapsed < attack ? elapsed / attack : (length - elapsed) / (length - attack);
    return [{
      frequency, peak,
      delay: Math.max(0, start - position) / rate,
      initial: gainFloor * (peak / gainFloor) ** progress,
      attack: Math.max(0, attack - elapsed) / rate,
      duration: (length - elapsed) / rate,
    }];
  });
}
