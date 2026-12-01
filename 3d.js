// 3d.js – ritar Superfotboll i 3D med Three.js.
// Själva spelet (fysik, datorlag, regler) finns i index.html. Här byggs bara arenan,
// spelarna och bollen, och varje bild flyttas de dit spelet säger att de är.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

const GUBBSTORLEK = 1.35;   // spelarna är lite större än på riktigt, så att de syns bra på mobilen
const MÅLHÖJD = 4.2;

// Spelets koordinater: x = 0..L (längs planen), y = 0..B (tvärs), z = höjd.
// I 3D: X = längs planen, Y = upp, Z = tvärs (mot kameran).
const P = (x, y, h = 0) => new THREE.Vector3(x - L / 2, h, y - MY);

const duk3d = document.getElementById('värld');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: duk3d, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  window.fel3D = true;
  throw e;
}
renderer.setPixelRatio(Math.min(1.5, devicePixelRatio || 1));
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scen = new THREE.Scene();
scen.background = new THREE.Color('#87b9e6');
scen.fog = new THREE.Fog('#87b9e6', 140, 320);
const kam = new THREE.PerspectiveCamera(38, 2, 0.5, 700);

scen.add(new THREE.HemisphereLight('#ffffff', '#4a6b45', 1.25));
const sol = new THREE.DirectionalLight('#fff6e0', 1.7);
sol.position.set(-40, 90, 50);
scen.add(sol);

// ===== Hjälp för material och texturer =====
const materialer = new Map();
function mat(färg) {
  if (!materialer.has(färg)) materialer.set(färg, new THREE.MeshLambertMaterial({ color: färg }));
  return materialer.get(färg);
}
function canvasTextur(b, h, rita) {
  const c = document.createElement('canvas'); c.width = b; c.height = h;
  rita(c.getContext('2d'), b, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
function låda(b, h, d, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(b, h, d), material);
  m.position.set(x, y, z);
  return m;
}

// ===== Planen =====
{
  const kant = 6, px = 12;   // 12 pixlar per meter i texturen
  const bredd = L + kant * 2, djup = B + kant * 2;
  const tex = canvasTextur(bredd * px, djup * px, (a) => {
    const X = x => (x + kant) * px, Y = y => (y + kant) * px;
    a.fillStyle = '#2a7d3f'; a.fillRect(0, 0, bredd * px, djup * px);
    for (let i = 0; i < 11; i++) {
      a.fillStyle = i % 2 ? '#2f8a45' : '#37994d';
      a.fillRect(X(i * L / 11), Y(-kant), L / 11 * px + 1, djup * px);
    }
    a.strokeStyle = 'rgba(255,255,255,.92)'; a.lineWidth = 0.3 * px; a.fillStyle = '#fff';
    a.strokeRect(X(0), Y(0), L * px, B * px);
    a.beginPath(); a.moveTo(X(L / 2), Y(0)); a.lineTo(X(L / 2), Y(B)); a.stroke();
    a.beginPath(); a.arc(X(L / 2), Y(MY), 9 * px, 0, Math.PI * 2); a.stroke();
    a.beginPath(); a.arc(X(L / 2), Y(MY), 0.5 * px, 0, Math.PI * 2); a.fill();
    for (const x of [0, L]) {
      const in_ = x === 0 ? 1 : -1;
      a.strokeRect(X(Math.min(x, x + in_ * 16)), Y(MY - 20), 16 * px, 40 * px);
      a.strokeRect(X(Math.min(x, x + in_ * 6)), Y(MY - 10), 6 * px, 20 * px);
      a.beginPath(); a.arc(X(x + in_ * 11), Y(MY), 0.45 * px, 0, Math.PI * 2); a.fill();
      a.beginPath(); a.arc(X(x + in_ * 11), Y(MY), 9 * px, in_ > 0 ? -0.93 : Math.PI - 0.93, in_ > 0 ? 0.93 : Math.PI + 0.93); a.stroke();
      for (const y of [0, B]) { a.beginPath(); a.arc(X(x), Y(y), 1.2 * px, in_ > 0 ? (y === 0 ? 0 : -Math.PI / 2) : (y === 0 ? Math.PI / 2 : Math.PI), in_ > 0 ? (y === 0 ? Math.PI / 2 : 0) : (y === 0 ? Math.PI : Math.PI * 1.5)); a.stroke(); }
    }
  });
  const plan = new THREE.Mesh(new THREE.PlaneGeometry(bredd, djup), new THREE.MeshLambertMaterial({ map: tex }));
  plan.rotation.x = -Math.PI / 2;
  scen.add(plan);
  // Marken runt omkring
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), mat('#2c5e36'));
  mark.rotation.x = -Math.PI / 2; mark.position.y = -0.02;
  scen.add(mark);
  // Hörnflaggor
  for (const x of [0, L]) for (const y of [0, B]) {
    const stång = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2), mat('#ffffff'));
    stång.position.copy(P(x, y, 1.1)); scen.add(stång);
    const flagga = låda(0.03, 0.5, 0.7, mat('#ffd23f'));
    flagga.position.copy(P(x, y, 1.95)); flagga.position.z += (y === 0 ? 0.35 : -0.35); scen.add(flagga);
  }
}

