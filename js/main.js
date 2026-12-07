import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const P = window.PORTFOLIO;
const isMobile = matchMedia('(max-width: 720px)').matches;
const portrait = () => innerWidth / innerHeight < 1.15;  // phones, tablets, narrow windows
const starHome = () => portrait() ? { x: 0, y: 0.55 } : { x: 0.3, y: 0 };
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, el = document) => el.querySelector(s);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => 1 - Math.pow(1 - t, 3);

/* ------------------------------------------------------------------ */
/* Build content from data                                             */
/* ------------------------------------------------------------------ */
// 3D reel ring
const ring = $('#ring');
// desktop ring holds 24 reels (16 + 8 from the library, one after every 2nd) so the cards sit close together
const ringExtra = isMobile ? [] : ['parashoot-coconut', 'n-cosmetics-ai-cream-reel', 'moqsha-website-launch', 'veo-burger-making-veo3',
  'n-hair-serum-reel', 'veo-cold-calling-veo-updated', 'coke-special', 'n-reel-1-saas'].map(id => P.wall.find(w => w.id === id)).filter(Boolean);
const ringReels = [];
P.reels.forEach((r, i) => { ringReels.push(r); if (i % 2 === 1 && ringExtra[i >> 1]) ringReels.push(ringExtra[i >> 1]); });
ringReels.forEach((r, i) => {
  const c = document.createElement('button');
  c.className = 'card';
  c.setAttribute('aria-label', `Play ${r.title}`);
  c.dataset.i = i;
  c.innerHTML = `<video muted loop playsinline preload="none" poster="media/poster/${r.id}.jpg" data-src="media/preview/${r.id}.mp4"></video>
    <span class="play">▶</span>`;
  c.addEventListener('click', () => openVideo(r));
  ring.appendChild(c);
});
const cards = [...ring.children];
function layoutRing() {
  const stage = $('.ring-stage');
  // radius from the card count so every card sits a small, even gap from the next
  const h = stage.offsetHeight, gap = isMobile ? 0.1 : 0.07;
  const r = cards.length * h * (0.5625 + gap) / (2 * Math.PI);
  // keep the 3D look the same at every screen size: depth scales with the ring
  stage.parentElement.style.perspective = (r * (isMobile ? 2.87 : 3.1)) + 'px';
  cards.forEach((c, i) => {
    const a = (360 / cards.length) * i;
    c.style.transform = `rotateY(${a}deg) translateZ(${r}px)`;
    c.dataset.a = a;
  });
}
layoutRing();

// Reel wall
const wall = $('#wall');
P.wall.forEach((r, i) => {
  const d = document.createElement('button');
  d.className = 'wcard rv'; d.style.setProperty('--i', i % 4); d.dataset.cat = (r.cats || []).join(' ');
  d.setAttribute('aria-label', `Play ${r.title}`);
  d.innerHTML = `<video muted loop playsinline preload="none" poster="media/poster/${r.id}.jpg" data-src="media/preview/${r.id}.mp4"></video>
    <span class="play">▶</span>`;
  d.addEventListener('click', () => openVideo(r));
  wall.appendChild(d);
});

