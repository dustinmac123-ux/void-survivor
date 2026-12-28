(() => {
'use strict';

// ---------------------------------------------------------------- page check
// No page swap. If the page is an old copy and key parts are missing,
// show simple reload instructions and do not load the game.
const NEED_IDS = ['game', 'title', 'titleStartBtn', 'titleCredits', 'hangar', 'hangarCredits',
  'shipPick', 'shipMsg', 'trinketLine', 'perkList', 'trinketList', 'launchBtn', 'backBtn',
  'build', 'buildWeapons', 'buildModules', 'emp', 'empfill', 'empText', 'hpfill', 'hptext',
  'timer', 'kills', 'lvl', 'luck', 'xpfill', 'xptext', 'levelup', 'levelupSub', 'cards',
  'rerollBtn', 'skipBtn', 'pause', 'gameover', 'goTime', 'goKills', 'goLevel', 'goCredits',
  'goTotal', 'hangarBtn', 'titleBtn', 'statPanel', 'statList', 'buildTag'];
if (NEED_IDS.some(id => !document.getElementById(id))) {
  window.__voidStale = true;
  const show = () => {
    if (document.getElementById('staleMsg')) return;
    const panel = document.querySelector('#title .panel') || document.body || document.documentElement;
    if (!panel) return;
    const el = document.createElement('div');
    el.id = 'staleMsg';
    el.style.cssText = 'margin-top:10px;font-size:12px;color:#ffd166;line-height:1.5;';
    el.textContent = 'This page is an old copy. Reload the preview (press F5 or the reload button) to load the current build.';
    panel.appendChild(el);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show);
  else show();
  return;
}

// ---------------------------------------------------------------- setup
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, DPR = 1;

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const dist2 = (ax, ay, bx, by) => { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; };
const segDist2 = (px, py, x1, y1, x2, y2) => {
  const vx = x2 - x1, vy = y2 - y1;
  const len2 = vx * vx + vy * vy || 1;
  const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / len2));
  return dist2(px, py, x1 + vx * t, y1 + vy * t);
};
const wrap = (v, m) => ((v % m) + m) % m;
const fmtTime = s => {
  const m = Math.floor(s / 60), sec = Math.floor(s % 60);
  return String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
};

// ---------------------------------------------------------------- dom
const hpFill = document.getElementById('hpfill');
const hpText = document.getElementById('hptext');
const timerEl = document.getElementById('timer');
const killsEl = document.getElementById('kills');
const lvlEl = document.getElementById('lvl');
const luckEl = document.getElementById('luck');
const xpFill = document.getElementById('xpfill');
const xpText = document.getElementById('xptext');
const buildEl = document.getElementById('build');
const buildWeapons = document.getElementById('buildWeapons');
const buildModules = document.getElementById('buildModules');
const empEl = document.getElementById('emp');
const empFill = document.getElementById('empfill');
const empText = document.getElementById('empText');
const titleEl = document.getElementById('title');
const hangarEl = document.getElementById('hangar');
const levelupEl = document.getElementById('levelup');
const levelupSub = document.getElementById('levelupSub');
const cardsEl = document.getElementById('cards');
const pauseEl = document.getElementById('pause');
const gameoverEl = document.getElementById('gameover');
const goTime = document.getElementById('goTime');
const goKills = document.getElementById('goKills');
const goLevel = document.getElementById('goLevel');
const goCredits = document.getElementById('goCredits');
const goTotal = document.getElementById('goTotal');
const titleCredits = document.getElementById('titleCredits');
const hangarCredits = document.getElementById('hangarCredits');
const perkList = document.getElementById('perkList');
const trinketList = document.getElementById('trinketList');
const shipPick = document.getElementById('shipPick');
const shipMsg = document.getElementById('shipMsg');
const trinketLine = document.getElementById('trinketLine');
const rerollBtn = document.getElementById('rerollBtn');
const skipBtn = document.getElementById('skipBtn');
const statPanel = document.getElementById('statPanel');
const statList = document.getElementById('statList');

// ---------------------------------------------------------------- save + perks
const SAVE_KEY = 'voidSurvivorSave_v1';
const PERKS = [
  { id: 'might',   name: 'WEAPON CALIBRATION', icon: '🔥', desc: '+10% starting damage',          max: 5, cost: 40 },
  { id: 'vigor',   name: 'REINFORCED HULL',    icon: '🛡️', desc: '+20 starting hull',             max: 5, cost: 30 },
  { id: 'rapid',   name: 'FIRING SYSTEM',      icon: '⚡', desc: '+8% starting fire rate',        max: 5, cost: 40 },
  { id: 'agility', name: 'ENGINE TUNING',      icon: '🛸', desc: '+5% starting speed',            max: 5, cost: 30 },
  { id: 'armor',   name: 'HARDENED PLATING',   icon: '🧱', desc: '+8% damage reduction',          max: 5, cost: 45 },
  { id: 'regen',   name: 'AUTO REPAIR',        icon: '💚', desc: '+0.2 hull repair per second',   max: 5, cost: 45 },
  { id: 'magnet',  name: 'SALVAGE BEAM',       icon: '🧲', desc: '+15% pickup range',             max: 4, cost: 25 },
  { id: 'greed',   name: 'CRYSTAL SCANNER',    icon: '💠', desc: '+10% XP gain',                  max: 5, cost: 35 },
  { id: 'fortune', name: 'LUCKY CHARM',        icon: '🍀', desc: '+10% credits earned',           max: 5, cost: 50 },
  { id: 'emp',     name: 'EMP GENERATOR',      icon: '📡', desc: 'Stronger EMP pulse, shorter cooldown', max: 5, cost: 50 },
];

// Ships. Each ship has starting stats and sometimes starting items.
// A ship with a cost must be unlocked with credits first.
const SHIPS = [
  { id: 'scout',   name: 'SCOUT',   icon: '🚀', shape: 'arrow', color: '#0f2a4a', stroke: '#38bdf8', cockpit: '#7fe7ff', glow: '56, 189, 248',
    desc: 'Fast: +15% speed, +20% pickup range', apply: st => { st.speed *= 1.15; st.pickup *= 1.2; }, items: {} },
  { id: 'gunner',  name: 'GUNNER',  icon: '🔫', shape: 'wide',  color: '#3a1a0a', stroke: '#ff9f43', cockpit: '#ffd8a8', glow: '255, 159, 67',
    desc: 'Starts with SIDE CANNONS Lv 2', apply: () => {}, items: { multi: 2 } },
  { id: 'warden',  name: 'WARDEN',  icon: '🛡️', shape: 'round', color: '#0c2e26', stroke: '#1de9b6', cockpit: '#b8fff0', glow: '29, 233, 182',
    desc: 'Heavy: +40 hull, +1 armor', apply: st => { st.maxHp += 40; st.armor += 1; }, items: {} },
  { id: 'lancer',  name: 'LANCER',  icon: '🔆', shape: 'long',  color: '#2a0f3a', stroke: '#e879f9', cockpit: '#ffd6ff', glow: '232, 121, 249',
    desc: 'Starts with BEAM LANCE Lv 2, +10% damage', cost: 200, apply: st => { st.damage *= 1.1; }, items: { laser: 2 } },
  { id: 'hive',    name: 'HIVE',    icon: '🛰️', shape: 'wide',  color: '#2c2608', stroke: '#ffd166', cockpit: '#fff3c4', glow: '255, 209, 102',
    desc: 'Starts with WING DRONES Lv 2, +1 luck', cost: 350, apply: st => { st.luck += 1; }, items: { drone: 2 } },
  { id: 'phoenix', name: 'PHOENIX', icon: '🐦', shape: 'arrow', color: '#3a0f1c', stroke: '#ff6b81', cockpit: '#ffd0dc', glow: '255, 107, 129',
    desc: 'Starts with ENERGY SHIELD Lv 1, NANO REPAIR Lv 1, +0.5 repair per second', cost: 500,
    apply: st => { st.regen += 0.5; }, items: { shield: 1, regen: 1 } },
];
const SHIP_BY_ID = {};
for (const s of SHIPS) SHIP_BY_ID[s.id] = s;

// Trinkets. Bought in the shop, used up when the next run starts.
const TRINKETS = [
  { id: 't_dmg',     name: 'OVERCHARGE',    icon: '⚡', desc: '+40% damage for one run',           cost: 60, apply: st => { st.damage *= 1.4; } },
  { id: 't_hull',    name: 'BULWARK PLATE', icon: '🛡️', desc: '+60 starting hull for one run',      cost: 45, apply: st => { st.maxHp += 60; } },
  { id: 't_speed',   name: 'AFTERBURNER',   icon: '🚀', desc: '+20% speed for one run',            cost: 40, apply: st => { st.speed *= 1.2; } },
  { id: 't_xp',      name: 'MEMORY CORE',   icon: '💠', desc: '+50% XP gain for one run',          cost: 50, apply: st => { st.xpMult *= 1.5; } },
  { id: 't_luck',    name: 'GOLDEN DICE',   icon: '🎲', desc: '+2 luck for one run',               cost: 55, apply: st => { st.luck += 2; } },
  { id: 't_credits', name: 'BOUNTY CHIP',   icon: '🪙', desc: '+30% credits from this run',        cost: 40, apply: st => { st.creditMult += 0.3; } },
  { id: 't_reroll',  name: 'SPARE ROLL',    icon: '♻️', desc: 'Start this run with 2 extra rerolls', cost: 30, apply: () => {} },
  { id: 't_emp',     name: 'EMP CAPACITOR', icon: '📡', desc: 'EMP counts as +1 level this run',    cost: 45, apply: () => {} },
];

const save = { credits: 0, perks: {}, ships: {}, ship: '', trinkets: {} };
// Read the save with care. A broken or hand-edited save must not break the game.
try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) {
    const d = JSON.parse(raw) || {};
    const num = v => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? n : 0; };
    const isMap = v => !!v && typeof v === 'object' && !Array.isArray(v);
    const flags = v => {
      const out = {};
      if (isMap(v)) for (const k in v) if (v[k] === true || v[k] === 1) out[k] = true;
      return out;
    };
    save.credits = num(d.credits);
    save.perks = {};
    if (isMap(d.perks)) {
      for (const k in d.perks) { const n = num(d.perks[k]); if (n) save.perks[k] = n; }
    }
    save.ships = flags(d.ships);
    save.ship = typeof d.ship === 'string' ? d.ship : '';
    save.trinkets = flags(d.trinkets);
  }
} catch (_) {}

function saveGame() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (_) {}
}

const pk = id => save.perks[id] || 0;

function shipUsable(s) {
  return !s.cost || !!save.ships[s.id];
}
function currentShip() {
  const s = SHIP_BY_ID[save.ship];
  return (s && shipUsable(s)) ? s : SHIPS[0];
}

function renderShips() {
  const picked = currentShip().id;
  shipPick.innerHTML = '';
  for (const s of SHIPS) {
    const owned = shipUsable(s);
    const sel = s.id === picked;
    const btn = document.createElement('button');
    btn.className = 'ship' + (sel ? ' sel' : '') + (owned ? '' : ' locked');
    btn.innerHTML =
      '<div class="ship-icon">' + s.icon + '</div>' +
      '<div class="ship-name">' + s.name + '</div>' +
      '<div class="ship-desc">' + s.desc + '</div>' +
      '<div class="ship-state">' + (owned ? (sel ? 'SELECTED' : 'PICK') : 'LOCKED · ' + s.cost + ' CR') + '</div>';
    btn.addEventListener('click', () => pickShip(s.id));
    shipPick.appendChild(btn);
  }
}

function pickShip(id) {
  const s = SHIP_BY_ID[id];
  if (!s) return;
  if (!shipUsable(s)) {
    if (save.credits < s.cost) {
      shipMsg.textContent = 'Need ' + (s.cost - save.credits) + ' more credits to unlock ' + s.name + '.';
      return;
    }
    save.credits -= s.cost;
    save.ships[id] = true;
    shipMsg.textContent = s.name + ' unlocked and selected.';
  } else {
    shipMsg.textContent = '';
  }
  save.ship = id;
  saveGame();
  updateCreditsUI();
}

function renderTrinketLine() {
  const list = TRINKETS.filter(t => save.trinkets[t.id]);
  trinketLine.textContent = list.length
    ? 'FOR NEXT RUN: ' + list.map(t => t.name).join(', ')
    : 'NO TRINKETS FOR THE NEXT RUN';
}

function updateCreditsUI() {
  titleCredits.textContent = save.credits;
  hangarCredits.textContent = save.credits;
  renderShips();
  renderTrinketLine();
}

function makeRow(item, lvText, btnText, disabled, onClick) {
  const row = document.createElement('div');
  row.className = 'perk';
  row.innerHTML =
    '<div class="perk-icon">' + item.icon + '</div>' +
    '<div class="perk-info">' +
      '<div class="perk-name">' + item.name + (lvText ? '<span class="perk-lv">' + lvText + '</span>' : '') + '</div>' +
      '<div class="perk-desc">' + item.desc + '</div>' +
    '</div>';
  const btn = document.createElement('button');
  btn.className = 'btn small';
  btn.textContent = btnText;
  btn.disabled = disabled;
  if (!disabled) btn.addEventListener('click', onClick);
  row.appendChild(btn);
  return row;
}

