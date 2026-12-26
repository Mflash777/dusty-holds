// The world outside: the clock, the windows and the view through them. The view is painted by a
// shader on the glass itself, using the ray from your eye, so it shifts as you walk but nothing
// outside has to be built.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HALL, ROOM } from './gym.js';
import { daylight } from './daylight.js';

// room, which outside wall (x or z), centre along it, width, bottom, top, and where that wall is if it is not the hall's own. All of them sit clear of the climbing walls.
export const WINDOWS = [
  ['front', 'z', -23.4, 6, 6.6, 13], ['front', 'z', -16, 6, 6.6, 13], ['front', 'z', 16, 6, 6.6, 13], ['front', 'z', 23.4, 6, 6.6, 13],
  ['kids', 'z', -34.4, 6, 0.9, 5.7], ['kids', 'x', 19, 5, 4.7, 6.3], ['kids', 'x', 25, 5, 5.2, 6.3], ['kids', 'x', 31, 5, 4.7, 6.3],
  ['training', 'z', 33.4, 5, 0.9, 6.6],
  ['loft', 'x', -3, 5, 12.2, 15], ['loft', 'x', 3, 5, 12.2, 15], ['loft', 'x', 9, 5, 12.2, 15],
  ['night', 'x', 10.5, 2.3, 0.9, 7.5], ['night', 'x', -10.5, 2.3, 0.9, 7.5],
  ...[-22.5, -13.5, -4.5, 4.5, 13.5, 22.5].map((x) => ['great', 'z', x, 7, 10.8, 14]),
  ['cave', 'x', -10.6, 3.4, 1.1, 5], 
  ...[-43, -50, -57].map((z) => ['tower', 'x', z, 5, 16.4, 20.6]), ...[-52, -45, -38].map((x) => ['tower', 'z', x, 5, 16.4, 20.6, -64]), ['office', 'z', -25, 3.4, 1, 2.8, -46],
  // The Greenhouse is mostly glass: tall panes in the corners, and a band right round above the climbing walls.
  ['garden', 'z', 89, 4.4, 0.9, 9.4, 36], ['garden', 'z', 64.6, 5.4, 0.9, 9.4, 12], ['garden', 'z', 87.6, 7, 0.9, 9.4, 12], ...[66.5, 74.5, 82.5].flatMap((x) => [['garden', 'z', x, 7, 10.7, 12.5, 36], ['garden', 'z', x, 7, 10.7, 12.5, 12]]), ...[18, 24, 30].map((z) => ['garden', 'x', z, 5.4, 10.7, 12.5, 92]),
  ['pit', 'x', -30, 5, 9.7, 14], ['pit', 'x', -24, 5, 9.7, 14], ['pit', 'x', -18, 5, 9.7, 14], ['pit', 'z', 43, 6, 9.7, 14], ['pit', 'z', 50, 6, 9.7, 14], ['pit', 'z', 35, 6.4, 0.6, 6],
];
// The Boulder Hall is in the middle of the building, so it gets skylights, and so do The Tower and The Greenhouse: centre x, z, width, length, height.
export const SKYLIGHTS = [...[-15, -5, 5, 15].map((x) => [x, -2, 6.4, 11, HALL.h]), [-45.5, -50.5, 8, 8, 22], ...[66, 76, 86].map((x) => [x, 24, 8.6, 21, 13])];
// Where a window's wall stands, and which way is out.
export const wallOf = ([id, axis, , , , , at]) => { const r = ROOM[id]; at ??= axis === 'x' ? r.side * HALL.x : Math.sign(r.cz) * HALL.z; return { at, out: Math.sign(at - (axis === 'x' ? r.cx : r.cz)) }; };

