// The 3D phone in the page header. Built into assets/scene.js (see README); index.html loads that
// file after the build data is on screen. The phone's display is the page's own 2D canvas, so the
// page works the same without WebGL: it then shows that canvas flat.
import {
  AmbientLight, BackSide, BoxGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry, DirectionalLight,
  ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Path,
  PerspectiveCamera, PlaneGeometry, PMREMGenerator, PointLight, Scene, Shape, ShapeGeometry, SRGBColorSpace,
  TorusGeometry, WebGLRenderer, ACESFilmicToneMapping,
} from 'three';

const RED = 0xc1121f, BONE = 0xe9e3da;
// Units: 1 = 1 cm. POCO X6 Pro is 7.43 x 16.05 x 0.83 cm.
const W = 7.43, H = 16.05, D = 0.83;

function roundRect(w, h, r, S = Shape) {
  const s = new S(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
// Equilateral pointed arch: each side is an arc centred on the opposite springing point.
function arch(w, spring, base, S = Shape) {
  const s = new S();
  s.moveTo(-w, base); s.lineTo(-w, spring);
  s.absarc(w, spring, 2 * w, Math.PI, Math.PI * 2 / 3, true);
  s.absarc(-w, spring, 2 * w, Math.PI / 3, 0, true);
  s.lineTo(w, base); s.lineTo(-w, base);
  return s;
}

function buildPhone(screenCanvas, maxAniso) {
  const phone = new Group();
  const glass = new MeshPhysicalMaterial({ color: 0x060505, roughness: 0.16, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06 });
  const metal = new MeshStandardMaterial({ color: 0x3a3436, roughness: 0.28, metalness: 1 });
  const b = 0.12;
  const bodyGeo = new ExtrudeGeometry(roundRect(W - 2 * b, H - 2 * b, 0.85), { depth: D - 2 * b, bevelSize: b, bevelThickness: b, bevelSegments: 5, curveSegments: 20 });
  bodyGeo.translate(0, 0, -(D - 2 * b) / 2);
  phone.add(new Mesh(bodyGeo, [glass, metal]));

  const tex = new CanvasTexture(screenCanvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = maxAniso;
  const sw = W - 0.42, sh = sw * screenCanvas.height / screenCanvas.width;
  const sGeo = new ShapeGeometry(roundRect(sw, sh, 0.72), 20);
  const pos = sGeo.attributes.position, uv = sGeo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / sw + 0.5, pos.getY(i) / sh + 0.5);
  const screen = new Mesh(sGeo, new MeshPhysicalMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: tex, roughness: 0.2, clearcoat: 0.5, envMapIntensity: 0.55, toneMapped: false }));
  screen.position.z = D / 2 + 0.004;
  phone.add(screen);

  // Power and volume keys on the right edge.
  for (const [y, len] of [[2.1, 1.15], [4.4, 2.1]]) {
    const k = new Mesh(new BoxGeometry(0.09, len, 0.26), metal);
    k.position.set(W / 2 + 0.03, y, 0);
    phone.add(k);
  }

  // Back: camera deck with lenses, and the codename.
  const back = new Group();
  back.rotation.y = Math.PI;
  back.position.z = -D / 2;
  const deckGeo = new ExtrudeGeometry(roundRect(W - 0.9, 4.1, 0.6), { depth: 0.12, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3, curveSegments: 16 });
  const deck = new Mesh(deckGeo, [new MeshPhysicalMaterial({ color: 0x2a2124, roughness: 0.34, metalness: 0.5, clearcoat: 0.6 }), metal]);
  deck.position.set(0, H / 2 - 2.6, 0);
  back.add(deck);
  const lens = (x, y, r) => {
    const g = new Group();
    const ring = new Mesh(new TorusGeometry(r, 0.09, 12, 48), metal);
    const barrel = new Mesh(new CylinderGeometry(r, r, 0.14, 40), glass);
    barrel.rotation.x = Math.PI / 2;
    const eye = new Mesh(new CircleGeometry(r * 0.42, 32), new MeshPhysicalMaterial({ color: 0x1a0306, roughness: 0.05, clearcoat: 1 }));
    eye.position.z = 0.075;
    g.add(ring, barrel, eye);
    g.position.set(x, H / 2 - 2.6 + y, 0.22);
    back.add(g);
  };
  lens(-2.0, 0.85, 0.78); lens(-2.0, -1.0, 0.78); lens(0.1, 0.85, 0.5);
  const flash = new Mesh(new CircleGeometry(0.22, 24), new MeshBasicMaterial({ color: BONE }));
  flash.position.set(0.1, H / 2 - 3.6, 0.18);
  back.add(flash);
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const x = c.getContext('2d');
  x.font = '700 190px UnifrakturCook, "Old English Text MT", serif';
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#c1121f';
  x.fillText('duchamp', 512, 128);
  const mt = new CanvasTexture(c);
  mt.colorSpace = SRGBColorSpace;
  const mark = new Mesh(new PlaneGeometry(5.4, 1.35), new MeshBasicMaterial({ map: mt, transparent: true, toneMapped: false }));
  mark.position.set(0, -4.6, 0.01);
  back.add(mark);
  phone.add(back);
  return { phone, tex };
}