// Spotlight carousel
const spTrack = $('#spTrack'), spDots = $('#spDots');
P.spotlight.forEach((r, i) => {
  const [c1, c2, c3, ink, acc] = r.theme;
  const card = document.createElement('article');
  card.className = 'spot-card';
  card.style.cssText = `--s1:${c1};--s2:${c2};--s3:${c3};--sink:${ink};--sacc:${acc}`;
  card.innerHTML = `<div class="sp-copy"><p class="sp-k">Spotlight · ${r.k}</p><h2>${r.h}</h2><p>${r.d}</p>
      <button class="sp-btn" type="button">▶ Watch with sound</button></div>
    <button class="sp-phone" type="button" aria-label="Play ${r.title}"><video muted loop playsinline preload="none" poster="media/poster/${r.id}.jpg" data-src="media/preview/${r.id}.mp4"></video><span class="play">▶</span></button>`;
  card.querySelectorAll('.sp-phone, .sp-btn').forEach(b => b.addEventListener('click', () => openVideo(r)));
  spTrack.appendChild(card);
  const dot = document.createElement('button'); dot.type = 'button'; dot.setAttribute('aria-label', `Show ${r.title}`);
  dot.addEventListener('click', () => spGo(i)); spDots.appendChild(dot);
});
let spIdx = 0;
const spStep = () => spTrack.children[0].offsetWidth + parseFloat(getComputedStyle(spTrack).columnGap || 0);
const spGo = i => { spIdx = (i + P.spotlight.length) % P.spotlight.length; spTrack.scrollTo({ left: spIdx * spStep(), behavior: 'smooth' }); };
spTrack.addEventListener('scroll', () => {
  spIdx = Math.round(spTrack.scrollLeft / spStep());
  [...spDots.children].forEach((d, k) => d.classList.toggle('on', k === spIdx));
  spCount();
}, { passive: true });
spDots.children[0]?.classList.add('on');
const pad2 = n => String(n).padStart(2, '0');
function spCount() { $('#spCount').innerHTML = `<b>${pad2(spIdx + 1)}</b> / ${pad2(P.spotlight.length)}`; }
spCount();
$('#spPrev').addEventListener('click', () => spGo(spIdx - 1));
$('#spNext').addEventListener('click', () => spGo(spIdx + 1));
let spTimer = setInterval(() => { if (!document.hidden && spTrack.getBoundingClientRect().top < innerHeight && spTrack.getBoundingClientRect().bottom > 0) spGo(spIdx + 1); }, 7000);
spTrack.addEventListener('pointerdown', () => clearInterval(spTimer), { once: true });

// Reel wall category filters
const wallFilters = $('#wallFilters');
P.wallCats.forEach(([key, label], i) => {
  const n = key === 'all' ? P.wall.length : P.wall.filter(r => (r.cats || []).includes(key)).length;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'wf' + (i ? '' : ' on');
  b.innerHTML = `${label} <span>${n}</span>`;
  b.addEventListener('click', () => {
    wallFilters.querySelectorAll('.wf').forEach(x => x.classList.toggle('on', x === b));
    let k = 0;
    wall.querySelectorAll('.wcard').forEach(card => {
      const show = key === 'all' || card.dataset.cat.split(' ').includes(key);
      card.hidden = !show;
      if (show) { card.classList.remove('pop'); void card.offsetWidth; card.style.setProperty('--i', k++ % 8); card.classList.add('pop', 'in'); }
    });
  });
  wallFilters.appendChild(b);
});

// Logo grid + brand book coverflow
const logoGrid = $('#logoGrid'), book = $('#book');
let activeBrand = 0;
P.brands.forEach((b, i) => {
  const t = document.createElement('button');
  t.className = 'logo-tile rv'; t.style.setProperty('--i', i);
  t.setAttribute('role', 'tab');
  t.innerHTML = `<img src="media/brand/${b.id}-1.webp" alt="${b.name} logo" loading="lazy"><span><b>${b.name}</b><small>${b.sector}</small></span>`;
  t.addEventListener('click', () => { showBrand(i); book.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
  logoGrid.appendChild(t);
});
function showBrand(i) {
  activeBrand = i;
  const b = P.brands[i];
  [...logoGrid.children].forEach((t, k) => { t.classList.toggle('on', k === i); t.setAttribute('aria-selected', k === i); });
  book.innerHTML = '<div class="book-pad"></div>' + P.brandPages.map((pg, k) =>
    `<figure class="page"><div class="pg-in" style="--k:${k}"><img src="media/brand/${b.id}-${pg.p}.webp" alt="${b.name} brand book — ${pg.label}" loading="lazy" draggable="false"><figcaption>${pg.label}</figcaption></div></figure>`).join('') + '<div class="book-pad"></div>';
  const bn = $('#bookName'); bn.innerHTML = `<b>${b.name}</b> · Brand visual book`;
  bn.classList.remove('swap'); void bn.offsetWidth; bn.classList.add('swap');
  book.scrollLeft = 0;
  flow();
}
function flow() {
  const mid = book.scrollLeft + book.clientWidth / 2;
  book.querySelectorAll('.page').forEach(pg => {
    const c = pg.offsetLeft + pg.offsetWidth / 2, d = clamp((c - mid) / (book.clientWidth * 0.6), -1, 1);
    pg.style.transform = `perspective(1200px) rotateY(${-d * 38}deg) translateZ(${-Math.abs(d) * 160}px) scale(${1 - Math.abs(d) * 0.08})`;
    pg.style.opacity = 1 - Math.abs(d) * 0.45;
    pg.style.zIndex = 100 - Math.round(Math.abs(d) * 50);
  });
}
const bookBar = $('#bookBar');
book.addEventListener('scroll', () => requestAnimationFrame(() => { flow(); bookBar.style.transform = `scaleX(${book.scrollLeft / Math.max(1, book.scrollWidth - book.clientWidth)})`; }), { passive: true });
// deal the pages in the first time the book scrolls into view
new IntersectionObserver((es, o) => es.forEach(e => { if (e.isIntersecting) { book.classList.add('dealt'); o.disconnect(); } }), { threshold: 0.25 }).observe(book);
// drag to scroll on desktop
let dragX = null, startL = 0;
book.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; dragX = e.clientX; startL = book.scrollLeft; book.classList.add('drag'); });
addEventListener('pointermove', e => { if (dragX !== null) book.scrollLeft = startL - (e.clientX - dragX); });
addEventListener('pointerup', () => { dragX = null; book.classList.remove('drag'); });
showBrand(0);

