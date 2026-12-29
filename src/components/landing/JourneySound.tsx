export function soundtrack(onBlocked: () => void) {
  const rain = new Audio('/cafe/rain.mp3'),
    room = new Audio('/cafe/room.mp3');
  const tracks = [rain, room];
  rain.loop = room.loop = true;
  let muted = false,
    active = false;
  function pause() {
    tracks.forEach((a) => a.pause());
    active = false;
  }
  function mute(value: boolean) {
    muted = value;
    if (value) pause();
    else {
      active = true;
      tracks.forEach((a) =>
        a.play().catch((e) => {
          if (e.name === 'NotAllowedError' && !muted) {
            mute(true);
            onBlocked();
          }
        }),
      );
    }
  }
  function update(position: number) {
    if (muted) return;
    const inside = Math.min(1, Math.max(0, (position - 1.6) / 1.65));
    rain.volume = 0.46 - 0.43 * inside;
    room.volume = 0.06 + 0.23 * inside;
    if (!active) mute(false);
  }
  return { pause, mute, update };
}
