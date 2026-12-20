// Cinderwing Courier — game state machine and mission logic.
// Title → sortie → refit → sortie → … → victory, with crash debriefs and restart.
import { W, H, clamp, wrapAngle } from './config.js';
import { buildWorld, groundHeight, riverCenter, isWater, RUNWAY } from './world.js';
import { SORTIES, REFITS, buildObjectives, medalFor } from './missions.js';
import { newPlane, stepFlight, damage, gradeLanding } from './flight.js';
import { makeCamera, drawScene } from './render.js';
import { drawHUD, drawTitle, drawRefit, drawDebrief, drawVictory, drawHelp, drawPause, titleCards, refitCards } from './hud.js';
import { initInput, readControls, mouse } from './input.js';
import { initAudio, updateAudio, setMuted, isMuted, sfx } from './audio.js';

const canvas = document.getElementById('game');
canvas.width = W; canvas.height = H;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = 20261220;

function fitCanvas() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = W * scale + 'px'; canvas.style.height = H * scale + 'px';
  canvas.style.position = 'fixed';
  canvas.style.left = (innerWidth - W * scale) / 2 + 'px';
  canvas.style.top = (innerHeight - H * scale) / 2 + 'px';
}
addEventListener('resize', fitCanvas); fitCanvas();

const st = {
  mode: 'title', paused: false, help: false, time: 0, shot: !!SHOT,
  world: buildWorld(SEED),
  sortie: SORTIES[0], objectives: buildObjectives(SORTIES[0], SEED),
  plane: newPlane(), cam: null, particles: [], crates: [], popups: [],
  score: 0, combo: 1, comboFlash: 0, nextRing: 0, nextTarget: 0,
  cratesLeft: 0, dropCooldown: 0, boosting: false, shake: 0, windNow: 0,
  objectiveText: '', targetPoint: null, centreMsg: '', centreSub: '', centreMsgUntil: 0,
  medals: [null, null, null], sortieScores: [null, null, null], campaignScore: 0,
  refits: {}, lastResult: null, debrief: null, grade: '—',
  mouseSteer: false, muted: false, hover: null, showPlane: true,
  best: Number(localStorage.getItem('cinderwing-best') || 0),
  stallBeepAt: 0, elapsed: 0,
};
st.plane.x = riverCenter(0); st.plane.y = 165; st.plane.z = 60;
st.cam = makeCamera(st.plane);

function say(msg, sub = '', secs = 2.4) {
  st.centreMsg = msg; st.centreSub = sub; st.centreMsgUntil = st.time + secs;
}
function popup(str, x = W / 2, y = 320, colour) {
  st.popups.push({ str, x, y, life: 1.4, colour });
}
function burst(x, y, z, n, colour, speed = 16, size = 3.2, life = 0.9, alpha) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, e = (Math.random() - 0.5) * 2;
    st.particles.push({ x, y, z, vx: Math.cos(a) * speed * Math.random(), vy: e * speed * 0.7 + 4,
      vz: Math.sin(a) * speed * Math.random(), life: life * (0.5 + Math.random()), maxLife: life,
      colour, size: size * (0.6 + Math.random()), alpha });
  }
}

function startSortie(idx) {
  st.sortie = SORTIES[idx];
  st.objectives = buildObjectives(st.sortie, SEED);
  st.plane = newPlane(st.refits);
  if (st.sortie.fuel !== 100) { st.plane.fuel *= st.sortie.fuel / 100; st.plane.fuelMax = st.plane.fuel; }
  st.plane.x = riverCenter(0); st.plane.y = 168; st.plane.z = -40;
  st.score = 0; st.combo = 1; st.nextRing = 0; st.nextTarget = 0;
  st.crates = []; st.particles = []; st.popups = [];
  st.cratesLeft = st.objectives.targets.length + 3;
  st.dropCooldown = 0; st.shake = 0; st.elapsed = 0;
  st.mode = 'flying'; st.paused = false; st.help = false;
  say(`Sortie ${idx + 1} — ${st.sortie.name}`, st.sortie.brief, 3.6);
  updateObjective();
  statusEl.textContent = st.objectiveText;
}

