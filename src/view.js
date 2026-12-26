// Builds and draws the gym. Reads the Game; never changes it.
import * as THREE from 'three';
import { Sky } from './sky.js';
import { Entrance } from './entrance.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { HALL, DESK, GOLD, SILVER, EYE, KINDS, ROOM, ROOMS, DOOR, DOORS, STAIRS, PARTITIONS, TOWER, COLUMNS, ENTRANCE, doorInto, roomAt, relief, wallPoint, wallNormal } from './gym.js';
import * as T from './textures.js';
import { decorate } from './props.js';
import { Kit, Person, face } from './people.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), REST = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.25, 0.95, 0.12));
const PAINT = {
  front: { base: '#cbb48f', grain: 0.2 }, kids: { base: '#8fd0cc' }, training: { base: '#8c949b' }, mid: { base: '#e0d9cb' }, loft: { base: '#e2dccb' },
  night: { base: '#23262f', grit: 8 }, great: { base: '#5f7884' }, cave: { base: '#5a5048' }, pit: { base: '#8a8279' }, tower: { base: '#c9c4d4', grain: 0.15 }, garden: { base: '#8f9c80' }, lunar: { base: '#2b2c30', grit: 10 }, glow: { base: '#1b1d22', grit: 8 },
};
// Accent colours painted on some of each wall's facets.
const ACCENT = {
  front: ['#f3efe6', '#e8a13c', '#3f8f8c'], kids: ['#fff3c4', '#ff9db8', '#ffd24d'], training: ['#c9d2d8', '#3b5f8a', '#30363d'], mid: ['#ffffff', '#6fb58a', '#e2795b'], loft: ['#fff6e2', '#c98a55', '#7d9a7c'],
  night: ['#3a3f55', '#4a2f7a', '#1f5f6e'], great: ['#dfeaf0', '#2f5063', '#d9594f'], cave: ['#8a7a6a', '#6a4a3a'], pit: ['#b9b1a5', '#6b6f72', '#a4553d'], tower: ['#f2efe6', '#5b3f8c', '#d8a531'], garden: ['#d9d2b4', '#3f7a4c', '#c4714f'],
};
export const the = (name) => (name.startsWith('The ') ? name : 'the ' + name);
export const ROOM_COLOR = { front: '#ffc21a', kids: '#ff5fae', training: '#1f7fff', mid: '#16b364', loft: '#ff7414', night: '#8f45ff', great: '#f0283c', cave: '#00b3bf', pit: '#7d6a58', tower: '#c9921a', garden: '#5fa83c', office: '#b8322f' };
// How each room feels: soft light, reflections, and up to three lamps [x, y, z, colour, power].
const tint = new THREE.Color();
const MOOD = {
  front: { hemi: 0.75, env: 0.42, lamps: [] }, mid: { hemi: 0.75, env: 0.42, lamps: [] }, great: { hemi: 0.75, env: 0.42, lamps: [] },
  kids: { open: 0.7, hemi: 0.8, env: 0.4, wall: '#d9a441', floor: '#4f8f86', lamps: [[-50, 5.4, 19, 0xfff0d0, 45], [-51, 5.4, 29, 0xfff0d0, 45], [-40, 5, 25, 0xfff0d0, 45]] },
  loft: { hemi: 0.75, env: 0.42, wall: '#b9b2a4', lamps: [[-48, 9, 3, 0xffe2b8, 60]] },
  cave: { open: 0.25, hemi: 0.16, env: 0.09, wall: '#3b342e', floor: '#4a4038', lamps: [[-37.5, 9.5, -22, 0xff9a4a, 190], [-41, 5.8, -27, 0xffb066, 60], [-41, 5.8, -17, 0xff7a3c, 60]] },
  training: { open: 0.6, hemi: 0.62, env: 0.34, wall: '#4a5563', floor: '#3b4048', lamps: [[41, 7.5, 20.4, 0xf1f4ff, 115], [46, 7.5, 30, 0xfff0d6, 70], [38, 7.5, 22, 0xf1f4ff, 55]] },
  night: { open: 0.2, hemi: 0.13, env: 0.07, wall: '#181a22', floor: '#14151b', lamps: [[38.8, 8.6, 0, 0x7a5cff, 110], [40, 4, -4, 0x18e0ff, 28], [40, 4, 4, 0xff35d0, 28]] },
  pit: { hemi: 0.55, env: 0.3, wall: '#6d6a66', floor: '#4c4a48', lamps: [[41, 8, -24, 0xffe6c4, 170]] },
  garden: { hemi: 0.6, env: 0.34, lamps: [[64.5, 6, 18, 0xffe2b0, 22], [75, 7, 18.4, 0xffe2b0, 22], [85, 6, 28.5, 0xffe2b0, 22]] },
  office: { open: 0.3, hemi: 0.42, env: 0.26, lamps: [[-24, 3.0, -41, 0xffd9a0, 15], [-22.4, 0.7, -37.3, 0xff8a3a, 9], [-20.2, 2.4, -38.4, 0xffc27a, 4]] },
  tower: { hemi: 0.62, env: 0.36, lamps: [[-40.5, 17.4, -45.5, 0xffe0b0, 170], [-50.5, 17.4, -55.5, 0xffe0b0, 170], [-38, 6, -42.5, 0xffc98a, 45]] },
};

// A dome bent into shape by fn(x, y, z, angle), with its side seam smoothed over.
function dome(fn, seg = 18, rings = 8) {
  const g = new THREE.SphereGeometry(1, seg, rings, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), rim = Math.hypot(x, y) > 0.98, q = fn(x, y, p.getZ(i), Math.atan2(y, x));
    p.setXYZ(i, q[0], q[1], rim ? -0.03 : Math.max(0.02, q[2]));
  }
  g.computeVertexNormals();
  const n = g.attributes.normal, cols = seg + 1;
  for (let i = 0; i + cols <= p.count; i += cols) {
    const s = V(n.getX(i) + n.getX(i + seg), n.getY(i) + n.getY(i + seg), n.getZ(i) + n.getZ(i + seg)).normalize();
    n.setXYZ(i, s.x, s.y, s.z); n.setXYZ(i + seg, s.x, s.y, s.z);
  }
  return g;
}
const dent = (x, y, cx, cy, w) => Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / w);
const lump = (a, k) => 1 + 0.07 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 5 + k);
const SHAPES = {
  crimp: () => dome((x, y, z, a) => [x * lump(a, 0), y * 0.5 * lump(a, 0), z * (0.5 + 0.18 * Math.max(0, y * 1.5))]),
  pinch: () => dome((x, y, z, a) => [x * lump(a, 1) * (0.55 + 0.16 * y * y), y * 1.2 * lump(a, 1), z * 0.85]),
  pocket: () => dome((x, y, z, a) => [x * lump(a, 2), y * lump(a, 2), z * 0.72 - 0.5 * dent(x, y, 0, 0.12, 0.07)]),
  jug: () => dome((x, y, z, a) => [x * 1.25 * lump(a, 3), y * 0.82 * lump(a, 3), z * 0.95 - 0.42 * Math.exp(-((y - 0.46) ** 2) / 0.05 - x * x * 0.7)], 20, 10),
  sloper: () => dome((x, y, z, a) => [x * lump(a, 4), y * lump(a, 4), z * 0.62]),
  rail: () => dome((x, y, z, a) => [x * 1.35, y * 0.34 + 0.05 * Math.sin(x * 4), z * 0.42 * (1 - 0.35 * Math.exp(-((y - 0.4) ** 2) / 0.06))], 24, 8),
  horn: () => dome((x, y, z, a) => [x * 0.75 * lump(a, 1), y * 0.75 * lump(a, 1) + z * z * 0.6, z * 1.35], 18, 10),
  tufa: () => dome((x, y, z, a) => [x * (0.3 + 0.06 * Math.sin(y * 7)) + 0.08 * Math.sin(y * 3.1), y * 1.5, z * (0.5 + 0.09 * Math.sin(y * 11) + 0.1 * Math.sin(y * 4 + 1))], 22, 14),
  'three-hole pocket': () => dome((x, y, z, a) => [x * 1.2 * lump(a, 2), y * 0.85 * lump(a, 5), z * 0.75 - 0.5 * (dent(x, y, -0.5, 0.05, 0.025) + dent(x, y, 0, 0.12, 0.025) + dent(x, y, 0.5, 0.05, 0.025))], 32, 14),
  ball: () => new THREE.SphereGeometry(0.86, 22, 16).translate(0, 0, 0.6),
  flake: () => { const g = dome((x, y, z, a) => [x * (0.9 + 0.14 * Math.sin(a * 4)), y * (1.1 + 0.12 * Math.sin(a * 7)), z * (0.2 + 0.4 * (y + 1)) + 0.05 * Math.sin(x * 9 + y * 6)], 11, 5).toNonIndexed(); g.computeVertexNormals(); return g; },
  volume: () => {
    const b = [0, 1, 2].map((i) => { const a = Math.PI / 2 + (i * Math.PI * 2) / 3; return [Math.cos(a), Math.sin(a), -0.01]; }), t = b.map(([x, y]) => [x * 0.24 + 0.12, y * 0.24 + 0.08, 0.5]);
    const f = [[t[0], t[1], t[2]]]; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; f.push([b[i], b[j], t[j]], [b[i], t[j], t[i]]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(f.flat(2), 3)); g.computeVertexNormals(); return g;
  },
  'wooden slat': () => new RoundedBoxGeometry(2, 0.44, 0.46, 3, 0.12).translate(0, 0, 0.2),
  donut: () => new THREE.TorusGeometry(0.66, 0.32, 14, 28).translate(0, 0, 0.2),
  star: () => dome((x, y, z, a) => { const k = 0.74 + 0.27 * Math.cos(5 * (a - Math.PI / 2)); return [x * k, y * k, z * 0.5]; }, 40, 7),
  'foot chip': () => dome((x, y, z, a) => [x * 1.1 * lump(a, 5), y * 0.7 * lump(a, 5), z * 0.6], 12, 6),
  dish: () => dome((x, y, z) => [x, y, z * 0.66 - 0.42 * dent(x, y, 0, 0, 0.22)], 28, 12),
};
const boxUV = (w, h, d) => { // a box whose texture is measured in metres
  const g = new THREE.BoxGeometry(w, h, d), u = g.attributes.uv, s = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < 24; i++) { const [a, b] = s[Math.floor(i / 4)]; u.setXY(i, u.getX(i) * a, u.getY(i) * b); }
  return g;
};