// ===== Målen =====
function byggMål(x) {
  const g = new THREE.Group();
  const vit = mat('#ffffff');
  const djup = 3, ut = x === 0 ? -1 : 1;
  const stolpe = (h) => new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, h, 12), vit);
  for (const sida of [-1, 1]) {
    const s = stolpe(MÅLHÖJD); s.position.set(0, MÅLHÖJD / 2, sida * MÅLB / 2); g.add(s);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, MÅLHÖJD), vit);
    b.position.set(ut * djup, MÅLHÖJD / 2, sida * MÅLB / 2); g.add(b);
  }
  const ribba = stolpe(MÅLB + 0.4); ribba.rotation.x = Math.PI / 2; ribba.position.set(0, MÅLHÖJD, 0); g.add(ribba);
  // Nätet: ett rutnät av linjer bak, uppe och på sidorna
  const pts = [];
  const linje = (a, b) => pts.push(a, b);
  for (let z = -MÅLB / 2; z <= MÅLB / 2 + 0.01; z += 0.8) {
    linje(new THREE.Vector3(ut * djup, 0, z), new THREE.Vector3(ut * djup, MÅLHÖJD, z));       // bak
    linje(new THREE.Vector3(0, MÅLHÖJD, z), new THREE.Vector3(ut * djup, MÅLHÖJD, z));          // tak
  }
  for (let h = 0; h <= MÅLHÖJD + 0.01; h += 0.7) {
    linje(new THREE.Vector3(ut * djup, h, -MÅLB / 2), new THREE.Vector3(ut * djup, h, MÅLB / 2));
    for (const sida of [-1, 1]) linje(new THREE.Vector3(0, h, sida * MÅLB / 2), new THREE.Vector3(ut * djup, h, sida * MÅLB / 2));
  }
  for (let d = 0; d <= djup + 0.01; d += 0.75) {
    linje(new THREE.Vector3(ut * d, MÅLHÖJD, -MÅLB / 2), new THREE.Vector3(ut * d, MÅLHÖJD, MÅLB / 2));
    for (const sida of [-1, 1]) linje(new THREE.Vector3(ut * d, 0, sida * MÅLB / 2), new THREE.Vector3(ut * d, MÅLHÖJD, sida * MÅLB / 2));
  }
  const nät = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55 }));
  g.add(nät);
  g.position.copy(P(x, MY));
  scen.add(g);
}
byggMål(0); byggMål(L);

// ===== Reklamskyltar =====
const REKLAM3D = [['SUPERFOTBOLL', '#1b4fd8', '#fff'], ['BLIXTLÄSK', '#d8261b', '#fff'], ['RAKETPIZZA', '#ffd23f', '#111'],
  ['KORVKIOSKEN', '#111', '#fff'], ['MÅLGLASS', '#7b2ff7', '#fff'], ['SNABBA SKOR', '#0e9e6e', '#fff']];
const reklamMat = REKLAM3D.map(([text, bg, fg]) => new THREE.MeshLambertMaterial({
  map: canvasTextur(512, 48, (a, b, h) => {
    a.fillStyle = bg; a.fillRect(0, 0, b, h);
    a.fillStyle = fg; a.font = 'bold 34px sans-serif'; a.textAlign = 'center'; a.textBaseline = 'middle';
    a.fillText(text, b / 2, h / 2 + 2);
  }),
}));
{
  let nr = 0;
  const rad = (x1, y1, x2, y2) => {
    const längd = Math.hypot(x2 - x1, y2 - y1), dx = (x2 - x1) / längd, dy = (y2 - y1) / längd;
    for (let pos = 0; pos < längd - 0.5; pos += 16) {
      const bit = Math.min(16, längd - pos);
      const m = new THREE.Mesh(new THREE.BoxGeometry(bit, 1.1, 0.25), reklamMat[nr++ % reklamMat.length]);
      m.position.copy(P(x1 + dx * (pos + bit / 2), y1 + dy * (pos + bit / 2), 0.55));
      m.rotation.y = -Math.atan2(dy, dx);
      scen.add(m);
    }
  };
  rad(-5.5, -5.5, L + 5.5, -5.5);                       // bortre långsidan
  rad(L + 5.5, B + 5.5, -5.5, B + 5.5);                 // närmre långsidan
  rad(-6.5, B + 5.5, -6.5, -5.5);                       // kortsidorna
  rad(L + 6.5, -5.5, L + 6.5, B + 5.5);
}

