// Game state and rules for Signal Lost: Deep Relay.
// Pure logic: no canvas, no DOM. render.js draws this, main.js feeds it input.

import { NODES, LANES, MESSAGES, TUNING } from './config.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function laneLength(a, b) {
  return dist(NODES[a], NODES[b]);
}

export function newGame(seed = 7) {
  return {
    screen: 'start', // start | play | end
    seed,
    rngState: seed >>> 0 || 1,
    energy: TUNING.startEnergy,
    hours: TUNING.startHours,
    at: 0,                 // node the probe sits on
    selected: 2,           // node highlighted for routing
    decoded: [false, false, false, false, false],
    log: [],               // decoded message indexes, in order
    notice: 'Select a node, then launch SAFE (1) or FAST (2).',
    noticeKind: 'info',
    travel: null,          // { path, seg, t, mode, dest }
    scan: null,            // { node, pos, dir, speed, zone, result, resultT }
    darkUntil: {},         // nodeId -> seconds remaining while flare-cut
    flareFlash: 0,         // seconds of screen flash left
    paused: false,
    won: false,
    elapsed: 0,
    scans: 0,
    perfects: 0,
    flares: 0,
    recharges: 0,
  };
}

// Small deterministic RNG so a run (and the screenshot scenes) is reproducible.
export function rand(g) {
  g.rngState = (g.rngState * 1664525 + 1013904223) >>> 0;
  return g.rngState / 4294967296;
}

export function isDark(g, id) {
  return (g.darkUntil[id] || 0) > 0;
}

export function decodedCount(g) {
  return g.decoded.filter(Boolean).length;
}

// Dijkstra over lanes, skipping flare-cut nodes (the probe's own node and the
// destination are always allowed as endpoints so you can never be trapped).
export function findPath(g, from, to) {
  if (from === to) return [from];
  const prev = new Map([[from, null]]);
  const cost = new Map([[from, 0]]);
  const open = [from];
  while (open.length) {
    open.sort((a, b) => cost.get(a) - cost.get(b));
    const cur = open.shift();
    if (cur === to) break;
    for (const [a, b] of LANES) {
      const next = a === cur ? b : b === cur ? a : null;
      if (next === null) continue;
      if (next !== to && isDark(g, next)) continue;
      const c = cost.get(cur) + laneLength(cur, next);
      if (c < (cost.get(next) ?? Infinity)) {
        cost.set(next, c);
        prev.set(next, cur);
        if (!open.includes(next)) open.push(next);
      }
    }
  }
  if (!prev.has(to)) return null;
  const path = [];
  for (let n = to; n !== null; n = prev.get(n)) path.unshift(n);
  return path;
}

export function routeQuote(g, to, mode) {
  const path = findPath(g, g.at, to);
  if (!path || path.length < 2) return null;
  let px = 0;
  for (let i = 1; i < path.length; i++) px += laneLength(path[i - 1], path[i]);
  const fast = mode === 'fast';
  return {
    path,
    px,
    hours: px * TUNING.safeTimePerPx * (fast ? TUNING.fastTimeMul : 1),
    energy: px * TUNING.safeEnergyPerPx * (fast ? TUNING.fastEnergyMul : 1),
  };
}

function say(g, text, kind = 'info') {
  g.notice = text;
  g.noticeKind = kind;
}

function checkEnd(g) {
  if (decodedCount(g) >= MESSAGES.length) {
    g.screen = 'end';
    g.won = true;
    say(g, 'All five messages decoded. The relay held.', 'good');
    return true;
  }
  if (g.energy <= 0) {
    g.energy = 0;
    g.screen = 'end';
    g.won = false;
    say(g, 'Probe batteries are flat. The signal fades.', 'bad');
    return true;
  }
  if (g.hours <= 0) {
    g.hours = 0;
    g.screen = 'end';
    g.won = false;
    say(g, 'The window closed. Whatever they said, it stays lost.', 'bad');
    return true;
  }
  return false;
}

export function launch(g, mode) {
  if (g.screen !== 'play' || g.travel || g.scan || g.paused) return false;
  const dest = g.selected;
  if (dest === g.at) { say(g, 'The probe is already here. Scan (Space) or pick another node.'); return false; }
  if (isDark(g, dest)) { say(g, `${NODES[dest].name} is flare-cut and dark. Wait for it to relight.`, 'bad'); return false; }
  const q = routeQuote(g, dest, mode);
  if (!q) { say(g, 'No open lane reaches that node right now.', 'bad'); return false; }
  if (q.energy > g.energy) { say(g, `Not enough energy: needs ${Math.ceil(q.energy)}, you have ${Math.floor(g.energy)}. Recharge at a depot.`, 'bad'); return false; }
  if (q.hours > g.hours) { say(g, 'Not enough time left for that route.', 'bad'); return false; }
  g.energy -= q.energy;
  g.hours -= q.hours;
  g.travel = { path: q.path, seg: 0, t: 0, mode, dest };
  say(g, mode === 'fast'
    ? `FAST lane to ${NODES[dest].name} — flare risk ${Math.round(TUNING.flareChance * 100)}%.`
    : `SAFE lane to ${NODES[dest].name}. Slow, shielded, certain.`);
  return true;
}

