// The 3D garden: island, tree, meadow, butterflies and gifts. Exposes window.Garden.
(() => {
const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z), C = c => new T.Color(c);
const UP = V(0, 1, 0), TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// One colour leads: the tree. The garden around it stays fresh but soft, with sunny yellow and pale blue as small accents.
const COLORS = { red: '#bd3f31', gold: '#dca64c', pink: '#e38ea1', violet: '#8970bc', blue: '#5a8dbb', leaf: '#609971' }, RIBBON = '#ecdfc6';
const QUIET = ['#efebdf', '#f0dba6', '#93abe0', '#efc251'], HONEY = '#edc059', TAUPE = '#5c4d45';

const TREES = {
  flame:  { petals: ['#c4594a', '#db7e67', '#af4a3f'], eye: '#e7c778', leaves: ['#648861', '#7b9d6d', '#51735c'], bark: '#7e6556', tint: ['#f2b9a6', '#e27f68'] },
  jarul:  { petals: ['#9f7fc0', '#ba9ed4', '#8769ae'], eye: '#e7d38c', leaves: ['#64876a', '#7c9e7e', '#53745e'], bark: '#786357', tint: ['#d9c5f0', '#ab8edb'] },
  golden: { petals: ['#deb141', '#e7c66c', '#d09a31'], eye: '#b6772c', leaves: ['#72915e', '#89a66c', '#5f7e56'], bark: '#7f6b5a', tint: ['#f4dd94', '#e8ba4e'], droop: true },
  cherry: { petals: ['#ebafbf', '#f2d4da', '#df8ea6'], eye: '#b4576f', leaves: ['#759a6e', '#8fad80', '#638963'], bark: '#6a554c', tint: ['#f7cfda', '#ec9cb3'] },
  fir:    { petals: ['#ba4335', '#ece4d7', '#cc5e4e'], eye: '#e5be62', leaves: ['#3b6b59', '#4d7d68', '#305a4c'], bark: '#6f5a4b', tint: ['#f1e3c6', '#d2604f'], fir: true }
};

const SKIES = {
  day:   { top: '#96c4d2', mid: '#b8dade', hor: '#f1f5e9', deep: '#77afb2', shal: '#acd6c9', sun: '#fff5e0', sunI: 2.6, hs: '#eaf4f7', hg: '#abb48b', hI: 1.75, glow: 0, stars: 0, dir: [6, 11, 7] },
  dusk:  { top: '#9189b1', mid: '#d1a3b2', hor: '#fad7bd', deep: '#aea2c1', shal: '#e3bcb3', sun: '#ffd8b7', sunI: 2.4, hs: '#ead6ec', hg: '#a7938b', hI: 1.45, glow: .5, stars: .15, dir: [-9, 6, 6] },
  night: { top: '#0e1525', mid: '#1b2d45', hor: '#3f5a72', deep: '#132236', shal: '#365366', sun: '#c7d7f1', sunI: 1.4, hs: '#8ba2c6', hg: '#35434f', hI: 1.45, glow: 1, stars: 1, dir: [5, 11, 5] }
};

let renderer, scene, cam, canvas, sun, hemi, W = 1, H = 1, inset = { l: 0, r: 0, t: 0, b: 0 }, insetTo = inset;
const uT = { value: 0 };
const sky = {}, skyTo = {};
let style = 'flame', tree = null, bloom = 0, bloomTo = .5, slots = {}, gifts = new Map(), flutter = [], bits = [], cb = {};
const view = { yaw: .25, pitch: .15, zoom: 1, yawTo: .25, pitchTo: .15, zoomTo: 1, at: V(0, 3.05, 0), atTo: V(0, 3.05, 0), focus: null, idle: 0 };
let paused = false, last = 0, slow = 0;

/* ---------- geometry helpers ---------- */
function merged(parts) {
  const p = [], n = [], c = [], nm = new T.Matrix3(), v = V(), col = C();
  for (const [geo, color, m = new T.Matrix4()] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo; nm.getNormalMatrix(m); col.set(color);
    for (let i = 0; i < g.attributes.position.count; i++) {
      v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(m); p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(nm).normalize(); n.push(v.x, v.y, v.z);
      c.push(col.r, col.g, col.b);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  return g;
}
const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(sx, sy, sz));

// A flower head facing +Y. Each ring: n petals, length, width, starting angle, curl along the petal.
function flowerGeo(rings, eye, eyeR = .16, seg = 3) {
  const p = [], c = [], ix = [], a = C(), b = C(), m = C();
  for (const r of rings) {
    a.set(r.in || r.col); b.set(r.col);
    for (let j = 0; j < r.n; j++) {
      const th = (j + (r.off || 0)) / r.n * TAU, cs = Math.cos(th), sn = Math.sin(th), base = p.length / 3;
      let x = eyeR * .4, y = r.y || 0;
      for (let i = 0; i <= seg; i++) {
        const t = i / seg, ang = r.a + r.curl * t, w = r.w * Math.sin(Math.PI * Math.min(.93, .1 + .83 * Math.pow(t, .8)));
        if (i) { x += Math.cos(ang) * r.len / seg; y += Math.sin(ang) * r.len / seg; }
        const lift = w * (r.fold ?? .25);
        m.copy(a).lerp(b, smooth(0, .55, t));
        for (const s of [-1, 0, 1]) { const z = s * w, yy = y + Math.abs(s) * lift; p.push(x * cs - z * sn, yy, x * sn + z * cs); c.push(m.r, m.g, m.b); }
        if (i) { const q = base + i * 3; for (const k of [0, 1]) ix.push(q - 3 + k, q - 2 + k, q + k, q - 2 + k, q + 1 + k, q + k); }
      }
    }
  }
  if (eye) {
    a.set(eye); const o = p.length / 3, k = 7; p.push(0, eyeR * .9 + (rings[0].y || 0), 0); c.push(a.r, a.g, a.b);
    for (let j = 0; j < k; j++) { const th = j / k * TAU; p.push(Math.cos(th) * eyeR, .02, Math.sin(th) * eyeR); c.push(a.r * .75, a.g * .7, a.b * .7); ix.push(o, o + 1 + (j + 1) % k, o + 1 + j); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
  const N = g.attributes.normal; for (let i = 0; i < N.count; i++) { const k = N.getY(i) < 0 ? -1 : 1, x = N.getX(i) * k, y = N.getY(i) * k + .75, z = N.getZ(i) * k, l = Math.hypot(x, y, z); N.setXYZ(i, x / l, y / l, z / l); }
  return twoFaced(g);
}
function limb(pts, r0, r1, seg = 14, rad = 7) {
  const cv = new T.CatmullRomCurve3(pts), g = new T.TubeGeometry(cv, seg, 1, rad), P = g.attributes.position, v = V();
  for (let i = 0; i <= seg; i++) { const c = cv.getPointAt(i / seg), r = lerp(r0, r1, Math.pow(i / seg, .7)); for (let j = 0; j <= rad; j++) { const q = i * (rad + 1) + j; v.fromBufferAttribute(P, q).sub(c).multiplyScalar(r).add(c); P.setXYZ(q, v.x, v.y, v.z); } }
  g.computeVertexNormals(); return g;
}
// Sway in the breeze, in the vertex shader. amt is a GLSL expression using p (local) and w (placed).
function windy(mat, amt) {
  mat.customProgramCacheKey = () => 'wind' + amt;
  mat.onBeforeCompile = s => {
    s.uniforms.uT = uT;
    s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <project_vertex>', `
      vec4 mvPosition = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
      #endif
      { vec3 p = transformed; vec3 w = mvPosition.xyz; float a = ${amt};
        mvPosition.x += (sin(uT*1.15 + w.x*.7 + w.z*.5) + .4*sin(uT*2.9 + w.z*2.1 + w.y)) * a;
        mvPosition.z += (cos(uT*.95 + w.x*.6 - w.z*.4) + .35*sin(uT*3.3 + w.x*2.3)) * a * .7; }
      mvPosition = modelViewMatrix * mvPosition;
      gl_Position = projectionMatrix * mvPosition;`);
  };
  return mat;
}
const lam = (o = {}) => new T.MeshLambertMaterial({ vertexColors: true, ...o });
// Thin things are lit the same from both sides: add every triangle again, wound the other way.
function twoFaced(g) { const i = Array.from(g.index.array), n = i.length; for (let k = 0; k < n; k += 3) i.push(i[k], i[k + 2], i[k + 1]); g.setIndex(i); return g; }

/* ---------- island and pond ---------- */
const R = 6.6;
const ground = (x, z) => { const r = Math.hypot(x, z); return lerp(.62, -.42, smooth(R * .45, R * 1.1, r)) + .07 * Math.sin(x * 1.3 + 1) * Math.cos(z * 1.1) * smooth(8, 3, r); };

function buildIsland() {
  const g = new T.RingGeometry(.01, R * 1.16, 96, 26).rotateX(-Math.PI / 2), P = g.attributes.position, c = [], a = C('#7a9c60'), b = C('#94b171'), s = C('#d8caa2'), m = C();
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i), r = Math.hypot(x, z), wob = .25 * Math.sin(Math.atan2(z, x) * 5) + .15 * Math.sin(Math.atan2(z, x) * 11);
    P.setY(i, ground(x, z)); m.copy(a).lerp(b, .5 + .5 * Math.sin(x * 1.7) * Math.cos(z * 1.9)).lerp(s, smooth(R * .93, R * 1.0, r + wob)); c.push(m.r, m.g, m.b);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.computeVertexNormals();
  const isle = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true })); isle.receiveShadow = true; scene.add(isle);

  // grass
  const r = rng(4), N = W < 700 ? 5200 : 9000, bl = new T.BufferGeometry();
  bl.setAttribute('position', new T.Float32BufferAttribute([-.026, 0, 0, .026, 0, 0, .017, .15, .02, -.017, .15, .02, 0, .3, .07], 3));
  bl.setAttribute('normal', new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  bl.setAttribute('color', new T.Float32BufferAttribute([.68, .72, .62, .68, .72, .62, .94, .96, .89, .94, .96, .89, 1.14, 1.13, 1.02], 3)); bl.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]); twoFaced(bl);
  const gm = new T.InstancedMesh(bl, windy(lam(), 'p.y*.13'), N), o = new T.Object3D(), gc = ['#7e9e62', '#92b070', '#a1bc7e', '#6e915c'];
  for (let i = 0; i < N; i++) {
    const d = Math.sqrt(r()) * R * .95, th = r() * TAU, x = Math.cos(th) * d, z = Math.sin(th) * d;
    o.position.set(x, ground(x, z) - .02, z); o.rotation.set(0, r() * TAU, 0); o.scale.set(1, .5 + r() * .75, 1); o.updateMatrix(); gm.setMatrixAt(i, o.matrix); gm.setColorAt(i, C(gc[r() * 4 | 0]));
  }
  gm.receiveShadow = true; scene.add(gm);

  // stones along the shore
  const st = []; for (let i = 0; i < 34; i++) { const th = r() * TAU, d = R * (.95 + r() * .08), x = Math.cos(th) * d, z = Math.sin(th) * d, s = .1 + r() * .22; st.push([new T.IcosahedronGeometry(1, 1), ['#a9aea0', '#8f988f', '#c3c1ac'][i % 3], at(x, ground(x, z) + s * .2, z, r(), r() * 6, 0, s * 1.3, s * .7, s)]); }
  const sm = new T.Mesh(merged(st), new T.MeshLambertMaterial({ vertexColors: true })); sm.castShadow = sm.receiveShadow = true; scene.add(sm);

  // pond
  const pm = new T.ShaderMaterial({
    uniforms: { uT, deep: { value: sky.deep }, shal: { value: sky.shal }, hor: { value: sky.hor }, mid: { value: sky.mid }, R: { value: R } },
    vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: `uniform float uT,R; uniform vec3 deep,shal,hor,mid; varying vec3 w;
      float n(vec2 p){ return sin(p.x*.9+uT*.35)*sin(p.y*3.1-uT*.28)+.5*sin(p.x*1.7-p.y*4.3+uT*.5); }
      void main(){ float r=length(w.xz), a=atan(w.z,w.x);
        float edge=r-R*1.0-.12*sin(a*5.+.4)-.08*sin(a*11.);
        vec3 c=mix(shal,deep,smoothstep(0.,3.6,edge));
        vec3 e=normalize(cameraPosition-w); float f=pow(1.-max(e.y,0.),3.);
        c=mix(c,mid,f*.55);
        float q=n(w.xz*vec2(.9,2.1)); c+=smoothstep(.95,1.4,q)*.09*smoothstep(40.,8.,r);
        float ring=sin(edge*7.-uT*1.1+.6*sin(a*7.)); c+=smoothstep(.86,1.,ring)*.22*smoothstep(1.7,.1,edge);
        c=mix(c,hor,smoothstep(14.,62.,r));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  });
  const w = new T.Mesh(new T.CircleGeometry(90, 64).rotateX(-Math.PI / 2), pm); w.position.y = -.17; scene.add(w);

  // lily pads and water lilies
  const pad = new T.CircleGeometry(1, 20, .25, TAU - .5).rotateX(-Math.PI / 2), pads = new T.InstancedMesh(pad, new T.MeshLambertMaterial({ color: '#ffffff', side: T.DoubleSide }), 64), spots = [];
  for (let i = 0; i < 64; i++) {
    const g0 = i % 9, th = g0 / 9 * TAU + .5 + (r() - .5) * .5, d = 8.1 + (g0 * 37 % 5) * .95 + r() * 1.5, s = .26 + r() * .36;
    o.position.set(Math.cos(th) * d, -.145 + i * .0004, Math.sin(th) * d); o.rotation.set(0, r() * TAU, 0); o.scale.set(s, 1, s); o.updateMatrix(); pads.setMatrixAt(i, o.matrix); pads.setColorAt(i, C(['#699b73', '#7eac7d', '#5b8967'][i % 3])); if (i % 3 === 0) spots.push(o.position.clone());
  }
  scene.add(pads);
  const lil = new T.InstancedMesh(flowerGeo([{ n: 8, len: .42, w: .1, a: .35, curl: .5, col: '#eaadb7', in: '#f3e6dc' }, { n: 7, len: .34, w: .09, a: .8, curl: .5, off: .5, col: '#f1d0d1', in: '#f3eadd' }], HONEY, .08), lam(), spots.length);
  spots.forEach((p, i) => { o.position.copy(p).y += .03; o.rotation.set(0, i, 0); o.scale.setScalar(.75 + r() * .45); o.updateMatrix(); lil.setMatrixAt(i, o.matrix); lil.setColorAt(i, C(i % 4 ? '#ffffff' : '#f3e9d6')); });
  scene.add(lil);
}

/* ---------- sky ---------- */
let stars, clouds; const white = C('#ffffff');
function buildSky() {
  const m = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, uniforms: { top: { value: sky.top }, mid: { value: sky.mid }, hor: { value: sky.hor } },
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 top,mid,hor; varying vec3 d; void main(){ float h=normalize(d).y; vec3 c=mix(hor,mid,smoothstep(-.02,.2,h)); c=mix(c,top,smoothstep(.14,.6,h)); gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
  });
  const s = new T.Mesh(new T.SphereGeometry(110, 32, 20), m); s.renderOrder = -10; scene.add(s);
  const r = rng(9), p = []; for (let i = 0; i < 420; i++) { const a = r() * TAU, h = .04 + r() * .9, q = Math.sqrt(1 - h * h); p.push(Math.cos(a) * q * 100, h * 100, Math.sin(a) * q * 100); }
  stars = new T.Points(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(p, 3)), new T.PointsMaterial({ color: '#fff', size: 1.9, sizeAttenuation: false, transparent: true, depthWrite: false })); scene.add(stars);
  const parts = [], ball = new T.IcosahedronGeometry(1, 3);
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + r() * .4, d = 62 + r() * 14, y = 5 + r() * 9, k = 4 + r() * 2 | 0; for (let j = 0; j < k; j++) { const u = j / (k - 1) - .5, s = (2.6 - Math.abs(u) * 3) * (.8 + r() * .5), t = a + u * .17; parts.push([ball, '#ffffff', at(Math.cos(t) * d, y + s * .28, Math.sin(t) * d, 0, 0, 0, s * 1.5, s * .72, s * 1.5)]); } }
  clouds = new T.Mesh(merged(parts), new T.MeshBasicMaterial({ color: '#fff' })); scene.add(clouds);
}

/* ---------- tree ---------- */
const blossom = (cols, eye) => flowerGeo([{ n: 5, len: 1, w: .36, a: .32, curl: -.25, col: cols }], eye, .2, 2);
const leafGeo = new T.BufferGeometry();
leafGeo.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, .5, .1, .26, 1.1, -.08, 0, .5, .1, -.26, .5, 0, 0], 3)); leafGeo.setIndex([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4]); leafGeo.computeVertexNormals(); twoFaced(leafGeo);
leafGeo.setAttribute('color', new T.Float32BufferAttribute([.75, .75, .75, 1, 1, 1, 1.12, 1.12, 1.12, 1, 1, 1, .85, .85, .85], 3));

