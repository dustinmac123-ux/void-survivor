(() => {
'use strict';

// ---------------------------------------------------------------- page check
// No page swap. If the page is an old copy and key parts are missing,
// show simple reload instructions and do not load the game.
const NEED_IDS = ['game', 'title', 'titleStartBtn', 'titleCredits', 'hangar', 'hangarCredits',
  'shipPick', 'shipDetail', 'shipMsg', 'trinketLine', 'perkList', 'trinketList', 'launchBtn', 'backBtn',
  'build', 'buildWeapons', 'buildModules', 'emp', 'empfill', 'empText', 'hpfill', 'hptext',
  'timer', 'kills', 'lvl', 'luck', 'xpfill', 'xptext', 'levelup', 'levelupSub', 'cards',
  'rerollBtn', 'skipBtn', 'pause', 'gameover', 'goTime', 'goKills', 'goLevel', 'goCredits',
  'goTotal', 'hangarBtn', 'titleBtn', 'statPanel', 'statList', 'buildTag', 'audioBtn',
  'mobileBtn', 'titleMobileBtn', 'mobileControls', 'joyZone', 'joyKnob',
  'mobEmpBtn', 'mobPauseBtn', 'mobStatsBtn'];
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
const midiHz = m => 440 * Math.pow(2, (m - 69) / 12);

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
const shipDetail = document.getElementById('shipDetail');
const shipMsg = document.getElementById('shipMsg');
const trinketLine = document.getElementById('trinketLine');
const rerollBtn = document.getElementById('rerollBtn');
const skipBtn = document.getElementById('skipBtn');
const statPanel = document.getElementById('statPanel');
const statList = document.getElementById('statList');
const audioBtn = document.getElementById('audioBtn');
const mobileBtn = document.getElementById('mobileBtn');
const titleMobileBtn = document.getElementById('titleMobileBtn');
const mobileControlsEl = document.getElementById('mobileControls');
const joyZone = document.getElementById('joyZone');
const joyKnob = document.getElementById('joyKnob');
const mobEmpBtn = document.getElementById('mobEmpBtn');
const mobPauseBtn = document.getElementById('mobPauseBtn');
const mobStatsBtn = document.getElementById('mobStatsBtn');

// ---------------------------------------------------------------- trance / DnB synth audio
const audio = (() => {
  let ac = null, master = null, musicGain = null, sfxGain = null;
  let arpDelay = null, noiseBuf = null;
  let muted = false;
  let started = false;
  let step = 0;
  let nextStepTime = 0;
  let timerId = null;
  const BPM = 172;
  const STEP_SEC = 60 / BPM / 4; // 16th note (~0.0872s)
  const lastSfx = {};

  // F minor liquid trance / DnB progression: Fm9 -> DbMaj7 -> AbMaj7 -> Eb6/9
  const CHORDS = [
    { root: 41, pad: [53, 60, 63, 67, 68], arp: [65, 68, 72, 75, 79, 75, 72, 68] },
    { root: 37, pad: [49, 56, 60, 65, 68], arp: [61, 65, 68, 72, 77, 72, 68, 65] },
    { root: 44, pad: [56, 63, 67, 72, 75], arp: [68, 72, 75, 79, 80, 79, 75, 72] },
    { root: 39, pad: [51, 58, 63, 67, 70], arp: [63, 67, 70, 75, 79, 75, 70, 67] },
  ];

  function updateBtn() {
    const running = !!(ac && ac.state === 'running');
    if (muted) {
      audioBtn.textContent = 'MUSIC: OFF [M]';
      audioBtn.classList.add('muted');
    } else if (!running) {
      audioBtn.textContent = 'MUSIC: TAP [M]';
      audioBtn.classList.remove('muted');
    } else {
      audioBtn.textContent = 'MUSIC: ON [M]';
      audioBtn.classList.remove('muted');
    }
  }

  function resumeCtx() {
    if (!ac) return;
    if (ac.state !== 'running') {
      ac.resume().then(() => {
        nextStepTime = Math.max(nextStepTime, ac.currentTime + 0.02);
        scheduler();
        updateBtn();
      }).catch(() => {});
    } else {
      scheduler();
      updateBtn();
    }
  }

  function init() {
    if (ac) {
      resumeCtx();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ac = new AC();
      ac.onstatechange = updateBtn;
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.knee.value = 16;
      comp.ratio.value = 5;
      comp.attack.value = 0.005;
      comp.release.value = 0.16;

      master = ac.createGain();
      master.gain.value = muted ? 0 : 0.78;

      musicGain = ac.createGain();
      musicGain.gain.value = 0.85;

      sfxGain = ac.createGain();
      sfxGain.gain.value = 0.62;

      // Trance dotted-8th echo bus for arpeggios
      arpDelay = ac.createDelay(1.0);
      arpDelay.delayTime.value = STEP_SEC * 3;
      const fb = ac.createGain();
      fb.gain.value = 0.38;
      const dlp = ac.createBiquadFilter();
      dlp.type = 'lowpass';
      dlp.frequency.value = 2600;
      arpDelay.connect(dlp);
      dlp.connect(fb);
      fb.connect(arpDelay);
      dlp.connect(musicGain);

      musicGain.connect(comp);
      sfxGain.connect(comp);
      comp.connect(master);
      master.connect(ac.destination);

      // Shared white noise buffer for snares & hi-hats
      const len = Math.floor(ac.sampleRate * 0.45);
      noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      nextStepTime = ac.currentTime + 0.03;
      started = true;
      timerId = setInterval(scheduler, 30);
      resumeCtx();
      updateBtn();
    } catch (_) {}
  }

  function kick(t, vel = 1) {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165, t);
    osc.frequency.exponentialRampToValueAtTime(46, t + 0.065);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.18);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.62 * vel, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.21);
    osc.connect(g); g.connect(musicGain);
    osc.start(t); osc.stop(t + 0.22);
  }

  function snare(t, vel = 1, ghost = false) {
    // Crisp noise crack
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = ghost ? 2600 : 1850;
    bp.Q.value = ghost ? 1.4 : 0.7;
    const ng = ac.createGain();
    const dur = ghost ? 0.06 : 0.14;
    ng.gain.setValueAtTime(0.001, t);
    ng.gain.linearRampToValueAtTime((ghost ? 0.14 : 0.34) * vel, t + 0.003);
    ng.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(bp); bp.connect(ng); ng.connect(musicGain);
    src.start(t); src.stop(t + dur + 0.01);

    if (!ghost) {
      // Snare body snap
      const osc = ac.createOscillator();
      const bg = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(225, t);
      osc.frequency.exponentialRampToValueAtTime(135, t + 0.06);
      bg.gain.setValueAtTime(0.28 * vel, t);
      bg.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(bg); bg.connect(musicGain);
      osc.start(t); osc.stop(t + 0.1);
    }
  }

  function hat(t, open = false, vel = 0.6) {
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const hp = ac.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = open ? 6800 : 8800;
    const g = ac.createGain();
    const dur = open ? 0.11 : 0.032;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.11 * vel, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(hp); hp.connect(g); g.connect(musicGain);
    src.start(t); src.stop(t + dur + 0.01);
  }

  function reeseBass(t, midi, dur, intense) {
    const hz = midiHz(midi);
    // Clean sub sine
    const sub = ac.createOscillator();
    const sg = ac.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(hz * 0.5, t);
    sg.gain.setValueAtTime(0.001, t);
    sg.gain.linearRampToValueAtTime(intense ? 0.34 : 0.22, t + 0.012);
    sg.gain.exponentialRampToValueAtTime(0.001, t + dur);
    sub.connect(sg); sg.connect(musicGain);
    sub.start(t); sub.stop(t + dur + 0.02);

    // Detuned saw reese
    const o1 = ac.createOscillator(), o2 = ac.createOscillator();
    o1.type = 'sawtooth'; o2.type = 'sawtooth';
    o1.frequency.setValueAtTime(hz, t);
    o2.frequency.setValueAtTime(hz * 1.007, t);
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = intense ? 5.2 : 3.0;
    lp.frequency.setValueAtTime(intense ? 260 : 190, t);
    lp.frequency.exponentialRampToValueAtTime(intense ? 1150 : 520, t + 0.05);
    lp.frequency.exponentialRampToValueAtTime(220, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(intense ? 0.17 : 0.10, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o1.connect(lp); o2.connect(lp);
    lp.connect(g); g.connect(musicGain);
    o1.start(t); o2.start(t);
    o1.stop(t + dur + 0.02); o2.stop(t + dur + 0.02);
  }

  function tranceArp(t, midi, bright) {
    const hz = midiHz(midi);
    const osc = ac.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(hz, t);
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 3.2;
    lp.frequency.setValueAtTime(bright ? 4200 : 2100, t);
    lp.frequency.exponentialRampToValueAtTime(520, t + STEP_SEC * 1.3);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(bright ? 0.16 : 0.11, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, t + STEP_SEC * 1.5);
    osc.connect(lp); lp.connect(g);
    g.connect(musicGain);
    g.connect(arpDelay);
    osc.start(t); osc.stop(t + STEP_SEC * 1.6);
  }

  function supersawPad(t, notes, dur, intense) {
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 1.4;
    lp.frequency.setValueAtTime(intense ? 480 : 340, t);
    lp.frequency.exponentialRampToValueAtTime(intense ? 1900 : 1100, t + dur * 0.55);
    lp.frequency.exponentialRampToValueAtTime(420, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(intense ? 0.095 : 0.072, t + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    lp.connect(g); g.connect(musicGain);
    for (const m of notes) {
      const hz = midiHz(m);
      for (const det of [-6, 6]) {
        const osc = ac.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(hz, t);
        osc.detune.setValueAtTime(det, t);
        osc.connect(lp);
        osc.start(t); osc.stop(t + dur + 0.05);
      }
    }
  }

  function scheduleStep(s, t) {
    const inRun = state.started && !state.over && !state.paused;
    const boss = inRun && state.phase === 'boss';
    const bar = Math.floor(s / 16);
    const b16 = s % 16;
    const chord = CHORDS[Math.floor(bar / 2) % CHORDS.length];

    // Supersaw pad every 2 bars
    if (s % 32 === 0) {
      supersawPad(t, chord.pad, STEP_SEC * 31.5, inRun);
    }

    // Trance 16th-note arpeggio (rolling & hypnotic)
    if (inRun || b16 % 2 === 0) {
      const arpNote = chord.arp[(s + (boss ? 2 : 0)) % chord.arp.length] + (boss && b16 % 4 === 0 ? 12 : 0);
      if (b16 !== 3 && b16 !== 11 || boss) {
        tranceArp(t, arpNote, inRun && !state.choosing);
      }
    }

    // Rolling DnB Bassline
    if (inRun && !state.choosing) {
      if (b16 === 0) reeseBass(t, chord.root, STEP_SEC * 5.8, true);
      else if (b16 === 6) reeseBass(t, chord.root + (bar % 2 ? 7 : 3), STEP_SEC * 3.8, true);
      else if (b16 === 10) reeseBass(t, chord.root + (boss ? 12 : 0), STEP_SEC * 5.2, true);
    } else if (b16 === 0 && bar % 2 === 0) {
      reeseBass(t, chord.root, STEP_SEC * 14, false);
    }

    // Classic 172 BPM 2-step DnB Drums (only when actively fighting)
    if (inRun && !state.choosing) {
      const fill = bar % 4 === 3;
      if (b16 === 0 || b16 === 10 || (fill && b16 === 14)) kick(t, b16 === 0 ? 1 : 0.9);
      if (b16 === 4 || b16 === 12) snare(t, 1, false);
      if (b16 === 7 || b16 === 9 || b16 === 15 || (boss && b16 === 11)) snare(t, 0.75, true);
      if (b16 % 2 === 0) hat(t, b16 === 6 || b16 === 14, b16 % 4 === 0 ? 0.9 : 0.6);
      else if (boss || bar % 2 === 1) hat(t, false, 0.35);
    }
  }

  function scheduler() {
    if (!ac || muted || ac.state !== 'running') return;
    if (nextStepTime < ac.currentTime) nextStepTime = ac.currentTime + 0.02;
    while (nextStepTime < ac.currentTime + 0.14) {
      scheduleStep(step++, nextStepTime);
      nextStepTime += STEP_SEC;
    }
  }

  function canSfx(tag, cd) {
    if (!ac || muted || ac.state !== 'running') return false;
    const now = ac.currentTime;
    if (lastSfx[tag] && now - lastSfx[tag] < cd) return false;
    lastSfx[tag] = now;
    return true;
  }

  function tone(f1, f2, dur, type, vol, delay = 0) {
    const t = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, t);
    if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g); g.connect(sfxGain);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  return {
    unlock() { init(); },
    toggle() {
      init();
      muted = !muted;
      if (master && ac) master.gain.setTargetAtTime(muted ? 0 : 0.78, ac.currentTime, 0.03);
      if (!muted && ac) {
        resumeCtx();
        nextStepTime = Math.max(nextStepTime, ac.currentTime + 0.02);
      }
      updateBtn();
    },
    isMuted: () => muted,
    getState: () => ({ ctxState: ac ? ac.state : 'uninitialized', muted, step }),
    shoot() { if (canSfx('sh', 0.065)) tone(rand(620, 760), 210, 0.055, 'triangle', 0.16); },
    crit() { if (canSfx('cr', 0.08)) tone(1180, 1760, 0.09, 'sine', 0.22); },
    explode() { if (canSfx('ex', 0.09)) tone(140, 38, 0.2, 'sawtooth', 0.26); },
    pickup() { if (canSfx('pk', 0.06)) { tone(660, 990, 0.08, 'sine', 0.22); tone(990, 1320, 0.1, 'sine', 0.18, 0.05); } },
    levelUp() {
      if (!canSfx('lv', 0.2)) return;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, f * 1.02, 0.18, 'triangle', 0.25, i * 0.065));
    },
    fuse() {
      if (!canSfx('fs', 0.2)) return;
      [440, 554.37, 659.25, 880, 1108.7].forEach((f, i) => tone(f, f * 1.05, 0.26, 'sawtooth', 0.22, i * 0.06));
    },
    emp() {
      if (!canSfx('em', 0.2)) return;
      tone(220, 36, 0.48, 'sawtooth', 0.42);
      tone(880, 110, 0.35, 'sine', 0.25);
    },
    hurt() { if (canSfx('ht', 0.15)) tone(190, 62, 0.22, 'sawtooth', 0.32); },
    click() { if (canSfx('cl', 0.04)) tone(520, 720, 0.04, 'sine', 0.15); },
  };
})();
audioBtn.addEventListener('click', () => { audio.toggle(); audioBtn.blur(); });

// ---------------------------------------------------------------- save + perks
const SAVE_KEY = 'voidSurvivorSave_v1';
const PERKS = [
  { id: 'might',   name: 'WEAPON CALIBRATION', icon: '🔥', desc: '+10% starting damage',              max: 8, cost: 40 },
  { id: 'vigor',   name: 'REINFORCED HULL',    icon: '🛡️', desc: '+20 starting hull',                 max: 8, cost: 30 },
  { id: 'rapid',   name: 'FIRING SYSTEM',      icon: '⚡', desc: '+8% starting fire rate',            max: 8, cost: 40 },
  { id: 'agility', name: 'ENGINE TUNING',      icon: '🛸', desc: '+5% starting speed',                max: 8, cost: 30 },
  { id: 'armor',   name: 'HARDENED PLATING',   icon: '🧱', desc: '+8% damage reduction',              max: 8, cost: 45 },
  { id: 'regen',   name: 'AUTO REPAIR',        icon: '💚', desc: '+0.25 hull repair per second',      max: 8, cost: 45 },
  { id: 'magnet',  name: 'SALVAGE BEAM',       icon: '🧲', desc: '+15% pickup range',                 max: 6, cost: 25 },
  { id: 'greed',   name: 'CRYSTAL SCANNER',    icon: '💠', desc: '+10% XP gain',                      max: 8, cost: 35 },
  { id: 'fortune', name: 'LUCKY CHARM',        icon: '🍀', desc: '+12% credits earned',               max: 8, cost: 50 },
  { id: 'emp',     name: 'EMP GENERATOR',      icon: '📡', desc: 'Stronger EMP, shorter cooldown',    max: 6, cost: 50 },
  { id: 'crit',    name: 'OPTICS ARRAY',       icon: '🎯', desc: '+4% starting critical chance',      max: 6, cost: 55 },
  { id: 'area',    name: 'AMPLIFIER COIL',     icon: '✴️', desc: '+8% weapon blast and area',         max: 6, cost: 50 },
  { id: 'haste',   name: 'COOLANT PUMP',       icon: '⏱️', desc: '+6% weapon cooldown speed',         max: 6, cost: 55 },
  { id: 'reroll',  name: 'TACTICAL DECK',      icon: '♻️', desc: '+1 starting reroll per run',        max: 4, cost: 75 },
];

// Progressive scaling shop prices (rounds cleanly to nearest 5)
const perkCost = (perk, lv) => Math.round((perk.cost * Math.pow(1.65, lv)) / 5) * 5;
const TRINKET_MAX = 3;
const trinketCost = (t, lv) => Math.round((t.cost * Math.pow(1.65, lv)) / 5) * 5;

