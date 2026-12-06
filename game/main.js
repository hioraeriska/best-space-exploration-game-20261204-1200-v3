// EMBERFALL — game logic + canvas rendering. Original code, written for
// this entry. No network, no libraries: one canvas, DOM panels, WebAudio
// bleeps only (mutable with M). Staged states via ?shot=1..4.
import { SHIP, RELICS, CREW, OBJECTIVES, WORLDS, LOG_OPENING, CHART_LINES, FLAVOR } from './content.js';

const $ = (id) => document.getElementById(id);
const canvas = $('map');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;
const params = new URLSearchParams(location.search);
const SHOT = Number(params.get('shot') || 0);

// Deterministic RNG for the starfield and asteroids (fixed seed).
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(7);
const STARS = [];
for (let i = 0; i < 150; i++) {
  STARS.push({ x: rng() * W, y: rng() * H, r: 0.4 + rng() * 1.3, a: 0.25 + rng() * 0.65, tw: rng() * 6.28 });
}
const NEBULAE = [
  { x: 0.22, y: 0.24, r: 190, c: '124, 58, 180' },
  { x: 0.78, y: 0.18, r: 150, c: '255, 122, 60' },
  { x: 0.62, y: 0.78, r: 170, c: '40, 120, 140' },
  { x: 0.12, y: 0.62, r: 120, c: '180, 60, 90' },
];
const ROCKS = [];
for (let i = 0; i < 14; i++) {
  ROCKS.push({
    x: rng() * W, y: rng() * H, r: 6 + rng() * 9,
    vx: (rng() - 0.5) * 9, vy: (rng() - 0.5) * 9, rot: rng() * 6.28, vr: (rng() - 0.5) * 0.4,
  });
}

const worldAt = (w) => ({ x: w.x * W, y: w.y * H });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function freshState() {
  return {
    mode: 'title', // title | play | end
    t: 0, elapsed: 0, sol: 1,
    ship: { x: 98, y: 448, vx: 0, vy: 0, angle: -0.6, trail: [] },
    fuel: 100, hull: 100, oxy: 100,
    ember: 0, spores: 0, data: 0, score: 0,
    charted: new Set(), harvested: new Set(), relics: [],
    log: [...LOG_OPENING],
    targetId: 'pyre', autopilot: false, scanning: 0, scanTarget: null,
    bannerUntil: 0, bannerText: '', bannerSub: '',
    invulnUntil: 0, paused: false, muted: false, won: false, endReason: '',
    flareAt: 26, flareOn: false,
  };
}
let S = freshState();

function worldById(id) { return WORLDS.find((w) => w.id === id); }
function targetWorld() { return worldById(S.targetId); }
function chartedCount() { return S.charted.size; }

function logLine(text, fresh = true) {
  S.log.push(text);
  if (S.log.length > 40) S.log.shift();
  renderLog(fresh);
}
function showBanner(title, sub, seconds = 4) {
  S.bannerText = title; S.bannerSub = sub;
  const b = $('banner');
  b.innerHTML = title + (sub ? '<small>' + sub + '</small>' : '');
  b.classList.remove('hidden');
  S.bannerUntil = S.t + seconds;
}
function hideBanner() { $('banner').classList.add('hidden'); }