function buildArches() {
  const g = new Group();
  const stone = new MeshStandardMaterial({ color: 0x4a4043, roughness: 0.62, metalness: 0.15, envMapIntensity: 0.35 });
  // Three orders of a church portal, stepping back.
  [[8.3, 0.75, -3.2], [7.25, 0.6, -4.5], [6.35, 0.45, -5.7]].forEach(([w, t, z]) => {
    const s = arch(w, -0.6, -13);
    s.holes.push(arch(w - t, -0.6, -12.99, Path));
    const m = new Mesh(new ExtrudeGeometry(s, { depth: 0.7, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 3, curveSegments: 40 }), stone);
    m.position.z = z;
    g.add(m);
  });
  // Light through the opening.
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d'), gr = x.createRadialGradient(128, 118, 8, 128, 128, 128);
  gr.addColorStop(0, '#a30f1b'); gr.addColorStop(0.45, '#4d0a11'); gr.addColorStop(1, '#0d0406');
  x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  const geo = new ShapeGeometry(arch(6, -0.6, -13), 40);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 12 + 0.5, (p.getY(i) + 13) / 23);
  const glow = new Mesh(geo, new MeshBasicMaterial({ map: t, toneMapped: false }));
  glow.position.z = -6;
  g.add(glow);
  return g;
}

// Reflections: a dark room with a few light strips.
function envMap(renderer) {
  const s = new Scene();
  s.add(new Mesh(new BoxGeometry(40, 40, 40), new MeshBasicMaterial({ color: 0x050404, side: BackSide })));
  const strip = (color, k, w, h, x, y, z) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(k), side: 2 }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  strip(BONE, 7, 3, 26, -17, 4, 8);
  strip(BONE, 3, 16, 2, 4, 18, 6);
  strip(RED, 9, 4, 26, 17, 0, -4);
  strip(RED, 5, 20, 4, 0, -17, -6);
  const pm = new PMREMGenerator(renderer);
  const rt = pm.fromScene(s, 0.02);
  pm.dispose();
  return rt.texture;
}

export function start({ stage, canvas, screenCanvas, reducedMotion, onLost }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.setClearColor(0, 0);
  const scene = new Scene();
  scene.environment = envMap(renderer);
  const camera = new PerspectiveCamera(26, 1, 1, 200);
  const { phone, tex } = buildPhone(screenCanvas, Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  const arches = buildArches();
  phone.scale.setScalar(1.24);
  scene.add(phone, arches);
  scene.add(new AmbientLight(BONE, 0.15));
  const key = new DirectionalLight(BONE, 2.2); key.position.set(-9, 14, 12); scene.add(key);
  const rim = new PointLight(0xff2233, 900, 60); rim.position.set(0, 2, -9); scene.add(rim);
  const side = new PointLight(0xff2a3a, 160, 40); side.position.set(8, -4, 1); scene.add(side);

  const REST = -0.4, TURN = Math.PI * 2;
  let yaw = REST, pitch = 0.04, drag = 0, spin = 0, px = 0, py = 0, held = null;
  let raf = 0, onScreen = true, last = 0, pending = false;

  const size = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Fit the arch: 27.6 units tall, 18.6 wide.
    const tan = Math.tan(camera.fov * Math.PI / 360);
    camera.position.set(0, 0.6, Math.max(25.4 / 2 / tan, 17 / 2 / tan / camera.aspect));
    camera.lookAt(0, 0.6, 0);
    camera.updateProjectionMatrix();
    wake();
  };
  // Phones draw the idle movement at half rate to save battery; touch and turns stay smooth.
  const touch = matchMedia('(pointer: coarse)').matches;
  const frame = now => {
    raf = 0;
    if (touch && !held && !spin && now - last < 30) return wake();
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    const ease = 1 - Math.exp(-dt * 5);
    if (!held) drag += (Math.round(drag / TURN) * TURN - drag) * (1 - Math.exp(-dt * 2.2));
    if (spin > 0) {
      spin = Math.max(0, spin - dt / 1.1);
      // Change the display while its back faces the viewer.
      if (pending && spin < 0.5) { tex.needsUpdate = true; pending = false; }
    }
    const e = 1 - spin, turn = spin ? (e < 0.5 ? 4 * e ** 3 : 1 - (-2 * e + 2) ** 3 / 2) * TURN : 0;
    const sway = reducedMotion ? 0 : Math.sin(now / 2600) * 0.06;
    yaw += (REST + px * 0.32 + sway - yaw) * ease;
    pitch += (0.04 + py * 0.14 - pitch) * ease;
    phone.rotation.set(pitch, yaw + drag + turn, 0);
    phone.position.y = -0.7 + (reducedMotion ? 0 : Math.sin(now / 1900) * 0.12);
    arches.rotation.y = yaw * -0.12;
    renderer.render(scene, camera);
    const settling = held || spin || Math.abs(drag - Math.round(drag / TURN) * TURN) > 0.002 || Math.abs(REST + px * 0.32 - yaw) > 0.002;
    if (!reducedMotion || settling) wake();
  };
  function wake() {
    if (!raf && onScreen && !document.hidden) raf = requestAnimationFrame(frame);
  }

  new ResizeObserver(size).observe(stage);
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; wake(); }).observe(stage);
  document.addEventListener('visibilitychange', wake);
  if (!reducedMotion && matchMedia('(hover: hover)').matches) addEventListener('pointermove', e => {
    px = e.clientX / innerWidth * 2 - 1; py = e.clientY / innerHeight * 2 - 1;
  }, { passive: true });
  canvas.addEventListener('pointerdown', e => { held = { x: e.clientX, d: drag }; canvas.setPointerCapture(e.pointerId); wake(); });
  canvas.addEventListener('pointermove', e => { if (held) { drag = held.d + (e.clientX - held.x) * 0.012; wake(); } });
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { held = null; wake(); });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); onScreen = false; onLost(); });
  size();
  renderer.render(scene, camera);

  return {
    // The 2D canvas was redrawn. turn: spin the phone once and swap the display halfway.
    refresh(turn) {
      if (turn && !reducedMotion) { spin = 1; pending = true; } else { tex.needsUpdate = true; }
      wake();
    },
  };
}