// 16 Ships — 1-to-1 match with every base weapon!
const SHIPS = [
  { id: 'gunner',   name: 'GUNNER',   weapon: 'multi',     icon: '🔫', shape: 'wide',     color: '#3a1a0a', stroke: '#ff9f43', cockpit: '#ffd8a8', glow: '255, 159, 67',
    desc: 'Starts with SIDE CANNONS Lv 2, +5% fire rate', apply: st => { st.fireRate *= 1.05; }, items: { multi: 2 } },
  { id: 'hive',     name: 'HIVE',     weapon: 'drone',     icon: '🛰️', shape: 'twin',     color: '#2c2608', stroke: '#ffd166', cockpit: '#fff3c4', glow: '255, 209, 102',
    desc: 'Starts with WING DRONES Lv 2, +1 luck', apply: st => { st.luck += 1; }, items: { drone: 2 } },
  { id: 'lancer',   name: 'LANCER',   weapon: 'laser',     icon: '🔆', shape: 'long',     color: '#2a0f3a', stroke: '#e879f9', cockpit: '#ffd6ff', glow: '232, 121, 249',
    desc: 'Starts with BEAM LANCE Lv 2, +10% damage', apply: st => { st.damage *= 1.1; }, items: { laser: 2 } },
  { id: 'warden',   name: 'WARDEN',   weapon: 'nova',      icon: '💥', shape: 'round',    color: '#0c2e26', stroke: '#1de9b6', cockpit: '#b8fff0', glow: '29, 233, 182',
    desc: 'Starts with PULSE NOVA Lv 2, +35 hull, +1 armor', apply: st => { st.maxHp += 35; st.armor += 1; }, items: { nova: 2 } },
  { id: 'valkyrie', name: 'VALKYRIE', weapon: 'missile',   icon: '☄️', shape: 'delta',    color: '#3a1019', stroke: '#ff6b6b', cockpit: '#ffd1d1', glow: '255, 107, 107', cost: 100,
    desc: 'Starts with MISSILE PODS Lv 2, +10% speed', apply: st => { st.speed *= 1.1; }, items: { missile: 2 } },
  { id: 'volt',     name: 'VOLT',     weapon: 'chain',     icon: '🌩️', shape: 'arrow',    color: '#0c2542', stroke: '#38bdf8', cockpit: '#bae6fd', glow: '56, 189, 248', cost: 150,
    desc: 'Starts with ARC CHAIN Lv 2, +8% crit chance', apply: st => { st.crit += 0.08; }, items: { chain: 2 } },
  { id: 'sapper',   name: 'SAPPER',   weapon: 'mine',      icon: '💣', shape: 'heavy',    color: '#332208', stroke: '#f59e0b', cockpit: '#fde68a', glow: '245, 158, 11', cost: 200,
    desc: 'Starts with PROXIMITY MINES Lv 2, +25 hull, +15% pickup', apply: st => { st.maxHp += 25; st.pickup *= 1.15; }, items: { mine: 2 } },
  { id: 'hornet',   name: 'HORNET',   weapon: 'swarm',     icon: '🐝', shape: 'mantis',   color: '#1b2e0a', stroke: '#84cc16', cockpit: '#d9f99d', glow: '132, 204, 22', cost: 275,
    desc: 'Starts with HUNTER SWARM Lv 2, +12% speed', apply: st => { st.speed *= 1.12; }, items: { swarm: 2 } },
  { id: 'razor',    name: 'RAZOR',    weapon: 'boomerang', icon: '🪃', shape: 'crescent', color: '#0a2b36', stroke: '#22d3ee', cockpit: '#cffafe', glow: '34, 211, 238', cost: 350,
    desc: 'Starts with RANG BLADES Lv 2, +10% fire rate', apply: st => { st.fireRate *= 1.1; }, items: { boomerang: 2 } },
  { id: 'apex',     name: 'APEX',     weapon: 'strike',    icon: '🎇', shape: 'trident',  color: '#281042', stroke: '#a855f7', cockpit: '#e9d5ff', glow: '168, 85, 247', cost: 450,
    desc: 'Starts with ORBITAL STRIKE Lv 2, +12% range', apply: st => { st.range *= 1.12; }, items: { strike: 2 } },
  { id: 'singular', name: 'SINGULAR', weapon: 'vortex',    icon: '🌀', shape: 'ring',     color: '#181845', stroke: '#818cf8', cockpit: '#e0e7ff', glow: '129, 140, 248', cost: 550,
    desc: 'Starts with GRAVITY WELL Lv 2, +20% XP gain', apply: st => { st.xpMult *= 1.2; }, items: { vortex: 2 } },
  { id: 'engineer', name: 'ENGINEER', weapon: 'turret',    icon: '🤖', shape: 'heavy',    color: '#0a2d24', stroke: '#34d399', cockpit: '#a7f3d0', glow: '52, 211, 153', cost: 675,
    desc: 'Starts with SENTRY TURRET Lv 2, +0.4 repair/s', apply: st => { st.regen += 0.4; }, items: { turret: 2 } },
  { id: 'sniper',   name: 'SNIPER',   weapon: 'rail',      icon: '💠', shape: 'long',     color: '#09223a', stroke: '#0ea5e9', cockpit: '#e0f2fe', glow: '14, 165, 233', cost: 800,
    desc: 'Starts with RAIL SLUG Lv 2, +1 pierce, +0.3 crit dmg', apply: st => { st.pierce += 1; st.critMult += 0.3; }, items: { rail: 2 } },
  { id: 'breaker',  name: 'BREAKER',  weapon: 'flak',      icon: '🧨', shape: 'wide',     color: '#3b0e1e', stroke: '#fb7185', cockpit: '#ffe4e6', glow: '251, 113, 133', cost: 950,
    desc: 'Starts with SHRAPNEL FLAK Lv 2, +20 hull, +10% dmg', apply: st => { st.maxHp += 20; st.damage *= 1.1; }, items: { flak: 2 } },
  { id: 'reaper',   name: 'REAPER',   weapon: 'saw',       icon: '⚙️', shape: 'crescent', color: '#3b0918', stroke: '#f43f5e', cockpit: '#fecdd3', glow: '244, 63, 94', cost: 1150,
    desc: 'Starts with PLASMA SAWS Lv 2, +10% speed, +1 armor', apply: st => { st.speed *= 1.1; st.armor += 1; }, items: { saw: 2 } },
  { id: 'phoenix',  name: 'PHOENIX',  weapon: 'flamer',    icon: '🔥', shape: 'arrow',    color: '#3d1908', stroke: '#fb923c', cockpit: '#ffedd5', glow: '251, 146, 60', cost: 1400,
    desc: 'Starts with PLASMA TORCH Lv 2, +0.6 repair/s, +15% dmg', apply: st => { st.regen += 0.6; st.damage *= 1.15; }, items: { flamer: 2 } },
];
const SHIP_BY_ID = {};
for (const s of SHIPS) SHIP_BY_ID[s.id] = s;

// Trinkets. Bought in the shop (up to Lv 3), used up when the next run starts.
const TRINKETS = [
  { id: 't_dmg',     name: 'OVERCHARGE',      icon: '⚡', desc: '+35% damage per stack (1 run)',        cost: 55, apply: (st, n) => { st.damage *= (1 + 0.35 * n); } },
  { id: 't_hull',    name: 'BULWARK PLATE',   icon: '🛡️', desc: '+60 hull per stack (1 run)',           cost: 45, apply: (st, n) => { st.maxHp += 60 * n; } },
  { id: 't_speed',   name: 'AFTERBURNER',     icon: '🚀', desc: '+18% speed per stack (1 run)',         cost: 40, apply: (st, n) => { st.speed *= (1 + 0.18 * n); } },
  { id: 't_xp',      name: 'MEMORY CORE',     icon: '💠', desc: '+45% XP gain per stack (1 run)',       cost: 50, apply: (st, n) => { st.xpMult *= (1 + 0.45 * n); } },
  { id: 't_luck',    name: 'GOLDEN DICE',     icon: '🎲', desc: '+2 luck per stack (1 run)',            cost: 55, apply: (st, n) => { st.luck += 2 * n; } },
  { id: 't_credits', name: 'BOUNTY CHIP',     icon: '🪙', desc: '+30% credits per stack (1 run)',       cost: 40, apply: (st, n) => { st.creditMult += 0.3 * n; } },
  { id: 't_reroll',  name: 'SPARE ROLL',      icon: '♻️', desc: '+2 starting rerolls per stack',        cost: 30, apply: () => {} },
  { id: 't_emp',     name: 'EMP CAPACITOR',   icon: '📡', desc: '+1 EMP level per stack (1 run)',       cost: 45, apply: () => {} },
  { id: 't_area',    name: 'WIDE-BEAM LENS',  icon: '✴️', desc: '+22% blast area per stack (1 run)',    cost: 50, apply: (st, n) => { st.area *= (1 + 0.22 * n); } },
  { id: 't_crit',    name: 'LASER SIGHT',     icon: '🎯', desc: '+12% crit chance per stack (1 run)',   cost: 55, apply: (st, n) => { st.crit += 0.12 * n; } },
  { id: 't_haste',   name: 'TURBO CAPACITOR', icon: '⏱️', desc: '+18% cooldown speed per stack',        cost: 55, apply: (st, n) => { st.haste *= (1 + 0.18 * n); } },
  { id: 't_magnet',  name: 'VACUUM PULSE',    icon: '🧲', desc: '+50% pickup range per stack (1 run)',  cost: 35, apply: (st, n) => { st.pickup *= (1 + 0.5 * n); } },
];

const PERK_BY_ID = {};
for (const p of PERKS) PERK_BY_ID[p.id] = p;
const TRINKET_BY_ID = {};
for (const t of TRINKETS) TRINKET_BY_ID[t.id] = t;
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

function mkEl(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

const save = { credits: 0, perks: {}, ships: {}, ship: '', trinkets: {}, mobileControls: null };
// Read the save with care. Whitelist keys and clamp values so a broken or
// hand-edited save cannot pollute prototypes, overflow stats, or inject HTML.
try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) {
    const d = JSON.parse(raw) || {};
    const num = (v, max) => {
      const n = Math.floor(Number(v));
      return Number.isFinite(n) && n > 0 ? Math.min(max, n) : 0;
    };
    const isMap = v => !!v && typeof v === 'object' && !Array.isArray(v);
    save.credits = num(d.credits, 1e9);
    save.perks = {};
    if (isMap(d.perks)) {
      for (const k of Object.keys(d.perks)) {
        if (!hasOwn(PERK_BY_ID, k)) continue;
        const n = num(d.perks[k], PERK_BY_ID[k].max);
        if (n) save.perks[k] = n;
      }
    }
    save.ships = {};
    if (isMap(d.ships)) {
      for (const k of Object.keys(d.ships)) {
        if (hasOwn(SHIP_BY_ID, k) && (d.ships[k] === true || d.ships[k] === 1)) {
          save.ships[k] = true;
        }
      }
    }
    save.ship = (typeof d.ship === 'string' && hasOwn(SHIP_BY_ID, d.ship)) ? d.ship : '';
    save.mobileControls = typeof d.mobileControls === 'boolean' ? d.mobileControls : null;
    save.trinkets = {};
    if (isMap(d.trinkets)) {
      for (const k of Object.keys(d.trinkets)) {
        if (!hasOwn(TRINKET_BY_ID, k)) continue;
        const v = d.trinkets[k];
        const n = v === true ? 1 : num(v, TRINKET_MAX);
        if (n) save.trinkets[k] = n;
      }
    }
  }
} catch (_) {}

function saveGame() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (_) {}
}

const pk = id => save.perks[id] || 0;
const tk = (map, id) => {
  const v = map && map[id];
  if (v === true) return 1;
  return Number(v) > 0 ? Math.floor(Number(v)) : 0;
};

function shipUsable(s) {
  return !s.cost || !!save.ships[s.id];
}
function currentShip() {
  const s = SHIP_BY_ID[save.ship];
  return (s && shipUsable(s)) ? s : SHIPS[0];
}
let previewShipId = currentShip().id;

function renderShipDetail() {
  const s = SHIP_BY_ID[previewShipId] || currentShip();
  const owned = shipUsable(s);
  const wpn = ITEM_BY_ID[s.weapon];
  shipDetail.textContent = '';
  const top = document.createElement('div');
  top.className = 'ship-det-top';
  const nm = document.createElement('div');
  nm.className = 'ship-det-name';
  nm.textContent = s.icon + ' ' + s.name;
  top.appendChild(nm);
  if (!owned) {
    const ubtn = document.createElement('button');
    ubtn.className = 'btn small';
    ubtn.textContent = 'UNLOCK · ' + s.cost + ' CR';
    ubtn.disabled = save.credits < s.cost;
    ubtn.addEventListener('click', () => unlockAndPickShip(s.id));
    top.appendChild(ubtn);
  } else {
    const tag = document.createElement('div');
    tag.className = 'ship-det-wpn';
    tag.textContent = s.id === currentShip().id ? 'ACTIVE SHIP' : 'OWNED';
    top.appendChild(tag);
  }
  const wp = document.createElement('div');
  wp.className = 'ship-det-wpn';
  wp.textContent = 'SIGNATURE: ' + (wpn ? wpn.icon + ' ' + wpn.name : s.weapon);
  const ds = document.createElement('div');
  ds.className = 'ship-det-desc';
  ds.textContent = s.desc;
  shipDetail.appendChild(top);
  shipDetail.appendChild(wp);
  shipDetail.appendChild(ds);
}

function renderShips() {
  const picked = currentShip().id;
  if (!SHIP_BY_ID[previewShipId]) previewShipId = picked;
  shipPick.textContent = '';
  for (const s of SHIPS) {
    const owned = shipUsable(s);
    const sel = s.id === picked;
    const prev = s.id === previewShipId;
    const btn = mkEl('button', 'ship' + (sel ? ' sel' : '') + (owned ? '' : ' locked'));
    if (prev && !sel) btn.style.borderColor = '#ffd166';
    btn.appendChild(mkEl('div', 'ship-icon', s.icon));
    btn.appendChild(mkEl('div', 'ship-name', s.name));
    btn.appendChild(mkEl('div', 'ship-state' + (owned ? ' owned' : ''),
      owned ? (sel ? 'ACTIVE' : 'OWNED') : s.cost + ' CR'));
    btn.addEventListener('click', () => pickShip(s.id));
    shipPick.appendChild(btn);
  }
  renderShipDetail();
}

function unlockAndPickShip(id) {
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
    audio.levelUp();
  }
  save.ship = id;
  previewShipId = id;
  saveGame();
  renderShop();
}

function pickShip(id) {
  const s = SHIP_BY_ID[id];
  if (!s) return;
  audio.unlock();
  audio.click();
  previewShipId = id;
  if (!shipUsable(s)) {
    if (save.credits >= s.cost) {
      shipMsg.textContent = 'Click UNLOCK to buy ' + s.name + ' (' + s.cost + ' CR).';
    } else {
      shipMsg.textContent = 'Need ' + (s.cost - save.credits) + ' more credits to unlock ' + s.name + '.';
    }
    renderShips();
    return;
  }
  shipMsg.textContent = '';
  save.ship = id;
  saveGame();
  updateCreditsUI();
}

function renderTrinketLine() {
  const list = TRINKETS.filter(t => tk(save.trinkets, t.id) > 0);
  trinketLine.textContent = list.length
    ? 'NEXT RUN: ' + list.map(t => t.name + (tk(save.trinkets, t.id) > 1 ? ' x' + tk(save.trinkets, t.id) : '')).join(', ')
    : 'NO TRINKETS FOR THE NEXT RUN';
}

function updateCreditsUI() {
  titleCredits.textContent = save.credits;
  hangarCredits.textContent = save.credits;
  renderShips();
  renderTrinketLine();
}

function makeRow(item, lvText, btnText, disabled, onClick) {
  const row = mkEl('div', 'perk');
  row.appendChild(mkEl('div', 'perk-icon', item.icon));
  const info = mkEl('div', 'perk-info');
  const nm = mkEl('div', 'perk-name', item.name);
  if (lvText) nm.appendChild(mkEl('span', 'perk-lv', lvText));
  info.appendChild(nm);
  info.appendChild(mkEl('div', 'perk-desc', item.desc));
  row.appendChild(info);
  const btn = mkEl('button', 'btn small', btnText);
  btn.disabled = disabled;
  if (!disabled) btn.addEventListener('click', onClick);
  row.appendChild(btn);
  return row;
}

function renderShop() {
  updateCreditsUI();
  perkList.textContent = '';
  for (const perk of PERKS) {
    const lv = pk(perk.id);
    const maxed = lv >= perk.max;
    const cost = perkCost(perk, lv);
    perkList.appendChild(makeRow(perk, 'Lv ' + lv + '/' + perk.max,
      maxed ? 'MAX' : cost + ' CR', maxed || save.credits < cost, () => buyPerk(perk.id)));
  }
  trinketList.textContent = '';
  for (const t of TRINKETS) {
    const lv = tk(save.trinkets, t.id);
    const maxed = lv >= TRINKET_MAX;
    const cost = trinketCost(t, lv);
    trinketList.appendChild(makeRow(t, lv ? 'x' + lv + '/' + TRINKET_MAX : '',
      maxed ? 'MAX' : cost + ' CR', maxed || save.credits < cost, () => buyTrinket(t.id)));
  }
}

function buyPerk(id) {
  audio.unlock();
  const perk = PERKS.find(p => p.id === id);
  if (!perk) return;
  const lv = pk(id);
  const cost = perkCost(perk, lv);
  if (lv >= perk.max || save.credits < cost) return;
  save.credits -= cost;
  save.perks[id] = lv + 1;
  saveGame();
  audio.click();
  renderShop();
}

function buyTrinket(id) {
  audio.unlock();
  const t = TRINKETS.find(x => x.id === id);
  if (!t) return;
  const lv = tk(save.trinkets, t.id);
  const cost = trinketCost(t, lv);
  if (lv >= TRINKET_MAX || save.credits < cost) return;
  save.credits -= cost;
  save.trinkets[t.id] = lv + 1;
  saveGame();
  audio.click();
  renderShop();
}

// Menu flow: title -> ship / level page -> game.
function openHangar() {
  audio.unlock();
  audio.click();
  shipMsg.textContent = '';
  previewShipId = currentShip().id;
  renderShop();
  titleEl.classList.remove('show');
  gameoverEl.classList.remove('show');
  hangarEl.classList.add('show');
  // Drop focus so a hidden button can not take the Space key.
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
}