function updateObjective() {
  const o = st.objectives, s = st.sortie;
  if (s.kind === 'rings') {
    const done = o.rings.filter(r => r.done).length;
    st.objectiveText = `✦ Thread the aurora rings — ${done}/${o.rings.length}`;
    const r = o.rings[st.nextRing];
    st.targetPoint = r ? { x: r.x, y: r.y, z: r.z } : null;
  } else if (s.kind === 'drops') {
    const done = o.targets.filter(t => t.done).length;
    st.objectiveText = `✦ Drop lantern crates on the village pads — ${done}/${o.targets.length}`;
    const t = o.targets[st.nextTarget];
    st.targetPoint = t ? { x: t.x, y: t.y + 14, z: t.z } : null;
  } else {
    const r = o.rings[st.nextRing];
    if (r) {
      st.objectiveText = `✦ Rings ${o.rings.filter(x => x.done).length}/3 — then land on the lit runway`;
      st.targetPoint = { x: r.x, y: r.y, z: r.z };
    } else {
      st.objectiveText = '✦ Land on the lit runway — line up, ~75 kt, gentle descent';
      st.targetPoint = { x: RUNWAY.x, y: RUNWAY.y + 6, z: RUNWAY.z0 + 220 };
    }
  }
}

function completeSortie(extraNote) {
  const p = st.plane;
  const bonus = Math.round(p.fuel * 2 + p.hull * 2);
  st.score += bonus;
  const medal = medalFor(st.score, st.sortie.par);
  const idx = st.sortie.id;
  if (st.sortieScores[idx] == null || st.score > st.sortieScores[idx]) st.sortieScores[idx] = st.score;
  const rank = m => ({ GOLD: 3, SILVER: 2, BRONZE: 1 })[m] || 0;
  if (rank(medal) > rank(st.medals[idx])) st.medals[idx] = medal;
  st.campaignScore = st.sortieScores.reduce((a, b) => a + (b || 0), 0);
  st.lastResult = { medal, score: st.score, bonus, note: extraNote };
  sfx.fanfare();
  if (idx >= 2) {
    st.grade = st.campaignScore >= 5600 ? 'S' : st.campaignScore >= 4600 ? 'A' : st.campaignScore >= 3600 ? 'B' : 'C';
    if (st.campaignScore > st.best) { st.best = st.campaignScore; localStorage.setItem('cinderwing-best', String(st.best)); }
    st.mode = 'victory';
  } else st.mode = 'refit';
}

function failSortie(title, cause) {
  const o = st.objectives;
  const progress = st.sortie.kind === 'drops'
    ? `${o.targets.filter(t => t.done).length}/${o.targets.length} pads lit`
    : `${o.rings.filter(r => r.done).length}/${o.rings.length} rings threaded`;
  st.debrief = { title, cause, rows: [
    ['Sortie', `${st.sortie.id + 1} — ${st.sortie.name}`],
    ['Progress', progress],
    ['Score', st.score.toLocaleString('en-US')],
    ['Hull / Fuel', `${Math.max(0, Math.round(st.plane.hull))}% / ${Math.max(0, Math.round(st.plane.fuel))}`],
  ] };
  st.mode = 'debrief';
  sfx.thud();
}

function dropCrate() {
  if (st.cratesLeft <= 0 || st.dropCooldown > 0) { if (st.cratesLeft <= 0) say('No crates left!', '', 1.4); return; }
  const p = st.plane;
  st.cratesLeft--; st.dropCooldown = 0.85;
  st.crates.push({ x: p.x, y: p.y - 4, z: p.z, vx: Math.sin(p.heading) * p.speed * 0.92,
                   vy: p.vy * 0.4, vz: Math.cos(p.heading) * p.speed * 0.92, age: 0 });
  sfx.drop();
}