function renderShop() {
  updateCreditsUI();
  perkList.innerHTML = '';
  for (const perk of PERKS) {
    const lv = pk(perk.id);
    const maxed = lv >= perk.max;
    const cost = perk.cost * (lv + 1);
    perkList.appendChild(makeRow(perk, 'Lv ' + lv + ' / ' + perk.max,
      maxed ? 'MAX' : cost + ' CR', maxed || save.credits < cost, () => buyPerk(perk.id)));
  }
  trinketList.innerHTML = '';
  for (const t of TRINKETS) {
    const owned = !!save.trinkets[t.id];
    trinketList.appendChild(makeRow(t, '', owned ? 'READY' : t.cost + ' CR',
      owned || save.credits < t.cost, () => buyTrinket(t.id)));
  }
}

function buyPerk(id) {
  const perk = PERKS.find(p => p.id === id);
  if (!perk) return;
  const lv = pk(id);
  const cost = perk.cost * (lv + 1);
  if (lv >= perk.max || save.credits < cost) return;
  save.credits -= cost;
  save.perks[id] = lv + 1;
  saveGame();
  renderShop();
}

function buyTrinket(id) {
  const t = TRINKETS.find(x => x.id === id);
  if (!t) return;
  if (save.trinkets[t.id] || save.credits < t.cost) return;
  save.credits -= t.cost;
  save.trinkets[t.id] = true;
  saveGame();
  renderShop();
}

// Menu flow: title -> ship / level page -> game.
function openHangar() {
  shipMsg.textContent = '';
  renderShop();
  titleEl.classList.remove('show');
  gameoverEl.classList.remove('show');
  hangarEl.classList.add('show');
  // Drop focus so a hidden button can not take the Space key.
  if (document.activeElement) document.activeElement.blur();
}

function showTitle() {
  hangarEl.classList.remove('show');
  gameoverEl.classList.remove('show');
  updateCreditsUI();
  titleEl.classList.add('show');
}

document.getElementById('titleStartBtn').addEventListener('click', openHangar);
document.getElementById('launchBtn').addEventListener('click', startRun);
document.getElementById('backBtn').addEventListener('click', showTitle);
document.getElementById('hangarBtn').addEventListener('click', openHangar);
document.getElementById('titleBtn').addEventListener('click', showTitle);
rerollBtn.addEventListener('click', rerollChoices);
skipBtn.addEventListener('click', skipUpgrade);

// ---------------------------------------------------------------- ship stats
const r1 = v => Math.round(v * 10) / 10;
const STAT_DEFS = [
  ['ship',     'SHIP',        () => (SHIP_BY_ID[state.ship] || SHIPS[0]).name],
  ['damage',   'ATTACK',      () => r1(player.damage)],
  ['fireRate', 'FIRE RATE',   () => r1(player.fireRate) + ' /s'],
  ['shots',    'PROJECTILES', () => player.shots],
  ['pierce',   'PIERCE',      () => player.pierce],
  ['range',    'RANGE',       () => Math.round(player.range)],
  ['crit',     'CRIT CHANCE', () => Math.round(player.crit * 100) + '%'],
  ['critMult', 'CRIT DAMAGE', () => r1(player.critMult) + 'x'],
  ['maxHp',    'MAX HULL',    () => Math.round(player.maxHp)],
  ['armor',    'ARMOR',       () => player.armor
    ? player.armor + ' (-' + Math.round((1 - Math.pow(0.92, player.armor)) * 100) + '% dmg)'
    : '0'],
  ['regen',    'REPAIR',      () => r1(player.regen) + ' /s'],
  ['speed',    'SPEED',       () => Math.round(player.speed)],
  ['pickup',   'PICKUP',      () => Math.round(player.pickup)],
  ['xpMult',   'XP GAIN',     () => Math.round(player.xpMult * 100) + '%'],
  ['luck',     'LUCK',        () => Math.round(player.luck)],
  ['credits',  'CREDITS',     () => Math.round(player.creditMult * 100) + '%'],
  ['shield',   'SHIELD',      () => player.shield],
  ['emp',      'EMP LV',      () => empLevel()],
];
const statEls = {};
for (const [key, label] of STAT_DEFS) {
  const row = document.createElement('div');
  row.className = 'stat-row';
  const name = document.createElement('span');
  name.textContent = label;
  const val = document.createElement('b');
  row.appendChild(name);
  row.appendChild(val);
  statList.appendChild(row);
  statEls[key] = val;
}

function updateStats() {
  for (const [key, , fn] of STAT_DEFS) statEls[key].textContent = fn();
}

function toggleStats() {
  if (!state.started || state.over || state.choosing) return;
  state.showStats = !state.showStats;
  statPanel.classList.toggle('show', state.showStats);
  if (state.showStats) updateStats();
}

// ---------------------------------------------------------------- input
const keys = new Set();
const pointer = { active: false, x: 0, y: 0 };

window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (titleEl.classList.contains('show') || hangarEl.classList.contains('show')) {
    if (hangarEl.classList.contains('show')) {
      if (k === 'escape') showTitle();
      else if (k === ' ') startRun();
    } else if (k === 'enter' || k === ' ') {
      openHangar();
    }
    return;
  }
  if (k === 'tab') { e.preventDefault(); toggleStats(); return; }
  keys.add(k);
  if (k === 'p' || k === 'escape') togglePause();
  if (state.over && (k === 'r' || k === 'enter')) openHangar();
  if (state.choosing) {
    if (['1', '2', '3'].includes(k)) pickUpgrade(Number(k) - 1);
    else if (k === 'r') rerollChoices();
    else if (k === ' ') skipUpgrade();
  } else if (k === ' ' && !e.repeat) {
    useEmp();
  }
});
window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());

canvas.addEventListener('pointerdown', e => {
  pointer.active = true; pointer.x = e.clientX; pointer.y = e.clientY;
  try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
});
canvas.addEventListener('pointermove', e => {
  if (pointer.active) { pointer.x = e.clientX; pointer.y = e.clientY; }
});
const endPointer = () => { pointer.active = false; };
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

// ---------------------------------------------------------------- data
const BOSS_TIME = 900;
const BOSS_INTERVAL = 900;
const MAX_ENEMIES = 260;
const MAX_SLOTS = 5;
const FUSE_LVL = 5;
const DRONE_R = 78;
const MAP_R = 3000;
const TRACKER_N = 6;
const TRACKER_RADIUS = 150;
const TRACKER_TIME = 4.5;
const PICKUP_DEFS = {
  cache:  { r: 15, color: '#ffd166' },
  repair: { r: 15, color: '#7dff8a' },
  xp:     { r: 14, color: '#7fe7ff' },
};

const state = {
  started: false, over: false, paused: false, choosing: false, showStats: false, ship: '', trinkets: {},
  phase: 'waves', nextBossAt: BOSS_TIME, bossKills: 0,
  rerolls: 2, nextRerollAt: 180, bonusCredits: 0, synActive: [],
  time: 0, kills: 0, level: 1, xp: 0, xpNeed: 6,
  pendingLevels: 0, flash: 0, spawnTimer: 1,
  banner: '', bannerLife: 0,
};

const cam = { x: 0, y: 0 };
let player = null;
let bullets = [], enemies = [], gems = [], particles = [], missiles = [];
let enemyBullets = [], arcs = [], rings = [], mines = [], beams = [];
let boomerangs = [], vortices = [], turrets = [], cans = [];
let trackers = [], pickups = [];
let nextId = 1;
let currentChoices = [];

// Weapons and modules. Level has no cap. A run holds 5 of each.
// stats "st" gets one level of the item per call.
const BASE_UPGRADES = [
  // --- weapons
  { id: 'multi',   slot: 'weapon', name: 'SIDE CANNONS',    icon: '🔫', desc: '+1 bullet per shot',              apply: st => { st.shots += 1; } },
  { id: 'drone',   slot: 'weapon', name: 'WING DRONES',     icon: '🛰️', desc: '+1 orbiting drone',               apply: st => { st.drones += 1; } },
  { id: 'missile', slot: 'weapon', name: 'MISSILE PODS',    icon: '☄️', desc: '+1 homing missile',               apply: st => { st.missiles += 1; } },
  { id: 'nova',    slot: 'weapon', name: 'PULSE NOVA',      icon: '💥', desc: 'Shockwave hits nearby enemies',   apply: st => { st.nova += 1; } },
  { id: 'chain',   slot: 'weapon', name: 'ARC CHAIN',       icon: '🌩️', desc: 'Lightning jumps between enemies', apply: st => { st.chain += 1; } },
  { id: 'laser',   slot: 'weapon', name: 'BEAM LANCE',      icon: '🔆', desc: 'Piercing beam at nearest enemy',  apply: st => { st.laser += 1; } },
  { id: 'mine',    slot: 'weapon', name: 'PROXIMITY MINES', icon: '💣', desc: 'Drop mines that explode',         apply: st => { st.mine += 1; } },
  { id: 'swarm',   slot: 'weapon', name: 'HUNTER SWARM',    icon: '🐝', desc: '+1 orbiting blast orb',           apply: st => { st.swarm += 1; } },
  { id: 'boomerang', slot: 'weapon', name: 'RANG BLADES',   icon: '🪃', desc: 'Blades fly out and return',       apply: st => { st.boomerang += 1; } },
  { id: 'strike',  slot: 'weapon', name: 'ORBITAL STRIKE',  icon: '🎇', desc: 'Calls down blasts on enemies',    apply: st => { st.strike += 1; } },
  { id: 'vortex',  slot: 'weapon', name: 'GRAVITY WELL',    icon: '🌀', desc: 'Pulls and burns nearby enemies',  apply: st => { st.vortex += 1; } },
  { id: 'turret',  slot: 'weapon', name: 'SENTRY TURRET',   icon: '🤖', desc: 'Deploys a gun that fires for you', apply: st => { st.turret += 1; } },
  // --- modules
  { id: 'dmg',     slot: 'module', name: 'PLASMA COILS',    icon: '🔥', desc: '+25% damage',                     apply: st => { st.damage *= 1.25; } },
  { id: 'rate',    slot: 'module', name: 'COOLING VENTS',   icon: '⚡', desc: '+18% fire rate',                  apply: st => { st.fireRate *= 1.18; } },
  { id: 'pierce',  slot: 'module', name: 'PIERCING ROUNDS', icon: '➤',  desc: 'Shots pierce +1 enemy',           apply: st => { st.pierce += 1; } },
  { id: 'speed',   slot: 'module', name: 'THRUSTERS',       icon: '🛸', desc: '+10% ship speed',                 apply: st => { st.speed *= 1.10; } },
  { id: 'hull',    slot: 'module', name: 'HULL PLATING',    icon: '🛡️', desc: '+25 max hull, repair 25',         apply: st => { st.maxHp += 25; } },
  { id: 'magnet',  slot: 'module', name: 'TRACTOR BEAM',    icon: '🧲', desc: '+40% pickup range',               apply: st => { st.pickup *= 1.4; } },
  { id: 'xp',      slot: 'module', name: 'DATA UPLINK',     icon: '💠', desc: '+20% XP gain',                    apply: st => { st.xpMult *= 1.2; } },
  { id: 'crit',    slot: 'module', name: 'TARGETING AI',    icon: '🎯', desc: '+8% critical hit chance',         apply: st => { st.crit += 0.08; } },
  { id: 'focus',   slot: 'module', name: 'FOCUS LENS',      icon: '🔍', desc: '+0.25 critical hit damage',       apply: st => { st.critMult += 0.25; } },
  { id: 'armor',   slot: 'module', name: 'ABLATIVE ARMOR',  icon: '🧱', desc: 'Take 8% less damage',             apply: st => { st.armor += 1; } },
  { id: 'regen',   slot: 'module', name: 'NANO REPAIR',     icon: '💚', desc: 'Repair 0.6 hull per second',      apply: st => { st.regen += 0.6; } },
  { id: 'cryo',    slot: 'module', name: 'CRYO FIELD',      icon: '❄️', desc: 'Enemies near you move slower',    apply: st => { st.cryo += 1; } },
  { id: 'range',   slot: 'module', name: 'LONG-RANGE SENSORS', icon: '📡', desc: '+12% attack range',            apply: st => { st.range *= 1.12; } },
  { id: 'repair',  slot: 'module', name: 'FIELD REPAIR',    icon: '🔧', desc: 'Restore 40 hull',                 apply: () => {} },
  { id: 'thorns',  slot: 'module', name: 'REACTIVE PLATING', icon: '🦔', desc: 'Burst damage when you are hit',  apply: st => { st.thorns += 1; } },
  { id: 'leech',   slot: 'module', name: 'LEECH CORE',      icon: '🩸', desc: 'Repair hull for each kill',       apply: st => { st.leech += 1; } },
  { id: 'shield',  slot: 'module', name: 'ENERGY SHIELD',   icon: '🔵', desc: 'Blocks one hit, then recharges',  apply: st => { st.shield += 1; } },
  { id: 'credits', slot: 'module', name: 'SCRAP HARVESTER', icon: '🪙', desc: '+8% credits from the run',        apply: st => { st.creditMult += 0.08; } },
  { id: 'luck',    slot: 'module', name: 'LUCKY DICE',      icon: '🎲', desc: '+1 luck: better drops and rare foes', apply: st => { st.luck += 1; } },
];

