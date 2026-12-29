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
  const hand = root.getObjectByName(side + 'Hand')!;
  const chain = ['ForeArm', 'Arm'].map((name) =>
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

export function actors(scene: T.Scene, [host, guest, friend]: GLTF[]) {
  const jaw = { value: 0 };
  const props = { fork: new T.Vector3(), bill: new T.Vector3() };
  const updates: ((t: number, position: number) => void)[] = [];
  function add(g: GLTF, x: number, z: number, turn: number, id: number) {
    const staff = g === host;
    const couple = id === 1 || id === 2;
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
      if (mat.name === 'Skin' && couple) {
        o.material = mat.clone();
        o.material.color.set(id === 1 ? '#ce9276' : '#eabe97');
      }
      // The guest rig has no visemes. Weight the lower lip and jaw in its
      // normalized bind coordinates, before the skeleton moves the head.
      if (id === 1 && ['Skin', 'Skin details', 'Tongue'].includes(mat.name)) {
        if (mat === o.material) o.material = mat.clone();
        (o.material as T.MeshStandardMaterial).onBeforeCompile = (shader) => {
          shader.uniforms.voiceLevel = jaw;
          shader.vertexShader =
            'uniform float voiceLevel;\n' +
            shader.vertexShader.replace(
              '#include <begin_vertex>',
              `
          #include <begin_vertex>
          float chin=smoothstep(.73,.765,position.y)*(1.-smoothstep(.786,.801,position.y));
          vec2 lip=(vec2(abs(position.x),position.y)-vec2(.024,.787))*vec2(66.,97.);
          transformed.y+=.0055*exp(-dot(lip,lip))*smoothstep(-.03,.01,position.z);
          transformed.y-=voiceLevel*.008*chin*smoothstep(-.09,.01,position.z);
          `,
            );
        };
      }
      if (mat.name === 'Skin' && staff) {
        mat.color.set('#dfbeae');
        mat.bumpMap = skinRelief();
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
    const bind = bones.map((b) => b.quaternion.clone());
    const pose = bones.map((b) => b.quaternion.clone());
    const rest = hips.position.clone(),
      last = rest.clone();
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

      gesture.setEffectiveWeight(
        staff ? 0.22 : 0.19 + 0.16 * Math.sin(t * 1.6 + id * 3),
      );
      base.setEffectiveWeight(staff ? 1 - gesture.getEffectiveWeight() : 1);
      // Undo procedural offsets before sampling again, even on a held frame.
      bones.forEach((b, i) => b.quaternion.copy(pose[i]));
      hips.position.copy(last);
      mix.setTime(t * (staff ? 0.86 : 0.78 + id * 0.065) + id * 1.39);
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
        // Start each walking pose from the imported bind transforms.
        const walk = ease(position, 20.1, 24.4);
        root.position.set(
          id === 1 ? -0.39 : 0.39,
          0.026 * Math.abs(Math.sin(walk * 32)),
          3 + 4.56 * walk,
        );
        root.rotation.y = 0;
        hips.position.copy(rest);
        bones.forEach((b, i) => {
          b.quaternion.copy(bind[i]);
          const stride =
            Math.sin(walk * 32) * (b.name.startsWith('Left') ? 1 : -1);
          if (b.name.endsWith('UpLeg')) b.rotateX(0.38 * stride);
          if (/^(Left|Right)Leg$/.test(b.name))
            b.rotateX(0.42 * Math.max(0, -stride));
          if (/^(Left|Right)Arm$/.test(b.name)) {
            // Swing around the body's axes, independent of each rig's arm roll.
            const aim = new T.Vector3(
              b.name === 'Left' ? 0.14 : -0.14,
              -1,
              0.28 * stride,
            ).normalize();
            const parent = b
              .parent!.getWorldQuaternion(new T.Quaternion())
              .invert();
            const axis = new T.Vector3(0, 1, 0).applyQuaternion(b.quaternion);
            b.quaternion.premultiply(
              new T.Quaternion().setFromUnitVectors(
                axis,
                aim.applyQuaternion(parent),
              ),
            );
          }
        });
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
              2.35 - 0.054 * down,
              1.12 - 0.26 * down,
              2.98 - 0.11 * down,
            ),
            ease(position, 4, 5) * (1 - ease(position, 7.6, 8.1)),
          );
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
      if (!staff) return;
      head.rotation.x += id === 5 ? 0.12 : 0.045;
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
        set('browInnerUp', 0.12);
      }
    });
  }
  add(host, 2.85, 2.42, -Math.PI / 2, 5);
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