// ---- audio (tiny WebAudio bleeps, no assets) ----
let audioCtx = null;
function beep(freq, dur, type = 'sine', gain = 0.05) {
  if (S.muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch (e) { /* audio unavailable: the game plays on silently */ }
}

// ---- HUD ----
function renderCrew() {
  $('crewList').innerHTML = CREW.map((c) =>
    '<li><span>' + c.name + ' — ' + c.role + '</span><div class="muted">' + c.note + '</div></li>'
  ).join('');
}
function renderObjectives() {
  const vals = {
    chart: chartedCount(),
    relics: S.relics.length,
    spores: S.spores,
    home: S.won ? 1 : 0,
  };
  $('objectives').innerHTML = OBJECTIVES.map((o) => {
    const v = vals[o.id] || 0;
    const done = v >= o.target;
    return '<li class="' + (done ? 'done' : '') + '"><span>' + o.text + '</span><span class="pct">' + Math.min(v, o.target) + '/' + o.target + '</span></li>';
  }).join('');
  $('chartPct').textContent = Math.round((chartedCount() / (WORLDS.length - 1)) * 100) + '%';
}
function renderLog(fresh = false) {
  const items = S.log.slice(-5);
  $('logList').innerHTML = items.map((line, i) => {
    const m = /^SOL (\d+) · (.*)$/.exec(line);
    const body = m ? '<b>SOL ' + m[1] + '</b> · ' + m[2] : line;
    const cls = fresh && i === items.length - 1 ? ' class="new"' : '';
    return '<li' + cls + '>' + body + '</li>';
  }).join('');
  $('logCount').textContent = S.log.length + ' entries';
}
function renderHud() {
  $('chipFuel').textContent = Math.round(S.fuel);
  $('chipFuelBar').style.width = Math.max(0, S.fuel) + '%';
  $('chipHull').textContent = Math.round(S.hull);
  $('chipOxy').textContent = Math.round(S.oxy);
  $('chipEmber').textContent = S.ember.toLocaleString('en-US');
  $('chipSpores').textContent = S.spores;
  $('chipRelics').textContent = S.relics.length + '/4';
  $('chipSol').textContent = Math.min(14, Math.floor(S.sol)) + ' / 14';
  $('fuelNum').textContent = Math.round(S.fuel) + ' / 100';
  $('fuelBar').style.width = Math.max(0, S.fuel) + '%';
  $('hullNum').textContent = Math.round(S.hull) + ' / 100';
  $('hullBar').style.width = Math.max(0, S.hull) + '%';
  $('oxyNum').textContent = Math.round(S.oxy) + ' / 100';
  $('oxyBar').style.width = Math.max(0, S.oxy) + '%';
  $('scoreNum').textContent = S.score.toLocaleString('en-US');
  $('dataNum').textContent = S.data;
  $('sysDisc').textContent = String(chartedCount() + S.relics.length);
  const tw = targetWorld();
  if (tw) {
    const p = worldAt(tw);
    const d = Math.round(dist(S.ship, p));
    $('targetName').textContent = tw.name;
    $('targetDist').textContent = d + ' away';
    $('targetDesc').textContent = tw.desc;
    $('targetCost').textContent = Math.max(1, Math.round(d / 34)) + ' fuel';
    const y = tw.yields;
    $('targetYield').textContent = '+' + y.data + ' data · +' + y.spores + ' spores' + (tw.relic ? ' · ◆ ' + tw.relic : '');
  }
  renderObjectives();
}

// ---- actions ----
function nearestWorld(maxD) {
  let best = null; let bestD = maxD;
  for (const w of WORLDS) {
    const d = dist(S.ship, worldAt(w));
    if (d < bestD) { best = w; bestD = d; }
  }
  return best;
}
function surveyTick(dt) {
  const tw = targetWorld();
  if (!tw || S.mode !== 'play' || S.paused) { S.scanning = 0; return; }
  const p = worldAt(tw);
  const d = dist(S.ship, p);
  if (keys.has('KeyE') && d < tw.r + 110 && !S.charted.has(tw.id)) {
    S.scanTarget = tw.id;
    S.scanning += dt / 2.5;
    if (S.scanning >= 1) {
      S.scanning = 0;
      S.charted.add(tw.id);
      S.data += tw.yields.data;
      S.score += 200 + tw.yields.data * 5;
      logLine(CHART_LINES[tw.id] || ('SOL ' + Math.floor(S.sol) + ' · Charted ' + tw.name + '.'));
      showBanner('◆ WORLD CHARTED — ' + tw.name.toUpperCase(), '+' + tw.yields.data + ' data · ' + tw.kind);
      beep(660, 0.18); setTimeout(() => beep(880, 0.22), 120);
    }
  } else if (!keys.has('KeyE')) {
    S.scanning = Math.max(0, S.scanning - dt / 2);
  }
}
function land() {
  if (S.mode !== 'play' || S.paused) return;
  const near = nearestWorld(150);
  if (!near) { $('prompt').innerHTML = 'No world in range — fly closer to land.'; return; }
  const p = worldAt(near);
  if (dist(S.ship, p) > near.r + 75) { $('prompt').innerHTML = 'Too far from <b>' + near.name + '</b> — fly closer to land.'; return; }
  if (near.id === 'emberhold') {
    if (S.relics.length >= 4) return endGame(true, 'All four relics are home. The Veil is charted, the crew is alive, and Emberhold is lit.');
    S.fuel = 100; S.hull = Math.min(100, S.hull + 20);
    logLine('SOL ' + Math.floor(S.sol) + ' · Docked at Emberhold. Tanks full, hull patched.');
    showBanner('DOCKED — EMBERHOLD STATION', 'Refuelled · hull patched · ' + (4 - S.relics.length) + ' relics still out there');
    beep(520, 0.15);
    return;
  }
  if (S.harvested.has(near.id)) { $('prompt').innerHTML = '<b>' + near.name + '</b> is already harvested — nothing left to take.'; return; }
  S.harvested.add(near.id);
  S.fuel = Math.min(100, S.fuel + near.yields.fuel);
  S.spores += near.yields.spores;
  S.ember += 120 + near.yields.data * 8;
  S.score += 150;
  if (near.relic && !S.relics.includes(near.relic)) {
    S.relics.push(near.relic);
    S.score += 500;
    logLine('SOL ' + Math.floor(S.sol) + ' · Recovered the ' + near.relic + ' on ' + near.name + ' (' + S.relics.length + '/4).');
    showBanner('◆ RELIC RECOVERED — ' + near.relic.toUpperCase(), near.name + ' · +500 score · ' + S.relics.length + '/4 relics');
    beep(740, 0.2); setTimeout(() => beep(990, 0.3), 140);
  } else {
    logLine('SOL ' + Math.floor(S.sol) + ' · Landed on ' + near.name + ' — harvested +' + near.yields.fuel + ' fuel, +' + near.yields.spores + ' spores.');
    showBanner('HARVESTED — ' + near.name.toUpperCase(), '+' + near.yields.fuel + ' fuel · +' + near.yields.spores + ' spores · +' + near.yields.data * 8 + ' ember');
    beep(440, 0.12);
  }
}
function endGame(won, reason) {
  S.mode = 'end'; S.won = won; S.endReason = reason;
  hideBanner();
  $('endTitle').textContent = won ? 'EXPEDITION COMPLETE' : 'EXPEDITION LOST';
  $('endText').textContent = reason;
  $('endStats').textContent = 'Score ' + S.score.toLocaleString('en-US') + ' · ' + chartedCount() + ' worlds charted · ' + S.relics.length + '/4 relics · Sol ' + Math.floor(S.sol);
  $('endScreen').classList.remove('hidden');
  beep(won ? 880 : 220, 0.5, won ? 'sine' : 'sawtooth', 0.06);
}
function resetGame() {
  S = freshState();
  S.mode = 'play';
  $('titleScreen').classList.add('hidden');
  $('endScreen').classList.add('hidden');
  hideBanner();
  renderCrew(); renderLog(); renderHud();
}

// ---- input ----
const keys = new Set();
let frozen = false; // staged modes freeze time until the player acts
function unfreeze() { frozen = false; }
addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  unfreeze();
  if (S.mode === 'title' && (e.code === 'Enter' || e.code === 'Space')) { resetGame(); return; }
  if (S.mode === 'end' && e.code === 'KeyR') { resetGame(); return; }
  if (e.code === 'KeyF') land();
  if (e.code === 'KeyP' && S.mode === 'play') { S.paused = !S.paused; $('prompt').innerHTML = S.paused ? '<b>PAUSED</b> — press P to resume' : ''; }
  if (e.code === 'KeyM') { S.muted = !S.muted; $('prompt').innerHTML = S.muted ? 'Sound <b>OFF</b> [M]' : 'Sound <b>ON</b> [M]'; }
  if (e.code === 'KeyE') beep(1200, 0.05, 'square', 0.02);
});
addEventListener('keyup', (e) => keys.delete(e.code));
canvas.addEventListener('click', (e) => {
  unfreeze();
  if (S.mode !== 'play') return;
  const rect = canvas.getBoundingClientRect();
  const px = (e.clientX - rect.left) * (W / rect.width);
  const py = (e.clientY - rect.top) * (H / rect.height);
  let best = null; let bestD = 70;
  for (const w of WORLDS) {
    const d = Math.hypot(px - w.x * W, py - w.y * H);
    if (d < bestD + w.r) { best = w; bestD = d; }
  }
  if (best) {
    S.targetId = best.id; S.autopilot = true;
    $('sysAuto').textContent = '→ ' + best.name.toUpperCase();
    $('prompt').innerHTML = 'Course plotted to <b>' + best.name + '</b> — autopilot engaged';
  }
});
$('btnStart').addEventListener('click', () => { unfreeze(); resetGame(); });
$('btnAgain').addEventListener('click', () => resetGame());
$('btnScan').addEventListener('click', () => { unfreeze(); keys.add('KeyE'); setTimeout(() => keys.delete('KeyE'), 2600); });
$('btnLand').addEventListener('click', () => { unfreeze(); land(); });

