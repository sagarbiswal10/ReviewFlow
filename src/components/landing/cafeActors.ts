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
// Tile a mipmapped micro-height field in the character UVs so pores
// follow facial deformation and filter out at a distance.
function skinRelief() {
  const size = 256;
  const data = new Uint8Array(size * size);
  let seed = 1327;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const n = seed / 4294967296;
    data[i] = 178 + 36 * n - 154 * n ** 10;
  }
  const texture = new T.DataTexture(data, size, size, T.RedFormat);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(24, 24);
  texture.generateMipmaps = true;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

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
      o.castShadow = staff && !o.material.transparent;
      o.receiveShadow = staff;
      const mat = o.material as T.MeshStandardMaterial;
      if (mat.map) mat.map.anisotropy = 4;
      if (mat.name === 'Chef jacket') {
        mat.color.set('#381e48');
        mat.normalScale.setScalar(0.62);
        // Flare the top of the host's collar around the neck in bind space.
        // The seam and its original bone weights stay attached to the jacket.
        const pos = o.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const y = pos.getY(i);
          const edge = T.MathUtils.smoothstep(y, 0.687, 0.734);
          pos.setXYZ(
            i,
            pos.getX(i) * (1 + 0.12 * edge),
            y + 0.005 * edge,
            pos.getZ(i) + (pos.getZ(i) + 0.098) * 0.34 * edge,
          );
        }
        pos.needsUpdate = true;
      }
      if (mat.name === 'Skin') {
        mat.color.set('#dfbeae');
        if (staff) {
          mat.bumpMap = skinRelief();
          mat.bumpScale = 0.24;
        }
        mat.roughness = 0.77;
        // Approximate tissue scattering with a warm, wrapped diffuse lobe.
        // Keep the specular lobe and the light's attenuation/shadow intact.
        mat.onBeforeCompile = (shader) => {
          const lighting = T.ShaderChunk.lights_fragment_begin.replaceAll(
            'RE_Direct( directLight,',
            `{ float incidence = dot(geometryNormal, directLight.direction);
             float wrap = max(0., (incidence + .32) / 1.32) - max(0., incidence);
             reflectedLight.directDiffuse += directLight.color * BRDF_Lambert(material.diffuseColor)
               * vec3(.86,.38,.23) * wrap; }
             RE_Direct( directLight,`,
          );
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <lights_fragment_begin>',
            lighting,
          );
        };
      }
      if (mat.name === 'Eyes') {
        mat.color.set('#d9cabe');
        mat.roughness = 0.14;
      }
      if (mat.name === 'Hair') {
        mat.alphaTest = 0.34;
        mat.roughness = 0.48;
      }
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
      const blink = Math.pow(
        Math.max(0, Math.cos(t * 2.13 + 2.1 + 0.38 * Math.sin(t * 1.7))),
        180,
      );
      for (const m of faces) {
        const weights = m.morphTargetInfluences!,
          indices = m.morphTargetDictionary!;
        weights.fill(0);
        function set(name: string, value: number) {
          if (name in indices) weights[indices[name]] = value;
        }
        set('mouthSmile', 0.72 + 0.11 * Math.sin(t * 1.3));
        const rest = 0.16 + 0.034 * Math.sin(2.41 * t);
        set('eyeBlinkLeft', rest + (1 - rest) * blink);
        set('eyeBlinkRight', rest + (1 - rest) * blink);
        set('browInnerUp', 0.08 + 0.16 * gestureWindow(v, 1.36, 2.58));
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