// Fused items are not found in normal cards. They come from combining two
// owned items that both reached Lv 5. One fused item replaces both.
const ITEM_BY_ID = {};
for (const u of BASE_UPGRADES) ITEM_BY_ID[u.id] = u;

const FUSED_UPGRADES = [
  { id: 'railgun',   slot: 'weapon', fuse: ['multi', 'laser'],     name: 'RAILGUN BROADSIDE', icon: '🌠', desc: 'Fused: Side Cannons + Beam Lance' },
  { id: 'hive',      slot: 'weapon', fuse: ['drone', 'swarm'],     name: 'HIVE CARRIER',      icon: '🧬', desc: 'Fused: Wing Drones + Hunter Swarm' },
  { id: 'cluster',   slot: 'weapon', fuse: ['missile', 'mine'],    name: 'CLUSTER STORM',     icon: '🧨', desc: 'Fused: Missile Pods + Proximity Mines' },
  { id: 'supernova', slot: 'weapon', fuse: ['nova', 'chain'],      name: 'SUPERNOVA',         icon: '🌟', desc: 'Fused: Pulse Nova + Arc Chain' },
  { id: 'foundry',   slot: 'weapon', fuse: ['boomerang', 'turret'], name: 'WAR FOUNDRY',      icon: '⚙️', desc: 'Fused: Rang Blades + Sentry Turret' },
  { id: 'horizon',   slot: 'weapon', fuse: ['strike', 'vortex'],   name: 'EVENT HORIZON',     icon: '🌌', desc: 'Fused: Orbital Strike + Gravity Well' },
  { id: 'overdrive', slot: 'module', fuse: ['dmg', 'rate'],        name: 'OVERDRIVE CORE',    icon: '🚀', desc: 'Fused: Plasma Coils + Cooling Vents' },
  { id: 'fortress',  slot: 'module', fuse: ['hull', 'armor'],      name: 'FORTRESS PLATING',  icon: '🏰', desc: 'Fused: Hull Plating + Ablative Armor' },
  { id: 'phoenix',   slot: 'module', fuse: ['regen', 'repair'],    name: 'PHOENIX CORE',      icon: '🐦', desc: 'Fused: Nano Repair + Field Repair' },
  { id: 'deadeye',   slot: 'module', fuse: ['crit', 'focus'],      name: 'DEADEYE SYSTEM',    icon: '👁️', desc: 'Fused: Targeting AI + Focus Lens' },
  { id: 'funnel',    slot: 'module', fuse: ['magnet', 'xp'],       name: 'GRAVITY FUNNEL',    icon: '🕳️', desc: 'Fused: Tractor Beam + Data Uplink' },
  { id: 'vector',    slot: 'module', fuse: ['speed', 'range'],     name: 'VECTOR ENGINE',     icon: '🧭', desc: 'Fused: Thrusters + Long-Range Sensors' },
  { id: 'frostbite', slot: 'module', fuse: ['cryo', 'thorns'],     name: 'FROSTBITE FIELD',   icon: '🧊', desc: 'Fused: Cryo Field + Reactive Plating' },
  { id: 'aegis',     slot: 'module', fuse: ['leech', 'shield'],    name: 'AEGIS CORE',        icon: '💠', desc: 'Fused: Leech Core + Energy Shield' },
].map(f => ({
  ...f,
  apply: st => {
    ITEM_BY_ID[f.fuse[0]].apply(st);
    ITEM_BY_ID[f.fuse[1]].apply(st);
  },
}));
for (const u of FUSED_UPGRADES) ITEM_BY_ID[u.id] = u;

const UPGRADES = BASE_UPGRADES.concat(FUSED_UPGRADES);

// Synergies: owning both items of a pair gives a bonus on top of their own stats.
const SYNERGIES = [
  { id: 'storm',    a: 'multi', b: 'pierce',   name: 'BULLET STORM',      apply: st => { st.fireRate *= 1.15; } },
  { id: 'escort',   a: 'drone', b: 'missile',  name: 'ESCORT WING',       apply: st => { st.damage *= 1.20; } },
  { id: 'shatter',  a: 'nova', b: 'cryo',      name: 'SHATTER FIELD',     apply: st => { st.damage *= 1.20; } },
  { id: 'arc',      a: 'chain', b: 'crit',     name: 'CRITICAL ARC',      apply: st => { st.crit += 0.10; } },
  { id: 'focusbeam', a: 'laser', b: 'crit',    name: 'FOCUS BEAM',        apply: st => { st.critMult += 0.5; } },
  { id: 'base',     a: 'mine', b: 'turret',    name: 'FORWARD BASE',      apply: st => { st.maxHp += 50; st.regen += 0.5; } },
  { id: 'hitrun',   a: 'boomerang', b: 'speed', name: 'HIT AND RUN',      apply: st => { st.speed *= 1.15; } },
  { id: 'collapse', a: 'vortex', b: 'nova',    name: 'COLLAPSE',          apply: st => { st.damage *= 1.25; } },
  { id: 'living',   a: 'hull', b: 'regen',     name: 'LIVING HULL',       apply: st => { st.maxHp += 75; st.regen += 1; } },
  { id: 'salvage',  a: 'magnet', b: 'xp',      name: 'EFFICIENT SALVAGE', apply: st => { st.xpMult *= 1.25; } },
  { id: 'spite',    a: 'shield', b: 'thorns',  name: 'SPITE SHIELD',      apply: st => { st.armor += 1; } },
  { id: 'blood',    a: 'leech', b: 'hull',     name: 'BLOOD PLATING',     apply: st => { st.maxHp += 50; st.leech += 1; } },
  { id: 'reach',    a: 'multi', b: 'range',    name: 'LONG REACH',        apply: st => { st.range *= 1.15; } },
  { id: 'scav',     a: 'credits', b: 'magnet', name: 'SCAVENGER',         apply: st => { st.creditMult += 0.2; } },
  { id: 'gamble',   a: 'luck', b: 'crit',      name: 'HIGH ROLLER',       apply: st => { st.crit += 0.08; st.creditMult += 0.1; } },
];

function synergyHints(u) {
  const out = [];
  for (const s of SYNERGIES) {
    const other = s.a === u.id ? s.b : s.b === u.id ? s.a : null;
    if (other && player.taken[other]) out.push('SYNERGY: ' + s.name);
  }
  return out;
}

const ENEMY_TYPES = {
  drifter:  { r: 14, hp: 22,  speed: 80,  dmg: 10, xp: 2,  color: '#b06bff' },
  dart:     { r: 10, hp: 12,  speed: 150, dmg: 8,  xp: 2,  color: '#ff5470' },
  brute:    { r: 27, hp: 95,  speed: 48,  dmg: 20, xp: 6,  color: '#ff9f43' },
  swarmer:  { r: 8,  hp: 8,   speed: 135, dmg: 5,  xp: 1,  color: '#7dff8a' },
  splitter: { r: 18, hp: 45,  speed: 78,  dmg: 12, xp: 4,  color: '#2dd4bf' },
  spitter:  { r: 16, hp: 34,  speed: 70,  dmg: 9,  xp: 3,  color: '#ffd93d' },
  boss:     { r: 46, hp: 3000, speed: 42, dmg: 28, xp: 40, color: '#ff3d6e' },
  runner:   { r: 13, hp: 30,  speed: 160, dmg: 0,  xp: 0,  color: '#ffe066' },
};

// ---------------------------------------------------------------- stars
const STAR_TILE = 1024;
const starLayers = [
  { n: 55, f: 0.25, r: 1.0, a: 0.35 },
  { n: 45, f: 0.5,  r: 1.4, a: 0.55 },
  { n: 28, f: 0.9,  r: 1.9, a: 0.85 },
].map(L => {
  const stars = [];
  for (let i = 0; i < L.n; i++) stars.push({ x: Math.random() * STAR_TILE, y: Math.random() * STAR_TILE });
  return { ...L, stars };
});

// ---------------------------------------------------------------- run setup
function baseStats() {
  const st = {
    maxHp: 100 + 20 * pk('vigor'),
    speed: 230 * (1 + 0.05 * pk('agility')),
    damage: 12 * (1 + 0.10 * pk('might')),
    fireRate: 2.4 * (1 + 0.08 * pk('rapid')),
    shots: 1, pierce: 0, bulletSpeed: 640, range: 560,
    pickup: 130 * (1 + 0.15 * pk('magnet')),
    xpMult: 1 + 0.10 * pk('greed'),
    crit: 0, critMult: 2.5, armor: pk('armor'), regen: 0.2 * pk('regen'),
    drones: 0, missiles: 0, nova: 0, chain: 0, laser: 0, mine: 0, swarm: 0, cryo: 0,
    boomerang: 0, strike: 0, vortex: 0, turret: 0,
    thorns: 0, leech: 0, shield: 0, creditMult: 1, luck: 0,
  };
  const ship = SHIP_BY_ID[state.ship] || SHIPS[0];
  ship.apply(st);
  for (const t of TRINKETS) if (state.trinkets[t.id]) t.apply(st);
  return st;
}

function recompute() {
  const st = baseStats();
  for (const u of UPGRADES) {
    const lvl = player.taken[u.id] || 0;
    for (let i = 0; i < lvl; i++) u.apply(st);
  }
  const active = [];
  for (const s of SYNERGIES) {
    if ((player.taken[s.a] || 0) > 0 && (player.taken[s.b] || 0) > 0) {
      s.apply(st);
      active.push(s);
    }
  }
  for (const k in st) player[k] = st[k];
  if (player.hp > player.maxHp) player.hp = player.maxHp;
  return active;
}

// Map items and trackers. Spread over the whole map so you must explore.
function scatterMap() {
  trackers = [];
  pickups = [];
  const randSpot = (minR, maxR) => {
    const a = Math.random() * TAU;
    const d = Math.sqrt(rand(minR * minR, maxR * maxR));
    return { x: Math.cos(a) * d, y: Math.sin(a) * d };
  };
  let guard = 0;
  while (trackers.length < TRACKER_N && guard++ < 500) {
    const p = randSpot(1000, MAP_R - 350);
    if (trackers.some(t => dist2(t.x, t.y, p.x, p.y) < 900 * 900)) continue;
    trackers.push({ x: p.x, y: p.y, r: 26, charge: 0, done: false });
  }
  const add = (type, count) => {
    for (let i = 0; i < count; i++) {
      const p = randSpot(450, MAP_R - 180);
      pickups.push({ type, x: p.x, y: p.y, r: PICKUP_DEFS[type].r, t: Math.random() * 6 });
    }
  };
  add('cache', 16);
  add('repair', 8);
  add('xp', 12);
}

function collectPickup(p) {
  const col = PICKUP_DEFS[p.type].color;
  addParticles(p.x, p.y, col, 14, 240);
  if (p.type === 'cache') {
    const reward = Math.round(rand(15, 30) * (1 + 0.5 * player.luck) * (1 + state.time / 300));
    state.bonusCredits += reward;
    state.banner = 'CREDIT CACHE · +' + reward + ' CR';
    state.bannerLife = 2.5;
  } else if (p.type === 'repair') {
    player.hp = Math.min(player.maxHp, player.hp + 40);
    state.banner = 'REPAIR POD · +40 HULL';
    state.bannerLife = 2.5;
    updateHud();
  } else if (p.type === 'xp') {
    gainXp(18 + state.time * 0.06);
    state.banner = 'DATA STASH';
    state.bannerLife = 2;
  }
}

function resetRun(trinkets) {
  const ship = currentShip();
  state.ship = ship.id;
  state.trinkets = trinkets || {};
  bullets = []; enemies = []; gems = []; particles = []; missiles = [];
  enemyBullets = []; arcs = []; rings = []; mines = []; beams = [];
  boomerangs = []; vortices = []; turrets = []; cans = [];
  scatterMap();
  nextId = 1;
  currentChoices = [];
  state.started = false; state.over = false; state.paused = false; state.choosing = false; state.showStats = false;
  statPanel.classList.remove('show');
  state.phase = 'waves'; state.nextBossAt = BOSS_TIME; state.bossKills = 0;
  state.rerolls = 2 + (state.trinkets.t_reroll ? 2 : 0); state.nextRerollAt = 180;
  state.bonusCredits = 0; state.synActive = [];
  state.time = 0; state.kills = 0; state.level = 1; state.xp = 0; state.xpNeed = 6;
  state.pendingLevels = 0; state.flash = 0; state.spawnTimer = 1;
  state.banner = ''; state.bannerLife = 0;

  player = {
    x: 0, y: 0, r: 15, angle: -Math.PI / 2,
    hp: 100, taken: {},
    fireTimer: 0.25, missileTimer: 1.2, novaTimer: 2, chainTimer: 0.8,
    laserTimer: 1, mineTimer: 1.5, boomerangTimer: 1, strikeTimer: 1.5,
    vortexTimer: 4, turretTimer: 3, shieldCd: 0, empCd: 0, invuln: 0,
  };
  player.taken = Object.assign({}, ship.items);
  recompute();
  player.hp = player.maxHp;
  cam.x = player.x - W / 2;
  cam.y = player.y - H / 2;
  buildEl.style.display = 'none';
  empEl.style.display = 'none';
  renderBuild();
  updateHud();
  updateCreditsUI();
}