function updateFlying(dt) {
  const p = st.plane, o = st.objectives;
  st.elapsed += dt;
  const controls = readControls(st.mouseSteer);
  if (st.sortie.kind === 'drops') controls.boost = false;
  const windDir = st.sortie.id === 1 ? 1 : -1;
  const env = { windX: windDir * st.sortie.wind, windZ: -2, gust: st.sortie.gust, time: st.time };
  const prevZ = p.z, prevX = p.x, prevY = p.y;
  const res = stepFlight(p, controls, env, st.refits, dt);
  st.boosting = res.boosting; st.windNow = p.windXNow;
  st.dropCooldown = Math.max(0, st.dropCooldown - dt);
  st.comboFlash = Math.max(0, st.comboFlash - dt * 2.4);
  st.shake = Math.max(0, st.shake - dt * 2.2);
  if (p.stalled && st.time > st.stallBeepAt) { sfx.stall(); st.stallBeepAt = st.time + 0.85; }

  const ring = o.rings[st.nextRing];
  if (ring && prevZ < ring.z && p.z >= ring.z) {
    const t = (ring.z - prevZ) / Math.max(0.001, p.z - prevZ);
    const cx = prevX + (p.x - prevX) * t, cy = prevY + (p.y - prevY) * t;
    const radial = Math.hypot(cx - ring.x, cy - ring.y);
    if (radial <= ring.r) {
      ring.done = true;
      const centreBonus = radial < ring.r * 0.34;
      const pts = Math.round((centreBonus ? 320 : 200) * st.combo);
      st.score += pts;
      popup(`+${pts}${centreBonus ? '  CENTRE!' : ''}`, W / 2, 300, centreBonus ? '#ffc857' : '#fff3d6');
      burst(ring.x, ring.y, ring.z, 42, centreBonus ? '#ffd98a' : '#9fe8ff', 20, 3.4, 1.0);
      sfx.chime(st.combo);
      st.combo = Math.min(8, st.combo + 1); st.comboFlash = 1;
      if (centreBonus) say('Dead centre!', `Combo ×${st.combo}`, 1.5);
    } else {
      ring.missed = true; st.combo = 1;
      popup('MISSED', W / 2, 300, '#ff9d7a'); sfx.scrape();
    }
    st.nextRing++;
    updateObjective();
    if (st.sortie.kind === 'rings' && st.nextRing >= o.rings.length) { completeSortie(); return; }
  }
  for (const lt of o.letters) {
    if (!lt.got && Math.hypot(lt.x - p.x, lt.y - p.y, lt.z - p.z) < 21) {
      lt.got = true; st.score += 150; p.fuel = Math.min(p.fuelMax, p.fuel + 9);
      popup('+150  ✉ +fuel', W / 2, 348, '#ffe9a8');
      burst(lt.x, lt.y, lt.z, 26, '#ffd98a', 13, 3, 0.8);
      sfx.letter();
    }
  }
  for (const b of o.birds) {
    if (b.hit) continue;
    b.x += b.vx * dt;
    if (Math.abs(b.x - riverCenter(b.z)) > 460) b.vx *= -1;
    if (Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z) < 16) {
      b.hit = true;
      const dealt = damage(p, 13, st.refits);
      st.shake = 1; st.combo = 1;
      popup(`BIRD STRIKE −${Math.round(dealt)} hull`, W / 2, 300, '#ff9d7a');
      burst(p.x, p.y, p.z, 30, '#e8ecf8', 12, 3.6, 1.1);
      sfx.scrape();
      if (p.hull <= 0) { failSortie('DOWN IN THE CANYON', 'A bird strike finished what the canyon started. The mail — and the plane — came down among the pines.'); return; }
    }
  }
  for (let i = st.crates.length - 1; i >= 0; i--) {
    const cr = st.crates[i]; cr.age += dt;
    const chute = cr.age > 0.55;
    cr.vy += ((chute ? -11.5 : -34) - cr.vy) * Math.min(1, dt * (chute ? 2.2 : 0.6));
    const dragK = Math.min(1, dt * (chute ? 0.85 : 0.12));
    cr.vx += (st.windNow - cr.vx) * dragK;
    cr.vz += (-2 - cr.vz) * dragK * 0.7;
    cr.x += cr.vx * dt; cr.y += cr.vy * dt; cr.z += cr.vz * dt;
    const g = groundHeight(cr.x, cr.z);
    if (cr.y <= g + 1.5) {
      st.crates.splice(i, 1);
      let bestT = null, bestD = 1e9;
      for (const tg of o.targets) if (!tg.done) {
        const d = Math.hypot(cr.x - tg.x, cr.z - tg.z);
        if (d < bestD) { bestD = d; bestT = tg; }
      }
      if (bestT && bestD <= bestT.r * 1.45) {
        bestT.done = true;
        const pts = Math.round(240 + 360 * Math.max(0, 1 - bestD / (bestT.r * 1.45)));
        st.score += pts;
        popup(`+${pts}  PAD LIT!`, W / 2, 300, '#ffc857');
        burst(cr.x, g + 8, cr.z, 46, '#ffb45e', 17, 3.6, 1.2);
        sfx.chime(3);
        while (o.targets[st.nextTarget] && o.targets[st.nextTarget].done) st.nextTarget++;
        updateObjective();
        if (o.targets.every(t => t.done)) { completeSortie(); return; }
      } else {
        popup(isWater(cr.x, cr.z) ? 'SPLASH — in the river' : 'Off target', W / 2, 300, '#ff9d7a');
        burst(cr.x, g + 4, cr.z, 20, isWater(cr.x, cr.z) ? '#7fe3dd' : '#d9e2f6', 10, 3.2, 0.8);
        sfx.splash();
      }
      if (st.sortie.kind === 'drops' && st.cratesLeft <= 0 && st.crates.length === 0
          && !o.targets.every(t => t.done)) {
        const done = o.targets.filter(t => t.done).length;
        if (done >= 3) completeSortie();
        else failSortie('OUT OF CRATES', `Only ${done} of ${o.targets.length} village pads were lit and the cargo hold is empty. Lead the drop further upwind next time.`);
        return;
      }
    }
  }
  if (Math.random() < dt * 0.55) {
    const cz = p.z + 900 + Math.random() * 900;
    st.particles.push({ x: riverCenter(cz) + (Math.random() - 0.5) * 700, y: 210 + Math.random() * 130, z: cz,
      vx: st.windNow * 0.4, vy: 0, vz: -4, life: 26, maxLife: 26, colour: '#e6ebfa', size: 190 + Math.random() * 160, alpha: 0.055 });
  }
  const g = groundHeight(p.x, p.z);
  if (p.y <= g + 3) {
    const onRunway = Math.abs(p.x - RUNWAY.x) <= RUNWAY.halfW && p.z >= RUNWAY.z0 - 10 && p.z <= RUNWAY.z1;
    if (st.sortie.kind === 'landing' && onRunway) {
      if (p.vy < -10.5 || p.speed > 80 || Math.abs(wrapAngle(p.heading)) > 0.65) {
        burst(p.x, p.y, p.z, 60, '#ffb45e', 22, 4, 1.3);
        failSortie('HARD ARRIVAL', p.vy < -10.5 ? 'You drove her into the runway far too steeply. Flare earlier and let the speed bleed off.'
          : p.speed > 80 ? 'Far too fast at touchdown — the runway ran out before the speed did.'
          : 'You touched down sideways to the runway. Line up on the centreline lights first.');
        return;
      }
      const grade = gradeLanding(p, RUNWAY);
      st.score += grade.total;
      burst(p.x, p.y + 2, p.z, 40, '#d9e2f6', 14, 4.2, 1.1);
      say(grade.word + '!', `Touchdown graded ${grade.total}/1000`, 3);
      completeSortie(grade.word);
      return;
    }
    burst(p.x, p.y, p.z, 55, isWater(p.x, p.z) ? '#7fe3dd' : '#ffb45e', 20, 4, 1.3);
    if (isWater(p.x, p.z)) failSortie('DITCHED IN THE RIVER', 'The teal river is beautiful and entirely unforgiving. Keep some altitude in hand over the water.');
    else if (p.fuel <= 0) failSortie('OUT OF FUEL', 'The tank ran dry short of home and the canyon floor did the rest. Golden letters carry spare fuel.');
    else failSortie('INTO THE CANYON WALL', 'Snow, rock and a mail plane do not mix. Watch the altimeter and give the walls a wider berth.');
    return;
  }
  if (p.hull <= 0) { failSortie('DOWN IN THE CANYON', 'Too many strikes — the hull gave up over the pines.'); return; }
  if (p.z > 6520 && st.sortie.kind !== 'landing') {
    if (st.sortie.kind === 'drops' && o.targets.filter(t => t.done).length >= 3) completeSortie();
    else if (st.sortie.kind === 'rings') completeSortie();
    else failSortie('PAST THE LAST VILLAGE', 'The canyon ran out before the job was done.');
    return;
  }
  if (p.z > 6800 && st.sortie.kind === 'landing') {
    failSortie('OVERSHOT THE FIELD', 'You sailed past the lit runway into the dark end of the canyon. Turn back earlier and descend sooner.');
  }
}