function arrive(g) {
  const dest = g.travel.dest;
  const mode = g.travel.mode;
  g.at = dest;
  g.travel = null;
  const node = NODES[dest];
  // The twist: a fast lane can trip a solar flare that cuts a node out of
  // the network for a while — sometimes the very node you just reached.
  if (mode === 'fast' && rand(g) < TUNING.flareChance) {
    g.flares++;
    g.flareFlash = 0.9;
    const candidates = NODES.map((n) => n.id).filter((id) => id !== g.at && !isDark(g, id));
    const cut = candidates[Math.floor(rand(g) * candidates.length)];
    g.darkUntil[cut] = TUNING.flareCutSeconds;
    say(g, `SOLAR FLARE! ${NODES[cut].name} is cut from the network for ${TUNING.flareCutSeconds}s.`, 'bad');
  } else if (node.kind === 'beacon' && !g.decoded[node.msg]) {
    say(g, `${node.name} is whispering. Press Space to scan the signal.`, 'good');
  } else if (node.kind === 'depot' || node.kind === 'relay') {
    say(g, `${node.name}. Press R to recharge (+${TUNING.rechargeEnergy} energy, ${TUNING.rechargeHours}h).`);
  } else {
    say(g, `Holding at ${node.name}. Pick the next node.`);
  }
  checkEnd(g);
}

export function startScan(g) {
  if (g.screen !== 'play' || g.travel || g.paused) return false;
  const node = NODES[g.at];
  if (node.kind !== 'beacon' || g.decoded[node.msg]) {
    say(g, 'Nothing to scan here — park the probe on a glowing beacon.');
    return false;
  }
  if (g.energy < TUNING.scanEnergy) { say(g, 'Too little energy to scan. Recharge first.', 'bad'); return false; }
  g.energy -= TUNING.scanEnergy;
  g.hours -= TUNING.scanHours;
  g.scans++;
  const width = 0.20 - decodedCount(g) * 0.018; // later beacons are fussier
  const centre = 0.25 + rand(g) * 0.5;
  g.scan = {
    node: g.at, pos: 0, dir: 1,
    speed: 0.85 + decodedCount(g) * 0.14,
    zone: [centre - width / 2, centre + width / 2],
    result: null, resultT: 0,
  };
  say(g, 'Scanning… press Space again to lock inside the green zone!');
  return true;
}

export function lockScan(g) {
  if (!g.scan || g.scan.result) return false;
  const s = g.scan;
  const [lo, hi] = s.zone;
  const centre = (lo + hi) / 2;
  if (s.pos >= lo && s.pos <= hi) {
    const perfect = Math.abs(s.pos - centre) <= (hi - lo) * 0.16;
    const node = NODES[s.node];
    g.decoded[node.msg] = true;
    g.log.push(node.msg);
    s.result = perfect ? 'perfect' : 'good';
    if (perfect) {
      g.perfects++;
      g.energy = Math.min(TUNING.maxEnergy, g.energy + TUNING.perfectBonus);
      say(g, `PERFECT LOCK — ${node.name} decoded, +${TUNING.perfectBonus} energy harvested.`, 'good');
    } else {
      say(g, `Decoded ${node.name}. ${decodedCount(g)}/5 messages recovered.`, 'good');
    }
  } else {
    s.result = 'miss';
    say(g, 'Lock missed — the signal slipped. Energy spent; scan again.', 'bad');
  }
  s.resultT = 1.15;
  return true;
}

export function recharge(g) {
  if (g.screen !== 'play' || g.travel || g.scan || g.paused) return false;
  const node = NODES[g.at];
  if (node.kind !== 'depot' && node.kind !== 'relay') {
    say(g, 'Recharge only works at Relay Prime or a depot (amber squares).');
    return false;
  }
  if (g.energy >= TUNING.maxEnergy - 1) { say(g, 'Batteries are already full.'); return false; }
  g.energy = Math.min(TUNING.maxEnergy, g.energy + TUNING.rechargeEnergy);
  g.hours -= TUNING.rechargeHours;
  g.recharges++;
  say(g, `Recharged at ${node.name}: energy ${Math.floor(g.energy)}, ${TUNING.rechargeHours}h spent.`, 'good');
  checkEnd(g);
  return true;
}

export function probePos(g) {
  if (!g.travel) return { x: NODES[g.at].x, y: NODES[g.at].y };
  const { path, seg, t } = g.travel;
  const a = NODES[path[seg]];
  const b = NODES[path[seg + 1]];
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

export function update(g, dt) {
  if (g.screen !== 'play' || g.paused) return;
  g.elapsed += dt;
  g.hours -= TUNING.idleHoursPerSec * dt;
  if (g.flareFlash > 0) g.flareFlash -= dt;
  for (const id of Object.keys(g.darkUntil)) {
    g.darkUntil[id] -= dt;
    if (g.darkUntil[id] <= 0) {
      delete g.darkUntil[id];
      say(g, `${NODES[id].name} relit — back on the network.`, 'good');
    }
  }
  if (g.travel) {
    const { path, seg } = g.travel;
    const len = laneLength(path[seg], path[seg + 1]);
    g.travel.t += (TUNING.travelPxPerSec * dt) / len;
    while (g.travel && g.travel.t >= 1) {
      g.travel.t -= 1;
      g.travel.seg++;
      if (g.travel.seg >= path.length - 1) arrive(g);
    }
  }
  if (g.scan) {
    const s = g.scan;
    if (s.result) {
      s.resultT -= dt;
      if (s.resultT <= 0) { g.scan = null; checkEnd(g); }
    } else {
      s.pos += s.dir * s.speed * dt;
      if (s.pos > 1) { s.pos = 1; s.dir = -1; }
      if (s.pos < 0) { s.pos = 0; s.dir = 1; }
    }
  }
  if (g.screen === 'play') checkEnd(g);
}