function spread(cand, n, gap) { const out = []; for (const c of cand) { if (out.every(o => o.p.distanceTo(c.p) > gap)) out.push(c); if (out.length >= n) break; } return out; }

function buildTree(name) {
  const qual = W < 700 ? .72 : 1;
  if (tree) { scene.remove(tree.g); tree.g.traverse(o => { if (o.isMesh && o.geometry !== leafGeo) o.geometry.dispose(); o.material?.dispose?.(); o.isInstancedMesh && o.dispose(); }); }
  const S = TREES[name], r = rng(21), g = new T.Group(), o = new T.Object3D(), q = new T.Quaternion(), q2 = new T.Quaternion(), wood = [], inner = [];
  const leafAt = [], bloomAt = [], hang = [], perch = [], y0 = ground(0, 0);
  const put = (p, d, s, spin) => { q.setFromUnitVectors(UP, d); q2.setFromAxisAngle(UP, spin); return new T.Matrix4().compose(p, q.clone().multiply(q2), V(s, s, s)); };
  if (S.fir) {
    wood.push([limb([V(0, y0 - .2, 0), V(.03, 1.3, .02), V(0, 5.6, 0)], .3, .05), S.bark]);
    const tiers = 7;
    for (let i = 0; i < tiers; i++) {
      const u = i / (tiers - 1), y = lerp(1.35, 5.25, Math.pow(u, .92)), rad = lerp(2.35, .5, u), h = lerp(1.35, 1.0, u);
      inner.push([new T.ConeGeometry(rad * .84, h, 18, 1, true), S.leaves[2], at(0, y + h * .42, 0)], [new T.CircleGeometry(rad * .84, 18), '#234a3d', at(0, y + h * -.07, 0, Math.PI / 2)]);
      for (let k = 0, n = 1150 * Math.pow(rad / 2.35, 1.5) + 120; k < n; k++) {
        const v = Math.pow(r(), .75), a = r() * TAU, rr = rad * lerp(.08, 1, v) * (1 + .05 * Math.sin(a * 9 + i)), yy = y + h * (1 - v) * .86 - .1 * v, dir = V(Math.cos(a) * .9, -.28 - r() * .25, Math.sin(a) * .9).normalize();
        o.position.set(Math.cos(a) * rr * .92, yy, Math.sin(a) * rr * .92); o.quaternion.setFromUnitVectors(V(1, 0, 0), dir); o.scale.set(.3 + r() * .16, .3, .16); o.updateMatrix(); leafAt.push(o.matrix.clone());
      }
      const m = Math.round(rad * 26); for (let k = 0; k < m; k++) { const a = r() * TAU, v = .35 + r() * .62, d = V(Math.cos(a), .55, Math.sin(a)).normalize(); bloomAt.push(put(V(Math.cos(a) * rad * v, y + h * (1 - v) * .86 + .06, Math.sin(a) * rad * v), d, .11 + r() * .07, r() * 6)); }
      if (u < .85) for (let k = 0; k < 14; k++) { const a = (k + i * .5) / 14 * TAU; hang.push({ p: V(Math.cos(a) * rad * .98, y - .12, Math.sin(a) * rad * .98), s: r() }); }
      for (let k = 0; k < 14; k++) { const a = r() * TAU, v = .6 + r() * .25; perch.push({ p: V(Math.cos(a) * rad * v, y + h * (1 - v) * .86 + .12, Math.sin(a) * rad * v), n: V(Math.cos(a), .7, Math.sin(a)).normalize(), s: r() }); }
    }
    const star = new T.Mesh(flowerGeo([{ n: 6, len: .62, w: .15, a: .1, curl: .1, col: '#e6b444', in: '#f5e1a4' }, { n: 6, len: .42, w: .12, a: .5, curl: .2, off: .5, col: '#ecce7c' }], '#d08f35', .12), lam({ emissive: '#8a631c' })); star.rotation.x = Math.PI / 2; star.position.set(0, 6.42, 0); g.add(star); tree = { star };
  } else {
    const cl = [], fork = 1.55; tree = {};
    const n1 = 7; for (let i = 0; i < n1; i++) { const a = i / n1 * TAU + .35 * (r() - .5), d = 1.75 + r() * .55; cl.push({ c: V(Math.cos(a) * d, 3.5 + r() * .75, Math.sin(a) * d), r: 1.12 + r() * .28 }); }
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .6, d = .85; cl.push({ c: V(Math.cos(a) * d, 4.6 + r() * .4, Math.sin(a) * d), r: 1.12 + r() * .2 }); }
    cl.push({ c: V(0, 5.3, 0), r: 1.0 });
    wood.push([limb([V(-.05, y0 - .25, 0), V(.12, y0 + .35, .05), V(-.08, fork, 0), V(.05, 2.7, 0)], .46, .2, 18, 9), S.bark]);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3; wood.push([limb([V(0, y0 + .32, 0), V(Math.cos(a) * .36, y0 + .08, Math.sin(a) * .36), V(Math.cos(a) * .85, ground(Math.cos(a) * .85, Math.sin(a) * .85) - .09, Math.sin(a) * .85)], .2, .04, 8, 6), S.bark]); }
    cl.forEach(({ c }, i) => { const h = i < n1 ? fork + .1 + r() * .5 : 2.4, st = V(0, h, 0), e = c.clone(); e.y -= .1; wood.push([limb([st, V(c.x * .3, lerp(h, c.y, .36), c.z * .3), V(c.x * .75, lerp(h, c.y, .75), c.z * .75), e], i < n1 ? .17 : .13, .04, 10, 6), S.bark]); });
    const tot = cl.reduce((s, c) => s + c.r * c.r, 0), sq = .66;
    cl.forEach((k, ci) => {
      inner.push([new T.IcosahedronGeometry(k.r * .74, 2), C(S.leaves[2]).multiplyScalar(.6), at(k.c.x, k.c.y, k.c.z, 0, 0, 0, 1, sq, 1)]);
      const inside = p => cl.some((e, j) => j !== ci && Math.hypot(p.x - e.c.x, (p.y - e.c.y) / sq, p.z - e.c.z) < e.r * .82);
      const surf = (lo, k2) => { for (let t = 0; t < 8; t++) { const y = lerp(lo, 1, r()), a = r() * TAU, w = Math.sqrt(1 - y * y), d = V(Math.cos(a) * w, y, Math.sin(a) * w), p = V(k.c.x + d.x * k.r * k2, k.c.y + d.y * k.r * k2 * sq, k.c.z + d.z * k.r * k2); if (!inside(p)) return [p, d]; } };
      for (let i = 0, n = 6600 * qual * k.r * k.r / tot; i < n; i++) { const s = surf(-.95, .78 + r() * .24); if (!s) continue; const d = s[1].clone(); d.x += r() - .5; d.y += r() * .6 - .5; d.z += r() - .5; o.position.copy(s[0]); o.quaternion.setFromUnitVectors(V(1, 0, 0), d.normalize()); q2.setFromAxisAngle(V(1, 0, 0), r() * 6); o.quaternion.multiply(q2); o.scale.setScalar(.17 + r() * .12); o.updateMatrix(); leafAt.push(o.matrix.clone()); }
      for (let i = 0, n = 2600 * qual * k.r * k.r / tot; i < n; i++) { const s = surf(-.5, .95 + r() * .14); if (!s) continue; const d = s[1].clone(); d.x += (r() - .5) * .8; d.y += (r() - .3) * .5; d.z += (r() - .5) * .8; bloomAt.push(put(s[0], d.normalize(), .115 + r() * .075, r() * 6)); }
      if (S.droop) for (let i = 0; i < 13; i++) { const s = surf(-.75, .92); if (!s) continue; const L = 6 + r() * 6 | 0; for (let j = 0; j < L; j++) bloomAt.push(put(V(s[0].x + (r() - .5) * .1, s[0].y - .1 - j * .085, s[0].z + (r() - .5) * .1), V(r() - .5, -.3, r() - .5).normalize(), .115 * (1 - j / L * .55), r() * 6)); }
      for (let i = 0; i < 9; i++) { const s = surf(-.85, .82); if (s && s[1].y < -.1) hang.push({ p: s[0], s: r() }); }
      for (let i = 0; i < 9; i++) { const s = surf(.05, 1.06); if (s) perch.push({ p: s[0], n: s[1], s: r() }); }
    });
  }
  const wm = new T.Mesh(merged(wood), new T.MeshLambertMaterial({ vertexColors: true })), im = new T.Mesh(merged(inner), windy(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), 'w.y*.006'));
  wm.castShadow = im.castShadow = wm.receiveShadow = true; g.add(wm, im);
  const shuf = a => { for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
  const inst = (geo, list, cols, mat) => { const m = new T.InstancedMesh(geo, mat, list.length); list.forEach((x, i) => { m.setMatrixAt(i, x); const c = C(cols[r() * cols.length | 0]); c.multiplyScalar(.86 + r() * .28); m.setColorAt(i, c); }); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; return m; };
  tree.leaves = inst(leafGeo, leafAt, S.leaves, windy(lam(), 'w.y*.006+length(p)*.012'));
  shuf(bloomAt); tree.blooms = [];
  S.petals.forEach((col, i) => { const l = bloomAt.filter((_, j) => j % S.petals.length === i), m = inst(blossom(col, S.eye), l, ['#ffffff'], windy(lam({ emissive: C(col).multiplyScalar(.1) }), 'w.y*.006+length(p)*.01')); m.userData.n = l.length; tree.blooms.push(m); g.add(m); });
  g.add(tree.leaves); tree.g = g; scene.add(g);
  const face = k => k.p.z / Math.hypot(k.p.x, k.p.z, .3) * 2 + k.s * 1.8;
  const front = l => l.sort((a, b) => face(b) - face(a));
  slots.lantern = spread(front(hang), 40, .75); slots.butterfly = spread(front(perch), 40, .8);
  while (slots.lantern.length < 12) slots.lantern.push({ p: slots.lantern[0].p.clone().add(V(r() - .5, -.2, r() - .5)) });
  style = name; shadowsDirty = 3; applyBloom(); paint();
  petalMats.forEach((m, i) => { m.color.set(S.fir ? '#ffffff' : S.petals[i % S.petals.length]).lerp(white, .22); m.emissive.copy(m.color); });
  for (const G of gifts.values()) if (G.kind === 'lantern' || G.kind === 'butterfly') place(G);
}
// Dress the meadow and the loose butterflies to match the tree.
const wingFor = i => { const [pale, deep] = TREES[style].tint; return ['#d6c8ac', deep, '#d9a63f', pale, '#6fa2d2', '#dcd5c4', deep][i % 7]; };
function paint() {
  const pal = [...QUIET, ...TREES[style].tint].map(C);
  for (const [m] of meadow) { m.userData.role.forEach((k, i) => m.setColorAt(i, pal[k])); m.instanceColor.needsUpdate = true; }
  wild.forEach((b, i) => { b.r.material = b.l.material = wingTexture(wingFor(i)); });
}
function applyBloom() { for (const m of tree.blooms) m.count = Math.round(m.userData.n * bloom); if (meadow) for (const m of meadow) m.forEach(x => x.count = Math.round(x.userData.n * lerp(.35, 1, bloom))); shadowsDirty = Math.max(shadowsDirty, 1); }
let shadowsDirty = 3, meadow = null; const petalMats = [];