function showTitle() {
  audio.unlock();
  hangarEl.classList.remove('show');
  gameoverEl.classList.remove('show');
  updateCreditsUI();
  titleEl.classList.add('show');
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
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
  ['fireRate', 'FIRE RATE',   () => r1(effectiveFireRate()) + ' /s'],
  ['bspeed',   'SHOT SPEED',  () => Math.round(player.bulletSpeed)],
  ['haste',    'COOLDOWN',    () => Math.round(effectiveHaste() * 100) + '%'],
  ['area',     'SIZE / AREA', () => Math.round(player.area * 100) + '%'],
  ['shots',    'PROJECTILES', () => player.shots],
  ['pierce',   'PIERCE',      () => player.pierce],
  ['range',    'RANGE',       () => Math.round(player.range)],
  ['crit',     'CRIT CHANCE', () => Math.min(100, Math.round(player.crit * 100)) + '%'],
  ['critMult', 'CRIT DAMAGE', () => r1(player.critMult) + 'x'],
  ['maxHp',    'MAX HULL',    () => Math.round(player.maxHp)],
  ['armor',    'ARMOR',       () => player.armor
    ? player.armor + ' (-' + Math.round((1 - Math.pow(0.92, player.armor)) * 100) + '% dmg)'
    : '0'],
  ['regen',    'REPAIR',      () => r1(player.regen) + ' /s'],
  ['speed',    'SPEED',       () => Math.round(effectiveSpeed())],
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
const joy = { active: false, id: null, dx: 0, dy: 0 };

let mobileControlsOn = save.mobileControls !== null
  ? save.mobileControls
  : !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

function resetJoy() {
  joy.active = false; joy.id = null; joy.dx = 0; joy.dy = 0;
  joyKnob.style.transform = 'translate(0px, 0px)';
}

function syncMobileControlsUI() {
  document.body.classList.toggle('mobile-on', mobileControlsOn);
  mobileBtn.textContent = mobileControlsOn ? 'TOUCH: ON' : 'TOUCH: OFF';
  mobileBtn.classList.toggle('on', mobileControlsOn);
  titleMobileBtn.textContent = mobileControlsOn ? 'MOBILE CONTROLS: ON' : 'MOBILE CONTROLS: OFF';
  const showPad = mobileControlsOn && state.started && !state.over && !state.choosing && !state.paused;
  mobileControlsEl.classList.toggle('show', showPad);
  if (!showPad) resetJoy();
}

function toggleMobileControls() {
  audio.unlock();
  audio.click();
  mobileControlsOn = !mobileControlsOn;
  save.mobileControls = mobileControlsOn;
  saveGame();
  syncMobileControlsUI();
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
}

mobileBtn.addEventListener('click', toggleMobileControls);
titleMobileBtn.addEventListener('click', toggleMobileControls);
mobEmpBtn.addEventListener('click', () => { audio.unlock(); useEmp(); });
mobPauseBtn.addEventListener('click', () => { audio.unlock(); togglePause(); });
mobStatsBtn.addEventListener('click', () => { audio.unlock(); toggleStats(); });
pauseEl.addEventListener('click', () => { if (state.paused) togglePause(); });

function updateJoyFromPoint(clientX, clientY) {
  const rect = joyZone.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = Math.max(28, rect.width * 0.34);
  const dx = clientX - cx, dy = clientY - cy;
  const d = Math.hypot(dx, dy);
  const clamped = Math.min(d, maxR);
  const nx = d > 4 ? dx / d : 0;
  const ny = d > 4 ? dy / d : 0;
  joy.dx = nx * (clamped / maxR);
  joy.dy = ny * (clamped / maxR);
  joyKnob.style.transform = 'translate(' + (nx * clamped).toFixed(1) + 'px,' + (ny * clamped).toFixed(1) + 'px)';
}

joyZone.addEventListener('pointerdown', e => {
  e.preventDefault();
  e.stopPropagation();
  audio.unlock();
  joy.active = true;
  joy.id = e.pointerId;
  try { joyZone.setPointerCapture(e.pointerId); } catch (_) {}
  updateJoyFromPoint(e.clientX, e.clientY);
});
joyZone.addEventListener('pointermove', e => {
  if (!joy.active || e.pointerId !== joy.id) return;
  e.preventDefault();
  updateJoyFromPoint(e.clientX, e.clientY);
});
const endJoy = e => {
  if (!joy.active || (e && e.pointerId !== joy.id)) return;
  resetJoy();
};
joyZone.addEventListener('pointerup', endJoy);
joyZone.addEventListener('pointercancel', endJoy);
window.addEventListener('blur', resetJoy);

window.addEventListener('keydown', e => {
  audio.unlock();
  const k = (e.key || '').toLowerCase();
  const isSpace = e.code === 'Space' || k === ' ' || e.key === 'Spacebar';
  if (isSpace || ['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
    e.preventDefault();
  }
  if (k === 'm' && !e.repeat) {
    audio.toggle();
    return;
  }
  if (titleEl.classList.contains('show')) {
    if (!e.repeat && (isSpace || k === 'enter')) openHangar();
    return;
  }
  if (hangarEl.classList.contains('show')) {
    if (!e.repeat) {
      if (k === 'escape') showTitle();
      else if (isSpace) startRun();
    }
    return;
  }
  if (gameoverEl.classList.contains('show') || state.over) {
    if (!e.repeat && (isSpace || k === 'r' || k === 'enter')) openHangar();
    return;
  }
  if (k === 'tab') { e.preventDefault(); toggleStats(); return; }
  keys.add(k);
  if ((k === 'p' || k === 'escape') && !e.repeat) togglePause();
  if (state.choosing) {
    if (!e.repeat) {
      if (['1', '2', '3'].includes(k)) pickUpgrade(Number(k) - 1);
      else if (k === 'r') rerollChoices();
      else if (isSpace) skipUpgrade();
    }
  } else if (isSpace && !e.repeat) {
    useEmp();
  }
});
window.addEventListener('keyup', e => keys.delete((e.key || '').toLowerCase()));
window.addEventListener('blur', () => keys.clear());

window.addEventListener('pointerdown', () => audio.unlock(), { passive: true });
window.addEventListener('click', () => audio.unlock(), { passive: true });
window.addEventListener('touchend', () => audio.unlock(), { passive: true });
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
const HEALBOT_R = 52;
const SAW_R = 116;
const MAP_R = 3000;
const TRACKER_N = 6;
const TRACKER_RADIUS = 150;
const TRACKER_TIME = 4.5;
const PICKUP_DEFS = {
  cache:  { r: 15, color: '#ffd166', label: 'CREDIT CACHE' },
  repair: { r: 15, color: '#4ade80', label: 'REPAIR POD' },
  xp:     { r: 14, color: '#38bdf8', label: 'DATA STASH' },
  magnet: { r: 16, color: '#22d3ee', label: 'MAGNET BEACON' },
  frenzy: { r: 16, color: '#f472b6', label: 'OVERDRIVE CELL' },
  nuke:   { r: 16, color: '#fb7185', label: 'NUKE CORE' },
};

const state = {
  started: false, over: false, paused: false, choosing: false, showStats: false, ship: '', trinkets: {},
  phase: 'waves', nextBossAt: BOSS_TIME, bossKills: 0,
  rerolls: 2, nextRerollAt: 180, bonusCredits: 0, synActive: [],
  time: 0, kills: 0, level: 1, xp: 0, xpNeed: 6,
  pendingLevels: 0, flash: 0, nukeFlash: 0, spawnTimer: 1,
  frenzyTimer: 0, killFrenzy: 0,
  banner: '', bannerLife: 0,
};

const cam = { x: 0, y: 0, shake: 0 };
let player = null;
let bullets = [], enemies = [], gems = [], particles = [], missiles = [];
let enemyBullets = [], arcs = [], rings = [], mines = [], beams = [];
let boomerangs = [], vortices = [], turrets = [], cans = [];
let trackers = [], pickups = [], floatTexts = [], flames = [];
let nextId = 1;
let currentChoices = [];

// 7-tier card rarity system (boosted by player.luck)
const RARITIES = [
  { id: 'common',    name: 'COMMON',    color: '#94a3b8', mult: 1.0,  rolls: 1, weight: 50 },
  { id: 'uncommon',  name: 'UNCOMMON',  color: '#4ade80', mult: 1.3,  rolls: 1, weight: 25 },
  { id: 'rare',      name: 'RARE',      color: '#38bdf8', mult: 1.65, rolls: 2, weight: 13 },
  { id: 'epic',      name: 'EPIC',      color: '#c084fc', mult: 2.1,  rolls: 2, weight: 7 },
  { id: 'legendary', name: 'LEGENDARY', color: '#fbbf24', mult: 2.75, rolls: 3, weight: 3.3 },
  { id: 'divine',    name: 'DIVINE',    color: '#f472b6', mult: 3.6,  rolls: 3, weight: 1.3 },
  { id: 'godlike',   name: 'GODLIKE',   color: '#fef08a', mult: 4.8,  rolls: 4, weight: 0.4 },
];
const PIERCE_WPNS = new Set(['multi', 'flak', 'turret', 'boomerang']);

function rollRarity(luck) {
  const effLuck = Math.min(20, Math.max(0, luck || 0));
  let total = 0;
  const weights = RARITIES.map((r, idx) => {
    const w = r.weight * (1 + effLuck * idx * 0.14);
    total += w;
    return w;
  });
  let pick = Math.random() * total;
  for (let i = 0; i < RARITIES.length; i++) {
    pick -= weights[i];
    if (pick <= 0) return RARITIES[i];
  }
  return RARITIES[0];
}

function wpnStat(id) {
  if (!player || !player.wpnStats) return { dmg: 1, proj: 0, size: 1, speed: 1, pierce: 0 };
  const ws = player.wpnStats[id];
  return ws || { dmg: 1, proj: 0, size: 1, speed: 1, pierce: 0 };
}

function ensureWpnStat(id) {
  if (!player.wpnStats[id]) player.wpnStats[id] = { dmg: 1, proj: 0, size: 1, speed: 1, pierce: 0 };
  return player.wpnStats[id];
}

function applyWpnBoosts(id, boosts) {
  const ws = ensureWpnStat(id);
  for (const b of boosts) {
    if (b.k === 'dmg') ws.dmg = Math.min(6.0, ws.dmg + b.v);
    else if (b.k === 'proj') ws.proj = Math.min(8, ws.proj + b.v);
    else if (b.k === 'size') ws.size = Math.min(2.6, ws.size + b.v);
    else if (b.k === 'speed') ws.speed = Math.min(3.0, ws.speed + b.v);
    else if (b.k === 'pierce') ws.pierce = Math.min(8, ws.pierce + b.v);
  }
}

function rollWeaponBoosts(u, rar) {
  const pool = ['dmg', 'proj', 'size', 'speed'];
  if (PIERCE_WPNS.has(u.id) || (u.fuse && u.fuse.some(x => PIERCE_WPNS.has(x)))) pool.push('pierce');
  const out = [];
  const count = Math.min(pool.length, rar.rolls);
  for (let i = 0; i < count; i++) {
    const k = pool.splice(randInt(0, pool.length - 1), 1)[0];
    if (k === 'dmg') {
      const v = Math.round(11 * rar.mult) / 100;
      out.push({ k, v, label: '+' + Math.round(v * 100) + '% Weapon Damage' });
    } else if (k === 'proj') {
      const v = Math.max(1, Math.floor(rar.mult * 0.55));
      out.push({ k, v, label: '+' + v + (v === 1 ? ' Projectile / Count' : ' Projectiles / Count') });
    } else if (k === 'size') {
      const v = Math.round(8 * rar.mult) / 100;
      out.push({ k, v, label: '+' + Math.round(v * 100) + '% Weapon Size' });
    } else if (k === 'speed') {
      const v = Math.round(8 * rar.mult) / 100;
      out.push({ k, v, label: '+' + Math.round(v * 100) + '% Attack Speed' });
    } else if (k === 'pierce') {
      const v = Math.max(1, Math.floor(rar.mult * 0.5));
      out.push({ k, v, label: '+' + v + ' Pierce' });
    }
  }
  return out;
}

function modBoostLabels(u, m) {
  if (u.fuse) {
    return modBoostLabels(ITEM_BY_ID[u.fuse[0]], m).concat(modBoostLabels(ITEM_BY_ID[u.fuse[1]], m));
  }
  const id = u.id;
  const ri = v => Math.max(1, Math.round(v));
  if (id === 'dmg') return ['+' + Math.round(18 * m) + '% Damage'];
  if (id === 'rate') return ['+' + Math.round(14 * m) + '% Attack Speed'];
  if (id === 'bspeed') return ['+' + Math.round(18 * m) + '% Bullet Speed'];
  if (id === 'pierce') return ['+' + ri(0.75 * m) + ' Pierce'];
  if (id === 'speed') return ['+' + Math.round(8 * m) + '% Move Speed'];
  if (id === 'hull') return ['+' + Math.round(22 * m) + ' Max Hull & Repair'];
  if (id === 'magnet') return ['+' + Math.round(30 * m) + '% Pickup Range'];
  if (id === 'xp') return ['+' + Math.round(16 * m) + '% XP Gain'];
  if (id === 'crit') return ['+' + Math.round(6 * m) + '% Crit Chance'];
  if (id === 'focus') return ['+' + (Math.round(22 * m) / 100).toFixed(2) + 'x Crit Damage'];
  if (id === 'armor') return ['+' + ri(0.7 * m) + ' Armor'];
  if (id === 'regen') return ['+' + (Math.round(5 * m) / 10).toFixed(1) + ' Hull Repair/s'];
  if (id === 'healbot') return ['+' + ri(0.7 * m) + ' Healing Bot'];
  if (id === 'vamp') return ['+' + ri(0.75 * m) + ' Vampirism'];
  if (id === 'cryo') return ['+' + ri(0.75 * m) + ' Cryo Slow'];
  if (id === 'range') return ['+' + Math.round(10 * m) + '% Attack Range'];
  if (id === 'repair') return ['Restore ' + Math.round(40 * m) + ' Hull Now'];
  if (id === 'thorns') return ['+' + ri(0.75 * m) + ' Thorns'];
  if (id === 'leech') return ['+' + ri(0.75 * m) + ' Kill Repair'];
  if (id === 'shield') return ['+' + ri(0.7 * m) + ' Shield Tier'];
  if (id === 'credits') return ['+' + Math.round(9 * m) + '% Credits'];
  if (id === 'luck') return ['+' + ri(0.75 * m) + ' Luck'];
  if (id === 'area') return ['+' + Math.round(12 * m) + '% Weapon & Shot Size'];
  if (id === 'haste') return ['+' + Math.round(10 * m) + '% Cooldown Speed'];
  if (id === 'bounty') return ['+' + ri(0.7 * m) + ' Luck, +' + Math.round(12 * m) + '% Credits'];
  if (id === 'overdrive') return ['+' + ri(0.75 * m) + ' Kill Frenzy'];
  return [u.desc];
}

// 16 Base Weapons + 26 Base Modules
const BASE_UPGRADES = [
  // --- 16 weapons
  { id: 'multi',     slot: 'weapon', name: 'SIDE CANNONS',    icon: '🔫', desc: '+1 bullet per shot',                    apply: st => { st.shots += 1; } },
  { id: 'drone',     slot: 'weapon', name: 'WING DRONES',     icon: '🛰️', desc: '+1 orbiting attack drone',              apply: st => { st.drones += 1; } },
  { id: 'missile',   slot: 'weapon', name: 'MISSILE PODS',    icon: '☄️', desc: '+1 homing blast missile',               apply: st => { st.missiles += 1; } },
  { id: 'nova',      slot: 'weapon', name: 'PULSE NOVA',      icon: '💥', desc: 'Shockwave blasts nearby enemies',       apply: st => { st.nova += 1; } },
  { id: 'chain',     slot: 'weapon', name: 'ARC CHAIN',       icon: '🌩️', desc: 'Jagged lightning jumps between foes',   apply: st => { st.chain += 1; } },
  { id: 'laser',     slot: 'weapon', name: 'BEAM LANCE',      icon: '🔆', desc: 'Piercing neon beam at nearest foe',     apply: st => { st.laser += 1; } },
  { id: 'mine',      slot: 'weapon', name: 'PROXIMITY MINES', icon: '💣', desc: 'Drop armed mines that explode',         apply: st => { st.mine += 1; } },
  { id: 'swarm',     slot: 'weapon', name: 'HUNTER SWARM',    icon: '🐝', desc: '+1 orbiting blast orb',                 apply: st => { st.swarm += 1; } },
  { id: 'boomerang', slot: 'weapon', name: 'RANG BLADES',     icon: '🪃', desc: 'Spinning blades fly out and return',    apply: st => { st.boomerang += 1; } },
  { id: 'strike',    slot: 'weapon', name: 'ORBITAL STRIKE',  icon: '🎇', desc: 'Calls down blasts on enemy clusters',   apply: st => { st.strike += 1; } },
  { id: 'vortex',    slot: 'weapon', name: 'GRAVITY WELL',    icon: '🌀', desc: 'Pulls and crushes nearby enemies',      apply: st => { st.vortex += 1; } },
  { id: 'turret',    slot: 'weapon', name: 'SENTRY TURRET',   icon: '🤖', desc: 'Deploys an auto-firing defense gun',    apply: st => { st.turret += 1; } },
  { id: 'rail',      slot: 'weapon', name: 'RAIL SLUG',       icon: '💠', desc: 'Hyper-velocity full-pierce rail shot',  apply: st => { st.rail += 1; } },
  { id: 'flak',      slot: 'weapon', name: 'SHRAPNEL FLAK',   icon: '🧨', desc: 'Cone blast of molten shrapnel shards',  apply: st => { st.flak += 1; } },
  { id: 'saw',       slot: 'weapon', name: 'PLASMA SAWS',     icon: '⚙️', desc: '+1 giant spinning plasma sawblade',     apply: st => { st.saw += 1; } },
  { id: 'flamer',    slot: 'weapon', name: 'PLASMA TORCH',    icon: '🔥', desc: 'Searing cone of continuous plasma fire', apply: st => { st.flamer += 1; } },
  // --- 26 modules (scale with rarity multiplier m)
  { id: 'dmg',       slot: 'module', name: 'DAMAGE UP',          icon: '🔥', desc: 'Boosts all weapon damage',            apply: (st, m = 1) => { st.damage *= (1 + 0.18 * m); } },
  { id: 'rate',      slot: 'module', name: 'ATTACK SPEED',       icon: '⚡', desc: 'Faster main weapon fire rate',        apply: (st, m = 1) => { st.fireRate *= (1 + 0.14 * m); } },
  { id: 'bspeed',    slot: 'module', name: 'BULLET SPEED',       icon: '💨', desc: 'Faster bullets and projectiles',      apply: (st, m = 1) => { st.bulletSpeed *= (1 + 0.18 * m); } },
  { id: 'pierce',    slot: 'module', name: 'PIERCING ROUNDS',    icon: '➤',  desc: 'Shots pierce extra enemies',          apply: (st, m = 1) => { st.pierce += Math.max(1, Math.round(0.75 * m)); } },
  { id: 'speed',     slot: 'module', name: 'THRUSTERS',          icon: '🛸', desc: 'Faster ship movement speed',          apply: (st, m = 1) => { st.speed *= (1 + 0.08 * m); } },
  { id: 'hull',      slot: 'module', name: 'HULL PLATING',       icon: '🛡️', desc: 'Raises max hull and repairs',         apply: (st, m = 1) => { st.maxHp += Math.round(22 * m); } },
  { id: 'magnet',    slot: 'module', name: 'TRACTOR BEAM',       icon: '🧲', desc: 'Wider crystal pickup range',          apply: (st, m = 1) => { st.pickup *= (1 + 0.30 * m); } },
  { id: 'xp',        slot: 'module', name: 'DATA UPLINK',        icon: '💠', desc: 'Bonus XP from crystals',              apply: (st, m = 1) => { st.xpMult += 0.16 * m; } },
  { id: 'crit',      slot: 'module', name: 'CRIT CHANCE',        icon: '🎯', desc: 'Higher critical hit chance',          apply: (st, m = 1) => { st.crit += 0.06 * m; } },
  { id: 'focus',     slot: 'module', name: 'CRIT DAMAGE',        icon: '🔍', desc: 'Stronger critical hit damage',        apply: (st, m = 1) => { st.critMult += 0.22 * m; } },
  { id: 'armor',     slot: 'module', name: 'ABLATIVE ARMOR',     icon: '🧱', desc: 'Reduces incoming damage',             apply: (st, m = 1) => { st.armor += Math.max(1, Math.round(0.7 * m)); } },
  { id: 'regen',     slot: 'module', name: 'NANO REPAIR',        icon: '💚', desc: 'Passive hull repair over time',       apply: (st, m = 1) => { st.regen += 0.5 * m; } },
  { id: 'healbot',   slot: 'module', name: 'HEALING BOTS',       icon: '🩺', desc: 'Orbiting bots that repair hull',      apply: (st, m = 1) => { st.healbots += Math.max(1, Math.round(0.7 * m)); } },
  { id: 'vamp',      slot: 'module', name: 'VAMPIRISM',          icon: '🧛', desc: 'Steal hull HP on hits & kills',       apply: (st, m = 1) => { st.vamp += Math.max(1, Math.round(0.75 * m)); } },
  { id: 'cryo',      slot: 'module', name: 'CRYO FIELD',         icon: '❄️', desc: 'Slows enemies near your ship',        apply: (st, m = 1) => { st.cryo += Math.max(1, Math.round(0.75 * m)); } },
  { id: 'range',     slot: 'module', name: 'LONG-RANGE SENSORS', icon: '📡', desc: 'Extends weapon targeting range',      apply: (st, m = 1) => { st.range *= (1 + 0.10 * m); } },
  { id: 'repair',    slot: 'module', name: 'FIELD REPAIR',       icon: '🔧', desc: 'Instant hull restoration',            apply: () => {} },
  { id: 'thorns',    slot: 'module', name: 'THORNS PLATING',     icon: '🦔', desc: 'Contact damage & hit/shield burst',   apply: (st, m = 1) => { st.thorns += Math.max(1, Math.round(0.75 * m)); } },
  { id: 'leech',     slot: 'module', name: 'LEECH CORE',         icon: '🩸', desc: 'Repairs hull for each kill',          apply: (st, m = 1) => { st.leech += Math.max(1, Math.round(0.75 * m)); } },
  { id: 'shield',    slot: 'module', name: 'ENERGY SHIELD',      icon: '🔵', desc: 'Blocks a hit, then recharges',        apply: (st, m = 1) => { st.shield += Math.max(1, Math.round(0.7 * m)); } },
  { id: 'credits',   slot: 'module', name: 'SCRAP HARVESTER',    icon: '🪙', desc: 'Bonus credits from the run',          apply: (st, m = 1) => { st.creditMult += 0.09 * m; } },
  { id: 'luck',      slot: 'module', name: 'LUCKY DICE',         icon: '🎲', desc: 'Rarer cards, better drops & runners', apply: (st, m = 1) => { st.luck += Math.max(1, Math.round(0.75 * m)); } },
  { id: 'area',      slot: 'module', name: 'WEAPON SIZE',        icon: '✴️', desc: 'Larger shots, blasts, and orbiters',  apply: (st, m = 1) => { st.area *= (1 + 0.12 * m); } },
  { id: 'haste',     slot: 'module', name: 'OVERCLOCK BUS',      icon: '⏱️', desc: 'Faster weapon cooldowns',             apply: (st, m = 1) => { st.haste *= (1 + 0.10 * m); } },
  { id: 'bounty',    slot: 'module', name: 'TREASURE RADAR',     icon: '🧭', desc: 'Raises both luck and credits',        apply: (st, m = 1) => { st.luck += Math.max(1, Math.round(0.7 * m)); st.creditMult += 0.12 * m; } },
  { id: 'overdrive', slot: 'module', name: 'FRENZY CORE',        icon: '⚡', desc: 'Kills stack bonus fire rate',         apply: (st, m = 1) => { st.overdrive += Math.max(1, Math.round(0.75 * m)); } },
];

const ITEM_BY_ID = {};
for (const u of BASE_UPGRADES) ITEM_BY_ID[u.id] = u;

const FUSED_UPGRADES = [
  { id: 'railgun',   slot: 'weapon', fuse: ['multi', 'laser'],      name: 'RAILGUN BROADSIDE', icon: '🌠', desc: 'Fused: Side Cannons + Beam Lance' },
  { id: 'hive',      slot: 'weapon', fuse: ['drone', 'swarm'],      name: 'HIVE CARRIER',      icon: '🧬', desc: 'Fused: Wing Drones + Hunter Swarm' },
  { id: 'cluster',   slot: 'weapon', fuse: ['missile', 'mine'],     name: 'CLUSTER STORM',     icon: '🧨', desc: 'Fused: Missile Pods + Proximity Mines' },
  { id: 'supernova', slot: 'weapon', fuse: ['nova', 'chain'],       name: 'SUPERNOVA',         icon: '🌟', desc: 'Fused: Pulse Nova + Arc Chain' },
  { id: 'foundry',   slot: 'weapon', fuse: ['boomerang', 'turret'], name: 'WAR FOUNDRY',       icon: '⚙️', desc: 'Fused: Rang Blades + Sentry Turret' },
  { id: 'horizon',   slot: 'weapon', fuse: ['strike', 'vortex'],    name: 'EVENT HORIZON',     icon: '🌌', desc: 'Fused: Orbital Strike + Gravity Well' },
  { id: 'hyperrail', slot: 'weapon', fuse: ['rail', 'flak'],        name: 'HYPER SHATTERGUN',  icon: '☄️', desc: 'Fused: Rail Slug + Shrapnel Flak' },
  { id: 'hellsaw',   slot: 'weapon', fuse: ['saw', 'flamer'],       name: 'INFERNO RIPPER',    icon: '🔥', desc: 'Fused: Plasma Saws + Plasma Torch' },
  { id: 'overdrive_f', slot: 'module', fuse: ['dmg', 'rate'],       name: 'OVERDRIVE CORE',    icon: '🚀', desc: 'Fused: Plasma Coils + Cooling Vents' },
  { id: 'fortress',  slot: 'module', fuse: ['hull', 'armor'],       name: 'FORTRESS PLATING',  icon: '🏰', desc: 'Fused: Hull Plating + Ablative Armor' },
  { id: 'phoenix',   slot: 'module', fuse: ['regen', 'repair'],     name: 'PHOENIX CORE',      icon: '🐦', desc: 'Fused: Nano Repair + Field Repair' },
  { id: 'deadeye',   slot: 'module', fuse: ['crit', 'focus'],       name: 'DEADEYE SYSTEM',    icon: '👁️', desc: 'Fused: Targeting AI + Focus Lens' },
  { id: 'funnel',    slot: 'module', fuse: ['magnet', 'xp'],        name: 'GRAVITY FUNNEL',    icon: '🕳️', desc: 'Fused: Tractor Beam + Data Uplink' },
  { id: 'vector',    slot: 'module', fuse: ['speed', 'range'],      name: 'VECTOR ENGINE',     icon: '🧭', desc: 'Fused: Thrusters + Long-Range Sensors' },
  { id: 'frostbite', slot: 'module', fuse: ['cryo', 'thorns'],      name: 'FROSTBITE FIELD',   icon: '🧊', desc: 'Fused: Cryo Field + Reactive Plating' },
  { id: 'aegis',     slot: 'module', fuse: ['leech', 'shield'],     name: 'AEGIS CORE',        icon: '💠', desc: 'Fused: Leech Core + Energy Shield' },
  { id: 'titan',     slot: 'module', fuse: ['area', 'haste'],       name: 'TITAN REACTOR',     icon: '✴️', desc: 'Fused: Weapon Size + Overclock Bus' },
  { id: 'jackpot',   slot: 'module', fuse: ['bounty', 'overdrive'], name: 'GOLD RUSH CORE',    icon: '👑', desc: 'Fused: Treasure Radar + Frenzy Core' },
  { id: 'hyperpen',  slot: 'module', fuse: ['bspeed', 'pierce'],    name: 'HYPER PENETRATOR',  icon: '💨', desc: 'Fused: Bullet Speed + Piercing Rounds' },
  { id: 'bloodmed',  slot: 'module', fuse: ['healbot', 'vamp'],     name: 'BLOOD MEDIC ARRAY', icon: '🩺', desc: 'Fused: Healing Bots + Vampirism' },
].map(f => ({
  ...f,
  apply: (st, m = 1) => {
    ITEM_BY_ID[f.fuse[0]].apply(st, m);
    ITEM_BY_ID[f.fuse[1]].apply(st, m);
  },
}));
for (const u of FUSED_UPGRADES) ITEM_BY_ID[u.id] = u;

const UPGRADES = BASE_UPGRADES.concat(FUSED_UPGRADES);

// 21 Synergies
const SYNERGIES = [
  { id: 'storm',     a: 'multi',     b: 'pierce',   name: 'BULLET STORM',      apply: st => { st.fireRate *= 1.15; } },
  { id: 'escort',    a: 'drone',     b: 'missile',  name: 'ESCORT WING',       apply: st => { st.damage *= 1.20; } },
  { id: 'shatter',   a: 'nova',      b: 'cryo',     name: 'SHATTER FIELD',     apply: st => { st.damage *= 1.20; } },
  { id: 'arc',       a: 'chain',     b: 'crit',     name: 'CRITICAL ARC',      apply: st => { st.crit += 0.10; } },
  { id: 'focusbeam', a: 'laser',     b: 'crit',     name: 'FOCUS BEAM',        apply: st => { st.critMult += 0.5; } },
  { id: 'base',      a: 'mine',      b: 'turret',   name: 'FORWARD BASE',      apply: st => { st.maxHp += 50; st.regen += 0.5; } },
  { id: 'hitrun',    a: 'boomerang', b: 'speed',    name: 'HIT AND RUN',       apply: st => { st.speed *= 1.15; } },
  { id: 'collapse',  a: 'vortex',    b: 'nova',     name: 'COLLAPSE',          apply: st => { st.damage *= 1.25; } },
  { id: 'living',    a: 'hull',      b: 'regen',    name: 'LIVING HULL',       apply: st => { st.maxHp += 75; st.regen += 1; } },
  { id: 'salvage',   a: 'magnet',    b: 'xp',       name: 'EFFICIENT SALVAGE', apply: st => { st.xpMult *= 1.25; } },
  { id: 'spite',     a: 'shield',    b: 'thorns',   name: 'SPITE SHIELD',      apply: st => { st.armor += 1; } },
  { id: 'blood',     a: 'leech',     b: 'hull',     name: 'BLOOD PLATING',     apply: st => { st.maxHp += 50; st.leech += 1; } },
  { id: 'reach',     a: 'multi',     b: 'range',    name: 'LONG REACH',        apply: st => { st.range *= 1.15; } },
  { id: 'scav',      a: 'credits',   b: 'magnet',   name: 'SCAVENGER',         apply: st => { st.creditMult += 0.2; } },
  { id: 'gamble',    a: 'luck',      b: 'crit',     name: 'HIGH ROLLER',       apply: st => { st.crit += 0.08; st.creditMult += 0.1; } },
  { id: 'headshot',  a: 'rail',      b: 'crit',     name: 'HEADSHOT RAIL',     apply: st => { st.crit += 0.12; st.critMult += 0.4; } },
  { id: 'shrapnel',  a: 'flak',      b: 'pierce',   name: 'SHRAPNEL STORM',    apply: st => { st.damage *= 1.25; } },
  { id: 'blender',   a: 'saw',       b: 'speed',    name: 'BLENDER',           apply: st => { st.area *= 1.2; st.speed *= 1.1; } },
  { id: 'thermal',   a: 'flamer',    b: 'cryo',     name: 'THERMAL SHOCK',     apply: st => { st.damage *= 1.3; } },
  { id: 'shocktitan', a: 'area',     b: 'nova',     name: 'SHOCKWAVE TITAN',   apply: st => { st.area *= 1.25; } },
  { id: 'hyperclk',  a: 'haste',     b: 'rate',     name: 'HYPERCLOCK',        apply: st => { st.haste *= 1.18; } },
  { id: 'hypersonic', a: 'bspeed',   b: 'multi',    name: 'HYPERSONIC BARRAGE', apply: st => { st.fireRate *= 1.15; st.bulletSpeed *= 1.2; } },
  { id: 'medaegis',  a: 'healbot',   b: 'shield',   name: 'MEDIC AEGIS',       apply: st => { st.maxHp += 35; st.regen += 0.8; } },
  { id: 'crimfang',  a: 'vamp',      b: 'crit',     name: 'CRIMSON FANG',      apply: st => { st.crit += 0.08; st.vamp += 1; } },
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
  drifter:  { r: 14, hp: 22,   speed: 82,  dmg: 10, xp: 2,  color: '#b06bff' },
  dart:     { r: 10, hp: 12,   speed: 148, dmg: 8,  xp: 2,  color: '#ff5470' },
  brute:    { r: 27, hp: 98,   speed: 48,  dmg: 20, xp: 6,  color: '#ff9f43' },
  swarmer:  { r: 8,  hp: 8,    speed: 132, dmg: 5,  xp: 1,  color: '#4ade80' },
  splitter: { r: 18, hp: 46,   speed: 78,  dmg: 12, xp: 4,  color: '#2dd4bf' },
  spitter:  { r: 16, hp: 34,   speed: 70,  dmg: 9,  xp: 3,  color: '#fde047' },
  boss:     { r: 50, hp: 6500, speed: 48,  dmg: 32, xp: 55, color: '#ff2e63' },
  runner:   { r: 13, hp: 32,   speed: 158, dmg: 0,  xp: 0,  color: '#ffe066' },
};

// ---------------------------------------------------------------- stars & nebulae
const STAR_TILE = 1024;
const STAR_TINTS = ['210,232,255', '165,243,252', '233,213,255', '254,240,138', '255,255,255'];
const starLayers = [
  { n: 65, f: 0.18, r: 1.0, a: 0.35 },
  { n: 55, f: 0.38, r: 1.4, a: 0.55 },
  { n: 36, f: 0.68, r: 1.9, a: 0.80 },
  { n: 18, f: 1.05, r: 2.3, a: 0.95 },
].map(L => {
  const stars = [];
  for (let i = 0; i < L.n; i++) {
    stars.push({
      x: Math.random() * STAR_TILE,
      y: Math.random() * STAR_TILE,
      tint: STAR_TINTS[i % STAR_TINTS.length],
      phase: Math.random() * TAU,
    });
  }
  return { ...L, stars };
});

const NEBULA_CLOUDS = [
  { x: -650, y: -420, r: 620, col: 'rgba(56, 189, 248, 0.08)' },
  { x: 520,  y: -580, r: 720, col: 'rgba(139, 92, 246, 0.09)' },
  { x: 400,  y: 480,  r: 680, col: 'rgba(236, 72, 153, 0.07)' },
  { x: -580, y: 510,  r: 640, col: 'rgba(20, 184, 166, 0.07)' },
  { x: 0,    y: 0,    r: 820, col: 'rgba(59, 130, 246, 0.06)' },
];

// ---------------------------------------------------------------- run setup
function effectiveFireRate() {
  if (!player) return 2.4;
  const frenz = state.frenzyTimer > 0 ? 1.6 : 1;
  const kf = player.overdrive > 0 ? (1 + Math.min(0.25 * player.overdrive, state.killFrenzy * 0.025 * player.overdrive)) : 1;
  return Math.min(20, player.fireRate * frenz * kf);
}
function effectiveHaste() {
  if (!player) return 1;
  return player.haste * (state.frenzyTimer > 0 ? 1.4 : 1);
}
function effectiveSpeed() {
  if (!player) return 230;
  return player.speed * (state.frenzyTimer > 0 ? 1.25 : 1);
}

function baseStats() {
  const st = {
    maxHp: 100 + 20 * pk('vigor'),
    speed: 235 * (1 + 0.05 * pk('agility')),
    damage: 12 * (1 + 0.10 * pk('might')),
    fireRate: 2.4 * (1 + 0.08 * pk('rapid')),
    shots: 1, pierce: 0, bulletSpeed: 680, range: 580,
    pickup: 135 * (1 + 0.15 * pk('magnet')),
    xpMult: 1 + 0.10 * pk('greed'),
    crit: 0.04 * pk('crit'), critMult: 2.5,
    armor: pk('armor'), regen: 0.25 * pk('regen'),
    area: 1 + 0.08 * pk('area'),
    haste: 1 + 0.06 * pk('haste'),
    drones: 0, missiles: 0, nova: 0, chain: 0, laser: 0, mine: 0, swarm: 0, cryo: 0,
    boomerang: 0, strike: 0, vortex: 0, turret: 0,
    rail: 0, flak: 0, saw: 0, flamer: 0,
    thorns: 0, leech: 0, shield: 0, overdrive: 0, healbots: 0, vamp: 0, creditMult: 1, luck: 0,
  };
  const ship = SHIP_BY_ID[state.ship] || SHIPS[0];
  ship.apply(st);
  for (const t of TRINKETS) {
    const n = tk(state.trinkets, t.id);
    if (n > 0) t.apply(st, n);
  }
  return st;
}

function recompute() {
  const st = baseStats();
  for (const u of UPGRADES) {
    const lvl = player.taken[u.id] || 0;
    if (!lvl) continue;
    const rolls = (player.modRolls && player.modRolls[u.id]) || null;
    for (let i = 0; i < lvl; i++) {
      const m = rolls && rolls[i] !== undefined ? rolls[i] : 1;
      u.apply(st, m);
    }
  }
  const active = [];
  for (const s of SYNERGIES) {
    if ((player.taken[s.a] || 0) > 0 && (player.taken[s.b] || 0) > 0) {
      s.apply(st);
      active.push(s);
    }
  }
  st.damage = Math.min(8000, st.damage);
  st.fireRate = Math.min(16, st.fireRate);
  st.bulletSpeed = Math.min(1500, st.bulletSpeed);
  st.speed = Math.min(620, st.speed);
  st.pickup = Math.min(850, st.pickup);
  st.range = Math.min(1050, st.range);
  st.xpMult = Math.min(8, st.xpMult);
  st.area = Math.min(3.0, st.area);
  st.haste = Math.min(3.5, st.haste);
  st.crit = Math.min(1.0, st.crit);
  if (st.drones > 0) st.drones += wpnStat('drone').proj;
  if (st.swarm > 0) st.swarm += wpnStat('swarm').proj;
  if (st.saw > 0) st.saw += wpnStat('saw').proj;
  st.healbots = Math.min(10, st.healbots);
  st.drones = Math.min(12, st.drones);
  st.swarm = Math.min(10, st.swarm);
  st.saw = Math.min(8, st.saw);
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
  add('magnet', 4);
  add('frenzy', 4);
  add('nuke', 3);
}

function addFloatText(x, y, text, color, big = false) {
  if (floatTexts.length > 75) floatTexts.shift();
  floatTexts.push({
    x: x + rand(-8, 8), y: y - 10,
    vy: big ? -58 : -40,
    text, color, big,
    life: big ? 0.78 : 0.56,
    maxLife: big ? 0.78 : 0.56,
  });
}

function collectPickup(p) {
  const col = PICKUP_DEFS[p.type].color;
  addParticles(p.x, p.y, col, 18, 280);
  rings.push({ x: p.x, y: p.y, r: 0, max: 75, life: 0.3, maxLife: 0.3, color: col });
  audio.pickup();
  if (p.type === 'cache') {
    const reward = Math.round(rand(18, 34) * (1 + 0.45 * player.luck) * (1 + state.time / 280));
    state.bonusCredits += reward;
    addFloatText(p.x, p.y, '+' + reward + ' CR', '#ffd166', true);
    state.banner = 'CREDIT CACHE · +' + reward + ' CR';
    state.bannerLife = 2.5;
  } else if (p.type === 'repair') {
    const heal = Math.round(45 + player.maxHp * 0.12);
    player.hp = Math.min(player.maxHp, player.hp + heal);
    addFloatText(p.x, p.y, '+' + heal + ' HULL', '#4ade80', true);
    state.banner = 'REPAIR POD · +' + heal + ' HULL';
    state.bannerLife = 2.5;
    updateHud();
  } else if (p.type === 'xp') {
    gainXp(22 + state.time * 0.08);
    addFloatText(p.x, p.y, 'DATA STASH', '#7fe7ff', true);
    state.banner = 'DATA STASH';
    state.bannerLife = 2;
  } else if (p.type === 'magnet') {
    for (const g of gems) g.pull = true;
    for (const c of cans) c.pull = true;
    rings.push({ x: player.x, y: player.y, r: 0, max: 320, life: 0.45, maxLife: 0.45, color: '#22d3ee' });
    state.banner = 'MAGNET BEACON — ALL CRYSTALS PULLED';
    state.bannerLife = 2.8;
  } else if (p.type === 'frenzy') {
    state.frenzyTimer = Math.max(state.frenzyTimer, 12);
    rings.push({ x: player.x, y: player.y, r: 0, max: 160, life: 0.35, maxLife: 0.35, color: '#f472b6' });
    state.banner = 'OVERDRIVE CELL — 12s FRENZY';
    state.bannerLife = 2.8;
  } else if (p.type === 'nuke') {
    cam.shake = Math.max(cam.shake, 18);
    state.nukeFlash = 0.85;
    audio.emp();
    const rad = Math.hypot(W, H) * 0.72;
    rings.push({ x: player.x, y: player.y, r: 0, max: rad, life: 0.55, maxLife: 0.55, color: '#fb7185' });
    rings.push({ x: player.x, y: player.y, r: 0, max: rad * 0.65, life: 0.45, maxLife: 0.45, color: '#fde047' });
    enemyBullets = [];
    for (const e of enemies) {
      if (e.dead || e.retreat) continue;
      if (dist2(e.x, e.y, player.x, player.y) < rad * rad) {
        const dmg = e.type === 'boss' ? e.maxHp * 0.14 : (e.elite ? e.maxHp * 0.65 : e.maxHp + 10);
        damageEnemy(e, dmg, e.x - player.x, e.y - player.y, true);
      }
    }
    state.banner = 'NUKE CORE DETONATED';
    state.bannerLife = 3;
  }
}

function resetRun(trinkets) {
  const ship = currentShip();
  state.ship = ship.id;
  state.trinkets = trinkets || {};
  bullets = []; enemies = []; gems = []; particles = []; missiles = [];
  enemyBullets = []; arcs = []; rings = []; mines = []; beams = [];
  boomerangs = []; vortices = []; turrets = []; cans = [];
  floatTexts = []; flames = [];
  scatterMap();
  nextId = 1;
  currentChoices = [];
  state.started = false; state.over = false; state.paused = false; state.choosing = false; state.showStats = false;
  statPanel.classList.remove('show');
  state.phase = 'waves'; state.nextBossAt = BOSS_TIME; state.bossKills = 0;
  state.rerolls = 2 + pk('reroll') + tk(state.trinkets, 't_reroll') * 2;
  state.nextRerollAt = 180;
  state.bonusCredits = 0; state.synActive = [];
  state.time = 0; state.kills = 0; state.level = 1; state.xp = 0; state.xpNeed = 6;
  state.pendingLevels = 0; state.flash = 0; state.nukeFlash = 0; state.spawnTimer = 1;
  state.frenzyTimer = 0; state.killFrenzy = 0;
  state.banner = ''; state.bannerLife = 0;

  player = {
    x: 0, y: 0, r: 15, angle: -Math.PI / 2,
    hp: 100, taken: {}, wpnStats: {}, modRolls: {},
    fireTimer: 0.25, missileTimer: 1.1, novaTimer: 1.8, chainTimer: 0.7,
    laserTimer: 0.9, mineTimer: 1.3, boomerangTimer: 0.9, strikeTimer: 1.3,
    vortexTimer: 3.2, turretTimer: 2.2,
    railTimer: 1.2, flakTimer: 0.8, flamerTimer: 0.08, healBotTimer: 1.5,
    shieldCd: 0, empCd: 0, invuln: 0,
  };
  player.taken = Object.assign({ vamp: 1, thorns: 1 }, ship.items);
  recompute();
  player.hp = player.maxHp;
  cam.x = player.x - W / 2;
  cam.y = player.y - H / 2;
  cam.shake = 0;
  buildEl.style.display = 'none';
  empEl.style.display = 'none';
  syncMobileControlsUI();
  renderBuild();
  updateHud();
  updateCreditsUI();
}

function startRun() {
  audio.unlock();
  audio.click();
  // Trinkets work for this run only. Use them up now.
  const trinkets = Object.assign({}, save.trinkets);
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
  syncMobileControlsUI();
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
}

// ---------------------------------------------------------------- build hud
function renderBuild() {
  if (!player) return;
  const fill = (el, slot) => {
    el.textContent = '';
    const owned = UPGRADES.filter(u => u.slot === slot && player.taken[u.id]);
    for (let i = 0; i < MAX_SLOTS; i++) {
      const u = owned[i];
      if (u) {
        const d = mkEl('div', 'slot' + (u.fuse ? ' fused' : ''));
        d.title = u.name + ' Lv ' + player.taken[u.id];
        d.appendChild(mkEl('span', '', u.icon));
        d.appendChild(mkEl('span', 'lv', String(player.taken[u.id])));
        el.appendChild(d);
      } else {
        el.appendChild(mkEl('div', 'slot empty', '·'));
      }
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
    const u = pool.splice(randInt(0, pool.length - 1), 1)[0];
    const rar = rollRarity(player.luck);
    const boosts = u.slot === 'weapon' ? rollWeaponBoosts(u, rar) : [];
    const labels = u.slot === 'weapon' ? boosts.map(b => b.label) : modBoostLabels(u, rar.mult);
    out.push({ u, rar, boosts, labels });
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
    cam.shake = Math.max(cam.shake, 10);
    audio.fuse();
    addParticles(player.x, player.y, '#ffd166', 36, 360);
    rings.push({ x: player.x, y: player.y, r: 0, max: 160, life: 0.45, maxLife: 0.45, color: '#ffd166' });
    fused = true;
  }
  return fused;
}

function openLevelUp() {
  state.choosing = true;
  levelupEl.classList.add('show');
  syncMobileControlsUI();
  audio.levelUp();
  showChoices();
}

function showChoices() {
  currentChoices = rollChoices();
  cardsEl.textContent = '';
  currentChoices.forEach((choice, i) => {
    const { u, rar, labels } = choice;
    const lv = player.taken[u.id] || 0;
    const btn = mkEl('button', 'card ' + (u.fuse ? 'fused ' : (u.slot === 'weapon' ? 'wpn ' : 'mod ')) + 'rar-' + rar.id);
    const hints = synergyHints(u);
    btn.appendChild(mkEl('div', 'key', String(i + 1)));
    const rBadge = mkEl('div', 'rarity', rar.name);
    rBadge.style.color = rar.color;
    btn.appendChild(rBadge);
    btn.appendChild(mkEl('div', 'icon', u.icon));
    btn.appendChild(mkEl('div', 'name', u.name));
    btn.appendChild(mkEl('div', 'desc', u.desc));
    if (labels && labels.length) {
      const box = mkEl('div', 'boosts');
      for (const line of labels) {
        const d = mkEl('div', '', '• ' + line);
        d.style.color = rar.color;
        box.appendChild(d);
      }
      btn.appendChild(box);
    }
    btn.appendChild(mkEl('div', 'lvl' + (lv ? '' : ' new'),
      lv ? ('Lv ' + lv + ' → Lv ' + (lv + 1)) : ('NEW ' + (u.slot === 'weapon' ? 'WEAPON' : 'MODULE'))));
    if (hints.length) {
      const syn = mkEl('div', 'syn');
      hints.forEach((h, hi) => {
        if (hi > 0) syn.appendChild(document.createElement('br'));
        syn.appendChild(document.createTextNode(h));
      });
      btn.appendChild(syn);
    }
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
  audio.click();
  state.rerolls -= 1;
  showChoices();
}

function skipUpgrade() {
  if (!state.choosing) return;
  audio.click();
  state.pendingLevels -= 1;
  levelupEl.classList.remove('show');
  if (state.pendingLevels > 0) openLevelUp();
  else { state.choosing = false; syncMobileControlsUI(); }
}

function pickUpgrade(i) {
  if (!state.choosing) return;
  const choice = currentChoices[i];
  if (!choice) return;
  const { u, rar, boosts } = choice;
  audio.click();
  player.taken[u.id] = (player.taken[u.id] || 0) + 1;
  if (u.slot === 'weapon') {
    if (u.fuse) {
      applyWpnBoosts(u.fuse[0], boosts);
      applyWpnBoosts(u.fuse[1], boosts);
    } else {
      applyWpnBoosts(u.id, boosts);
    }
  } else {
    if (!player.modRolls[u.id]) player.modRolls[u.id] = [];
    while (player.modRolls[u.id].length < player.taken[u.id] - 1) player.modRolls[u.id].push(1);
    player.modRolls[u.id].push(rar.mult);
  }
  const before = new Set(state.synActive);
  const fused = tryFuse();
  const active = recompute();
  state.synActive = active.map(s => s.id);
  const fresh = active.filter(s => !before.has(s.id));
  if (!fused && fresh.length) {
    state.banner = 'SYNERGY: ' + fresh.map(s => s.name).join(' + ');
    state.bannerLife = 3;
  }
  if (u.id === 'hull') player.hp = Math.min(player.maxHp, player.hp + Math.round(22 * rar.mult));
  if (u.id === 'repair') player.hp = Math.min(player.maxHp, player.hp + Math.round(40 * rar.mult));
  renderBuild();
  state.pendingLevels -= 1;
  levelupEl.classList.remove('show');
  if (state.pendingLevels > 0) openLevelUp();
  else { state.choosing = false; syncMobileControlsUI(); }
  updateHud();
}

function togglePause() {
  if (!state.started || state.over || state.choosing) return;
  state.paused = !state.paused;
  pauseEl.classList.toggle('show', state.paused);
  syncMobileControlsUI();
}

// ---------------------------------------------------------------- helpers
function addParticles(x, y, color, n, speed, glow = false) {
  if (particles.length > 520) return;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, s = rand(speed * 0.25, speed);
    const ml = rand(0.22, 0.58);
    particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: ml, maxLife: ml, r: rand(1.6, 3.8), color, glow,
    });
  }
}

function dronePos(k) {
  const a = state.time * 2.6 + k * TAU / player.drones;
  return { x: player.x + Math.cos(a) * DRONE_R, y: player.y + Math.sin(a) * DRONE_R };
}

function healBotPos(k) {
  const a = -state.time * 2.1 + k * TAU / player.healbots;
  return { x: player.x + Math.cos(a) * HEALBOT_R, y: player.y + Math.sin(a) * HEALBOT_R };
}

function swarmPos(k) {
  const a = -state.time * 3.4 + k * TAU / player.swarm;
  return { x: player.x + Math.cos(a) * (DRONE_R + 34), y: player.y + Math.sin(a) * (DRONE_R + 34) };
}

function sawPos(k) {
  const r = SAW_R * Math.min(1.6, player.area);
  const a = state.time * 4.2 + k * TAU / (player.saw + 1);
  return { x: player.x + Math.cos(a) * r, y: player.y + Math.sin(a) * r };
}

function cryoRadius() {
  return (120 + player.cryo * 18) * player.area;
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
  xpText.textContent = 'LV ' + state.level + ' · XP ' + Math.floor(state.xp) + ' / ' + state.xpNeed +
    (state.frenzyTimer > 0 ? ' · FRENZY ' + state.frenzyTimer.toFixed(0) + 's' : '');
  const ready = player.empCd <= 0;
  empFill.style.width = (ready ? 100 : (1 - player.empCd / empCooldown()) * 100).toFixed(1) + '%';
  empFill.classList.toggle('ready', ready);
  empText.textContent = ready ? 'EMP READY [SPACE]' : 'EMP ' + player.empCd.toFixed(1) + 's';
  mobEmpBtn.textContent = ready ? 'EMP READY' : 'EMP ' + player.empCd.toFixed(1) + 's';
  mobEmpBtn.classList.toggle('cooling', !ready);
  if (state.showStats) updateStats();
}

// ---------------------------------------------------------------- spawning
const WAVE_STEPS = [
  [0,   1.55, 1],
  [30,  1.2,  1],
  [60,  0.98, 2],
  [120, 0.82, 2],
  [180, 0.68, 3],
  [240, 0.58, 3],
  [300, 0.48, 4],
  [360, 0.40, 4],
  [420, 0.34, 5],
  [480, 0.29, 6],
  [540, 0.25, 7],
  [600, 0.22, 8],
  [660, 0.19, 9],
  [720, 0.17, 10],
  [780, 0.15, 12],
  [840, 0.13, 14],
];

function waveRules(t) {
  if (t >= 840) {
    const over = t - 840;
    return { interval: Math.max(0.08, 0.13 - over * 0.0004), batch: 14 + Math.floor(over / 60) };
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
  const elite = !isRunner && type !== 'boss' && Math.random() < Math.min(0.24, Math.max(0, (t - 150) / 1600));
  // Tuned polynomial HP & damage scaling: fun early, challenging mid-to-late
  const hpMult = isRunner
    ? (1 + t / 180)
    : (type === 'boss'
      ? (1 + t / 75) * (1 + state.bossKills * 1.25)
      : (1 + t / 36 + Math.pow(t / 112, 2.55)) * (elite ? 3.1 : 1));
  const dmgMult = isRunner ? 0 : (1 + t / 92 + Math.pow(t / 340, 1.8));
  const speedMult = isRunner ? (1 + Math.min(0.6, t / 900)) : (1 + Math.min(1.25, t / 480));
  const xpVal = Math.max(1, Math.round(base.xp * (elite ? 3 : 1) * (1 + t / 480)));

  const e = {
    id: nextId++, type, elite, retreat: false, engaged: false, stun: 0, hitFlash: 0,
    r: base.r * (elite ? 1.32 : 1),
    hp: base.hp * hpMult,
    speed: base.speed * speedMult * rand(0.9, 1.1) * (elite ? 1.12 : 1),
    dmg: base.dmg * dmgMult * (elite ? 1.45 : 1),
    xp: isRunner ? 0 : xpVal,
    color: elite ? '#ffe066' : base.color,
    x: opts.x, y: opts.y,
    rot: Math.random() * TAU,
    shootCd: rand(1.5, 2.5),
    summonCd: 3,
    droneCd: 0, sawCd: 0, flameCd: 0, swarmCd: 0, thornsCd: 0,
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
  cam.shake = Math.max(cam.shake, 14);
  audio.emp();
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

function damageEnemy(e, dmg, kx, ky, isCrit = false) {
  if (e.dead) return;
  e.hp -= dmg;
  e.hitFlash = 0.08;
  if (player.vamp > 0 && dmg > 0 && player.hp < player.maxHp) {
    const steal = Math.min(2.5, dmg * 0.006 * player.vamp);
    player.hp = Math.min(player.maxHp, player.hp + steal);
  }
  addParticles(e.x, e.y, isCrit ? '#fde047' : e.color, isCrit ? 4 : 2, isCrit ? 170 : 120, isCrit);
  if (isCrit || dmg >= player.damage * 1.4 || e.type === 'boss' || e.elite || Math.random() < 0.38) {
    addFloatText(e.x, e.y - e.r * 0.6, Math.round(dmg) + (isCrit ? '!' : ''), isCrit ? '#fde047' : '#e2e8f0', isCrit);
  }
  if (isCrit) audio.crit();
  if (kx || ky) {
    const k = e.type === 'brute' || e.type === 'boss' ? 0.004 : 0.014;
    e.x += kx * k; e.y += ky * k;
  }
  if (e.hp <= 0) {
    e.dead = true;
    state.kills += 1;
    state.killFrenzy = Math.min(10, state.killFrenzy + 1);
    if (player.leech > 0) player.hp = Math.min(player.maxHp, player.hp + 0.25 * player.leech);
    if (player.vamp > 0) {
      player.hp = Math.min(player.maxHp, player.hp + 0.55 * player.vamp);
      if (Math.random() < 0.35) addParticles(e.x, e.y, '#fb7185', 4, 150, true);
    }
    const big = e.type === 'brute' || e.type === 'boss' || e.elite;
    addParticles(e.x, e.y, e.color, big ? 18 : 8, big ? 290 : 210, true);
    if (big) {
      cam.shake = Math.max(cam.shake, e.type === 'boss' ? 22 : 5);
      rings.push({ x: e.x, y: e.y, r: 0, max: e.r * 2.2, life: 0.28, maxLife: 0.28, color: e.color });
      audio.explode();
    }
    if (e.type === 'runner') {
      const reward = Math.round(rand(15, 28) * (1 + 0.5 * player.luck) * (1 + state.time / 280));
      state.bonusCredits += reward;
      addParticles(e.x, e.y, '#ffe066', 24, 300, true);
      addFloatText(e.x, e.y, '+' + reward + ' CR', '#ffd166', true);
      state.banner = 'CREDIT RUNNER DOWN · +' + reward + ' CR';
      state.bannerLife = 2.5;
      audio.pickup();
    } else {
      gems.push({ x: e.x, y: e.y, value: e.xp, pull: false, r: e.elite ? 6.5 : 5 });
      if (e.type !== 'boss' && Math.random() < 0.0005 + 0.0005 * player.luck) {
        cans.push({ x: e.x, y: e.y, pull: false, r: 12, t: Math.random() * 6 });
      }
    }
    if (e.type === 'splitter') {
      for (let i = 0; i < 2; i++) spawnEnemy('swarmer', { x: e.x + rand(-14, 14), y: e.y + rand(-14, 14) });
    }
    if (e.type === 'boss') {
      state.bossKills += 1;
      state.phase = 'waves';
      state.nextBossAt += BOSS_INTERVAL;
      state.spawnTimer = 2.5;
      state.rerolls += 1;
      state.banner = 'DREADNOUGHT DESTROYED — WAVES RESUME · +1 REROLL';
      state.bannerLife = 4;
      addParticles(e.x, e.y, '#ffd166', 44, 460, true);
      rings.push({ x: e.x, y: e.y, r: 0, max: 260, life: 0.55, maxLife: 0.55, color: '#ffd166' });
      for (let i = 0; i < 18; i++) {
        gems.push({ x: e.x + rand(-70, 70), y: e.y + rand(-70, 70), value: Math.round(6 + state.time * 0.02), pull: false, r: 6 });
      }
    }
    if (gems.length > 420) {
      const a = gems.shift(), b = gems.shift();
      gems.push({ x: b.x, y: b.y, value: a.value + b.value, pull: true, r: 6.5 });
    }
  }
}

function triggerThorns() {
  if (player.thorns <= 0) return;
  const r = (95 + 14 * player.thorns) * player.area;
  const td = player.damage * (0.9 + 0.45 * player.thorns);
  rings.push({ x: player.x, y: player.y, r: 0, max: r, life: 0.28, maxLife: 0.28, color: '#ff9f43' });
  for (const e of enemies) {
    if (e.dead) continue;
    if (dist2(e.x, e.y, player.x, player.y) < (r + e.r) * (r + e.r)) {
      damageEnemy(e, td, e.x - player.x, e.y - player.y);
    }
  }
}

function hurtPlayer(dmg) {
  if (player.invuln > 0 || state.over) return;
  if (player.shield > 0 && player.shieldCd <= 0) {
    player.shieldCd = Math.max(5, 14 - player.shield * 1.2);
    player.invuln = 0.6;
    cam.shake = Math.max(cam.shake, 5);
    addParticles(player.x, player.y, '#7fe7ff', 18, 260, true);
    rings.push({ x: player.x, y: player.y, r: 0, max: 80, life: 0.3, maxLife: 0.3, color: '#7fe7ff' });
    triggerThorns();
    return;
  }
  player.hp -= dmg * Math.pow(0.92, player.armor);
  player.invuln = 0.9;
  state.flash = 0.65;
  cam.shake = Math.max(cam.shake, 9);
  audio.hurt();
  addParticles(player.x, player.y, '#ff4d6d', 12, 240, true);
  triggerThorns();
  updateHud();
  if (player.hp <= 0) die();
}

function die() {
  player.hp = 0;
  cam.shake = 20;
  audio.explode();
  addParticles(player.x, player.y, '#38bdf8', 46, 440, true);
  addParticles(player.x, player.y, '#ffffff', 24, 320, true);
  endRun();
}

function endRun() {
  if (state.over) return;
  state.over = true;
  state.showStats = false;
  statPanel.classList.remove('show');
  const earned = Math.floor(
    (state.time * 0.75 + state.kills * 0.65 + state.level * 4 + state.bossKills * 180 + state.bonusCredits) *
    player.creditMult *
    (1 + 0.12 * pk('fortune')) *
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
  syncMobileControlsUI();
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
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

  const ws = wpnStat('multi');
  const n = player.shots + ws.proj;
  const base = Math.atan2(targets[0].e.y - player.y, targets[0].e.x - player.x);
  const ship = SHIP_BY_ID[state.ship] || SHIPS[0];
  for (let i = 0; i < n; i++) {
    let ang;
    if (targets.length >= n) {
      ang = Math.atan2(targets[i].e.y - player.y, targets[i].e.x - player.x);
    } else {
      ang = base + (i - (n - 1) / 2) * 0.14;
    }
    const crit = Math.random() < player.crit;
    const sizeScale = Math.min(2.5, (0.5 + 0.5 * player.area) * ws.size);
    bullets.push({
      x: player.x + Math.cos(ang) * 18,
      y: player.y + Math.sin(ang) * 18,
      vx: Math.cos(ang) * player.bulletSpeed,
      vy: Math.sin(ang) * player.bulletSpeed,
      r: (crit ? 7 : 5) * sizeScale,
      crit,
      color: crit ? '#fde047' : ship.stroke,
      damage: player.damage * ws.dmg * (crit ? player.critMult : 1),
      pierce: player.pierce + ws.pierce,
      life: player.range / player.bulletSpeed, hit: [],
    });
  }
  audio.shoot();
  addParticles(player.x + Math.cos(base) * 20, player.y + Math.sin(base) * 20, ship.stroke, 3, 110, true);
}

function fireFlak() {
  const target = nearestEnemy(player.range * 0.8);
  if (!target) return;
  const ws = wpnStat('flak');
  const base = Math.atan2(target.y - player.y, target.x - player.x);
  const pellets = 5 + player.flak * 2 + ws.proj * 2;
  const spread = 0.58 * Math.min(1.5, player.area * ws.size);
  const spMult = player.bulletSpeed / 680;
  const sizeScale = Math.min(2.3, (0.5 + 0.5 * player.area) * ws.size);
  for (let i = 0; i < pellets; i++) {
    const ang = base + rand(-spread / 2, spread / 2);
    const sp = rand(460, 620) * spMult;
    const crit = Math.random() < player.crit;
    bullets.push({
      x: player.x + Math.cos(ang) * 16,
      y: player.y + Math.sin(ang) * 16,
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp,
      r: (crit ? 5.5 : 4) * sizeScale,
      crit, flak: true,
      color: crit ? '#fde047' : '#fb7185',
      damage: player.damage * ws.dmg * (0.55 + 0.18 * player.flak) * (crit ? player.critMult : 1),
      pierce: Math.max(0, player.pierce + ws.pierce),
      life: (0.42 * player.area * ws.size) / Math.max(1, spMult * 0.75), hit: [],
    });
  }
  cam.shake = Math.max(cam.shake, 3);
  audio.explode();
  addParticles(player.x + Math.cos(base) * 18, player.y + Math.sin(base) * 18, '#fb7185', 8, 220, true);
}

function fireRail() {
  const target = nearestEnemy(980);
  if (!target) return;
  const ws = wpnStat('rail');
  const baseAng = Math.atan2(target.y - player.y, target.x - player.x);
  const shots = 1 + Math.min(4, ws.proj);
  const len = (680 + 55 * player.rail) * Math.min(1.8, player.area * ws.size);
  const crit = Math.random() < (player.crit + 0.15);
  const dmg = player.damage * ws.dmg * (2.2 + 0.75 * player.rail) * (crit ? player.critMult : 1);
  const width = (12 + 2.5 * player.rail) * player.area * ws.size;
  for (let s = 0; s < shots; s++) {
    const ang = baseAng + (s - (shots - 1) / 2) * 0.16;
    const x2 = player.x + Math.cos(ang) * len;
    const y2 = player.y + Math.sin(ang) * len;
    beams.push({ x1: player.x, y1: player.y, x2, y2, life: 0.28, maxLife: 0.28, color: '#38bdf8', width: width * 1.15 });
    for (let k = 1; k <= 2; k++) {
      const t = k * 0.28;
      rings.push({
        x: player.x + Math.cos(ang) * len * t,
        y: player.y + Math.sin(ang) * len * t,
        r: 0, max: 28 * player.area * ws.size, life: 0.2, maxLife: 0.2, color: '#7dd3fc',
      });
    }
    for (const e of enemies) {
      if (e.dead) continue;
      const rr = width + e.r;
      if (segDist2(e.x, e.y, player.x, player.y, x2, y2) < rr * rr) {
        damageEnemy(e, dmg, Math.cos(ang) * 280, Math.sin(ang) * 280, crit);
      }
    }
  }
  cam.shake = Math.max(cam.shake, 4.5);
  audio.shoot();
}

function pulseFlamer() {
  const ws = wpnStat('flamer');
  const sz = Math.min(2.4, player.area * ws.size);
  const target = nearestEnemy(320 * sz);
  const base = target ? Math.atan2(target.y - player.y, target.x - player.x) : player.angle;
  const reach = (195 + 22 * player.flamer) * sz;
  const halfCone = Math.min(1.05, 0.44 + ws.proj * 0.08);
  for (let i = 0; i < 3 + Math.min(3, ws.proj); i++) {
    const a = base + rand(-halfCone, halfCone);
    const sp = rand(260, 420) * sz;
    flames.push({
      x: player.x + Math.cos(a) * 18,
      y: player.y + Math.sin(a) * 18,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      r: rand(7, 13) * sz,
      life: 0.36, maxLife: 0.36,
    });
  }
  const dmg = player.damage * ws.dmg * (0.38 + 0.16 * player.flamer);
  for (const e of enemies) {
    if (e.dead || e.flameCd > 0) continue;
    const dx = e.x - player.x, dy = e.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d > reach + e.r) continue;
    let diff = Math.atan2(dy, dx) - base;
    while (diff > Math.PI) diff -= TAU;
    while (diff < -Math.PI) diff += TAU;
    if (Math.abs(diff) <= halfCone + 0.15) {
      e.flameCd = 0.16;
      const crit = Math.random() < player.crit;
      damageEnemy(e, dmg * (crit ? player.critMult : 1), dx * 0.4, dy * 0.4, crit);
    }
  }
}

function explodeMissile(m) {
  addParticles(m.x, m.y, '#ffb347', 18, 340, true);
  addParticles(m.x, m.y, '#fff3c4', 8, 200, true);
  rings.push({ x: m.x, y: m.y, r: 0, max: m.r, life: 0.28, maxLife: 0.28, color: '#ffb347' });
  audio.explode();
  const r2 = m.r * m.r;
  for (const e of enemies) {
    if (e.dead) continue;
    if (dist2(e.x, e.y, m.x, m.y) < r2 + e.r * e.r) damageEnemy(e, m.damage, e.x - m.x, e.y - m.y);
  }
}

function makeBoltPoints(x1, y1, x2, y2) {
  const pts = [{ x: x1, y: y1 }];
  const segs = 5;
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const off = rand(-14, 14);
    pts.push({ x: x1 + dx * t + nx * off, y: y1 + dy * t + ny * off });
  }
  pts.push({ x: x2, y: y2 });
  return pts;
}

function fireChain() {
  const ws = wpnStat('chain');
  const dmg = player.damage * ws.dmg * (1 + 0.45 * player.chain);
  const used = new Set();
  let fx = player.x, fy = player.y;
  for (let i = 0; i < 2 + player.chain + ws.proj; i++) {
    let best = null, bestD = ((i === 0 ? 540 : 230) * player.area * ws.size) ** 2;
    for (const e of enemies) {
      if (e.dead || e.retreat || used.has(e.id)) continue;
      const d = dist2(e.x, e.y, fx, fy);
      if (d < bestD) { bestD = d; best = e; }
    }
    if (!best) break;
    used.add(best.id);
    arcs.push({ pts: makeBoltPoints(fx, fy, best.x, best.y), life: 0.18, maxLife: 0.18 });
    const crit = Math.random() < player.crit;
    damageEnemy(best, dmg * (crit ? player.critMult : 1), 0, 0, crit);
    fx = best.x; fy = best.y;
  }
}

function pulseNova() {
  const ws = wpnStat('nova');
  const radius = (115 + 18 * player.nova) * player.area * ws.size;
  const dmg = player.damage * ws.dmg * (1 + 0.55 * player.nova) * (1 + ws.proj * 0.25);
  rings.push({ x: player.x, y: player.y, r: 0, max: radius, life: 0.36, maxLife: 0.36, color: '#22d3ee' });
  addParticles(player.x, player.y, '#7fe7ff', 18, 280, true);
  for (const e of enemies) {
    if (e.dead) continue;
    if (dist2(e.x, e.y, player.x, player.y) < (radius + e.r) * (radius + e.r)) {
      damageEnemy(e, dmg, e.x - player.x, e.y - player.y);
    }
  }
}

function fireLaser() {
  const target = nearestEnemy(920);
  if (!target) return;
  const ws = wpnStat('laser');
  const baseAng = Math.atan2(target.y - player.y, target.x - player.x);
  const shots = 1 + Math.min(4, ws.proj);
  const len = (500 + 45 * player.laser) * Math.min(1.8, player.area * ws.size);
  const crit = Math.random() < player.crit;
  const dmg = player.damage * ws.dmg * (1.6 + 0.55 * player.laser) * (crit ? player.critMult : 1);
  const width = (11 + 2.2 * player.laser) * player.area * ws.size;
  for (let s = 0; s < shots; s++) {
    const ang = baseAng + (s - (shots - 1) / 2) * 0.22;
    const x2 = player.x + Math.cos(ang) * len;
    const y2 = player.y + Math.sin(ang) * len;
    beams.push({ x1: player.x, y1: player.y, x2, y2, life: 0.22, maxLife: 0.22, color: '#e879f9', width });
    for (const e of enemies) {
      if (e.dead) continue;
      const rr = width + e.r;
      if (segDist2(e.x, e.y, player.x, player.y, x2, y2) < rr * rr) {
        damageEnemy(e, dmg, e.x - player.x, e.y - player.y, crit);
      }
    }
  }
}

function orbitalStrike() {
  const live = enemies.filter(e => !e.dead && !e.retreat && dist2(e.x, e.y, player.x, player.y) < 740 * 740);
  if (!live.length) return;
  const ws = wpnStat('strike');
  const radius = (74 + 12 * player.strike) * player.area * ws.size;
  const dmg = player.damage * ws.dmg * (1.6 + 0.55 * player.strike);
  const n = 1 + Math.floor(player.strike / 2) + ws.proj;
  for (let k = 0; k < n; k++) {
    const target = live[randInt(0, live.length - 1)];
    rings.push({ x: target.x, y: target.y, r: 0, max: radius, life: 0.34, maxLife: 0.34, color: '#e879f9' });
    beams.push({ x1: target.x, y1: target.y - 420, x2: target.x, y2: target.y, life: 0.24, maxLife: 0.24, color: '#f0abfc', width: 16 });
    addParticles(target.x, target.y, '#ff9de2', 16, 280, true);
    for (const e of enemies) {
      if (e.dead) continue;
      if (dist2(e.x, e.y, target.x, target.y) < (radius + e.r) * (radius + e.r)) {
        damageEnemy(e, dmg, e.x - target.x, e.y - target.y);
      }
    }
  }
}

function empLevel() {
  return pk('emp') + tk(state.trinkets, 't_emp');
}

function empCooldown() {
  return Math.max(5, 16 - 1.5 * empLevel());
}

function useEmp() {
  if (!state.started || state.over || state.paused || state.choosing) return;
  if (player.empCd > 0) return;
  const lvl = empLevel();
  player.empCd = empCooldown();
  const radius = 210 * (1 + 0.15 * lvl) * player.area;
  const dmg = player.damage * (2.2 + 0.85 * lvl);
  const stun = 1.25 + 0.22 * lvl;
  cam.shake = Math.max(cam.shake, 12);
  audio.emp();
  rings.push({ x: player.x, y: player.y, r: 0, max: radius, life: 0.42, maxLife: 0.42, color: '#38bdf8' });
  rings.push({ x: player.x, y: player.y, r: 0, max: radius * 0.65, life: 0.5, maxLife: 0.5, color: '#e0fbff' });
  addParticles(player.x, player.y, '#7fe7ff', 32, 420, true);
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
      const push = e.type === 'boss' ? 25 : 85;
      const dl = d || 1;
      e.x += (dx / dl) * push;
      e.y += (dy / dl) * push;
      damageEnemy(e, dmg, 0, 0);
    }
  }
}

function spawnVortex() {
  const ws = wpnStat('vortex');
  const t = nearestEnemy(720);
  const x = t ? t.x : player.x + Math.cos(player.angle) * 240;
  const y = t ? t.y : player.y + Math.sin(player.angle) * 240;
  vortices.push({
    x, y, life: 3.0 + ws.proj * 0.4, maxLife: 3.0 + ws.proj * 0.4,
    r: (135 + 18 * player.vortex) * player.area * ws.size, tick: 0,
    dmg: player.damage * ws.dmg * (0.55 + 0.28 * player.vortex),
  });
}

// ---------------------------------------------------------------- update
function update(dt) {
  if (!state.started || state.over || state.paused || state.choosing) {
    if (state.over) state.flash = Math.max(0, state.flash - dt * 1.2);
    cam.shake = Math.max(0, cam.shake - dt * 28);
    return;
  }

  state.time += dt;
  state.flash = Math.max(0, state.flash - dt * 1.6);
  state.nukeFlash = Math.max(0, state.nukeFlash - dt * 1.8);
  state.frenzyTimer = Math.max(0, state.frenzyTimer - dt);
  state.killFrenzy = Math.max(0, state.killFrenzy - dt * 2.2);
  cam.shake = Math.max(0, cam.shake - dt * 32);
  if (state.bannerLife > 0) state.bannerLife = Math.max(0, state.bannerLife - dt);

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

  const spd = effectiveSpeed();
  let moving = false;
  if (mx || my) {
    moving = true;
    const len = Math.hypot(mx, my);
    player.x += (mx / len) * spd * dt;
    player.y += (my / len) * spd * dt;
    player.angle = Math.atan2(my, mx);
  } else if (joy.active && (Math.abs(joy.dx) > 0.08 || Math.abs(joy.dy) > 0.08)) {
    moving = true;
    player.x += joy.dx * spd * dt;
    player.y += joy.dy * spd * dt;
    player.angle = Math.atan2(joy.dy, joy.dx);
  } else if (pointer.active) {
    const wx = pointer.x + cam.x, wy = pointer.y + cam.y;
    const dx = wx - player.x, dy = wy - player.y;
    const d = Math.hypot(dx, dy);
    if (d > 8) {
      moving = true;
      const step = Math.min(d, spd * dt);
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
  // Subtle thruster exhaust trail when moving
  if (moving && Math.random() < 0.55) {
    const ship = SHIP_BY_ID[state.ship] || SHIPS[0];
    const ba = player.angle + Math.PI + rand(-0.25, 0.25);
    particles.push({
      x: player.x + Math.cos(player.angle + Math.PI) * 14,
      y: player.y + Math.sin(player.angle + Math.PI) * 14,
      vx: Math.cos(ba) * rand(40, 110), vy: Math.sin(ba) * rand(40, 110),
      life: 0.22, maxLife: 0.22, r: rand(1.8, 3.2), color: ship.stroke, glow: true,
    });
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

  // --- aim toward nearest enemy when stationary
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
  const haste = effectiveHaste();
  player.fireTimer -= dt * wpnStat('multi').speed;
  if (player.fireTimer <= 0) {
    fireBullets();
    player.fireTimer = 1 / effectiveFireRate();
  }

  if (player.missiles > 0) {
    const ws = wpnStat('missile');
    player.missileTimer -= dt * haste * ws.speed;
    if (player.missileTimer <= 0) {
      player.missileTimer = 2.0;
      const live = enemies.filter(e => !e.dead && !e.retreat && dist2(e.x, e.y, player.x, player.y) < 950 * 950);
      const count = player.missiles + ws.proj;
      for (let i = 0; i < count; i++) {
        const target = live.length ? live[randInt(0, live.length - 1)] : null;
        missiles.push({
          x: player.x, y: player.y, angle: Math.random() * TAU,
          target, speed: 360 * (player.bulletSpeed / 680), life: 3.2,
          damage: player.damage * ws.dmg * 3.1, r: 88 * player.area * ws.size, dead: false,
        });
      }
    }
  }

  if (player.nova > 0) {
    player.novaTimer -= dt * haste * wpnStat('nova').speed;
    if (player.novaTimer <= 0) { player.novaTimer = 3.8; pulseNova(); }
  }
  if (player.chain > 0) {
    player.chainTimer -= dt * haste * wpnStat('chain').speed;
    if (player.chainTimer <= 0) { player.chainTimer = 2.1; fireChain(); }
  }
  if (player.laser > 0) {
    player.laserTimer -= dt * haste * wpnStat('laser').speed;
    if (player.laserTimer <= 0) { player.laserTimer = 1.85; fireLaser(); }
  }
  if (player.mine > 0) {
    const ws = wpnStat('mine');
    player.mineTimer -= dt * haste * ws.speed;
    if (player.mineTimer <= 0) {
      player.mineTimer = 1.6;
      const drops = 1 + Math.min(3, ws.proj);
      for (let k = 0; k < drops; k++) {
        if (mines.length >= 45) mines.shift();
        mines.push({
          x: player.x + rand(-18, 18), y: player.y + rand(-18, 18),
          r: 74 * player.area * ws.size, arm: 0.45, life: 14,
          damage: player.damage * ws.dmg * (2.1 + 0.55 * player.mine),
        });
      }
    }
  }
  if (player.boomerang > 0) {
    const ws = wpnStat('boomerang');
    player.boomerangTimer -= dt * haste * ws.speed;
    if (player.boomerangTimer <= 0) {
      player.boomerangTimer = 1.75;
      const count = player.boomerang + ws.proj;
      const base = player.angle;
      for (let i = 0; i < count; i++) {
        const ang = base + (i - (count - 1) / 2) * 0.45;
        const bsp = 440 * (player.bulletSpeed / 680);
        boomerangs.push({
          x: player.x, y: player.y,
          vx: Math.cos(ang) * bsp, vy: Math.sin(ang) * bsp,
          t: 0, out: 0.7, life: 2.8,
          damage: player.damage * ws.dmg * (1.1 + 0.45 * player.boomerang),
          r: 14 * Math.min(2.2, player.area * ws.size), hit: new Set(), hit2: new Set(),
        });
      }
    }
  }
  if (player.strike > 0) {
    player.strikeTimer -= dt * haste * wpnStat('strike').speed;
    if (player.strikeTimer <= 0) { player.strikeTimer = 3.0; orbitalStrike(); }
  }
  if (player.vortex > 0) {
    player.vortexTimer -= dt * haste * wpnStat('vortex').speed;
    if (player.vortexTimer <= 0) { player.vortexTimer = 7.5; spawnVortex(); }
  }
  if (player.turret > 0) {
    const ws = wpnStat('turret');
    player.turretTimer -= dt * haste * ws.speed;
    if (player.turretTimer <= 0) {
      player.turretTimer = Math.max(3.5, 7.5 - player.turret * 0.8);
      const a = player.angle + Math.PI;
      turrets.push({ x: player.x + Math.cos(a) * 40, y: player.y + Math.sin(a) * 40, life: 15, cd: 0, ang: 0 });
      if (turrets.length > 8 + ws.proj) turrets.shift();
    }
  }
  if (player.rail > 0) {
    player.railTimer -= dt * haste * wpnStat('rail').speed;
    if (player.railTimer <= 0) { player.railTimer = Math.max(0.95, 2.0 - player.rail * 0.14); fireRail(); }
  }
  if (player.flak > 0) {
    player.flakTimer -= dt * haste * wpnStat('flak').speed;
    if (player.flakTimer <= 0) { player.flakTimer = Math.max(0.55, 1.15 - player.flak * 0.08); fireFlak(); }
  }
  if (player.flamer > 0) {
    player.flamerTimer -= dt * haste * wpnStat('flamer').speed;
    if (player.flamerTimer <= 0) { player.flamerTimer = 0.09; pulseFlamer(); }
  }
  if (player.healbots > 0) {
    player.healBotTimer -= dt * haste;
    if (player.healBotTimer <= 0) {
      player.healBotTimer = 2.2;
      const heal = Math.round((2.5 + 1.5 * player.healbots) * 10) / 10;
      const before = player.hp;
      player.hp = Math.min(player.maxHp, player.hp + heal);
      if (player.hp > before + 0.1) {
        addFloatText(player.x, player.y - 18, '+' + Math.round(player.hp - before), '#4ade80', false);
      }
      for (let i = 0; i < player.healbots; i++) {
        const bp = healBotPos(i);
        beams.push({ x1: bp.x, y1: bp.y, x2: player.x, y2: player.y, life: 0.24, maxLife: 0.24, color: '#4ade80', width: 5 });
        addParticles(bp.x, bp.y, '#4ade80', 4, 110, true);
      }
    }
  }

  // --- enemies
  const screenEdge = Math.hypot(W, H) / 2 + 260;
  for (const e of enemies) {
    if (e.dead) continue;
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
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
        shootEnemyBullet(e, Math.atan2(dy, dx), 210, e.dmg * 0.8);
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
        e.shootCd = 2.6;
        const base = Math.random() * TAU;
        for (let i = 0; i < 14; i++) shootEnemyBullet(e, base + i * TAU / 14, 170, e.dmg * 0.5);
      }
      e.summonCd -= dt;
      if (e.summonCd <= 0) {
        e.summonCd = 6.5;
        for (let i = 0; i < 4; i++) spawnEnemy('swarmer', { x: e.x + rand(-55, 55), y: e.y + rand(-55, 55) });
      }
    }

    e.rot += dt * (e.type === 'brute' || e.type === 'boss' ? 0.65 : 1.9);
    e.droneCd -= dt;
    e.sawCd -= dt;
    e.flameCd -= dt;
    e.swarmCd -= dt;
    e.thornsCd -= dt;

    if (d < e.r + player.r) {
      if (player.thorns > 0 && e.thornsCd <= 0) {
        e.thornsCd = 0.35;
        const crit = Math.random() < player.crit;
        const td = player.damage * (0.65 + 0.35 * player.thorns) * (crit ? player.critMult : 1);
        damageEnemy(e, td, (e.x - player.x) * 6, (e.y - player.y) * 6, crit);
      }
      if (e.dmg > 0) hurtPlayer(e.dmg);
    }

    if (player.drones > 0 && e.droneCd <= 0) {
      const ws = wpnStat('drone');
      const dCount = player.drones;
      const dr = 10 * ws.size;
      for (let i = 0; i < dCount; i++) {
        const dp = dronePos(i);
        if (dist2(e.x, e.y, dp.x, dp.y) < (e.r + dr) * (e.r + dr)) {
          e.droneCd = 0.42 / ws.speed;
          damageEnemy(e, player.damage * ws.dmg * 1.45, 0, 0);
          break;
        }
      }
    }

    if (player.saw > 0 && e.sawCd <= 0) {
      const ws = wpnStat('saw');
      const sawCount = player.saw + 1;
      const sr = 20 * Math.min(2.2, player.area * ws.size);
      for (let i = 0; i < sawCount; i++) {
        const sp2 = sawPos(i);
        if (dist2(e.x, e.y, sp2.x, sp2.y) < (e.r + sr) * (e.r + sr)) {
          e.sawCd = 0.24 / ws.speed;
          const crit = Math.random() < player.crit;
          damageEnemy(e, player.damage * ws.dmg * (1.25 + 0.35 * player.saw) * (crit ? player.critMult : 1), e.x - sp2.x, e.y - sp2.y, crit);
          addParticles(e.x, e.y, '#fb7185', 4, 190, true);
          break;
        }
      }
    }

    if (player.swarm > 0 && e.swarmCd <= 0) {
      const ws = wpnStat('swarm');
      for (let i = 0; i < player.swarm; i++) {
        const sp2 = swarmPos(i);
        const sr = e.r + 14 * ws.size;
        if (dist2(e.x, e.y, sp2.x, sp2.y) < sr * sr) {
          e.swarmCd = 0.35 / ws.speed;
          const blast = 64 * player.area * ws.size;
          addParticles(sp2.x, sp2.y, '#ffb347', 12, 240, true);
          rings.push({ x: sp2.x, y: sp2.y, r: 0, max: blast, life: 0.22, maxLife: 0.22, color: '#ffb347' });
          for (const other of enemies) {
            if (other.dead) continue;
            if (dist2(other.x, other.y, sp2.x, sp2.y) < (blast + other.r) * (blast + other.r)) {
              damageEnemy(other, player.damage * ws.dmg * (1.25 + 0.4 * player.swarm), other.x - sp2.x, other.y - sp2.y);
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
        damageEnemy(e, b.damage, b.vx, b.vy, b.crit);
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
      const turn = 7.5 * dt;
      m.angle += Math.max(-turn, Math.min(turn, diff));
    }
    m.x += Math.cos(m.angle) * m.speed * dt;
    m.y += Math.sin(m.angle) * m.speed * dt;
    if (Math.random() < 0.45) {
      particles.push({
        x: m.x - Math.cos(m.angle) * 8, y: m.y - Math.sin(m.angle) * 8,
        vx: rand(-20, 20), vy: rand(-20, 20),
        life: 0.18, maxLife: 0.18, r: 2.2, color: '#ff9f43', glow: true,
      });
    }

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
        if (dist2(e.x, e.y, m.x, m.y) < (e.r + 28) * (e.r + 28)) { boom = true; break; }
      }
    }
    if (boom) {
      addParticles(m.x, m.y, '#ffb347', 16, 280, true);
      rings.push({ x: m.x, y: m.y, r: 0, max: m.r, life: 0.32, maxLife: 0.32, color: '#ffb347' });
      audio.explode();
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
      b.x += (dx / d) * 580 * dt;
      b.y += (dy / d) * 580 * dt;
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
    if (doTick) v.tick = 0.45;
    for (const e of enemies) {
      if (e.dead || e.retreat) continue;
      const dx = v.x - e.x, dy = v.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < v.r) {
        if (e.type !== 'boss') { e.x += (dx / d) * 105 * dt; e.y += (dy / d) * 105 * dt; }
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
      let best = null, bd = 440 * 440;
      for (const e of enemies) {
        if (e.dead || e.retreat) continue;
        const d = dist2(e.x, e.y, t.x, t.y);
        if (d < bd) { bd = d; best = e; }
      }
      if (best) {
        const ws = wpnStat('turret');
        t.cd = 0.5 / (haste * ws.speed);
        const ang = Math.atan2(best.y - t.y, best.x - t.x);
        t.ang = ang;
        const tsp = 720 * (player.bulletSpeed / 680);
        bullets.push({
          x: t.x + Math.cos(ang) * 14, y: t.y + Math.sin(ang) * 14,
          vx: Math.cos(ang) * tsp, vy: Math.sin(ang) * tsp,
          r: 4 * Math.min(2.2, (0.5 + 0.5 * player.area) * ws.size), color: '#34d399',
          damage: player.damage * ws.dmg * 0.85, pierce: ws.pierce, life: 0.7, hit: [],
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
      const sp = 560 + (1 - Math.min(1, d / player.pickup)) * 260;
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
      const step = Math.min(d, 460 * dt);
      c.x += (dx / d) * step;
      c.y += (dy / d) * step;
    }
    if (d < player.r + c.r) {
      cans.splice(i, 1);
      addParticles(player.x, player.y, '#1de9b6', 16, 220, true);
      grantLevel();
      if (!state.choosing) { openLevelUp(); updateHud(); }
    }
  }

  // --- trackers
  for (const tr of trackers) {
    if (tr.done) continue;
    const d = Math.hypot(player.x - tr.x, player.y - tr.y);
    if (d < TRACKER_RADIUS) {
      tr.charge += dt;
      if (tr.charge >= TRACKER_TIME) {
        tr.done = true;
        tr.charge = TRACKER_TIME;
        cam.shake = Math.max(cam.shake, 8);
        addParticles(tr.x, tr.y, '#1de9b6', 28, 340, true);
        rings.push({ x: tr.x, y: tr.y, r: 0, max: 210, life: 0.45, maxLife: 0.45, color: '#1de9b6' });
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

  // --- particles, flames, arcs, beams, rings, floating text
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.95; p.vy *= 0.95;
  }
  for (let i = flames.length - 1; i >= 0; i--) {
    const f = flames[i];
    f.life -= dt;
    if (f.life <= 0) { flames.splice(i, 1); continue; }
    f.x += f.vx * dt; f.y += f.vy * dt;
    f.vx *= 0.96; f.vy *= 0.96;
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
  for (let i = floatTexts.length - 1; i >= 0; i--) {
    const f = floatTexts[i];
    f.life -= dt;
    if (f.life <= 0) { floatTexts.splice(i, 1); continue; }
    f.y += f.vy * dt;
    f.vy *= 0.93;
  }

  updateHud();
}

function grantLevel() {
  state.level += 1;
  // Smooth polynomial XP curve tuned for rarity-scaled upgrades
  const L = state.level - 1;
  state.xpNeed = Math.round(7 + L * 6.5 + Math.pow(L, 1.58) * 2.2);
  state.pendingLevels += 1;
}

function gainXp(v) {
  state.xp += v * player.xpMult;
  let gained = 0;
  while (state.xp >= state.xpNeed && gained < 10) {
    state.xp -= state.xpNeed;
    grantLevel();
    gained += 1;
  }
  if (gained >= 10 && state.xp >= state.xpNeed) state.xp = state.xpNeed - 1;
  if (state.pendingLevels > 0 && !state.choosing) {
    openLevelUp();
    updateHud();
  }
}

// ---------------------------------------------------------------- render
function drawBackground(cx, cy) {
  ctx.fillStyle = '#04060e';
  ctx.fillRect(0, 0, W, H);

  // Parallax deep-space nebula clouds
  for (const n of NEBULA_CLOUDS) {
    const nx = W * 0.5 + (n.x - cx * 0.14);
    const ny = H * 0.5 + (n.y - cy * 0.14);
    if (nx < -n.r || nx > W + n.r || ny < -n.r || ny > H + n.r) continue;
    const g = ctx.createRadialGradient(nx, ny, 0, nx, ny, n.r);
    g.addColorStop(0, n.col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(nx - n.r, ny - n.r, n.r * 2, n.r * 2);
  }

  // Twinkling 4-layer colored starfield
  const t = state.time || performance.now() * 0.001;
  for (const L of starLayers) {
    const ox = wrap(cx * L.f, STAR_TILE);
    const oy = wrap(cy * L.f, STAR_TILE);
    for (const s of L.stars) {
      const x0 = wrap(s.x - ox, STAR_TILE);
      const y0 = wrap(s.y - oy, STAR_TILE);
      const tw = 0.72 + 0.28 * Math.sin(t * 2.4 + s.phase);
      ctx.fillStyle = 'rgba(' + s.tint + ',' + (L.a * tw).toFixed(2) + ')';
      for (let x = x0; x < W; x += STAR_TILE) {
        for (let y = y0; y < H; y += STAR_TILE) {
          ctx.fillRect(x, y, L.r, L.r);
        }
      }
    }
  }

  // Subtle holographic sector grid in world space
  const step = 160;
  const gx0 = -wrap(cx, step);
  const gy0 = -wrap(cy, step);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.045)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = gx0; x < W; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
  for (let y = gy0; y < H; y += step) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
  ctx.stroke();
}

function drawEnemy(e, x, y) {
  ctx.save();
  ctx.translate(x, y);
  const flash = e.hitFlash > 0;
  ctx.lineWidth = 2;

  if (e.type === 'runner') {
    const pulse = 0.5 + 0.5 * Math.sin(state.time * 14);
    ctx.fillStyle = 'rgba(255, 224, 102, ' + (0.22 + 0.32 * pulse).toFixed(2) + ')';
    ctx.beginPath(); ctx.arc(0, 0, e.r + 12 + pulse * 5, 0, TAU); ctx.fill();
    ctx.fillStyle = flash ? '#ffffff' : (pulse > 0.5 ? '#ffe066' : '#fff7c2');
    ctx.strokeStyle = '#ffffff';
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
    // Thruster glow
    ctx.fillStyle = 'rgba(255, 84, 112, 0.45)';
    ctx.beginPath(); ctx.moveTo(-4, e.r * 0.5); ctx.lineTo(4, e.r * 0.5); ctx.lineTo(0, e.r + 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = flash ? '#ffffff' : '#3a0f1c';
    ctx.strokeStyle = flash ? '#ffffff' : e.color;
    ctx.beginPath();
    ctx.moveTo(0, -e.r - 7); ctx.lineTo(e.r, e.r); ctx.lineTo(0, e.r * 0.35); ctx.lineTo(-e.r, e.r);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffb3c2';
    ctx.beginPath(); ctx.arc(0, -2, 2.5, 0, TAU); ctx.fill();
  } else if (e.type === 'brute') {
    ctx.rotate(e.rot);
    ctx.fillStyle = flash ? '#ffffff' : '#3a1d08';
    ctx.strokeStyle = flash ? '#ffffff' : e.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6;
      const px = Math.cos(a) * e.r, py = Math.sin(a) * e.r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 190, 110, 0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, e.r * 0.48, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(0, 0, e.r * 0.22, 0, TAU); ctx.fill();
  } else if (e.type === 'swarmer') {
    ctx.rotate(e.rot);
    ctx.fillStyle = flash ? '#ffffff' : '#052e16';
    ctx.strokeStyle = flash ? '#ffffff' : e.color;
    ctx.beginPath();
    ctx.moveTo(0, -e.r - 3); ctx.lineTo(e.r, e.r); ctx.lineTo(0, e.r * 0.4); ctx.lineTo(-e.r, e.r);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (e.type === 'splitter') {
    const pulse = 1 + 0.08 * Math.sin(state.time * 6 + e.id);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = flash ? '#ffffff' : '#052e2b';
    ctx.strokeStyle = flash ? '#ffffff' : e.color;
    ctx.beginPath(); ctx.arc(0, 0, e.r, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(-4, 0, e.r * 0.4, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.arc(4, 0, e.r * 0.4, 0, TAU); ctx.stroke();
  } else if (e.type === 'spitter') {
    ctx.rotate(e.rot);
    ctx.fillStyle = flash ? '#ffffff' : '#3a3006';
    ctx.strokeStyle = flash ? '#ffffff' : e.color;
    ctx.fillRect(-e.r * 0.88, -e.r * 0.88, e.r * 1.76, e.r * 1.76);
    ctx.strokeRect(-e.r * 0.88, -e.r * 0.88, e.r * 1.76, e.r * 1.76);
    ctx.fillStyle = '#fef08a';
    ctx.beginPath(); ctx.arc(0, 0, e.r * 0.36, 0, TAU); ctx.fill();
  } else if (e.type === 'boss') {
    // Outer rotating dreadnought armor plates
    ctx.save();
    ctx.rotate(e.rot);
    ctx.fillStyle = flash ? '#ffffff' : '#2d0614';
    ctx.strokeStyle = flash ? '#ffffff' : e.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8;
      const rad = i % 2 === 0 ? e.r * 1.06 : e.r * 0.88;
      const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    // Counter-rotating inner ring
    ctx.save();
    ctx.rotate(-e.rot * 1.6);
    ctx.strokeStyle = 'rgba(255, 90, 140, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, e.r * 0.56, 0, TAU); ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = i * TAU / 4;
      ctx.fillStyle = '#ffd0dc';
      ctx.beginPath(); ctx.arc(Math.cos(a) * e.r * 0.56, Math.sin(a) * e.r * 0.56, 4.5, 0, TAU); ctx.fill();
    }
    ctx.restore();
    // Pulsing reactor core
    const p = 0.7 + 0.3 * Math.sin(state.time * 8);
    ctx.fillStyle = 'rgba(255, 46, 99, ' + p.toFixed(2) + ')';
    ctx.beginPath(); ctx.arc(0, 0, e.r * 0.28, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff0f5';
    ctx.beginPath(); ctx.arc(0, 0, e.r * 0.13, 0, TAU); ctx.fill();
  } else {
    ctx.rotate(e.rot);
    ctx.fillStyle = flash ? '#ffffff' : '#241038';
    ctx.strokeStyle = flash ? '#ffffff' : e.color;
    ctx.beginPath();
    ctx.moveTo(0, -e.r); ctx.lineTo(e.r, 0); ctx.lineTo(0, e.r); ctx.lineTo(-e.r, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(192, 132, 252, 0.75)';
    ctx.beginPath(); ctx.arc(0, 0, e.r * 0.32, 0, TAU); ctx.fill();
  }
  ctx.restore();

  if (e.elite) {
    ctx.strokeStyle = 'rgba(255, 224, 102, 0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.arc(x, y, e.r + 7, state.time * 2, state.time * 2 + TAU); ctx.stroke();
    ctx.setLineDash([]);
  }
  if (e.stun > 0) {
    ctx.strokeStyle = 'rgba(127, 231, 255, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, e.r + 4, 0, TAU); ctx.stroke();
  }
  if (e.type === 'brute' || e.type === 'boss' || e.elite) {
    const bw = Math.max(e.r * 2, 26);
    const pct = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(x - bw / 2, y - e.r - 15, bw, 4);
    ctx.fillStyle = e.color;
    ctx.fillRect(x - bw / 2, y - e.r - 15, bw * pct, 4);
  }
}

function shipHull(shape) {
  ctx.beginPath();
  if (shape === 'wide') {
    ctx.moveTo(0, -19); ctx.lineTo(19, 9); ctx.lineTo(8, 5); ctx.lineTo(0, 12);
    ctx.lineTo(-8, 5); ctx.lineTo(-19, 9);
  } else if (shape === 'long') {
    ctx.moveTo(0, -25); ctx.lineTo(8, 11); ctx.lineTo(3, 8); ctx.lineTo(0, 14);
    ctx.lineTo(-3, 8); ctx.lineTo(-8, 11);
  } else if (shape === 'round') {
    ctx.arc(0, 0, 15, 0, TAU);
  } else if (shape === 'delta') {
    ctx.moveTo(0, -22); ctx.lineTo(16, 12); ctx.lineTo(6, 10); ctx.lineTo(0, 14);
    ctx.lineTo(-6, 10); ctx.lineTo(-16, 12);
  } else if (shape === 'twin') {
    ctx.moveTo(0, -14); ctx.lineTo(6, -18); ctx.lineTo(14, 12); ctx.lineTo(6, 7);
    ctx.lineTo(0, 11); ctx.lineTo(-6, 7); ctx.lineTo(-14, 12); ctx.lineTo(-6, -18);
  } else if (shape === 'heavy') {
    ctx.moveTo(0, -18); ctx.lineTo(14, -8); ctx.lineTo(17, 10); ctx.lineTo(7, 13);
    ctx.lineTo(-7, 13); ctx.lineTo(-17, 10); ctx.lineTo(-14, -8);
  } else if (shape === 'mantis') {
    ctx.moveTo(0, -21); ctx.lineTo(18, -2); ctx.lineTo(9, 4); ctx.lineTo(12, 13);
    ctx.lineTo(0, 8); ctx.lineTo(-12, 13); ctx.lineTo(-9, 4); ctx.lineTo(-18, -2);
  } else if (shape === 'crescent') {
    ctx.moveTo(0, -20); ctx.quadraticCurveTo(22, -4, 15, 13);
    ctx.quadraticCurveTo(6, 3, 0, 9);
    ctx.quadraticCurveTo(-6, 3, -15, 13);
    ctx.quadraticCurveTo(-22, -4, 0, -20);
  } else if (shape === 'trident') {
    ctx.moveTo(0, -24); ctx.lineTo(5, -6); ctx.lineTo(13, -15); ctx.lineTo(15, 11);
    ctx.lineTo(5, 8); ctx.lineTo(0, 13); ctx.lineTo(-5, 8); ctx.lineTo(-15, 11);
    ctx.lineTo(-13, -15); ctx.lineTo(-5, -6);
  } else if (shape === 'ring') {
    ctx.arc(0, 0, 15, 0, TAU);
  } else {
    ctx.moveTo(0, -21); ctx.lineTo(14, 12); ctx.lineTo(5, 7); ctx.lineTo(0, 12);
    ctx.lineTo(-5, 7); ctx.lineTo(-14, 12);
  }
  ctx.closePath();
}

function drawMinimap() {
  if (!state.started) return;
  const size = Math.round(Math.max(82, Math.min(144, Math.min(W, H) * 0.20)));
  let x0 = 14, y0 = H - 112 - size;
  if (mobileControlsOn) {
    if (H < 480) { x0 = 14; y0 = 54; }
    else { x0 = 14; y0 = H - 168 - size; }
  }
  const mx = x0 + size / 2, my = y0 + size / 2;
  const k = (size / 2 - 6) / MAP_R;
  ctx.fillStyle = 'rgba(5, 10, 22, 0.48)';
  ctx.fillRect(x0, y0, size, size);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x0, y0, size, size);
  ctx.strokeStyle = 'rgba(168, 85, 247, 0.55)';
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
  const sxOff = cam.shake > 0.2 ? rand(-cam.shake, cam.shake) : 0;
  const syOff = cam.shake > 0.2 ? rand(-cam.shake, cam.shake) : 0;
  const cx = cam.x + sxOff, cy = cam.y + syOff;

  drawBackground(cx, cy);

  // Arena boundary neon energy ring
  const edgePulse = 0.42 + 0.16 * Math.sin(state.time * 2.5);
  ctx.strokeStyle = 'rgba(168, 85, 247, ' + edgePulse.toFixed(2) + ')';
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(-cx, -cy, MAP_R, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(232, 121, 249, 0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(-cx, -cy, MAP_R, 0, TAU); ctx.stroke();

  // Map pickups
  for (const p of pickups) {
    const x = p.x - cx, y = p.y - cy;
    if (x < -44 || x > W + 44 || y < -44 || y > H + 44) continue;
    const col = PICKUP_DEFS[p.type].color;
    const bob = Math.sin(state.time * 4 + p.t) * 3.5;
    const pulse = 0.5 + 0.5 * Math.sin(state.time * 5 + p.t);
    ctx.globalAlpha = 0.22 + 0.25 * pulse;
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(x, y + bob, p.r + 12, 0, TAU); ctx.fill();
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
      ctx.moveTo(x, y + bob - 13); ctx.lineTo(x + 12, y + bob);
      ctx.lineTo(x, y + bob + 13); ctx.lineTo(x - 12, y + bob);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (p.type === 'magnet') {
      ctx.strokeStyle = col; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y + bob, 10, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath(); ctx.arc(x, y + bob, 4, 0, TAU); ctx.fill();
    } else if (p.type === 'frenzy') {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(x + 2, y + bob - 13); ctx.lineTo(x - 8, y + bob + 1);
      ctx.lineTo(x + 1, y + bob + 1); ctx.lineTo(x - 2, y + bob + 13);
      ctx.lineTo(x + 8, y + bob - 1); ctx.lineTo(x - 1, y + bob - 1);
      ctx.closePath(); ctx.fill();
    } else if (p.type === 'nuke') {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(x, y + bob, 11, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y + bob, 6, 0, TAU); ctx.stroke();
    } else {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(x, y + bob, 9, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e8fbff';
      ctx.beginPath(); ctx.arc(x, y + bob, 4, 0, TAU); ctx.fill();
    }
  }

  // Trackers (Charge Shrines)
  for (const tr of trackers) {
    const x = tr.x - cx, y = tr.y - cy;
    if (x < -220 || x > W + 220 || y < -220 || y > H + 220) continue;
    const inside = !tr.done && Math.hypot(player.x - tr.x, player.y - tr.y) < TRACKER_RADIUS;
    if (inside) {
      ctx.fillStyle = 'rgba(29, 233, 182, 0.10)';
      ctx.beginPath(); ctx.arc(x, y, TRACKER_RADIUS, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(29, 233, 182, 0.65)';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 6]);
      ctx.beginPath(); ctx.arc(x, y, TRACKER_RADIUS, state.time * 0.8, state.time * 0.8 + TAU); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tr.done ? 0 : state.time * 0.6);
    ctx.fillStyle = tr.done ? '#1a2433' : '#062b2b';
    ctx.strokeStyle = tr.done ? '#3a4f6e' : '#1de9b6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6;
      const px = Math.cos(a) * 24, py = Math.sin(a) * 24;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = tr.done ? '#3a4f6e' : '#7fe7ff';
    ctx.beginPath(); ctx.arc(x, y, 7, 0, TAU); ctx.fill();
    if (!tr.done) {
      ctx.strokeStyle = 'rgba(29, 233, 182, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 31 + 5 * Math.sin(state.time * 3 + tr.x), 0, TAU); ctx.stroke();
    }
    if (!tr.done && tr.charge > 0) {
      ctx.strokeStyle = '#1de9b6';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(x, y, 36, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, tr.charge / TRACKER_TIME));
      ctx.stroke();
    }
  }

  // Cans (free level up)
  for (const c of cans) {
    const x = c.x - cx, y = c.y - cy + Math.sin(state.time * 5 + c.t) * 3;
    if (x < -30 || x > W + 30 || y < -30 || y > H + 30) continue;
    const pulse = 0.5 + 0.5 * Math.sin(state.time * 6 + c.t);
    ctx.fillStyle = 'rgba(29, 233, 182, ' + (0.2 + 0.24 * pulse).toFixed(2) + ')';
    ctx.beginPath(); ctx.arc(x, y, 22, 0, TAU); ctx.fill();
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

  // Gems
  for (const g of gems) {
    const x = g.x - cx, y = g.y - cy;
    if (x < -30 || x > W + 30 || y < -30 || y > H + 30) continue;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.beginPath(); ctx.arc(x, y, g.r + 5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#7fe7ff';
    ctx.beginPath();
    ctx.moveTo(x, y - g.r); ctx.lineTo(x + g.r, y); ctx.lineTo(x, y + g.r); ctx.lineTo(x - g.r, y);
    ctx.closePath(); ctx.fill();
  }

  // Gravity wells
  for (const v of vortices) {
    const x = v.x - cx, y = v.y - cy;
    const a = Math.min(1, v.life / v.maxLife);
    const vg = ctx.createRadialGradient(x, y, 6, x, y, v.r);
    vg.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    vg.addColorStop(0.4, 'rgba(124, 77, 255, ' + (a * 0.25).toFixed(2) + ')');
    vg.addColorStop(1, 'rgba(124, 77, 255, 0)');
    ctx.fillStyle = vg;
    ctx.beginPath(); ctx.arc(x, y, v.r, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(167, 139, 250, ' + (a * 0.85).toFixed(2) + ')';
    ctx.lineWidth = 2.5;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.arc(x, y, v.r * (0.3 + k * 0.3), state.time * 3.5 + k * 2.1, state.time * 3.5 + k * 2.1 + 1.8);
      ctx.stroke();
    }
  }

  // Enemies
  let boss = null;
  for (const e of enemies) {
    if (e.type === 'boss') boss = e;
    const x = e.x - cx, y = e.y - cy;
    if (x < -90 || x > W + 90 || y < -90 || y > H + 90) continue;
    drawEnemy(e, x, y);
  }

  // Enemy bullets
  for (const b of enemyBullets) {
    const x = b.x - cx, y = b.y - cy;
    if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue;
    ctx.fillStyle = 'rgba(255, 56, 100, 0.38)';
    ctx.beginPath(); ctx.arc(x, y, b.r + 5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffe4ec';
    ctx.beginPath(); ctx.arc(x, y, b.r - 1, 0, TAU); ctx.fill();
  }

  // Mines
  for (const m of mines) {
    const x = m.x - cx, y = m.y - cy;
    if (x < -30 || x > W + 30 || y < -30 || y > H + 30) continue;
    const pulse = m.arm > 0 ? 0.35 : 0.6 + 0.4 * Math.sin(state.time * 12);
    ctx.fillStyle = 'rgba(255, 179, 71, ' + (pulse * 0.38).toFixed(2) + ')';
    ctx.beginPath(); ctx.arc(x, y, 14, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(x, y, 5.5, 0, TAU); ctx.fill();
  }

  // Sentry turrets
  for (const t of turrets) {
    const x = t.x - cx, y = t.y - cy;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#0a2d24';
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 10, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.rotate(t.ang || 0);
    ctx.strokeStyle = '#a7f3d0';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(13, 0); ctx.stroke();
    ctx.restore();
  }

  // ---------------- Additive Neon Glow Pass ----------------
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Plasma torch flames
  for (const f of flames) {
    const x = f.x - cx, y = f.y - cy;
    const a = Math.max(0, f.life / f.maxLife);
    ctx.globalAlpha = a * 0.72;
    ctx.fillStyle = a > 0.55 ? '#fef08a' : (a > 0.28 ? '#fb923c' : '#ef4444');
    ctx.beginPath(); ctx.arc(x, y, f.r * (1.2 - a * 0.4), 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Bullets (streaked neon bolts)
  for (const b of bullets) {
    const x = b.x - cx, y = b.y - cy;
    if (x < -25 || x > W + 25 || y < -25 || y > H + 25) continue;
    const col = b.color || '#38bdf8';
    ctx.strokeStyle = col;
    ctx.lineWidth = b.r * 1.4;
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(x - b.vx * 0.022, y - b.vy * 0.022);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y, b.r * 0.68, 0, TAU); ctx.fill();
  }

  // Missiles
  for (const m of missiles) {
    const x = m.x - cx, y = m.y - cy;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(m.angle + Math.PI / 2);
    ctx.fillStyle = 'rgba(255, 160, 60, 0.55)';
    ctx.beginPath(); ctx.arc(0, 7, 10, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.moveTo(0, -11); ctx.lineTo(5, 7); ctx.lineTo(-5, 7);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // Rang blades
  for (const b of boomerangs) {
    const x = b.x - cx, y = b.y - cy;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(b.t * 16);
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, b.r, 0.25, Math.PI - 0.25); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, b.r, Math.PI + 0.25, TAU - 0.25); ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, b.r, 0.25, Math.PI - 0.25); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, b.r, Math.PI + 0.25, TAU - 0.25); ctx.stroke();
    ctx.restore();
  }

  // Beam lances & Railgun beams
  for (const b of beams) {
    const alpha = Math.max(0, b.life / b.maxLife);
    const col = b.color || '#e879f9';
    const w = b.width || 12;
    ctx.globalAlpha = alpha * 0.42;
    ctx.strokeStyle = col;
    ctx.lineWidth = w * 1.45;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(b.x1 - cx, b.y1 - cy);
    ctx.lineTo(b.x2 - cx, b.y2 - cy);
    ctx.stroke();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(3, w * 0.34);
    ctx.beginPath();
    ctx.moveTo(b.x1 - cx, b.y1 - cy);
    ctx.lineTo(b.x2 - cx, b.y2 - cy);
    ctx.stroke();
  }

  // Particles
  for (const p of particles) {
    const x = p.x - cx, y = p.y - cy;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(x, y, p.r, 0, TAU); ctx.fill();
  }

  // Shockwave rings
  for (const r of rings) {
    ctx.globalAlpha = Math.max(0, r.life / r.maxLife) * 0.85;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(r.x - cx, r.y - cy, r.r, 0, TAU); ctx.stroke();
  }

  // Jagged chain lightning
  for (const a of arcs) {
    const alpha = Math.max(0, a.life / (a.maxLife || 0.18));
    if (!a.pts || a.pts.length < 2) continue;
    ctx.globalAlpha = alpha * 0.5;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(a.pts[0].x - cx, a.pts[0].y - cy);
    for (let i = 1; i < a.pts.length; i++) ctx.lineTo(a.pts[i].x - cx, a.pts[i].y - cy);
    ctx.stroke();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();

  // Player + orbiters
  if (!state.over) {
    const sx = player.x - cx, sy = player.y - cy;
    const blink = player.invuln > 0 && Math.floor(player.invuln * 14) % 2 === 0;

    if (player.cryo > 0) {
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sx, sy, cryoRadius(), 0, TAU); ctx.stroke();
    }

    // Hexagonal energy shield
    if (player.shield > 0 && player.shieldCd <= 0) {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(state.time * 0.9);
      ctx.strokeStyle = 'rgba(125, 231, 255, 0.65)';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = i * TAU / 6;
        const px = Math.cos(a) * (player.r + 14), py = Math.sin(a) * (player.r + 14);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    // Healing bots
    for (let i = 0; i < player.healbots; i++) {
      const bp = healBotPos(i);
      const bx = bp.x - cx, by = bp.y - cy;
      ctx.fillStyle = 'rgba(74, 222, 128, 0.32)';
      ctx.beginPath(); ctx.arc(bx, by, 12, 0, TAU); ctx.fill();
      ctx.fillStyle = '#062e1c';
      ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(bx, by, 8, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#bbf7d0';
      ctx.fillRect(bx - 1.5, by - 4.5, 3, 9);
      ctx.fillRect(bx - 4.5, by - 1.5, 9, 3);
    }

    // Drones
    for (let i = 0; i < player.drones; i++) {
      const dp = dronePos(i);
      const dx = dp.x - cx, dy = dp.y - cy;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.beginPath(); ctx.arc(dx, dy, 12, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath(); ctx.arc(dx, dy, 5.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(dx, dy, 9, 0, TAU); ctx.stroke();
    }

    // Hunter swarm orbs
    for (let i = 0; i < player.swarm; i++) {
      const sp = swarmPos(i);
      const dx = sp.x - cx, dy = sp.y - cy;
      ctx.fillStyle = 'rgba(255, 179, 71, 0.35)';
      ctx.beginPath(); ctx.arc(dx, dy, 15, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(dx, dy, 7, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#ff9f43'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(dx, dy, 10.5, 0, TAU); ctx.stroke();
    }

    // Plasma Saws
    if (player.saw > 0) {
      const sawCount = player.saw + 1;
      const sr = 20 * Math.min(1.5, player.area);
      for (let i = 0; i < sawCount; i++) {
        const sp = sawPos(i);
        const dx = sp.x - cx, dy = sp.y - cy;
        ctx.save();
        ctx.translate(dx, dy);
        ctx.rotate(state.time * 18);
        ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
        ctx.beginPath(); ctx.arc(0, 0, sr + 5, 0, TAU); ctx.fill();
        ctx.fillStyle = '#3b0918';
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        const teeth = 8;
        for (let t = 0; t < teeth * 2; t++) {
          const a = t * TAU / (teeth * 2);
          const rad = t % 2 === 0 ? sr : sr * 0.68;
          const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
          if (t === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffe4e6';
        ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }

    // Player ship
    if (!blink) {
      const ship = SHIP_BY_ID[state.ship] || SHIPS[0];
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(player.angle + Math.PI / 2);

      // Soft ship aura
      const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 32);
      aura.addColorStop(0, 'rgba(' + ship.glow + ', 0.28)');
      aura.addColorStop(1, 'rgba(' + ship.glow + ', 0)');
      ctx.fillStyle = aura;
      ctx.beginPath(); ctx.arc(0, 0, 32, 0, TAU); ctx.fill();

      // Thruster flames
      const flick = 12 + Math.random() * 9 + (state.frenzyTimer > 0 ? 8 : 0);
      const eg = ctx.createLinearGradient(0, 9, 0, 14 + flick);
      eg.addColorStop(0, '#ffffff');
      eg.addColorStop(0.35, 'rgba(' + ship.glow + ', 0.95)');
      eg.addColorStop(1, 'rgba(' + ship.glow + ', 0)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.moveTo(-6, 10); ctx.lineTo(6, 10); ctx.lineTo(0, 14 + flick);
      ctx.closePath(); ctx.fill();

      // Hull with subtle metallic gradient
      const hg = ctx.createLinearGradient(0, -22, 0, 14);
      hg.addColorStop(0, ship.stroke);
      hg.addColorStop(0.35, ship.color);
      hg.addColorStop(1, '#070b14');
      ctx.fillStyle = hg;
      ctx.strokeStyle = ship.stroke;
      ctx.lineWidth = 2.2;
      shipHull(ship.shape);
      ctx.fill(); ctx.stroke();

      // Cockpit canopy
      ctx.fillStyle = ship.cockpit;
      ctx.beginPath();
      ctx.ellipse(0, -4, 3.4, 5.2, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  // Floating damage & reward numbers
  ctx.textAlign = 'center';
  for (const f of floatTexts) {
    const a = Math.max(0, f.life / f.maxLife);
    ctx.globalAlpha = a;
    ctx.font = (f.big ? 'bold 14px' : 'bold 11px') + ' ui-monospace, Menlo, Consolas, monospace';
    ctx.fillStyle = '#000000';
    ctx.fillText(f.text, f.x - cx + 1, f.y - cy + 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - cx, f.y - cy);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';

  // Boss health bar
  if (boss && state.started) {
    const bw = Math.min(W * 0.6, 540);
    const bx = (W - bw) / 2, by = 56;
    ctx.fillStyle = 'rgba(0,0,0,0.68)';
    ctx.fillRect(bx, by, bw, 12);
    const bg = ctx.createLinearGradient(bx, by, bx + bw, by);
    bg.addColorStop(0, '#ff2e63'); bg.addColorStop(1, '#f43f5e');
    ctx.fillStyle = bg;
    ctx.fillRect(bx, by, bw * Math.max(0, boss.hp / boss.maxHp), 12);
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, bw, 12);
    ctx.fillStyle = '#ffd0dc';
    ctx.font = 'bold 12px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('DREADNOUGHT MK-' + (state.bossKills + 1), W / 2, by - 6);
    ctx.textAlign = 'left';
  }

  // Banner
  if (state.bannerLife > 0) {
    ctx.globalAlpha = Math.min(1, state.bannerLife);
    ctx.font = 'bold 20px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillText(state.banner, W / 2 + 2, H * 0.28 + 2);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(state.banner, W / 2, H * 0.28);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  drawMinimap();

  // Damage & nuke screen flashes
  if (state.flash > 0) {
    ctx.fillStyle = 'rgba(255, 50, 85,' + (state.flash * 0.34).toFixed(3) + ')';
    ctx.fillRect(0, 0, W, H);
  }
  if (state.nukeFlash > 0) {
    ctx.fillStyle = 'rgba(255, 235, 190,' + (state.nukeFlash * 0.38).toFixed(3) + ')';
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

// expose a tiny hook for debugging & automated testing
window.__voidSurvivor = {
  state, getPlayer: () => player, save, getCans: () => cans,
  getEnemies: () => enemies, getTrackers: () => trackers, getPickups: () => pickups,
  getBullets: () => bullets, getEnemyBullets: () => enemyBullets,
  getCurrentChoices: () => currentChoices,
  step: update, startRun, resetRun, pickUpgrade, skipUpgrade, rerollChoices,
  buyPerk, buyTrinket, pickShip, unlockAndPickShip, useEmp, keys,
  perkCost, trinketCost,
  SHIPS, TRINKETS, PERKS, BASE_UPGRADES, FUSED_UPGRADES, SYNERGIES, audio,
};
})();
