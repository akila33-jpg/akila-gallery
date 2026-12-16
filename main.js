// Akila 阿錡拉｜移動的美術課 — 3D 線上展廳 demo
const WORKS = [
  { t: '朝陽', f: 'work-01-chaoyang' },
  { t: '流水', f: 'work-02-liushui' },
  { t: '原彩', f: 'work-03-yuancai' },
  { t: '樹影', f: 'work-04-shuying' },
  { t: '暮色', f: 'work-05-mose' },
  { t: '星空', f: 'work-06-xingkong' },
];
const META = '2026 · 70 × 90 cm · 壓克力顏料、畫布';
const params = new URLSearchParams(location.search);
const CAPTURE = params.has('capture');
const $ = (s) => document.querySelector(s);
const pad = (n) => String(n).padStart(2, '0');

function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); }
  catch (e) { return false; }
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const webgl = hasWebGL();

// ---------- 2D fallback (always built, shown when needed) ----------
function buildFlat() {
  const grid = $('#fgrid');
  grid.innerHTML = WORKS.map((w, i) => '<article class="f-item"><div class="f-frame"><img src="img/' + w.f + '.jpg" srcset="img/' + w.f + '-s.jpg 390w, img/' + w.f + '.jpg 797w" sizes="(max-width:700px) 90vw, 340px" width="797" height="1024" loading="lazy" decoding="async" alt="Akila《移動的美術課》〈' + w.t + '〉"></div><div class="f-cap"><h3>〈' + w.t + '〉</h3><span>' + pad(i + 1) + ' / 06</span></div><p class="f-meta">' + META + '</p></article>').join('');
}
function start2D() {
  document.body.classList.add('mode2d');
  document.body.classList.remove('mode3d', 'locked');
  $('#flat').hidden = false;
  if (webgl && !reduced) { const b = $('#to3d'); b.hidden = false; b.onclick = () => { location.href = location.pathname; }; }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.15 });
  document.querySelectorAll('.f-item').forEach((el, i) => { el.style.transitionDelay = (i % 3) * 0.12 + 's'; io.observe(el); });
  if (matchMedia('(hover:hover)').matches) {
    document.querySelectorAll('.f-frame').forEach((fr) => {
      fr.addEventListener('pointermove', (e) => { const r = fr.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; fr.style.transform = 'perspective(900px) rotateY(' + x * 10 + 'deg) rotateX(' + -y * 10 + 'deg) translateZ(10px)'; });
      fr.addEventListener('pointerleave', () => { fr.style.transform = ''; });
    });
  }
}
buildFlat();

if (params.get('mode') === '2d' || !webgl || reduced) start2D();
else start3D().catch((err) => { console.warn('3D 展廳無法啟動，改用 2D：', err); start2D(); });