function startRun() {
  // Trinkets work for this run only. Use them up now.
  const trinkets = save.trinkets;
  save.trinkets = {};
  saveGame();
  resetRun(trinkets);
  state.started = true;
  last = performance.now();
  buildEl.style.display = 'flex';
  empEl.style.display = 'block';
  titleEl.classList.remove('show');
  hangarEl.classList.remove('show');
  levelupEl.classList.remove('show');
  pauseEl.classList.remove('show');
  gameoverEl.classList.remove('show');
}

// ---------------------------------------------------------------- build hud
function renderBuild() {
  if (!player) return;
  const fill = (el, slot) => {
    el.innerHTML = '';
    const owned = UPGRADES.filter(u => u.slot === slot && player.taken[u.id]);
    for (let i = 0; i < MAX_SLOTS; i++) {
      const d = document.createElement('div');
      const u = owned[i];
      if (u) {
        d.className = 'slot' + (u.fuse ? ' fused' : '');
        d.title = u.name + ' Lv ' + player.taken[u.id];
        d.innerHTML = '<span>' + u.icon + '</span><span class="lv">' + player.taken[u.id] + '</span>';
      } else {
        d.className = 'slot empty';
        d.textContent = '·';
      }
      el.appendChild(d);
    }
  };
  fill(buildWeapons, 'weapon');
  fill(buildModules, 'module');
}

// ---------------------------------------------------------------- upgrades
function slotCount(slot) {
  let c = 0;
  for (const u of UPGRADES) if (u.slot === slot && player.taken[u.id]) c += 1;
  return c;
}

function buildComplete() {
  return slotCount('weapon') >= MAX_SLOTS && slotCount('module') >= MAX_SLOTS;
}

function rollChoices() {
  const full = buildComplete();
  const pool = UPGRADES.filter(u => {
    if (u.fuse && !player.taken[u.id]) return false;
    if (player.taken[u.id]) return true;
    return !full && slotCount(u.slot) < MAX_SLOTS;
  });
  const out = [];
  while (out.length < 3 && pool.length) {
    out.push(pool.splice(randInt(0, pool.length - 1), 1)[0]);
  }
  return out;
}

function tryFuse() {
  let fused = false;
  for (const f of FUSED_UPGRADES) {
    const a = player.taken[f.fuse[0]] || 0;
    const b = player.taken[f.fuse[1]] || 0;
    if (a < FUSE_LVL || b < FUSE_LVL) continue;
    const lvl = Math.min(a, b) + 1;
    delete player.taken[f.fuse[0]];
    delete player.taken[f.fuse[1]];
    player.taken[f.id] = (player.taken[f.id] || 0) + lvl;
    state.banner = 'FUSED: ' + f.name;
    state.bannerLife = 3.5;
    addParticles(player.x, player.y, '#ffd166', 30, 320);
    rings.push({ x: player.x, y: player.y, r: 0, max: 140, life: 0.4, maxLife: 0.4, color: '#ffd166' });
    fused = true;
  }
  return fused;
}

function openLevelUp() {
  state.choosing = true;
  levelupEl.classList.add('show');
  showChoices();
}

function showChoices() {
  currentChoices = rollChoices();
  cardsEl.innerHTML = '';
  currentChoices.forEach((u, i) => {
    const lv = player.taken[u.id] || 0;
    const btn = document.createElement('button');
    btn.className = 'card';
    const hints = synergyHints(u);
    btn.innerHTML =
      '<div class="key">' + (i + 1) + '</div>' +
      '<div class="icon">' + u.icon + '</div>' +
      '<div class="name">' + u.name + '</div>' +
      '<div class="desc">' + u.desc + '</div>' +
      '<div class="lvl' + (lv ? '' : ' new') + '">' +
        (lv ? 'Lv ' + (lv + 1) : 'NEW ' + (u.slot === 'weapon' ? 'WEAPON' : 'MODULE')) +
      '</div>' +
      (hints.length ? '<div class="syn">' + hints.join('<br>') + '</div>' : '');
    btn.addEventListener('click', () => pickUpgrade(i));
    cardsEl.appendChild(btn);
  });
  levelupSub.textContent = 'Choose one upgrade · Weapons ' + slotCount('weapon') + '/' + MAX_SLOTS +
    ' · Modules ' + slotCount('module') + '/' + MAX_SLOTS;
  rerollBtn.textContent = 'REROLL (' + state.rerolls + ') [R]';
  rerollBtn.disabled = state.rerolls <= 0;
}

function rerollChoices() {
  if (!state.choosing || state.rerolls <= 0) return;
  state.rerolls -= 1;
  showChoices();
}

function skipUpgrade() {
  if (!state.choosing) return;
  state.pendingLevels -= 1;
  levelupEl.classList.remove('show');
  if (state.pendingLevels > 0) openLevelUp();
  else state.choosing = false;
}

function pickUpgrade(i) {
  if (!state.choosing) return;
  const u = currentChoices[i];
  if (!u) return;
  player.taken[u.id] = (player.taken[u.id] || 0) + 1;
  const before = new Set(state.synActive);
  const fused = tryFuse();
  const active = recompute();
  state.synActive = active.map(s => s.id);
  const fresh = active.filter(s => !before.has(s.id));
  if (!fused && fresh.length) {
    state.banner = 'SYNERGY: ' + fresh.map(s => s.name).join(' + ');
    state.bannerLife = 3;
  }
  if (u.id === 'hull') player.hp = Math.min(player.maxHp, player.hp + 25);
  if (u.id === 'repair') player.hp = Math.min(player.maxHp, player.hp + 40);
  renderBuild();
  state.pendingLevels -= 1;
  levelupEl.classList.remove('show');
  if (state.pendingLevels > 0) openLevelUp();
  else state.choosing = false;
  updateHud();
}

function togglePause() {
  if (!state.started || state.over || state.choosing) return;
  state.paused = !state.paused;
  pauseEl.classList.toggle('show', state.paused);
}

// ---------------------------------------------------------------- helpers
function addParticles(x, y, color, n, speed) {
  if (particles.length > 450) return;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, s = rand(speed * 0.3, speed);
    particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: rand(0.25, 0.6), maxLife: 0.6, r: rand(1.5, 3.5), color,
    });
  }
}

function dronePos(k) {
  const a = state.time * 2.6 + k * TAU / player.drones;
  return { x: player.x + Math.cos(a) * DRONE_R, y: player.y + Math.sin(a) * DRONE_R };
}

function swarmPos(k) {
  const a = -state.time * 3.4 + k * TAU / player.swarm;
  return { x: player.x + Math.cos(a) * (DRONE_R + 34), y: player.y + Math.sin(a) * (DRONE_R + 34) };
}

function cryoRadius() {
  return 120 + player.cryo * 18;
}