function updateAmbient(dt) {
  const p = st.plane;
  p.z += 46 * dt;
  p.x = riverCenter(p.z) + Math.sin(st.time * 0.35) * 60;
  p.y = 168 + Math.sin(st.time * 0.5) * 22;
  p.heading = Math.atan2(Math.cos(st.time * 0.35) * 21, 46) * 0.8;
  p.bank = Math.sin(st.time * 0.35 + 0.6) * 0.34;
  p.pitch = Math.cos(st.time * 0.5) * 0.05;
  p.prop += dt * 34; p.speed = 54; p.throttle = 0.72;
  if (p.z > 5200) p.z = 60;
  if (Math.random() < dt * 0.5) {
    const cz = p.z + 1000 + Math.random() * 800;
    st.particles.push({ x: riverCenter(cz) + (Math.random() - 0.5) * 700, y: 220 + Math.random() * 120, z: cz,
      vx: 2, vy: 0, vz: -4, life: 24, maxLife: 24, colour: '#e6ebfa', size: 200 + Math.random() * 150, alpha: 0.055 });
  }
}

function updateParticles(dt) {
  for (let i = st.particles.length - 1; i >= 0; i--) {
    const pt = st.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) { st.particles.splice(i, 1); continue; }
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt;
    if (pt.alpha == null) pt.vy -= 9 * dt;
  }
  for (let i = st.popups.length - 1; i >= 0; i--) {
    st.popups[i].life -= dt;
    if (st.popups[i].life <= 0) st.popups.splice(i, 1);
  }
}

