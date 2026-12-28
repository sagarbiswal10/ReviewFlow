export function soundtrack(onBlocked: () => void) {
  const tracks = ['rain', 'room', 'greeting', 'sure'].map(
    (name) => new Audio('/cafe/' + name + '.mp3'),
  );
  const [rain, room, barista, customer] = tracks;
  rain.loop = room.loop = true;
  let muted = false,
    active = false,
    voice: HTMLAudioElement | undefined;
  function pause() {
    tracks.forEach((a) => a.pause());
    active = false;
    voice = undefined;
  }
  function play(a: HTMLAudioElement) {
    a.play().catch((e) => {
      if (e.name === 'NotAllowedError') {
        mute(true);
        onBlocked();
      }
    });
  }
  function mute(value: boolean) {
    muted = value;
    if (value) pause();
    else {
      play(rain);
      play(room);
      active = true;
    }
  }
  function update(position: number, speech: number) {
    if (muted) return;
    const inside = Math.min(1, Math.max(0, (position - 2.2) / 1.6));
    rain.volume = 0.53 - 0.45 * inside;
    room.volume = 0.07 + 0.29 * inside;
    if (!active) mute(false);
    const next = speech < 3.78 ? barista : speech < 5.2 ? customer : undefined;
    if (next !== voice) {
      voice?.pause();
      voice = next;
      if (next) {
        next.currentTime = Math.max(0, speech - (next === customer ? 3.78 : 0));
        play(next);
      }
    }
  }
  return { update, pause, mute };
}