const OUTSIDE = /* glsl */`
uniform float day, dusk, clock; uniform vec3 sun;
varying vec3 vPos;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 17.; a *= .5; } return s; }
// Where the ray leaves a circle of radius R round the gym: xz of the point, then its height.
vec3 ring(vec3 o, vec3 d, float R) { float a = max(dot(d.xz, d.xz), 1e-5), b = dot(o.xz, d.xz), t = (-b + sqrt(max(b * b - a * (dot(o.xz, o.xz) - R * R), 0.))) / a; return vec3(o.xz + d.xz * t, o.y + d.y * t); }
void main() {
  vec3 o = cameraPosition, d = normalize(vPos - o); float up = max(d.y, 0.), night = 1. - day;
  vec3 top = mix(vec3(.006, .012, .04), vec3(.12, .34, .78), day), low = mix(vec3(.03, .05, .11), vec3(.58, .76, .92), day);
  float toward = pow(max(dot(normalize(d.xz + 1e-4), normalize(sun.xz)), 0.), 2.);
  low = mix(low, mix(vec3(.5, .22, .34), vec3(1.25, .5, .16), toward), dusk * .85); top = mix(top, vec3(.16, .14, .36), dusk * .5);
  vec3 col = mix(low, top, pow(smoothstep(0., .75, up), .6 + .5 * dusk));
  // stars and moon
  vec2 sky = d.xz / (up + .35); vec2 cell = floor(sky * 60.), at = fract(sky * 60.) - .5; float h = hash(cell);
  col += night * night * step(.93, h) * smoothstep(.22, 0., length(at + (vec2(hash(cell + 3.), hash(cell + 7.)) - .5) * .5)) * (.5 + .5 * sin(clock * 1.5 + h * 400.)) * smoothstep(.02, .25, up) * vec3(.9, .95, 1.1);
  vec3 moon = normalize(vec3(-sun.x, -sun.y, sun.z)); float m = dot(d, moon);
  col += night * (smoothstep(.99925, .9994, m) * (.75 + .35 * noise(d.xy * 90.)) * vec3(1.5, 1.5, 1.4) + pow(max(m, 0.), 180.) * vec3(.12, .15, .22));
  // sun
  float s = max(dot(d, sun), 0.), above = smoothstep(-.12, .02, sun.y); vec3 warm = mix(vec3(1., .93, .75), vec3(1., .5, .18), dusk);
  col += above * (smoothstep(.9990, .9994, s) * 6. + pow(s, 350.) * .9 + pow(s, 14.) * .22) * warm;
  // clouds drift over
  float c = smoothstep(.48, .8, fbm(d.xz / (up + .12) * 1.1 + vec2(clock * .006, clock * .002))) * smoothstep(.0, .16, up);
  col = mix(col, mix(vec3(.035, .045, .08), vec3(1., 1., 1.02), day) + dusk * vec3(.35, .02, -.12) + above * pow(s, 8.) * .3 * warm, c * .8);
  // mountains, then hills with a town on them, then trees
  vec3 haze = mix(low, col, .3), lit = mix(vec3(.05, .07, .12), vec3(1.), day) + dusk * vec3(.12, -.12, -.2);
  vec3 p = ring(o, d, 900.); vec2 q = p.xy / 900.; float az = atan(p.y, p.x), peak = 50. + 230. * fbm(q * 3.2 + 5.) + 45. * noise(q * 22.) + 14. * noise(q * 70.);
  if (p.z < peak) { float rock = fbm(vec2(az * 26. + p.z * .012, p.z * .022)), snow = smoothstep(.42, .62, rock + (p.z - 110.) * .0045); col = mix(mix(vec3(.2, .27, .36), vec3(.8, .86, .93), snow) * lit * (.6 + .75 * rock), haze, .36); }
  p = ring(o, d, 380.); q = p.xy / 380.; float hill = 16. + 58. * fbm(q * 4. + 31.);
  if (p.z < hill) {
    col = mix(mix(vec3(.13, .24, .17), vec3(.74, .8, .88), smoothstep(.35, .6, fbm(q * 30.))) * lit * (.6 + .8 * fbm(vec2(az * 90., p.z * .16))), haze, .2);
    vec2 g = vec2(atan(p.y, p.x) * 130., p.z * .42), w = abs(fract(g) - .5); float on = hash(floor(g));
    if (p.z < 58. && p.z < hill - 3.) col += step(.86, on) * smoothstep(.2, .1, max(w.x, w.y)) * smoothstep(.45, .85, night) * mix(vec3(1.3, .75, .3), vec3(.9, 1., 1.2), step(.95, on));
  }
  p = ring(o, d, 115.); q = p.xy / 115.; float tree = 3. + 7. * noise(q * 26.) + 3.5 * noise(q * 95.);
  if (p.z < tree) col = mix(vec3(.05, .13, .08), vec3(.72, .78, .86), smoothstep(.5, .72, fbm(vec2(az * 130., p.z * .8)) + p.z * .012)) * lit * (.45 + 1.1 * fbm(vec2(az * 130., p.z * 1.1))) * (.6 + .05 * max(p.z, 0.));
  if (d.y < 0.) { vec2 g = o.xz + d.xz * (o.y + .3) / -d.y; if (length(g) < 115.) col = mix(vec3(.62, .7, .8), vec3(.8, .85, .92), noise(g * .25)) * lit * (.9 + .14 * noise(g * 1.3)); }
  gl_FragColor = vec4(col * vec3(.94, .98, .97), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Sky {
  constructor(scene) {
    this.uniforms = { day: { value: 1 }, dusk: { value: 0 }, clock: { value: 0 }, sun: { value: new THREE.Vector3(0, 1, 0) } };
    const glass = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: 'varying vec3 vPos; void main() { vec4 p = modelMatrix * vec4(position, 1.); vPos = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: OUTSIDE });
    const panes = [], bars = [];
    // A window w by h, built flat facing +z, then turned and moved into its wall.
    const window = (w, h, place) => {
      panes.push(place(new THREE.PlaneGeometry(w, h)));
      const bar = (bw, bh, x, y, deep = 0.16) => bars.push(place(new THREE.BoxGeometry(bw, bh, deep).translate(x, y, deep / 2 - 0.03)));
      for (const e of [-1, 1]) { bar(0.14, h + 0.28, e * (w / 2 + 0.03), 0); bar(w + 0.2, 0.14, 0, e * (h / 2 + 0.03), e < 0 ? 0.3 : 0.16); }
      const nx = Math.max(1, Math.round(w / 1.7)), ny = Math.max(1, Math.round(h / 2.3));
      for (let i = 1; i < nx; i++) bar(0.06, h, -w / 2 + (w * i) / nx, 0, 0.09);
      for (let i = 1; i < ny; i++) bar(w, 0.06, 0, -h / 2 + (h * i) / ny, 0.09);
    };
    for (const spec of WINDOWS) {
      const [id, axis, c, w, y0, y1] = spec, { at, out: side } = wallOf(spec), off = ['front', 'great', 'office'].includes(id) ? 0.05 : 0.27; // painted rooms have a skin over the brick
      const wall = at - side * off;
      const turn = axis === 'x' ? -side * Math.PI / 2 : side > 0 ? Math.PI : 0;
      window(w, y1 - y0, (g) => g.rotateY(turn).translate(axis === 'x' ? wall : c, (y0 + y1) / 2, axis === 'x' ? c : wall));
    }
    for (const [x, z, w, l, y] of SKYLIGHTS) window(w, l, (g) => g.rotateX(Math.PI / 2).translate(x, y - 0.05, z));
    scene.add(this.glass = new THREE.Mesh(mergeGeometries(panes), glass));
    const frame = new THREE.Mesh(mergeGeometries(bars), new THREE.MeshStandardMaterial({ color: 0x2b3036, roughness: 0.5, metalness: 0.4 })); frame.receiveShadow = true; scene.add(frame);
  }
  set(time) {
    const l = daylight(time), u = this.uniforms;
    u.day.value = l.day; u.dusk.value = l.dusk; u.clock.value = time; u.sun.value.set(...l.sun);
    return l;
  }
}