function nextUnfinished() {
  const i = st.sortieScores.findIndex(s => s == null);
  return i < 0 ? 0 : i;
}
function handlePress(code) {
  initAudio();
  if (code === 'KeyM') { st.muted = !isMuted(); setMuted(st.muted); return; }
  if (code === 'KeyH') { st.help = !st.help; return; }
  if (st.help && code === 'Escape') { st.help = false; return; }
  if (code === 'KeyT') { st.mouseSteer = !st.mouseSteer; say(st.mouseSteer ? 'Mouse steering ON' : 'Mouse steering OFF', '', 1.2); return; }
  if (st.mode === 'title') {
    if (code === 'Enter' || code === 'Space') startSortie(nextUnfinished());
    if (code === 'Digit1') startSortie(0);
    if (code === 'Digit2') startSortie(1);
    if (code === 'Digit3') startSortie(2);
  } else if (st.mode === 'flying') {
    if (code === 'KeyP' || code === 'Escape') st.paused = !st.paused;
    if (code === 'KeyR') startSortie(st.sortie.id);
    if (code === 'Space' && st.sortie.kind === 'drops' && !st.paused) dropCrate();
  } else if (st.mode === 'debrief') {
    if (code === 'KeyR' || code === 'Enter') startSortie(st.sortie.id);
    if (code === 'Escape') { st.mode = 'title'; st.plane.z = 200; }
  } else if (st.mode === 'victory') {
    if (code === 'Enter' || code === 'Space') {
      st.medals = [null, null, null]; st.sortieScores = [null, null, null];
      st.campaignScore = 0; st.refits = {}; st.mode = 'title';
    }
  } else if (st.mode === 'refit') {
    const n = { Digit1: 0, Digit2: 1, Digit3: 2 }[code];
    if (n != null && !st.refits[REFITS[n].id]) chooseRefit(REFITS[n].id);
  }
}
function chooseRefit(id) {
  st.refits[id] = true; sfx.click();
  startSortie(Math.min(2, st.sortie.id + 1));
}
initInput(canvas, handlePress);
canvas.addEventListener('pointerdown', e => {
  initAudio();
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
  if (st.mode === 'title') {
    for (const card of titleCards())
      if (x > card.x && x < card.x + card.w && y > card.y && y < card.y + card.h) { sfx.click(); startSortie(card.sortie.id); return; }
  } else if (st.mode === 'refit') {
    for (const card of refitCards())
      if (!st.refits[card.refit.id] && x > card.x && x < card.x + card.w && y > card.y && y < card.y + card.h) { chooseRefit(card.refit.id); return; }
  } else if (st.mode === 'victory') handlePress('Enter');
  else if (st.mode === 'debrief') startSortie(st.sortie.id);
});