function groundSlots() {
  const mk = (seed, lo, hi, gap, n) => { const r = rng(seed), c = []; for (let i = 0; i < 1500; i++) { const a = r() * TAU, d = Math.sqrt(lerp(lo * lo, hi * hi, r())), x = Math.cos(a) * d, z = Math.sin(a) * d; c.push({ p: V(x, ground(x, z), z), s: r(), d }); } c.sort((a, b) => (b.p.z + b.s * 2.6) - (a.p.z + a.s * 2.6)); return spread(c, n, gap); };
  slots.box = mk(3, 1.25, 3.1, .88, 34); slots.flower = mk(8, 3.55, 5.7, .8, 44);
}

function buildMeadow() {
  const kinds = [ // cols: 0 white, 1 butter, 2 pale blue, 3 sunny yellow, 4 pale tint, 5 deep tint
    { h: .5, n: 110, s: .17, cols: [0, 0, 1], geo: flowerGeo([{ n: 11, len: 1, w: .17, a: .15, curl: -.2, col: '#ffffff' }], HONEY, .3) },
    { h: .62, n: 80, s: .2, cols: [4, 5, 3], geo: flowerGeo([{ n: 6, len: 1.1, w: .42, a: 1.05, curl: .55, col: '#ffffff', fold: .1 }], HONEY, .16) },
    { h: .56, n: 90, s: .2, cols: [0, 4, 5, 4], geo: flowerGeo([{ n: 8, len: 1, w: .33, a: .25, curl: .1, col: '#ffffff', in: '#e2cfc6' }], HONEY, .24) },
    { h: .34, n: 120, s: .1, cols: [2, 2, 0], geo: flowerGeo([{ n: 5, len: 1, w: .42, a: .2, curl: 0, col: '#ffffff' }], HONEY, .22, 2) }
  ];
  const r = rng(77), o = new T.Object3D(), stem = new T.CylinderGeometry(.013, .018, 1, 4).translate(0, .5, 0), patches = Array.from({ length: 15 }, (_, i) => { const a = i / 15 * TAU + r() * .3, d = 3.2 + r() * 2.5; return [Math.cos(a) * d, Math.sin(a) * d, i % 4]; });
  heads = []; const keep = [...slots.box.slice(0, 16), ...slots.flower.slice(0, 16)];
  meadow = kinds.map((k, ki) => {
    const hm = new T.InstancedMesh(k.geo, windy(lam(), 'w.y*.045'), k.n), sm = new T.InstancedMesh(stem, windy(new T.MeshLambertMaterial({ color: '#69955b' }), 'w.y*.045'), k.n), own = patches.filter(p => p[2] === ki); hm.userData.role = new Uint8Array(k.n);
    for (let i = 0; i < k.n; i++) {
      let x, z, d, tries = 0; do { const p = own[r() * own.length | 0], a = r() * TAU, u = r() * 1.15; if (r() < .72) { x = p[0] + Math.cos(a) * u; z = p[1] + Math.sin(a) * u; } else { const e = 2 + r() * 4.1; x = Math.cos(a) * e; z = Math.sin(a) * e; } d = Math.hypot(x, z); } while (d > R * .93 || d < 1.7 || (++tries < 40 && keep.some(k => Math.hypot(k.p.x - x, k.p.z - z) < .46)));
      const h = k.h * (.65 + r() * .6), y = ground(x, z), tx = (r() - .5) * .16, tz = (r() - .5) * .16;
      o.position.set(x, y, z); o.rotation.set(tx, 0, tz); o.scale.set(1, h, 1); o.updateMatrix(); sm.setMatrixAt(i, o.matrix);
      const top = V(0, 1, 0).applyMatrix4(o.matrix); o.position.copy(top); o.rotation.set(.35 + tx, r() * 6, tz); o.scale.setScalar(k.s * (.8 + r() * .5)); o.updateMatrix(); hm.setMatrixAt(i, o.matrix); hm.userData.role[i] = k.cols[r() * k.cols.length | 0];
      if (i < k.n * .35) heads.push(top.clone());
    }
    hm.userData.n = sm.userData.n = k.n; hm.castShadow = true; hm.receiveShadow = true; scene.add(hm, sm); return [hm, sm];
  });
}
let heads = [];