const NOISE = `
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vnoise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }`;

// Polyurethane hold with a chalk layer that breaks up unevenly as it is scrubbed away.
const FINISH = {
  grit: { rough: 0.62, bump: 0.3, code: 'diffuseColor.rgb *= .86+.22*vnoise(lp*9.);' },
  gloss: { rough: 0.2, bump: 0.02, code: 'diffuseColor.rgb *= .97+.05*vnoise(lp);' },
  wood: { rough: 0.5, bump: 0.08, code: 'float ring = vLocal.y*9.+vnoise(vec3(vLocal.x*1.5,vLocal.y*5.,vSeed))*5.; diffuseColor.rgb *= .74+.3*smoothstep(-.6,.9,sin(ring*2.4))+.1*vnoise(vec3(vLocal.x*6.,vLocal.y*70.,vSeed));' },
  stone: { rough: 0.92, bump: 0.75, code: 'float big=vnoise(lp*.9), fine=vnoise(lp*14.); diffuseColor.rgb *= .62+.6*big; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16,.15,.14), smoothstep(.72,.8,fine)*.75); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8,.77,.7), smoothstep(.8,.86,vnoise(lp*11.+9.))*.6);' },
};
function holdMaterial(glow, finish = 'grit') {
  const F = FINISH[finish], m = new THREE.MeshStandardMaterial({ roughness: F.rough, envMapIntensity: finish === 'gloss' ? 1.5 : 0.8 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uGlow = { value: glow };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aChalk; attribute float aGold; varying float vChalk; varying float vGold; varying vec3 vLocal; varying float vSeed;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvChalk=aChalk; vGold=aGold; vLocal=position; vSeed=fract(instanceMatrix[3].x*7.13+instanceMatrix[3].y*3.7)*40.;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uGlow; varying float vChalk; varying float vGold; varying vec3 vLocal; varying float vSeed;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float flash = clamp(-vChalk, 0., 1.), washed = 1.-smoothstep(0., .04, vChalk); // below zero: just came clean, and lit up for a moment
        vec3 lp = vLocal*3.2+vSeed;
        float n = vnoise(lp)*.6+vnoise(lp*2.7)*.4;
        float chalkMask = smoothstep(0., .3, vChalk*1.4-n-.95*(1.-smoothstep(.06,.5,vLocal.z)))*.84; // chalk cakes where hands go, so the rim shows the route's colour
        float bolt = smoothstep(.15,.12,length(vLocal.xy))*step(.02,vLocal.z);
        ${F.code}
        diffuseColor.rgb *= 1.+.1*washed;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86,.86,.84)*(.88+.16*vnoise(lp*5.)), chalkMask);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03), bolt*(1.-.55*chalkMask));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor*(1.-.3*washed),.24,vGold), 1., chalkMask);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vGold*(1.-chalkMask);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 q=vLocal*26.+vSeed; normal = normalize(normal+(vec3(vnoise(q),vnoise(q+17.),vnoise(q+31.))-.5)*mix(${F.bump.toFixed(2)},.55,chalkMask)*(1.-vGold*.7)); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb*(uGlow*pow(1.-max(vChalk,0.),3.)+vGold*.25*(1.-chalkMask)) + (diffuseColor.rgb*.9+.12)*flash;');
  };
  m.customProgramCacheKey = () => 'hold-' + finish;
  return m;
}

// Climbing chalk that settles on walls and mats, in patches. aDust runs from 1 (untouched) to 0 (every hold on that wall is clean).
function dustable(m, most) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aDust; varying float vDust; varying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDust=aDust; vAt=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vDust; varying vec3 vAt;${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float dust = smoothstep(0., .5, vDust*1.4-vnoise(vAt*.9)*.6-vnoise(vAt*3.1)*.4)*${most.toFixed(2)};
        diffuseColor.rgb = mix(diffuseColor.rgb*(1.12-.12*vDust), vec3(.66,.65,.62), dust);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor*(.72+.28*vDust), 1., dust);');
  };
  m.customProgramCacheKey = () => 'dust-' + most;
  return m;
}