function nearestEnemy(maxDist) {
  let best = null, bd = maxDist * maxDist;
  for (const e of enemies) {
    if (e.dead || e.retreat) continue;
    const d = dist2(e.x, e.y, player.x, player.y);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

function updateHud() {
  if (!player) return;
  const hpPct = Math.max(0, player.hp) / player.maxHp;
  hpFill.style.width = (hpPct * 100).toFixed(1) + '%';
  hpFill.classList.toggle('low', hpPct <= 0.3);
  hpText.textContent = Math.max(0, Math.ceil(player.hp)) + ' / ' + Math.round(player.maxHp);
  timerEl.textContent = fmtTime(state.time);
  killsEl.textContent = state.kills;
  lvlEl.textContent = state.level;
  luckEl.textContent = Math.round(player.luck);
  xpFill.style.width = Math.min(100, (state.xp / state.xpNeed) * 100).toFixed(1) + '%';
  xpText.textContent = 'LV ' + state.level + ' · XP ' + Math.floor(state.xp) + ' / ' + state.xpNeed;
  const ready = player.empCd <= 0;
  empFill.style.width = (ready ? 100 : (1 - player.empCd / empCooldown()) * 100).toFixed(1) + '%';
  empFill.classList.toggle('ready', ready);
  empText.textContent = ready ? 'EMP READY [SPACE]' : 'EMP ' + player.empCd.toFixed(1) + 's';
  if (state.showStats) updateStats();
}

// ---------------------------------------------------------------- spawning
// Calm start. Bigger waves arrive at set times. After 14:00 the waves keep
// growing with no end.
const WAVE_STEPS = [
  [0,   1.6,  1],
  [30,  1.25, 1],
  [60,  1.0,  2],
  [120, 0.85, 2],
  [180, 0.7,  3],
  [240, 0.6,  3],
  [300, 0.5,  4],
  [360, 0.42, 4],
  [420, 0.36, 5],
  [480, 0.3,  6],
  [540, 0.26, 7],
  [600, 0.22, 8],
  [660, 0.2,  9],
  [720, 0.18, 10],
  [780, 0.16, 12],
  [840, 0.14, 14],
];

function waveRules(t) {
  if (t >= 840) {
    const over = t - 840;
    return { interval: Math.max(0.08, 0.14 - over * 0.0005), batch: 14 + Math.floor(over / 60) };
  }
  let rule = WAVE_STEPS[0];
  for (const s of WAVE_STEPS) if (t >= s[0]) rule = s;
  return { interval: rule[1], batch: rule[2] };
}

function pickType(t) {
  const table = [['drifter', 10]];
  if (t > 35) table.push(['dart', 5]);
  if (t > 70) table.push(['swarmer', 4]);
  if (t > 120) table.push(['brute', 3]);
  if (t > 135) table.push(['splitter', 3]);
  if (t > 150) table.push(['spitter', 2]);
  let total = 0;
  for (const row of table) total += row[1];
  let r = Math.random() * total;
  for (const row of table) {
    r -= row[1];
    if (r < 0) return row[0];
  }
  return 'drifter';
}

function spawnEnemy(type, opts = {}) {
  if (type !== 'boss' && enemies.length >= MAX_ENEMIES) return;
  const t = state.time;
  const base = ENEMY_TYPES[type];
  const isRunner = type === 'runner';
  const elite = !isRunner && type !== 'boss' && Math.random() < Math.min(0.22, Math.max(0, (t - 180) / 1800));
  const hpMult = isRunner ? 1 + t / 240 : Math.pow(1.13, t / 30) * (elite ? 3 : 1);
  const dmgMult = isRunner ? 0 : 1 + t / 120;
  const speedMult = isRunner ? 1 + t / 900 : 1 + t / 300;

  const e = {
    id: nextId++, type, elite, retreat: false, engaged: false, stun: 0,
    r: base.r * (elite ? 1.35 : 1),
    hp: base.hp * hpMult,
    speed: base.speed * speedMult * rand(0.9, 1.1) * (elite ? 1.15 : 1),
    dmg: base.dmg * dmgMult * (elite ? 1.5 : 1),
    xp: base.xp * (elite ? 3 : 1),
    color: elite ? '#ffe066' : base.color,
    x: opts.x, y: opts.y,
    rot: Math.random() * TAU,
    shootCd: rand(1.5, 2.5),
    summonCd: 3,
    droneCd: 0,
    dead: false,
  };
  e.maxHp = e.hp;
  if (e.x === undefined) {
    const ang = Math.random() * TAU;
    const dist = Math.hypot(W, H) / 2 + 70;
    e.x = player.x + Math.cos(ang) * dist;
    e.y = player.y + Math.sin(ang) * dist;
  }
  enemies.push(e);
}

function spawnWave() {
  if (enemies.length >= MAX_ENEMIES) return;
  const ang = Math.random() * TAU;
  const dist = Math.hypot(W, H) / 2 + 70;
  const x = player.x + Math.cos(ang) * dist;
  const y = player.y + Math.sin(ang) * dist;
  // A golden runner is rare. Only one can be on the field at a time.
  if (!enemies.some(e => e.type === 'runner') && Math.random() < 0.004 + 0.003 * player.luck) {
    spawnEnemy('runner', { x, y });
    return;
  }
  const type = pickType(state.time);
  if (type === 'swarmer') {
    for (let i = 0; i < 4; i++) spawnEnemy('swarmer', { x: x + rand(-40, 40), y: y + rand(-40, 40) });
  } else {
    spawnEnemy(type, { x, y });
  }
}

function startBoss() {
  state.phase = 'boss';
  state.banner = 'WARNING — DREADNOUGHT INBOUND';
  state.bannerLife = 4;
  enemyBullets = [];
  for (const e of enemies) {
    if (e.type !== 'boss') e.retreat = true;
  }
  spawnEnemy('boss');
}

function shootEnemyBullet(e, ang, speed, dmg) {
  enemyBullets.push({
    x: e.x, y: e.y,
    vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
    r: 6, dmg, life: 6,
  });
}

function damageEnemy(e, dmg, kx, ky) {
  if (e.dead) return;
  e.hp -= dmg;
  addParticles(e.x, e.y, e.color, 2, 120);
  if (kx || ky) {
    const k = e.type === 'brute' || e.type === 'boss' ? 0.004 : 0.014;
    e.x += kx * k; e.y += ky * k;
  }
  if (e.hp <= 0) {
    e.dead = true;
    state.kills += 1;
    if (player.leech > 0) player.hp = Math.min(player.maxHp, player.hp + 0.25 * player.leech);
    const big = e.type === 'brute' || e.type === 'boss' || e.elite;
    addParticles(e.x, e.y, e.color, big ? 14 : 7, big ? 260 : 190);
    if (e.type === 'runner') {
      const reward = Math.round(rand(12, 25) * (1 + 0.5 * player.luck) * (1 + state.time / 300));
      state.bonusCredits += reward;
      addParticles(e.x, e.y, '#ffe066', 20, 280);
      state.banner = 'CREDIT RUNNER DOWN · +' + reward + ' CR';
      state.bannerLife = 2.5;
    } else {
      gems.push({ x: e.x, y: e.y, value: e.xp, pull: false, r: 5 });
      if (e.type !== 'boss' && Math.random() < 0.0005 + 0.0005 * player.luck) {
        cans.push({ x: e.x, y: e.y, pull: false, r: 12, t: Math.random() * 6 });
      }
    }
    if (e.type === 'splitter') {
      for (let i = 0; i < 2; i++) spawnEnemy('swarmer', { x: e.x + rand(-14, 14), y: e.y + rand(-14, 14) });
    }
    if (e.type === 'boss') {
      // The run does not end. Waves come back and keep growing.
      state.bossKills += 1;
      state.phase = 'waves';
      state.nextBossAt += BOSS_INTERVAL;
      state.spawnTimer = 2.5;
      state.rerolls += 1;
      state.banner = 'DREADNOUGHT DESTROYED — WAVES RESUME · +1 REROLL';
      state.bannerLife = 4;
      addParticles(e.x, e.y, '#ffd166', 30, 420);
      for (let i = 0; i < 16; i++) {
        gems.push({ x: e.x + rand(-60, 60), y: e.y + rand(-60, 60), value: 5, pull: false, r: 5 });
      }
    }
    if (gems.length > 420) {
      const a = gems.shift(), b = gems.shift();
      gems.push({ x: b.x, y: b.y, value: a.value + b.value, pull: true, r: 6 });
    }
  }
}

function hurtPlayer(dmg) {
  if (player.invuln > 0 || state.over) return;
  if (player.shield > 0 && player.shieldCd <= 0) {
    player.shieldCd = 14;
    player.invuln = 0.6;
    addParticles(player.x, player.y, '#7fe7ff', 14, 220);
    rings.push({ x: player.x, y: player.y, r: 0, max: 70, life: 0.3, maxLife: 0.3, color: '#7fe7ff' });
    return;
  }
  player.hp -= dmg * Math.pow(0.92, player.armor);
  player.invuln = 0.9;
  state.flash = 0.6;
  addParticles(player.x, player.y, '#ff4d6d', 8, 220);
  if (player.thorns > 0) {
    const r = 90 + 12 * player.thorns;
    const td = player.damage * (0.8 + 0.4 * player.thorns);
    rings.push({ x: player.x, y: player.y, r: 0, max: r, life: 0.25, maxLife: 0.25, color: '#ff9f43' });
    for (const e of enemies) {
      if (e.dead) continue;
      if (dist2(e.x, e.y, player.x, player.y) < (r + e.r) * (r + e.r)) {
        damageEnemy(e, td, e.x - player.x, e.y - player.y);
      }
    }
  }
  updateHud();
  if (player.hp <= 0) die();
}

function die() {
  player.hp = 0;
  addParticles(player.x, player.y, '#38bdf8', 40, 420);
  addParticles(player.x, player.y, '#ffffff', 20, 300);
  endRun();
}

function endRun() {
  if (state.over) return;
  state.over = true;
  state.showStats = false;
  statPanel.classList.remove('show');
  const earned = Math.floor(
    (state.time * 0.6 + state.kills * 0.5 + state.level * 3 + state.bossKills * 150 + state.bonusCredits) *
    player.creditMult *
    (1 + 0.1 * pk('fortune')) *
    (1 + 0.05 * player.luck)
  );
  save.credits += earned;
  saveGame();
  goTime.textContent = fmtTime(state.time);
  goKills.textContent = state.kills;
  goLevel.textContent = state.level;
  goCredits.textContent = '+' + earned;
  goTotal.textContent = save.credits;
  gameoverEl.classList.add('show');
  updateHud();
  updateCreditsUI();
}

// ---------------------------------------------------------------- combat
function fireBullets() {
  const range2 = player.range * player.range;
  const targets = enemies
    .filter(e => !e.dead && !e.retreat && dist2(e.x, e.y, player.x, player.y) < range2)
    .map(e => ({ e, d: dist2(e.x, e.y, player.x, player.y) }))
    .sort((a, b) => a.d - b.d);
  if (!targets.length) return;

  const n = player.shots;
  const base = Math.atan2(targets[0].e.y - player.y, targets[0].e.x - player.x);
  for (let i = 0; i < n; i++) {
    let ang;
    if (targets.length >= n) {
      ang = Math.atan2(targets[i].e.y - player.y, targets[i].e.x - player.x);
    } else {
      ang = base + (i - (n - 1) / 2) * 0.14;
    }
    const crit = Math.random() < player.crit;
    bullets.push({
      x: player.x + Math.cos(ang) * 18,
      y: player.y + Math.sin(ang) * 18,
      vx: Math.cos(ang) * player.bulletSpeed,
      vy: Math.sin(ang) * player.bulletSpeed,
      r: crit ? 7 : 5,
      damage: player.damage * (crit ? player.critMult : 1),
      pierce: player.pierce,
      life: player.range / player.bulletSpeed, hit: [],
    });
  }
  addParticles(player.x + Math.cos(base) * 20, player.y + Math.sin(base) * 20, '#7fe7ff', 2, 90);
}

function explodeMissile(m) {
  addParticles(m.x, m.y, '#ffb347', 16, 320);
  addParticles(m.x, m.y, '#fff3c4', 6, 180);
  const r2 = m.r * m.r;
  for (const e of enemies) {
    if (e.dead) continue;
    if (dist2(e.x, e.y, m.x, m.y) < r2 + e.r * e.r) damageEnemy(e, m.damage, e.x - m.x, e.y - m.y);
  }
}

function fireChain() {
  const dmg = player.damage * (1 + 0.4 * player.chain);
  const used = new Set();
  let fx = player.x, fy = player.y;
  for (let i = 0; i < 2 + player.chain; i++) {
    let best = null, bestD = (i === 0 ? 520 : 200) ** 2;
    for (const e of enemies) {
      if (e.dead || e.retreat || used.has(e.id)) continue;
      const d = dist2(e.x, e.y, fx, fy);
      if (d < bestD) { bestD = d; best = e; }
    }
    if (!best) break;
    used.add(best.id);
    arcs.push({ x1: fx, y1: fy, x2: best.x, y2: best.y, life: 0.15 });
    damageEnemy(best, dmg, 0, 0);
    fx = best.x; fy = best.y;
  }
}

function pulseNova() {
  const radius = 110 + 16 * player.nova;
  const dmg = player.damage * (1 + 0.5 * player.nova);
  rings.push({ x: player.x, y: player.y, r: 0, max: radius, life: 0.35, maxLife: 0.35, color: '#7fe7ff' });
  addParticles(player.x, player.y, '#7fe7ff', 16, 260);
  for (const e of enemies) {
    if (e.dead) continue;
    if (dist2(e.x, e.y, player.x, player.y) < (radius + e.r) * (radius + e.r)) {
      damageEnemy(e, dmg, e.x - player.x, e.y - player.y);
    }
  }
}

function fireLaser() {
  const target = nearestEnemy(900);
  if (!target) return;
  const ang = Math.atan2(target.y - player.y, target.x - player.x);
  const len = 480 + 40 * player.laser;
  const x2 = player.x + Math.cos(ang) * len;
  const y2 = player.y + Math.sin(ang) * len;
  const dmg = player.damage * (1.5 + 0.5 * player.laser);
  const width = 10 + 2 * player.laser;
  beams.push({ x1: player.x, y1: player.y, x2, y2, life: 0.18, maxLife: 0.18 });
  for (const e of enemies) {
    if (e.dead) continue;
    const rr = width + e.r;
    if (segDist2(e.x, e.y, player.x, player.y, x2, y2) < rr * rr) {
      damageEnemy(e, dmg, e.x - player.x, e.y - player.y);
    }
  }
}

function orbitalStrike() {
  const live = enemies.filter(e => !e.dead && !e.retreat && dist2(e.x, e.y, player.x, player.y) < 700 * 700);
  if (!live.length) return;
  const radius = 70 + 10 * player.strike;
  const dmg = player.damage * (1.5 + 0.5 * player.strike);
  const n = 1 + Math.floor(player.strike / 2);
  for (let k = 0; k < n; k++) {
    const target = live[randInt(0, live.length - 1)];
    rings.push({ x: target.x, y: target.y, r: 0, max: radius, life: 0.3, maxLife: 0.3, color: '#ff9de2' });
    addParticles(target.x, target.y, '#ff9de2', 12, 260);
    for (const e of enemies) {
      if (e.dead) continue;
      if (dist2(e.x, e.y, target.x, target.y) < (radius + e.r) * (radius + e.r)) {
        damageEnemy(e, dmg, e.x - target.x, e.y - target.y);
      }
    }
  }
}

function empLevel() {
  return pk('emp') + (state.trinkets.t_emp ? 1 : 0);
}

function empCooldown() {
  return Math.max(5, 16 - 1.5 * empLevel());
}

function useEmp() {
  if (!state.started || state.over || state.paused || state.choosing) return;
  if (player.empCd > 0) return;
  const lvl = empLevel();
  player.empCd = empCooldown();
  const radius = 200 * (1 + 0.15 * lvl);
  const dmg = player.damage * (2 + 0.8 * lvl);
  const stun = 1.2 + 0.2 * lvl;
  rings.push({ x: player.x, y: player.y, r: 0, max: radius, life: 0.4, maxLife: 0.4, color: '#7fe7ff' });
  rings.push({ x: player.x, y: player.y, r: 0, max: radius * 0.6, life: 0.5, maxLife: 0.5, color: '#e0fbff' });
  addParticles(player.x, player.y, '#7fe7ff', 26, 380);
  for (let i = enemyBullets.length - 1; i >= 0; i--) {
    const b = enemyBullets[i];
    if (dist2(b.x, b.y, player.x, player.y) < radius * radius) enemyBullets.splice(i, 1);
  }
  for (const e of enemies) {
    if (e.dead) continue;
    const dx = e.x - player.x, dy = e.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d < radius + e.r) {
      e.stun = Math.max(e.stun || 0, stun);
      const push = e.type === 'boss' ? 25 : 80;
      const dl = d || 1;
      e.x += (dx / dl) * push;
      e.y += (dy / dl) * push;
      damageEnemy(e, dmg, 0, 0);
    }
  }
}

function spawnVortex() {
  const t = nearestEnemy(700);
  const x = t ? t.x : player.x + Math.cos(player.angle) * 240;
  const y = t ? t.y : player.y + Math.sin(player.angle) * 240;
  vortices.push({
    x, y, life: 2.8, maxLife: 2.8, r: 130 + 16 * player.vortex, tick: 0,
    dmg: player.damage * (0.5 + 0.25 * player.vortex),
  });
}

// ---------------------------------------------------------------- update
function update(dt) {
  if (!state.started || state.over || state.paused || state.choosing) {
    if (state.over) state.flash = Math.max(0, state.flash - dt * 1.2);
    return;
  }

  state.time += dt;
  state.flash = Math.max(0, state.flash - dt * 1.6);
  if (state.bannerLife > 0) state.bannerLife = Math.max(0, state.bannerLife - dt);

  // earn one reroll every 3 minutes
  if (state.time >= state.nextRerollAt) {
    state.nextRerollAt += 180;
    state.rerolls += 1;
  }

  // --- player movement
  let mx = 0, my = 0;
  if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
  if (keys.has('d') || keys.has('arrowright')) mx += 1;
  if (keys.has('w') || keys.has('arrowup')) my -= 1;
  if (keys.has('s') || keys.has('arrowdown')) my += 1;

  if (mx || my) {
    const len = Math.hypot(mx, my);
    player.x += (mx / len) * player.speed * dt;
    player.y += (my / len) * player.speed * dt;
    player.angle = Math.atan2(my, mx);
  } else if (pointer.active) {
    const wx = pointer.x + cam.x, wy = pointer.y + cam.y;
    const dx = wx - player.x, dy = wy - player.y;
    const d = Math.hypot(dx, dy);
    if (d > 8) {
      const step = Math.min(d, player.speed * dt);
      player.x += (dx / d) * step;
      player.y += (dy / d) * step;
      player.angle = Math.atan2(dy, dx);
    }
  }
  const edge = Math.hypot(player.x, player.y);
  if (edge > MAP_R - player.r) {
    const k = (MAP_R - player.r) / edge;
    player.x *= k; player.y *= k;
  }
  player.invuln = Math.max(0, player.invuln - dt);
  player.shieldCd = Math.max(0, player.shieldCd - dt);
  player.empCd = Math.max(0, player.empCd - dt);
  if (player.regen > 0) player.hp = Math.min(player.maxHp, player.hp + player.regen * dt);

  // --- camera
  const tx = player.x - W / 2, ty = player.y - H / 2;
  const k = Math.min(1, dt * 12);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;

  // --- spawning
  if (state.phase === 'waves') {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      const w = waveRules(state.time);
      state.spawnTimer = w.interval;
      for (let i = 0; i < w.batch; i++) spawnWave();
    }
    if (state.time >= state.nextBossAt) startBoss();
  }

  // --- aim toward nearest enemy for the ship's facing
  {
    let best = Infinity, bx = 0, by = 0;
    for (const e of enemies) {
      if (e.dead || e.retreat) continue;
      const d = dist2(e.x, e.y, player.x, player.y);
      if (d < best) { best = d; bx = e.x; by = e.y; }
    }
    if (best < 900 * 900 && !(mx || my)) {
      player.angle = Math.atan2(by - player.y, bx - player.x);
    }
  }

  // --- player weapons
  player.fireTimer -= dt;
  if (player.fireTimer <= 0) {
    fireBullets();
    player.fireTimer = 1 / player.fireRate;
  }

  player.missileTimer -= dt;
  if (player.missiles > 0 && player.missileTimer <= 0) {
    player.missileTimer = 2.0;
    const live = enemies.filter(e => !e.dead && !e.retreat && dist2(e.x, e.y, player.x, player.y) < 950 * 950);
    for (let i = 0; i < player.missiles; i++) {
      const target = live.length ? live[randInt(0, live.length - 1)] : null;
      missiles.push({
        x: player.x, y: player.y, angle: Math.random() * TAU,
        target, speed: 340, life: 3.2, damage: player.damage * 3, r: 85, dead: false,
      });
    }
  }

  if (player.nova > 0) {
    player.novaTimer -= dt;
    if (player.novaTimer <= 0) {
      player.novaTimer = 4;
      pulseNova();
    }
  }

  if (player.chain > 0) {
    player.chainTimer -= dt;
    if (player.chainTimer <= 0) {
      player.chainTimer = 2.6;
      fireChain();
    }
  }

  if (player.laser > 0) {
    player.laserTimer -= dt;
    if (player.laserTimer <= 0) {
      player.laserTimer = 2.2;
      fireLaser();
    }
  }

  if (player.mine > 0) {
    player.mineTimer -= dt;
    if (player.mineTimer <= 0) {
      player.mineTimer = 1.6;
      if (mines.length >= 40) mines.shift();
      mines.push({
        x: player.x, y: player.y, r: 70, arm: 0.5, life: 14,
        damage: player.damage * (2 + 0.5 * player.mine),
      });
    }
  }

  if (player.boomerang > 0) {
    player.boomerangTimer -= dt;
    if (player.boomerangTimer <= 0) {
      player.boomerangTimer = 1.8;
      const count = player.boomerang;
      const base = player.angle;
      for (let i = 0; i < count; i++) {
        const ang = base + (i - (count - 1) / 2) * 0.45;
        boomerangs.push({
          x: player.x, y: player.y,
          vx: Math.cos(ang) * 420, vy: Math.sin(ang) * 420,
          t: 0, out: 0.7, life: 2.8,
          damage: player.damage * (1 + 0.4 * player.boomerang),
          r: 13, hit: new Set(), hit2: new Set(),
        });
      }
    }
  }

  if (player.strike > 0) {
    player.strikeTimer -= dt;
    if (player.strikeTimer <= 0) {
      player.strikeTimer = 3.2;
      orbitalStrike();
    }
  }

  if (player.vortex > 0) {
    player.vortexTimer -= dt;
    if (player.vortexTimer <= 0) {
      player.vortexTimer = 8;
      spawnVortex();
    }
  }

  if (player.turret > 0) {
    player.turretTimer -= dt;
    if (player.turretTimer <= 0) {
      player.turretTimer = Math.max(4, 8 - player.turret);
      const a = player.angle + Math.PI;
      turrets.push({ x: player.x + Math.cos(a) * 40, y: player.y + Math.sin(a) * 40, life: 14, cd: 0 });
      if (turrets.length > 8) turrets.shift();
    }
  }

  // --- enemies (move, separate, touch damage, drone damage)
  const screenEdge = Math.hypot(W, H) / 2 + 260;
  for (const e of enemies) {
    if (e.dead) continue;
    const dx = player.x - e.x, dy = player.y - e.y;
    const d = Math.hypot(dx, dy) || 1;

    if (e.retreat) {
      e.x -= (dx / d) * e.speed * dt;
      e.y -= (dy / d) * e.speed * dt;
      e.rot += dt * 1.8;
      if (d > screenEdge) e.dead = true;
      continue;
    }

    let sp = e.speed;
    if (player.cryo > 0 && d < cryoRadius()) sp *= Math.max(0.25, 1 - player.cryo * 0.1);

    if (e.stun > 0) {
      e.stun -= dt;
    } else if (e.type === 'spitter') {
      if (d > 360) { e.x += (dx / d) * sp * dt; e.y += (dy / d) * sp * dt; }
      else if (d < 260) { e.x -= (dx / d) * sp * dt; e.y -= (dy / d) * sp * dt; }
      e.shootCd -= dt;
      if (e.shootCd <= 0) {
        e.shootCd = rand(1.8, 2.6);
        shootEnemyBullet(e, Math.atan2(dy, dx), 200, e.dmg * 0.8);
      }
    } else if (e.type === 'runner') {
      if (d < 420) e.engaged = true;
      if (e.engaged) {
        e.x -= (dx / d) * sp * dt;
        e.y -= (dy / d) * sp * dt;
        if (d > screenEdge) e.dead = true;
      } else {
        e.x += (dx / d) * sp * 0.3 * dt;
        e.y += (dy / d) * sp * 0.3 * dt;
      }
    } else {
      e.x += (dx / d) * sp * dt;
      e.y += (dy / d) * sp * dt;
    }

    if (e.type === 'boss' && e.stun <= 0) {
      e.shootCd -= dt;
      if (e.shootCd <= 0) {
        e.shootCd = 2.8;
        const base = Math.random() * TAU;
        for (let i = 0; i < 12; i++) shootEnemyBullet(e, base + i * TAU / 12, 160, e.dmg * 0.5);
      }
      e.summonCd -= dt;
      if (e.summonCd <= 0) {
        e.summonCd = 7;
        for (let i = 0; i < 4; i++) spawnEnemy('swarmer', { x: e.x + rand(-50, 50), y: e.y + rand(-50, 50) });
      }
    }

    e.rot += dt * (e.type === 'brute' || e.type === 'boss' ? 0.6 : 1.8);
    e.droneCd -= dt;

    if (e.dmg > 0 && d < e.r + player.r) hurtPlayer(e.dmg);

    if (player.drones > 0 && e.droneCd <= 0) {
      for (let i = 0; i < player.drones; i++) {
        const dp = dronePos(i);
        if (dist2(e.x, e.y, dp.x, dp.y) < (e.r + 9) * (e.r + 9)) {
          e.droneCd = 0.45;
          damageEnemy(e, player.damage * 1.4, 0, 0);
          break;
        }
      }
    }

    if (player.swarm > 0) {
      for (let i = 0; i < player.swarm; i++) {
        const sp2 = swarmPos(i);
        const sr = e.r + 14;
        if (dist2(e.x, e.y, sp2.x, sp2.y) < sr * sr) {
          addParticles(sp2.x, sp2.y, '#ffb347', 10, 220);
          rings.push({ x: sp2.x, y: sp2.y, r: 0, max: 60, life: 0.2, maxLife: 0.2, color: '#ffb347' });
          for (const other of enemies) {
            if (other.dead) continue;
            if (dist2(other.x, other.y, sp2.x, sp2.y) < (60 + other.r) * (60 + other.r)) {
              damageEnemy(other, player.damage * (1.2 + 0.4 * player.swarm), other.x - sp2.x, other.y - sp2.y);
            }
          }
          break;
        }
      }
    }
  }
  // separation
  const n = enemies.length;
  for (let i = 0; i < n; i++) {
    const a = enemies[i];
    if (a.dead || a.retreat) continue;
    for (let j = i + 1; j < n; j++) {
      const b = enemies[j];
      if (b.dead || b.retreat) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const min = a.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 > 0 && d2 < min * min) {
        const d = Math.sqrt(d2);
        const push = ((min - d) / d) * 0.5;
        a.x -= dx * push; a.y -= dy * push;
        b.x += dx * push; b.y += dy * push;
      }
    }
  }

  // --- bullets
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (b.life <= 0) { bullets.splice(i, 1); continue; }
    for (const e of enemies) {
      if (e.dead || b.hit.includes(e.id)) continue;
      const rr = e.r + b.r;
      if (dist2(b.x, b.y, e.x, e.y) < rr * rr) {
        damageEnemy(e, b.damage, b.vx, b.vy);
        b.hit.push(e.id);
        if (b.pierce > 0) b.pierce -= 1;
        else { bullets.splice(i, 1); break; }
      }
    }
  }

  // --- missiles
  for (let i = missiles.length - 1; i >= 0; i--) {
    const m = missiles[i];
    m.life -= dt;
    if (!m.target || m.target.dead || m.target.retreat) {
      let best = Infinity;
      m.target = null;
      for (const e of enemies) {
        if (e.dead || e.retreat) continue;
        const d = dist2(e.x, e.y, m.x, m.y);
        if (d < best) { best = d; m.target = e; }
      }
    }
    if (m.target && !m.target.dead) {
      const want = Math.atan2(m.target.y - m.y, m.target.x - m.x);
      let diff = want - m.angle;
      while (diff > Math.PI) diff -= TAU;
      while (diff < -Math.PI) diff += TAU;
      const turn = 7 * dt;
      m.angle += Math.max(-turn, Math.min(turn, diff));
    }
    m.x += Math.cos(m.angle) * m.speed * dt;
    m.y += Math.sin(m.angle) * m.speed * dt;

    let boom = m.life <= 0;
    if (!boom) {
      for (const e of enemies) {
        if (e.dead) continue;
        if (dist2(e.x, e.y, m.x, m.y) < (e.r + 8) * (e.r + 8)) { boom = true; break; }
      }
    }
    if (boom) { explodeMissile(m); missiles.splice(i, 1); }
  }

  // --- mines
  for (let i = mines.length - 1; i >= 0; i--) {
    const m = mines[i];
    m.arm -= dt; m.life -= dt;
    let boom = m.life <= 0;
    if (!boom && m.arm <= 0) {
      for (const e of enemies) {
        if (e.dead || e.retreat) continue;
        if (dist2(e.x, e.y, m.x, m.y) < (e.r + 26) * (e.r + 26)) { boom = true; break; }
      }
    }
    if (boom) {
      addParticles(m.x, m.y, '#ffb347', 14, 260);
      rings.push({ x: m.x, y: m.y, r: 0, max: m.r, life: 0.3, maxLife: 0.3, color: '#ffb347' });
      for (const e of enemies) {
        if (e.dead) continue;
        if (dist2(e.x, e.y, m.x, m.y) < (m.r + e.r) * (m.r + e.r)) {
          damageEnemy(e, m.damage, e.x - m.x, e.y - m.y);
        }
      }
      mines.splice(i, 1);
    }
  }

  // --- rang blades
  for (let i = boomerangs.length - 1; i >= 0; i--) {
    const b = boomerangs[i];
    b.t += dt; b.life -= dt;
    if (b.t < b.out) {
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.vx *= 0.985; b.vy *= 0.985;
    } else {
      const dx = player.x - b.x, dy = player.y - b.y;
      const d = Math.hypot(dx, dy) || 1;
      b.x += (dx / d) * 560 * dt;
      b.y += (dy / d) * 560 * dt;
      if (d < player.r + b.r) { boomerangs.splice(i, 1); continue; }
    }
    if (b.life <= 0) { boomerangs.splice(i, 1); continue; }
    const hits = b.t < b.out ? b.hit : b.hit2;
    for (const e of enemies) {
      if (e.dead || hits.has(e.id)) continue;
      const rr = e.r + b.r;
      if (dist2(b.x, b.y, e.x, e.y) < rr * rr) {
        hits.add(e.id);
        damageEnemy(e, b.damage, b.vx, b.vy);
      }
    }
  }

  // --- gravity wells
  for (let i = vortices.length - 1; i >= 0; i--) {
    const v = vortices[i];
    v.life -= dt; v.tick -= dt;
    if (v.life <= 0) { vortices.splice(i, 1); continue; }
    const doTick = v.tick <= 0;
    if (doTick) v.tick = 0.5;
    for (const e of enemies) {
      if (e.dead || e.retreat) continue;
      const dx = v.x - e.x, dy = v.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < v.r) {
        if (e.type !== 'boss') { e.x += (dx / d) * 90 * dt; e.y += (dy / d) * 90 * dt; }
        if (doTick) damageEnemy(e, v.dmg, 0, 0);
      }
    }
  }

  // --- sentry turrets
  for (let i = turrets.length - 1; i >= 0; i--) {
    const t = turrets[i];
    t.life -= dt; t.cd -= dt;
    if (t.life <= 0) { turrets.splice(i, 1); continue; }
    if (t.cd <= 0) {
      let best = null, bd = 420 * 420;
      for (const e of enemies) {
        if (e.dead || e.retreat) continue;
        const d = dist2(e.x, e.y, t.x, t.y);
        if (d < bd) { bd = d; best = e; }
      }
      if (best) {
        t.cd = 0.55;
        const ang = Math.atan2(best.y - t.y, best.x - t.x);
        bullets.push({
          x: t.x + Math.cos(ang) * 14, y: t.y + Math.sin(ang) * 14,
          vx: Math.cos(ang) * 700, vy: Math.sin(ang) * 700,
          r: 4, damage: player.damage * 0.8, pierce: 0, life: 0.7, hit: [],
        });
      }
    }
  }

  // --- enemy bullets
  for (let i = enemyBullets.length - 1; i >= 0; i--) {
    const b = enemyBullets[i];
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (b.life <= 0) { enemyBullets.splice(i, 1); continue; }
    const rr = b.r + player.r;
    if (dist2(b.x, b.y, player.x, player.y) < rr * rr) {
      hurtPlayer(b.dmg);
      enemyBullets.splice(i, 1);
    }
  }

  // --- remove dead enemies
  if (enemies.some(e => e.dead)) enemies = enemies.filter(e => !e.dead);

  // --- gems
  for (let i = gems.length - 1; i >= 0; i--) {
    const g = gems[i];
    const dx = player.x - g.x, dy = player.y - g.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < player.pickup) g.pull = true;
    if (g.pull) {
      const sp = 520 + (1 - Math.min(1, d / player.pickup)) * 220;
      const step = Math.min(d, sp * dt);
      g.x += (dx / d) * step;
      g.y += (dy / d) * step;
      if (d < player.r + 10) {
        gems.splice(i, 1);
        gainXp(g.value);
        continue;
      }
    }
  }

  // --- cans (free level up)
  for (let i = cans.length - 1; i >= 0; i--) {
    const c = cans[i];
    const dx = player.x - c.x, dy = player.y - c.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < player.pickup) c.pull = true;
    if (c.pull) {
      const step = Math.min(d, 420 * dt);
      c.x += (dx / d) * step;
      c.y += (dy / d) * step;
    }
    if (d < player.r + c.r) {
      cans.splice(i, 1);
      addParticles(player.x, player.y, '#1de9b6', 14, 200);
      grantLevel();
      if (!state.choosing) { openLevelUp(); updateHud(); }
    }
  }

  // --- trackers: stand in the ring to charge, then pick a free upgrade
  for (const tr of trackers) {
    if (tr.done) continue;
    const d = Math.hypot(player.x - tr.x, player.y - tr.y);
    if (d < TRACKER_RADIUS) {
      tr.charge += dt;
      if (tr.charge >= TRACKER_TIME) {
        tr.done = true;
        tr.charge = TRACKER_TIME;
        addParticles(tr.x, tr.y, '#1de9b6', 24, 320);
        rings.push({ x: tr.x, y: tr.y, r: 0, max: 190, life: 0.45, maxLife: 0.45, color: '#1de9b6' });
        state.banner = 'TRACKER ONLINE — CHOOSE AN UPGRADE';
        state.bannerLife = 3;
        grantLevel();
        if (!state.choosing) { openLevelUp(); updateHud(); }
      }
    } else if (tr.charge > 0) {
      tr.charge = Math.max(0, tr.charge - dt * 2.5);
    }
  }

  // --- map pickups
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    const rr = player.r + p.r;
    if (dist2(p.x, p.y, player.x, player.y) > rr * rr) continue;
    pickups.splice(i, 1);
    collectPickup(p);
  }

  // --- particles, arcs, beams, rings
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.96; p.vy *= 0.96;
  }
  for (let i = arcs.length - 1; i >= 0; i--) {
    arcs[i].life -= dt;
    if (arcs[i].life <= 0) arcs.splice(i, 1);
  }
  for (let i = beams.length - 1; i >= 0; i--) {
    beams[i].life -= dt;
    if (beams[i].life <= 0) beams.splice(i, 1);
  }
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i];
    r.life -= dt;
    if (r.life <= 0) { rings.splice(i, 1); continue; }
    r.r = r.max * (1 - r.life / r.maxLife);
  }

  updateHud();
}