// ---- physics ----
function step(dt) {
  if (S.mode !== 'play' || S.paused) return;
  S.elapsed += dt;
  S.sol = 1 + S.elapsed / 45;
  if (S.sol > 14 && !S.won) { endGame(false, 'The window closed on Sol 14 with the relics still out there. The Veil keeps its dead.'); return; }
  // flare event every ~26s: a flash, a log line, small hull cost in the open
  if (S.elapsed > S.flareAt) {
    S.flareAt = S.elapsed + 26;
    S.flareOn = true;
    setTimeout(() => { S.flareOn = false; }, 900);
    if (S.hull > 0) S.hull = Math.max(1, S.hull - 2);
    logLine('SOL ' + Math.floor(S.sol) + ' · Solar flare washed the Veil. Hull took a glancing hit.');
  }
  const ship = S.ship;
  let ax = 0; let ay = 0;
  const thrust = 150;
  if (keys.has('KeyW') || keys.has('ArrowUp')) ay -= thrust;
  if (keys.has('KeyS') || keys.has('ArrowDown')) ay += thrust;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) ax -= thrust;
  if (keys.has('KeyD') || keys.has('ArrowRight')) ax += thrust;
  const boosting = keys.has('ShiftLeft') || keys.has('ShiftRight');
  if (boosting) { ax *= 1.8; ay *= 1.8; }
  const manual = ax !== 0 || ay !== 0;
  if (manual) S.autopilot = false;
  if (S.autopilot && !manual) {
    const tw = targetWorld();
    if (tw) {
      const p = worldAt(tw);
      const d = dist(ship, p);
      if (d > tw.r + 60) {
        ax = ((p.x - ship.x) / d) * thrust * 0.8;
        ay = ((p.y - ship.y) / d) * thrust * 0.8;
      } else {
        S.autopilot = false;
        $('sysAuto').textContent = 'ARRIVED — ' + tw.name.toUpperCase();
      }
    }
  }
  if (ax !== 0 || ay !== 0) {
    ship.vx += ax * dt; ship.vy += ay * dt;
    S.fuel = Math.max(0, S.fuel - dt * (boosting ? 2.4 : 1.1));
    if (Math.hypot(ax, ay) > 0) ship.angle = Math.atan2(ay, ax);
  }
  if (keys.has('Space')) { ship.vx *= Math.exp(-4 * dt); ship.vy *= Math.exp(-4 * dt); }
  const damp = Math.exp(-0.55 * dt);
  ship.vx *= damp; ship.vy *= damp;
  const sp = Math.hypot(ship.vx, ship.vy);
  if (sp > 190) { ship.vx *= 190 / sp; ship.vy *= 190 / sp; }
  ship.x += ship.vx * dt; ship.y += ship.vy * dt;
  ship.x = Math.max(14, Math.min(W - 14, ship.x));
  ship.y = Math.max(14, Math.min(H - 14, ship.y));
  ship.trail.push({ x: ship.x, y: ship.y });
  if (ship.trail.length > 26) ship.trail.shift();
  S.oxy = Math.max(0, S.oxy - dt * 0.22);
  // asteroids drift and bite
  for (const r of ROCKS) {
    r.x += r.vx * dt; r.y += r.vy * dt; r.rot += r.vr * dt;
    if (r.x < -20) r.x = W + 20; if (r.x > W + 20) r.x = -20;
    if (r.y < -20) r.y = H + 20; if (r.y > H + 20) r.y = -20;
    if (S.t > S.invulnUntil && Math.hypot(ship.x - r.x, ship.y - r.y) < r.r + 9) {
      S.hull = Math.max(0, S.hull - 6);
      S.invulnUntil = S.t + 1.5;
      ship.vx = (ship.x - r.x) * 2.2; ship.vy = (ship.y - r.y) * 2.2;
      logLine('SOL ' + Math.floor(S.sol) + ' · Rock strike on the hull. Plating held, barely.');
      beep(160, 0.2, 'sawtooth', 0.06);
    }
  }
  surveyTick(dt);
  if (S.fuel <= 0) { endGame(false, 'The tanks ran dry between worlds. The Pyrelight drifts now, a cold ember in the Veil.'); return; }
  if (S.hull <= 0) { endGame(false, 'The hull gave out under the rocks. The crew got the beacons off. The ship did not.'); return; }
  if (S.oxy <= 0) { endGame(false, 'The air ran out first. The log ends mid-sentence.'); return; }
  // contextual prompt
  if (!S.paused) {
    const near = nearestWorld(200);
    if (near && near.id === 'emberhold' && S.relics.length >= 4) {
      $('prompt').innerHTML = 'Press <b>F</b> — dock at Emberhold';
    } else if (near && !S.charted.has(near.id) && dist(ship, worldAt(near)) < near.r + 110) {
      $('prompt').innerHTML = 'Hold <b>E</b> — survey ' + near.name + ' (' + Math.round(S.scanning * 100) + '%)';
    } else if (near && S.charted.has(near.id) && !S.harvested.has(near.id) && near.id !== 'emberhold') {
      $('prompt').innerHTML = 'Press <b>F</b> — land on ' + near.name + ' and harvest';
    } else if (S.autopilot) {
      $('prompt').innerHTML = 'Autopilot — course to <b>' + targetWorld().name + '</b>';
    } else if (near) {
      $('prompt').innerHTML = 'Near <b>' + near.name + '</b> — hold E to survey, F to land';
    } else {
      $('prompt').innerHTML = 'Fly to a world — click a world to plot a course';
    }
  }
}

