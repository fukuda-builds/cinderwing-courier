// Canvas 2D pseudo-3D renderer: gradient dusk sky, animated aurora, layered peaks,
// shaded canyon quads, reflective river, pine forests, lantern villages, rings,
// runway, particles and the detailed chase-view mail plane.
import { W, H, FOCAL, PAL, clamp, lerp, smooth } from './config.js';
import { groundHeight, riverCenter, terrainColour, RUNWAY } from './world.js';
import { hash2 } from './random.js';

export function makeCamera(p, shake = 0, t = 0) {
  const h = p.heading, cp = p.pitch * 0.45 - 0.055;
  const fwd = [Math.sin(h) * Math.cos(cp), Math.sin(cp), Math.cos(h) * Math.cos(cp)];
  const right = [Math.cos(h), 0, -Math.sin(h)];
  const up = [fwd[1] * right[2] - fwd[2] * right[1], fwd[2] * right[0] - fwd[0] * right[2], fwd[0] * right[1] - fwd[1] * right[0]];
  const back = 47, lift = 15.5;
  return {
    pos: [p.x - Math.sin(h) * back + (shake ? Math.sin(t * 47) * shake : 0),
          p.y + lift + (shake ? Math.cos(t * 53) * shake * 0.7 : 0),
          p.z - Math.cos(h) * back],
    fwd, right, up, heading: h,
  };
}
export function project(cam, x, y, z) {
  const dx = x - cam.pos[0], dy = y - cam.pos[1], dz = z - cam.pos[2];
  const cz = dx * cam.fwd[0] + dy * cam.fwd[1] + dz * cam.fwd[2];
  if (cz < 3) return null;
  const cx = dx * cam.right[0] + dy * cam.right[1] + dz * cam.right[2];
  const cy = dx * cam.up[0] + dy * cam.up[1] + dz * cam.up[2];
  return { x: W / 2 + cx / cz * FOCAL, y: H * 0.53 - cy / cz * FOCAL, z: cz, s: FOCAL / cz };
}

