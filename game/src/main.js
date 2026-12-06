// Boot, input and the frame loop for Signal Lost: Deep Relay.
// Keyboard + mouse, fully offline. ?shot=start|play|decode|end renders a
// deterministic real-gameplay scene (used for the entry screenshots).

import { NODES } from './config.js';
import { newGame, update, launch, startScan, lockScan, recharge } from './world.js';
import { draw, BUTTONS } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

let g = newGame(7);
let lastNotice = '';

function begin() {
  g = newGame(7 + Math.floor(Math.random() * 100000));
  g.screen = 'play';
}

function announce() {
  if (g.notice !== lastNotice) {
    lastNotice = g.notice;
    status.textContent = g.notice;
  }
}

function cycleSelection(dir) {
  const ids = NODES.map((n) => n.id);
  let i = ids.indexOf(g.selected);
  i = (i + dir + ids.length) % ids.length;
  g.selected = ids[i];
}

function pressSpace() {
  if (g.screen === 'start') { begin(); return; }
  if (g.screen === 'end') return;
  if (g.scan && !g.scan.result) lockScan(g);
  else if (!g.scan) startScan(g);
}

window.addEventListener('keydown', (e) => {
  const k = e.key;
  if ([' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(k)) e.preventDefault();
  if (k === ' ' || k === 'Enter') {
    if (g.screen === 'end' && k === 'Enter') begin();
    else pressSpace();
  } else if (k === '1') launch(g, 'safe');
  else if (k === '2') launch(g, 'fast');
  else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'a' || k === 'A') cycleSelection(-1);
  else if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'd' || k === 'D') cycleSelection(1);
  else if (k === 'r' || k === 'R') {
    if (g.screen === 'end') begin();
    else recharge(g);
  } else if (k === 'p' || k === 'P' || k === 'Escape') {
    if (g.screen === 'play') g.paused = !g.paused;
  }
});

function toStage(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) / r.width) * 1280,
    y: ((e.clientY - r.top) / r.height) * 800,
  };
}

const inBtn = (p, b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;

canvas.addEventListener('pointerdown', (e) => {
  const p = toStage(e);
  if (g.screen === 'start') { if (inBtn(p, BUTTONS.start)) begin(); return; }
  if (g.screen === 'end') { if (inBtn(p, BUTTONS.restart)) begin(); return; }
  if (g.scan && !g.scan.result) { lockScan(g); return; }
  if (inBtn(p, BUTTONS.safe)) { launch(g, 'safe'); return; }
  if (inBtn(p, BUTTONS.fast)) { launch(g, 'fast'); return; }
  if (inBtn(p, BUTTONS.scan)) { startScan(g); return; }
  if (inBtn(p, BUTTONS.recharge)) { recharge(g); return; }
  // Nearest node within reach becomes the selection.
  let best = null;
  let bestD = 46;
  for (const n of NODES) {
    const d = Math.hypot(n.x - p.x, n.y - p.y);
    if (d < bestD) { bestD = d; best = n; }
  }
  if (best) g.selected = best.id;
});

canvas.addEventListener('dblclick', () => {
  if (g.screen === 'play') launch(g, 'safe');
});

// Deterministic screenshot scenes: real states built through the same rules.
function applyShot(name) {
  g = newGame(7);
  if (name === 'start') return;
  g.screen = 'play';
  if (name === 'play') {
    g.at = 4; g.selected = 7;
    g.energy = 61; g.hours = 31.2;
    g.decoded[0] = true; g.log = [0];
    g.darkUntil[8] = 14;
    g.notice = 'SOLAR FLARE! Hollow Choir is cut from the network for 22s.';
    g.noticeKind = 'bad';
  } else if (name === 'decode') {
    g.at = 7; g.selected = 10;
    g.energy = 52; g.hours = 24.6;
    g.decoded[0] = true; g.decoded[1] = true; g.log = [0, 1];
    startScan(g);
    if (g.scan) g.scan.pos = (g.scan.zone[0] + g.scan.zone[1]) / 2 - 0.05;
    g.notice = 'Scanning… press Space again to lock inside the green zone!';
    g.noticeKind = 'info';
  } else if (name === 'end') {
    g.at = 12; g.selected = 12;
    g.energy = 34; g.hours = 18.4;
    g.decoded = [true, true, true, true, true];
    g.log = [0, 1, 2, 3, 4];
    g.scans = 7; g.perfects = 2; g.flares = 1; g.recharges = 2; g.elapsed = 214;
    g.screen = 'end';
    g.won = true;
    g.notice = 'All five messages decoded. The relay held.';
    g.noticeKind = 'good';
  }
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) applyShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(g, dt);
  draw(ctx, g, now / 1000);
  announce();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