/* ---------- butterflies ---------- */
const wingCache = {};
function wingTexture(col) {
  if (wingCache[col]) return wingCache[col];
  const c = document.createElement('canvas'), n = 256; c.width = c.height = n; const x = c.getContext('2d'), base = C(col), light = base.clone().lerp(C('#ffffff'), .5).getStyle(), dark = TAUPE;
  const fore = new Path2D('M6 134 C30 70 110 8 214 10 C252 12 250 50 232 84 C214 122 150 146 6 140 Z'), hind = new Path2D('M6 138 C80 132 170 136 190 170 C206 206 172 244 128 246 C78 246 26 196 6 146 Z');
  for (const [p, cy] of [[hind, 180], [fore, 90]]) {
    x.save(); x.clip(p); const g = x.createRadialGradient(20, 136, 10, 60, cy, 200); g.addColorStop(0, light); g.addColorStop(.45, base.getStyle()); g.addColorStop(1, base.clone().multiplyScalar(.84).getStyle()); x.fillStyle = g; x.fillRect(0, 0, n, n);
    x.strokeStyle = dark; x.lineWidth = 18; x.stroke(p); x.lineWidth = 2.2; x.globalAlpha = .34;
    for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(8, 138); const a = p === fore ? -1.02 + i * .19 : .02 + i * .22; x.quadraticCurveTo(80, 138 + Math.sin(a) * 70, 8 + Math.cos(a) * 250, 138 + Math.sin(a) * 250); x.stroke(); }
    x.globalAlpha = 1; x.restore();
  }
  x.fillStyle = '#f6eedd'; for (const [a, b, r] of [[212, 26, 6], [231, 46, 5], [224, 72, 5], [206, 98, 4.5], [180, 116, 4], [184, 178, 5], [178, 204, 5.5], [160, 226, 5], [134, 236, 4.5]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return wingCache[col] = new T.MeshLambertMaterial({ map: t, alphaTest: .5, side: T.DoubleSide, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .4 });
}
const wingGeo = new T.PlaneGeometry(1, 1, 3, 1).translate(.5, 0, 0).rotateX(-Math.PI / 2); // root at x=0, head toward -Z
const bodyGeo = merged([[new T.SphereGeometry(1, 8, 6), TAUPE, at(0, 0, .05, 0, 0, 0, .045, .045, .3)], [new T.SphereGeometry(.06, 8, 6), TAUPE, at(0, .015, -.27)], [new T.CylinderGeometry(.007, .007, .26, 3), TAUPE, at(.06, .07, -.38, -1.1, 0, -.35)], [new T.CylinderGeometry(.007, .007, .26, 3), TAUPE, at(-.06, .07, -.38, -1.1, 0, .35)]]);
const bodyMat = new T.MeshLambertMaterial({ vertexColors: true });
function butterfly(col, size) {
  const g = new T.Group(), m = wingTexture(col), r = new T.Mesh(wingGeo, m), l = new T.Mesh(wingGeo, m); l.scale.x = -1; g.add(r, l, new T.Mesh(bodyGeo, bodyMat)); g.scale.setScalar(size);
  return { g, r, l, size, ph: Math.random() * 9, flap: a => { r.rotation.z = a; l.rotation.z = -a; } };
}
function release(col, size, from, life = Infinity) { const b = butterfly(col, size); Object.assign(b, { pos: from.clone(), vel: V((Math.random() - .5) * 2, 2, (Math.random() - .5) * 2), to: null, rest: 0, life }); b.g.position.copy(from); scene.add(b.g); flutter.push(b); return b; }
function nextStop(b) {
  const k = Math.random();
  if (k < .42 && heads.length) { b.to = heads[Math.random() * heads.length | 0].clone(); b.to.y += .1; b.land = true; }
  else if (k < .6 && slots.butterfly?.length) { b.to = slots.butterfly[Math.random() * slots.butterfly.length | 0].p.clone(); b.to.y += .12; b.land = true; }
  else { const a = Math.random() * TAU, d = 2.6 + Math.random() * 3.4; b.to = V(Math.cos(a) * d, 1.2 + Math.random() * 4.2, Math.sin(a) * d); b.land = false; }
}
const tmp = V(), tq = new T.Quaternion(), te = new T.Euler();
function flyStep(b, dt, t) {
  b.life -= dt;
  if (b.rest > 0) { b.rest -= dt; b.flap(.75 + .62 * Math.sin(t * 1.9 + b.ph)); if (b.rest <= 0) { nextStop(b); b.vel.set(0, 1.4, 0); } return; }
  if (!b.to) nextStop(b);
  tmp.copy(b.to).sub(b.pos); const d = tmp.length(), sp = b.hurry ? 3 : 1.35;
  if (d < .14 && b.land) { b.pos.copy(b.to); b.rest = 2.5 + Math.random() * 5; b.hurry = false; b.g.position.copy(b.pos); te.set(0, b.g.rotation.y, 0); b.g.quaternion.setFromEuler(te); return; }
  if (d < .5 && !b.land) { nextStop(b); b.hurry = false; }
  tmp.normalize().multiplyScalar(sp * Math.min(1, .35 + d * .6)); const w = Math.min(1, d);
  tmp.x += Math.sin(t * 2.3 + b.ph * 3) * .7 * w; tmp.z += Math.cos(t * 1.9 + b.ph * 5) * .7 * w; tmp.y += Math.sin(t * 4.1 + b.ph) * .75 * w;
  const hr = Math.hypot(b.pos.x, b.pos.z); if (!b.land && hr < 2.9 && b.pos.y > 2.6 && b.pos.y < 5.8) { tmp.x += b.pos.x / hr * 1.6; tmp.z += b.pos.z / hr * 1.6; }
  b.vel.lerp(tmp, 1 - Math.exp(-dt * 3.2)); b.pos.addScaledVector(b.vel, dt); b.pos.y = Math.max(b.pos.y, ground(b.pos.x, b.pos.z) + .2, .1);
  const beat = Math.sin(t * 17 + b.ph * 7); b.flap(.42 + beat * .85); b.g.position.copy(b.pos); b.g.position.y -= beat * .035;
  te.set(.35 + clamp(b.vel.y * .2, -.3, .4), Math.atan2(-b.vel.x, -b.vel.z), 0, 'YXZ'); b.g.quaternion.slerp(tq.setFromEuler(te), 1 - Math.exp(-dt * 6));
}

/* ---------- gifts ---------- */
const boxMat = new T.MeshLambertMaterial({ vertexColors: true });
const hitMat = new T.MeshBasicMaterial({ visible: false }), hitGeo = new T.SphereGeometry(1, 8, 6);
const bow = (col, y) => { const o = []; for (const s of [-1, 1]) o.push([new T.TorusGeometry(.1, .032, 6, 14), col, at(s * .1, y + .075, 0, 0, .5 * s, s * -.45, 1.15, .8, 1.3)], [new T.BoxGeometry(.05, .012, .2), col, at(s * .07, y + .012, .1, .1, s * .5, 0)]); o.push([new T.SphereGeometry(.05, 8, 6), col, at(0, y + .05, 0)]); return o; };
const bloomRings = (o, col) => { const a = C(col), pale = a.clone().lerp(C('#fff'), .62).getStyle(), deep = a.clone().getStyle(); return [
  { n: 9, len: .46, w: .135, a: lerp(1.3, .12, o), curl: lerp(.62, .35, o), col: deep, in: pale }, { n: 8, len: .4, w: .125, a: lerp(1.36, .55, o), curl: lerp(.6, .4, o), off: .5, col: a.clone().lerp(C('#fff'), .18).getStyle(), in: pale },
  { n: 6, len: .31, w: .1, a: lerp(1.4, .95, o), curl: lerp(.55, .35, o), col: a.clone().lerp(C('#fff'), .36).getStyle(), in: '#f3eadd' }]; };
function makeGift(d) {
  const col = COLORS[d.color] || COLORS.red, rib = RIBBON, g = new T.Group(), G = { id: d.id, kind: d.kind, g, k: 0, to: d.opened ? 1 : 0, born: 0, h: .5, hr: .5, data: d };
  if (d.kind === 'box') {
    const r = rng(d.slot * 7 + 5), w = .5 + r() * .14, h = .36 + r() * .2, L = w + .06, rw = .095;
    const body = new T.Mesh(merged([[new T.BoxGeometry(w, h, w), col, at(0, h / 2, 0)], [new T.BoxGeometry(rw, h * .995, w + .014), rib, at(0, h / 2, 0)], [new T.BoxGeometry(w + .014, h * .995, rw), rib, at(0, h / 2, 0)], [new T.PlaneGeometry(w * .86, w * .86), '#f5e8c6', at(0, h + .002, 0, -Math.PI / 2)]]), boxMat);
    const lid = new T.Mesh(merged([[new T.BoxGeometry(L, .1, L), C(col).multiplyScalar(1.12).getStyle(), at(0, .05, 0)], [new T.BoxGeometry(rw, .104, L + .014), rib, at(0, .05, 0)], [new T.BoxGeometry(L + .014, .104, rw), rib, at(0, .05, 0)], ...bow(rib, .1)]), boxMat);
    lid.position.y = h; const posy = new T.Group(); for (let i = 0; i < 4; i++) { const f = new T.Mesh(blossom(i % 2 ? QUIET[0] : col, HONEY), lam()); f.scale.setScalar(.15); f.position.set(Math.cos(i * 1.7) * .11, h + .05 + i * .035, Math.sin(i * 1.7) * .11); f.rotation.set(Math.sin(i * 1.7) * .6, 0, -Math.cos(i * 1.7) * .6); posy.add(f); }
    g.add(body, lid, posy); g.rotation.y = r() * 1.6 - .8; G.h = h * .7; G.hr = .46;
    G.pose = k => { const e = smooth(0, 1, k); lid.position.set(L * .72 * e, h + Math.sin(e * Math.PI) * .75 - e * (h - .27), 0); lid.rotation.z = -1.12 * e; posy.scale.setScalar(Math.max(.001, smooth(.45, 1, k))); };
  } else if (d.kind === 'flower') {
    const a = flowerGeo(bloomRings(0, col), HONEY, .07, 5), b = flowerGeo(bloomRings(1, col), HONEY, .07, 5); a.morphAttributes.position = [b.attributes.position]; a.morphAttributes.normal = [b.attributes.normal];
    const head = new T.Mesh(a, lam()), hgt = .82, st = new T.Mesh(merged([[limb([V(0, -.05, 0), V(.05, .4, .02), V(0, hgt, 0)], .026, .02, 8, 6), '#69955b'], ...[0, 2.4].map(t => [flowerGeo([{ n: 1, len: .48, w: .085, a: .9, curl: -1, col: '#82af6f', in: '#69955b' }], null, .02, 5), '#75a263', at(.03, .12 + t * .04, 0, 0, t, 0)])]), lam());
    head.position.y = hgt; head.rotation.x = .3; g.add(st, head); G.h = .82; G.hr = .42; G.pose = k => { head.morphTargetInfluences[0] = smooth(0, 1, k); head.scale.setScalar(lerp(.86, 1.22, k)); };
  } else if (d.kind === 'lantern') {
    const pr = []; for (let i = 0; i <= 14; i++) { const u = i / 14; pr.push(new T.Vector2(.075 + .185 * Math.pow(Math.sin(Math.PI * u), .75) + (i % 2 ? .009 : 0), (u - .5) * .46)); }
    const m = new T.MeshLambertMaterial({ color: col, emissive: col, emissiveIntensity: .2, side: T.DoubleSide }), sh = new T.Mesh(new T.LatheGeometry(pr, 18), m), len = .3;
    const cap = new T.Mesh(merged([[new T.CylinderGeometry(.085, .085, .035, 12), '#8b7a66', at(0, .235, 0)], [new T.CylinderGeometry(.085, .085, .035, 12), '#8b7a66', at(0, -.235, 0)], [new T.CylinderGeometry(.006, .006, len + .1, 4), '#7d6b5e', at(0, .25 + len / 2, 0)], ...[0, 1, 2, 3, 4].map(i => [new T.CylinderGeometry(.006, .004, .17, 3), rib, at(Math.cos(i * 1.26) * .03, -.33, Math.sin(i * 1.26) * .03)])]), boxMat);
    const p = new T.Group(); p.add(sh, cap); p.position.y = -.25 - len; g.add(p); G.h = -.25 - len; G.hr = .36; G.swing = p; G.mat = m; G.pose = k => { G.lit = k; p.scale.setScalar(1 + .16 * smooth(0, 1, k)); };
  } else {
    const b = butterfly(col, .62); g.add(b.g); G.b = b; G.h = .12; G.hr = .42; G.pose = () => { };
  }
  G.hit = new T.Mesh(hitGeo, hitMat); G.hit.position.y = G.h; G.hit.scale.setScalar(G.hr); G.hit.userData.id = d.id; g.add(G.hit);
  g.traverse(o => { if (o.isMesh && o !== G.hit && d.kind !== 'butterfly') { o.castShadow = true; o.receiveShadow = d.kind !== 'lantern'; } });
  G.pose(G.k = G.to); return G;
}
function place(G) {
  const l = slots[G.kind], s = l[G.data.slot % l.length], over = G.data.slot >= l.length; G.g.position.copy(s.p); if (over) { G.g.position.x += .35; G.g.position.z += .25; }
  if (G.kind === 'box' || G.kind === 'flower') G.g.position.y = ground(G.g.position.x, G.g.position.z);
  if (G.kind === 'butterfly') { G.g.quaternion.setFromUnitVectors(UP, s.n || UP); G.g.position.addScaledVector(s.n || UP, .06); G.g.rotateY(G.data.slot * 1.3); if (G.k === 1) letGo(G); }
}
function letGo(G) { if (G.free) return; G.free = release(COLORS[G.data.color] || COLORS.red, .62, G.g.getWorldPosition(V())); G.b.g.visible = false; }
function removeGift(id) { const G = gifts.get(id); if (!G) return; scene.remove(G.g); if (G.free) { scene.remove(G.free.g); flutter.splice(flutter.indexOf(G.free), 1); } G.g.traverse(o => { if (o.isMesh && ![wingGeo, bodyGeo, hitGeo].includes(o.geometry)) o.geometry.dispose(); }); gifts.delete(id); shadowsDirty = 3; }
function setGifts(list, animate) {
  const seen = new Set(), n = {};
  for (const raw of list) {
    const kind = slots[raw.kind] ? raw.kind : 'box', d = { ...raw, kind, slot: n[kind] = (n[kind] ?? -1) + 1 }; seen.add(d.id); const old = gifts.get(d.id);
    if (old && old.data.color === d.color && old.data.slot === d.slot && old.kind === kind) { old.data = d; if (d.opened) old.to = 1; continue; }
    removeGift(d.id); const G = makeGift(d); gifts.set(d.id, G); place(G); G.born = animate && !calm ? 0 : 1; G.g.scale.setScalar(Math.max(.001, G.born)); scene.add(G.g);
  }
  for (const id of [...gifts.keys()]) if (!seen.has(id)) removeGift(id);
  bloomTo = clamp(.16 + list.length * .07, 0, 1); shadowsDirty = 3; crowd(6 + Math.min(8, list.length >> 1));
}
const wild = []; function crowd(n) { while (wild.length < n) { const a = Math.random() * TAU, i = wild.length; wild.push(release(wingFor(i), .36 + (i * 37 % 10) * .02, V(Math.cos(a) * 4, 1 + Math.random() * 3, Math.sin(a) * 4))); } while (wild.length > n) { const b = wild.pop(); scene.remove(b.g); flutter.splice(flutter.indexOf(b), 1); } }

/* ---------- petals in the air, bursts, fireflies ---------- */
let air, airD = [], flies, flyMat;
function buildAir() {
  const g = flowerGeo([{ n: 1, len: .16, w: .05, a: .2, curl: .5, col: '#ffffff' }], null, .02, 3), r = Math.random; air = [];
  for (let k = 0; k < 3; k++) { const m = new T.MeshLambertMaterial({ side: T.DoubleSide, emissive: '#ffffff', emissiveIntensity: .3 }); petalMats.push(m); const im = new T.InstancedMesh(g, m, 26); im.frustumCulled = false; air.push(im); scene.add(im); }
  for (let i = 0; i < 78; i++) airD.push({ x: (r() - .5) * 9, y: r() * 6, z: (r() - .5) * 9, v: .3 + r() * .4, a: r() * 6, s: r() * 2 - 1 });
  const p = [], q = []; for (let i = 0; i < 70; i++) { const a = r() * TAU, d = 1.6 + r() * 6.6; p.push(Math.cos(a) * d, .3 + r() * 3.4, Math.sin(a) * d); q.push(r() * 6.28); }
  const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(p, 3)); fg.setAttribute('q', new T.Float32BufferAttribute(q, 1));
  flyMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT, k: { value: 0 }, s: { value: 1 } }, vertexShader: 'attribute float q; uniform float uT,s; varying float a; void main(){ vec3 p=position+vec3(sin(uT*.5+q*3.),.5*sin(uT*.7+q),cos(uT*.4+q*2.))*.6; a=pow(.5+.5*sin(uT*1.3+q*4.),2.); vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=s*170./-m.z; }', fragmentShader: 'uniform float k; varying float a; void main(){ float d=length(gl_PointCoord-.5)*2.; float g=exp(-d*d*5.)-.007; gl_FragColor=vec4(vec3(1.,.9,.64)*g*(.25+a)*k,1.); }' });
  flies = new T.Points(fg, flyMat); flies.frustumCulled = false; scene.add(flies);
}
const burstGeo = flowerGeo([{ n: 5, len: .13, w: .05, a: .3, curl: -.2, col: '#ffffff' }], HONEY, .03, 2);
function burst(p, col, n = 34) {
  const m = new T.InstancedMesh(burstGeo, new T.MeshBasicMaterial({ vertexColors: true }), n), d = []; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, u = .5 + Math.random() * 1.5; d.push({ p: p.clone(), v: V(Math.cos(a) * u, 2.2 + Math.random() * 2.4, Math.sin(a) * u), r: Math.random() * 6, s: .7 + Math.random() * .8 }); m.setColorAt(i, (i % 3 ? C(col).lerp(white, Math.random() * .5) : C(QUIET[0])).multiplyScalar(1 - .35 * sky.glow)); }
  m.frustumCulled = false; scene.add(m); bits.push({ m, d, t: 0 });
}
const ob = new T.Object3D();
function airStep(dt, t) {
  const fir = TREES[style].fir; airD.forEach((p, i) => { p.y -= p.v * dt; p.x += (Math.sin(t * .6 + p.a) * .3 + .16) * dt; p.z += Math.cos(t * .5 + p.a * 2) * .25 * dt; if (p.y < ground(p.x, p.z) - .1 || p.y < -.17) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * (fir ? 6 : 3.4); p.x = Math.cos(a) * d; p.z = Math.sin(a) * d; p.y = fir ? 7.5 : 3 + Math.random() * 2; } ob.position.set(p.x, p.y, p.z); ob.rotation.set(t * p.s + p.a, t * .7 * p.s, p.a + t * p.s * .6); const sh = fir ? .42 : bloom < .1 ? .001 : 1; ob.scale.setScalar(sh); ob.updateMatrix(); air[i % 3].setMatrixAt(i / 3 | 0, ob.matrix); }); air.forEach(a => a.instanceMatrix.needsUpdate = true);
  bits = bits.filter(b => { b.t += dt; b.d.forEach((p, i) => { p.v.y -= 3.2 * dt; p.v.multiplyScalar(Math.exp(-dt * 1.1)); p.p.addScaledVector(p.v, dt); ob.position.copy(p.p); ob.rotation.set(p.r + b.t * 3, p.r * 2 + b.t * 2, 0); ob.scale.setScalar(p.s * smooth(3.2, 2.2, b.t)); ob.updateMatrix(); b.m.setMatrixAt(i, ob.matrix); }); b.m.instanceMatrix.needsUpdate = true; if (b.t > 3.2) { scene.remove(b.m); b.m.material.dispose(); b.m.dispose(); return false; } return true; });
}