// Brand & social design: tilted 3D wall of infinitely scrolling columns
const tilesEl = $('#tiles');
const nCols = isMobile ? 4 : 5, colEls = [];
const wallInner = document.createElement('div'); wallInner.className = 'tiles-wall'; tilesEl.appendChild(wallInner);
for (let c = 0; c < nCols; c++) {
  const col = document.createElement('div'); col.className = 'tcol';
  const list = P.posts.filter((_, k) => k % nCols === c);   // every post appears in exactly one column
  const html = list.map(im => `<div class="tile"><img loading="lazy" src="media/img/posts/${im.id}.webp" alt="${im.alt}"></div>`).join('');
  col.innerHTML = `<div class="ttrack">${html}${html}</div>`;   // doubled for a seamless loop
  wallInner.appendChild(col);
  colEls.push({ track: col.firstChild, dir: c % 2 ? 1 : -1, speed: 0.6 + (c % 3) * 0.25, off: Math.random() * 50 });
}

// Timeline
$('#timeline').innerHTML = '<span class="tl-rail" aria-hidden="true"><i id="tlFill"></i></span>' + P.experience.map((e, i) => `
  <li class="tl rv ${e.now ? 'now' : ''} ${i % 2 ? 'from-r' : 'from-l'}"><span class="tl-dot" aria-hidden="true"></span><div class="tl-date">${e.date}</div>
  <div><h3>${e.co}</h3><div class="tl-role">${e.role}</div></div><p>${e.text}</p></li>`).join('');

// Skill rings (same look as the CV: black track → violet arc)
const C = 2 * Math.PI * 52;
$('#rings').innerHTML = P.rings.map((r, i) => `
  <div class="sring rv" style="--i:${i}"><svg viewBox="0 0 120 120" aria-hidden="true">
    <defs><linearGradient id="g${r.pct}${r.label.length}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c084fc"/><stop offset="1" stop-color="#ffb35c"/></linearGradient></defs>
    <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="8"/>
    <circle class="arc" cx="60" cy="60" r="52" fill="none" stroke="url(#g${r.pct}${r.label.length})" stroke-width="8" stroke-linecap="round"
      stroke-dasharray="${C}" stroke-dashoffset="${C}" data-off="${C * (1 - r.pct / 100)}" transform="rotate(-90 60 60)"/>
    <text x="60" y="66" text-anchor="middle" fill="#f4f1ff" font-size="20" font-weight="600" font-family="Inter Tight" data-pct="${r.pct}">0%</text>
  </svg><span>${r.label}</span></div>`).join('');

document.querySelectorAll('.edu-card').forEach((el, i) => el.style.setProperty('--i', i));
// Skill categories → animated chips
document.querySelectorAll('.skill-cats p').forEach(p => {
  p.innerHTML = p.textContent.split(' · ').map((t, i) => `<span class="chip" style="--i:${i}">${t}</span>`).join('');
});
// Projects: stagger features and chips
document.querySelectorAll('.feat-grid > div, .chips li').forEach((el, i, all) => el.style.setProperty('--i', [...el.parentNode.children].indexOf(el)));