export class View {
  constructor(canvas, gym, game) {
    Object.assign(this, { gym, game });
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x8f979c);
    this.scene.fog = new THREE.Fog(0x9aa0a2, 45, 150);
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.05, 220);
    this.scene.add(this.camera);
    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.42;
    this.dummy = new THREE.Object3D();
    this.lights(); this.hall(); this.rooms(); this.walls(); this.holds(); this.desk(); this.signs(); this.props(); this.tools(); this.particles(); this.entrance = new Entrance(this, this.outside);
    this.people = [];
    this.setQuality('high');
    this.redrawShadows();
  }

  redrawShadows() { this.renderer.shadowMap.needsUpdate = true; }

  mesh(geo, mat, x = 0, y = 0, z = 0, cast = true) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; this.scene.add(m); return m;
  }

  lights() {
    this.scene.add(this.hemi = new THREE.HemisphereLight(0xeaf1f7, 0x8a7f72, 0.75));
    // Three lamps that move to whichever room you are in; more would slow every surface down.
    this.base = { hemi: 0.75, env: 0.42, open: 1 }; this.banks = [];
    this.lamps = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffffff, 0, 34, 1.7); this.scene.add(l); return l; });
    // Two banks of roof lights, so walls on both sides of the hall are lit.
    for (const [z, col, power] of [[34, 0xffeed8, 1.7], [-34, 0xdfeaff, 1.5]]) {
      const l = new THREE.DirectionalLight(col, power);
      l.position.set(z * 0.45, 48, z); l.castShadow = true;
      l.shadow.mapSize.set(5120, 5120);
      Object.assign(l.shadow.camera, { left: z > 0 ? -64 : -96, right: z > 0 ? 96 : 64, top: z > 0 ? 76 : 42, bottom: z > 0 ? -42 : -76, near: 5, far: 128 } /* further out on the sides with the Tower and the Greenhouse */);
      l.shadow.normalBias = 0.03; l.shadow.radius = 3;
      this.scene.add(l); this.banks.push({ l, power, day: new THREE.Color(col) });
    }
  }

  // Fade the light to suit the room you are standing in.
  mood(dt, x, z) {
    const id = roomAt(x, z).id, m = MOOD[id], k = 1 - Math.exp(-dt * 3.5);
    const b = this.base; b.hemi += (m.hemi - b.hemi) * k; b.open += ((m.open ?? 1) - b.open) * k;
    b.env += (m.env - b.env) * k;
    // A cleaner room is a brighter one, and it glows for a moment when it is finished.
    const a = this.gym.areas.find((q) => q.id === id), clean = a ? 1 - this.game.areaLeft[a.index] / a.count : 1;
    this.clean = (this.clean ?? clean) + (clean - (this.clean ?? clean)) * k; this.cheer = Math.max(0, (this.cheer ?? 0) - dt / 3.5);
    if (this.room !== id) {
      if (this.lamps.every((l) => l.intensity < 1.5)) { this.room = id; this.lamps.forEach((l, i) => { const q = m.lamps[i]; if (q) { l.position.set(q[0], q[1], q[2]); l.color.setHex(q[3]); } }); }
      else this.lamps.forEach((l) => { l.intensity *= Math.exp(-dt * 9); });
    } else this.lamps.forEach((l, i) => { l.intensity += ((m.lamps[i]?.[4] ?? 0) - l.intensity) * k; });
  }

  // Daylight changes the room too. At night the gym runs on its own lamps: dimmer, but bright enough to work.
  // MOOD.open says how much of a room's light comes from outside.
  daylight(time) {
    const { day, dusk } = this.outside.set(time), b = this.base, night = (1 - day) * b.open;
    const dim = (this.dim ?? 1) * (1 + 0.16 * (this.clean ?? 0) + 0.4 * Math.sin(Math.min(1, this.cheer ?? 0) * Math.PI) ** 2); // this.dim: the lights flicker in the opening scene
    this.hemi.intensity = b.hemi * (1 - 0.45 * night) * dim; this.scene.environmentIntensity = b.env * (1 - 0.4 * night) * dim;
    this.hemi.color.setHex(0xeaf1f7).lerp(tint.setHex(0x8fa8dc), night * 0.7).lerp(tint.setHex(0xffb98a), dusk * 0.45 * b.open);
    for (const q of this.banks) { q.l.intensity = q.power * (0.36 + 0.64 * day) * dim; q.l.color.copy(q.day).lerp(tint.setHex(0xffd9a6), 1 - day).lerp(tint.setHex(0xff9a5c), dusk * 0.4); }
    this.scene.fog.color.setHex(0x9aa0a2).multiplyScalar(0.35 + 0.65 * day);
    this.strips.color.setRGB(1.9, 1.85, 1.72).multiplyScalar((1.25 - 0.4 * day) * dim);
  }

  rooms() {
    const brick = this.brick, parts = [];
    const box = (x, y, z, w, h, d) => parts.push(boxUV(w, h, d).translate(x, y, z));
    for (const p of PARTITIONS) box(p.x, (HALL.h - 3) / 2, p.z, p.w * 2, HALL.h + 3, p.d * 2);
    for (const d of DOORS) for (const [y, h] of [[(HALL.h + DOOR.h) / 2, HALL.h - DOOR.h], [-1.51, 3]]) d.axis === 'x' ? box(d.x, y, d.z, 0.4, h, DOOR.w) : box(d.x, y, d.z, DOOR.w, h, 0.4);
    this.mesh(mergeGeometries(parts), brick);
    const frame = this.frame = new THREE.MeshStandardMaterial({ color: 0x24282d, roughness: 0.45, metalness: 0.5 }), wood = new THREE.MeshStandardMaterial({ ...T.plywood({ base: '#b58a58', grain: 0.3, grit: 8, holes: false }), roughness: 0.55 });
    const conc = new THREE.MeshStandardMaterial({ ...T.concrete('#77746f', 3, false), roughness: 1 });
    for (const r of ROOMS) {
      const m = MOOD[r.id];
      if (!m.wall) continue; // the three hall rooms are bare brick
      const { cx, cz, side: s } = r, W = 30, L = r.z1 - r.z0, H = r.ceil - r.y, c = doorInto(r.id).c;
      const paint = new THREE.MeshStandardMaterial({ ...T.concrete(m.wall, 5, false, 0.25), roughness: 0.95, metalness: 0 });
      const wall = (w, h, x, y, z, ry) => { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * w, u.getY(i) * h); const k = this.mesh(g, paint, x, y, z, false); k.rotation.y = ry; };
      const my = r.y + H / 2;
      const on = DOORS.find((d) => d.a === r.id && d.axis === 'z'); // a door in the far wall leaves a gap in it
      if (on) { const [a, b] = [on.c - DOOR.w / 2, on.c + DOOR.w / 2]; wall(a - r.x0, H, (a + r.x0) / 2, my, r.z0 + 0.22, 0); wall(r.x1 - b, H, (b + r.x1) / 2, my, r.z0 + 0.22, 0); wall(DOOR.w, r.ceil - DOOR.h, on.c, (r.ceil + DOOR.h) / 2, r.z0 + 0.22, 0); }
      else wall(W, H, cx, my, r.z0 + 0.22, 0);
      wall(W, H, cx, my, r.z1 - 0.22, Math.PI); 
      const out = DOORS.find((d) => d.a === r.id && d.axis === 'x'); // the Training Room has one in its outside wall
      if (out) { const e = s * 59.77, ry = -s * Math.PI / 2, a = out.c - DOOR.w / 2, b = out.c + DOOR.w / 2; wall(a - r.z0, H, e, my, (a + r.z0) / 2, ry); wall(r.z1 - b, H, e, my, (b + r.z1) / 2, ry); wall(DOOR.w, r.ceil - DOOR.h, e, (r.ceil + DOOR.h) / 2, out.c, ry); }
      else wall(L, H, s * 59.98, my, cz, -s * Math.PI / 2);
      const side = (L - DOOR.w) / 2; for (const d of [-1, 1]) wall(side, H, s * 30.22, my, c + d * (DOOR.w / 2 + side / 2), s * Math.PI / 2);
      wall(DOOR.w, r.ceil - DOOR.h, s * 30.22, (r.ceil + DOOR.h) / 2, c, s * Math.PI / 2);
      if (r.ceil < HALL.h) {
        this.mesh(new THREE.PlaneGeometry(W, L).rotateX(Math.PI / 2), paint, cx, r.ceil, cz, false);
        // Unseen box that keeps the hall's roof lights out of this room.
        const dark = this.mesh(new THREE.BoxGeometry(W, H, L), new THREE.MeshStandardMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }), cx, my + 0.02, cz); dark.receiveShadow = false; dark.renderOrder = -1;
        for (const [x, y, z, col] of m.lamps) { const f = this.mesh(new THREE.SphereGeometry(0.14, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(2.2) }), x, y + 0.25, z, false); f.scale.y = 1.3; this.mesh(new THREE.CylinderGeometry(0.012, 0.012, r.ceil - y - 0.3), frame, x, (r.ceil + y + 0.3) / 2, z, false); }
      }
      if (m.floor) { const g = new THREE.PlaneGeometry(W, L).rotateX(-Math.PI / 2), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * W, u.getY(i) * L); this.mesh(g, new THREE.MeshStandardMaterial({ ...T.concrete(m.floor, 5, false), roughness: 1 }), cx, r.y + 0.004, cz, false); }
      if (!r.y) continue;
      const up = r.y > 0, steps = [], n = 16, run = STAIRS / n;
      for (let i = 1; i <= n; i++) { const top = (r.y * i) / n, base = up ? 0 : r.y, h = Math.max(0.01, top - base); steps.push(boxUV(run, h, DOOR.w).translate(s * (30 + (i - 0.5) * run), base + h / 2, c)); }
      this.mesh(mergeGeometries(steps), up ? wood : conc);
      if (up) {
        const deck = [boxUV(W - STAIRS, r.y, L).translate(s * (30 + STAIRS + (W - STAIRS) / 2), r.y / 2, cz)];
        for (const d of [-1, 1]) deck.push(boxUV(STAIRS, r.y, side).translate(s * (30 + STAIRS / 2), r.y / 2, c + d * (DOOR.w / 2 + side / 2)));
        this.mesh(mergeGeometries(deck), wood);
      }
      // Handrails that follow the stairs (pit) or guard the drop (loft).
      const rails = [];
      for (const d of [-1, 1]) {
        const z = c + d * (DOOR.w / 2 + (up ? 0.06 : 0)), y0 = up ? r.y : 0, slope = up ? 0 : r.y;
        for (let i = 0; i <= 5; i++) { const t = i / 5; rails.push(new THREE.CylinderGeometry(0.025, 0.025, 1, 10).translate(s * (30.3 + t * (STAIRS - 0.3)), y0 + slope * t + 0.5, z)); }
        for (const h of [0.55, 1]) rails.push(new THREE.CylinderGeometry(0.028, 0.028, Math.hypot(STAIRS, slope), 10).rotateZ(Math.PI / 2 + s * Math.atan2(slope, STAIRS)).translate(s * (30 + STAIRS / 2), y0 + slope / 2 + h, z));
      }
      this.mesh(mergeGeometries(rails), frame);
    }
    for (const [z, c] of [[-11.6, 0xff35d0], [11.6, 0x18e0ff]]) this.mesh(new THREE.BoxGeometry(27, 0.07, 0.07), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2.4) }), 45, 10, z, false);
    this.tower(); this.greenhouse(); this.doors();
  }

  // The Greenhouse: white walls, a glass roof on white arches, and paving. The plants are in props.js.
  greenhouse() {
    const r = ROOM.garden, H = r.ceil, W = r.x1 - r.x0, L = r.z1 - r.z0, d = doorInto('garden'), a = d.c - DOOR.w / 2, b = d.c + DOOR.w / 2, e = r.x0 + 0.23;
    const paint = new THREE.MeshStandardMaterial({ ...T.concrete('#aab59f', 5, false, 0.25), roughness: 0.95 }), white = new THREE.MeshStandardMaterial({ color: 0xc9d0c6, roughness: 0.5, metalness: 0.2 });
    const wall = (w, h, x, y, z, ry) => { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * w, u.getY(i) * h); this.mesh(g, paint, x, y, z, false).rotation.y = ry; };
    wall(W, H, r.cx, H / 2, r.z0 + 0.22, 0); wall(W, H, r.cx, H / 2, r.z1 - 0.22, Math.PI); wall(L, H, r.x1 - 0.22, H / 2, r.cz, -Math.PI / 2);
    wall(a - r.z0, H, e, H / 2, (a + r.z0) / 2, Math.PI / 2); wall(r.z1 - b, H, e, H / 2, (b + r.z1) / 2, Math.PI / 2); wall(DOOR.w, H - DOOR.h, e, (H + DOOR.h) / 2, d.c, Math.PI / 2);
    this.mesh(new THREE.PlaneGeometry(W, L).rotateX(Math.PI / 2), paint, r.cx, H, r.cz, false);
    const g = new THREE.PlaneGeometry(W, L).rotateX(-Math.PI / 2), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * W, u.getY(i) * L);
    this.mesh(g, new THREE.MeshStandardMaterial({ ...T.concrete('#6c705f', 5, false), roughness: 1 }), r.cx, 0, r.cz, false);
    const ribs = []; for (const x of [61.2, 71, 81, 91]) { ribs.push(new THREE.BoxGeometry(0.22, 0.4, L).translate(x, H - 0.3, r.cz)); for (const s of [-1, 1]) ribs.push(new THREE.TorusGeometry(2.4, 0.09, 8, 14, Math.PI / 2).rotateY(s > 0 ? Math.PI / 2 : -Math.PI / 2).translate(x, H - 2.8, r.cz - s * (L / 2 - 2.6))); }
    this.mesh(mergeGeometries(ribs.map((k) => (k.index ? k.toNonIndexed() : k))), white, 0, 0, 0, false);
  }

  // The Tower: a ring of stone columns with climbing walls between them, under a crown of windows.
  tower() {
    const r = ROOM.tower, H = r.ceil, W = r.x1 - r.x0, L = r.z1 - r.z0, d = doorInto('tower'), stone = new THREE.MeshStandardMaterial({ ...T.concrete('#a39a8c', 9, false, 0.3), roughness: 0.95 }), gold = new THREE.MeshStandardMaterial({ color: 0xc9921a, roughness: 0.35, metalness: 0.8 });
    const wall = (w, h, x, y, z, ry) => { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * w, u.getY(i) * h); this.mesh(g, this.brick, x, y, z, false).rotation.y = ry; };
    wall(W, H, r.cx, H / 2, r.z0 + 0.22, 0); wall(L, H, r.x0 + 0.22, H / 2, r.cz, Math.PI / 2); 
    { const o = doorInto('office'), e = r.x1 - 0.22, a = o.c - DOOR.w / 2, b = o.c + DOOR.w / 2; wall(a - r.z0, H, e, H / 2, (a + r.z0) / 2, -Math.PI / 2); wall(r.z1 - b, H, e, H / 2, (b + r.z1) / 2, -Math.PI / 2); wall(DOOR.w, H - DOOR.h, e, (H + DOOR.h) / 2, o.c, -Math.PI / 2); }
    const a = d.c - DOOR.w / 2, b = d.c + DOOR.w / 2, z = r.z1 - 0.22;
    wall(a - r.x0, H, (a + r.x0) / 2, H / 2, z, Math.PI); wall(r.x1 - b, H, (b + r.x1) / 2, H / 2, z, Math.PI); wall(DOOR.w, H - DOOR.h, d.c, (H + DOOR.h) / 2, z, Math.PI);
    this.mesh(new THREE.PlaneGeometry(W, L).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3d3a44, roughness: 0.9 }), r.cx, H, r.cz, false);
    const g = new THREE.PlaneGeometry(W, L).rotateX(-Math.PI / 2), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * W, u.getY(i) * L);
    this.mesh(g, new THREE.MeshStandardMaterial({ ...T.concrete('#6d6872', 5, false), roughness: 1 }), r.cx, 0, r.cz, false);
    const parts = [], trim = [], tube = (r0, r1, h, x, y, zz) => { const c = new THREE.CylinderGeometry(r0, r1, h, 24), q = c.attributes.uv; for (let i = 0; i < q.count; i++) q.setXY(i, q.getX(i) * 4.7, q.getY(i) * h); return c.translate(x, y, zz); };
    for (const [x, zz] of COLUMNS) { parts.push(tube(0.72, 0.78, H, x, H / 2, zz), tube(0.9, 1, 0.5, x, 0.25, zz), tube(1.15, 0.75, 0.9, x, 15.2, zz)); trim.push(new THREE.TorusGeometry(0.79, 0.05, 8, 28).rotateX(Math.PI / 2).translate(x, 3.6, zz)); }
    this.mesh(mergeGeometries(parts), stone); this.mesh(mergeGeometries(trim), gold);
    // Two short walls join the open side to the doorway, and a stone ring ties the columns together.
    const ring = COLUMNS.map(([x, zz], i) => { const [x2, z2] = COLUMNS[(i + 1) % 8]; return boxUV(Math.hypot(x2 - x, z2 - zz), 0.7, 0.7).rotateY(-Math.atan2(z2 - zz, x2 - x)).translate((x + x2) / 2, 15.9, (zz + z2) / 2); });
    const [p, q] = [COLUMNS[0], COLUMNS[1]]; ring.push(boxUV(0.7, H, r.z1 - p[1]).translate(p[0], H / 2, (r.z1 + p[1]) / 2), boxUV(r.x1 - q[0], H, 0.7).translate((r.x1 + q[0]) / 2, H / 2, q[1]));
    this.mesh(mergeGeometries(ring), stone);
    // A great ring of light hangs over the spire.
    this.mesh(new THREE.TorusGeometry(5.2, 0.09, 10, 72).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffdca0).multiplyScalar(2) }), TOWER.x, 18.2, TOWER.z, false);
    this.mesh(new THREE.TorusGeometry(5.2, 0.16, 10, 72).rotateX(Math.PI / 2), gold, TOWER.x, 18.42, TOWER.z, false);
    this.mesh(mergeGeometries([0, 1, 2, 3].map((i) => new THREE.CylinderGeometry(0.02, 0.02, H - 18.4, 6).translate(TOWER.x + 5.2 * Math.cos(0.8 + i * 1.571), (H + 18.4) / 2, TOWER.z + 5.2 * Math.sin(0.8 + i * 1.571)))), gold, 0, 0, 0, false);
  }

  // Each room is shut off by a steel roller door that carries a poster for what is behind it.
  doors() {
    const slat = document.createElement('canvas'); slat.width = 16; slat.height = 64; const q = slat.getContext('2d'), gr = q.createLinearGradient(0, 0, 0, 64);
    for (const [t, c] of [[0, '#5d666e'], [0.12, '#aeb7bd'], [0.5, '#8d979e'], [0.88, '#6b757d'], [1, '#2f363c']]) gr.addColorStop(t, c);
    q.fillStyle = gr; q.fillRect(0, 0, 16, 64);
    const st = new THREE.CanvasTexture(slat); st.colorSpace = THREE.SRGBColorSpace; st.wrapS = st.wrapT = THREE.RepeatWrapping; st.repeat.set(1, 22); st.anisotropy = 8;
    const steel = new THREE.MeshStandardMaterial({ map: st, roughness: 0.45, metalness: 0.45 });
    this.shutters = DOORS.map((d) => {
      const g = new THREE.Group(); g.position.set(d.x, 0, d.z); g.rotation.y = d.axis === 'x' ? -d.dir * Math.PI / 2 : d.dir < 0 ? 0 : Math.PI; // +z faces the room you come from
      const add = (geo, m, x, y, z, parent = g) => { const k = new THREE.Mesh(geo, m); k.position.set(x, y, z); k.receiveShadow = true; parent.add(k); return k; };
      for (const e of [-1, 1]) add(new THREE.BoxGeometry(0.16, DOOR.h, 0.62), this.frame, e * DOOR.w / 2, DOOR.h / 2, 0);
      add(new THREE.BoxGeometry(DOOR.w + 0.16, 0.18, 0.62), this.frame, 0, DOOR.h, 0);
      add(new THREE.CylinderGeometry(0.24, 0.24, DOOR.w, 20).rotateZ(Math.PI / 2), this.frame, 0, DOOR.h + 0.28, 0.42);
      const gate = new THREE.Group(); g.add(gate);
      add(new THREE.BoxGeometry(DOOR.w, DOOR.h, 0.08), steel, 0, DOOR.h / 2, 0, gate);
      const c = document.createElement('canvas'); c.width = 896; c.height = 640;
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      add(new THREE.PlaneGeometry(2.8, 2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, color: 0xc4c4c4, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.06 }), 0, 1.72, 0.06, gate);
      this.scene.add(g);
      const id = d.b;
      this.textSign(4.6, 0.77, (k, w, h) => this.tag(k, w, h, ROOM[id].name, id === 'office' ? 'Staff only' : ROOM[id].y > 0 ? 'Up the stairs' : ROOM[id].y < 0 ? 'Down the stairs' : 'Bouldering', ROOM_COLOR[id]), d.x - (d.axis === 'x' ? d.dir * 0.26 : 0), 4.5, d.z - (d.axis === 'z' ? d.dir * 0.26 : 0), [g.rotation.y]);
      return { d, gate, open: 0, paint: () => { this.poster(c.getContext('2d'), id); t.needsUpdate = true; } };
    });
  }
  poster(c, id) {
    if (id === 'office') {
      c.fillStyle = ROOM_COLOR.office; c.fillRect(0, 0, 896, 640); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 130px Bahnschrift, "Arial Narrow", Arial'; c.fillText('The Office', 448, 210, 820);
      c.font = '600 56px Bahnschrift, "Arial Narrow", Arial'; c.fillText('Staff only. Spare key inside', 448, 350, 820); c.fillStyle = 'rgba(16,24,40,.88)'; c.fillRect(0, 512, 896, 128); c.fillStyle = '#fff'; c.font = '800 58px Bahnschrift, "Arial Narrow", Arial'; c.fillText('Opens when every hold is clean', 448, 580, 840); c.textAlign = 'left'; return;
    }
    const area = this.gym.areas.find((a) => a.id === id), next = this.game.nextArea()?.id === id, price = area.cost;
    c.fillStyle = ROOM_COLOR[id]; c.fillRect(0, 0, 896, 640);
    c.fillStyle = 'rgba(0,0,0,.16)'; for (const [x, y, r] of [[790, 90, 150], [60, 600, 190], [700, 610, 70]]) { c.beginPath(); c.ellipse(x, y, r, r * 0.72, 0.5, 0, 7); c.fill(); }
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 22; c.strokeStyle = '#fff'; c.beginPath(); c.arc(448, 128, 46, Math.PI, 0); c.lineTo(494, 160); c.moveTo(402, 128); c.lineTo(402, 160); c.stroke(); c.beginPath(); c.roundRect(376, 150, 144, 112, 18); c.fill();
    c.fillStyle = ROOM_COLOR[id]; c.beginPath(); c.arc(448, 200, 15, 0, 7); c.fill(); c.fillRect(441, 202, 14, 32);
    c.fillStyle = '#fff'; c.font = '800 104px Bahnschrift, "Arial Narrow", Arial'; c.fillText(ROOM[id].name, 448, 360, 820);
    c.font = '600 50px Bahnschrift, "Arial Narrow", Arial'; c.fillText(`${this.gym.routes.filter((r) => r.area === area.index).length} routes, V${area.grades[0]} to V${area.grades[1]}`, 448, 448, 820);
    c.fillStyle = 'rgba(16,24,40,.88)'; c.fillRect(0, 512, 896, 128); c.fillStyle = '#fff'; c.font = '800 66px Bahnschrift, "Arial Narrow", Arial';
    const wait = next && this.game.short(area); c.fillText(wait ? `Clean 75% of ${the(this.game.before(area).name)} first` : next ? (price ? `Press E to open for $${price >= 1e6 ? price / 1e6 + 'M' : price.toLocaleString()}` : 'Press E to open, free') : `Open ${the(this.game.nextArea()?.name ?? '')} first`, 448, 580, 840);
    c.textAlign = 'left';
  }
  moveDoors(dt) {
    for (const s of this.shutters) {
      const to = this.game.isOpen(s.d.b) ? 1 : 0;
      if (s.open === to) continue;
      s.open += Math.sign(to - s.open) * Math.min(Math.abs(to - s.open), dt * 0.7);
      s.gate.position.y = s.open * (DOOR.h - 0.05); s.gate.scale.y = Math.max(0.02, 1 - s.open * 0.98); // rolls up into its drum
      s.gate.visible = s.open < 1;
    }
  }

  hall() {
    const { x: X, z: Z, h: H } = HALL;
    const uv = (g, sx, sy) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * sx, a.getY(i) * sy); return g; };
    const floor = new THREE.MeshStandardMaterial({ ...T.concrete('#5f605f'), roughness: 1, metalness: 0 });
    for (const [w, d, x, z] of [[90, 72, -15, 0], [30, 48, 45, 12]]) this.mesh(uv(new THREE.PlaneGeometry(w, d), w, d).rotateX(-Math.PI / 2), floor, x, 0, z, false); // leaves a hole for the pit
    const brick = this.brick = new THREE.MeshStandardMaterial({ ...T.brick(), roughness: 0.95 });
    for (const [w, x, z, ry] of [[X * 2 - 30, 15, -Z, 0], [Z * 2, -X, 0, Math.PI / 2]]) {
      this.mesh(uv(new THREE.PlaneGeometry(w, H + 3), w, H + 3), brick, x, H / 2 - 1.5, z, false).rotation.y = ry;
    }
    // The east wall, with a gap for the Greenhouse door.
    { const d = doorInto('garden'), lo = d.c - DOOR.w / 2, hi = d.c + DOOR.w / 2; for (const [w, h, y, z] of [[lo + Z, H + 3, H / 2 - 1.5, (lo - Z) / 2], [Z - hi, H + 3, H / 2 - 1.5, (Z + hi) / 2], [DOOR.w, H - DOOR.h, (H + DOOR.h) / 2, d.c]]) this.mesh(uv(new THREE.PlaneGeometry(w, h), w, h), brick, X, y, z, false).rotation.y = -Math.PI / 2; }
    // The front wall, with a gap for the doors.
    const { x: ex, w: ew, h: eh } = ENTRANCE, a = ex - ew / 2, b = ex + ew / 2;
    for (const [w, h, x, y] of [[a + X, H + 3, (a - X) / 2, H / 2 - 1.5], [X - b, H + 3, (X + b) / 2, H / 2 - 1.5], [ew, H - eh, ex, (H + eh) / 2]]) this.mesh(uv(new THREE.PlaneGeometry(w, h), w, h), brick, x, y, Z, false).rotation.y = Math.PI;
    const roof = new THREE.MeshStandardMaterial({ color: 0x4b5157, roughness: 0.8, side: THREE.DoubleSide });
    this.mesh(new THREE.PlaneGeometry(X * 2, Z * 2).rotateX(Math.PI / 2), roof, 0, H, 0, false);
    const steel = new THREE.MeshStandardMaterial({ color: 0x3a4047, roughness: 0.5, metalness: 0.7 });
    const bars = [];
    const bar = (w, h, d, x, y, z, rz = 0) => bars.push(new THREE.BoxGeometry(w, h, d).rotateX(rz).translate(x, y, z));
    for (let x = -50; x <= 50; x += 10) {
      bar(0.22, 0.22, Z * 2, x, H - 0.25, 0); bar(0.18, 0.18, Z * 2, x, H - 1.6, 0);
      for (let z = -Z + 1.5; z < Z; z += 3) bar(0.09, 0.09, 1.95, x, H - 0.92, z, (Math.round((z + Z) / 3) % 2 ? 1 : -1) * 0.76);
    }
    for (const z of [-20, 0, 20]) bar(X * 2, 0.16, 0.16, 0, H - 1.7, z);
    this.mesh(mergeGeometries(bars), steel, 0, 0, 0, false);
    // vents
    const duct = new THREE.MeshStandardMaterial({ color: 0xb9bec2, roughness: 0.35, metalness: 0.85 });
    for (const z of [-24, 12]) this.mesh(new THREE.CylinderGeometry(0.5, 0.5, X * 2 - 6, 20).rotateZ(Math.PI / 2), duct, 0, H - 2.3, z, false);
    // strip lamps, then windows
    const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.85, 1.72), fog: false });
    const strips = [];
    for (let x = -45; x <= 45; x += 10) for (let z = -28; z <= 28; z += 8) strips.push(new THREE.BoxGeometry(0.28, 0.08, 3.4).translate(x, H - 1.95, z));
    this.mesh(mergeGeometries(strips), lamp, 0, 0, 0, false);
    this.strips = lamp; this.outside = new Sky(this.scene);
  }

  walls() {
    const mat = dustable(new THREE.MeshStandardMaterial({ ...T.vinyl('#26364d'), roughness: 0.55 }), 0.34);
    this.dusty = []; // { panels, runs: [attribute, first, count], now }: the dust on each piece follows how clean those panels are
    const settle = (attr, first, count, panels) => { const key = panels.map((p) => p.index).join(), d = this.dusty.find((q) => q.key === key) ?? this.dusty[this.dusty.push({ key, panels, runs: [], now: 1 }) - 1]; d.runs.push([attr, first, count]); };
    const ply = new THREE.MeshStandardMaterial({ color: 0xa98458, roughness: 0.85, side: THREE.DoubleSide });
    const build = (tris, material, cast = true) => { // tris: [three points, three uvs, colour]
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flatMap((t) => t[0].flat()), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(tris.flatMap((t) => t[1].flat()), 2));
      if (tris[0][2]) g.setAttribute('color', new THREE.Float32BufferAttribute(tris.flatMap((t) => [t[2], t[2], t[2]].flatMap((c) => [c.r, c.g, c.b])), 3));
      if (tris[0][3]) {
        const attr = new THREE.Float32BufferAttribute(new Float32Array(tris.length * 3).fill(1), 1); g.setAttribute('aDust', attr);
        for (let i = 0, j; i < tris.length; i = j) { for (j = i; tris[j]?.[3] === tris[i][3]; j++); settle(attr, i * 3, (j - i) * 3, [tris[i][3]]); }
      }
      g.computeVertexNormals(); return this.mesh(g, material, 0, 0, 0, cast);
    };
    const quad = (a, b, c, d) => [[[a, b, c], [[0, 0], [1, 0], [1, 1]]], [[a, c, d], [[0, 0], [1, 1], [0, 1]]]];
    this.gym.areas.forEach((area) => {
      const paint = dustable(new THREE.MeshStandardMaterial({ ...T.plywood(PAINT[area.id]), roughness: 0.9, vertexColors: true }), area.id === 'night' ? 0.2 : 0.42), under1 = []; // under1: the panels above each pad
      const facets = [], body = [], pads = [], plain = new THREE.Color(1, 1, 1), rand = T.rng(500 + area.index);
      // Accents multiply the paint underneath, so divide that out to get the colour we asked for.
      const under = new THREE.Color(PAINT[area.id].base), tint = ACCENT[area.id].map((h) => { const c = new THREE.Color(h); return new THREE.Color(Math.min(2.2, c.r / under.r), Math.min(2.2, c.g / under.g), Math.min(2.2, c.b / under.b)); });
      for (const p of area.panels) {
        // The climbing face: every fold is a real edge. Runs of neighbouring facets share an accent.
        const accent = tint[Math.floor(rand() * tint.length)], bend = rand() * 6, own = p.board ? null : (u, v) => (Math.sin(u * 0.9 + bend) + Math.sin(v * 0.75 + bend * 2) > 0.75 ? accent : plain);
        const boardTris = [];
        for (let j = 0; j + 1 < p.vs.length; j++) for (let i = 0; i + 1 < p.us.length; i++) {
          const c = [[p.us[i], p.vs[j]], [p.us[i + 1], p.vs[j]], [p.us[i + 1], p.vs[j + 1]], [p.us[i], p.vs[j + 1]]], at = [p.out[j][i], p.out[j][i + 1], p.out[j + 1][i + 1], p.out[j + 1][i]];
          const point = (k) => [0, 1, 2].map((q) => [p.x, p.y, p.z][q] + p.right[q] * c[k][0] + p.up[q] * c[k][1] + p.normal[q] * at[k]);
          for (const t of p.flip[j][i] ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]]) (p.board ? boardTris : facets).push([t.map(point), t.map((k) => c[k]), p.board ? undefined : own((c[t[0]][0] + c[t[1]][0] + c[t[2]][0]) / 3, (c[t[0]][1] + c[t[1]][1] + c[t[2]][1]) / 3), p]);
        }
        if (p.board) build(boardTris, dustable(new THREE.MeshStandardMaterial({ ...T.plywood(PAINT[p.board]), roughness: 0.9 }), 0.2));
        const s = Math.sin(p.yaw), c = Math.cos(p.yaw), lean = Math.sin(p.tilt) * p.h, top = Math.cos(p.tilt) * p.h, w = p.w / 2, spot = (x, y, z) => [p.x + c * x + s * z, p.y + y, p.z - s * x + c * z];
        if (p.island) continue;
        // A solid wedge behind the face, with a flat back.
        const back = -Math.max(p.depth, -lean + 0.4), [A, B, C, E0, E, F, G, K] = [spot(-w, 0, 0), spot(w, 0, 0), spot(w, top, lean), spot(-w, top, lean), spot(-w, 0, back), spot(w, 0, back), spot(w, top, back), spot(-w, top, back)];
        body.push(...quad(B, F, G, C), ...quad(E, A, E0, K), ...quad(E0, C, G, K), ...quad(F, E, K, G));
        const reach = Math.max(0, lean) + 3.2, m = new THREE.BoxGeometry(p.w, 0.12, reach), u = m.attributes.uv, pos = m.attributes.position; for (let k = 0; k < u.count; k++) u.setXY(k, pos.getX(k), pos.getZ(k));
        (this.soft ??= []).push([p.x, p.z, s, c, p.w / 2, reach, 0]);
        under1.push([p]); pads.push(m.rotateY(p.yaw).translate(p.x + s * reach / 2, p.y - 0.005 + (p.index % 3) * 0.003, p.z + c * reach / 2));
      }
      for (const isle of this.gym.islands.filter((q) => q.room === area.room)) {
        // Corner pieces close the gaps that overhanging faces leave, and a lid closes the top.
        const accent = tint[tint.length - 1];
        isle.corners.forEach(([a, b, d], i) => { const w = Math.hypot(b[0] - d[0], b[2] - d[2]), h = b[1] - a[1]; facets.push([[a, b, d], [[w / 2, 0], [w, h], [0, h]], accent, isle.panels[i % isle.panels.length]]); });
        const n = isle.tops.length, mid = [isle.x, Math.max(...isle.tops.map((q) => q[1])) + 0.12, isle.z];
        isle.tops.forEach((q, i) => body.push([[mid, q, isle.tops[(i + 1) % n]], [[0, 0], [1, 0], [1, 1]]]));
        const R = Math.max(...isle.tops.map((q) => Math.hypot(q[0] - isle.x, q[2] - isle.z))) + 2, k = isle.panels.length, m = new THREE.CylinderGeometry(R, R, 0.12, k), u = m.attributes.uv, pos = m.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, pos.getX(i), pos.getZ(i));
        this.soft.push([isle.x, isle.z, 0, 0, 0, 0, R * Math.cos(Math.PI / k)]);
        under1.push(isle.panels); pads.push(m.rotateY(isle.panels[0].yaw + Math.PI / k).translate(isle.x, isle.y + 0.006, isle.z));
      }
      build(facets, paint); if (body.length) build(body, ply);
      const soft = mergeGeometries(pads), attr = new THREE.Float32BufferAttribute(new Float32Array(soft.attributes.position.count).fill(1), 1); soft.setAttribute('aDust', attr);
      let from = 0; pads.forEach((g, i) => { const n = g.attributes.position.count; settle(attr, from, n, under1[i]); from += n; });
      this.mesh(soft, mat, 0, 0, 0, false);
    });
  }
  // The dust on walls and mats thins out as their holds come clean. dt = Infinity jumps straight there.
  stepDust(dt) {
    if (dt !== Infinity && (this.dustClock = (this.dustClock ?? 0) + dt) < 0.1) return; // ten times a second is plenty
    const k = dt === Infinity ? 1 : 1 - Math.exp(-this.dustClock * 2.5); this.dustClock = 0;
    for (const d of this.dusty) {
      if (d.stale === false) continue;
      let left = 0, all = 0; for (const p of d.panels) { all += p.holds.length; for (const h of p.holds) if (this.game.left[h.id] > 0) left++; }
      const goal = all ? left / all : 0; d.now += (goal - d.now) * k; if (Math.abs(goal - d.now) < 0.004) { d.now = goal; d.stale = false; }
      for (const [attr, first, count] of d.runs) { attr.array.fill(d.now, first, first + count); attr.needsUpdate = true; }
    }
  }
  // Light a hold up for a moment. A delay makes a run of them light up one after another.
  flash(id, delay = 0) { (this.flashes ??= new Map()).set(id, -delay); }
  stepFlashes(dt) {
    for (const [id, t0] of this.flashes ?? []) {
      const t = t0 + dt / 0.55, s = this.slot[id].hold, over = t >= 1 || this.game.left[id] > 0;
      if (over) this.flashes.delete(id); else this.flashes.set(id, t);
      if (t > 0 && this.game.left[id] <= 0) { s.chalk.array[s.i] = over ? 0 : -((1 - t) ** 1.5); s.chalk.needsUpdate = true; }
    }
  }
  // A whole room is clean: a wave of light rolls out over every hold in it, and paper confetti comes down in its colours.
  celebrate(area) {
    const { x, y, z } = this.camera.position, pal = [ROOM_COLOR[area.id], '#ffc21a', '#f7f8f6', '#16b364', '#ff5fae'].map((c) => new THREE.Color(c).getHex());
    for (const p of area.panels) for (const h of p.holds) this.flash(h.id, Math.hypot(h.x - x, h.y - y, h.z - z) * 0.11);
    if (roomAt(x, z).id !== area.id) return;
    this.cheer = 1;
    for (let i = 0; i < 260; i++) { const a = Math.random() * 6.283, d = 1.5 + Math.random() * 7; this.spawn(V(x + Math.cos(a) * d, y + 1.5 + Math.random() * 4, z + Math.sin(a) * d), V((Math.random() - 0.5) * 0.8, 0.4 + Math.random(), (Math.random() - 0.5) * 0.8), 2.5 + Math.random() * 2.5, 0.035 + Math.random() * 0.04, 1, pal[i % 5], 0.9); }
  }
  // Specks of chalk hang in the air of a dirty room and thin out as it gets clean.
  motes(dt) {
    const dirt = 1 - (this.clean ?? 1); if (dirt < 0.02 || (this.moteClock = (this.moteClock ?? 0) + dt * dirt) < 0.12) return; this.moteClock = 0;
    const { x, y, z } = this.camera.position, a = Math.random() * 6.283, d = 1.5 + Math.random() * 6;
    this.spawn(V(x + Math.cos(a) * d, Math.max(0.3, y - 1 + Math.random() * 3), z + Math.sin(a) * d), V((Math.random() - 0.5) * 0.3, 0.05, (Math.random() - 0.5) * 0.3), 5, 0.014 + Math.random() * 0.016, 0.4, 0xf7f3e6, 0.012);
  }

  holds() {
    const geos = KINDS.map((k) => SHAPES[k.name]()), mats = {}, matFor = (glow, f) => (mats[f + glow] ??= holdMaterial(glow, f));
    this.slot = new Array(this.gym.holds.length);
    const haloMat = new THREE.MeshStandardMaterial({ color: 0xe9e9e4, map: null, alphaMap: null, roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const puff = this.puff = T.puff();
    haloMat.onBeforeCompile = (s) => {
      s.uniforms.uPuff = { value: puff };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aChalk; varying float vC; varying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC=aChalk; vP=uv;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uPuff; varying float vC; varying vec2 vP;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= texture2D(uPuff,vP).a*max(vC,0.)*.62;');
    };
    const basis = new THREE.Matrix4(), q = new THREE.Quaternion(), spin = new THREE.Quaternion(), M = new THREE.Matrix4(), col = new THREE.Color();
    const Zax = V(0, 0, 1), face = new THREE.Quaternion();
    for (const p of this.gym.panels) {
      q.setFromRotationMatrix(basis.makeBasis(V(...p.right), V(...p.up), V(...p.normal)));
      const area = this.gym.areas[p.area];
      const add = (geo, mat, list, halo) => {
        const g = geo.clone(), mesh = new THREE.InstancedMesh(g, mat, list.length), chalk = new THREE.InstancedBufferAttribute(new Float32Array(list.length), 1);
        g.setAttribute('aChalk', chalk);
        if (!halo) g.setAttribute('aGold', new THREE.InstancedBufferAttribute(Float32Array.from(list, (h) => (h.gold || h.silver ? 1 : 0)), 1));
        list.forEach((h, i) => {
          spin.setFromAxisAngle(Zax, h.spin); // sit flat on the facet underneath
          const n = wallNormal(p, h.u, h.v); face.setFromUnitVectors(V(...p.normal), V(...n)).multiply(q);
          const lift = halo ? 0.014 : 0, s = halo ? h.r * 2.6 + 0.2 : h.r;
          M.compose(V(h.x + n[0] * lift, h.y + n[1] * lift, h.z + n[2] * lift), face.multiply(spin), V(s, s, halo ? 1 : s));
          mesh.setMatrixAt(i, M);
          if (!halo) mesh.setColorAt(i, col.setHex(h.gold ? GOLD : h.silver ? SILVER : h.color));
          (this.slot[h.id] ??= {})[halo ? 'halo' : 'hold'] = { chalk, i, mesh };
        });
        mesh.castShadow = !halo; mesh.receiveShadow = true; mesh.computeBoundingSphere(); this.scene.add(mesh); (p.meshes ??= []).push(mesh);
      };
      for (let k = 0; k < KINDS.length; k++) { const list = p.holds.filter((h) => h.kind === k); if (list.length) add(geos[k], matFor(p.board === 'glow' ? 1.5 : area.id === 'night' ? 0.85 : 0, KINDS[k].finish), list, false); }
      add(new THREE.PlaneGeometry(1, 1), haloMat, p.holds, true);
    }
    this.refreshChalk();
  }

  // Rooms only see each other through open doorways: follow the view from door to door and
  // skip the holds in every room it never reaches.
  cull(x, z) {
    const seen = new Set(), TAU = Math.PI * 2, wrap = (a) => a - TAU * Math.round(a / TAU);
    const look = (id, mid, half, came) => {
      seen.add(id);
      for (const s of this.shutters) {
        const d = s.d;
        if (d === came || !s.open || (d.a !== id && d.b !== id)) continue;
        const to = d.a === id ? d.b : d.a, w = DOOR.w / 2 + 0.3, [ex, ez] = d.axis === 'x' ? [0, w] : [w, 0];
        if (Math.hypot(d.x - x, d.z - z) < DOOR.w) { look(to, mid, half, d); continue; } // in the doorway: see everything
        const a = Math.atan2(d.z - ez - z, d.x - ex - x), b = wrap(Math.atan2(d.z + ez - z, d.x + ex - x) - a), dm = wrap(a + b / 2 - mid), dh = Math.abs(b) / 2;
        const lo = Math.max(-half, dm - dh), hi = Math.min(half, dm + dh);
        if (lo < hi) look(to, mid + (lo + hi) / 2, (hi - lo) / 2, d);
      }
    };
    look(roomAt(x, z).id, 0, Math.PI, null);
    for (const p of this.gym.panels) { const on = seen.has(p.room); if (p.meshes[0].visible !== on) for (const m of p.meshes) m.visible = on; }
    return seen;
  }

  setChalk(id) {
    const f = this.game.left[id] / this.game.hardness(this.gym.holds[id]);
    if (f <= 0) for (const d of (this.dustBy ??= this.dustIndex()).get(this.gym.holds[id].panel) ?? []) d.stale = true;
    for (const s of [this.slot[id].hold, this.slot[id].halo]) if (s.chalk.array[s.i] !== f) { s.chalk.array[s.i] = f; s.chalk.needsUpdate = true; }
  }
  dustIndex() { const by = new Map(); for (const d of this.dusty) for (const p of d.panels) by.set(p.index, [...(by.get(p.index) ?? []), d]); return by; }
  refreshChalk() { this.flashes?.clear(); this.cheer = 0; this.clean = undefined; for (let i = 0; i < this.gym.holds.length; i++) this.setChalk(i); for (const d of this.dusty) d.stale = true; this.stepDust(Infinity); }

  desk() {
    const wood = new THREE.MeshStandardMaterial({ color: 0x9c6b3f, roughness: 0.55 }), dark = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.5 });
    const { x, z } = DESK;
    this.mesh(new RoundedBoxGeometry(4.6, 1.0, 0.9, 3, 0.04), dark, x, 0.5, z);
    this.mesh(new RoundedBoxGeometry(4.9, 0.08, 1.15, 3, 0.03), wood, x, 1.04, z);
    this.mesh(new RoundedBoxGeometry(0.62, 0.4, 0.04, 2, 0.015), dark, x - 1, 1.38, z).rotation.y = 0.3;
    this.mesh(new THREE.CylinderGeometry(0.03, 0.12, 0.16, 12), dark, x - 1, 1.14, z);
    // The scale you tip your chalk onto, and sacks of what you have already sold.
    const steel = new THREE.MeshStandardMaterial({ color: 0xc4c9cc, roughness: 0.25, metalness: 0.9 });
    this.mesh(new RoundedBoxGeometry(0.6, 0.12, 0.5, 2, 0.03), steel, x + 0.8, 1.14, z);
    this.mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.08, 28), steel, x + 0.8, 1.24, z);
    const sack = new THREE.MeshStandardMaterial({ color: 0xd9d4c6, roughness: 1 }), s = new THREE.SphereGeometry(0.42, 20, 14);
    const sp = s.attributes.position; for (let i = 0; i < sp.count; i++) { const y = sp.getY(i); sp.setXYZ(i, sp.getX(i) * (1 + 0.1 * Math.sin(i)), Math.max(-0.3, y * 1.15), sp.getZ(i) * (1 + 0.08 * Math.cos(i * 2))); } s.computeVertexNormals();
    for (const [dx, dz, y] of [[3.1, 0, 0.3], [3.9, 0.3, 0.3], [3.5, -0.6, 0.3], [3.5, 0, 0.88], [-3.2, 0.2, 0.3], [-3.7, -0.5, 0.3]]) this.mesh(s, sack, x + dx, y, z + dz).rotation.y = dx * 3;
    this.textSign(4.2, 0.8, (c, w, h) => this.tag(c, w, h, 'Front desk', 'Chalk bought here', '#16b364'), x, 3.3, z, [0, Math.PI]);
  }

  textSign(w, h, draw, x, y, z, yaws) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const paint = () => { draw(c.getContext('2d'), c.width, c.height); t.needsUpdate = true; };
    paint();
    const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.1, color: 0xb8b8b8 });
    for (const ry of yaws) { const s = this.mesh(new THREE.PlaneGeometry(w, h), m, x + Math.sin(ry) * 0.03, y, z + Math.cos(ry) * 0.03, false); s.rotation.y = ry; }
    return paint;
  }

  // Looks like a paper route tag held up with a strip of coloured tape.
  tag(c, w, h, title, sub, color) {
    c.fillStyle = '#f4f1e8'; c.fillRect(0, 0, w, h); c.fillStyle = color; c.fillRect(0, 0, w * 0.045, h);
    c.fillStyle = '#17191c'; c.textBaseline = 'middle'; c.font = `800 ${h * 0.42}px Bahnschrift, "Arial Narrow", Arial`; c.fillText(title, w * 0.08, h * 0.36, w * 0.88);
    c.font = `600 ${h * 0.22}px Bahnschrift, "Arial Narrow", Arial`; c.fillStyle = '#4d5359'; c.fillText(sub, w * 0.08, h * 0.76, w * 0.88);
  }

  signs() {
    this.areaPaint = this.gym.areas.map((a, i) => {
      const ps = a.panels, zone = ROOM[a.room], twin = !a.sign, [sx, sz, deg] = a.sign ?? [0, -2, 0], yaw = (deg * Math.PI) / 180;
      const main = ps.filter((p) => !twin && Math.abs(Math.sin((p.yaw - yaw) / 2)) < 0.05 && !p.board);
      const y = twin ? 5.2 : Math.min(zone.ceil - 0.6, zone.y + Math.max(...main.map((p) => p.h * Math.cos(p.tilt))) + 0.7);
      const fwd = twin ? 0 : Math.max(0, ...main.map((p) => Math.sin(p.tilt) * p.h)) + 0.1, w = a.id === 'great' ? 14 : 5.4;
      return this.textSign(w, w / 6, (c, cw, ch) => {
        const left = this.game.areaLeft[i];
        this.tag(c, cw, ch, a.name, left ? `${left.toLocaleString()} of ${a.count.toLocaleString()} holds to go` : 'Spotless', ROOM_COLOR[a.id]);
      }, sx + Math.sin(yaw) * fwd, y, sz + Math.cos(yaw) * fwd, twin ? [0, Math.PI] : [yaw]);
    });
    this.routeTags();
    this.refreshAreas();
  }

  // A small card under every start hold: grade, name and the colour to follow.
  routeTags() {
    const C = 16, R = 40, cw = 256, ch = 100, c = document.createElement('canvas'); c.width = C * cw; c.height = R * ch; const q = c.getContext('2d'), pos = [], uv = [], nor = [];
    q.textBaseline = 'middle';
    this.gym.routes.forEach((r, i) => {
      const x = (i % C) * cw, y = Math.floor(i / C) * ch, p = this.gym.panels[r.panel], h = this.gym.holds[r.holds[0]], h2 = this.gym.holds[r.holds[1]];
      q.fillStyle = '#fbfbf8'; q.fillRect(x, y, cw, ch); q.fillStyle = '#' + r.color.toString(16).padStart(6, '0'); q.fillRect(x, y, 88, ch);
      q.fillStyle = '#fff'; q.font = '800 46px Bahnschrift, Arial'; q.textAlign = 'center'; q.fillText('V' + r.grade, x + 44, y + 52, 78);
      q.fillStyle = '#18202e'; q.textAlign = 'left'; q.font = '700 32px Bahnschrift, "Arial Narrow", Arial'; const [a, b] = r.name.split(' '); q.fillText(a, x + 98, y + 32, 150); q.fillText(b, x + 98, y + 68, 150);
      const u = Math.max(-p.w / 2 + 0.2, Math.min(p.w / 2 - 0.2, (h.u + h2.u) / 2)), v = 0.24, W = 0.17, H = 0.066, lift = Math.max(...[-W, 0, W].map((k) => relief(p, u + k, v + H)[0])) + 0.012, at = (du, dv) => [0, 1, 2].map((k) => [p.x, p.y, p.z][k] + p.right[k] * (u + du) + p.up[k] * (v + dv) + p.normal[k] * lift);
      const A = at(-W, -H), B = at(W, -H), D = at(W, H), E = at(-W, H), u0 = x / c.width, u1 = (x + cw) / c.width, v1 = 1 - y / c.height, v0 = 1 - (y + ch) / c.height;
      pos.push(...A, ...B, ...D, ...A, ...D, ...E); uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); for (let k = 0; k < 6; k++) nor.push(...p.normal);
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    this.mesh(g, new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }), 0, 0, 0, false);
  }

  refreshAreas() { for (const f of this.areaPaint) f(); for (const s of this.shutters) s.paint(); }

  props() {
    const wood = new THREE.MeshStandardMaterial({ color: 0xb98a5a, roughness: 0.6 });
    decorate(this);
    // Shoe rack behind the desk
    const rack = [], shoes = [];
    for (let y = 0; y < 5; y++) rack.push(new THREE.BoxGeometry(5, 0.04, 0.4).translate(0, 0.2 + y * 0.4, 0));
    for (const x of [-2.5, 0, 2.5]) rack.push(new THREE.BoxGeometry(0.05, 1.9, 0.4).translate(x, 0.95, 0));
    this.mesh(mergeGeometries(rack), wood, 9, 0, 19).rotation.y = Math.PI / 2;
    const shoe = mergeGeometries([new THREE.CapsuleGeometry(0.05, 0.16, 4, 10).rotateX(Math.PI / 2), new THREE.CylinderGeometry(0.045, 0.05, 0.1, 10).translate(0, 0.05, 0.06)]);
    const im = new THREE.InstancedMesh(shoe, new THREE.MeshStandardMaterial({ roughness: 0.7 }), 5 * 32);
    let n = 0; const pal = [0xd23b3b, 0x2f6fd0, 0x2a2d31, 0xe0a020, 0x3a9a6a], c = new THREE.Color();
    for (let y = 0; y < 5; y++) for (let i = 0; i < 32; i++) { this.dummy.position.set(9, 0.28 + y * 0.4, 19 - 2.35 + i * 0.15); this.dummy.rotation.set(0, Math.PI / 2, 0); this.dummy.updateMatrix(); im.setMatrixAt(n, this.dummy.matrix); im.setColorAt(n++, c.setHex(pal[Math.floor(i / 2 + y) % 5])); }
    im.castShadow = true; this.scene.add(im);
  }

  tools() {
    this.kit = new Kit(this.scene, { skin: 0xc08a66, cloth: 0x24406b, key: 'you', bare: true }); // your tools
    this.headPos = V(0, 0, 0);
    this.ring = this.mesh(new THREE.RingGeometry(0.965, 1, 56), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthTest: false, toneMapped: false }), 0, 0, 0, false);
    this.ring.renderOrder = 5;
  }

  hideTool() { this.kit.hide(); this.ring.visible = false; }
  puffDot() { const c = document.createElement('canvas'); c.width = c.height = 32; const q = c.getContext('2d'), g = q.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(0.5, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = g; q.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); }

  // aim: { point, panel, state } or null. swing: seconds of scrubbing so far, for the wobble.
  drawTool(dt, aim, brushing, swing) {
    const tier = this.game.levels.tool, cam = this.camera;
    const local = (x, y, z) => V(x, y, z).applyMatrix4(cam.matrixWorld), fwd = V(0, 0, -1).applyQuaternion(cam.quaternion), right = V(1, 0, 0).applyQuaternion(cam.quaternion);
    const hand = tier === 3 ? local(0.25, -0.3, -0.3) : local(tier ? 0.24 : 0.3, tier ? -0.3 : -0.3, tier ? -0.36 : -0.42);
    const on = brushing && aim?.state === 'ok', p = on && this.gym.panels[aim.panel];
    // At rest a longer pole sticks out further.
    const out = [0.3, 0.35, 0.4 + 0.07 * this.game.levels.pole, 0.75 + 0.1 * this.game.levels.hose][tier], idle = (this.idle = (this.idle ?? 0) + dt), rest = tier ? hand.clone().addScaledVector(fwd, out).add(V(0, 0.2, 0)) : local(0.25 + Math.sin(idle * 0.9) * 0.003, -0.17 + Math.sin(idle * 1.7) * 0.005, -0.5), goal = on ? aim.point.clone() : rest;
    if (on) {
      const R = Math.min(this.game.stats.radius * 0.6, 0.2), a = swing * [22, 20, 17, 8][tier];
      const du = Math.cos(a) * R * 0.7, dv = Math.sin(a * 0.83) * R;
      // Ride over the holds instead of sinking into them.
      let lift = 0; for (const h of p.holds) { const d = Math.hypot(h.u - aim.u - du, h.v - aim.v - dv) / (h.r + 0.05); if (d < 1) lift = Math.max(lift, h.r * 1.15 * Math.sqrt(1 - d * d)); }
      goal.addScaledVector(V(...p.right), du).addScaledVector(V(...p.up), dv).addScaledVector(V(...p.normal), 0.04 + lift);
    }
    // An arm is only so long: hold the hand brush on your line of sight at arm's length. It still
    // covers the hold you are scrubbing, and nothing has to stretch.
    if (on && tier === 0) { goal.sub(cam.position); goal.multiplyScalar(Math.min(1, 0.68 / goal.length())).add(cam.position); }
    if (this.headPos.distanceTo(cam.position) > 18) this.headPos.copy(rest);
    this.headPos.lerp(goal, 1 - Math.exp(-dt * (on ? 28 : 16)));
    const head = this.kit.heads[tier];
    // The hand brush floats: handle towards your right side, rocking with each stroke. At rest it is turned so you can see it.
    if (on) { face(head, V(...p.normal), UP); if (tier === 0) head.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 0.6 + Math.cos(swing * 22) * 0.12)); } else if (tier === 0) { head.quaternion.copy(cam.quaternion).multiply(REST); } else face(head, hand.clone().sub(this.headPos), UP);
    this.kit.quat.slerp(head.quaternion, 1 - Math.exp(-dt * 22));
    this.kit.pose({ tier, grip: hand, head: this.headPos, quat: this.kit.quat, shoulders: [local(0.2, -0.3, tier ? 0.1 : on ? -0.06 : 0.06), local(-0.17, -0.34, tier === 3 ? -0.02 : 0.04)], right, fwd, buzz: on ? Math.sin(swing * 60) * 0.0025 : 0 });
    if (tier === 3) {
      // Chalk streams off the wall and into the nozzle.
      if (on) for (let i = 0; i < 4; i++) {
        const a = Math.random() * 6.28, d = this.game.stats.radius * (0.5 + Math.random() * 0.7), from = aim.point.clone().addScaledVector(V(...p.right), Math.cos(a) * d).addScaledVector(V(...p.up), Math.sin(a) * d).addScaledVector(V(...p.normal), 0.12);
        this.spawn(from, this.headPos.clone().sub(from).multiplyScalar(4), 0.24, 0.1, 0.4, 0xffffff, 0);
      }
    }
    this.ring.visible = !!aim && aim.state !== 'far';
    if (this.ring.visible) {
      const n = V(...wallNormal(this.gym.panels[aim.panel], aim.u, aim.v));
      this.ring.position.copy(aim.point).addScaledVector(n, 0.03); this.ring.lookAt(this.ring.position.clone().add(n)); this.ring.scale.setScalar(this.game.stats.radius);
      this.ring.material.color.setHex(aim.state === 'ok' ? 0xffffff : 0xff4d4d);
    }
  }

  particles() {
    const N = this.N = 1800, g = new THREE.BufferGeometry();
    this.pt = { i: 0, pos: new Float32Array(N * 3), vel: new Float32Array(N * 3), col: new Float32Array(N * 3), a: new Float32Array(N * 2), life: new Float32Array(N), max: new Float32Array(N).fill(1), size: new Float32Array(N), alpha: new Float32Array(N), fall: new Float32Array(N) };
    g.setAttribute('position', new THREE.BufferAttribute(this.pt.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.pt.col, 3)); g.setAttribute('a', new THREE.BufferAttribute(this.pt.a, 2));
    this.ptMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: this.puff }, px: { value: 600 } },
      vertexShader: 'attribute vec3 color; attribute vec2 a; varying vec3 c; varying float o; uniform float px; void main(){ c=color; o=a.y; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(400., a.x*px/max(.1,-m.z)); }',
      fragmentShader: 'uniform sampler2D map; varying vec3 c; varying float o; void main(){ gl_FragColor=vec4(c, texture2D(map,gl_PointCoord).a*o); }' });
    this.points = new THREE.Points(g, this.ptMat); this.points.frustumCulled = false; this.scene.add(this.points);
  }
  spawn(p, v, life, size, alpha, color, fall = 0.6) {
    const q = this.pt, i = q.i = (q.i + 1) % this.N, c = (this.c ??= new THREE.Color()).setHex(color);
    q.pos.set([p.x, p.y, p.z], i * 3); q.vel.set([v.x, v.y, v.z], i * 3); q.col.set([c.r, c.g, c.b], i * 3);
    q.life[i] = q.max[i] = life; q.size[i] = size; q.alpha[i] = alpha; q.fall[i] = fall;
  }
  // A hold that comes clean jumps off the wall for a moment, in a ring of chalk and falling flakes.
  popHold(h) {
    const { mesh, i } = this.slot[h.id].hold, P = this.gym.panels[h.panel], right = V(...P.right), up = V(...P.up), out = V(...P.normal), at = V(h.x, h.y, h.z).addScaledVector(out, h.r * 0.4);
    if (!(this.pops ??= new Map()).has(h.id)) { const base = new THREE.Matrix4(); mesh.getMatrixAt(i, base); this.pops.set(h.id, { mesh, i, base, t: 0 }); }
    for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.283, v = right.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)).multiplyScalar(1.7 + h.r * 3).addScaledVector(out, 0.35); this.spawn(at, v, 0.5 + Math.random() * 0.25, 0.1 + h.r * 0.5, 0.42, 0xf7f6f0); }
    this.flakes(h, 10);
  }
  flakes(h, n) {
    const P = this.gym.panels[h.panel];
    for (let k = 0; k < n; k++) this.spawn(V(h.x + (Math.random() - 0.5) * h.r * 1.6, h.y + (Math.random() - 0.5) * h.r, h.z + (Math.random() - 0.5) * h.r * 1.6).addScaledVector(V(...P.normal), h.r * 0.6), V(...P.normal).multiplyScalar(0.3 + Math.random() * 0.7).add(V(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5)), 0.5 + Math.random() * 0.5, 0.012 + Math.random() * 0.022, 0.95, 0xf4f3ec, 7);
  }
  stepPops(dt) {
    for (const [id, q] of this.pops ?? []) {
      q.t += dt / 0.34;
      const s = q.t >= 1 ? 1 : 1 + 0.42 * Math.sin(q.t * 9.42) * (1 - q.t) ** 1.5; // springs out, then settles
      q.mesh.setMatrixAt(q.i, (this.popM ??= new THREE.Matrix4()).copy(q.base).scale(V(s, s, s))); q.mesh.instanceMatrix.needsUpdate = true;
      if (q.t >= 1) this.pops.delete(id);
    }
  }
  dust(h, n, speed = 0.7) {
    const P = this.gym.panels[h.panel];
    for (let i = 0; i < n; i++) {
      const v = V(P.normal[0], P.normal[1], P.normal[2]).multiplyScalar(0.25 + Math.random() * speed).add(V(Math.random() - 0.5, Math.random() - 0.4, Math.random() - 0.5).multiplyScalar(speed));
      this.spawn(V(h.x + (Math.random() - 0.5) * h.r, h.y + (Math.random() - 0.5) * h.r, h.z + (Math.random() - 0.5) * h.r).addScaledVector(V(...P.normal), h.r * 0.6), v, 0.6 + Math.random() * 1.1, 0.12 + Math.random() * 0.24, 0.3, 0xf2f1ea);
    }
  }
  sparkle(h, color, n = 14) {
    const P = this.gym.panels[h.panel];
    for (let i = 0; i < n; i++) this.spawn(V(h.x, h.y, h.z).addScaledVector(V(...P.normal), h.r), V(...P.normal).multiplyScalar(1.4).add(V(Math.random() - 0.5, Math.random() - 0.2, Math.random() - 0.5).multiplyScalar(3)), 0.5 + Math.random() * 0.6, 0.035 + Math.random() * 0.04, 1, color, 5);
  }
  stepParticles(dt) {
    const q = this.pt; let live = 0;
    for (let i = 0; i < this.N; i++) {
      if (q.life[i] <= 0) { q.a[i * 2 + 1] = 0; continue; }
      live++;
      q.life[i] -= dt; const t = Math.max(0, q.life[i] / q.max[i]), drag = q.fall[i] < 1 && q.fall[i] > 0 ? Math.exp(-dt * 2.4) : 1;
      for (let k = 0; k < 3; k++) { q.vel[i * 3 + k] *= drag; q.pos[i * 3 + k] += q.vel[i * 3 + k] * dt; }
      q.vel[i * 3 + 1] -= q.fall[i] * dt;
      q.a[i * 2] = q.size[i] * (q.fall[i] < 1 ? 1.9 - t : 1); q.a[i * 2 + 1] = q.alpha[i] * Math.min(1, t * 1.6);
    }
    if (!live && !this.points.visible) return; // nothing in the air: nothing to send to the graphics card
    this.points.visible = live > 0;
    for (const k of ['position', 'color', 'a']) this.points.geometry.attributes[k].needsUpdate = true;
  }

  // How far the crash mat lifts your feet here.
  matAt(x, z) { return this.soft.some(([px, pz, s, c, half, reach, R]) => { const dx = x - px, dz = z - pz; if (R) return Math.hypot(dx, dz) < R; const v = dx * s + dz * c; return v > 0 && v < reach && Math.abs(dx * c - dz * s) < half; }) ? 0.062 : 0.004; }
  // The helpers: same tools, same strokes and same chalk dust as you.
  drawPeople(dt, show) {
    const hs = show ? this.game.helpers : [], tier = this.game.levels.tool;
    this.blob ??= new THREE.MeshBasicMaterial({ color: 0x000000, map: this.puffDot(), transparent: true, opacity: 0.42, depthWrite: false });
    while (this.people.length < hs.length) this.people.push(new Person(this.scene, this.people.length, this.blob));
    this.people.forEach((g, i) => {
      const w = hs[i]; if (!w) { g.hide(); return; }
      const h = w.target >= 0 && this.gym.holds[w.target], P = h && this.gym.panels[h.panel];
      const target = h && { point: V(h.x, h.y, h.z), normal: V(...P.normal), right: V(...P.right), up: V(...P.up), lift: (du, dv) => { let up = 0; for (const o of P.holds) { const d = Math.hypot(o.u - h.u - du, o.v - h.v - dv) / (o.r + 0.05); if (d < 1) up = Math.max(up, o.r * 1.15 * Math.sqrt(1 - d * d)); } return up; } };
      const { on, head } = g.update(dt, w, tier, target, this.game.stats.radius, this.matAt(w.x, w.z));
      if (on && w.busy <= 0 && (g.puff = (g.puff ?? 0) - dt) < 0 && head.distanceTo(this.camera.position) < 25) { g.puff = 0.09; this.dust(h, 1); this.flakes(h, 1); }
    });
  }

  setQuality(q) {
    this.quality = q;
    this.composer?.dispose(); this.composer = null;
    this.renderer.setPixelRatio(q === 'high' ? Math.min(devicePixelRatio, 1.5) : q === 'medium' ? 1 : 0.75);
    if (q === 'high') {
      const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
      const c = this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 }));
      c.addPass(new RenderPass(this.scene, this.camera));
      const ao = new GTAOPass(this.scene, this.camera, size.x, size.y);
      const full = ao.setSize.bind(ao);
      ao.setSize = (w, h) => full(Math.ceil(w / 2), Math.ceil(h / 2)); // half size: far cheaper, looks the same
      ao.updateGtaoMaterial({ radius: 0.4, distanceExponent: 1.4, thickness: 1, scale: 1.25, samples: 12, screenSpaceRadius: false });
      ao.blendIntensity = 0.9;
      c.addPass(ao);
      c.addPass(new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.16, 0.5, 1));
      c.addPass(new OutputPass());
    }
    this.resize();
  }
  resize() {
    const w = innerWidth || 1, h = innerHeight || 1;
    this.renderer.setSize(w, h, false); this.composer?.setPixelRatio(this.renderer.getPixelRatio()); this.composer?.setSize(w, h);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.ptMat.uniforms.px.value = h * this.renderer.getPixelRatio() / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
  }
  render() {
    if (!this.renderer.shadowMap.needsUpdate) this.cull(this.camera.position.x, this.camera.position.z); // the one shadow pass needs every wall
    this.composer ? this.composer.render() : this.renderer.render(this.scene, this.camera); }
}
export { EYE };