// ===== Läktare och publik =====
const publik = new THREE.Group();
scen.add(publik);
{
  const betong = mat('#8a8f98'), mörk = mat('#5d626b');
  const RADER = 8, START = 9, STEGD = 1.5, STEGH = 0.9;
  const sidor = [   // [mitt-x, mitt-y, längd, riktning ut (dx, dy)]
    [L / 2, -START, L + 2 * START, 0, -1],
    [L / 2, B + START, L + 2 * START, 0, 1],
    [-START, MY, B + 2 * START, -1, 0],
    [L + START, MY, B + 2 * START, 1, 0],
  ];
  const platser = [];
  for (const [mx, my, längd, ux, uy] of sidor) {
    for (let r = 0; r < RADER; r++) {
      const d = r * STEGD, h = (r + 1) * STEGH;
      const bredd = längd + d * 2;
      const steg = new THREE.Mesh(new THREE.BoxGeometry(ux ? STEGD : bredd, h, ux ? bredd : STEGD), r % 2 ? betong : mörk);
      steg.position.copy(P(mx + ux * d, my + uy * d, h / 2));
      scen.add(steg);
      for (let t = -bredd / 2 + 0.6; t < bredd / 2 - 0.6; t += 0.95) {
        if (Math.random() < 0.12) continue;   // några tomma platser
        platser.push(P(mx + ux * d + (ux ? 0 : t), my + uy * d + (ux ? t : 0), h));
      }
    }
    // Tak över läktaren (inte på närmsta sidan, där skulle det skymma)
    if (uy === 1) continue;
    const tak = new THREE.Mesh(new THREE.BoxGeometry(ux ? RADER * STEGD + 3 : längd + RADER * STEGD * 2, 0.5, ux ? längd + RADER * STEGD * 2 : RADER * STEGD + 3), mat('#c9ccd2'));
    tak.position.copy(P(mx + ux * (RADER * STEGD / 2 + 1), my + uy * (RADER * STEGD / 2 + 1), RADER * STEGH + 7));
    scen.add(tak);
  }
  // Alla åskådare ritas på en gång (InstancedMesh) så att det går snabbt
  const n = platser.length;
  const kroppar = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.8, 0.45), new THREE.MeshLambertMaterial(), n);
  const huvuden = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshLambertMaterial(), n);
  const färger = ['#2f7bff', '#2f7bff', '#2f7bff', '#2f7bff', '#5aa9ff', '#e8343f', '#e8343f', '#ffd23f', '#ffffff', '#222222', '#7ed957', '#ff9f1c'];
  const m = new THREE.Matrix4(), c = new THREE.Color();
  platser.forEach((p, i) => {
    m.makeTranslation(p.x, p.y + 0.4, p.z); kroppar.setMatrixAt(i, m);
    kroppar.setColorAt(i, c.set(färger[Math.floor(Math.random() * färger.length)]));
    m.makeTranslation(p.x, p.y + 1.02, p.z); huvuden.setMatrixAt(i, m);
    huvuden.setColorAt(i, c.set(HUD[Math.floor(Math.random() * HUD.length)]));
  });
  publik.add(kroppar, huvuden);
  // Strålkastare i hörnen
  for (const [x, y] of [[-20, -20], [L + 20, -20], [-20, B + 20], [L + 20, B + 20]]) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 34), mat('#9aa0a8'));
    mast.position.copy(P(x, y, 17)); scen.add(mast);
    const lampa = låda(6, 3, 1, new THREE.MeshBasicMaterial({ color: '#fffbe6' }));
    lampa.position.copy(P(x, y, 34.5)); lampa.lookAt(P(L / 2, MY, 0)); scen.add(lampa);
  }
}