// Reveal-on-scroll targets
document.querySelectorAll('.spot-wrap, .big, .lead, .stat, .proj, .skill-cats > div, .edu-card, .cert-frame, .cert-info, .link-list a, .q-intro, .q-form, .mega, .ccard, .role-chips, .about-center .muted, .tiles-head .eyebrow')
  .forEach(el => el.classList.add('rv'));
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  e.target.classList.add('in');
  e.target.querySelectorAll?.('.arc').forEach(a => a.style.strokeDashoffset = a.dataset.off);
  e.target.querySelectorAll?.('text[data-pct]').forEach(tx => { const to = +tx.dataset.pct, t0 = performance.now();
    const st = t => { const k = ease(clamp((t - t0) / 1800)); tx.textContent = Math.round(to * k) + '%'; if (k < 1) requestAnimationFrame(st); }; requestAnimationFrame(st); });
  if (e.target.classList.contains('stat')) countUp(e.target.querySelector('b'));
  io.unobserve(e.target);
}), { threshold: 0.15, rootMargin: '0px 0px -5% 0px' });
document.querySelectorAll('.rv').forEach(el => io.observe(el));
function countUp(b) {
  const to = +b.dataset.count, t0 = performance.now(), dur = 1600;
  const step = t => { const k = ease(clamp((t - t0) / dur)); b.textContent = Math.round(to * k).toLocaleString(); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

// Lazy play preview videos only when visible
const vio = new IntersectionObserver(es => es.forEach(e => {
  const v = e.target;
  if (e.isIntersecting) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); }
  else v.pause();
}), { threshold: 0.05 });
document.querySelectorAll('video[data-src]').forEach(v => vio.observe(v));

// Tilt on hover (desktop)
if (!isMobile) document.querySelectorAll('.tilt').forEach(el => {
  el.addEventListener('pointermove', e => {
    const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    el.style.transform = `perspective(900px) rotateY(${x * 6}deg) rotateX(${-y * 6}deg)`;
  });
  el.addEventListener('pointerleave', () => el.style.transform = '');
});

// Liquid glass: specular highlight follows the pointer
if (!isMobile) addEventListener('pointermove', e => {
  const el = e.target.closest?.('.glass'); if (!el) return;
  const r = el.getBoundingClientRect();
  el.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100) + '%');
  el.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100) + '%');
}, { passive: true });

// Lightbox
const lb = $('#lightbox'), lbv = $('#lbVideo');
function openVideo(r) {
  lbv.src = `media/full/${r.id}.mp4`; lbv.poster = `media/poster/${r.id}.jpg`;
  $('#lbTitle').textContent = `${r.title} — ${r.tag}`;
  lb.hidden = false; document.body.style.overflow = 'hidden';
  lbv.play().catch(() => {});
}
function closeVideo() { lbv.pause(); lbv.removeAttribute('src'); lbv.load(); lb.hidden = true; document.body.style.overflow = ''; }
$('#lbClose').addEventListener('click', closeVideo);
lb.addEventListener('click', e => { if (e.target === lb) closeVideo(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !lb.hidden) closeVideo(); });

/* ------------------------------------------------------------------ */
/* Three.js scene: chrome star, violet light, particles, bloom          */
/* ------------------------------------------------------------------ */
const canvas = $('#scene');
let renderer, scene, camera, composer, star, spark, starGroup, particles, glow, lights = {};
let webgl = true;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, alpha: false, powerPreference: 'high-performance' });
} catch (e) { webgl = false; }

