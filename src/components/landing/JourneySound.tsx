// Schedule dialogue independently of GPU frame delivery. Only explicit seeks
// or playback changes should reposition a voice that is already playing.
export function soundtrack() {
  const tracks = ['rain', 'room', 'greeting', 'sure'].map(
    (name) => new Audio('/cafe/' + name + '.mp3'),
  );
  const starts = [0, 0, 8, 11.79];
  const timers: number[] = [];
  tracks[0].loop = tracks[1].loop = true;
  function pause() {
    timers.splice(0).forEach(clearTimeout);
    tracks.forEach((a) => a.pause());
  }
  function mix(t: number) {
    const inside = Math.min(1, Math.max(0, (t - 2.2) / 1.6));
    tracks[0].volume = 0.53 - 0.45 * inside;
    tracks[1].volume = 0.07 + 0.29 * inside;
  }
  function play(t: number, onBlocked: () => void) {
    pause();
    mix(t);
    tracks.forEach((a, i) => {
      const offset = t - starts[i];
      if (!a.loop && offset >= (a.duration || 4)) return;
      a.currentTime = Math.max(0, offset) % (a.duration || 100);
      function start() {
        a.play().catch((e) => {
          if (e.name === 'NotAllowedError') onBlocked();
        });
      }
      if (offset < 0) timers.push(window.setTimeout(start, -offset * 1000));
      else start();
    });
  }
  return { play, mix, pause };
}