/* ---------- camera, light, loop ---------- */
function frame() {
  const fw = Math.max(80, W - inset.l - inset.r), fh = Math.max(80, H - inset.t - inset.b), cx = inset.l + fw / 2, cy = inset.t + fh / 2, tan = Math.tan(cam.fov * Math.PI / 360);
  cam.aspect = W / H; cam.setViewOffset(W, H, Math.round(W / 2 - cx), Math.round(H / 2 - cy), W, H);
  const far = Math.max(8.7 / (2 * tan * fh / H), 8.6 / (2 * tan * cam.aspect * fw / W)), near = Math.max(4.3 / (2 * tan * fh / H), 3.6 / (2 * tan * cam.aspect * fw / W));
  const d = clamp((view.focus ? near : far) * view.zoom, 4, 60);
  view.dist = view.dist ? lerp(view.dist, d, view.ease) : d;
  const p = view.pitch; cam.position.set(view.at.x + Math.sin(view.yaw) * Math.cos(p) * view.dist, view.at.y + Math.sin(p) * view.dist, view.at.z + Math.cos(view.yaw) * Math.cos(p) * view.dist);
  cam.position.y = Math.max(cam.position.y, .5); cam.lookAt(view.at); cam.updateProjectionMatrix();
}
function step(dt) {
  uT.value += calm ? dt * .25 : dt; const t = uT.value;
  view.ease = 1 - Math.exp(-dt * 4); view.idle += dt; for (const k in insetTo) inset[k] = lerp(inset[k], insetTo[k], view.ease);
  if (!calm && !view.focus && view.idle > 4 && !drag) view.yawTo += dt * .045;
  for (const k of ['yaw', 'pitch', 'zoom']) view[k] = lerp(view[k], view[k + 'To'], 1 - Math.exp(-dt * 7)); view.at.lerp(view.atTo, view.ease);
  // sky blend
  const e = 1 - Math.exp(-dt * 2.6); for (const k of ['top', 'mid', 'hor', 'deep', 'shal', 'sun', 'hs', 'hg']) sky[k].lerp(skyTo[k], e); for (const k of ['sunI', 'hI', 'glow', 'stars']) sky[k] = lerp(sky[k], skyTo[k], e); sky.dir.lerp(skyTo.dir, e);
  sun.color.copy(sky.sun); sun.intensity = sky.sunI; sun.position.copy(sky.dir); hemi.color.copy(sky.hs); hemi.groundColor.copy(sky.hg); hemi.intensity = sky.hI;
  stars.material.opacity = sky.stars; clouds.material.color.copy(sky.hor).lerp(white, .6 * (1 - sky.glow)).lerp(sky.mid, sky.glow * .55); clouds.rotation.y = t * .003; flyMat.uniforms.k.value = sky.glow; flyMat.uniforms.s.value = renderer.getPixelRatio() * H / 900;
  if (sky.dir.distanceTo(skyTo.dir) > .05) shadowsDirty = Math.max(shadowsDirty, 1);
  if (Math.abs(bloom - bloomTo) > .002) { bloom = calm ? bloomTo : bloom + Math.sign(bloomTo - bloom) * Math.min(Math.abs(bloomTo - bloom), dt * .32); applyBloom(); }
  for (const G of gifts.values()) {
    if (G.born < 1) { G.born = Math.min(1, G.born + dt * 1.6); const b = G.born; G.g.scale.setScalar(Math.max(.001, 1 + 2.2 * Math.pow(b - 1, 3) + 1.2 * Math.pow(b - 1, 2))); shadowsDirty = 2; }
    if (G.k !== G.to) { G.k = clamp(G.k + Math.sign(G.to - G.k) * dt * (calm ? 9 : .85), 0, 1); G.pose(G.k); shadowsDirty = 2; }
    if (G.swing) { G.swing.rotation.z = Math.sin(t * 1.1 + G.data.slot) * .07; G.swing.rotation.x = Math.cos(t * .9 + G.data.slot * 2) * .05; G.mat.emissiveIntensity = .16 + sky.glow * .42 + (G.lit || 0) * .4 + (G.hot ? .3 : 0); }
    if (G.b && !G.free) G.b.flap(1.02 + .22 * Math.sin(t * 1.4 + G.data.slot));
    G.loud = lerp(G.loud || 0, G.say || 0, 1 - Math.exp(-dt * 14));
    if (G.born === 1) { if (G.free) G.free.g.scale.setScalar(G.free.size * (1 + .35 * G.loud)); else { G.hv = lerp(G.hv || 0, G.hot && !G.b ? 1 : 0, 1 - Math.exp(-dt * 12)); G.g.scale.setScalar(1 + .09 * G.hv + .16 * G.loud); } }
  }
  for (let i = flutter.length - 1; i >= 0; i--) { const b = flutter[i]; flyStep(b, dt, t); if (b.life < 0) { b.g.scale.multiplyScalar(.92); if (b.g.scale.x < .02) { scene.remove(b.g); flutter.splice(i, 1); } } }
  airStep(dt, t);
  if (view.focus && gifts.has(view.focus)) { const G = gifts.get(view.focus); G.free && G.k === 1 ? 0 : view.atTo.copy(G.g.position).add(V(0, G.h + .25, 0)); }
  frame(); if (shadowsDirty > 0) { renderer.shadowMap.needsUpdate = true; shadowsDirty--; }
}
function loop(now) {
  if (paused) return; requestAnimationFrame(loop); const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; step(dt); renderer.render(scene, cam);
  slow = raw > .03 && raw < .3 ? slow + 1 : Math.max(0, slow - 2); if (slow > 50 && renderer.getPixelRatio() > .8) { renderer.setPixelRatio(renderer.getPixelRatio() * .8); slow = 0; }
  cb.frame?.();
}

