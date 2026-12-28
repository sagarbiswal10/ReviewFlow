import * as T from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';

// Phoneme cues in seconds against greeting.mp3.
const cues: [number, string][] = [
  [0.25, 'TH'],
  [0.37, 'aa'],
  [0.51, 'SS'],
  [0.58, 'FF'],
  [0.65, 'O'],
  [0.74, 'FF'],
  [0.84, 'I'],
  [0.91, 'SS'],
  [1.04, 'I'],
  [1.2, 'PP'],
  [1.57, 'U'],
  [1.74, 'U'],
  [1.87, 'PP'],
  [1.98, 'aa'],
  [2.14, 'E'],
  [2.29, 'I'],
  [2.42, 'FF'],
  [2.5, 'I'],
  [2.63, 'aa'],
  [2.71, 'SS'],
  [2.78, 'RR'],
  [2.87, 'I'],
  [2.95, 'FF'],
  [3.04, 'U'],
];
export function actors(scene: T.Scene, [host, guest, friend]: GLTF[]) {
  const updates: ((t: number, position: number, v: number) => void)[] = [];
  function add(g: GLTF, x: number, z: number, turn: number, id: number) {
    const staff = id === 0;
    const root = clone(g.scene);
    root.position.set(x, 0, z);
    root.rotation.y = turn;
    if (staff) root.scale.setScalar(1.125);
    if (!staff) root.scale.setScalar(g === guest ? 0.9 : 0.93);
    scene.add(root);
    const faces: T.Mesh[] = [];
    root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      o.frustumCulled = false;
      o.castShadow = staff;
      const mat = o.material as T.MeshStandardMaterial;
      if (mat.name === 'Chef jacket') mat.color.set('#512264');
      if (mat.name === 'Outfit' && id > 2) {
        o.material = mat.clone();
        o.material.color.set(id === 3 ? '#c78268' : '#6069a3');
      }
      if (o.morphTargetDictionary) faces.push(o);
    });
    const mix = new T.AnimationMixer(root);
    const base = mix.clipAction(g.animations[0]).play();
    const clip = g.animations[id === 4 ? 2 : 1].clone();
    // Preserve the seated hip and leg pose while guests talk across the table.
    if (!staff)
      clip.tracks = clip.tracks.filter((k) =>
        /Spine|Neck|Head|Arm|Hand|Shoulder/.test(k.name),
      );
    const gesture = mix.clipAction(clip).play();

    const hips = root.getObjectByName('Hips')!;
    const head = root.getObjectByName('Head')!;
    updates.push((t, position, v) => {
      // Tables are fully out of view before the conversation starts.
      if (!staff) {
        root.visible = position < 5.8;
        if (!root.visible) return;
      }

      gesture.setEffectiveWeight(
        staff
          ? 0.72 * gestureWindow(v, -0.45, 3.55)
          : 0.4 + 0.3 * Math.sin(t * 1.6 + id * 3),
      );
      base.setEffectiveWeight(staff ? 1 - gesture.getEffectiveWeight() : 1);
      mix.setTime(t * (staff ? 0.86 : 0.78 + id * 0.065) + id * 1.39);
      if (!staff) {
        // The seated motion includes travel back to the original capture chair.
        root.position.z = z - Math.cos(turn) * hips.position.z * root.scale.z;
      }
      head.rotation.y += staff
        ? 0.055 * Math.sin(t * 1.8)
        : 0.16 * Math.sin(t * 2 + id);
      head.rotation.x += staff
        ? 0.045 * Math.sin(t * 3)
        : 0.09 * Math.cos(t * 2 + id);
      if (!staff) return;
      const blink = Math.pow(Math.max(0, Math.cos(t * 2.13)), 180);
      for (const m of faces) {
        const weights = m.morphTargetInfluences!,
          indices = m.morphTargetDictionary!;
        weights.fill(0);
        function set(name: string, value: number) {
          if (name in indices) weights[indices[name]] = value;
        }
        set('mouthSmile', 0.52);
        set('eyeBlinkLeft', blink);
        set('eyeBlinkRight', blink);
        set('browInnerUp', 0.16);
        for (const [at, sound] of cues) {
          const amount = Math.max(0, 1 - Math.abs(v - at) / 0.105);
          if (amount > 0) {
            set('viseme_' + sound, 0.63 * amount);
            if (/aa|E|O/.test(sound)) set('jawOpen', 0.12 * amount);
          }
        }
      }
    });
  }
  add(host, 0, -0.33, 0, 0);
  for (const [i, z] of [2.42, 4.95].entries()) {
    const s = i ? -1 : 1;
    add(guest, 2.12 * s, z + 0.78, Math.PI, i * 2 + 1);
    add(friend, 2.12 * s, z - 0.78, 0, i * 2 + 2);
  }
  return (t: number, position: number, speech: number) =>
    updates.forEach((fn) => fn(t, position, speech));
}
function gestureWindow(t: number, a: number, b: number) {
  return (
    T.MathUtils.smoothstep(t, a, a + 0.55) *
    (1 - T.MathUtils.smoothstep(t, b, b + 0.7))
  );
}