function grantLevel() {
  state.level += 1;
  state.xpNeed = Math.round(6 * Math.pow(1.17, state.level - 1));
  state.pendingLevels += 1;
}

function gainXp(v) {
  state.xp += v * player.xpMult;
  while (state.xp >= state.xpNeed) {
    state.xp -= state.xpNeed;
    grantLevel();
  }
  if (state.pendingLevels > 0 && !state.choosing) {
    openLevelUp();
    updateHud();
  }
}

// ---------------------------------------------------------------- render
function drawStars() {
  for (const L of starLayers) {
    const ox = wrap(cam.x * L.f, STAR_TILE);
    const oy = wrap(cam.y * L.f, STAR_TILE);
    ctx.fillStyle = 'rgba(190,215,255,' + L.a + ')';
    for (const s of L.stars) {
      const x0 = wrap(s.x - ox, STAR_TILE);
      const y0 = wrap(s.y - oy, STAR_TILE);
      for (let x = x0; x < W; x += STAR_TILE) {
        for (let y = y0; y < H; y += STAR_TILE) {
          ctx.fillRect(x, y, L.r, L.r);
        }
      }
    }
  }
}

function drawEnemy(e, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = 2;

  if (e.type === 'runner') {
    const flash = 0.5 + 0.5 * Math.sin(state.time * 14);
    ctx.fillStyle = 'rgba(255, 224, 102, ' + (0.25 + 0.35 * flash).toFixed(2) + ')';
    ctx.beginPath(); ctx.arc(0, 0, e.r + 10 + flash * 4, 0, TAU); ctx.fill();
    ctx.fillStyle = flash > 0.5 ? '#ffe066' : '#fff7c2';
    ctx.strokeStyle = '#fff7c2';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -e.r); ctx.lineTo(e.r, 0); ctx.lineTo(0, e.r); ctx.lineTo(-e.r, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3a2a00';
    ctx.font = 'bold 13px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('$', 0, 5);
    ctx.textAlign = 'left';
  } else if (e.type === 'dart') {
    ctx.rotate(Math.atan2(player.y - e.y, player.x - e.x) + Math.PI / 2);
    ctx.fillStyle = '#3a0f1c';
    ctx.strokeStyle = e.color;
    ctx.beginPath();
    ctx.moveTo(0, -e.r - 6); ctx.lineTo(e.r, e.r); ctx.lineTo(0, e.r * 0.4); ctx.lineTo(-e.r, e.r);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (e.type === 'brute') {
    ctx.rotate(e.rot);
    ctx.fillStyle = '#3a2109';
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6;
      const px = Math.cos(a) * e.r, py = Math.sin(a) * e.r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, e.r * 0.42, 0, TAU);
    ctx.strokeStyle = 'rgba(255, 159, 67, 0.7)'; ctx.lineWidth = 2; ctx.stroke();
  } else if (e.type === 'swarmer') {
    ctx.rotate(e.rot);
    ctx.fillStyle = '#06301a';
    ctx.strokeStyle = e.color;
    ctx.beginPath();
    ctx.moveTo(0, -e.r - 2); ctx.lineTo(e.r, e.r); ctx.lineTo(-e.r, e.r);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (e.type === 'splitter') {
    ctx.fillStyle = '#06302c';
    ctx.strokeStyle = e.color;
    ctx.beginPath(); ctx.arc(0, 0, e.r, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, e.r * 0.5, 0, TAU); ctx.stroke();
  } else if (e.type === 'spitter') {
    ctx.rotate(e.rot);
    ctx.fillStyle = '#3a3208';
    ctx.strokeStyle = e.color;
    ctx.fillRect(-e.r, -e.r, e.r * 2, e.r * 2);
    ctx.strokeRect(-e.r, -e.r, e.r * 2, e.r * 2);
    ctx.fillStyle = '#fff3a0';
    ctx.beginPath(); ctx.arc(0, 0, e.r * 0.38, 0, TAU); ctx.fill();
  } else if (e.type === 'boss') {
    ctx.rotate(e.rot);
    ctx.fillStyle = '#3a0a1a';
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8;
      const px = Math.cos(a) * e.r, py = Math.sin(a) * e.r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, e.r * 0.45, 0, TAU);
    ctx.strokeStyle = 'rgba(255, 61, 110, 0.8)'; ctx.lineWidth = 3; ctx.stroke();
  } else {
    ctx.rotate(e.rot);
    ctx.fillStyle = '#241038';
    ctx.strokeStyle = e.color;
    ctx.beginPath();
    ctx.moveTo(0, -e.r); ctx.lineTo(e.r, 0); ctx.lineTo(0, e.r); ctx.lineTo(-e.r, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(176, 107, 255, 0.55)';
    ctx.beginPath(); ctx.arc(0, 0, e.r * 0.3, 0, TAU); ctx.fill();
  }
  ctx.restore();

  if (e.elite) {
    ctx.strokeStyle = 'rgba(255, 224, 102, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, e.r + 6, 0, TAU); ctx.stroke();
  }
  if (e.stun > 0) {
    ctx.strokeStyle = 'rgba(127, 231, 255, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, e.r + 4, 0, TAU); ctx.stroke();
  }
  if (e.type === 'brute' || e.type === 'boss' || e.elite) {
    const bw = Math.max(e.r * 2, 24);
    const pct = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x - bw / 2, y - e.r - 14, bw, 4);
    ctx.fillStyle = e.color;
    ctx.fillRect(x - bw / 2, y - e.r - 14, bw * pct, 4);
  }
}