/* ---------- pointer ---------- */
let drag = null; const pts = new Map(), ray = new T.Raycaster(), nd = new T.Vector2();
function cast(e) { const b = canvas.getBoundingClientRect(); nd.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(nd, cam); return ray; }
function hitAt(e) {
  let best = null, bd = 1e9; const r = cast(e).ray, s = new T.Sphere(), v = V();
  for (const G of gifts.values()) { if (G.free) { s.center.copy(G.free.pos); s.radius = .4; } else { G.hit.getWorldPosition(s.center); s.radius = G.hr * 1.12; } if (r.intersectSphere(s, v)) { const d = v.distanceTo(r.origin), off = r.distanceToPoint(s.center); if (d + off * 3 < bd) { bd = d + off * 3; best = G.id; } } }
  return best;
}
function hot(id) { for (const G of gifts.values()) G.hot = G.id === id; canvas.style.cursor = id ? 'pointer' : 'grab'; cb.hover?.(id); }
function pointers() {
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) drag = { x: e.clientX, y: e.clientY, yaw: view.yawTo, pitch: view.pitchTo, far: 0 }; else { const [a, b] = [...pts.values()]; drag = { pinch: Math.hypot(a[0] - b[0], a[1] - b[1]), zoom: view.zoomTo, far: 99 }; } view.idle = 0; });
  canvas.addEventListener('pointermove', e => {
    if (!drag) { if (e.pointerType === 'mouse') hot(hitAt(e)); return; } if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]); view.idle = 0;
    if (drag.pinch) { if (pts.size > 1) { const [a, b] = [...pts.values()]; view.zoomTo = clamp(drag.zoom * drag.pinch / Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])), .42, 1.5); } return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.far = Math.max(drag.far, Math.hypot(dx, dy)); if (drag.far > 6) { view.yawTo = drag.yaw - dx * .006; view.pitchTo = clamp(drag.pitch + dy * .004, .03, 1.1); canvas.style.cursor = 'grabbing'; }
  });
  const up = e => { const d = drag; pts.delete(e.pointerId); if (pts.size) return; drag = null; canvas.style.cursor = 'grab'; if (e.type === 'pointerup' && d && d.far <= 6) { const id = hitAt(e); if (id) cb.pick?.(id); else { const p = cast(e).ray.intersectPlane(new T.Plane(UP, -.45), V()); if (p && Math.hypot(p.x, p.z) < R * .95) { p.y = ground(p.x, p.z) + .15; burst(p, TREES[style].petals[0], 12); wild.slice(0, 5).forEach((b, i) => { b.rest = 0; b.to = p.clone().add(V(Math.cos(i * 1.3) * .35, .35 + i * .12, Math.sin(i * 1.3) * .35)); b.land = false; b.hurry = true; }); cb.ground?.(); } } } };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', () => { if (!drag) hot(null); });
  canvas.addEventListener('wheel', e => { e.preventDefault(); view.zoomTo = clamp(view.zoomTo * Math.exp(e.deltaY * .001), .42, 1.5); view.idle = 0; }, { passive: false });
}

