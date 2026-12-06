// Canvas rendering for Signal Lost: Deep Relay. Everything is drawn with
// code — no images, no fonts, no network.

import { NODES, LANES, MESSAGES, TUNING } from './config.js';
import { decodedCount, isDark, probePos, routeQuote } from './world.js';

export const BUTTONS = {
  safe:     { x: 912, y: 300, w: 160, h: 44, label: '1  SAFE LANE' },
  fast:     { x: 1084, y: 300, w: 160, h: 44, label: '2  FAST LANE' },
  scan:     { x: 912, y: 356, w: 160, h: 44, label: 'SPACE  SCAN' },
  recharge: { x: 1084, y: 356, w: 160, h: 44, label: 'R  RECHARGE' },
  start:    { x: 490, y: 600, w: 300, h: 56, label: 'BEGIN THE RELAY' },
  restart:  { x: 490, y: 612, w: 300, h: 56, label: 'RESTART  (R)' },
};

const C = {
  bg: '#04070f', panel: '#0a1224', panelEdge: '#1d2f52',
  ink: '#dbe7ff', dim: '#8fa5c8', faint: '#54688c',
  cyan: '#43e0d4', green: '#5ee08a', amber: '#ffb347',
  red: '#ff6b6b', violet: '#b18cff', lane: '#27406e',
};

// Deterministic starfield (fixed seed: the sky never reshuffles).
const STARS = [];
{
  let s = 1234567;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 260; i++) STARS.push({ x: rnd() * 1280, y: rnd() * 800, r: rnd() * 1.6 + 0.3, a: 0.25 + rnd() * 0.75 });
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function wrap(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxW && line) {
      ctx.fillText(line, x, yy);
      yy += lineH;
      line = word;
    } else line = trial;
  }
  if (line) { ctx.fillText(line, x, yy); yy += lineH; }
  return yy;
}