if (webgl) {
  renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.5 : 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x06050a);
  scene.fog = new THREE.FogExp2(0x06050a, 0.06);
  camera = new THREE.PerspectiveCamera(portrait() ? 56 : 42, innerWidth / innerHeight, 0.1, 100);
  camera.position.set(0, 0, 7);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  // 4-point star shape, extruded with a soft bevel → chrome
  // Chrome "A" monogram (Ammar) with a sparkle at its apex
  const A = new THREE.Shape();
  [[-1.2,-1.3],[-0.18,1.35],[0.18,1.35],[1.2,-1.3],[0.66,-1.3],[0.43,-0.62],[-0.43,-0.62],[-0.66,-1.3]]
    .forEach(([x, y], i) => i ? A.lineTo(x, y) : A.moveTo(x, y));
  A.closePath();
  const hole = new THREE.Path();
  [[-0.27,-0.16],[0.27,-0.16],[0,0.62]].forEach(([x, y], i) => i ? hole.lineTo(x, y) : hole.moveTo(x, y));
  hole.closePath(); A.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(A, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.16, bevelSize: 0.07, bevelSegments: 10, curveSegments: 12 });
  geo.center();
  const sp = new THREE.Shape(), Rs = 1, pin = 0.12;
  for (let i = 0; i < 4; i++) {
    const a0 = Math.PI / 2 + i * Math.PI / 2, a1 = a0 + Math.PI / 2, m = a0 + Math.PI / 4;
    if (i === 0) sp.moveTo(Math.cos(a0) * Rs, Math.sin(a0) * Rs);
    sp.quadraticCurveTo(Math.cos(m) * pin, Math.sin(m) * pin, Math.cos(a1) * Rs, Math.sin(a1) * Rs);
  }
  const sparkGeo = new THREE.ExtrudeGeometry(sp, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.06, bevelSegments: 8, curveSegments: 40 });
  sparkGeo.center();
  const chrome = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: 0.26, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 1.3, iridescence: 0.35, iridescenceIOR: 1.6 });
  star = new THREE.Mesh(geo, chrome);
  spark = new THREE.Mesh(sparkGeo, chrome);
  spark.scale.setScalar(0.42); spark.position.set(0.55, 1.55, 0.25);
  starGroup = new THREE.Group();
  starGroup.add(star); star.add(spark);
  starGroup.position.set(starHome().x, starHome().y, 0);
  const starBase = isMobile ? 1.02 : portrait() ? 1.15 : 1.18;
  starGroup.userData.base = starBase; starGroup.scale.setScalar(starBase);
  scene.add(starGroup);

  // coloured lights: violet key, amber rim
  lights.v = new THREE.PointLight(0x8b5cf6, 26, 20); lights.v.position.set(-3, 2, 3); scene.add(lights.v);
  lights.a = new THREE.PointLight(0xffb35c, 16, 20); lights.a.position.set(3, -2, 2); scene.add(lights.a);
  lights.p = new THREE.PointLight(0xc084fc, 18, 20); lights.p.position.set(0, 0, -3); scene.add(lights.p);
  scene.add(new THREE.AmbientLight(0x2a1f4a, 0.6));

  // soft violet glow sprite behind the star
  const gc = document.createElement('canvas'); gc.width = gc.height = 256;
  const g = gc.getContext('2d'), grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, 'rgba(192,132,252,0.55)'); grd.addColorStop(0.4, 'rgba(139,92,246,0.18)'); grd.addColorStop(1, 'rgba(139,92,246,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(gc), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.scale.set(7, 7, 1); glow.position.z = -1.2;
  starGroup.add(glow);

  // particle field (a long tunnel the camera flies through)
  const N = isMobile ? 1400 : 3600;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), sizes = new Float32Array(N);
  const cA = new THREE.Color(0xc084fc), cB = new THREE.Color(0xffffff), cC = new THREE.Color(0xffb35c);
  for (let i = 0; i < N; i++) {
    const rr = 1.5 + Math.pow(Math.random(), 0.6) * 9, th = Math.random() * Math.PI * 2;
    pos[i * 3] = Math.cos(th) * rr; pos[i * 3 + 1] = Math.sin(th) * rr * 0.7; pos[i * 3 + 2] = 8 - Math.random() * 40;
    const c = Math.random() < 0.65 ? cA : (Math.random() < 0.7 ? cB : cC);
    col.set([c.r, c.g, c.b], i * 3); sizes[i] = Math.random();
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  pg.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  const pm = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    uniforms: { uTime: { value: 0 }, uPR: { value: renderer.getPixelRatio() } },
    vertexShader: `attribute float aSize; uniform float uTime; uniform float uPR; varying vec3 vC; varying float vA;
      void main(){ vC = color; vec3 p = position; p.y += sin(uTime*.3 + position.x)*.15; p.x += cos(uTime*.25 + position.z)*.15;
        vec4 mv = modelViewMatrix * vec4(p,1.); gl_Position = projectionMatrix * mv;
        gl_PointSize = (2.0 + aSize*5.0) * uPR * (6.0 / -mv.z); vA = smoothstep(30.,4.,-mv.z) * smoothstep(.2,1.5,-mv.z); }`,
    fragmentShader: `varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord-.5); float a = smoothstep(.5,0.,d); gl_FragColor = vec4(vC, a*vA*.9); }`
  });
  particles = new THREE.Points(pg, pm);
  scene.add(particles);

  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), isMobile ? 0.4 : 0.5, 0.5, 0.93);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
}