function poly(ctx, pts, fill) {
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

function drawSky(ctx, st, cam) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, PAL.skyTop); g.addColorStop(0.30, PAL.skyMid);
  g.addColorStop(0.50, PAL.skyLow); g.addColorStop(0.60, PAL.horizon);
  g.addColorStop(0.72, '#6b4a63'); g.addColorStop(1, '#2c2748');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // stars fading toward the horizon
  for (const s of st.world.stars) {
    const tw = 0.55 + 0.45 * Math.sin(st.time * 1.7 + s.tw);
    ctx.globalAlpha = (1 - s.y / 0.62) * 0.9 * tw;
    ctx.fillStyle = '#eaf0ff';
    ctx.fillRect(((s.x - cam.heading * 0.06) % 1 + 1) % 1 * W, s.y * H, s.r, s.r);
  }
  ctx.globalAlpha = 1;
  // moon with halo
  const mx = W * 0.735 - Math.sin(cam.heading) * 60, my = H * 0.14;
  const halo = ctx.createRadialGradient(mx, my, 4, mx, my, 90);
  halo.addColorStop(0, 'rgba(240,244,255,0.5)'); halo.addColorStop(1, 'rgba(240,244,255,0)');
  ctx.fillStyle = halo; ctx.fillRect(mx - 90, my - 90, 180, 180);
  ctx.beginPath(); ctx.arc(mx, my, 25, 0, 6.29); ctx.fillStyle = '#eef1fb'; ctx.fill();
  ctx.beginPath(); ctx.arc(mx - 9, my - 5, 21, 0, 6.29); ctx.fillStyle = 'rgba(190,198,226,0.55)'; ctx.fill();
  ctx.beginPath(); ctx.arc(mx + 8, my + 9, 4.5, 0, 6.29); ctx.fillStyle = 'rgba(170,180,212,0.6)'; ctx.fill();
  ctx.beginPath(); ctx.arc(mx - 4, my + 13, 3, 0, 6.29); ctx.fill();
  // aurora ribbons
  for (let band = 0; band < 3; band++) {
    const baseY = H * (0.10 + band * 0.055), amp = 34 - band * 7;
    ctx.beginPath();
    for (let x = -40; x <= W + 40; x += 32) {
      const y = baseY + Math.sin(x * 0.0021 + st.time * 0.22 + band * 1.7) * amp
                      + Math.sin(x * 0.0053 - st.time * 0.13 + band) * 13;
      x === -40 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    for (let x = W + 40; x >= -40; x -= 32) {
      const y = baseY + 74 + band * 16 + Math.sin(x * 0.0021 + st.time * 0.22 + band * 1.7) * amp
                      + Math.sin(x * 0.007 + st.time * 0.3) * 17;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    const ag = ctx.createLinearGradient(0, baseY - 30, 0, baseY + 110);
    const cols = [['rgba(64,255,178,0.5)', 'rgba(64,255,178,0)'],
                  ['rgba(64,220,255,0.4)', 'rgba(64,220,255,0)'],
                  ['rgba(178,120,255,0.3)', 'rgba(178,120,255,0)']][band];
    ag.addColorStop(0, cols[0]); ag.addColorStop(1, cols[1]);
    ctx.fillStyle = ag; ctx.fill();
  }
  // far snow ranges, three parallax layers
  const layers = [['#3c4470', 0.012], ['#4b4a78', 0.03], ['#5d5686', 0.055]];
  st.world.peaks.forEach((pts, li) => {
    const off = -cam.heading * 260 * (li + 1) - cam.pos[2] * layers[li][1];
    ctx.beginPath(); ctx.moveTo(-60, H * 0.66);
    for (let i = 0; i < pts.length; i++) {
      const x = ((i / (pts.length - 1)) * (W + 240) + off % (W + 240) + W + 240) % (W + 240) - 120;
      ctx.lineTo(x, pts[i] * H + li * 26);
    }
    ctx.lineTo(W + 60, H * 0.66); ctx.closePath();
    ctx.fillStyle = layers[li][0]; ctx.globalAlpha = 0.55 + li * 0.16; ctx.fill(); ctx.globalAlpha = 1;
    // snow caps
    ctx.fillStyle = 'rgba(226,234,252,0.5)';
    for (let i = 1; i < pts.length - 1; i += 2) {
      const x = ((i / (pts.length - 1)) * (W + 240) + off % (W + 240) + W + 240) % (W + 240) - 120;
      const y = pts[i] * H + li * 26;
      ctx.beginPath(); ctx.moveTo(x - 17, y + 15); ctx.lineTo(x, y); ctx.lineTo(x + 17, y + 15);
      ctx.lineTo(x + 6, y + 10); ctx.lineTo(x, y + 14); ctx.lineTo(x - 7, y + 9); ctx.closePath(); ctx.fill();
    }
  });
}

function drawTerrain(ctx, st, cam) {
  const zStart = Math.floor((cam.pos[2] - 320) / 46) * 46;
  const quads = [];
  for (let zi = 0; zi < 66; zi++) {
    const z0 = zStart + zi * 46, z1 = z0 + 46;
    const rc = riverCenter((z0 + z1) / 2);
    for (let xi = -23; xi < 23; xi++) {
      const x0 = rc + xi * 54, x1 = x0 + 54;
      const h00 = groundHeight(x0, z0), h10 = groundHeight(x1, z0);
      const h01 = groundHeight(x0, z1), h11 = groundHeight(x1, z1);
      const p00 = project(cam, x0, h00, z0), p10 = project(cam, x1, h10, z0);
      const p01 = project(cam, x0, h01, z1), p11 = project(cam, x1, h11, z1);
      if (!p00 || !p10 || !p01 || !p11) continue;
      const cz = (p00.z + p11.z) / 2;
      if (cz > 2900) continue;
      if (Math.max(p00.x, p10.x, p01.x, p11.x) < -80 || Math.min(p00.x, p10.x, p01.x, p11.x) > W + 80) continue;
      if (Math.min(p00.y, p10.y, p01.y, p11.y) > H + 60) continue;
      const hAvg = (h00 + h10 + h01 + h11) / 4;
      const slope = (Math.abs(h10 - h00) + Math.abs(h01 - h00)) / 54;
      quads.push({ pts: [p00, p10, p11, p01], cz, col: terrainColour((x0 + x1) / 2, (z0 + z1) / 2, hAvg, slope, cz) });
    }
  }
  quads.sort((a, b) => b.cz - a.cz);
  for (const q of quads) {
    poly(ctx, q.pts, q.col);
    ctx.strokeStyle = q.col; ctx.lineWidth = 1.1; ctx.stroke(); // seal seams
  }
}

function drawRunway(ctx, st, cam) {
  const R = RUNWAY;
  const corners = [[R.x - R.halfW, R.z0], [R.x + R.halfW, R.z0], [R.x + R.halfW, R.z1], [R.x - R.halfW, R.z1]]
    .map(([x, z]) => project(cam, x, R.y + 0.4, z));
  if (corners.some(c => !c)) return;
  poly(ctx, corners, '#2c2f42');
  // centreline dashes and threshold piano keys
  ctx.fillStyle = '#f4ecd8';
  for (let z = R.z0 + 40; z < R.z1 - 30; z += 62) {
    const a = project(cam, R.x - 1.1, R.y + 0.6, z), b = project(cam, R.x + 1.1, R.y + 0.6, z);
    const c = project(cam, R.x + 1.1, R.y + 0.6, z + 30), d = project(cam, R.x - 1.1, R.y + 0.6, z + 30);
    if (a && b && c && d) poly(ctx, [a, b, c, d], 'rgba(244,236,216,0.9)');
  }
  for (let i = -3; i <= 3; i++) {
    if (!i) continue;
    const x = R.x + i * 6.4;
    const a = project(cam, x - 1.6, R.y + 0.6, R.z0 + 8), b = project(cam, x + 1.6, R.y + 0.6, R.z0 + 8);
    const c = project(cam, x + 1.6, R.y + 0.6, R.z0 + 52), d = project(cam, x - 1.6, R.y + 0.6, R.z0 + 52);
    if (a && b && c && d) poly(ctx, [a, b, c, d], '#f4ecd8');
  }
  // edge lights, approach strobes, PAPI
  for (let z = R.z0 - 160; z <= R.z1; z += 58) {
    for (const sx of [-1, 1]) {
      const p = project(cam, R.x + sx * (R.halfW + 3), R.y + 1.6, z);
      if (!p || p.z > 2400) continue;
      const r = clamp(2.6 * p.s * 0.14, 1.2, 6);
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4);
      glow.addColorStop(0, 'rgba(255,205,110,0.95)'); glow.addColorStop(1, 'rgba(255,205,110,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(p.x, p.y, r * 4, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#ffe9b8'; ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.55, 0, 6.29); ctx.fill();
    }
  }
  const papiCols = ['#ff5040', '#ff5040', '#ffffff', '#ffffff'];
  papiCols.forEach((col, i) => {
    const p = project(cam, R.x - R.halfW - 14 - i * 5, R.y + 2, R.z0 + 130);
    if (!p) return;
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.x, p.y, clamp(3 * p.s * 0.14, 1.5, 6), 0, 6.29); ctx.fill();
  });
}

