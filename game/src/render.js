// Veil Reach — rendering: everything the player sees, drawn on one canvas.
// Original art, all of it procedural: gradients, craters, rings and the
// Kestrel herself, drawn with canvas 2D. No images are loaded.
import { BODIES, GOAL, MINIMAP, RESOURCE_LABELS, SCAN, TIME, WORLD } from './config.js';
import { goalSummary } from './world.js';

const VIEW_W = 1280;
const VIEW_H = 720;

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRand(seed) {
  let s = seed;
  return function () {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function render(ctx, state, camera, input, nowMs) {
  drawSpace(ctx, state, camera, nowMs);
  drawBodies(ctx, state, camera, nowMs);
  drawAsteroids(ctx, state, camera);
  drawScanRing(ctx, state, camera, nowMs);
  drawParticles(ctx, state, camera);
  drawShip(ctx, state, camera, nowMs);
  drawHud(ctx, state, nowMs);
  drawLogPanel(ctx, state);
  drawMinimap(ctx, state);
  drawHints(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state, nowMs);
  if (state.phase === 'paused') drawPaused(ctx);
  if (state.phase === 'won') drawEndScreen(ctx, state, true);
  if (state.phase === 'lost') drawEndScreen(ctx, state, false);
}

// ---- space itself ----

function drawSpace(ctx, state, camera, nowMs) {
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (const neb of state.nebulae) {
    const sx = neb.x - camera.x * 0.85;
    const sy = neb.y - camera.y * 0.85;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, neb.r);
    g.addColorStop(0, neb.color + '55');
    g.addColorStop(1, neb.color + '00');
    ctx.fillStyle = g;
    ctx.fillRect(sx - neb.r, sy - neb.r, neb.r * 2, neb.r * 2);
  }
  for (const star of state.stars) {
    const sx = star.x - camera.x * star.depth;
    const sy = star.y - camera.y * star.depth;
    if (sx < -4 || sx > VIEW_W + 4 || sy < -4 || sy > VIEW_H + 4) continue;
    const twinkle = 0.55 + 0.45 * Math.sin(nowMs / 700 + star.tw);
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = '#dfe9ff';
    ctx.beginPath();
    ctx.arc(sx, sy, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---- bodies ----

function drawBodies(ctx, state, camera, nowMs) {
  for (const body of BODIES) {
    const sx = body.x - camera.x;
    const sy = body.y - camera.y;
    if (sx < -140 || sx > VIEW_W + 140 || sy < -140 || sy > VIEW_H + 140) continue;
    const known = state.revealed.has(body.id);
    const surveyed = state.surveyed.has(body.id);
    const pulse = 1 + 0.03 * Math.sin(nowMs / 500 + body.x);

    // Glow halo.
    const halo = ctx.createRadialGradient(sx, sy, body.radius * 0.4, sx, sy, body.radius * 2.1);
    halo.addColorStop(0, body.glow + '44');
    halo.addColorStop(1, body.glow + '00');
    ctx.fillStyle = halo;
    ctx.fillRect(sx - body.radius * 2.2, sy - body.radius * 2.2, body.radius * 4.4, body.radius * 4.4);

    ctx.save();
    ctx.translate(sx, sy);
    if (body.kind === 'station') drawStation(ctx, body, nowMs);
    else if (body.kind === 'derelict') drawDerelict(ctx, body, nowMs);
    else if (body.kind === 'comet') drawComet(ctx, body, nowMs);
    else if (body.kind === 'anomaly') drawAnomaly(ctx, body, nowMs, pulse);
    else if (body.kind === 'gate') drawGate(ctx, body, nowMs, pulse);
    else drawPlanet(ctx, body, nowMs);
    ctx.restore();

    // Surveyed bodies wear a green chart ring.
    if (surveyed) {
      ctx.strokeStyle = '#7dff9e';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(sx, sy, body.radius + 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Name label; unrevealed bodies show only a question mark.
    ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = known ? '#eaf2ff' : '#8b93a8';
    ctx.fillText(known ? body.name : '???', sx, sy + body.radius + 22);
    if (known && !surveyed) {
      ctx.font = '11px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#9fb4d8';
      const hint = body.id === 'haven'
        ? 'Press E to dock — refuel & repair'
        : 'Fly close, press E to survey';
      ctx.fillText(hint, sx, sy + body.radius + 38);
    }
    if (surveyed) {
      ctx.font = '11px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#7dff9e';
      ctx.fillText('✓ CHARTED', sx, sy + body.radius + 38);
    }
  }
}

function planetGradient(ctx, body, r) {
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.18, body.color);
  g.addColorStop(1, body.glow);
  return g;
}

function drawPlanet(ctx, body, nowMs) {
  const r = body.radius;
  ctx.fillStyle = planetGradient(ctx, body, r);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  // Craters and surface marks, seeded per body so they never move.
  const rand = seededRand(hashSeed(body.id));
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  const craters = body.kind === 'moon' ? 9 : 5;
  for (let i = 0; i < craters; i++) {
    const a = rand() * Math.PI * 2;
    const d = rand() * r * 0.62;
    const cr = r * (0.08 + rand() * 0.14);
    ctx.beginPath();
    ctx.arc(Math.cos(a) * d, Math.sin(a) * d, cr, 0, Math.PI * 2);
    ctx.fill();
  }
  if (body.id === 'cinder') {
    // Lava veins.
    ctx.strokeStyle = '#ffd23c';
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.85;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      const a0 = rand() * Math.PI * 2;
      ctx.moveTo(Math.cos(a0) * r * 0.2, Math.sin(a0) * r * 0.2);
      ctx.lineTo(Math.cos(a0 + 0.9) * r * 0.85, Math.sin(a0 + 0.9) * r * 0.85);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  if (body.id === 'thornwood') {
    // Canopy swirls.
    ctx.strokeStyle = 'rgba(20,90,30,0.5)';
    ctx.lineWidth = 5;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, r * (0.35 + i * 0.22), rand() * 3, rand() * 3 + 2.4);
      ctx.stroke();
    }
  }
  if (body.id === 'tidepool') {
    // Ocean bands.
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(0, -r * 0.3 + i * r * 0.3, r * 0.75, 0.3, Math.PI - 0.3);
      ctx.stroke();
    }
  }
  // Night side shading.
  const shade = ctx.createRadialGradient(r * 0.5, r * 0.5, r * 0.2, 0, 0, r * 1.3);
  shade.addColorStop(0, 'rgba(0,0,10,0.35)');
  shade.addColorStop(0.6, 'rgba(0,0,10,0)');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawStation(ctx, body, nowMs) {
  const r = body.radius;
  const spin = nowMs / 9000;
  ctx.save();
  ctx.rotate(spin);
  ctx.strokeStyle = '#cfe6ff';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#5d7ea6';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2);
    ctx.lineTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#9fc4e8';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.08, 0, Math.PI * 2);
  ctx.fill();
  // Docking lights.
  ctx.fillStyle = '#7dff9e';
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + spin;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawDerelict(ctx, body, nowMs) {
  const r = body.radius;
  ctx.save();
  ctx.rotate(nowMs / 16000);
  ctx.strokeStyle = '#c9a35c';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.66, 0.4, Math.PI * 1.7);
  ctx.stroke();
  ctx.strokeStyle = '#8a6d33';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.66, Math.PI * 1.85, Math.PI * 2.3);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#5e4a22';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff5f4d';
  ctx.beginPath();
  ctx.arc(r * 0.3, -r * 0.25, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawComet(ctx, body, nowMs) {
  const r = body.radius;
  // Tail, always pointing away from the system's sun (upper left).
  const tail = ctx.createLinearGradient(0, 0, r * 3.2, r * 2.2);
  tail.addColorStop(0, 'rgba(190,230,255,0.55)');
  tail.addColorStop(1, 'rgba(190,230,255,0)');
  ctx.fillStyle = tail;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.4);
  ctx.lineTo(r * 3.4, r * 2.0);
  ctx.lineTo(r * 2.2, r * 2.6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = planetGradient(ctx, body, r);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  const rand = seededRand(hashSeed(body.id));
  for (let i = 0; i < 5; i++) {
    const a = rand() * Math.PI * 2;
    const d = rand() * r * 0.6;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 2 + rand() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAnomaly(ctx, body, nowMs, pulse) {
  const r = body.radius * pulse;
  const g = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
  g.addColorStop(0, '#0a0618');
  g.addColorStop(0.75, '#2a1650');
  g.addColorStop(1, '#b78cff');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d9bfff';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(0, 0, r * (0.4 + i * 0.22), nowMs / 1400 + i * 2.1, nowMs / 1400 + i * 2.1 + 3.6);
    ctx.stroke();
  }
}

function drawGate(ctx, body, nowMs, pulse) {
  const r = body.radius * pulse;
  ctx.save();
  ctx.rotate(nowMs / 6000);
  const g = ctx.createConicGradient ? ctx.createConicGradient(0, 0, 0) : null;
  ctx.strokeStyle = body.color;
  ctx.lineWidth = 10;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#ffd7ea';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 22]);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  const inner = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.62);
  inner.addColorStop(0, 'rgba(255,95,162,0.5)');
  inner.addColorStop(1, 'rgba(255,95,162,0)');
  ctx.fillStyle = inner;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
  ctx.fill();
  if (g) { /* conic gradient used only where supported; fallback above is fine */ }
}

// ---- asteroids, scan, particles, ship ----

function drawAsteroids(ctx, state, camera) {
  for (const a of state.asteroids) {
    const sx = a.x - camera.x;
    const sy = a.y - camera.y;
    if (sx < -40 || sx > VIEW_W + 40 || sy < -40 || sy > VIEW_H + 40) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(a.rot);
    ctx.fillStyle = '#6b6258';
    ctx.beginPath();
    const rand = seededRand(Math.floor(a.seed));
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const rr = a.r * (0.75 + rand() * 0.4);
      if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.arc(-a.r * 0.25, -a.r * 0.3, a.r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawScanRing(ctx, state, camera, nowMs) {
  if (!state.scan) return;
  const age = nowMs - state.scan.startedMs;
  if (age > SCAN.ringMs) {
    state.scan = null;
    return;
  }
  const t = age / SCAN.ringMs;
  const sx = state.scan.x - camera.x;
  const sy = state.scan.y - camera.y;
  ctx.strokeStyle = `rgba(127,255,158,${1 - t})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(sx, sy, 30 + t * SCAN.range, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(127,255,158,${0.5 * (1 - t)})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(sx, sy, 30 + t * SCAN.range * 0.7, 0, Math.PI * 2);
  ctx.stroke();
}

function drawParticles(ctx, state, camera) {
  for (const p of state.particles) {
    const a = 1 - p.life / p.maxLife;
    ctx.fillStyle = `rgba(255,${140 + Math.floor(80 * a)},60,${a})`;
    ctx.beginPath();
    ctx.arc(p.x - camera.x, p.y - camera.y, p.size * a + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const f of state.flashes) {
    const t = (f.age ?? 0) / 1600;
    if (t >= 1) continue;
    ctx.strokeStyle = f.color;
    ctx.globalAlpha = 1 - t;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(f.x - camera.x, f.y - camera.y, 20 + t * 160, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function drawShip(ctx, state, camera, nowMs) {
  const ship = state.ship;
  const sx = ship.x - camera.x;
  const sy = ship.y - camera.y;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle + Math.PI / 2);
  // Engine flame while thrusting.
  if (ship.thrusting) {
    const flick = 14 + Math.sin(nowMs / 30) * 5 + Math.random() * 4;
    const flame = ctx.createLinearGradient(0, 10, 0, 10 + flick + 12);
    flame.addColorStop(0, 'rgba(255,220,120,0.95)');
    flame.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-5, 10);
    ctx.lineTo(0, 10 + flick + 12);
    ctx.lineTo(5, 10);
    ctx.closePath();
    ctx.fill();
  }
  // The Kestrel: a swept survey dart, pale hull, teal stripe.
  ctx.fillStyle = '#dfe8f2';
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(6, 4);
  ctx.lineTo(15, 12);
  ctx.lineTo(6, 8);
  ctx.lineTo(0, 12);
  ctx.lineTo(-6, 8);
  ctx.lineTo(-15, 12);
  ctx.lineTo(-6, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2fb8a6';
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(3, 2);
  ctx.lineTo(-3, 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0b1526';
  ctx.beginPath();
  ctx.arc(0, -6, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Autopilot line to the target.
  if (state.autopilot) {
    const body = BODIES.find((b) => b.id === state.autopilot.bodyId);
    if (body) {
      ctx.strokeStyle = 'rgba(127,211,255,0.55)';
      ctx.setLineDash([5, 7]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(body.x - camera.x, body.y - camera.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}

// ---- HUD ----

function bar(ctx, x, y, w, h, frac, color, label, text) {
  ctx.fillStyle = 'rgba(4,10,24,0.72)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * Math.min(1, Math.max(0, frac))), h - 4);
  ctx.strokeStyle = 'rgba(200,220,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#eaf2ff';
  ctx.fillText(label, x + 6, y + h / 2 + 4);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 6, y + h / 2 + 4);
  ctx.textAlign = 'left';
}

function drawHud(ctx, state, nowMs) {
  // Top bar.
  ctx.fillStyle = 'rgba(3,8,20,0.78)';
  ctx.fillRect(0, 0, VIEW_W, 46);
  ctx.fillStyle = 'rgba(120,160,255,0.25)';
  ctx.fillRect(0, 46, VIEW_W, 1);

  const summary = goalSummary(state);
  bar(ctx, 14, 10, 220, 26, state.fuel / 100, state.fuel < 25 ? '#ff5f4d' : '#ffb02e', 'FUEL', `${Math.floor(state.fuel)}`);
  bar(ctx, 246, 10, 170, 26, state.hull / 100, state.hull < 30 ? '#ff5f4d' : '#4dd2a0', 'HULL', `${Math.floor(state.hull)}%`);
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ffd23c';
  ctx.fillText(`◆ EXOTIC ${state.cargo.exotic} / ${GOAL.exoticNeeded}`, 436, 28);
  ctx.fillStyle = '#7dff9e';
  ctx.fillText(`CHARTED ${summary.surveyed} / ${summary.total}`, 600, 28);
  ctx.fillStyle = '#eaf2ff';
  const solText = `SOL ${state.sol.toFixed(1)} / ${TIME.maxSols}`;
  ctx.fillText(solText, 760, 28);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '12px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('VEIL REACH — survey skiff KESTREL', 920, 28);

  // Cargo strip: every resource held, with its figure.
  let cx = 14;
  ctx.font = '12px "Segoe UI", system-ui, sans-serif';
  for (const [key, label] of Object.entries(RESOURCE_LABELS)) {
    const amount = state.cargo[key] ?? 0;
    if (amount <= 0) continue;
    const text = `${label} ${amount}`;
    const w = ctx.measureText(text).width + 16;
    ctx.fillStyle = 'rgba(3,8,20,0.66)';
    ctx.fillRect(cx, 52, w, 22);
    ctx.fillStyle = key === 'exotic' ? '#ffd23c' : '#cfe0ff';
    ctx.fillText(text, cx + 8, 67);
    cx += w + 6;
  }

  // Toast announcement.
  if (state.toast && nowMs < state.toastUntil) {
    const a = Math.min(1, (state.toastUntil - nowMs) / 400);
    ctx.globalAlpha = a;
    ctx.font = '700 26px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#04101f';
    ctx.fillText(state.toast, VIEW_W / 2 + 2, 128);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(state.toast, VIEW_W / 2, 126);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  // Low-fuel warning.
  if (state.phase === 'playing' && state.fuel < 25) {
    const blink = Math.sin(nowMs / 240) > 0 ? 1 : 0.35;
    ctx.globalAlpha = blink;
    ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5f4d';
    ctx.fillText('LOW FUEL — return to Haven Station (click it, or fly home)', VIEW_W / 2, 168);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
}

function drawLogPanel(ctx, state) {
  const x = 992;
  const y = 56;
  const w = 274;
  const h = 330;
  ctx.fillStyle = 'rgba(3,8,20,0.72)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(120,160,255,0.3)';
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#9fc4e8';
  ctx.fillText('— SHIP’S LOG —', x + 12, y + 20);
  ctx.font = '12px "Segoe UI", system-ui, sans-serif';
  const entries = state.log.slice(-11);
  let ly = y + 42;
  for (const entry of entries) {
    const text = `S${entry.sol.toFixed(1)}  ${entry.text}`;
    const drawn = wrapText(ctx, text, x + 12, ly, w - 24, 15);
    ly += drawn * 15 + 4;
    if (ly > y + h - 8) break;
  }
  if (entries.length === 0) {
    ctx.fillStyle = '#8b93a8';
    ctx.fillText('No entries yet. Scan (Space) or', x + 12, y + 46);
    ctx.fillText('survey (E) to begin the log.', x + 12, y + 64);
  }
}

// Wraps `text` inside maxWidth and draws it; returns how many lines it took.
function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  let lines = 1;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillStyle = '#d7e3f5';
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
      lines += 1;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillStyle = '#d7e3f5';
    ctx.fillText(line, x, cy);
  }
  return lines;
}

function drawMinimap(ctx, state) {
  const { x, y, w, h, header, plotH } = MINIMAP;
  const sx = w / WORLD.width;
  const sy = plotH / WORLD.height;
  ctx.fillStyle = 'rgba(3,8,20,0.72)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(120,160,255,0.3)';
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#9fc4e8';
  ctx.fillText('CHART OF THE REACH — CLICK TO FLY', x + 8, y + 14);
  for (const body of BODIES) {
    const bx = x + body.x * sx;
    const by = y + header + body.y * sy;
    const known = state.revealed.has(body.id);
    ctx.fillStyle = known ? body.color : '#5a6478';
    ctx.beginPath();
    ctx.arc(bx, by, known ? 4 : 2.5, 0, Math.PI * 2);
    ctx.fill();
    if (state.surveyed.has(body.id)) {
      ctx.strokeStyle = '#7dff9e';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(bx, by, 6.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const shipX = x + state.ship.x * sx;
  const shipY = y + header + state.ship.y * sy;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(shipX, shipY, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath();
  ctx.arc(shipX, shipY, 5.5, 0, Math.PI * 2);
  ctx.stroke();
}

function drawHints(ctx, state) {
  if (state.phase !== 'playing') return;
  ctx.font = '12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(220,232,255,0.75)';
  ctx.fillText(
    'WASD / arrows — thrust    •    SPACE — scan    •    E — survey / dock    •    Click a world or the mini-chart — autopilot    •    P — pause    •    R — restart',
    VIEW_W / 2,
    706,
  );
  ctx.textAlign = 'left';
}

// ---- screens ----

function overlay(ctx) {
  ctx.fillStyle = 'rgba(2,5,14,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawTitle(ctx, state, nowMs) {
  overlay(ctx);
  const cx = VIEW_W / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8fd3ff';
  ctx.font = '700 64px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('VEIL REACH', cx, 190);
  ctx.fillStyle = '#ffd23c';
  ctx.font = '600 20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('A charting expedition at the edge of the known sky', cx, 228);
  ctx.fillStyle = '#d7e3f5';
  ctx.font = '15px "Segoe UI", system-ui, sans-serif';
  const lines = [
    'You are the survey skiff Kestrel, alone in the Veil Reach.',
    'Chart all 8 worlds and bring home 30 exotic matter before Sol 14 —',
    'and before your fuel runs dry. Scan to learn what a world hides,',
    'survey it up close to take it, and mind the asteroid belt.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, 292 + i * 24));
  ctx.fillStyle = '#9fc4e8';
  ctx.font = '14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('WASD / arrows — thrust      SPACE — scan      E — survey / dock at Haven', cx, 428);
  ctx.fillText('Click any world on the chart to fly there on autopilot', cx, 452);
  const blink = 0.6 + 0.4 * Math.sin(nowMs / 400);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#7dff9e';
  ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to launch', cx, 540);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawPaused(ctx) {
  overlay(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eaf2ff';
  ctx.font = '700 40px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW_W / 2, 340);
  ctx.font = '16px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Press P to resume', VIEW_W / 2, 380);
  ctx.textAlign = 'left';
}

function drawEndScreen(ctx, state, won) {
  overlay(ctx);
  const cx = VIEW_W / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#7dff9e' : '#ff8a7a';
  ctx.font = '700 52px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(
    won ? 'THE REACH IS CHARTED' : state.loseReason === 'time' ? 'THE WINDOW CLOSED' : state.loseReason === 'hull' ? 'THE KESTREL IS LOST' : 'ADRIFT',
    cx,
    220,
  );
  ctx.fillStyle = '#d7e3f5';
  ctx.font = '16px "Segoe UI", system-ui, sans-serif';
  const summary = goalSummary(state);
  const lines = won
    ? [
        `All ${summary.total} worlds charted. ${state.cargo.exotic} exotic matter in the hold.`,
        `Finished on Sol ${state.sol.toFixed(1)} with ${Math.floor(state.fuel)} fuel to spare.`,
        `${state.stats.surveys} surveys, ${state.stats.scans} scans, ${Math.round(state.stats.distanceFlown)} km flown.`,
        'Haven Station will sing about this one.',
      ]
    : [
        `Charted ${summary.surveyed} of ${summary.total} worlds — ${state.cargo.exotic} exotic matter aboard.`,
        state.loseReason === 'hull'
          ? 'The hull gave out among the rocks.'
          : state.loseReason === 'time'
            ? 'Fourteen sols are all any expedition gets.'
            : 'Out of fuel, far from Haven, the drift goes on without you.',
        'The Reach keeps its secrets — this time.',
      ];
  lines.forEach((line, i) => ctx.fillText(line, cx, 292 + i * 26));
  const blink = 0.6 + 0.4 * Math.sin(Date.now() / 400);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#7dff9e';
  ctx.font = '700 20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Press R to fly again', cx, 470);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}
