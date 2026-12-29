'use strict';
/* The 3D fridge (three.js). Top shelf: use first. Middle: this week. Bottom: later.
   One camera serves every page: each page has a pose, and scrolling moves the camera in.
   Switching storage place closes the doors, swaps the food and opens them again. */
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

function makeFridge(canvas, area) {     // area: the element the fridge is framed in
  const T = window.THREE;
  if (!T) return null;
  let R; try { R = new T.WebGLRenderer({canvas, alpha:true, antialias:true}); } catch { return null; }
  T.ColorManagement.legacyMode = false;
  R.outputEncoding = T.sRGBEncoding; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 1, 90), root = new T.Group();
  scene.add(root);
  const W = 6.4, H = 5.5, D = 2, LEVEL = [3.72, 1.86, 0], SLOTS = 8;

  // Soft-box studio for reflections
  const studio = new T.Scene(); studio.background = new T.Color('#8f878a');
  [['#ffffff', 5, 8, 4, 0, 9, 3], ['#ffffff', 3, 3, 8, -9, 2, 5], ['#fff1d8', 2.500, 3, 8, 9, 2, 5]].forEach(([c, k, w, h, x, y, z]) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(k), side:T.DoubleSide})); m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m); });
  const pm = new T.PMREMGenerator(R); scene.environment = pm.fromScene(studio, .04).texture; pm.dispose();
  const mat = (color, roughness = .5, more) => new T.MeshStandardMaterial({color, roughness, envMapIntensity:.75, ...more});
  const mesh = (geo, m, x = 0, y = 0, z = 0, parent = root) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };

  // Rounded box, centred on x and z, standing on y = 0
  function rbox(w, h, d, r = .06) {
    const b = Math.min(r, .06), s = new T.Shape(), x = w / 2 - b, y = d / 2 - b, q = Math.min(r, x, y);
    s.moveTo(-x + q, -y); s.lineTo(x - q, -y); s.absarc(x - q, -y + q, q, -Math.PI / 2, 0); s.absarc(x - q, y - q, q, 0, Math.PI / 2); s.absarc(-x + q, y - q, q, Math.PI / 2, Math.PI); s.absarc(-x + q, -y + q, q, Math.PI, Math.PI * 1.5);
    const g = new T.ExtrudeGeometry(s, {depth:Math.max(.001, h - 2 * b), bevelThickness:b, bevelSize:b, bevelSegments:3, curveSegments:6}); g.translate(0, 0, b); g.rotateX(-Math.PI / 2); return g;
  }
  const lathe = p => new T.LatheGeometry(p.map(q => new T.Vector2(...q)), 32);

  // Cabinet
  const steel = mat('#6b2a3c', .36, {metalness:.5}), liner = mat('#faf8f7', .55), wall = .2;
  mesh(rbox(W + wall * 2, wall, D + wall, .08), steel, 0, H, -.1); mesh(rbox(W + wall * 2, wall, D + wall, .08), steel, 0, -wall, -.1);
  for (const s of [-1, 1]) mesh(new T.BoxGeometry(wall, H, D + wall), steel, s * (W + wall) / 2, H / 2, -.1);
  const back = mesh(new T.BoxGeometry(W, H, .1), liner, 0, H / 2, -D / 2 - .05);
  for (const s of [-1, 1]) mesh(new T.BoxGeometry(.03, H, D), liner, s * (W / 2 - .015), H / 2, 0);
  mesh(new T.BoxGeometry(W, .03, D), liner, 0, .015, 0); back.castShadow = false;
  const led = mesh(new T.BoxGeometry(W * .8, .05, .12), new T.MeshBasicMaterial({color:'#ffffff'}), 0, H - .05, D / 2 - .5); led.castShadow = false;
  const glass = new T.MeshPhysicalMaterial({color:'#eef0f4', transparent:true, opacity:.38, roughness:.06, clearcoat:1, depthWrite:false}), tin = mat('#c9cfca', .32, {metalness:.55}), rim = mat('#ffffff', .3);
  for (const y of LEVEL.slice(0, 2)) { const g = mesh(new T.BoxGeometry(W - .06, .05, D - .1), glass, 0, y - .025, 0); g.castShadow = false; mesh(rbox(W - .06, .15, .08, .03), rim, 0, y - .12, D / 2 - .05); }
  mesh(rbox(W - .06, .15, .08, .03), rim, 0, -.12, D / 2 - .02);
  for (const s of [-1, 1]) mesh(rbox(.6, .16, .6), steel, s * W * .4, -.38, 0);

  // French doors with bins on the inside
  const doors = [-1, 1].map(s => { const g = new T.Group(), w = W / 2 + wall - .02; g.position.set(s * (W / 2 + wall), 0, D / 2 + .02); root.add(g);
    mesh(rbox(w, H + wall * 2, .2, .1), steel, -s * w / 2, -wall, .1, g); mesh(rbox(w - .3, H - .2, .06, .1), liner, -s * w / 2, .1, -.03, g);
    mesh(rbox(.09, 1.9, .1, .04), mat('#d5dada', .25, {metalness:.8}), -s * (w - .28), 1.9, .29, g);
    for (const y of [.5, 2.300, 4]) { mesh(rbox(w - .5, .07, .42, .06), liner, -s * w / 2, y, -.26, g); const f = mesh(rbox(w - .5, .42, .05, .04), glass, -s * w / 2, y, -.46, g); f.castShadow = false; }
    return {g, s}; });

  // Light
  const sun = new T.DirectionalLight('#fffaf2', .75); sun.position.set(-3, 9, 13); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, {left:-7, right:7, top:7, bottom:-7, near:2, far:30}); scene.add(sun);
  const lamp = new T.PointLight('#ffffff', .9, 9, 1.6); lamp.position.set(0, H - .3, D / 2 + .3); root.add(lamp);
  const mid = new T.PointLight('#ffffff', .35, 7, 1.6); mid.position.set(0, 1.5, D / 2 + 1.200); root.add(mid);
  const floor = new T.Mesh(new T.PlaneGeometry(60, 30), new T.ShadowMaterial({color:'#30101b', opacity:.26})); floor.rotation.x = -Math.PI / 2; floor.position.y = -.39; floor.receiveShadow = true; root.add(floor);

  // Food packaging, each about 0.6 wide
  const white = mat('#fbfaf6', .45), clear = new T.MeshPhysicalMaterial({color:'#ffffff', transparent:true, opacity:.32, roughness:.08, clearcoat:1, depthWrite:false}), stem = mat('#4d5b2b', .8), dark = mat('#33272b', .5);
  const G = {}, geo = (k, f) => G[k] ||= f();
  const SHAPES = {
    carton:(g, m) => { mesh(geo('c1', () => rbox(.56, .92, .5, .03)), white, 0, 0, 0, g); mesh(geo('c2', () => rbox(.57, .34, .51, .03)), m.color.getHSL({}).l > .8 ? mat('#2f73c9', .4) : m, 0, .26, 0, g);
      mesh(geo('c3', () => { const s = new T.Shape(); s.moveTo(-.25, 0); s.lineTo(.25, 0); s.lineTo(.03, .24); s.lineTo(.03, .34); s.lineTo(-.03, .34); s.lineTo(-.03, .24); const e = new T.ExtrudeGeometry(s, {depth:.54, bevelEnabled:false}); e.translate(0, 0, -.27); e.rotateY(Math.PI / 2); return e; }), white, 0, .91, 0, g); },
    tub:(g, m) => { mesh(geo('t1', () => lathe([[0,0],[.25,0],[.31,.42],[0,.42]])), m, 0, 0, 0, g); mesh(geo('t2', () => lathe([[0,0],[.33,0],[.34,.03],[.33,.06],[0,.06]])), white, 0, .42, 0, g); },
    box:(g, m) => { mesh(geo('b1', () => rbox(.6, .78, .34, .03)), m, 0, 0, 0, g); mesh(geo('b2', () => rbox(.4, .26, .02, .02)), white, 0, .3, .17, g); },
    wedge:(g, m) => mesh(geo('w1', () => { const s = new T.Shape(); s.moveTo(-.36, 0); s.lineTo(.36, -.24); s.lineTo(.36, .24); const e = new T.ExtrudeGeometry(s, {depth:.3, bevelSize:.02, bevelThickness:.02, bevelSegments:2}); e.rotateX(-Math.PI / 2); e.rotateY(.5); return e; }), m, 0, .03, 0, g),
    eggs:(g, m) => { mesh(geo('e1', () => rbox(.86, .2, .46, .06)), m, 0, 0, 0, g); for (let i = 0; i < 8; i++) { const e = mesh(geo('e2', () => new T.SphereGeometry(.095, 18, 14)), i % 3 ? mat('#e9c9a6', .55) : white, -.3 + (i % 4) * .2, .23, i < 4 ? .1 : -.1, g); e.scale.y = 1.3; } },
    tray:(g, m) => { mesh(geo('y1', () => rbox(.78, .12, .54, .08)), dark, 0, 0, 0, g); [[-.17, .02], [.17, -.05], [0, .12]].forEach(([x, z]) => { const o = mesh(geo('y2', () => new T.SphereGeometry(.21, 20, 14)), m, x, .16, z, g); o.scale.set(1, .52, .8); }); mesh(geo('y3', () => rbox(.76, .22, .52, .08)), clear, 0, .1, 0, g).castShadow = false; },
    lunchbox:(g, m) => { mesh(geo('l1', () => rbox(.78, .26, .52, .1)), m, 0, .02, 0, g); mesh(geo('l2', () => rbox(.8, .34, .54, .1)), clear, 0, 0, 0, g).castShadow = false; mesh(geo('l3', () => rbox(.84, .07, .58, .1)), mat('#8a2f49', .4), 0, .34, 0, g); },
    leaf:(g, m) => { for (let i = 0; i < 9; i++) { const a = i * 2.4, r = i ? .17 : 0, o = mesh(geo('f1', () => new T.IcosahedronGeometry(.2, 1)), m, Math.cos(a) * r, .2 + (i % 3) * .12, Math.sin(a) * r * .8, g); o.scale.set(1, .85, .9); o.rotation.set(i, i * 2, 0); } m.flatShading = true; },
    long:(g, m) => { for (let i = 0; i < 3; i++) { const o = mesh(geo('o1', () => { const c = new T.CapsuleGeometry(.1, .56, 6, 16); c.rotateZ(Math.PI / 2); return c; }), m, i * .03, .1 + (i === 2 ? .17 : 0), i === 2 ? 0 : (i - .5) * .21, g); o.rotation.y = (i - 1) * .06; } },
    round:(g, m) => { [[-.19, 0, .06], [.19, 0, 0], [0, .29, -.02]].forEach(([x, y, z]) => { const o = mesh(geo('r1', () => new T.SphereGeometry(.2, 24, 18)), m, x, .185 + y, z, g); o.scale.y = .92; mesh(geo('r2', () => new T.CylinderGeometry(.012, .016, .08, 6)), stem, x, .39 + y, z, g); }); },
    loaf:(g, m) => { mesh(geo('v1', () => rbox(.82, .34, .42, .14)), m, 0, 0, 0, g); const o = mesh(geo('v2', () => { const c = new T.CapsuleGeometry(.22, .42, 6, 18); c.rotateZ(Math.PI / 2); return c; }), m, 0, .32, 0, g); o.scale.set(1, .7, 1); },
    can:(g, m) => { mesh(geo('a1', () => lathe([[0,0],[.23,0],[.24,.03],[.23,.06],[.23,.56],[.24,.59],[.23,.62],[0,.61]])), tin, 0, 0, 0, g); mesh(geo('a2', () => new T.CylinderGeometry(.236, .236, .44, 32)), m, 0, .31, 0, g); },
    jar:(g, m) => { mesh(geo('j1', () => lathe([[0,0],[.22,0],[.26,.05],[.26,.46],[.2,.54],[0,.54]])), m, 0, 0, 0, g); mesh(geo('j2', () => lathe([[0,0],[.22,0],[.22,.12],[0,.13]])), white, 0, .54, 0, g); },
    bottle:(g, m) => { mesh(geo('z1', () => lathe([[0,0],[.2,0],[.23,.04],[.23,.7],[.09,.95],[.09,1.05],[0,1.05]])), m, 0, 0, 0, g); mesh(geo('z2', () => lathe([[0,0],[.11,0],[.11,.12],[0,.12]])), white, 0, 1.05, 0, g); mesh(geo('z3', () => new T.CylinderGeometry(.236, .236, .26, 32, 1, true)), white, 0, .4, 0, g); },
    bag:(g, m) => { const o = mesh(geo('g1', () => new T.SphereGeometry(.36, 24, 18)), m, 0, .36, 0, g); o.scale.set(1, 1, .5); mesh(geo('g2', () => rbox(.56, .14, .08, .03)), m, 0, .66, 0, g); mesh(geo('g3', () => new T.CircleGeometry(.17, 28)), white, 0, .36, .182, g); }
  };
  const ringGeo = new T.CylinderGeometry(.44, .44, .025, 40), ringMat = new T.MeshBasicMaterial({color:'#ffa21a'});

  // Camera pose per page: distance, height looked at, sideways aim, tilt, turn, how far the doors stand open
  const POSES = {
    kitchen:{d:1, y:H / 2 - .1, x:0, tilt:.1, turn:0, open:1}, recipes:{d:.66, y:3.3, x:-.4, tilt:.2, turn:.3, open:1},
    shopping:{d:.86, y:H / 2 + .1, x:0, tilt:.16, turn:-.62, open:.74}, report:{d:.86, y:H / 2 + .1, x:0, tilt:.12, turn:.55, open:.2}
  };
  let pose = POSES.kitchen, scroll = 0; const now = {...POSES.kitchen}, box = {};

  // Cold air rolling out of the open doors
  const pc = document.createElement('canvas'); pc.width = pc.height = 64; const pen = pc.getContext('2d'), pg = pen.createRadialGradient(32, 32, 0, 32, 32, 32); pg.addColorStop(0, 'rgba(255,255,255,1)'); pg.addColorStop(1, 'rgba(255,255,255,0)'); pen.fillStyle = pg; pen.fillRect(0, 0, 64, 64);
  const puff = new T.CanvasTexture(pc), mist = calm ? [] : Array.from({length:26}, () => { const m = new T.Sprite(new T.SpriteMaterial({map:puff, transparent:true, opacity:0, depthWrite:false, color:'#eafff6'})); root.add(m); return {m, t:Math.random(), x:(Math.random() - .5) * W, sp:.1 + Math.random() * .1, sc:1.4 + Math.random() * 1.8}; });
  let chill = 0;

  const live = new Map();                 // id -> {group, target position, scale}
  let going = [], open = 0, want = 0, intro = 1, first = true, place = null, queued = null, yaw = 0, look = 0, dirty = 8, cw = 0, ch = 0, t0 = 0, hover = null, labels = [];

  function layout(list) {
    const rows = [[], [], []]; list.forEach(i => rows[i.shelf].push(i));
    const keep = new Set();
    rows.forEach((row, s) => row.slice(0, SLOTS * 2 - 1).forEach((it, i) => {
      const two = row.length > SLOTS, n = two ? Math.ceil(Math.min(row.length, SLOTS * 2 - 1) / 2) : row.length, back = two && i >= n, k = back ? i - n : i, gap = Math.min(1.1, (W - 1) / Math.max(1, n - .5)), x = -W / 2 + .66 + (k + (back ? .5 : 0)) * gap;
      keep.add(it.id);
      let o = live.get(it.id);
      const sig = it.shape + it.color;
      if (o && o.sig !== sig) { root.remove(o.g); live.delete(it.id); o = null; }
      if (!o) { const g = new T.Group(), m = mat(it.color, .48); SHAPES[it.shape](g, m); const ring = new T.Mesh(ringGeo, ringMat); ring.position.y = .013; g.add(ring); g.rotation.y = ((it.id.charCodeAt(it.id.length - 1) * 37) % 30 - 15) / 60; g.scale.setScalar(calm ? 1 : .01); g.userData.id = it.id; root.add(g);
        o = {g, ring, sig, v:0, s:calm ? 1 : 0, wait:.1 + s * .1 + k * .05, x, y:LEVEL[s] + .03, z:0}; g.position.set(x, LEVEL[s] + .03, two ? (back ? -.5 : .35) : .1); o.big = 1; live.set(it.id, o); }
      o.x = x; o.y = LEVEL[s] + .03; o.z = two ? (back ? -.5 : .35) : .1; o.big = n > 6 ? 1 : 1.18; o.ring.visible = s === 0;
    }));
    for (const [id, o] of live) if (!keep.has(id)) { live.delete(id); calm ? root.remove(o.g) : going.push(o); }
    dirty = 8;
  }
  function update(list, where) {
    if (first) { first = false; if (calm) { want = 1; intro = 0; } else setTimeout(() => want = 1, 350); }
    const tint = {fridge:['#faf8f7', '#ffffff'], freezer:['#e6f1f8', '#d3ecff'], pantry:['#d8b88a', '#ffdfae']}[where];
    const paint = () => { liner.color.set(tint[0]); lamp.color.set(tint[1]); };
    if (place === null || calm || where === place) { if (queued && !calm && place !== null) { queued.list = list; } else { place = where; paint(); layout(list); } }
    else { want = 0; queued = {list, go:() => { place = where; paint(); live.forEach(o => root.remove(o.g)); live.clear(); going.forEach(o => root.remove(o.g)); going = []; }}; place = where; }
  }

  function resize() { cw = canvas.clientWidth; ch = canvas.clientHeight; if (!cw || !ch) return; R.setSize(cw, ch, false); dirty = 8; aim(1, 1); R.render(scene, cam); }
  // The canvas fills the page; the camera is framed on `area` and simply sees past its edges
  function aim(k, dt) {
    const t = {l:area.offsetLeft, t:area.offsetTop, w:Math.max(80, area.offsetWidth), h:Math.max(120, area.offsetHeight)};
    for (const q in t) box[q] = box[q] === undefined || calm ? t[q] : box[q] + (t[q] - box[q]) * k;
    for (const q in now) now[q] += (pose[q] - now[q]) * k;
    const as = box.w / box.h, th = Math.tan(cam.fov / 2 * Math.PI / 180), d = (Math.max(3.75 / th, 4.95 / (th * as)) + 2.2) * now.d * (1 + intro * .6) * (1 - scroll * .34), y = now.y + scroll * .7;
    cam.aspect = as; cam.position.set(now.x, y + Math.sin(now.tilt) * d, Math.cos(now.tilt) * d); cam.lookAt(now.x, y, 0); cam.setViewOffset(box.w, box.h, -box.l, -box.t, cw, ch);
  }
  const ro = new ResizeObserver(resize); ro.observe(canvas);
  let seen = true; const io = new IntersectionObserver(e => { seen = e[0].isIntersecting; dirty = 8; }); io.observe(canvas.parentElement);

  const ray = new T.Raycaster(), hit = e => { const b = canvas.getBoundingClientRect(); ray.setFromCamera({x:(e.clientX - b.left) / b.width * 2 - 1, y:1 - (e.clientY - b.top) / b.height * 2}, cam); let o = ray.intersectObjects([...live.values()].map(o => o.g), true)[0]?.object; while (o && !o.userData.id) o = o.parent; return o?.userData.id || null; };
  canvas.addEventListener('pointermove', e => { look = (e.offsetX / cw - .5) * .3; const id = hit(e); if (id !== hover) { hover = id; canvas.style.cursor = id ? 'pointer' : ''; api.onHover?.(id); } dirty = 8; });
  canvas.addEventListener('pointerleave', () => { look = 0; hover = null; api.onHover?.(null); });
  canvas.addEventListener('click', e => { const id = hit(e); if (id) api.onPick?.(id); });

  const v = new T.Vector3(), screen = (x, y, z) => { v.set(x, y, z).applyMatrix4(root.matrixWorld).project(cam); return [(v.x + 1) / 2 * cw, (1 - v.y) / 2 * ch]; };
  function frame(ms) {
    requestAnimationFrame(frame);
    const dt = Math.min(.034, (ms - t0) / 1000 || .016); t0 = ms;
    if (!seen || scroll >= 1 || document.hidden || !cw || (calm && dirty-- <= 0)) return;
    if (!first && want) intro += -intro * Math.min(1, dt * 1.9);
    aim(calm ? 1 : 1 - Math.exp(-dt * 3.4), dt); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    yaw += ((calm ? 0 : look + Math.sin(ms / 3200) * .03) - yaw) * Math.min(1, dt * 4); root.rotation.y = yaw + now.turn - intro * .75;
    const goal = want * pose.open; open += (goal - open) * (calm ? 1 : Math.min(1, dt * (want ? 2.8 : 7)));
    chill += ((place === 'pantry' ? 0 : place === 'freezer' ? .2 : .09) * open - chill) * Math.min(1, dt * 2);
    for (const p of mist) { p.t = (p.t + dt * p.sp) % 1; const q = p.t; p.m.position.set(p.x * (1 + q * .25), .7 - q * 1.2, D / 2 + .1 + q * 2.6); p.m.scale.set(p.sc * (1 + q), p.sc * (.5 + q * .5), 1); p.m.material.opacity = Math.sin(q * Math.PI) * chill; }
    if (!want && open < .03 && queued) { const q = queued; queued = null; q.go(); layout(q.list); want = 1; }
    doors.forEach(d => d.g.rotation.y = d.s * 1.92 * open); lamp.intensity = .6 * open; mid.intensity = .35 * open; led.visible = open > .1;
    for (const o of live.values()) { if (open < .35) continue; if ((o.wait -= dt) > 0) continue;
      if (!calm) { o.v += ((1 - o.s) * 170 - o.v * 17) * dt; o.s += o.v * dt; }
      const up = hover === o.g.userData.id ? .12 : 0, f = calm ? 1 : Math.min(1, dt * 8); o.g.scale.setScalar(Math.max(.01, o.s * o.big)); o.g.position.x += (o.x - o.g.position.x) * f; o.g.position.y += (o.y + up - o.g.position.y) * f; o.g.position.z += (o.z + up - o.g.position.z) * f; }
    going = going.filter(o => { o.s -= dt * 1.6; if (o.s <= 0) { root.remove(o.g); return false; } o.g.position.z += dt * 5; o.g.position.y += dt * 1.2; o.g.rotation.y += dt * 4; o.g.scale.setScalar(o.s); return true; });
    root.updateMatrixWorld(); R.render(scene, cam);
    labels.forEach((el, s) => { const [x, y] = screen(-W / 2 + .06, LEVEL[s] - .05, D / 2); el.style.transform = `translate(${x}px,${y}px) translate(0,-50%)`; el.style.opacity = open > .6 && pose === POSES.kitchen && scroll < .55 && intro < .25 ? 1 : 0; });
    const o = hover && live.get(hover); if (o && api.tip) { const [x, y] = screen(o.g.position.x, o.y + 1.15, o.z), w = api.tip.offsetWidth / 2; api.tip.style.transform = `translate(${Math.min(cw - w - 4, Math.max(w + 4, x))}px,${Math.max(50, y)}px) translate(-50%,-100%)`; }
  }
  resize(); requestAnimationFrame(frame);
  const api = {update, go:v => { pose = POSES[v]; dirty = 60; }, setScroll:v => { scroll = calm ? (v >= 1 ? 1 : 0) : v; dirty = 8; }, setLabels:l => { labels = l; dirty = 8; }};
  return api;
}