function glowDot(ctx, x, y, r, colour, alpha = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.4);
  g.addColorStop(0, colour); g.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.globalAlpha = alpha; ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r * 3.4, 0, 6.29); ctx.fill(); ctx.globalAlpha = 1;
}

function drawHouse(ctx, cam, hs, t) {
  const gy = groundHeight(hs.x, hs.z);
  const hw = hs.w / 2, hd = hs.d / 2;
  const c = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([dx, dz]) => project(cam, hs.x + dx, gy, hs.z + dz));
  const top = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([dx, dz]) => project(cam, hs.x + dx, gy + hs.h, hs.z + dz));
  if (c.some(p => !p) || top.some(p => !p)) return;
  const wallShade = ['#8a6a52', '#7d5f4c', '#96755a'][Math.floor(hs.seed) % 3];
  poly(ctx, [c[3], c[2], top[2], top[3]], wallShade);            // near wall
  poly(ctx, [c[1], c[2], top[2], top[1]], '#6b5140');            // side wall
  const ridgeL = project(cam, hs.x - hw - 1.5, gy + hs.h + hs.w * 0.34, hs.z);
  const ridgeR = project(cam, hs.x + hw + 1.5, gy + hs.h + hs.w * 0.34, hs.z);
  if (!ridgeL || !ridgeR) return;
  poly(ctx, [top[3], top[2], ridgeR, ridgeL], hs.roof);          // roof slope
  poly(ctx, [top[2], top[1], ridgeR], '#54383a');
  // snow on the roof ridge
  ctx.strokeStyle = 'rgba(235,242,255,0.9)'; ctx.lineWidth = clamp(2.2 * ridgeL.s * 0.12, 1, 5);
  ctx.beginPath(); ctx.moveTo(ridgeL.x, ridgeL.y); ctx.lineTo(ridgeR.x, ridgeR.y); ctx.stroke();
  // lit windows
  const s = c[3].s;
  for (let i = 0; i < 4; i++) {
    const wx = hs.x - hw + (i % 2 + 0.5) * hw, wy = gy + hs.h * (0.32 + Math.floor(i / 2) * 0.36);
    const p = project(cam, wx, wy, hs.z + hd + 0.3);
    if (!p) continue;
    const flick = 0.82 + 0.18 * Math.sin(t * 3 + hs.seed + i * 2.1);
    ctx.fillStyle = `rgba(255,${190 + Math.floor(40 * flick)},110,${0.95 * flick})`;
    const ww = clamp(2.4 * s * 0.12, 1, 7);
    ctx.fillRect(p.x - ww / 2, p.y - ww * 0.7, ww, ww * 1.4);
  }
  // chimney smoke
  const sm = project(cam, hs.x + hw * 0.5, gy + hs.h + hs.w * 0.42, hs.z);
  if (sm && sm.z < 1100) {
    for (let i = 0; i < 3; i++) {
      const ph = (t * 0.14 + hs.seed * 0.1 + i / 3) % 1;
      ctx.globalAlpha = 0.16 * (1 - ph);
      ctx.fillStyle = '#dfe6f5';
      ctx.beginPath(); ctx.arc(sm.x + ph * 26 * sm.s * 0.1, sm.y - ph * 34 * sm.s * 0.12, (3 + ph * 9) * sm.s * 0.1, 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function drawTree(ctx, cam, tr) {
  const base = project(cam, tr.x, tr.y, tr.z);
  if (!base || base.z > 1900) return;
  const hgt = 25 * tr.s * base.s * 0.16, wid = hgt * 0.42;
  if (hgt < 2.5) return;
  const cols = ['#12332b', '#173f33', '#1d4c3a'];
  for (let tier = 0; tier < 3; tier++) {
    const ty = base.y - hgt * (0.18 + tier * 0.27), tw = wid * (1 - tier * 0.26);
    ctx.beginPath();
    ctx.moveTo(base.x - tw, ty); ctx.lineTo(base.x, ty - hgt * 0.42); ctx.lineTo(base.x + tw, ty);
    ctx.closePath(); ctx.fillStyle = cols[Math.min(2, tier + (tr.tint > 0.6 ? 1 : 0))]; ctx.fill();
  }
  ctx.fillStyle = 'rgba(230,238,252,0.85)';
  ctx.beginPath(); ctx.moveTo(base.x - wid * 0.16, base.y - hgt * 0.9);
  ctx.lineTo(base.x, base.y - hgt * 1.02); ctx.lineTo(base.x + wid * 0.16, base.y - hgt * 0.9);
  ctx.closePath(); ctx.fill();
}

function drawRing(ctx, cam, ring, state, t) {
  const pts = [];
  for (let i = 0; i <= 44; i++) {
    const a = i / 44 * Math.PI * 2;
    const p = project(cam, ring.x + Math.cos(a) * ring.r, ring.y + Math.sin(a) * ring.r, ring.z);
    if (!p) return;
    pts.push(p);
  }
  const centre = project(cam, ring.x, ring.y, ring.z);
  const pulse = 1 + Math.sin(t * 3.2) * 0.08;
  const cols = state === 'next' ? ['rgba(255,200,87,0.30)', '#ffc857', '#fff3d6']
             : state === 'done' ? ['rgba(110,255,180,0.10)', 'rgba(110,255,180,0.55)', 'rgba(200,255,225,0.6)']
             : ['rgba(120,220,255,0.10)', 'rgba(120,220,255,0.6)', 'rgba(210,245,255,0.65)'];
  const lw = clamp(centre.s * 1.15, 2, 15) * pulse;
  for (const [i, col] of cols.entries()) {
    ctx.beginPath(); pts.forEach((p, j) => j ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.strokeStyle = col; ctx.lineWidth = lw * (i === 0 ? 2.6 : i === 1 ? 1 : 0.38);
    ctx.lineJoin = 'round'; ctx.stroke();
  }
  // orbiting sparkle beads + centre marker on the live ring
  if (state === 'next') {
    for (let i = 0; i < 8; i++) {
      const a = t * 1.6 + i * Math.PI / 4;
      const p = project(cam, ring.x + Math.cos(a) * ring.r, ring.y + Math.sin(a) * ring.r, ring.z);
      if (p) glowDot(ctx, p.x, p.y, clamp(3.4 * p.s * 0.14, 1.4, 6), 'rgba(255,214,120,0.9)');
    }
    ctx.strokeStyle = 'rgba(255,243,214,0.85)'; ctx.lineWidth = 1.6;
    const cr = clamp(centre.s * 2.2, 4, 18);
    ctx.beginPath(); ctx.arc(centre.x, centre.y, cr, 0, 6.29); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(centre.x - cr * 1.7, centre.y); ctx.lineTo(centre.x - cr * 0.5, centre.y);
    ctx.moveTo(centre.x + cr * 0.5, centre.y); ctx.lineTo(centre.x + cr * 1.7, centre.y);
    ctx.stroke();
    // beacon column so the next ring reads from far away
    const top = project(cam, ring.x, ring.y + 130, ring.z), bot = project(cam, ring.x, groundHeight(ring.x, ring.z), ring.z);
    if (top && bot) {
      const bg = ctx.createLinearGradient(0, top.y, 0, bot.y);
      bg.addColorStop(0, 'rgba(255,200,87,0)'); bg.addColorStop(0.5, 'rgba(255,200,87,0.20)'); bg.addColorStop(1, 'rgba(255,200,87,0)');
      ctx.fillStyle = bg;
      const bw = clamp(centre.s * 1.6, 2, 22);
      ctx.fillRect(centre.x - bw / 2, top.y, bw, bot.y - top.y);
    }
  }
}

function drawTarget(ctx, cam, tg, state, t) {
  const pts = [];
  for (let i = 0; i <= 36; i++) {
    const a = i / 36 * Math.PI * 2, x = tg.x + Math.cos(a) * tg.r, z = tg.z + Math.sin(a) * tg.r;
    const p = project(cam, x, groundHeight(x, z) + 1.2, z);
    if (!p) return; pts.push(p);
  }
  ctx.beginPath(); pts.forEach((p, j) => j ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.closePath();
  ctx.fillStyle = state === 'done' ? 'rgba(110,255,180,0.20)' : 'rgba(255,170,70,0.22)'; ctx.fill();
  ctx.strokeStyle = state === 'done' ? '#6effb4' : '#ffb45e'; ctx.lineWidth = 3; ctx.stroke();
  const c = project(cam, tg.x, tg.y + 2, tg.z);
  if (c) {
    glowDot(ctx, c.x, c.y, clamp(5 * c.s * 0.14, 2, 9), 'rgba(255,190,90,0.95)');
    // banner poles
    for (const sx of [-1, 1]) {
      const a = project(cam, tg.x + sx * tg.r * 0.8, tg.y, tg.z);
      const b = project(cam, tg.x + sx * tg.r * 0.8, tg.y + 17, tg.z);
      if (a && b) { ctx.strokeStyle = '#3a2c22'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.fillStyle = '#c63b3b'; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + 16 * b.s * 0.12 + Math.sin(t * 5) * 2, b.y + 4); ctx.lineTo(b.x, b.y + 9 * b.s * 0.12); ctx.closePath(); ctx.fill(); }
    }
  }
}

export function drawPlane(ctx, cx, cy, scale, bank, pitch, prop, t, throttle, boosting) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(-bank * 0.92);
  const S = scale;
  const bob = Math.sin(t * 2.1) * 2.2;
  ctx.translate(0, bob - pitch * 26 * S);
  // exhaust vapour + boost flame
  for (let i = 0; i < 7; i++) {
    const ph = (t * 1.9 + i / 7) % 1;
    ctx.globalAlpha = 0.20 * (1 - ph) * (0.4 + throttle);
    ctx.fillStyle = '#e8ecf8';
    ctx.beginPath(); ctx.arc((i % 2 ? -1 : 1) * (14 + ph * 30) * S, (30 + ph * 66) * S, (5 + ph * 17) * S, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (boosting) {
    const fl = ctx.createLinearGradient(0, 34 * S, 0, 120 * S);
    fl.addColorStop(0, 'rgba(140,230,255,0.85)'); fl.addColorStop(0.5, 'rgba(255,170,70,0.55)'); fl.addColorStop(1, 'rgba(255,120,50,0)');
    ctx.fillStyle = fl;
    ctx.beginPath(); ctx.moveTo(-11 * S, 34 * S); ctx.lineTo(0, (105 + Math.sin(t * 40) * 14) * S); ctx.lineTo(11 * S, 34 * S); ctx.closePath(); ctx.fill();
  }
  const wingY = -16 * S, span = 252 * S, tipY = wingY - 15 * S; // slight dihedral
  // tailplane
  const tailG = ctx.createLinearGradient(-86 * S, 0, 86 * S, 0);
  tailG.addColorStop(0, '#8e2f33'); tailG.addColorStop(0.5, '#c63b3b'); tailG.addColorStop(1, '#8e2f33');
  ctx.beginPath();
  ctx.moveTo(-88 * S, 52 * S); ctx.lineTo(-20 * S, 40 * S); ctx.lineTo(20 * S, 40 * S); ctx.lineTo(88 * S, 52 * S);
  ctx.lineTo(80 * S, 64 * S); ctx.lineTo(-80 * S, 64 * S); ctx.closePath();
  ctx.fillStyle = tailG; ctx.fill();
  ctx.strokeStyle = 'rgba(60,20,24,0.6)'; ctx.lineWidth = 1.4 * S; ctx.stroke();
  // main wing (high wing, cream over crimson, teal tips)
  const wingG = ctx.createLinearGradient(-span, 0, span, 0);
  wingG.addColorStop(0, '#a83238'); wingG.addColorStop(0.16, '#e8dcc0'); wingG.addColorStop(0.5, '#fff3d6');
  wingG.addColorStop(0.84, '#e8dcc0'); wingG.addColorStop(1, '#a83238');
  ctx.beginPath();
  ctx.moveTo(-span, tipY); ctx.quadraticCurveTo(-span * 0.55, wingY - 17 * S, -30 * S, wingY - 13 * S);
  ctx.lineTo(30 * S, wingY - 13 * S); ctx.quadraticCurveTo(span * 0.55, wingY - 17 * S, span, tipY);
  ctx.quadraticCurveTo(span * 0.6, wingY + 13 * S, 26 * S, wingY + 15 * S);
  ctx.lineTo(-26 * S, wingY + 15 * S); ctx.quadraticCurveTo(-span * 0.6, wingY + 13 * S, -span, tipY);
  ctx.closePath(); ctx.fillStyle = wingG; ctx.fill();
  ctx.strokeStyle = 'rgba(90,50,40,0.55)'; ctx.lineWidth = 1.6 * S; ctx.stroke();
  // wing ribs, aileron split, snow dusting, roundels
  ctx.strokeStyle = 'rgba(150,110,80,0.4)'; ctx.lineWidth = 1.1 * S;
  for (let i = -9; i <= 9; i++) {
    if (!i) continue;
    const x = i * 25 * S, yTop = wingY - 13 * S - Math.abs(i) * 0.5 * S;
    ctx.beginPath(); ctx.moveTo(x, yTop); ctx.lineTo(x * 1.01, wingY + 13 * S); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(90,50,40,0.5)';
  ctx.beginPath(); ctx.moveTo(-span * 0.92, wingY + 6 * S); ctx.quadraticCurveTo(0, wingY + 17 * S, span * 0.92, wingY + 6 * S); ctx.stroke();
  for (const sx of [-1, 1]) {
    ctx.beginPath(); ctx.arc(sx * span * 0.66, wingY - 2 * S, 17 * S, 0, 6.29);
    ctx.fillStyle = '#1b7f8c'; ctx.fill();
    ctx.beginPath(); ctx.arc(sx * span * 0.66, wingY - 2 * S, 10.5 * S, 0, 6.29); ctx.fillStyle = '#fff3d6'; ctx.fill();
    ctx.beginPath(); ctx.arc(sx * span * 0.66, wingY - 2 * S, 5 * S, 0, 6.29); ctx.fillStyle = '#c63b3b'; ctx.fill();
    ctx.fillStyle = 'rgba(240,246,255,0.75)';
    ctx.beginPath(); ctx.ellipse(sx * span * 0.4, wingY - 11 * S, 52 * S, 4.5 * S, sx * -0.03, 0, 6.29); ctx.fill();
  }
  // struts
  ctx.strokeStyle = '#5d4632'; ctx.lineWidth = 3.4 * S;
  for (const sx of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(sx * 17 * S, 26 * S); ctx.lineTo(sx * 118 * S, wingY + 8 * S); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx * 17 * S, 26 * S); ctx.lineTo(sx * 74 * S, wingY + 10 * S); ctx.stroke();
  }
  // fuselage, tapered toward the tail, crimson cheatline
  const fusG = ctx.createLinearGradient(-30 * S, 0, 30 * S, 0);
  fusG.addColorStop(0, '#9c6a4a'); fusG.addColorStop(0.28, '#e9d9b8'); fusG.addColorStop(0.52, '#fff3d6');
  fusG.addColorStop(0.78, '#d9c49c'); fusG.addColorStop(1, '#8a5f42');
  ctx.beginPath();
  ctx.moveTo(-13 * S, -58 * S);
  ctx.quadraticCurveTo(-30 * S, -30 * S, -29 * S, 6 * S);
  ctx.quadraticCurveTo(-27 * S, 38 * S, -11 * S, 58 * S);
  ctx.lineTo(11 * S, 58 * S);
  ctx.quadraticCurveTo(27 * S, 38 * S, 29 * S, 6 * S);
  ctx.quadraticCurveTo(30 * S, -30 * S, 13 * S, -58 * S);
  ctx.quadraticCurveTo(0, -66 * S, -13 * S, -58 * S);
  ctx.closePath(); ctx.fillStyle = fusG; ctx.fill();
  ctx.strokeStyle = 'rgba(90,55,35,0.6)'; ctx.lineWidth = 1.5 * S; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-28.5 * S, 12 * S); ctx.quadraticCurveTo(0, 20 * S, 28.5 * S, 12 * S);
  ctx.lineTo(26 * S, 26 * S); ctx.quadraticCurveTo(0, 34 * S, -26 * S, 26 * S); ctx.closePath();
  ctx.fillStyle = '#c63b3b'; ctx.fill();
  ctx.fillStyle = '#1b7f8c'; ctx.fillRect(-27 * S, 27.5 * S, 54 * S, 3.4 * S);
  // side windows with warm cabin light
  for (const sx of [-1, 1]) for (let i = 0; i < 2; i++) {
    ctx.fillStyle = 'rgba(255,205,120,0.95)';
    ctx.beginPath(); ctx.ellipse(sx * (21 - i * 3) * S, (-2 + i * 15) * S, 4.6 * S, 6 * S, sx * 0.25, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(90,55,35,0.7)'; ctx.lineWidth = 1.2 * S; ctx.stroke();
  }
  // canopy with pilot silhouette
  const canG = ctx.createLinearGradient(0, -52 * S, 0, -8 * S);
  canG.addColorStop(0, 'rgba(190,230,255,0.95)'); canG.addColorStop(0.55, 'rgba(90,150,200,0.9)'); canG.addColorStop(1, 'rgba(40,70,120,0.95)');
  ctx.beginPath(); ctx.ellipse(0, -30 * S, 16.5 * S, 23 * S, 0, 0, 6.29); ctx.fillStyle = canG; ctx.fill();
  ctx.strokeStyle = '#6b4a30'; ctx.lineWidth = 2.2 * S; ctx.stroke();
  ctx.fillStyle = '#7a4a2e';
  ctx.beginPath(); ctx.arc(0, -34 * S, 5.6 * S, 0, 6.29); ctx.fill();                 // leather helmet
  ctx.fillStyle = '#e8b48c'; ctx.beginPath(); ctx.arc(0, -30.5 * S, 3.6 * S, 0, 6.29); ctx.fill(); // face
  ctx.fillStyle = '#27586b';
  ctx.beginPath(); ctx.ellipse(0, -18 * S, 8.5 * S, 7 * S, 0, 0, 6.29); ctx.fill();  // jacket shoulders
  ctx.strokeStyle = 'rgba(255,243,214,0.9)'; ctx.lineWidth = 2.6 * S;               // scarf streaming
  ctx.beginPath(); ctx.moveTo(4 * S, -27 * S);
  ctx.quadraticCurveTo(16 * S, -20 * S + Math.sin(t * 9) * 3 * S, 24 * S, -8 * S + Math.sin(t * 11) * 4 * S); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2 * S;                // canopy glint
  ctx.beginPath(); ctx.ellipse(-5 * S, -38 * S, 6 * S, 11 * S, 0.35, 3.4, 5.6); ctx.stroke();
  // vertical fin with registration
  ctx.beginPath();
  ctx.moveTo(-4 * S, 34 * S); ctx.quadraticCurveTo(-3 * S, 8 * S, 2 * S, 2 * S);
  ctx.quadraticCurveTo(13 * S, 10 * S, 14 * S, 34 * S); ctx.lineTo(12 * S, 56 * S); ctx.lineTo(-3 * S, 56 * S);
  ctx.closePath();
  const finG = ctx.createLinearGradient(0, 0, 0, 56 * S);
  finG.addColorStop(0, '#e0524d'); finG.addColorStop(1, '#9c2f33');
  ctx.fillStyle = finG; ctx.fill(); ctx.strokeStyle = 'rgba(60,20,24,0.6)'; ctx.lineWidth = 1.3 * S; ctx.stroke();
  ctx.save(); ctx.translate(5.5 * S, 40 * S); ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#fff3d6'; ctx.font = `bold ${10.5 * S}px Georgia, serif`; ctx.textAlign = 'center';
  ctx.fillText('CW-7', 0, 3.5 * S); ctx.restore();
  // glowing lantern cargo pod slung under the fuselage
  glowDot(ctx, 0, 44 * S, 13 * S, 'rgba(255,176,72,0.85)');
  ctx.beginPath(); ctx.ellipse(0, 44 * S, 10 * S, 12.5 * S, 0, 0, 6.29);
  const podG = ctx.createRadialGradient(-3 * S, 39 * S, 1, 0, 44 * S, 14 * S);
  podG.addColorStop(0, '#fff0c0'); podG.addColorStop(0.6, '#ffb45e'); podG.addColorStop(1, '#d97b2e');
  ctx.fillStyle = podG; ctx.fill(); ctx.strokeStyle = 'rgba(120,60,20,0.7)'; ctx.lineWidth = 1.2 * S; ctx.stroke();
  ctx.strokeStyle = 'rgba(120,60,20,0.45)';
  for (const dx of [-6, 0, 6]) { ctx.beginPath(); ctx.ellipse(dx * S, 44 * S, 3.4 * S, 12 * S, 0, 0, 6.29); ctx.stroke(); }
  // propeller blur disc at the nose, blades ghosting through
  ctx.save(); ctx.translate(0, -60 * S);
  ctx.beginPath(); ctx.ellipse(0, 0, 58 * S, 15 * S, 0, 0, 6.29);
  ctx.fillStyle = 'rgba(220,228,245,0.13)'; ctx.fill();
  ctx.strokeStyle = 'rgba(235,240,252,0.4)'; ctx.lineWidth = 2 * S; ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const a = prop + i * Math.PI * 2 / 3;
    ctx.strokeStyle = 'rgba(70,50,40,0.5)'; ctx.lineWidth = 5 * S; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 54 * S, Math.sin(a) * 13.5 * S); ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(0, 0, 6 * S, 0, 6.29); ctx.fillStyle = '#8a5f42'; ctx.fill();
  ctx.beginPath(); ctx.arc(-2 * S, -2 * S, 2.2 * S, 0, 6.29); ctx.fillStyle = '#e9d9b8'; ctx.fill();
  ctx.restore();
  // navigation lights: red port, green starboard, white tail strobe
  const strobe = (t % 1.1) < 0.07 ? 1 : 0.25;
  glowDot(ctx, -span, tipY, 6 * S, 'rgba(255,70,60,0.95)');
  glowDot(ctx, span, tipY, 6 * S, 'rgba(80,255,150,0.95)');
  glowDot(ctx, 0, 60 * S, 5 * S, `rgba(255,255,255,${strobe})`);
  ctx.fillStyle = '#ff5040'; ctx.beginPath(); ctx.arc(-span, tipY, 3.2 * S, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#50ff96'; ctx.beginPath(); ctx.arc(span, tipY, 3.2 * S, 0, 6.29); ctx.fill();
  ctx.restore();
}

export function drawScene(ctx, st) {
  const cam = st.cam;
  drawSky(ctx, st, cam);
  drawTerrain(ctx, st, cam);
  drawRunway(ctx, st, cam);
  // depth-sorted props
  const props = [];
  for (const tr of st.world.trees) { const dz = tr.z - cam.pos[2]; if (dz > -80 && dz < 1900) props.push({ z: tr.z, f: () => drawTree(ctx, cam, tr) }); }
  for (const hs of st.world.houses) { const dz = hs.z - cam.pos[2]; if (dz > -120 && dz < 2100) props.push({ z: hs.z, f: () => drawHouse(ctx, cam, hs, st.time) }); }
  for (const rk of st.world.rocks) {
    const dz = rk.z - cam.pos[2]; if (dz < -60 || dz > 1300) continue;
    props.push({ z: rk.z, f: () => {
      const p = project(cam, rk.x, rk.y, rk.z); if (!p) return;
      const s = rk.s * p.s * 0.16;
      ctx.beginPath(); ctx.moveTo(p.x - s, p.y); ctx.lineTo(p.x - s * 0.3, p.y - s * 0.9);
      ctx.lineTo(p.x + s * 0.55, p.y - s * 0.6); ctx.lineTo(p.x + s, p.y); ctx.closePath();
      ctx.fillStyle = '#5a5474'; ctx.fill();
      ctx.fillStyle = 'rgba(235,242,255,0.8)';
      ctx.beginPath(); ctx.moveTo(p.x - s * 0.3, p.y - s * 0.9); ctx.lineTo(p.x + s * 0.55, p.y - s * 0.6);
      ctx.lineTo(p.x + s * 0.1, p.y - s * 0.55); ctx.closePath(); ctx.fill();
    } });
  }
  props.sort((a, b) => b.z - a.z);
  for (const pr of props) pr.f();
  // village lantern strings
  for (const ln of st.world.lanterns) {
    const dz = ln.z - cam.pos[2]; if (dz < -60 || dz > 1700) continue;
    const p = project(cam, ln.x, ln.y + Math.sin(st.time * 1.4 + ln.z * 0.05) * 0.8, ln.z);
    if (!p) continue;
    const cols = ['rgba(255,176,72,0.95)', 'rgba(255,110,90,0.95)', 'rgba(120,230,210,0.95)', 'rgba(255,220,130,0.95)'];
    glowDot(ctx, p.x, p.y, clamp(3.6 * p.s * 0.14, 1.3, 6), cols[Math.floor(ln.hue * 4) % 4]);
  }
  // objectives
  const obj = st.objectives;
  obj.targets.forEach((tg, i) => drawTarget(ctx, cam, tg, tg.done ? 'done' : i === st.nextTarget ? 'next' : 'later', st.time));
  obj.rings.forEach((ring, i) => { if (ring.z - cam.pos[2] > -160) drawRing(ctx, cam, ring, ring.done ? 'done' : i === st.nextRing ? 'next' : 'later', st.time); });
  // golden letters
  for (const lt of obj.letters) {
    if (lt.got || lt.z - cam.pos[2] < -80 || lt.z - cam.pos[2] > 1800) continue;
    const p = project(cam, lt.x, lt.y + Math.sin(st.time * 2 + lt.spin) * 2.4, lt.z);
    if (!p) continue;
    const s = clamp(p.s * 0.16, 0.25, 2.4);
    glowDot(ctx, p.x, p.y, 9 * s, 'rgba(255,205,90,0.9)');
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.sin(st.time * 1.8 + lt.spin) * 0.35);
    ctx.fillStyle = '#ffe9a8'; ctx.strokeStyle = '#b97e1e'; ctx.lineWidth = 1.4 * s;
    ctx.fillRect(-11 * s, -7.5 * s, 22 * s, 15 * s); ctx.strokeRect(-11 * s, -7.5 * s, 22 * s, 15 * s);
    ctx.beginPath(); ctx.moveTo(-11 * s, -7.5 * s); ctx.lineTo(0, 2 * s); ctx.lineTo(11 * s, -7.5 * s); ctx.stroke();
    ctx.fillStyle = '#c63b3b'; ctx.beginPath(); ctx.arc(0, 2.5 * s, 3 * s, 0, 6.29); ctx.fill();
    ctx.restore();
  }
  // birds
  for (const b of obj.birds) {
    if (b.hit) continue;
    for (let i = 0; i < 5; i++) {
      const bx = b.x + (i - 2) * 9, by = b.y + Math.abs(i - 2) * -2.5 + Math.sin(st.time * 3 + b.phase + i) * 1.6, bz = b.z + Math.abs(i - 2) * 7;
      const p = project(cam, bx, by, bz); if (!p || p.z > 1500) continue;
      const s = clamp(p.s * 0.16, 0.2, 2), flap = Math.sin(st.time * 11 + b.phase + i * 0.7) * 5 * s;
      ctx.strokeStyle = 'rgba(28,26,48,0.92)'; ctx.lineWidth = 2.2 * s; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x - 8 * s, p.y - flap); ctx.quadraticCurveTo(p.x, p.y + 2.5 * s, p.x + 8 * s, p.y - flap); ctx.stroke();
      ctx.fillStyle = '#2c2a4a'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 3.4 * s, 1.9 * s, 0, 0, 6.29); ctx.fill();
    }
  }
  // falling lantern crates
  for (const cr of st.crates) {
    const p = project(cam, cr.x, cr.y, cr.z); if (!p) continue;
    const s = clamp(p.s * 0.16, 0.3, 2.6);
    glowDot(ctx, p.x, p.y, 10 * s, 'rgba(255,176,72,0.95)');
    ctx.strokeStyle = 'rgba(255,243,214,0.85)'; ctx.lineWidth = 1.3 * s;
    for (const dx of [-13, 0, 13]) { ctx.beginPath(); ctx.moveTo(p.x + dx * s, p.y - 20 * s); ctx.lineTo(p.x, p.y - 4 * s); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(p.x, p.y - 20 * s, 14 * s, Math.PI, 0); ctx.closePath();
    ctx.fillStyle = '#c63b3b'; ctx.fill();
    ctx.beginPath(); ctx.arc(p.x, p.y - 20 * s, 14 * s, Math.PI * 1.25, Math.PI * 1.75); ctx.lineTo(p.x, p.y - 20 * s); ctx.closePath();
    ctx.fillStyle = '#fff3d6'; ctx.fill();
    ctx.fillStyle = '#8a5a2e'; ctx.fillRect(p.x - 6 * s, p.y - 4 * s, 12 * s, 10 * s);
    ctx.strokeStyle = '#5d3c1c'; ctx.strokeRect(p.x - 6 * s, p.y - 4 * s, 12 * s, 10 * s);
  }
  // world particles (sparks, feathers, snow bursts, landing dust)
  for (const pt of st.particles) {
    const p = project(cam, pt.x, pt.y, pt.z); if (!p) continue;
    ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1) * (pt.alpha ?? 0.95);
    ctx.fillStyle = pt.colour;
    ctx.beginPath(); ctx.arc(p.x, p.y, clamp(pt.size * p.s * 0.16, 0.8, 70), 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // the plane, large in frame
  if (st.showPlane !== false) {
    const px = W / 2 - st.plane.bank * 46;
    const py = (st.mode === 'victory' ? H * 0.875 : st.mode === 'title' ? H * 0.565 : H * 0.60) + st.plane.pitch * 30;
    drawPlane(ctx, px, py, st.mode === 'victory' ? 0.82 : 1.02, st.plane.bank, st.plane.pitch, st.plane.prop, st.time, st.plane.throttle, st.boosting);
  }
  // drifting snow in front of the camera
  ctx.fillStyle = 'rgba(240,246,255,0.8)';
  for (let i = 0; i < 90; i++) {
    const hx = hash2(i, 7), hy = hash2(i, 13);
    const x = ((hx + st.time * 0.012 * (0.5 + hx)) % 1) * W;
    const y = ((hy + st.time * 0.045 * (0.4 + hy)) % 1) * H;
    ctx.globalAlpha = 0.16 + hx * 0.4;
    ctx.beginPath(); ctx.arc(x, y, 0.8 + hx * 1.9, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // vignette
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.98);
  vg.addColorStop(0, 'rgba(6,8,26,0)'); vg.addColorStop(1, 'rgba(6,8,26,0.42)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}