/* ------------------------------------------------------------------ */
/* Scroll choreography                                                  */
/* ------------------------------------------------------------------ */
const hero = $('.hero'), heroCopy = $('.hero-copy'), outro = $('#heroOutro'), heroScroll = $('.hero-scroll');
const ringSec = $('.ring-sec'), m1 = $('.m1 .track'), ringCap = $('.ring-caption');
let mouseX = 0, mouseY = 0, autoSpin = 0, lastT = performance.now();
addEventListener('pointermove', e => { mouseX = e.clientX / innerWidth - .5; mouseY = e.clientY / innerHeight - .5; }, { passive: true });

function sectionProgress(el) {
  const r = el.getBoundingClientRect();
  return clamp(-r.top / (r.height - innerHeight));
}

const heroFlash = $('#heroFlash');
const navEl = $('#nav'), navLinks = [...document.querySelectorAll('.nav-links a')];
const secs = navLinks.map(a => [a, document.querySelector(a.getAttribute('href'))]).filter(x => x[1]);
function frame(t) {
  const dt = Math.min(0.05, (t - lastT) / 1000); lastT = t;
  const hp = sectionProgress(hero);           // 0 → 1 across the fly-through
  const rp = sectionProgress(ringSec);        // 0 → 1 across the reel ring

  // hero copy fades/lifts away, outro line appears mid fly-through
  heroCopy.style.opacity = 1 - clamp(hp / 0.16);
  heroCopy.style.transform = `translateY(${-hp * 120}px)`;
  heroScroll.style.opacity = 1 - clamp(hp / 0.1);
  const o = clamp((hp - 0.22) / 0.12) * (1 - clamp((hp - 0.9) / 0.1));
  outro.style.opacity = o;
  outro.style.transform = `scale(${0.92 + o * 0.08})`;

  // nav: desktop shows once the A fly-through ends; mobile bar is always docked at the bottom
  navEl.classList.toggle('show', isMobile || hp > 0.24);
  if (isMobile) { let cur = null; secs.forEach(([a, el]) => { if (el.getBoundingClientRect().top < innerHeight * 0.5) cur = a; }); navLinks.forEach(a => a.classList.toggle('on', a === cur)); }

  // reel ring: rotate with scroll + slow auto-spin, marquees slide opposite
  if (!reduced) autoSpin += dt * 6;
  const rot = -rp * 360 * 1.15 - autoSpin;
  const tilt = isMobile ? -6 : -10 + mouseY * 6;
  ring.style.transform = `rotateX(${tilt}deg) rotateY(${rot}deg)`;
  m1.style.transform = `translateX(${-(rp * 60 + autoSpin * 0.4) % 50}%)`;
  if (ringCap) ringCap.style.opacity = clamp(rp * 6) * (1 - clamp((rp - 0.92) / 0.08));
  // dim cards facing away
  cards.forEach(c => {
    const a = ((+c.dataset.a + rot) % 360 + 360) % 360;
    const facing = Math.cos(a * Math.PI / 180);
    c.style.filter = `brightness(${0.35 + Math.max(0, facing) * 0.75})`;
  });

  // experience rail fills as you scroll
  const tlEl = $('#timeline'), tlr = tlEl.getBoundingClientRect();
  $('#tlFill').style.transform = `scaleY(${clamp((innerHeight * 0.6 - tlr.top) / tlr.height)})`;

  // tilted columns: drift + scroll-linked speed
  const tr = tilesEl.getBoundingClientRect();
  if (tr.bottom > 0 && tr.top < innerHeight) {
    const k = (innerHeight - tr.top) / (tr.height + innerHeight);
    colEls.forEach(c => {
      if (!reduced) c.off += dt * c.speed * 2.2;
      const y = ((c.off * 0.35 + k * 18 * c.speed) % 50);
      c.track.style.transform = `translate3d(0, ${c.dir < 0 ? -y : y - 50}%, 0)`;
    });
    wallInner.style.transform = `rotateX(${32 - k * 14}deg) rotateZ(${-14 + k * 6}deg) scale(${1.15 - k * 0.1})`;
  }

  if (webgl) {
    const e = ease(hp);
    // camera flies toward and through the star
    camera.position.z = 7 - e * 10.5;
    camera.position.x += ((mouseX * 0.6) - camera.position.x) * 0.05;
    camera.position.y += ((-mouseY * 0.4) - camera.position.y) * 0.05;
    camera.lookAt(camera.position.x * 0.5, camera.position.y * 0.5, camera.position.z - 6);
    const hm = starHome(); starGroup.position.x = hm.x * (1 - e);
    starGroup.position.y = hm.y * (1 - e);
    star.rotation.y = Math.sin(t * 0.0006) * 0.55 + hp * Math.PI * 2.2;
    spark.rotation.z = t * 0.0012; spark.rotation.y = t * 0.0009;
    star.rotation.x = Math.sin(t * 0.0004) * 0.15 + hp * 1.2;
    star.rotation.z = Math.sin(t * 0.0003) * 0.1;
    glow.material.opacity = 0.6 - hp * 0.35;
    lights.v.position.x = Math.sin(t * 0.0005) * 4; lights.a.position.y = Math.cos(t * 0.0004) * 3;
    particles.material.uniforms.uTime.value = t / 1000;
    particles.rotation.z += dt * 0.02;
    // after the fly-through, keep a calm ambient particle drift behind the page
    const after = clamp((scrollY - hero.offsetHeight + innerHeight) / innerHeight);
    // fly-in ends in a bright flash: the A stays full size, the screen flashes, and the A is gone when the flash fades
    const z = camera.position.z, FZ = 1.9;
    const flash = clamp(1 - Math.abs(z - FZ) / 1.1);
    heroFlash.style.opacity = (flash * flash * (3 - 2 * flash)).toFixed(3);
    glow.material.opacity = 0.6 - hp * 0.35;
    starGroup.visible = after < 1 && z > FZ;
    renderer.toneMappingExposure = 1.05 - after * 0.35;
    composer.render();
  }
  requestAnimationFrame(frame);
}

