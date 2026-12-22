// WebGL scenes. Loaded on demand by components/Stage.web.js, never on native.
//   road  : a glowing road winding through the dark, with rides floating beside it
//   group : the jeep up close, one rider per member of the ride
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const SHIRTS = ["#F2B134", "#3B6FD4", "#8A2C6A", "#E8E4DA", "#E4572E", "#2AA6A1"];
const SKIN = ["#B97F56", "#8F5B3A", "#D09B73", "#A86F48", "#C68E63", "#7A4B2E"];
const SEATS = [[0.12, -0.36], [0.12, 0.36], [-0.62, -0.36], [-0.62, 0.36], [-1.2, -0.36], [-1.2, 0.36]];

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05, ...o });
function box(w, h, d, r, m, x, y, z, parent) {
  const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, r), m);
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}
function tube(points, r, m, parent) {
  const path = new THREE.CurvePath();
  const v = points.map((p) => new THREE.Vector3(...p));
  for (let i = 1; i < v.length; i++) path.add(new THREE.LineCurve3(v[i - 1], v[i]));
  parent.add(new THREE.Mesh(new THREE.TubeGeometry(path, points.length * 12, r, 10), m));
}

function buildPerson(i, isYou) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.26, 6, 18), mat(isYou ? "#0FA04C" : SHIRTS[i % 6]));
  body.position.y = 0.3; body.scale.set(0.8, 1, 1.1);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 28, 20), mat(SKIN[i % 6]));
  head.position.y = 0.76;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.208, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.56), mat("#1C1614", { roughness: 0.8 }));
  hair.position.y = 0.775; hair.rotation.z = 0.38;
  const eye = new THREE.SphereGeometry(0.02, 8, 8);
  for (const z of [-0.07, 0.07]) {
    const e = new THREE.Mesh(eye, mat("#1C1614"));
    e.position.set(0.178, 0.75, z);
    g.add(e);
  }
  g.add(body, head, hair);
  if (i % 2) { // a bun
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), hair.material);
    bun.position.set(-0.19, 0.86, 0);
    g.add(bun);
  }
  return g;
}

function buildJeep(capacity) {
  const g = new THREE.Group();
  const red = mat("#D8323D", { roughness: 0.32, metalness: 0.15 });
  const deep = mat("#A5202B", { roughness: 0.4 });
  const dark = mat("#1B1D22", { roughness: 0.7 });
  const steel = mat("#C9CED6", { roughness: 0.3, metalness: 0.7 });
  const lamp = mat("#FFF6D6", { emissive: "#FFE9A8", emissiveIntensity: 0.9 });

  box(3.7, 0.16, 1.5, 0.06, dark, 0, 0.5, 0, g);              // chassis
  box(2.35, 0.14, 1.6, 0.05, deep, -0.6, 0.62, 0, g);         // floor
  box(2.35, 0.52, 0.1, 0.05, red, -0.6, 0.88, 0.76, g);       // sides
  box(2.35, 0.52, 0.1, 0.05, red, -0.6, 0.88, -0.76, g);
  box(0.1, 0.56, 1.6, 0.05, red, -1.78, 0.9, 0, g);           // tail
  box(1.4, 0.56, 1.4, 0.12, red, 1.12, 0.9, 0, g);            // bonnet
  box(0.12, 0.58, 1.5, 0.05, red, 0.5, 0.94, 0, g);           // dash
  box(0.06, 0.4, 0.86, 0.02, dark, 1.81, 0.9, 0, g);          // grille
  for (let z = -0.32; z <= 0.33; z += 0.16) box(0.05, 0.34, 0.05, 0.02, steel, 1.84, 0.9, z, g);
  for (const z of [-0.56, 0.56]) {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 24), lamp);
    l.rotation.z = Math.PI / 2; l.position.set(1.82, 0.97, z); g.add(l);
    box(0.82, 0.1, 0.36, 0.05, red, 1.18, 0.96 - 0.02, z * 1.55, g); // front arches
    box(0.86, 0.1, 0.3, 0.05, red, -1.14, 0.94, z * 1.55, g);
    box(0.05, 0.14, 0.12, 0.02, mat("#FF6A5A", { emissive: "#D21F2B", emissiveIntensity: 0.5 }), -1.84, 0.92, z * 1.1, g);
  }
  box(0.16, 0.16, 1.7, 0.06, dark, 1.98, 0.58, 0, g);         // bumpers
  box(0.14, 0.16, 1.6, 0.06, dark, -1.92, 0.58, 0, g);

  tube([[0.52, 1.16, -0.7], [0.3, 1.82, -0.66], [0.3, 1.82, 0.66], [0.52, 1.16, 0.7]], 0.035, dark, g);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 0.66), new THREE.MeshStandardMaterial({ color: "#CFE8F5", transparent: true, opacity: 0.22, side: THREE.DoubleSide, roughness: 0.1 }));
  glass.position.set(0.41, 1.49, 0); glass.rotation.set(0, Math.PI / 2, 0); glass.rotateX(-0.32); g.add(glass);
  tube([[-1.62, 1.1, -0.72], [-1.62, 2.02, -0.68], [-1.62, 2.02, 0.68], [-1.62, 1.1, 0.72]], 0.045, dark, g);

  const wheels = [];
  const addWheel = (x, y, z, spin = true) => {
    const w = new THREE.Group();
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.3, 36), dark);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.32, 28), steel);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.35, 16), dark);
    w.add(tyre, rim, hub);
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.33, 0.2), dark);
      s.rotation.y = (i / 5) * Math.PI * 2; s.position.set(Math.sin(s.rotation.y) * 0.14, 0, Math.cos(s.rotation.y) * 0.14);
      w.add(s);
    }
    const holder = new THREE.Group();
    holder.position.set(x, y, z); holder.add(w); g.add(holder);
    if (spin) { holder.rotation.x = Math.PI / 2; wheels.push(w); } else holder.rotation.z = Math.PI / 2;
    return holder;
  };
  for (const x of [1.18, -1.14]) for (const z of [0.8, -0.8]) addWheel(x, 0.43, z);
  addWheel(-2.02, 1.08, 0, false).scale.setScalar(0.85);      // spare

  const n = Math.min(SEATS.length, Math.max(1, capacity));
  const seat = mat("#3A332E", { roughness: 0.85 });
  for (let i = 0; i < n; i++) {
    const [x, z] = SEATS[i];
    box(0.42, 0.14, 0.5, 0.06, seat, x, 0.78, z, g);
    box(0.13, 0.56, 0.5, 0.06, seat, x - 0.24, 1.06, z, g);
  }
  return { group: g, wheels, seats: n };
}