function drawSky(ctx, t) {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, 1280, 800);
  const neb = (x, y, r, colour) => {
    const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, colour);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  neb(240, 200, 340, 'rgba(64,48,140,0.35)');
  neb(720, 620, 380, 'rgba(10,90,110,0.30)');
  neb(620, 140, 260, 'rgba(140,50,80,0.20)');
  for (const s of STARS) {
    ctx.globalAlpha = s.a * (0.75 + 0.25 * Math.sin(t * 1.7 + s.x));
    ctx.fillStyle = '#cfe0ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // A ringed planet watching over the sector, top-left of the map.
  ctx.save();
  ctx.translate(96, 128);
  const pg = ctx.createRadialGradient(-14, -16, 6, 0, 0, 52);
  pg.addColorStop(0, '#7fd4c9');
  pg.addColorStop(0.6, '#2b6f8e');
  pg.addColorStop(1, '#123a56');
  ctx.fillStyle = pg;
  ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(190,220,255,0.55)';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(0, 6, 74, 18, -0.32, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawLanes(ctx, g) {
  ctx.lineWidth = 2;
  for (const [a, b] of LANES) {
    const dark = isDark(g, a) || isDark(g, b);
    ctx.strokeStyle = dark ? 'rgba(255,107,107,0.25)' : C.lane;
    ctx.setLineDash(dark ? [4, 7] : []);
    ctx.beginPath();
    ctx.moveTo(NODES[a].x, NODES[a].y);
    ctx.lineTo(NODES[b].x, NODES[b].y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // Preview the selected route (safe path) as a bright thread.
  if (g.screen === 'play' && !g.travel && g.selected !== g.at) {
    const q = routeQuote(g, g.selected, 'safe');
    if (q) {
      ctx.strokeStyle = 'rgba(67,224,212,0.85)';
      ctx.lineWidth = 3;
      ctx.setLineDash([9, 7]);
      ctx.beginPath();
      q.path.forEach((id, i) => {
        if (i === 0) ctx.moveTo(NODES[id].x, NODES[id].y);
        else ctx.lineTo(NODES[id].x, NODES[id].y);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  if (g.travel) {
    ctx.strokeStyle = g.travel.mode === 'fast' ? 'rgba(255,179,71,0.9)' : 'rgba(67,224,212,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    g.travel.path.forEach((id, i) => {
      if (i === 0) ctx.moveTo(NODES[id].x, NODES[id].y);
      else ctx.lineTo(NODES[id].x, NODES[id].y);
    });
    ctx.stroke();
  }
}

function drawNode(ctx, g, node, t) {
  const dark = isDark(g, node.id);
  const done = node.kind === 'beacon' && g.decoded[node.msg];
  const pulse = 1 + 0.18 * Math.sin(t * 3 + node.id * 1.3);
  ctx.save();
  ctx.translate(node.x, node.y);
  if (g.selected === node.id && g.screen === 'play') {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  if (dark) {
    ctx.strokeStyle = C.red;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-10, -10); ctx.lineTo(10, 10);
    ctx.moveTo(10, -10); ctx.lineTo(-10, 10);
    ctx.stroke();
  } else if (node.kind === 'beacon') {
    const col = done ? C.green : C.cyan;
    if (!done) {
      ctx.globalAlpha = 0.25 + 0.15 * Math.sin(t * 3 + node.id);
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(0, 0, 24 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, -16); ctx.lineTo(11, 0); ctx.lineTo(0, 16); ctx.lineTo(-11, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#06222b';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(done ? '✓' : String(node.msg + 1), 0, 1);
  } else if (node.kind === 'depot' || node.kind === 'relay') {
    ctx.fillStyle = C.amber;
    rr(ctx, -13, -13, 26, 26, 5); ctx.fill();
    ctx.fillStyle = '#3a2403';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(node.kind === 'relay' ? 'R' : '+', 0, 1);
  } else {
    ctx.fillStyle = '#93a7c9';
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5c6f92';
    ctx.beginPath(); ctx.arc(-2, -2, 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = dark ? C.red : done ? C.green : C.ink;
  const label = dark ? `${node.name}  ✕ ${Math.ceil(g.darkUntil[node.id])}s` : node.name;
  ctx.fillText(label, node.x, node.y + 34);
}

function drawProbe(ctx, g, t) {
  const p = probePos(g);
  ctx.save();
  ctx.translate(p.x, p.y - 22 + Math.sin(t * 2.4) * 2);
  ctx.fillStyle = 'rgba(67,224,212,0.25)';
  ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8f4ff';
  ctx.beginPath();
  ctx.moveTo(0, -12); ctx.lineTo(8, 8); ctx.lineTo(0, 3); ctx.lineTo(-8, 8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = C.cyan;
  ctx.beginPath(); ctx.arc(0, -3, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = C.cyan;
  ctx.fillText('PROBE', p.x, p.y - 46 + Math.sin(t * 2.4) * 2);
}

function bar(ctx, x, y, w, frac, colour) {
  ctx.fillStyle = '#16233f';
  rr(ctx, x, y, w, 14, 7); ctx.fill();
  ctx.fillStyle = colour;
  if (frac > 0.01) { rr(ctx, x, y, Math.max(14, w * Math.min(1, frac)), 14, 7); ctx.fill(); }
}

function drawHud(ctx, g) {
  ctx.fillStyle = 'rgba(6,12,26,0.92)';
  ctx.fillRect(0, 0, 1280, 64);
  ctx.strokeStyle = C.panelEdge;
  ctx.beginPath(); ctx.moveTo(0, 64); ctx.lineTo(1280, 64); ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.ink;
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText('SIGNAL LOST: DEEP RELAY', 22, 40);
  const item = (x, label, value, frac, colour) => {
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillStyle = C.dim;
    ctx.fillText(label, x, 24);
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillStyle = colour;
    ctx.fillText(value, x, 48);
    bar(ctx, x + 92, 34, 110, frac, colour);
  };
  item(470, 'ENERGY', String(Math.max(0, Math.floor(g.energy))), g.energy / TUNING.maxEnergy,
    g.energy < 25 ? C.red : C.green);
  item(730, 'TIME LEFT', `${Math.max(0, g.hours).toFixed(1)}h`, g.hours / TUNING.startHours,
    g.hours < 14 ? C.red : C.cyan);
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillStyle = C.dim;
  ctx.fillText('MESSAGES', 990, 24);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = g.decoded[i] ? C.green : '#24365c';
    ctx.beginPath();
    const x = 1002 + i * 34;
    ctx.moveTo(x, 30); ctx.lineTo(x + 10, 42); ctx.lineTo(x, 54); ctx.lineTo(x - 10, 42);
    ctx.closePath(); ctx.fill();
  }
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillStyle = C.ink;
  ctx.fillText(`${decodedCount(g)}/5`, 1180, 48);
}

function button(ctx, b, enabled, accent) {
  ctx.fillStyle = enabled ? '#13264a' : '#0c1628';
  rr(ctx, b.x, b.y, b.w, b.h, 9); ctx.fill();
  ctx.strokeStyle = enabled ? accent : '#22345a';
  ctx.lineWidth = 2;
  rr(ctx, b.x, b.y, b.w, b.h, 9); ctx.stroke();
  ctx.fillStyle = enabled ? C.ink : C.faint;
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

function drawPanel(ctx, g) {
  ctx.fillStyle = C.panel;
  rr(ctx, 892, 76, 364, 700, 14); ctx.fill();
  ctx.strokeStyle = C.panelEdge; ctx.lineWidth = 2;
  rr(ctx, 892, 76, 364, 700, 14); ctx.stroke();
  const x = 912;
  ctx.textAlign = 'left';
  ctx.fillStyle = C.dim;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('PROBE AT', x, 104);
  ctx.fillStyle = C.ink;
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText(NODES[g.at].name, x, 130);
  ctx.fillStyle = C.dim;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('SELECTED NODE  (click map / ← → cycle)', x, 158);
  const sel = NODES[g.selected];
  ctx.fillStyle = isDark(g, sel.id) ? C.red : C.cyan;
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText(sel.name + (sel.kind === 'beacon' ? `  ◆${sel.msg + 1}` : ''), x, 184);

  const safe = routeQuote(g, g.selected, 'safe');
  const fast = routeQuote(g, g.selected, 'fast');
  ctx.font = '600 14.5px system-ui, sans-serif';
  if (g.selected === g.at) {
    ctx.fillStyle = C.dim;
    ctx.fillText('Probe is here. Scan a beacon (Space)', x, 216);
    ctx.fillText('or recharge at a depot (R).', x, 238);
  } else if (safe && fast) {
    ctx.fillStyle = C.green;
    ctx.fillText(`SAFE  ${safe.hours.toFixed(1)}h · ${Math.ceil(safe.energy)} energy · no flare`, x, 216);
    ctx.fillStyle = C.amber;
    ctx.fillText(`FAST  ${fast.hours.toFixed(1)}h · ${Math.ceil(fast.energy)} energy · ${Math.round(TUNING.flareChance * 100)}% flare`, x, 240);
    ctx.fillStyle = C.dim;
    ctx.fillText(`via ${safe.path.map((id) => NODES[id].name).join(' → ')}`, x, 264);
  } else {
    ctx.fillStyle = C.red;
    ctx.fillText('No open lane reaches this node.', x, 216);
    ctx.fillText('A flare may have cut the network.', x, 240);
  }

  const busy = !!g.travel || !!g.scan;
  button(ctx, BUTTONS.safe, !busy && !!safe, C.green);
  button(ctx, BUTTONS.fast, !busy && !!fast, C.amber);
  const here = NODES[g.at];
  button(ctx, BUTTONS.scan, !g.travel && here.kind === 'beacon' && !g.decoded[here.msg], C.cyan);
  button(ctx, BUTTONS.recharge, !busy && (here.kind === 'depot' || here.kind === 'relay'), C.amber);

  // Scan timing bar.
  ctx.textAlign = 'left';
  ctx.fillStyle = C.dim;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('SIGNAL SCAN — lock the needle in the green', x, 432);
  const bx = x, bw = 332, by = 442;
  ctx.fillStyle = '#101d38';
  rr(ctx, bx, by, bw, 26, 8); ctx.fill();
  if (g.scan) {
    const [lo, hi] = g.scan.zone;
    ctx.fillStyle = 'rgba(94,224,138,0.75)';
    ctx.fillRect(bx + lo * bw, by + 3, (hi - lo) * bw, 20);
    ctx.fillStyle = '#eafff1';
    ctx.fillRect(bx + ((lo + hi) / 2) * bw - 1.5, by + 3, 3, 20);
    const nx = bx + g.scan.pos * bw;
    ctx.fillStyle = g.scan.result === 'miss' ? C.red : '#ffffff';
    ctx.fillRect(nx - 2.5, by - 5, 5, 36);
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillStyle = g.scan.result === 'miss' ? C.red : C.green;
    ctx.fillText(
      g.scan.result === 'perfect' ? 'PERFECT LOCK!' :
      g.scan.result === 'good' ? 'DECODED ✓' :
      g.scan.result === 'miss' ? 'MISSED ✕' : 'SPACE TO LOCK!',
      x, by + 52);
  } else {
    ctx.fillStyle = C.faint;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(here.kind === 'beacon' && !g.decoded[here.msg]
      ? 'Beacon in range — press Space to scan.'
      : 'Park on a glowing ◆ beacon to scan.', x, by + 52);
  }

  // Notice line.
  ctx.font = '600 14.5px system-ui, sans-serif';
  ctx.fillStyle = g.noticeKind === 'bad' ? C.red : g.noticeKind === 'good' ? C.green : C.ink;
  wrap(ctx, g.notice, x, 548, 332, 19);

  // Decoded log.
  ctx.fillStyle = C.dim;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('DECODED LOG', x, 612);
  let y = 634;
  if (!g.log.length) {
    ctx.fillStyle = C.faint;
    ctx.font = 'italic 600 13.5px system-ui, sans-serif';
    y = wrap(ctx, '…static… five voices are still out there.', x, y, 332, 18);
  }
  for (const idx of g.log.slice(-3)) {
    ctx.fillStyle = C.cyan;
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.fillText(MESSAGES[idx].from, x, y);
    y += 16;
    ctx.fillStyle = C.ink;
    ctx.font = '600 13.5px system-ui, sans-serif';
    y = wrap(ctx, `“${MESSAGES[idx].text}”`, x, y, 332, 17) + 8;
  }
}

function overlay(ctx, title, colour, lines, btn) {
  ctx.fillStyle = 'rgba(3,6,14,0.78)';
  ctx.fillRect(0, 0, 1280, 800);
  ctx.fillStyle = 'rgba(8,16,34,0.96)';
  rr(ctx, 290, 96, 700, 600, 20); ctx.fill();
  ctx.strokeStyle = colour; ctx.lineWidth = 2.5;
  rr(ctx, 290, 96, 700, 600, 20); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = colour;
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.fillText(title, 640, 176);
  ctx.fillStyle = C.ink;
  ctx.font = '600 18px system-ui, sans-serif';
  let y = 228;
  for (const line of lines) {
    if (line.startsWith('## ')) {
      ctx.fillStyle = C.cyan;
      ctx.font = '800 15px system-ui, sans-serif';
      ctx.fillText(line.slice(3), 640, y);
      ctx.fillStyle = C.ink;
      ctx.font = '600 17px system-ui, sans-serif';
    } else if (line) {
      ctx.fillText(line, 640, y);
    }
    y += 30;
  }
  button(ctx, btn, true, colour);
}

export function draw(ctx, g, t) {
  drawSky(ctx, t);
  drawLanes(ctx, g);
  for (const node of NODES) drawNode(ctx, g, node, t);
  drawProbe(ctx, g, t);
  drawHud(ctx, g);
  drawPanel(ctx, g);
  if (g.flareFlash > 0) {
    ctx.fillStyle = `rgba(255,150,60,${Math.min(0.4, g.flareFlash * 0.45)})`;
    ctx.fillRect(0, 0, 1280, 800);
    ctx.fillStyle = '#fff3e0';
    ctx.font = '900 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('☀ SOLAR FLARE ☀', 440, 110);
  }
  if (g.paused && g.screen === 'play') {
    ctx.fillStyle = 'rgba(3,6,14,0.6)';
    ctx.fillRect(0, 0, 1280, 800);
    ctx.fillStyle = C.ink;
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — P to resume', 640, 410);
  }
  if (g.screen === 'start') {
    overlay(ctx, 'SIGNAL LOST', C.cyan, [
      'DEEP RELAY — you are the last relay operator.',
      'Five beacons hold the crew’s final messages.',
      'Route your probe, scan each signal, decode all 5',
      'before energy or the 40-hour window runs out.',
      '## CONTROLS',
      'Click a node (or ← →) to select · 1 SAFE lane · 2 FAST lane',
      'Space scan / lock the needle in the green · R recharge',
      'P pause · R restart after the end',
      '## THE TWIST',
      'Fast lanes save hours but can trip a solar flare —',
      'a flared node is cut from the network for 22 seconds.',
      'Depots (+) recharge the probe. Plan the loop!',
    ], BUTTONS.start);
  } else if (g.screen === 'end') {
    const lines = g.won
      ? [
          'All five messages decoded. Somewhere out there,',
          'a crew just heard their names called home.',
          '',
          `Energy left ${Math.floor(g.energy)} · time left ${g.hours.toFixed(1)}h`,
          `Scans ${g.scans} · perfect locks ${g.perfects} · flares survived ${g.flares}`,
          `Recharges ${g.recharges} · mission time ${Math.floor(g.elapsed)}s`,
        ]
      : [
          g.notice,
          `You recovered ${decodedCount(g)} of 5 messages.`,
          '',
          `Scans ${g.scans} · perfect locks ${g.perfects} · flares ${g.flares}`,
          'Tip: recharge at depots, and save FAST lanes',
          'for when the clock — not the battery — is dying.',
        ];
    overlay(ctx, g.won ? 'RELAY RESTORED' : 'SIGNAL LOST', g.won ? C.green : C.red,
      [...lines, '', '', ''], BUTTONS.restart);
  }
}