addEventListener('resize', () => {
  layoutRing(); flow();
  if (!webgl) return;
  camera.aspect = innerWidth / innerHeight; camera.fov = portrait() ? 56 : 42; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
});

/* loader */
const bar = $('#loaderBar');
let prog = 0;
const tick = setInterval(() => { prog = Math.min(90, prog + 12); bar.style.width = prog + '%'; }, 80);
function ready() {
  clearInterval(tick); bar.style.width = '100%';
  setTimeout(() => { $('#loader').classList.add('done'); document.body.classList.add('ready'); }, 250);
}
document.fonts.ready.then(ready);
setTimeout(ready, 3500);
requestAnimationFrame(frame);

/* ---------- custom quote: build the message and open WhatsApp or email ---------- */
(() => {
  const form = document.getElementById('quoteForm'); if (!form) return;
  const err = document.getElementById('quoteErr');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const via = (e.submitter && e.submitter.dataset.via) || 'whatsapp';
    const fd = new FormData(form);
    const name = (fd.get('name') || '').trim();
    const services = fd.getAll('service');
    if (!name || !services.length) {
      err.textContent = !name && !services.length ? 'Pick at least one service and add your name.' : !name ? 'Please add your name.' : 'Pick at least one service.';
      err.hidden = false; (!name ? form.elements.name : form.querySelector('.qchip input')).focus(); return;
    }
    err.hidden = true;
    const lines = [
      'Hi Ammar, I would like a custom quote.\n',
      'Name: ' + name,
      fd.get('company') ? 'Company: ' + fd.get('company').trim() : '',
      'Services: ' + services.join(', '),
      fd.get('budget') ? 'Budget: ' + fd.get('budget') : '',
      fd.get('timeline') ? 'Timeline: ' + fd.get('timeline') : '',
      (fd.get('details') || '').trim() ? '\nProject details:\n' + fd.get('details').trim() : ''
    ].filter(Boolean).join('\n');
    const url = via === 'email'
      ? 'mailto:knightsurk15@gmail.com?subject=' + encodeURIComponent('Custom quote request: ' + name) + '&body=' + encodeURIComponent(lines)
      : 'https://wa.me/923341250099?text=' + encodeURIComponent(lines);
    if (via === 'email') location.href = url; else window.open(url, '_blank', 'noopener');
  });
})();