function label(text) {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 128;
  const x = c.getContext("2d");
  x.font = "500 44px RedHatDisplay_500Medium, sans-serif";
  const w = Math.min(500, x.measureText(text).width + 64);
  x.fillStyle = "rgba(24,52,92,0.55)"; x.strokeStyle = "rgba(125,226,232,0.85)"; x.lineWidth = 3;
  x.beginPath(); x.roundRect(256 - w / 2, 20, w, 88, 14); x.fill(); x.stroke();
  x.fillStyle = "#EAFBFF"; x.textAlign = "center"; x.textBaseline = "middle";
  x.fillText(text, 256, 66, 470);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  s.scale.set(2.2, 0.55, 1);
  return s;
}

function buildRoad(wide) {
  const at = (t) => wide
    ? new THREE.Vector3(-8.5 + 17 * t, -0.35 + Math.sin(t * Math.PI * 3.1 + 0.4) * 1.05, Math.cos(t * Math.PI * 3.1) * 1.7)
    : new THREE.Vector3(Math.sin(t * Math.PI * 3.3 + 0.5) * (1.75 + 0.5 * t), 4.6 - 9.2 * t, Math.cos(t * Math.PI * 3.3 + 0.5) * 1.5);
  const N = 260;
  const pts = Array.from({ length: N + 1 }, (_, i) => at(i / N));
  const curve = new THREE.CatmullRomCurve3(pts);
  const up = new THREE.Vector3(0, 1, 0);
  const half = wide ? 0.62 : 0.6;
  const frame = (t) => {
    const p = at(t), tan = at(Math.min(1, t + 0.002)).sub(at(Math.max(0, t - 0.002))).normalize();
    const side = new THREE.Vector3().crossVectors(tan, up).normalize();
    side.applyAxisAngle(tan, Math.sin(t * Math.PI * 3.1) * 0.45); // bank into bends
    return { p, tan, side };
  };
  const frames = Array.from({ length: N + 1 }, (_, i) => frame(i / N));

  const mtl = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 } },
    vertexShader: "attribute vec2 k; varying vec2 v; void main(){ v=k; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: `varying vec2 v; uniform float time;
      void main(){
        vec3 a=vec3(.62,.42,.98), b=vec3(.22,.56,1.), c=vec3(.16,.93,.66);
        vec3 col = v.x<.5 ? mix(a,b,v.x*2.) : mix(b,c,v.x*2.-1.);
        float edge = pow(abs(v.y), 3.);
        float pulse = pow(max(0., sin((v.x*5. - time*.35 + v.y*.06)*6.283)), 14.);
        float ends = smoothstep(0.,.08,v.x)*smoothstep(1.,.94,v.x);
        gl_FragColor = vec4(col*(1.+pulse), (.2 + .6*edge + .5*pulse)*ends);
      }`,
  });
  const g = new THREE.Group();
  const strands = 42;
  for (let s = 0; s < strands; s++) {
    const u = (s / (strands - 1)) * 2 - 1;
    const pos = new Float32Array((N + 1) * 3), k = new Float32Array((N + 1) * 2);
    frames.forEach((f, i) => {
      const lift = (1 - u * u) * -0.07;
      pos.set([f.p.x + f.side.x * u * half, f.p.y + f.side.y * u * half + lift, f.p.z + f.side.z * u * half], i * 3);
      k.set([i / N, u], i * 2);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("k", new THREE.BufferAttribute(k, 2));
    g.add(new THREE.Line(geo, mtl));
  }
  return { group: g, mtl, frame, curve };
}

function buildDust(wide) {
  const n = 260, p = new Float32Array(n * 3), c = new Float32Array(n * 3);
  const warm = new THREE.Color("#FFB347"), cool = new THREE.Color("#6FD6E8");
  for (let i = 0; i < n; i++) {
    p.set([(Math.random() - 0.5) * (wide ? 17 : 7), (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 5], i * 3);
    (i % 4 ? cool : warm).toArray(c, i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ size: 0.045, vertexColors: true, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
}

export function createStage(canvas, opts) {
  const { mode, still } = opts;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  scene.add(new THREE.HemisphereLight("#ffffff", mode === "road" ? "#2B3E7A" : "#B8A78C", mode === "road" ? 1.9 : 2.1));
  const sun = new THREE.DirectionalLight(mode === "road" ? "#CFE4FF" : "#FFF3DC", 2.6);
  sun.position.set(4, 6, 5);
  scene.add(sun);

  const root = new THREE.Group();
  scene.add(root);
  const pointer = { x: 0, y: 0 }, eased = { x: 0, y: 0 };
  let scroll = 0, time = 0, raf = 0, last = 0, visible = true, dead = false;
  let road, dust, labels = [], jeep, people = [], shadow, wide = null, drive = 1, entered = still ? 1 : 0;

  function wipe(o) {
    o.traverse((x) => {
      x.geometry?.dispose();
      for (const m of [].concat(x.material || [])) { m.map?.dispose(); m.dispose(); }
    });
    o.parent?.remove(o);
  }

  function makeJeep(capacity) {
    if (jeep) wipe(jeep.group);
    people = [];
    jeep = buildJeep(capacity);
    jeep.capacity = capacity;
    root.add(jeep.group);
  }
  // riders: array of { id, you }. A newcomer drops into their seat.
  function setRiders(list, capacity) {
    const first = !jeep;
    if (!jeep || jeep.capacity !== capacity) makeJeep(capacity);
    const shown = list.slice(0, jeep.seats);
    people.filter((p) => !shown.some((r) => r.id === p.id)).forEach((p) => wipe(p.obj));
    people = people.filter((p) => shown.some((r) => r.id === p.id));
    const used = new Set(people.map((p) => p.seat));
    shown.forEach((r) => {
      if (people.some((p) => p.id === r.id)) return;
      let seat = 0; while (used.has(seat)) seat++;
      used.add(seat);
      const obj = buildPerson(seat, r.you);
      obj.position.set(SEATS[seat][0], 0.84, SEATS[seat][1]);
      jeep.group.add(obj);
      people.push({ id: r.id, seat, obj, drop: first || still ? 0 : 2.6, v: 0 });
    });
  }
  function setLabels(list) {
    labels.forEach((l) => { l.s.material.map.dispose(); l.s.material.dispose(); root.remove(l.s); });
    if (!road) return;
    labels = list.slice(0, 6).map((text, i, a) => {
      const s = label(text);
      const [t0, t1] = wide ? [0.4, 0.92] : opts.labelRange || [0.12, 0.88]; // stretch of road free of headline
      const t = t0 + ((t1 - t0) * i) / Math.max(1, a.length - 1);
      const { p } = road.frame(t);
      const base = wide ? new THREE.Vector3(p.x, p.y + (i % 2 ? 1.25 : 0.8), p.z * 0.4) : new THREE.Vector3((i % 2 ? 1 : -1) * 1.75, p.y + 0.3, 0.7);
      s.position.copy(base);
      root.add(s);
      return { s, base, i };
    });
  }
  function layoutRoad() {
    if (road) { wipe(road.group); wipe(dust); }
    road = buildRoad(wide); dust = buildDust(wide);
    root.add(road.group, dust);
    setLabels(opts.labels || []);
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    if (mode === "road") {
      const nowWide = w / h > 1.35;
      if (nowWide !== wide) { wide = nowWide; layoutRoad(); }
      if (wide) cam.position.set(0, 1.9, 9.4 * Math.max(1, 2.6 / cam.aspect)); else cam.position.set(0, 1.5, 12.8 * Math.max(1, 0.62 / cam.aspect));
      cam.lookAt(0, wide ? 0.1 : 0, 0);
    } else {
      cam.position.set(0, 2.1, 9.2 * Math.max(1, 1.5 / cam.aspect));
      cam.lookAt(0, 1.5, 0); // keeps the wheels on the road strip
    }
    cam.updateProjectionMatrix();
    draw(0);
  }

  const q = new THREE.Quaternion(), m4 = new THREE.Matrix4();
  function draw(dt) {
    if (dead) return;
    time += dt;
    eased.x += (pointer.x - eased.x) * Math.min(1, dt * 4);
    eased.y += (pointer.y - eased.y) * Math.min(1, dt * 4);
    if (mode === "road") {
      if (!road) return;
      road.mtl.uniforms.time.value = time;
      const t = 0.06 + ((time * 0.045 + (wide ? 0.6 : 0.58)) % 0.88);
      const f = road.frame(t);
      const upv = new THREE.Vector3().crossVectors(f.side, f.tan).normalize();
      m4.makeBasis(f.tan, upv, f.side); q.setFromRotationMatrix(m4);
      jeep.group.position.copy(f.p).addScaledVector(upv, 0.0);
      jeep.group.quaternion.copy(q);
      jeep.group.scale.setScalar((wide ? 0.4 : 0.44) * Math.min(1, (t - 0.06) * 14, (0.94 - t) * 14));
      jeep.wheels.forEach((w) => { w.rotation.y -= dt * 7; });
      labels.forEach((l) => { l.s.position.y = l.base.y + Math.sin(time * 0.8 + l.i * 1.7) * 0.09; });
      dust.position.y = -((time * 0.12) % 1.5);
      root.rotation.y = eased.x * 0.16; root.rotation.x = eased.y * 0.07;
    } else {
      if (!jeep) return;
      entered += (1 - entered) * Math.min(1, dt * 2.2);
      const away = 1 - entered;
      drive += ((away > 0.02 ? 1 : 0) - drive) * Math.min(1, dt * 3);
      root.position.x = -8 * away;
      root.rotation.y = -0.62 + eased.x * 0.5 + scroll * 0.0045;
      root.rotation.x = eased.y * 0.06;
      jeep.group.position.y = Math.sin(time * 9) * 0.012 * drive;
      jeep.wheels.forEach((w) => { w.rotation.y -= dt * 16 * away; });
      people.forEach((p, i) => {
        if (p.drop > 0 || p.v) { // spring down into the seat; the jeep gives a little
          p.v += (-46 * p.drop - 7 * p.v) * dt; p.drop += p.v * dt;
          if (Math.abs(p.drop) < 0.003 && Math.abs(p.v) < 0.02) { p.drop = 0; p.v = 0; }
        }
        p.obj.position.y = 0.84 + Math.max(-0.05, p.drop);
        p.obj.rotation.y = Math.sin(time * 0.7 + i * 2.1) * 0.22;
      });
    }
    renderer.render(scene, cam);
  }
  function loop(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    draw(dt);
    schedule();
  }
  function schedule() {
    if (!still && visible && !dead && !document.hidden && !raf) raf = requestAnimationFrame(loop);
  }

  if (mode === "group") {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const x = c.getContext("2d"), gr = x.createRadialGradient(64, 64, 4, 64, 64, 64);
    gr.addColorStop(0, "rgba(15,18,28,.55)"); gr.addColorStop(1, "rgba(15,18,28,0)");
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    shadow = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.005;
    root.add(shadow);
  }
  setRiders(opts.riders || [], opts.capacity || 4);

  const onMove = (e) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  };
  const onHide = () => { last = 0; schedule(); };
  if (!still) window.addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener("visibilitychange", onHide);
  const ro = new ResizeObserver(resize); ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; last = 0; schedule(); }); io.observe(canvas);
  resize();
  schedule();

  return {
    setRiders: (l, cap) => { setRiders(l, cap); if (still) draw(0); },
    setLabels: (l) => { opts.labels = l; setLabels(l); if (still) draw(0); },
    setScroll: (y) => { scroll = still ? 0 : y; },
    dispose() {
      dead = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", onHide);
      ro.disconnect(); io.disconnect();
      [...scene.children].forEach(wipe);
      renderer.dispose();
    },
  };
}