// ---- rendering ----
function drawWorld(w) {
  const p = worldAt(w);
  const charted = S.charted.has(w.id);
  // glow
  const glow = ctx.createRadialGradient(p.x, p.y, w.r * 0.4, p.x, p.y, w.r * 2.1);
  glow.addColorStop(0, w.color + '44');
  glow.addColorStop(1, w.color + '00');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(p.x, p.y, w.r * 2.1, 0, 6.29); ctx.fill();
  // body
  const g = ctx.createRadialGradient(p.x - w.r * 0.35, p.y - w.r * 0.4, w.r * 0.1, p.x, p.y, w.r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.25, w.color);
  g.addColorStop(1, '#1a0b26');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(p.x, p.y, w.r, 0, 6.29); ctx.fill();
  // bands on banded worlds
  if (w.id === 'pyre' || w.id === 'vermilion-deep') {
    ctx.save();
    ctx.beginPath(); ctx.arc(p.x, p.y, w.r, 0, 6.29); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 5;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(p.x - w.r, p.y + i * w.r * 0.36);
      ctx.quadraticCurveTo(p.x, p.y + i * w.r * 0.36 + 6, p.x + w.r, p.y + i * w.r * 0.36);
      ctx.stroke();
    }
    ctx.restore();
  }
  // ring
  if (w.ring) {
    ctx.save();
    ctx.translate(p.x, p.y); ctx.rotate(-0.42);
    ctx.strokeStyle = w.color + 'aa'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 0, w.r * 1.7, w.r * 0.42, 0, 0, 6.29); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(0, 0, w.r * 1.45, w.r * 0.34, 0, 0, 6.29); ctx.stroke();
    ctx.restore();
  }
  // target ring
  if (S.targetId === w.id && S.mode === 'play') {
    ctx.strokeStyle = '#ffd76a'; ctx.setLineDash([6, 5]); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, w.r + 12, 0, 6.29); ctx.stroke();
    ctx.setLineDash([]);
  }
  // status markers
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  if (charted) { ctx.fillStyle = '#7be495'; ctx.fillText('✓', p.x + w.r * 0.8, p.y - w.r * 0.75); }
  if (w.relic && !S.relics.includes(w.relic)) { ctx.fillStyle = '#ffd76a'; ctx.fillText('◆', p.x - w.r * 0.85, p.y - w.r * 0.75); }
  if (w.hazard) { ctx.fillStyle = '#ff6b6b'; ctx.font = 'bold 11px sans-serif'; ctx.fillText('⚠ ' + w.hazard, p.x, p.y + w.r + 40); }
  // label
  ctx.font = 'bold 13px sans-serif';
  ctx.fillStyle = '#f2eaf7';
  ctx.fillText(w.name, p.x, p.y + w.r + 14);
  ctx.font = '11px sans-serif';
  ctx.fillStyle = '#b9a6cc';
  ctx.fillText(w.kind + (charted ? ' · charted' : ' · unsurveyed'), p.x, p.y + w.r + 27 > H - 4 ? p.y - w.r - 8 : p.y + w.r + 27);
  // survey progress arc
  if (S.scanning > 0 && S.scanTarget === w.id) {
    ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(p.x, p.y, w.r + 20, -1.57, -1.57 + S.scanning * 6.28); ctx.stroke();
  }
}
function drawShip() {
  const ship = S.ship;
  // trail
  if (ship.trail.length > 1) {
    for (let i = 1; i < ship.trail.length; i++) {
      const a = i / ship.trail.length;
      ctx.strokeStyle = 'rgba(255,154,60,' + (a * 0.55).toFixed(2) + ')';
      ctx.lineWidth = 1 + a * 2.5;
      ctx.beginPath();
      ctx.moveTo(ship.trail[i - 1].x, ship.trail[i - 1].y);
      ctx.lineTo(ship.trail[i].x, ship.trail[i].y);
      ctx.stroke();
    }
  }
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  ctx.shadowColor = '#ff9a3c'; ctx.shadowBlur = 14;
  ctx.fillStyle = '#ffe9c9';
  ctx.beginPath();
  ctx.moveTo(14, 0); ctx.lineTo(-9, -8); ctx.lineTo(-4, 0); ctx.lineTo(-9, 8);
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ff7a3c';
  ctx.beginPath(); ctx.arc(2, 0, 3.4, 0, 6.29); ctx.fill();
  ctx.restore();
  // engine flame when thrusting
  const thrusting = keys.has('KeyW') || keys.has('KeyA') || keys.has('KeyS') || keys.has('KeyD') || S.autopilot;
  if (thrusting && S.mode === 'play') {
    ctx.save();
    ctx.translate(ship.x, ship.y); ctx.rotate(ship.angle);
    ctx.fillStyle = 'rgba(255,180,80,0.85)';
    ctx.beginPath(); ctx.moveTo(-9, -4); ctx.lineTo(-20 - (Math.sin(S.t * 31) * 0.5 + 0.5) * 4, 0); ctx.lineTo(-9, 4); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#ffd76a';
  ctx.fillText(SHIP.name, ship.x + 16, ship.y - 12);
}
function draw() {
  ctx.clearRect(0, 0, W, H);
  // nebulae
  for (const n of NEBULAE) {
    const g = ctx.createRadialGradient(n.x * W, n.y * H, 0, n.x * W, n.y * H, n.r);
    g.addColorStop(0, 'rgba(' + n.c + ',0.20)');
    g.addColorStop(1, 'rgba(' + n.c + ',0)');
    ctx.fillStyle = g;
    ctx.fillRect(n.x * W - n.r, n.y * H - n.r, n.r * 2, n.r * 2);
  }
  // stars
  for (const s of STARS) {
    ctx.globalAlpha = s.a * (0.75 + 0.25 * Math.sin(S.t * 0.7 + s.tw));
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // faint orbit rings for depth
  ctx.strokeStyle = 'rgba(183,140,255,0.10)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.52, 330, 210, 0, 0, 6.29); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.52, 210, 130, 0, 0, 6.29); ctx.stroke();
  // course line
  if (S.autopilot && S.mode === 'play') {
    const tw = targetWorld();
    if (tw) {
      const p = worldAt(tw);
      ctx.strokeStyle = 'rgba(255,215,106,0.75)'; ctx.setLineDash([7, 6]); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(S.ship.x, S.ship.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  // asteroids
  for (const r of ROCKS) {
    ctx.save();
    ctx.translate(r.x, r.y); ctx.rotate(r.rot);
    ctx.fillStyle = '#6b5a78';
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 6.28;
      const rr = r.r * (0.8 + ((i * 37) % 10) / 40);
      ctx[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // worlds
  for (const w of WORLDS) drawWorld(w);
  // ship
  if (S.mode !== 'title') drawShip();
  // scan rings while surveying
  if (S.scanning > 0 && S.mode === 'play') {
    const tw = targetWorld();
    if (tw) {
      const p = worldAt(tw);
      ctx.strokeStyle = 'rgba(255,215,106,' + (0.9 - S.scanning * 0.5).toFixed(2) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, tw.r + 26 + S.scanning * 26, 0, 6.29); ctx.stroke();
    }
  }
  // flare flash
  if (S.flareOn) {
    ctx.fillStyle = 'rgba(255,240,200,0.10)';
    ctx.fillRect(0, 0, W, H);
  }
  // survey progress bar above the map bottom
  if (S.scanning > 0 && S.mode === 'play') {
    ctx.fillStyle = 'rgba(20,8,32,0.85)';
    ctx.fillRect(W / 2 - 130, 14, 260, 22);
    ctx.strokeStyle = '#5a3a78'; ctx.strokeRect(W / 2 - 130, 14, 260, 22);
    ctx.fillStyle = '#ffd76a';
    ctx.fillRect(W / 2 - 126, 18, 252 * S.scanning, 14);
    ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,8,32,0.9)';
    ctx.strokeText('SURVEYING ' + targetWorld().name.toUpperCase() + ' — ' + Math.round(S.scanning * 100) + '%', W / 2, 29);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('SURVEYING ' + targetWorld().name.toUpperCase() + ' — ' + Math.round(S.scanning * 100) + '%', W / 2, 29);
  }
}

// ---- staged states (?shot=1..4) ----
function applyShot(n) {
  frozen = true;
  if (n === 1) { S.mode = 'title'; return; }
  S.mode = 'play';
  $('titleScreen').classList.add('hidden');
  if (n === 2) {
    S.ship = { x: 330, y: 400, vx: 26, vy: -12, angle: -2.52, trail: [{ x: 300, y: 412 }, { x: 315, y: 406 }, { x: 330, y: 400 }] };
    S.targetId = 'pyre'; S.autopilot = true;
    S.charted = new Set(['sable-garden', 'thistledown']);
    S.harvested = new Set(['sable-garden']);
    S.fuel = 68; S.hull = 88; S.oxy = 91;
    S.ember = 1240; S.spores = 12; S.data = 320; S.score = 5120;
    S.sol = 7;
    S.log = [...LOG_OPENING, CHART_LINES['sable-garden'], CHART_LINES.thistledown];
    S.scanning = 0.62; S.scanTarget = 'pyre';
    $('sysAuto').textContent = '→ PYRE';
    $('prompt').innerHTML = 'Hold <b>E</b> — survey Pyre (62%)';
  } else if (n === 3) {
    const p = worldAt(worldById('hollow-ember'));
    S.ship = { x: p.x + 96, y: p.y - 58, vx: 0, vy: 0, angle: 2.6, trail: [{ x: p.x + 130, y: p.y - 80 }, { x: p.x + 112, y: p.y - 68 }, { x: p.x + 96, y: p.y - 58 }] };
    S.targetId = 'last-lantern'; S.autopilot = true;
    S.charted = new Set(['pyre', 'sable-garden', 'thistledown', 'ashen-choir', 'hollow-ember']);
    S.harvested = new Set(['pyre', 'hollow-ember']);
    S.relics = ['Cinder Heart'];
    S.fuel = 54; S.hull = 82; S.oxy = 84;
    S.ember = 1860; S.spores = 26; S.data = 412; S.score = 6840;
    S.sol = 9;
    S.log = [...LOG_OPENING, CHART_LINES.pyre, CHART_LINES['hollow-ember'], 'SOL 5 · Recovered the Cinder Heart on Hollow Ember (1/4).'];
    showBanner('◆ RELIC RECOVERED — CINDER HEART', 'Hollow Ember · +500 score · 1/4 relics', 9999);
    $('sysAuto').textContent = '→ LAST LANTERN';
    $('prompt').innerHTML = 'Course set for <b>Last Lantern</b>';
  } else if (n === 4) {
    const p = worldAt(worldById('emberhold'));
    S.ship = { x: 160, y: 445, vx: -14, vy: 8, angle: 3.09, trail: [{ x: 200, y: 425 }, { x: 180, y: 435 }, { x: 160, y: 445 }] };
    S.targetId = 'emberhold'; S.autopilot = true;
    S.charted = new Set(['pyre', 'sable-garden', 'thistledown', 'ashen-choir', 'hollow-ember', 'wicksong']);
    S.harvested = new Set(['pyre', 'hollow-ember', 'wicksong', 'sable-garden']);
    S.relics = ['Cinder Heart', 'Choir Bell', 'Grave Key'];
    S.fuel = 41; S.hull = 76; S.oxy = 70;
    S.ember = 2640; S.spores = 38; S.data = 488; S.score = 9210;
    S.sol = 11;
    S.log = [...LOG_OPENING, CHART_LINES.pyre, CHART_LINES['hollow-ember'], 'SOL 6 · Charted Wicksong — lightning keeps the time, +22 data.', 'SOL 6 · Recovered the Choir Bell on Wicksong (2/4).', 'SOL 8 · Recovered the Grave Key on Grave Orbit (3/4).'];
    $('sysAuto').textContent = '→ EMBERHOLD';
    $('prompt').innerHTML = 'Dock at <b>Emberhold</b> — 3 relics aboard, one to go';
  }
  renderLog(); renderHud();
}

// ---- boot + loop ----
renderCrew(); renderLog(); renderHud();
if (SHOT >= 1 && SHOT <= 4) applyShot(SHOT);
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!frozen) { S.t += dt; step(dt); }
  if (S.mode === 'play' && S.bannerUntil && S.t > S.bannerUntil && SHOT !== 3) hideBanner();
  draw();
  renderHud();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hook for headless verification (read-only state view).
window.__emberfall = {
  state: () => ({
    mode: S.mode, sol: S.sol, fuel: Math.round(S.fuel), hull: Math.round(S.hull),
    oxy: Math.round(S.oxy), score: S.score, data: S.data, spores: S.spores,
    ember: S.ember, relics: [...S.relics], charted: [...S.charted],
    ship: { x: Math.round(S.ship.x), y: Math.round(S.ship.y) },
    log: [...S.log], target: S.targetId, autopilot: S.autopilot,
  }),
  start: () => { unfreeze(); resetGame(); },
};