// ===== Spelarna =====
const G = {   // samma former används av alla spelare
  lår: new THREE.BoxGeometry(0.2, 0.45, 0.2), vad: new THREE.BoxGeometry(0.18, 0.5, 0.18), sko: new THREE.BoxGeometry(0.2, 0.1, 0.34),
  byxor: new THREE.BoxGeometry(0.52, 0.3, 0.32), kropp: new THREE.BoxGeometry(0.56, 0.62, 0.3),
  överarm: new THREE.BoxGeometry(0.15, 0.36, 0.15), underarm: new THREE.BoxGeometry(0.13, 0.34, 0.13), hand: new THREE.BoxGeometry(0.16, 0.14, 0.16),
  huvud: new THREE.SphereGeometry(0.2, 14, 10), hår: new THREE.SphereGeometry(0.215, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  nummer: new THREE.PlaneGeometry(0.34, 0.34), skugga: new THREE.CircleGeometry(0.75, 20),
};
const skuggMat = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.28, depthWrite: false });
const nummerMat = new Map();
function nummerMaterial(nr, färg) {
  const k = nr + färg;
  if (!nummerMat.has(k)) nummerMat.set(k, new THREE.MeshLambertMaterial({ transparent: true, map: canvasTextur(64, 64, (a) => {
    a.fillStyle = färg; a.font = 'bold 50px sans-serif'; a.textAlign = 'center'; a.textBaseline = 'middle'; a.fillText(nr, 32, 35);
  }) }));
  return nummerMat.get(k);
}

const gubbar = new Map();
function byggSpelare(s) {
  const mv = s.roll === 'mv';
  const tröja = mat(mv ? MVTRÖJA[s.lag] : TRÖJA[s.lag]), byxor = mat(mv ? '#222222' : BYXOR[s.lag]);
  const strumpor = mat(mv ? '#222222' : STRUMPOR[s.lag]), hud = mat(s.hud), hår = mat(s.hår), sko = mat('#151515');
  const g = new THREE.Group(), kropp = new THREE.Group();
  kropp.rotation.order = 'YXZ';   // vrid först åt rätt håll, luta sedan framåt
  g.add(kropp);
  const ben = [], armar = [];
  for (const sida of [-1, 1]) {
    const höft = new THREE.Group(); höft.position.set(sida * 0.14, 0.97, 0);
    const lår = new THREE.Mesh(G.lår, hud); lår.position.y = -0.22;
    const vad = new THREE.Mesh(G.vad, strumpor); vad.position.y = -0.68;
    const fot = new THREE.Mesh(G.sko, sko); fot.position.set(0, -0.92, 0.06);
    höft.add(lår, vad, fot); kropp.add(höft); ben.push(höft);
    const axel = new THREE.Group(); axel.position.set(sida * 0.36, 1.6, 0);
    const över = new THREE.Mesh(G.överarm, tröja); över.position.y = -0.16;
    const under = new THREE.Mesh(G.underarm, hud); under.position.y = -0.48;
    axel.add(över, under);
    if (mv) { const hand = new THREE.Mesh(G.hand, mat('#ffffff')); hand.position.y = -0.7; axel.add(hand); }
    axel.rotation.z = sida * 0.12;
    kropp.add(axel); armar.push(axel);
  }
  const b = new THREE.Mesh(G.byxor, byxor); b.position.y = 0.95;
  const k = new THREE.Mesh(G.kropp, tröja); k.position.y = 1.38;
  const huvud = new THREE.Mesh(G.huvud, hud); huvud.position.y = 1.92;
  const h = new THREE.Mesh(G.hår, hår); h.position.y = 1.95;
  const rygg = new THREE.Mesh(G.nummer, nummerMaterial(s.nr, mv || s.lag === 0 ? '#ffffff' : '#ffffff'));
  rygg.position.set(0, 1.4, -0.16); rygg.rotation.y = Math.PI;
  const bröst = new THREE.Mesh(G.nummer, rygg.material); bröst.scale.setScalar(0.5); bröst.position.set(0.12, 1.55, 0.16);
  kropp.add(b, k, huvud, h, rygg, bröst);
  kropp.scale.setScalar(GUBBSTORLEK);
  const skugga = new THREE.Mesh(G.skugga, skuggMat); skugga.rotation.x = -Math.PI / 2; skugga.position.y = 0.03;
  g.add(skugga);
  scen.add(g);
  return { g, kropp, ben, armar };
}

// Den du styr får en gul ring och en pil
const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.55, 32), new THREE.MeshBasicMaterial({ color: '#ffd23f', side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false }));
ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05;
const pil = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.7, 12), new THREE.MeshBasicMaterial({ color: '#ffd23f' }));
pil.rotation.x = Math.PI;
scen.add(ring, pil);