// Deterministic screenshot poses: ?shot=flight|title|landing|victory
function setupShot(name) {
  st.time = 14.2;
  if (name === 'title') {
    st.mode = 'title';
    st.campaignScore = 0;
    Object.assign(st.plane, { x: riverCenter(1150) - 20, y: 172, z: 1150, heading: 0.05, bank: 0.30, pitch: 0.02, speed: 54, throttle: 0.72, prop: 2.1 });
    st.objectives = buildObjectives(SORTIES[0], SEED); st.nextRing = 2;
    st.objectives.rings[0].done = st.objectives.rings[1].done = true;
  } else if (name === 'flight') {
    startSortie(0);
    const ring = st.objectives.rings[2];
    st.objectives.rings[0].done = st.objectives.rings[1].done = true;
    st.nextRing = 2; st.combo = 4; st.score = 2450; st.campaignScore = 0;
    Object.assign(st.plane, { x: ring.x - 40, y: ring.y - 4, z: ring.z - 210, heading: 0.13, bank: 0.40, pitch: 0.03,
      speed: 57, throttle: 0.8, fuel: 78, hull: 94, prop: 1.2 });
    st.centreMsg = ''; st.centreMsgUntil = 0; st.windNow = 3;
    popup('+1280  CENTRE!', W / 2, 246, '#ffc857');
    for (let i = 0; i < 6; i++) {
      const cz = ring.z + 500 + i * 420;
      st.particles.push({ x: riverCenter(cz) + (i % 2 ? 260 : -300), y: 235 + (i % 3) * 34, z: cz,
        vx: 0, vy: 0, vz: 0, life: 99, maxLife: 99, colour: '#e6ebfa', size: 230, alpha: 0.055 });
    }
    updateObjective();
  } else if (name === 'landing') {
    startSortie(2);
    st.objectives.rings.forEach(r => { r.done = true; });
    st.nextRing = 3; st.score = 1980; st.combo = 3;
    Object.assign(st.plane, { x: RUNWAY.x - 98, y: 118, z: RUNWAY.z0 - 310, heading: 0.12, bank: -0.24, pitch: -0.045,
      speed: 43, throttle: 0.34, fuel: 41, hull: 88, prop: 0.7, vy: -3.4 });
    st.centreMsg = ''; st.centreMsgUntil = 0;
    st.windNow = -12;
    updateObjective();
  } else if (name === 'victory') {
    st.mode = 'victory';
    st.sortieScores = [2310, 2145, 2620];
    st.medals = ['GOLD', 'SILVER', 'GOLD'];
    st.campaignScore = 7075; st.grade = 'S'; st.best = 7075;
    Object.assign(st.plane, { x: riverCenter(2100) + 15, y: 178, z: 2100, heading: -0.04, bank: -0.26, pitch: 0.03, speed: 54, throttle: 0.72, prop: 2.8 });
    st.objectives = buildObjectives(SORTIES[0], SEED); st.nextRing = 4;
    st.objectives.rings.slice(0, 4).forEach(r => { r.done = true; });
  }
  st.cam = makeCamera(st.plane, 0, st.time);
}
if (SHOT) setupShot(SHOT);

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!st.shot) {
    if (!st.paused && !st.help) {
      st.time += dt;
      if (st.mode === 'flying') updateFlying(dt);
      else if (st.mode === 'title' || st.mode === 'victory' || st.mode === 'refit') updateAmbient(dt);
      updateParticles(dt);
    }
    st.hover = mouse.seen ? { x: mouse.x * W, y: mouse.y * H } : null;
    st.cam = makeCamera(st.plane, st.shake * 1.6, st.time);
    updateAudio(st.plane.throttle, st.plane.speed, st.mode === 'flying' && !st.paused);
  }
  drawScene(ctx, st);
  if (st.mode === 'flying' || st.mode === 'debrief') drawHUD(ctx, st);
  if (st.mode === 'title') drawTitle(ctx, st);
  if (st.mode === 'refit') drawRefit(ctx, st);
  if (st.mode === 'debrief') drawDebrief(ctx, st);
  if (st.mode === 'victory') drawVictory(ctx, st);
  if (st.paused && st.mode === 'flying') drawPause(ctx);
  if (st.help) drawHelp(ctx, st);
}
requestAnimationFrame(frame);