function shipHull(shape) {
  ctx.beginPath();
  if (shape === 'wide') {
    ctx.moveTo(0, -18); ctx.lineTo(18, 10); ctx.lineTo(7, 6); ctx.lineTo(0, 12);
    ctx.lineTo(-7, 6); ctx.lineTo(-18, 10);
  } else if (shape === 'long') {
    ctx.moveTo(0, -24); ctx.lineTo(9, 12); ctx.lineTo(3, 9); ctx.lineTo(0, 14);
    ctx.lineTo(-3, 9); ctx.lineTo(-9, 12);
  } else if (shape === 'round') {
    ctx.arc(0, 0, 14, 0, TAU);
  } else {
    ctx.moveTo(0, -20); ctx.lineTo(13, 12); ctx.lineTo(5, 7); ctx.lineTo(0, 11);
    ctx.lineTo(-5, 7); ctx.lineTo(-13, 12);
  }
  ctx.closePath();
}

function drawMinimap() {
  if (!state.started) return;
  const size = Math.round(Math.max(96, Math.min(148, Math.min(W, H) * 0.22)));
  // bottom left, above the build slots
  const x0 = 14, y0 = H - 112 - size;
  const mx = x0 + size / 2, my = y0 + size / 2;
  const k = (size / 2 - 6) / MAP_R;
  ctx.fillStyle = 'rgba(5, 10, 20, 0.4)';
  ctx.fillRect(x0, y0, size, size);
  ctx.strokeStyle = 'rgba(43, 66, 99, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x0, y0, size, size);
  ctx.strokeStyle = 'rgba(127, 231, 255, 0.4)';
  ctx.beginPath(); ctx.arc(mx, my, MAP_R * k, 0, TAU); ctx.stroke();
  for (const p of pickups) {
    ctx.fillStyle = PICKUP_DEFS[p.type].color;
    ctx.fillRect(mx + p.x * k - 1.5, my + p.y * k - 1.5, 3, 3);
  }
  for (const tr of trackers) {
    ctx.fillStyle = tr.done ? '#3a4f6e' : '#1de9b6';
    ctx.fillRect(mx + tr.x * k - 2.5, my + tr.y * k - 2.5, 5, 5);
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(mx + player.x * k, my + player.y * k, 3, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(190, 214, 240, 0.9)';
  ctx.font = 'bold 10px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('MAP', mx, y0 - 4);
  ctx.textAlign = 'left';
}

function render() {
  ctx.fillStyle = '#05070f';
  ctx.fillRect(0, 0, W, H);

  // subtle nebula
  const grad = ctx.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.45, Math.max(W, H) * 0.75);
  grad.addColorStop(0, 'rgba(40, 60, 140, 0.16)');
  grad.addColorStop(0.6, 'rgba(90, 40, 140, 0.07)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  drawStars();

  const cx = cam.x, cy = cam.y;

  // map edge
  ctx.strokeStyle = 'rgba(124, 77, 255, 0.4)';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(-cx, -cy, MAP_R, 0, TAU); ctx.stroke();

  // map pickups
  for (const p of pickups) {
    const x = p.x - cx, y = p.y - cy;
    if (x < -40 || x > W + 40 || y < -40 || y > H + 40) continue;
    const col = PICKUP_DEFS[p.type].color;
    const bob = Math.sin(state.time * 4 + p.t) * 3;
    const pulse = 0.5 + 0.5 * Math.sin(state.time * 5 + p.t);
    ctx.globalAlpha = 0.25 + 0.25 * pulse;
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(x, y + bob, p.r + 10, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    if (p.type === 'repair') {
      ctx.fillStyle = col;
      ctx.fillRect(x - 4, y + bob - 11, 8, 22);
      ctx.fillRect(x - 11, y + bob - 4, 22, 8);
    } else if (p.type === 'cache') {
      ctx.fillStyle = col;
      ctx.strokeStyle = '#fff3c4';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y + bob - 13);
      ctx.lineTo(x + 12, y + bob);
      ctx.lineTo(x, y + bob + 13);
      ctx.lineTo(x - 12, y + bob);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(x, y + bob, 9, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e8fbff';
      ctx.beginPath(); ctx.arc(x, y + bob, 4, 0, TAU); ctx.fill();
    }
  }

  // trackers
  for (const tr of trackers) {
    const x = tr.x - cx, y = tr.y - cy;
    if (x < -220 || x > W + 220 || y < -220 || y > H + 220) continue;
    if (!tr.done && Math.hypot(player.x - tr.x, player.y - tr.y) < TRACKER_RADIUS) {
      ctx.fillStyle = 'rgba(29, 233, 182, 0.08)';
      ctx.beginPath(); ctx.arc(x, y, TRACKER_RADIUS, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(29, 233, 182, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, TRACKER_RADIUS, 0, TAU); ctx.stroke();
    }
    ctx.fillStyle = tr.done ? '#1a2433' : '#0b2a2a';
    ctx.strokeStyle = tr.done ? '#3a4f6e' : '#1de9b6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6 + Math.PI / 6;
      const px = x + Math.cos(a) * 24, py = y + Math.sin(a) * 24;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = tr.done ? '#3a4f6e' : '#7fe7ff';
    ctx.beginPath(); ctx.arc(x, y, 7, 0, TAU); ctx.fill();
    if (!tr.done) {
      ctx.strokeStyle = 'rgba(29, 233, 182, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 30 + 5 * Math.sin(state.time * 3 + tr.x), 0, TAU); ctx.stroke();
    }
    if (!tr.done && tr.charge > 0) {
      ctx.strokeStyle = '#1de9b6';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, 34, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, tr.charge / TRACKER_TIME));
      ctx.stroke();
    }
  }

  // cans (free level up)
  for (const c of cans) {
    const x = c.x - cx, y = c.y - cy + Math.sin(state.time * 5 + c.t) * 3;
    if (x < -30 || x > W + 30 || y < -30 || y > H + 30) continue;
    const pulse = 0.5 + 0.5 * Math.sin(state.time * 6 + c.t);
    ctx.fillStyle = 'rgba(29, 233, 182, ' + (0.18 + 0.22 * pulse).toFixed(2) + ')';
    ctx.beginPath(); ctx.arc(x, y, 20, 0, TAU); ctx.fill();
    ctx.fillStyle = '#1de9b6';
    ctx.fillRect(x - 7, y - 10, 14, 20);
    ctx.fillStyle = '#0b6e5a';
    ctx.fillRect(x - 7, y - 10, 14, 4);
    ctx.fillRect(x - 7, y + 6, 14, 4);
    ctx.fillStyle = '#e8fff9';
    ctx.fillRect(x - 9, y - 12, 18, 3);
    ctx.fillRect(x - 9, y + 9, 18, 3);
    ctx.fillStyle = '#052a22';
    ctx.font = 'bold 9px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('LV', x, y + 3);
    ctx.textAlign = 'left';
  }

  // gems
  for (const g of gems) {
    const x = g.x - cx, y = g.y - cy;
    if (x < -30 || x > W + 30 || y < -30 || y > H + 30) continue;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.beginPath(); ctx.arc(x, y, g.r + 5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#7fe7ff';
    ctx.beginPath();
    ctx.moveTo(x, y - g.r); ctx.lineTo(x + g.r, y); ctx.lineTo(x, y + g.r); ctx.lineTo(x - g.r, y);
    ctx.closePath(); ctx.fill();
  }

  // gravity wells
  for (const v of vortices) {
    const x = v.x - cx, y = v.y - cy;
    const a = Math.min(1, v.life / v.maxLife);
    ctx.strokeStyle = 'rgba(124, 77, 255, ' + (a * 0.75).toFixed(2) + ')';
    ctx.lineWidth = 3;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.arc(x, y, v.r * (0.35 + k * 0.3), state.time * 3 + k * 2, state.time * 3 + k * 2 + 1.6);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.arc(x, y, 18, 0, TAU); ctx.fill();
  }

  // enemies
  let boss = null;
  for (const e of enemies) {
    if (e.type === 'boss') boss = e;
    const x = e.x - cx, y = e.y - cy;
    if (x < -80 || x > W + 80 || y < -80 || y > H + 80) continue;
    drawEnemy(e, x, y);
  }

  // enemy bullets
  for (const b of enemyBullets) {
    const x = b.x - cx, y = b.y - cy;
    if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue;
    ctx.fillStyle = 'rgba(255, 80, 120, 0.3)';
    ctx.beginPath(); ctx.arc(x, y, b.r + 4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffb3c2';
    ctx.beginPath(); ctx.arc(x, y, b.r - 1, 0, TAU); ctx.fill();
  }

  // mines
  for (const m of mines) {
    const x = m.x - cx, y = m.y - cy;
    if (x < -30 || x > W + 30 || y < -30 || y > H + 30) continue;
    const pulse = m.arm > 0 ? 0.35 : 0.6 + 0.4 * Math.sin(state.time * 10);
    ctx.fillStyle = 'rgba(255, 179, 71, ' + (pulse * 0.35).toFixed(2) + ')';
    ctx.beginPath(); ctx.arc(x, y, 12, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(x, y, 5, 0, TAU); ctx.fill();
  }

  // sentry turrets
  for (const t of turrets) {
    const x = t.x - cx, y = t.y - cy;
    ctx.fillStyle = '#0f2a4a';
    ctx.strokeStyle = '#7fe7ff';
    ctx.lineWidth = 2;
    ctx.fillRect(x - 8, y - 8, 16, 16);
    ctx.strokeRect(x - 8, y - 8, 16, 16);
    ctx.fillStyle = '#a5f3fc';
    ctx.beginPath(); ctx.arc(x, y, 3, 0, TAU); ctx.fill();
  }

  // bullets
  for (const b of bullets) {
    const x = b.x - cx, y = b.y - cy;
    if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.beginPath(); ctx.arc(x, y, b.r + 3, 0, TAU); ctx.fill();
    ctx.fillStyle = '#d9fbff';
    ctx.beginPath(); ctx.arc(x, y, b.r - 1.5, 0, TAU); ctx.fill();
  }

  // missiles
  for (const m of missiles) {
    const x = m.x - cx, y = m.y - cy;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(m.angle + Math.PI / 2);
    ctx.fillStyle = 'rgba(255, 180, 80, 0.35)';
    ctx.beginPath(); ctx.arc(0, 6, 9, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(0, -10); ctx.lineTo(5, 7); ctx.lineTo(-5, 7);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // rang blades
  for (const b of boomerangs) {
    const x = b.x - cx, y = b.y - cy;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(b.t * 14);
    ctx.strokeStyle = '#a5f3fc';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, b.r, 0.3, Math.PI - 0.3); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, b.r, Math.PI + 0.3, TAU - 0.3); ctx.stroke();
    ctx.restore();
  }

  // beam lances
  for (const b of beams) {
    const alpha = Math.max(0, b.life / b.maxLife);
    ctx.strokeStyle = 'rgba(255, 157, 226, ' + (alpha * 0.35).toFixed(3) + ')';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(b.x1 - cx, b.y1 - cy);
    ctx.lineTo(b.x2 - cx, b.y2 - cy);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 240, 251, ' + alpha.toFixed(3) + ')';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(b.x1 - cx, b.y1 - cy);
    ctx.lineTo(b.x2 - cx, b.y2 - cy);
    ctx.stroke();
  }

  // particles
  for (const p of particles) {
    const x = p.x - cx, y = p.y - cy;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(x, y, p.r, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // nova rings and blasts
  for (const r of rings) {
    ctx.globalAlpha = Math.max(0, r.life / r.maxLife) * 0.8;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(r.x - cx, r.y - cy, r.r, 0, TAU); ctx.stroke();
  }

  // chain lightning
  for (const a of arcs) {
    ctx.globalAlpha = Math.max(0, a.life / 0.15);
    ctx.strokeStyle = '#9be7ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(a.x1 - cx, a.y1 - cy);
    ctx.lineTo(a.x2 - cx, a.y2 - cy);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // player
  if (!state.over) {
    const sx = player.x - cx, sy = player.y - cy;
    const blink = player.invuln > 0 && Math.floor(player.invuln * 14) % 2 === 0;

    if (player.cryo > 0) {
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sx, sy, cryoRadius(), 0, TAU); ctx.stroke();
    }

    if (player.shield > 0 && player.shieldCd <= 0) {
      ctx.strokeStyle = 'rgba(125, 231, 255, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sx, sy, player.r + 12, 0, TAU); ctx.stroke();
    }

    // drones
    for (let i = 0; i < player.drones; i++) {
      const dp = dronePos(i);
      const dx = dp.x - cx, dy = dp.y - cy;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.3)';
      ctx.beginPath(); ctx.arc(dx, dy, 12, 0, TAU); ctx.fill();
      ctx.fillStyle = '#a5f3fc';
      ctx.beginPath(); ctx.arc(dx, dy, 6, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(dx, dy, 9, 0, TAU); ctx.stroke();
    }

    // hunter swarm orbs
    for (let i = 0; i < player.swarm; i++) {
      const sp = swarmPos(i);
      const dx = sp.x - cx, dy = sp.y - cy;
      ctx.fillStyle = 'rgba(255, 179, 71, 0.3)';
      ctx.beginPath(); ctx.arc(dx, dy, 15, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(dx, dy, 7, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#ff9f43'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(dx, dy, 10, 0, TAU); ctx.stroke();
    }

    if (!blink) {
      const ship = SHIP_BY_ID[state.ship] || SHIPS[0];
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(player.angle + Math.PI / 2);
      // engine glow
      const flick = 10 + Math.random() * 6;
      const eg = ctx.createLinearGradient(0, 10, 0, 14 + flick);
      eg.addColorStop(0, 'rgba(' + ship.glow + ', 0.9)');
      eg.addColorStop(1, 'rgba(' + ship.glow + ', 0)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.moveTo(-5, 10); ctx.lineTo(5, 10); ctx.lineTo(0, 14 + flick);
      ctx.closePath(); ctx.fill();
      // hull
      ctx.fillStyle = ship.color;
      ctx.strokeStyle = ship.stroke;
      ctx.lineWidth = 2;
      shipHull(ship.shape);
      ctx.fill(); ctx.stroke();
      // cockpit
      ctx.fillStyle = ship.cockpit;
      ctx.beginPath(); ctx.arc(0, -4, 3.5, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }

  // boss health bar
  if (boss && state.started) {
    const bw = Math.min(W * 0.6, 520);
    const bx = (W - bw) / 2, by = 56;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(bx, by, bw, 12);
    ctx.fillStyle = '#ff3d6e';
    ctx.fillRect(bx, by, bw * Math.max(0, boss.hp / boss.maxHp), 12);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, bw, 12);
    ctx.fillStyle = '#ffd0dc';
    ctx.font = 'bold 12px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('DREADNOUGHT', W / 2, by - 6);
    ctx.textAlign = 'left';
  }

  // banner
  if (state.bannerLife > 0) {
    ctx.globalAlpha = Math.min(1, state.bannerLife);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 20px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(state.banner, W / 2, H * 0.3);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  drawMinimap();

  // damage flash
  if (state.flash > 0) {
    ctx.fillStyle = 'rgba(255, 60, 90,' + (state.flash * 0.32).toFixed(3) + ')';
    ctx.fillRect(0, 0, W, H);
  }
}

// ---------------------------------------------------------------- loop
let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}

resetRun();
requestAnimationFrame(frame);

// expose a tiny hook for debugging
window.__voidSurvivor = { state, getPlayer: () => player, save, getCans: () => cans, getEnemies: () => enemies, getTrackers: () => trackers, getPickups: () => pickups, SHIPS, TRINKETS };
})();