// ---------- 3D gallery ----------
async function start3D() {
  document.body.classList.add('mode3d');
  $('#to2d').onclick = () => { location.search = '?mode=2d'; };
  const lite = matchMedia('(max-width: 760px), (pointer: coarse)').matches || params.has('lite');

  const THREE = await import('three');
  const { Reflector } = await import('three/addons/objects/Reflector.js');
  let EffectComposer, RenderPass, UnrealBloomPass, OutputPass;
  if (!lite) {
    [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }] = await Promise.all([
      import('three/addons/postprocessing/EffectComposer.js'), import('three/addons/postprocessing/RenderPass.js'),
      import('three/addons/postprocessing/UnrealBloomPass.js'), import('three/addons/postprocessing/OutputPass.js')]);
  }
  const V3 = THREE.Vector3;

  // tagline split into characters for the cinematic reveal
  const tag = $('#tagline'); const txt = tag.textContent; tag.textContent = '';
  [...txt].forEach((ch, i) => { const s = document.createElement('span'); s.className = 'ch'; s.textContent = ch; s.style.transitionDelay = (0.25 + i * 0.09) + 's'; tag.appendChild(s); if (ch === '，') { const b = document.createElement('span'); b.className = 'br'; tag.appendChild(b); } });
  const chars = [...tag.querySelectorAll('.ch')];

  const canvas = $('#gl');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite, powerPreference: 'high-performance', preserveDrawingBuffer: CAPTURE });
  const DPR = Math.min(devicePixelRatio || 1, lite ? 1.5 : 2);
  renderer.setPixelRatio(DPR);
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); start2D(); });

  const scene = new THREE.Scene();
  const BG = 0x0d0b09;
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.Fog(BG, 14, 46);
  const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.05, 120);

  // hall dimensions
  const HW = 3.5, HH = 5, Z0 = 6, Z1 = -54, LEN = Z0 - Z1, ZC = (Z0 + Z1) / 2;
  const PW = 1.4, PH = 1.8; // 70 × 90 proportion, enlarged for the virtual room

  // loading
  const manager = new THREE.LoadingManager();
  manager.onProgress = (u, l, t) => { const p = Math.round((l / t) * 100); $('#barFill').style.width = p + '%'; $('#pct').textContent = p + '%'; };
  const loader = new THREE.TextureLoader(manager);
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const texDone = Promise.all(WORKS.map((w) => new Promise((res, rej) => loader.load('img/' + w.f + '.jpg', (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; res(t); }, undefined, rej))));

  // ---- room ----
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xd8d0c3, roughness: 0.93 });
  const addPlane = (w, h, mat, pos, rot) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.copy(pos); m.rotation.set(rot[0], rot[1], rot[2]); scene.add(m); return m; };
  addPlane(LEN, HH, wallMat, new V3(-HW, HH / 2, ZC), [0, Math.PI / 2, 0]);
  addPlane(LEN, HH, wallMat, new V3(HW, HH / 2, ZC), [0, -Math.PI / 2, 0]);
  addPlane(HW * 2, HH, wallMat, new V3(0, HH / 2, Z1), [0, 0, 0]);
  addPlane(HW * 2, HH, wallMat, new V3(0, HH / 2, Z0), [0, Math.PI, 0]);
  addPlane(HW * 2, LEN, new THREE.MeshStandardMaterial({ color: 0x15120f, roughness: 1 }), new V3(0, HH, ZC), [Math.PI / 2, 0, 0]);
  // baseboards
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x1c1814, roughness: 0.6 });
  [-1, 1].forEach((s) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, LEN), baseMat); b.position.set(s * (HW - 0.02), 0.06, ZC); scene.add(b); });
  // ceiling light line (glows through bloom)
  const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.93, 0.82).multiplyScalar(2.2), toneMapped: false, fog: false });
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, LEN - 4), glowMat); strip.position.set(0, HH - 0.02, ZC); scene.add(strip);
  // floor: real-time mirror under a polished stone layer
  if (!lite) {
    const mirror = new Reflector(new THREE.PlaneGeometry(HW * 2, LEN), { textureWidth: Math.round(innerWidth * DPR * 0.5), textureHeight: Math.round(innerHeight * DPR * 0.5), color: 0x8a8580 });
    mirror.rotation.x = -Math.PI / 2; mirror.position.set(0, 0, ZC); scene.add(mirror);
  }
  const floor = addPlane(HW * 2, LEN, new THREE.MeshStandardMaterial({ color: lite ? 0x3a3129 : 0x29231e, roughness: lite ? 0.28 : 0.5, metalness: lite ? 0.25 : 0, transparent: !lite, opacity: lite ? 1 : 0.8 }), new V3(0, 0.003, ZC), [-Math.PI / 2, 0, 0]);

  scene.add(new THREE.HemisphereLight(0xfff2e0, 0x1a130d, 0.55));
  scene.add(new THREE.AmbientLight(0xffffff, 0.06));

  // ---- light-shaft shader (fake volumetric cone) ----
  const shaftMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uColor: { value: new THREE.Color(0xffdcaa) }, uI: { value: lite ? 0.1 : 0.13 }, uTime: { value: 0 } },
    vertexShader: 'varying float vH; varying vec3 vN; varying vec3 vV; void main(){ vH = uv.y; vec4 wp = modelMatrix*vec4(position,1.); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix*viewMatrix*wp; }',
    fragmentShader: 'uniform vec3 uColor; uniform float uI; uniform float uTime; varying float vH; varying vec3 vN; varying vec3 vV; void main(){ float edge = pow(abs(dot(vN, vV)), 1.6); float fall = pow(vH, 1.4); float flick = 0.92 + 0.08*sin(uTime*1.3 + vH*6.0); gl_FragColor = vec4(uColor * uI * edge * fall * flick, 1.0); }',
  });

  // ---- paintings ----
  const paintings = []; // {group, canvas, center, normal, right, side}
  const textures = await texDone;
  try { await document.fonts.load('48px "Noto Serif TC"'); } catch (e) {}
  const labelTex = (w) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#f3efe8'; g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#1d1a17'; g.font = '500 64px "Noto Serif TC","Noto Serif CJK TC",serif'; g.fillText('〈' + w.t + '〉', 26, 96);
    g.fillStyle = '#5b544c'; g.font = '30px "Noto Sans TC","Noto Sans CJK TC",sans-serif'; g.fillText('Akila 阿錡拉 · 2026', 40, 160); g.fillText('70 × 90 cm · 壓克力顏料、畫布', 40, 206);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t;
  };
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x15110e, roughness: 0.42, metalness: 0.35 });
  const fixtureMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.9, 0.75).multiplyScalar(3), toneMapped: false });
  WORKS.forEach((w, i) => {
    const side = i % 2 === 0 ? -1 : 1, pz = -4 - i * 8;
    const g = new THREE.Group();
    g.position.set(side * (HW - 0.005), 1.85, pz);
    g.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    const fr = new THREE.Mesh(new THREE.BoxGeometry(PW + 0.12, PH + 0.12, 0.07), frameMat); fr.position.z = 0.035; g.add(fr);
    const mat = new THREE.MeshStandardMaterial({ map: textures[i], roughness: 0.8, emissive: 0xffffff, emissiveMap: textures[i], emissiveIntensity: 0.04 });
    const cv = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), mat); cv.position.z = 0.0705; cv.userData.i = i; g.add(cv);
    const lb = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.18), new THREE.MeshStandardMaterial({ map: labelTex(w), roughness: 0.9 }));
    lb.position.set(PW / 2 + 0.42, -PH / 2 + 0.35, 0.01); g.add(lb);
    scene.add(g); g.updateMatrixWorld(true);
    const center = new V3(); cv.getWorldPosition(center);
    const normal = new V3(0, 0, 1).applyQuaternion(g.quaternion);
    const right = new V3(1, 0, 0).applyQuaternion(g.quaternion);
    // spotlight from the ceiling
    const lp = new V3(side * 1.55, HH - 0.12, pz);
    const sp = new THREE.SpotLight(0xffe4bd, lite ? 34 : 40, 11, 0.4, 0.7, 1.4); sp.position.copy(lp); sp.target.position.copy(center); scene.add(sp, sp.target);
    const fx = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.14, 16), fixtureMat); fx.position.copy(lp); scene.add(fx);
    // volumetric shaft
    const dir = center.clone().sub(lp); const len = dir.length() * 1.15; dir.normalize();
    const cg = new THREE.ConeGeometry(1.15, len, 40, 1, true); cg.translate(0, -len / 2, 0);
    const shaft = new THREE.Mesh(cg, shaftMat); shaft.position.copy(lp); shaft.quaternion.setFromUnitVectors(new V3(0, -1, 0), dir); scene.add(shaft);
    paintings.push({ g, cv, mat, center, normal, right, side, lp, hover: 0 });
  });

  // back wall: soft wash of light (exhibition info appears as HTML overlay)
  {
    const s = new THREE.SpotLight(0xffe2b8, 16, 16, 0.7, 0.9, 1.4); s.position.set(0, HH - 0.1, Z1 + 4); s.target.position.set(0, 1.6, Z1); scene.add(s, s.target);
  }

  // ---- dust in sunlight (GPU particles) ----
  const N = lite ? 900 : 2600;
  const pos = new Float32Array(N * 3), seed = new Float32Array(N), bright = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    seed[i] = Math.random();
    if (i < N * 0.45) { // inside the light shafts
      const p = paintings[i % 6]; const k = 0.15 + Math.random() * 0.85; const q = p.lp.clone().lerp(p.center, k);
      const r = Math.random() * 0.9 * k; const a = Math.random() * Math.PI * 2;
      pos.set([q.x + Math.cos(a) * r * 0.6, q.y + (Math.random() - 0.5) * 0.6, q.z + Math.sin(a) * r], i * 3); bright[i] = 1;
    } else { pos.set([(Math.random() * 2 - 1) * (HW - 0.2), Math.random() * HH, Z1 + Math.random() * LEN], i * 3); bright[i] = 0.32; }
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1)); pg.setAttribute('aB', new THREE.BufferAttribute(bright, 1));
  const dustMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPR: { value: DPR }, uSize: { value: lite ? 15 : 13 }, uC: { value: new THREE.Color(0xffe6bf) } },
    vertexShader: 'uniform float uTime; uniform float uPR; uniform float uSize; attribute float aSeed; attribute float aB; varying float vA; void main(){ vec3 p = position; float s = aSeed*6.2831; p.x += sin(uTime*0.13 + s*3.0)*0.22; p.z += cos(uTime*0.11 + s*2.0)*0.22; p.y += sin(uTime*0.17 + s)*0.3 + uTime*0.012*(aSeed-0.5); vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; gl_PointSize = uSize*uPR*(0.35+aSeed)/max(0.3,-mv.z); float tw = 0.55 + 0.45*sin(uTime*(0.8+aSeed*1.7) + s*7.0); vA = aB*tw*smoothstep(46.0, 8.0, -mv.z)*smoothstep(0.2, 1.2, -mv.z); }',
    fragmentShader: 'uniform vec3 uC; varying float vA; void main(){ float d = length(gl_PointCoord-0.5); float a = smoothstep(0.5, 0.0, d); a = a*a; gl_FragColor = vec4(uC*a*vA*1.6, 1.0); }',
  });
  scene.add(new THREE.Points(pg, dustMat));

  // ---- post-processing ----
  let composer = null;
  if (!lite) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.55, 0.7, 0.82));
    composer.addPass(new OutputPass());
  }

  // ---- camera path (scroll-driven) ----
  const K = WORKS.length + 3; // intro + about + 6 works + outro
  let curveP, curveT, portrait;
  function buildPath() {
    portrait = innerWidth / innerHeight < 0.9;
    camera.fov = portrait ? 68 : 50; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    const P = [new V3(0, 2.4, 5.2), new V3(0, 2.2, 2.6)], T = [new V3(0, 1.9, -20), new V3(0, 1.7, -20)];
    paintings.forEach((p) => {
      const pz = p.center.z;
      if (portrait) { P.push(new V3(-p.side * 0.55, 1.6, pz + 2.1)); T.push(p.center.clone().add(new V3(0, -0.75, 0))); }
      else { P.push(new V3(-p.side * 1.0, 1.65, pz + 3.3)); T.push(p.center.clone().add(new V3(0, -0.1, 0))); }
    });
    P.push(new V3(0, portrait ? 2.4 : 2.05, Z1 + (portrait ? 4.4 : 7.2))); T.push(new V3(0, portrait ? 2.4 : 2.15, Z1));
    curveP = new THREE.CatmullRomCurve3(P, false, 'centripetal'); curveT = new THREE.CatmullRomCurve3(T, false, 'centripetal');
  }
  buildPath();
  const dwell = (f) => { const a = 0.16; if (f <= a) return 0; if (f >= 1 - a) return 1; const x = (f - a) / (1 - 2 * a); return x * x * x * (x * (x * 6 - 15) + 10); };
  function pathPose(s, outP, outT) {
    s = Math.min(Math.max(s, 0), K - 1); const i = Math.min(Math.floor(s), K - 2); const u = (i + dwell(s - i)) / (K - 1);
    curveP.getPoint(u, outP); curveT.getPoint(u, outT);
  }
  function focusPose(i, outP, outT) {
    const p = paintings[i];
    if (portrait) { const d = new V3(0, -0.85, 0).addScaledVector(p.right, 0.24); outT.copy(p.center).add(d); outP.copy(p.center).addScaledVector(p.normal, 3.7).add(d); }
    else { const off = p.right.clone().multiplyScalar(0.62); outT.copy(p.center).add(off); outP.copy(p.center).addScaledVector(p.normal, 2.45).add(off); }
  }

  // scroll space
  const scroller = $('#scroller');
  const unit = CSS.supports('height', '1svh') ? 'svh' : 'vh';
  scroller.style.height = (100 + (K - 1) * 115) + unit;
  const maxScroll = () => Math.max(1, document.documentElement.scrollHeight - innerHeight);
  const scrollToStop = (k, smooth) => window.scrollTo({ top: (k / (K - 1)) * maxScroll(), behavior: smooth ? 'smooth' : 'instant' });
  let sTarget = 0, sCur = 0;
  addEventListener('scroll', () => { sTarget = (scrollY / maxScroll()) * (K - 1); }, { passive: true });

  // about panel: fade the bottom edge while more text is below
  const aCard = document.querySelector('#about .about-card');
  const aMore = () => aCard.classList.toggle('more', aCard.scrollTop + aCard.clientHeight < aCard.scrollHeight - 4);
  aCard.addEventListener('scroll', aMore, { passive: true }); addEventListener('resize', aMore); aMore();

  // rail
  const rail = $('#rail');
  { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<span>關於展覽</span><i></i>'; b.setAttribute('aria-label', '前往關於展覽'); b.onclick = () => { if (mode === 'path') scrollToStop(1, true); }; rail.appendChild(b); }
  WORKS.forEach((w, i) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<span>〈' + w.t + '〉</span><i></i>'; b.setAttribute('aria-label', '前往〈' + w.t + '〉'); b.onclick = () => { if (mode === 'path') scrollToStop(i + 2, true); }; rail.appendChild(b); });
  const railBtns = [...rail.children];
  $('#again').onclick = () => scrollToStop(0, true);

  // ---- interaction ----
  const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2(); const hits = paintings.map((p) => p.cv);
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 }; let hoverI = -1, down = null;
  const pick = (cx, cy) => { ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); const h = ray.intersectObjects(hits, false)[0]; return h && h.distance < 14 ? h.object.userData.i : -1; };
  addEventListener('pointermove', (e) => { mouse.x = (e.clientX / innerWidth) * 2 - 1; mouse.y = (e.clientY / innerHeight) * 2 - 1; if (e.pointerType === 'mouse' && mode !== 'anim') { hoverI = pick(e.clientX, e.clientY); document.body.style.cursor = hoverI >= 0 ? 'pointer' : ''; } });
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); const dt = performance.now() - down.t; down = null;
    if (moved > 8 || dt > 600 || mode === 'anim') return;
    const i = pick(e.clientX, e.clientY);
    if (i >= 0) openFocus(i); else if (mode === 'focus') closeFocus();
  });
  addEventListener('keydown', (e) => {
    if (mode === 'focus') { if (e.key === 'Escape') closeFocus(); if (e.key === 'ArrowRight') stepFocus(1); if (e.key === 'ArrowLeft') stepFocus(-1); }
  });
  $('#fClose').onclick = () => closeFocus(); $('#fNext').onclick = () => stepFocus(1); $('#fPrev').onclick = () => stepFocus(-1);

  // camera state machine: path | anim | focus
  let mode = 'path', focusI = -1;
  const camP = new V3(), camT = new V3(); pathPose(0, camP, camT);
  const anim = { fromP: new V3(), fromT: new V3(), toP: new V3(), toT: new V3(), t0: 0, dur: 1600, then: 'path', onDone: null };
  const easeIO = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  function flyTo(toP, toT, dur, then, onDone) { anim.fromP.copy(camP); anim.fromT.copy(camT); anim.toP.copy(toP); anim.toT.copy(toT); anim.t0 = performance.now(); anim.dur = dur; anim.then = then; anim.onDone = onDone; mode = 'anim'; }
  function fillFocus(i) { $('#fNum').textContent = pad(i + 1) + ' / 06'; $('#fTitle').textContent = '〈' + WORKS[i].t + '〉'; }
  function openFocus(i) {
    focusI = i; fillFocus(i); document.body.classList.add('locked'); $('#card').classList.remove('on');
    const p = new V3(), t = new V3(); focusPose(i, p, t);
    flyTo(p, t, 1700, 'focus', () => $('#focus').classList.add('on')); hoverI = -1; document.body.style.cursor = '';
  }
  function stepFocus(d) { const i = (focusI + d + 6) % 6; $('#focus').classList.remove('on'); openFocus(i); }
  function closeFocus() {
    $('#focus').classList.remove('on'); const stop = focusI + 2; focusI = -1;
    document.body.classList.remove('locked'); scrollToStop(stop, false); sTarget = sCur = stop;
    const p = new V3(), t = new V3(); pathPose(stop, p, t); flyTo(p, t, 1500, 'path');
  }

  // ---- resize ----
  addEventListener('resize', () => {
    renderer.setSize(innerWidth, innerHeight, false); if (composer) composer.setSize(innerWidth, innerHeight);
    buildPath(); sTarget = (scrollY / maxScroll()) * (K - 1);
    if (mode === 'focus' && focusI >= 0) focusPose(focusI, camP, camT);
  });

  // ---- intro ----
  let introStart = -1; // ms
  const introLen = 5200;
  const tmpP = new V3(), tmpT = new V3(), look = new THREE.Object3D();

  function frame(now, dtSec, opts) {
    const time = now / 1000;
    // intro: lights fade up, camera glides in
    const ik = introStart < 0 ? 0 : Math.min(1, (now - introStart) / introLen);
    const ie = 1 - Math.pow(1 - ik, 3);
    renderer.toneMappingExposure = 0.05 + 0.95 * ie;
    // scroll smoothing
    if (opts && opts.s != null) sCur = opts.s; else sCur += (sTarget - sCur) * Math.min(1, dtSec * 3.2);
    if (mode === 'path') pathPose(sCur, camP, camT);
    else if (mode === 'anim') {
      const k = opts && opts.animK != null ? opts.animK : Math.min(1, (now - anim.t0) / anim.dur); const e = easeIO(k);
      camP.lerpVectors(anim.fromP, anim.toP, e); camP.y += Math.sin(Math.PI * e) * 0.12; camT.lerpVectors(anim.fromT, anim.toT, e);
      if (k >= 1) { mode = anim.then; if (anim.onDone) anim.onDone(); }
    }
    // pointer parallax + breathing
    mouse.sx += (mouse.x - mouse.sx) * Math.min(1, dtSec * 2.5); mouse.sy += (mouse.y - mouse.sy) * Math.min(1, dtSec * 2.5);
    tmpP.copy(camP); tmpT.copy(camT);
    tmpP.z += (1 - ie) * 3.2; tmpP.y += (1 - ie) * 0.5 + Math.sin(time * 0.55) * 0.012;
    camera.position.copy(tmpP); camera.lookAt(tmpT);
    const par = mode === 'focus' ? 0.5 : 1;
    camera.rotateY(-mouse.sx * 0.035 * par); camera.rotateX(-mouse.sy * 0.022 * par);
    // hover glow
    paintings.forEach((p, i) => { const tgt = (i === hoverI ? 0.16 : 0.04) + (i === focusI && mode === 'focus' ? 0.03 : 0); p.hover += (tgt - p.hover) * Math.min(1, dtSec * 6); p.mat.emissiveIntensity = p.hover; });
    dustMat.uniforms.uTime.value = time; shaftMat.uniforms.uTime.value = time;
    // HUD
    const n = Math.round(sCur), dist = Math.abs(sCur - n);
    $('#intro').style.opacity = String(Math.max(0, 1 - sCur * 2.4));
    const showCard = mode === 'path' && n >= 2 && n <= 7 && dist < 0.28;
    $('#about').classList.toggle('on', mode === 'path' && n === 1 && dist < 0.34);
    const card = $('#card');
    if (showCard && card.dataset.i !== String(n)) { card.dataset.i = String(n); $('#cNum').textContent = pad(n - 1); $('#cTitle').textContent = '〈' + WORKS[n - 2].t + '〉'; }
    card.classList.toggle('on', showCard);
    $('#outro').classList.toggle('on', mode === 'path' && sCur > K - 1.3);
    railBtns.forEach((b, i) => b.classList.toggle('on', (mode === 'path' ? n : focusI + 2) === i + 1));
    if (composer) composer.render(dtSec); else renderer.render(scene, camera);
  }

  // warm-up compile, then reveal
  renderer.compile(scene, camera);
  if (CAPTURE) {
    document.body.classList.add('capture', 'play');
    $('#loader').classList.add('done'); $('#loader').style.display = 'none';
    chars.forEach((c) => { c.style.transition = 'none'; });
    document.querySelectorAll('#intro .kicker,#intro .series,#intro .hint').forEach((e) => { e.style.transition = 'none'; });
    let last = 0;
    window.__demo = {
      K,
      // render one deterministic frame. o: {t (sec), s, intro (0..1), focus (index), animK (0..1), mx, my}
      frame(o) {
        const now = o.t * 1000; const dt = Math.max(1 / 60, (now - last) / 1000); last = now;
        introStart = now - (o.intro == null ? 1 : o.intro) * introLen;
        const ik = o.intro == null ? 1 : o.intro;
        chars.forEach((c, i) => { const k = Math.min(1, Math.max(0, (ik * introLen / 1000 - 0.25 - i * 0.09) / 1.4)); const e = 1 - Math.pow(1 - k, 3); c.style.opacity = e; c.style.filter = 'blur(' + (14 * (1 - e)) + 'px)'; c.style.transform = 'translateY(' + (0.4 * (1 - e)) + 'em)'; });
        const sub = Math.min(1, Math.max(0, (ik * introLen / 1000 - 2.6) / 1.4));
        document.querySelectorAll('#intro .kicker,#intro .series,#intro .hint').forEach((e) => { e.style.opacity = sub; });
        mouse.x = o.mx || 0; mouse.y = o.my || 0; mouse.sx = mouse.x; mouse.sy = mouse.y;
        hoverI = o.hover == null ? -1 : o.hover;
        if (o.focus != null) {
          if (focusI !== o.focus || mode === 'path') { focusI = o.focus; fillFocus(o.focus); pathPose(o.s ?? o.focus + 2, camP, camT); const p = new V3(), t = new V3(); focusPose(o.focus, p, t); anim.fromP.copy(camP); anim.fromT.copy(camT); anim.toP.copy(p); anim.toT.copy(t); anim.then = 'focus'; anim.onDone = null; }
          mode = o.animK >= 1 ? 'focus' : 'anim';
          if (mode === 'focus') { focusPose(o.focus, camP, camT); }
          $('#focus').classList.toggle('on', o.animK >= 1); $('#focus').style.transition = 'none';
        } else { mode = 'path'; focusI = -1; $('#focus').classList.remove('on'); }
        frame(now, dt, { s: o.s ?? 0, animK: o.animK });
        return true;
      },
    };
    window.__ready = true;
    return;
  }

  $('#loader').classList.add('done');
  requestAnimationFrame(() => { document.body.classList.add('play'); introStart = performance.now(); });
  let prev = performance.now();
  renderer.setAnimationLoop(() => { const now = performance.now(); const dt = Math.min(0.05, (now - prev) / 1000); prev = now; frame(now, dt); });
  window.__ready = true;
}