// ===== Bollen =====
const BOLLR = 0.42;
const bollTex = canvasTextur(256, 128, (a, b, h) => {
  a.fillStyle = '#ffffff'; a.fillRect(0, 0, b, h);
  a.fillStyle = '#1a1a1a';
  for (let i = 0; i < 12; i++) {
    const x = (i % 6) * b / 6 + (i < 6 ? 0 : b / 12), y = i < 6 ? h * 0.3 : h * 0.72;
    a.beginPath();
    for (let k = 0; k < 5; k++) { const v = k / 5 * Math.PI * 2; a.lineTo(x + Math.cos(v) * 13, y + Math.sin(v) * 13); }
    a.fill();
  }
});
const boll3d = new THREE.Mesh(new THREE.SphereGeometry(BOLLR, 24, 16), new THREE.MeshLambertMaterial({ map: bollTex }));
const bollSkugga = new THREE.Mesh(G.skugga, skuggMat);
bollSkugga.rotation.x = -Math.PI / 2; bollSkugga.position.y = 0.03;
scen.add(boll3d, bollSkugga);

// ===== Kameran =====
const kamPos = new THREE.Vector3(), kamMål = new THREE.Vector3();
function placeraKamera() {
  // Som på tv: från sidan, lite uppifrån. Följer bollen men stannar vid planens kanter.
  const kx = Math.max(10, Math.min(L - 10, kamera.x));
  const ky = Math.max(MY - 14, Math.min(MY + 16, kamera.y));
  const smal = Math.max(0, 1.9 - kam.aspect) * 12;   // smala skärmar: lite längre bort
  kamPos.copy(P(kx, ky + 33 + smal, 24 + smal * 0.7));
  kamMål.copy(P(kx, ky - 3, 0));
  kam.position.copy(kamPos);
  kam.lookAt(kamMål);
}

// ===== Rita en bild =====
let förraTid = 0;
window.storlek3D = (b, h) => {
  renderer.setSize(b, h);
  kam.aspect = b / h; kam.updateProjectionMatrix();
};
window.rita3D = (tid) => {
  const dt = Math.min(0.05, (tid - förraTid) / 1000 || 0); förraTid = tid;
  const synliga = new Set();
  for (const s of spelare) {
    let gubbe = gubbar.get(s);
    if (!gubbe) { gubbe = byggSpelare(s); gubbar.set(s, gubbe); }
    synliga.add(s);
    gubbe.g.visible = true;
    gubbe.g.position.copy(P(s.x, s.y));
    gubbe.kropp.rotation.y = Math.atan2(s.rx, s.ry);
    const v = Math.hypot(s.vx, s.vy);
    const steg = Math.sin(s.fas) * Math.min(1, v / 5);
    gubbe.ben[0].rotation.x = steg * 0.75; gubbe.ben[1].rotation.x = -steg * 0.75;
    gubbe.armar[0].rotation.x = -steg * 0.6; gubbe.armar[1].rotation.x = steg * 0.6;
    gubbe.kropp.rotation.x = Math.min(1, v / 10) * 0.12;   // lutar sig framåt när den springer
    // Målfirande: laget som gjorde mål hoppar
    gubbe.kropp.position.y = (läge === 'mål' && s.lag === målLag && s.roll !== 'mv') ? Math.abs(Math.sin(tid / 140 + s.nr)) * 0.9 : 0;
    if (läge === 'mål' && s.lag === målLag) { gubbe.armar[0].rotation.x = gubbe.armar[1].rotation.x = Math.PI * 0.9; }
  }
  // Ta bort gubbar från en gammal match
  for (const [s, gubbe] of gubbar) if (!synliga.has(s)) { scen.remove(gubbe.g); gubbar.delete(s); }

  // Ringen och pilen
  const visa = styrd && !autoSpel && läge !== 'meny';
  ring.visible = pil.visible = !!visa;
  if (visa) {
    ring.position.set(styrd.x - L / 2, 0.05, styrd.y - MY);
    pil.position.set(styrd.x - L / 2, 3.7 + Math.sin(tid / 180) * 0.2, styrd.y - MY);
  }

  // Bollen rullar
  boll3d.position.copy(P(boll.x, boll.y, BOLLR + boll.z));
  boll3d.rotation.z -= boll.vx * dt / BOLLR;
  boll3d.rotation.x += boll.vy * dt / BOLLR;
  bollSkugga.position.set(boll.x - L / 2, 0.03, boll.y - MY);
  bollSkugga.scale.setScalar(0.55 * Math.max(0.5, 1 - boll.z * 0.1));

  // Publiken hoppar när det blir mål
  publik.position.y = jubel > 0 ? Math.abs(Math.sin(tid / 110)) * 0.45 : 0;

  placeraKamera();
  renderer.render(scen, kam);
};

storlek3D(innerWidth, innerHeight);