const loadSky = (to, n) => { const s = SKIES[n] || SKIES.day; for (const k in s) to[k] = typeof s[k] === 'string' ? C(s[k]) : k === 'dir' ? V(...s.dir) : s[k]; };
window.Garden = {
  COLORS, TREES, SKIES,
  init(cv, opts = {}) {
    canvas = cv; cb = opts; W = cv.clientWidth; H = cv.clientHeight;
    renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, W < 700 ? 1.75 : 2)); renderer.setSize(W, H, false);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
    scene = new T.Scene(); cam = new T.PerspectiveCamera(30, W / H, .3, 260); loadSky(sky, opts.sky || 'day'); loadSky(skyTo, opts.sky || 'day');
    hemi = new T.HemisphereLight(); sun = new T.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.setScalar(2048); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: .5, far: 32 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .035; sun.shadow.radius = 3; scene.add(hemi, sun);
    buildSky(); groundSlots(); buildIsland(); buildMeadow(); buildAir(); buildTree(opts.tree || 'flame'); pointers(); this.resize(); if (!opts.still) { last = performance.now(); requestAnimationFrame(loop); }
  },
  step(dt) { step(dt); renderer.render(scene, cam); },
  pause(v) { if (paused === v) return; paused = v; if (!v) { last = performance.now(); requestAnimationFrame(loop); } },
  resize() { W = canvas.clientWidth || 1; H = canvas.clientHeight || 1; renderer.setSize(W, H, false); view.dist = 0; },
  setInset(i) { insetTo = i; if (!view.dist) inset = { ...i }; }, setTree(n) { if (!TREES[n]) n = 'flame'; if (n !== style) buildTree(n); }, setSky(n) { loadSky(skyTo, n); }, setGifts,
  focus(id) { view.focus = id && gifts.has(id) ? id : null; if (!view.focus) { view.atTo.set(0, 3.05, 0); view.pitchTo = .15; } else { const G = gifts.get(id), p = G.g.position; if (Math.hypot(p.x, p.z) > .6) { let y = Math.atan2(p.x, p.z), d = y - view.yawTo; d -= Math.round(d / TAU) * TAU; view.yawTo += d; } view.pitchTo = G.kind === 'lantern' ? .02 : G.kind === 'butterfly' ? .3 : .42; } view.zoomTo = 1; view.idle = 0; },
  open(id) { const G = gifts.get(id); if (!G) return; const first = G.to === 0; G.to = 1; if (!first) return; const p = G.g.position.clone().add(V(0, G.h, 0)), c = COLORS[G.data.color] || COLORS.red; if (G.kind === 'butterfly') letGo(G); setTimeout(() => { burst(p, c); if (!calm) for (let i = 0; i < 5; i++) release(wingFor(i), .3 + i * .02, p.clone(), 9 + i); }, calm ? 0 : 380); },
  seal(id) { const G = gifts.get(id); if (G) { G.to = 0; } }, hot, burst(id) { const G = gifts.get(id); G && burst(G.g.position.clone().add(V(0, G.h, 0)), COLORS[G.data.color] || COLORS.red); },
  // A voice is heard: the gift swells with it (0 to 1) and lets go of a few petals on the loud parts.
  say(id, v) { const G = gifts.get(id); if (!G) return; G.say = v; if (v > .62 && !calm && uT.value - (G.puff || 0) > .4) { G.puff = uT.value; burst((G.free ? G.free.pos.clone() : G.g.position.clone().add(V(0, G.h, 0))), COLORS[G.data.color] || COLORS.red, 4); } },
  screen(id) { const G = gifts.get(id); if (!G) return null; const v = (G.free ? G.free.pos.clone() : G.hit.getWorldPosition(V())); v.y += G.free ? .3 : G.hr * .8; v.project(cam); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, on: v.z < 1 }; },
  photo() { const old = inset; inset = { l: 0, r: 0, t: 0, b: 0 }; const d = view.dist; view.dist = 0; view.ease = 1; frame(); renderer.render(scene, cam); const p = new Promise(r => canvas.toBlob(r, 'image/png')); inset = old; view.dist = d; return p; }
};
})();
