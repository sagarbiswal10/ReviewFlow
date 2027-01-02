export function soundtrack(onBlocked: () => void) {
  const rain = new Audio('/cafe/rain.mp3'),
    room = new Audio('/cafe/room.mp3');
  const phrases=[new Audio('/cafe/greeting.mp3'),new Audio('/cafe/sure.mp3')];
  // Dialogue envelope for renderers with facial controls.
  const levels=[[0, 0, 0, 0, 0, 0, 1, 96, 100, 84, 26, 5, 8, 53, 89, 23, 100, 49, 30, 60, 8, 37, 27, 17, 21, 10, 0, 0, 0, 0, 0, 0, 46, 100, 14, 72, 100, 100, 100, 98, 82, 89, 95, 66, 23, 53, 80, 64, 66, 68, 63, 58, 2, 43, 33, 49, 42, 11, 23, 52, 57, 25, 14, 8, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 11, 29, 36, 86, 100, 100, 100, 68, 39, 21, 4, 1, 0, 0, 0, 0, 0, 0, 0]];
  let cue=-1,played=false;
  function stopDialogue(){
    cue=-1;
    for(const audio of phrases){audio.pause();audio.currentTime=0;}
  }
  function say(index:number){
    cue=index;
    phrases[index].play().catch((e)=>{if(e.name==='NotAllowedError'&&!muted){mute(true);onBlocked()}});
  }
  phrases[0].onended=()=>{if(cue===0&&!muted)say(1)};
  const tracks = [rain, room];
  rain.loop = room.loop = true;
  let muted = false,
    active = false;
  function pause() {
    stopDialogue();tracks.forEach((a) => a.pause());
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
    if(position<6.1)played=false;
    if(cue>=0&&(position<6.1||position>12.6))stopDialogue();
    if (muted) return 0;
    if(position>=8.2&&position<10.1&&!played){played=true;say(0);}
    const inside = Math.min(1, Math.max(0, (position - 1.6) / 1.65));
    rain.volume = 0.46 - 0.43 * inside;
    room.volume = 0.06 + 0.23 * inside;
    if (!active) mute(false);
    if(cue<0)return 0;
    return (cue===0?1:-1)*(levels[cue][Math.floor(phrases[cue].currentTime*20)]??0)/100;
  }
  return { pause, mute, update };
}
