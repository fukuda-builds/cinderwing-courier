// HUD and screens: gauges, compass strip, minimap chart, objective banner,
// title / refit / debrief / victory / help overlays.
import { W, H, PAL, clamp, deg, wrapAngle } from './config.js';
import { riverCenter, RUNWAY } from './world.js';
import { SORTIES, REFITS } from './missions.js';
import { project } from './render.js';

const SANS = '"Segoe UI", system-ui, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';

export function panel(ctx, x, y, w, h, r = 14, fill = PAL.hudBg) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = PAL.hudLine; ctx.lineWidth = 1.4; ctx.stroke();
}
function text(ctx, str, x, y, size, colour = PAL.cream, align = 'left', font = SANS, weight = 600) {
  ctx.font = `${weight} ${size}px ${font}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = colour; ctx.fillText(str, x, y);
}
function bar(ctx, x, y, w, h, frac, colour, label, value) {
  text(ctx, label, x, y + h / 2, 12.5, '#cfd8f2');
  ctx.beginPath(); ctx.roundRect(x + 52, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
  ctx.beginPath(); ctx.roundRect(x + 52, y, Math.max(h, w * clamp(frac, 0, 1)), h, h / 2);
  ctx.fillStyle = colour; ctx.fill();
  text(ctx, value, x + 60 + w, y + h / 2, 12.5, PAL.cream);
}

function gauge(ctx, cx, cy, r, frac, label, value, unit, danger) {
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29);
  ctx.fillStyle = 'rgba(12,16,42,0.82)'; ctx.fill();
  ctx.strokeStyle = danger ? '#ff6a55' : PAL.hudLine; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r - 5, 0, 6.29);
  ctx.strokeStyle = 'rgba(255,243,214,0.22)'; ctx.lineWidth = 1; ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5;
    const r1 = r - (i % 5 === 0 ? 11 : 8);
    ctx.strokeStyle = i >= 9 ? '#ff8a70' : '#cfd8f2'; ctx.lineWidth = i % 5 === 0 ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.lineTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4)); ctx.stroke();
  }
  const na = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = danger ? '#ff6a55' : PAL.gold; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - Math.cos(na) * 7, cy - Math.sin(na) * 7);
  ctx.lineTo(cx + Math.cos(na) * (r - 13), cy + Math.sin(na) * (r - 13)); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 4.4, 0, 6.29); ctx.fillStyle = PAL.cream; ctx.fill();
  text(ctx, label, cx, cy + r * 0.52, 10.5, '#aebadd', 'center');
  text(ctx, value, cx, cy + r * 0.78, 15, PAL.cream, 'center', SANS, 800);
  if (unit) text(ctx, unit, cx, cy - r * 0.42, 9.5, '#8fa0cc', 'center');
}

function compass(ctx, headingDeg) {
  const cx = W / 2, y = 64, w = 430;
  panel(ctx, cx - w / 2, y - 17, w, 34, 17);
  const pxPerDeg = 3.4;
  ctx.save(); ctx.beginPath(); ctx.roundRect(cx - w / 2 + 4, y - 15, w - 8, 30, 15); ctx.clip();
  for (let d = -90; d <= 90; d += 5) {
    const hd = ((Math.round(headingDeg / 5) * 5 + d) % 360 + 360) % 360;
    const x = cx + (hd - headingDeg + (hd - headingDeg > 180 ? -360 : hd - headingDeg < -180 ? 360 : 0)) * pxPerDeg;
    if (x < cx - w / 2 + 8 || x > cx + w / 2 - 8) continue;
    const cardinal = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[hd];
    if (cardinal) text(ctx, cardinal, x, y, cardinal.length > 1 ? 13 : 16, hd === 0 ? PAL.gold : PAL.cream, 'center', SANS, 800);
    else if (hd % 30 === 0) text(ctx, String(hd / 10).padStart(2, '0'), x, y, 11.5, '#aebadd', 'center');
    else { ctx.fillStyle = 'rgba(207,216,242,0.6)'; ctx.fillRect(x - 0.7, y - 5, 1.4, 10); }
  }
  ctx.restore();
  ctx.fillStyle = PAL.gold;
  ctx.beginPath(); ctx.moveTo(cx - 7, y - 20); ctx.lineTo(cx + 7, y - 20); ctx.lineTo(cx, y - 11); ctx.closePath(); ctx.fill();
  ctx.fillRect(cx - 1, y - 12, 2, 24);
}

function minimap(ctx, st) {
  const x = W - 196, y = 96, w = 172, h = 238;
  panel(ctx, x, y, w, h, 14);
  text(ctx, 'CANYON CHART', x + w / 2, y + 17, 11, '#aebadd', 'center', SANS, 800);
  const mapX = wx => x + w / 2 + clamp(wx, -560, 560) / 560 * (w / 2 - 12);
  const mapY = wz => y + h - 16 - clamp(wz, -200, 6600) / 6800 * (h - 52);
  // canyon walls + river ribbon
  ctx.beginPath();
  for (let z = 0; z <= 6600; z += 220) { const px = mapX(riverCenter(z) - 330); z ? ctx.lineTo(px, mapY(z)) : ctx.moveTo(px, mapY(z)); }
  for (let z = 6600; z >= 0; z -= 220) ctx.lineTo(mapX(riverCenter(z) + 330), mapY(z));
  ctx.closePath(); ctx.fillStyle = 'rgba(93,86,134,0.5)'; ctx.fill();
  ctx.beginPath();
  for (let z = 0; z <= 6600; z += 160) { const px = mapX(riverCenter(z)); z ? ctx.lineTo(px, mapY(z)) : ctx.moveTo(px, mapY(z)); }
  ctx.strokeStyle = '#2fb3c4'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.stroke();
  ctx.strokeStyle = 'rgba(127,227,221,0.7)'; ctx.lineWidth = 1.6; ctx.stroke();
  // villages
  for (const v of st.world.villages) {
    ctx.fillStyle = PAL.gold; ctx.beginPath(); ctx.arc(mapX(v.x), mapY(v.z), 2.6, 0, 6.29); ctx.fill();
  }
  // runway
  ctx.fillStyle = '#e8e2cc';
  ctx.fillRect(mapX(RUNWAY.x) - 2.4, mapY(RUNWAY.z1), 4.8, mapY(RUNWAY.z0) - mapY(RUNWAY.z1));
  // objectives
  st.objectives.rings.forEach((r, i) => {
    ctx.strokeStyle = r.done ? '#6effb4' : i === st.nextRing ? PAL.gold : 'rgba(140,220,255,0.8)';
    ctx.lineWidth = i === st.nextRing ? 2.4 : 1.4;
    ctx.beginPath(); ctx.arc(mapX(r.x), mapY(r.z), i === st.nextRing ? 5.5 : 3.6, 0, 6.29); ctx.stroke();
  });
  st.objectives.targets.forEach((t, i) => {
    ctx.fillStyle = t.done ? '#6effb4' : i === st.nextTarget ? PAL.amber : 'rgba(255,180,94,0.65)';
    ctx.beginPath(); ctx.arc(mapX(t.x), mapY(t.z), i === st.nextTarget ? 5 : 3.4, 0, 6.29); ctx.fill();
  });
  // plane arrow
  const px = mapX(st.plane.x), py = mapY(st.plane.z);
  ctx.save(); ctx.translate(px, py); ctx.rotate(st.plane.heading);
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = PAL.crimson; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5.5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5.5, 6); ctx.closePath();
  ctx.fill(); ctx.stroke(); ctx.restore();
  text(ctx, 'N ↑', x + w - 24, y + 17, 11, PAL.gold, 'center', SANS, 800);
}

export function drawHUD(ctx, st) {
  const p = st.plane;
  // objective banner
  panel(ctx, W / 2 - 300, 12, 600, 40, 20);
  text(ctx, st.objectiveText, W / 2, 32, 17.5, PAL.cream, 'center', SERIF, 700);
  compass(ctx, deg(p.heading));
  // score block, top-left
  panel(ctx, 18, 14, 232, 104, 14);
  text(ctx, 'SCORE', 36, 34, 11.5, '#aebadd');
  text(ctx, st.score.toLocaleString('en-US'), 36, 60, 31, PAL.cream, 'left', SANS, 800);
  if (st.combo > 1) {
    const pulse = 1 + Math.max(0, st.comboFlash) * 0.25;
    ctx.save(); ctx.translate(196, 52); ctx.scale(pulse, pulse);
    text(ctx, `×${st.combo}`, 0, 0, 27, PAL.gold, 'center', SANS, 900); ctx.restore();
    text(ctx, 'COMBO', 196, 76, 10, '#aebadd', 'center');
  }
  text(ctx, `Sortie ${st.sortie.id + 1} · ${st.sortie.name}`, 36, 92, 13, '#cfd8f2');
  text(ctx, `Campaign ${st.campaignScore.toLocaleString('en-US')}`, 36, 108 - 0, 11.5, '#8fa0cc');
  minimap(ctx, st);
  // gauges bottom-left
  panel(ctx, 14, H - 158, 316, 144, 16);
  gauge(ctx, 76, H - 92, 52, p.speed / 95, 'AIRSPEED', String(Math.round(p.speed * 1.94)), 'KT', p.stalled);
  gauge(ctx, 188, H - 92, 52, p.y / 520, 'ALTITUDE', String(Math.round(p.y * 3.28)), 'FT', p.y < groundWarn(st));
  gauge(ctx, 286, H - 92, 38, 0.5 + clamp(p.vy, -18, 18) / 36, 'V/S', (p.vy >= 0 ? '+' : '') + Math.round(p.vy * 197), '', false);
  // fuel / hull / throttle bottom-right
  panel(ctx, W - 330, H - 158, 316, 144, 16);
  bar(ctx, W - 312, H - 138, 168, 15, p.fuel / p.fuelMax, p.fuel < 18 ? '#ff6a55' : PAL.amber, 'FUEL', Math.round(p.fuel) + '');
  bar(ctx, W - 312, H - 110, 168, 15, p.hull / 100, p.hull < 32 ? '#ff6a55' : '#6effb4', 'HULL', Math.round(p.hull) + '%');
  bar(ctx, W - 312, H - 82, 168, 15, p.throttle, '#7fe3dd', 'THR', Math.round(p.throttle * 100) + '%');
  const wind = st.windNow;
  text(ctx, `WIND ${wind >= 0 ? '→' : '←'} ${Math.abs(Math.round(wind * 1.94))} KT`, W - 312, H - 42, 13.5, '#cfd8f2');
  if (st.sortie.kind === 'drops')
    text(ctx, `CRATES ${st.cratesLeft}`, W - 190, H - 42, 13.5, PAL.gold, 'left', SANS, 800);
  if (st.boosting) text(ctx, 'BOOST!', W - 110, H - 42, 14, '#7fe3dd', 'left', SANS, 900);
  // target marker + distance
  const tgt = st.targetPoint;
  if (tgt) {
    const pr = project(st.cam, tgt.x, tgt.y, tgt.z);
    const dist = Math.round(Math.hypot(tgt.x - p.x, tgt.y - p.y, tgt.z - p.z));
    if (pr && pr.x > 30 && pr.x < W - 30 && pr.y > 90 && pr.y < H - 60) {
      ctx.save(); ctx.translate(pr.x, pr.y); ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = PAL.gold; ctx.lineWidth = 2.4;
      ctx.strokeRect(-9, -9, 18, 18); ctx.restore();
      text(ctx, `${dist} m`, pr.x, pr.y - 26, 14, PAL.gold, 'center', SANS, 800);
    } else {
      const ang = Math.atan2(tgt.x - p.x, tgt.z - p.z);
      const rel = wrapAngle(ang - p.heading);
      const ax = W / 2 + Math.sin(rel) * 330, ay = 150 + (1 - Math.cos(rel)) * 60;
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(rel);
      ctx.fillStyle = PAL.gold;
      ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(10, 9); ctx.lineTo(0, 3); ctx.lineTo(-10, 9); ctx.closePath(); ctx.fill();
      ctx.restore();
      text(ctx, `${dist} m`, ax, ay + 26, 14, PAL.gold, 'center', SANS, 800);
    }
  }
  // warnings + floating score popups + centre message
  if (p.stalled && Math.sin(st.time * 9) > -0.2)
    text(ctx, '⚠ STALL — nose down, add throttle', W / 2, 196, 20, '#ff8a70', 'center', SANS, 900);
  else if (p.fuel <= 0)
    text(ctx, '⚠ OUT OF FUEL — glide for the runway', W / 2, 196, 20, '#ff8a70', 'center', SANS, 900);
  else if (p.fuel < 16)
    text(ctx, '⚠ LOW FUEL', W / 2, 196, 18, PAL.amber, 'center', SANS, 900);
  if (st.centreMsg && st.time < st.centreMsgUntil) {
    const a = clamp((st.centreMsgUntil - st.time) / 0.5, 0, 1);
    ctx.globalAlpha = a;
    text(ctx, st.centreMsg, W / 2, 238, 30, PAL.gold, 'center', SERIF, 800);
    if (st.centreSub) text(ctx, st.centreSub, W / 2, 270, 16.5, PAL.cream, 'center');
    ctx.globalAlpha = 1;
  }
  for (const pop of st.popups) {
    ctx.globalAlpha = clamp(pop.life, 0, 1);
    text(ctx, pop.str, pop.x, pop.y - (1.4 - pop.life) * 46, 19, pop.colour || PAL.gold, 'center', SANS, 900);
  }
  ctx.globalAlpha = 1;
  if (st.mouseSteer) text(ctx, 'MOUSE STEER ON (T)', W - 24, H - 176, 11, '#8fa0cc', 'right');
  if (st.muted) text(ctx, 'MUTED (M)', 24, H - 176, 11, '#8fa0cc');
}
function groundWarn(st) { return 40; }

// ---------- screens ----------
export const titleCards = () => SORTIES.map((s, i) => ({ x: 196 + i * 306, y: 458, w: 282, h: 142, sortie: s }));
export const refitCards = () => REFITS.map((r, i) => ({ x: 196 + i * 306, y: 330, w: 282, h: 210, refit: r }));

export function drawTitle(ctx, st) {
  const shade = ctx.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, 'rgba(7,10,34,0.42)'); shade.addColorStop(0.55, 'rgba(7,10,34,0.10)'); shade.addColorStop(1, 'rgba(7,10,34,0.55)');
  ctx.fillStyle = shade; ctx.fillRect(0, 0, W, H);
  text(ctx, '✦  THE LANTERN POST  ✦', W / 2, 74, 15, PAL.gold, 'center', SERIF, 700);
  ctx.save();
  ctx.shadowColor = 'rgba(255,157,69,0.65)'; ctx.shadowBlur = 34;
  text(ctx, 'CINDERWING COURIER', W / 2, 132, 66, PAL.cream, 'center', SERIF, 900);
  ctx.restore();
  text(ctx, 'Fly the dusk mail over an aurora canyon — thread the rings, drop the lanterns, grease the landing.', W / 2, 178, 17.5, '#e6ecff', 'center', SERIF, 500);
  // campaign strip
  panel(ctx, W / 2 - 330, 206, 660, 46, 23);
  const medals = st.medals.map(m => m || '·').join('   ');
  text(ctx, `Campaign score  ${st.campaignScore.toLocaleString('en-US')}      Medals  ${medals}${st.best ? `      Best  ${st.best.toLocaleString('en-US')}` : ''}`, W / 2, 229, 15.5, PAL.cream, 'center');
  for (const card of titleCards()) {
    const s = card.sortie, done = st.medals[s.id];
    const hover = st.hover && st.hover.x > card.x && st.hover.x < card.x + card.w && st.hover.y > card.y && st.hover.y < card.y + card.h;
    panel(ctx, card.x, card.y, card.w, card.h, 16, hover ? 'rgba(38,34,74,0.85)' : 'rgba(10,14,38,0.72)');
    text(ctx, `SORTIE ${s.id + 1}`, card.x + 20, card.y + 24, 11.5, PAL.gold);
    text(ctx, s.name, card.x + 20, card.y + 48, 24, PAL.cream, 'left', SERIF, 800);
    wrapText(ctx, s.brief, card.x + 20, card.y + 74, card.w - 40, 13, '#cfd8f2', 'left', SANS, 1.3);
    if (done) text(ctx, `🏅 ${done}`, card.x + card.w - 20, card.y + 24, 13, PAL.gold, 'right', SANS, 800);
    text(ctx, 'Click or press ' + (s.id + 1), card.x + 20, card.y + card.h - 16, 11.5, '#8fa0cc');
  }
  panel(ctx, W / 2 - 470, 618, 940, 62, 14, 'rgba(10,14,38,0.66)');
  text(ctx, 'W/S pitch  ·  A/D bank  ·  Shift/Ctrl throttle  ·  Space drop/boost  ·  P pause  ·  R restart  ·  H help  ·  M mute  ·  T mouse-steer', W / 2, 640, 13.5, PAL.cream, 'center');
  text(ctx, 'Press ENTER to fly the next sortie  ·  golden letters give score + fuel  ·  mind the stall below 60 kt', W / 2, 664, 13, '#aebadd', 'center');
}

export function wrapText(ctx, str, x, y, maxW, size, colour, align = 'left', font = SANS, lh = 1.35) {
  ctx.font = `600 ${size}px ${font}`;
  const words = str.split(' '); let line = '', ly = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) { text(ctx, line.trim(), x, ly, size, colour, align, font); line = ''; ly += size * lh; }
    line += word + ' ';
  }
  if (line.trim()) text(ctx, line.trim(), x, ly, size, colour, align, font);
  return ly;
}

export function drawRefit(ctx, st) {
  ctx.fillStyle = 'rgba(7,10,34,0.55)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'SORTIE COMPLETE', W / 2, 120, 17, PAL.gold, 'center', SERIF, 700);
  text(ctx, `${st.lastResult.medal} medal · ${st.lastResult.score.toLocaleString('en-US')} pts`, W / 2, 164, 40, PAL.cream, 'center', SERIF, 900);
  text(ctx, 'The ground crew can fit one upgrade before the next sortie. Choose:', W / 2, 212, 17, '#e6ecff', 'center', SERIF, 500);
  for (const card of refitCards()) {
    const r = card.refit, owned = st.refits[r.id];
    const hover = st.hover && st.hover.x > card.x && st.hover.x < card.x + card.w && st.hover.y > card.y && st.hover.y < card.y + card.h;
    panel(ctx, card.x, card.y, card.w, card.h, 18, hover && !owned ? 'rgba(46,40,86,0.9)' : 'rgba(10,14,38,0.78)');
    text(ctx, r.icon, card.x + card.w / 2, card.y + 52, 44, PAL.gold, 'center');
    text(ctx, r.name, card.x + card.w / 2, card.y + 104, 22, PAL.cream, 'center', SERIF, 800);
    wrapText(ctx, r.desc, card.x + card.w / 2, card.y + 138, card.w - 48, 14.5, '#cfd8f2', 'center');
    text(ctx, owned ? 'ALREADY FITTED' : 'Click to fit', card.x + card.w / 2, card.y + card.h - 24, 12.5, owned ? '#6effb4' : '#8fa0cc', 'center');
  }
  text(ctx, 'Upgrades persist for the rest of the campaign.', W / 2, 592, 14, '#aebadd', 'center');
}

export function drawDebrief(ctx, st) {
  ctx.fillStyle = 'rgba(20,8,16,0.52)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 330, 150, 660, 400, 22, 'rgba(16,12,40,0.88)');
  text(ctx, st.debrief.title, W / 2, 212, 42, '#ff9d7a', 'center', SERIF, 900);
  wrapText(ctx, st.debrief.cause, W / 2, 262, 560, 17, '#e6ecff', 'center', SERIF, 1.45);
  const rows = st.debrief.rows;
  rows.forEach((r, i) => {
    text(ctx, r[0], W / 2 - 230, 340 + i * 36, 16, '#aebadd');
    text(ctx, r[1], W / 2 + 230, 340 + i * 36, 16, PAL.cream, 'right', SANS, 800);
  });
  text(ctx, 'Press R to fly it again  ·  ESC for the title screen', W / 2, 512, 15, PAL.gold, 'center');
}

export function drawVictory(ctx, st) {
  const shade = ctx.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, 'rgba(7,10,34,0.30)'); shade.addColorStop(1, 'rgba(7,10,34,0.58)');
  ctx.fillStyle = shade; ctx.fillRect(0, 0, W, H);
  // rising celebration lanterns
  for (let i = 0; i < 26; i++) {
    const ph = (st.time * 0.05 + i * 0.173) % 1;
    const x = ((i * 197) % 1200) + 40 + Math.sin(st.time + i * 2.3) * 22;
    const y = H + 30 - ph * (H + 90);
    const r = 4.5 + (i % 4) * 1.5;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
    g.addColorStop(0, 'rgba(255,190,90,0.95)'); g.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.ellipse(x, y, r * 0.62, r * 0.8, 0, 0, 6.29); ctx.fill();
  }
  panel(ctx, W / 2 - 380, 82, 760, 472, 24, 'rgba(12,14,42,0.78)');
  text(ctx, '✦  THE MAIL GOT THROUGH  ✦', W / 2, 150, 16, PAL.gold, 'center', SERIF, 700);
  ctx.save(); ctx.shadowColor = 'rgba(255,157,69,0.6)'; ctx.shadowBlur = 26;
  text(ctx, 'CAMPAIGN COMPLETE', W / 2, 202, 48, PAL.cream, 'center', SERIF, 900); ctx.restore();
  SORTIES.forEach((s, i) => {
    const y = 272 + i * 54;
    text(ctx, `Sortie ${i + 1} — ${s.name}`, W / 2 - 300, y, 18, '#e6ecff', 'left', SERIF, 700);
    text(ctx, st.sortieScores[i] != null ? st.sortieScores[i].toLocaleString('en-US') + ' pts' : '—', W / 2 + 150, y, 17, PAL.cream, 'right', SANS, 800);
    text(ctx, st.medals[i] ? `🏅 ${st.medals[i]}` : '—', W / 2 + 300, y, 17, PAL.gold, 'right', SANS, 800);
  });
  ctx.strokeStyle = PAL.hudLine; ctx.beginPath(); ctx.moveTo(W / 2 - 300, 442); ctx.lineTo(W / 2 + 300, 442); ctx.stroke();
  text(ctx, 'TOTAL', W / 2 - 300, 478, 17, '#aebadd');
  text(ctx, st.campaignScore.toLocaleString('en-US'), W / 2 + 150, 478, 30, PAL.cream, 'right', SANS, 900);
  text(ctx, 'GRADE  ' + st.grade, W / 2 + 300, 478, 24, PAL.gold, 'right', SERIF, 900);
  text(ctx, 'Every village lit, every letter home. Press ENTER to fly the campaign again.', W / 2, 540, 15.5, '#cfd8f2', 'center', SERIF, 500);
}

export function drawHelp(ctx, st) {
  ctx.fillStyle = 'rgba(7,10,34,0.62)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 400, 84, 800, 552, 22, 'rgba(12,14,42,0.92)');
  text(ctx, 'HOW TO FLY', W / 2, 128, 34, PAL.cream, 'center', SERIF, 900);
  const rows = [
    ['W / Up  ·  S / Down', 'Pitch up / down'],
    ['A D / Left Right', 'Bank left / right (banking turns you)'],
    ['Shift / Ctrl', 'Throttle up / down'],
    ['Space', 'Drop a lantern crate (Sortie 2) · Boost (Sorties 1 & 3)'],
    ['T', 'Toggle mouse steering (pointer position banks & pitches)'],
    ['P · R · H · M', 'Pause · Restart sortie · Help · Mute'],
    ['Enter / Click', 'Start, confirm, choose cards'],
  ];
  rows.forEach((r, i) => {
    text(ctx, r[0], W / 2 - 350, 182 + i * 38, 16.5, PAL.gold, 'left', SANS, 800);
    text(ctx, r[1], W / 2 - 60, 182 + i * 38, 16.5, '#e6ecff');
  });
  const tips = [
    'Stall: below ~60 kt the wing lets go and the nose drops. Dive to regain speed.',
    'Rings: pass through the centre to grow your combo multiplier (up to ×8).',
    'Drops: crates drift with the wind under parachute — release early and upwind.',
    'Landing: line up on the lit runway, ~75 kt, gentle descent, wings level.',
    'Golden letters: +150 pts and a splash of fuel. Birds and canyon walls hurt.',
  ];
  tips.forEach((t, i) => text(ctx, '•  ' + t, W / 2 - 350, 470 + i * 30, 14.5, '#cfd8f2'));
  text(ctx, 'Press H or ESC to close', W / 2, 612, 14, '#8fa0cc', 'center');
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(7,10,34,0.5)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 220, H / 2 - 90, 440, 180, 20);
  text(ctx, 'PAUSED', W / 2, H / 2 - 34, 38, PAL.cream, 'center', SERIF, 900);
  text(ctx, 'P to resume · R to restart · H for help', W / 2, H / 2 + 22, 15, '#cfd8f2', 'center');
}
