import * as T from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';

import { ease } from './cafeDate';

// Rotate the actor's sleeve and forearm toward the shared prop in world space.
function reach(
  root: T.Object3D,
  side: string,
  point: T.Vector3,
  amount: number,
) {
  if (!amount) return;
  const hand = root.getObjectByName(side + 'HandMiddle1')!;

  const chain = ['Hand', 'ForeArm', 'Arm'].map((name) =>
    root.getObjectByName(side + name)!,
  );
  const previous = chain.map((b) => b.quaternion.clone());
  const origin = new T.Vector3(),
    from = new T.Vector3(),
    to = new T.Vector3(),
    q = new T.Quaternion();
  root.updateMatrixWorld(true);
  for (let n = 0; n < 5; n++)
    for (const bone of chain) {
      bone.getWorldPosition(origin);
      hand.getWorldPosition(from).sub(origin).normalize();
      to.copy(point).sub(origin).normalize();
      const parent = bone.parent!.getWorldQuaternion(q).invert();
      bone.quaternion.premultiply(
        new T.Quaternion().setFromUnitVectors(
          from.applyQuaternion(parent),
          to.applyQuaternion(parent),
        ),
      );
      bone.updateMatrixWorld(true);
    }
  chain.forEach((b, i) => b.quaternion.slerp(previous[i], 1 - amount));
}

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

export function actors(scene: T.Scene, [host, guest, friend, waiter]: GLTF[]) {
  const jaw = { value: 0 };
  const props = { fork: new T.Vector3(), bill: new T.Vector3() };
  const updates: ((t: number, position: number) => void)[] = [];
  function add(g: GLTF, x: number, z: number, turn: number, id: number) {
    const staff = g === host || g === waiter;
    const couple = id === 1 || id === 2;
    const root = clone(g.scene);
    root.position.set(x, 0, z);
    root.rotation.y = turn;
    if (staff) root.scale.setScalar(g === host ? 1.125 : 1.05);
    if (!staff) root.scale.setScalar(g === guest ? 1.02 : 1.06);
    scene.add(root);
    const faces: T.Mesh[] = [];
    root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      o.frustumCulled = false;
      o.castShadow = (staff || couple) && !o.material.transparent;
      o.receiveShadow = staff || couple;
      const mat = o.material as T.MeshStandardMaterial;
      if (mat.map) mat.map.anisotropy = 4;
      if (mat.name === 'Chef jacket' && id === 0) {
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
        if (g === host) mat.color.set('#dfbeae');
        mat.bumpMap ??= skinRelief();
        mat.bumpScale = 0.24;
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
    const clip = g.animations[id === 4 || id === 2 ? 2 : 1].clone();
    // Preserve the seated hip and leg pose while guests talk across the table.
    if (!staff)
      clip.tracks = clip.tracks.filter((k) =>
        /Spine|Neck|Head|Arm|Hand|Shoulder/.test(k.name),
      );
    const gesture = mix.clipAction(clip).play();

    const hips = root.getObjectByName('Hips')!;
    const head = root.getObjectByName('Head')!;
    const bones: T.Bone[] = [];
    root.traverse((o) => {
      if (o instanceof T.Bone) bones.push(o);
    });
    const walking = g.animations.find((clip) => clip.name === 'Walk');
    const stride = walking ? mix.clipAction(walking).play() : null;
    const pose = bones.map((b) => b.quaternion.clone());
    const last = hips.position.clone();
    updates.push((t, position) => {
      const leaving = couple && position > 17;
      if (id === 5) {
        root.visible = position > 5.8 && position < 12.1;
        if (!root.visible) return;
        const approach = ease(position, 5.8, 7.5) * (1 - ease(position, 9, 12));
        root.position.x = 3.94 - 1.29 * approach;
        root.position.z = 2.42 - 1.65 * (1 - approach);
      }
      if (!staff) {
        root.visible = couple || position < 16;
        if (!root.visible) return;
      }

      const approach = ease(position, 5.8, 7.45);
      const retreat = ease(position, 9.5, 12);
      const walkingWeight = leaving
        ? 1
        : id === 5
          ? 0.78 * (Math.sin(Math.PI * approach) + Math.sin(Math.PI * retreat))
          : 0;
      stride?.setEffectiveWeight(walkingWeight);
      gesture.setEffectiveWeight(
        (1 - walkingWeight) *
          (staff ? 0.18 : 0.26 + 0.19 * Math.sin(t * 1.6 + id * 3)),
      );
      base.setEffectiveWeight(1 - walkingWeight - gesture.getEffectiveWeight());
      // Undo procedural offsets before sampling again, even on a held frame.
      bones.forEach((b, i) => b.quaternion.copy(pose[i]));
      hips.position.copy(last);
      const walk = ease(position, 20.1, 24.4);
      mix.setTime(
        leaving
          ? walk * 3.45 + id * 0.32
          : id === 5
            ? (approach + retreat) * 1.5
            : t * (staff ? 0.86 : 0.78 + id * 0.065) + id * 1.39,
      );
      bones.forEach((b, i) => pose[i].copy(b.quaternion));
      last.copy(hips.position);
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
      if (leaving) {
        root.position.set(id === 1 ? -0.36 : 0.36, 0, 3 + 4.56 * walk);
        root.rotation.y = 0;
      } else if (couple) {
        root.position.x = x;
        root.position.y = 0;
        root.rotation.y = turn;
        head.rotation.x += 0.21 * ease(position, 7, 9);
        if (id === 1) {
          const speaking = ease(position, 12, 13.7);
          head.rotation.x -= 0.41 * speaking;
          head.rotation.y += 0.43 * speaking;
        }
        if (id === 1) {
          const down = ease(position, 5.7, 7.6);
          reach(
            root,
            'Right',
            new T.Vector3(
              2.29 - 0.02 * down,
              1.05 - 0.22 * down,
              2.84 - 0.08 * down,
            ),
            ease(position, 4, 5) * (1 - ease(position, 7.6, 8.1)),
          );
          for (const digit of ['Index', 'Middle', 'Ring', 'Pinky']) {
            for (const link of [2, 3])
              root
                .getObjectByName('RightHand' + digit + link)
                ?.rotateX(0.55 * (1 - down));
          }
          root
            .getObjectByName('RightHandMiddle1')!
            .getWorldPosition(props.fork);
          reach(
            root,
            'Left',
            new T.Vector3(2.02 - 0.17 * ease(position, 9, 10.5), 0.91, 2.61),
            ease(position, 8.6, 9.3) * (1 - ease(position, 10.4, 11)),
          );
        } else
          reach(
            root,
            'Right',
            new T.Vector3(2.06, 1, 2.21),
            ease(position, 8.4, 9.6) * (1 - ease(position, 10.1, 11.3)),
          );
      }
      if (id === 5) {
        const place = ease(position, 7, 9);
        reach(
          root,
          'Left',
          new T.Vector3(2.71 - 0.55 * place, 1.1 - 0.23 * place, 2.49),
          ease(position, 6, 7) * (1 - ease(position, 9, 10)),
        );
      }
      if (id === 5)
        root.getObjectByName('LeftHandMiddle1')!.getWorldPosition(props.bill);
      if (staff) head.rotation.x += id === 5 ? 0.12 : 0.045;
      const blink = Math.pow(
        Math.max(
          0,
          Math.cos(t * 2.13 + id * 1.5 + 2.1 + 0.38 * Math.sin(t * 1.7)),
        ),
        180,
      );
      for (const m of faces) {
        const weights = m.morphTargetInfluences!,
          indices = m.morphTargetDictionary!;
        weights.fill(0);
        function set(name: string, value: number) {
          if (name in indices) weights[indices[name]] = value;
        }
        const talking = id === 1 && position > 12 && position < 15;
        const chatter =
          couple && !leaving && position < 8
            ? Math.max(0, Math.sin(t * 2 + id * 3)) *
              (0.12 + 0.09 * Math.sin(t * 18))
            : 0;
        set(
          'mouthSmile',
          (staff ? 0.54 : 0.41) + 0.13 * Math.sin(t * 1.3 + id),
        );
        set('jawOpen', talking ? jaw.value * 0.38 : chatter);
        if (talking) {
          set('viseme_aa', jaw.value * 0.42);
          set('viseme_E', jaw.value * (0.16 + 0.15 * Math.sin(12 * t)));
          set('viseme_PP', 0.18 * (1 - jaw.value));
        }
        const rest = 0.16 + 0.034 * Math.sin(2.41 * t);
        set('eyeBlinkLeft', rest + (1 - rest) * blink);
        set('eyeBlinkRight', rest + (1 - rest) * blink);
        set('browInnerUp', 0.12);
      }
    });
  }
  add(waiter, 2.85, 2.42, -Math.PI / 2, 5);
  add(host, 0, -0.33, 0, 0);
  for (const [i, z] of [2.42, 4.95].entries()) {
    const s = i ? -1 : 1;
    add(guest, 2.12 * s, z + 0.78, Math.PI, i * 2 + 1);
    add(friend, 2.12 * s, z - 0.78, 0, i * 2 + 2);
  }
  return (t: number, position: number, voice = 0) => {
    jaw.value = voice;
    updates.forEach((fn) => fn(t, position));
    return props;
  };
}
