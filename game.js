/**
 * Shrink Shot v6 — Global Viral One-Tap Risk/Reward Arcade
 * Copyright (c) 2026 thf-radar. All Rights Reserved.
 *
 * v6 Fixes & Hardening (full audit pass):
 * - P0-1: Cash Out limited to 3 per run + only partially relaxes difficulty (eliminates infinite grinding)
 * - P0-2: Visual `lineCap = 'butt'` matches exact logic hitbox (what you see = what hits)
 * - P1-1: Keyboard handler ignores all input/textarea/select elements (typing Space in @tag won't restart)
 * - P1-2: Space restart blocked until Game Over overlay is visible (prevents skipping results)
 * - P1-3: Multi-touch guard (`if (!e.isPrimary) return;`)
 * - P1-4: Single shared `PERFECT_FRAC = 0.17` for both drawing & scoring; balanced x1.6 + +25% bonus
 * - P1-5: `roundRect` polyfill for older iOS Safari < 16
 * - P1-6/7: ISO country code whitelist + sanitized `?vs=` / `by` parameters
 * - P1-8: Safe DOM rendering (`createElement` + `textContent`) in Ranking modal (no `innerHTML` with user text)
 * - P1-11: Honest Target Tier benchmark labels (no fabricated percentile claims)
 * - P2: AbortError handling on share cancel, delayed revokeObjectURL, mute toggles vibration,
 *       safeStorage wrapper, maxWidth on all canvas fillText calls, clean `#ShrinkShot` hashtags.
 */
(function () {
  'use strict';

  // P1-5: Polyfill CanvasRenderingContext2D.roundRect for older iOS Safari < 16
  if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      const rad = Math.min(Number(r) || 0, w / 2, h / 2);
      this.moveTo(x + rad, y);
      this.arcTo(x + w, y, x + w, y + h, rad);
      this.arcTo(x + w, y + h, x, y + h, rad);
      this.arcTo(x, y + h, x, y, rad);
      this.arcTo(x, y, x + w, y, rad);
      this.closePath();
      return this;
    };
  }

  const PUBLIC_URL = 'https://thf-radar.github.io/shrink-shot/';
  const KEY_BEST = 'shrink_shot_best_v6';
  const KEY_RUNS = 'shrink_shot_runs_v6';
  const KEY_NAME = 'shrink_shot_name_v6';
  const KEY_COUNTRY = 'shrink_shot_country_v6';
  const KEY_MUTE = 'shrink_shot_mute_v6';

  const MAX_CASH_OUTS = 3;
  const PERFECT_FRAC = 0.17; // P1-4: single source of truth for drawing & collision
  const MIN_ARC_RAD = 0.26;
  const MAX_ARC_RAD = 1.28;
  const BASE_SPEED = 1.9;
  const MAX_SPEED = 4.4;

  const COUNTRIES = {
    GL: 'Global', VN: 'Vietnam', US: 'United States', GB: 'United Kingdom',
    JP: 'Japan', KR: 'South Korea', CN: 'China', TW: 'Taiwan',
    TH: 'Thailand', SG: 'Singapore', ID: 'Indonesia', PH: 'Philippines',
    MY: 'Malaysia', IN: 'India', AU: 'Australia', CA: 'Canada',
    DE: 'Germany', FR: 'France', ES: 'Spain', BR: 'Brazil'
  };

  // Honestly labeled benchmark tiers (no fabricated live percentiles)
  const TARGET_TIERS = [
    { label: 'Grandmaster 👑', min: 1500, tier: 'Apex' },
    { label: 'Legend 🔥', min: 700, tier: 'Elite' },
    { label: 'Sniper ⚡', min: 300, tier: 'Pro' },
    { label: 'Sharpshooter ✨', min: 120, tier: 'Skilled' },
    { label: 'Challenger', min: 40, tier: 'Rising' },
    { label: 'Rookie', min: 0, tier: 'Starter' }
  ];

  // Safe localStorage helpers (P2)
  function safeGet(key, fallback = '') {
    try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
  }
  function safeSet(key, val) {
    try { localStorage.setItem(key, String(val)); } catch { /* ignore private mode / quota */ }
  }

  function sanitizeText(raw, maxLen = 16) {
    return String(raw || '')
      .replace(/[^\p{L}\p{N} _.\-]/gu, '')
      .trim()
      .slice(0, maxLen);
  }
  function sanitizeCountry(code) {
    const up = String(code || 'GL').toUpperCase();
    return Object.prototype.hasOwnProperty.call(COUNTRIES, up) ? up : 'GL';
  }

  // DOM refs
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const hudEl = document.getElementById('hud');
  const hudBankEl = document.getElementById('hudBank');
  const hudStreakEl = document.getElementById('hudStreak');
  const bankBarEl = document.getElementById('bankBar');
  const btnBank = document.getElementById('btnBank');
  const btnMute = document.getElementById('btnMute');

  const startOverlay = document.getElementById('startOverlay');
  const startBestEl = document.getElementById('startBest');
  const selFlag = document.getElementById('selFlag');
  const inpName = document.getElementById('inpName');
  const challengeBanner = document.getElementById('challengeBanner');
  const btnPlay = document.getElementById('btnPlay');
  const btnOpenBoardStart = document.getElementById('btnOpenBoardStart');
  const btnQuickShareStart = document.getElementById('btnQuickShareStart');

  const gameOverOverlay = document.getElementById('gameOverOverlay');
  const finalScoreEl = document.getElementById('finalScore');
  const roastLineEl = document.getElementById('roastLine');
  const finalRankEl = document.getElementById('finalRank');
  const finalPctEl = document.getElementById('finalPct');
  const finalComboEl = document.getElementById('finalCombo');
  const newBestTag = document.getElementById('newBestTag');
  const inpSelfie = document.getElementById('inpSelfie');
  const inpTagFriend = document.getElementById('inpTagFriend');
  const selfieStatus = document.getElementById('selfieStatus');
  const btnDownloadCard = document.getElementById('btnDownloadCard');
  const btnShareX = document.getElementById('btnShareX');
  const btnShareFB = document.getElementById('btnShareFB');
  const btnShareTG = document.getElementById('btnShareTG');
  const btnShareNative = document.getElementById('btnShareNative');
  const btnRetry = document.getElementById('btnRetry');
  const btnOpenBoardEnd = document.getElementById('btnOpenBoardEnd');
  const shareToast = document.getElementById('shareToast');

  const boardOverlay = document.getElementById('boardOverlay');
  const dailyLabel = document.getElementById('dailyLabel');
  const globalTiersList = document.getElementById('globalTiersList');
  const localBoardList = document.getElementById('localBoardList');
  const btnCloseBoard = document.getElementById('btnCloseBoard');
  const btnCloseBoardBottom = document.getElementById('btnCloseBoardBottom');

  let bestScore = Math.max(0, Math.floor(Number(safeGet(KEY_BEST, '0')) || 0));
  let muted = safeGet(KEY_MUTE, '0') === '1';
  let countryCode = sanitizeCountry(safeGet(KEY_COUNTRY, 'GL'));
  selFlag.value = countryCode;
  inpName.value = sanitizeText(safeGet(KEY_NAME, ''), 16);

  // P1-7: Validate & sanitize incoming ?vs= challenge URL params
  const params = new URLSearchParams(location.search);
  const rawVs = Number(params.get('vs') || 0);
  const vsScore = (Number.isFinite(rawVs) && rawVs > 0 && rawVs <= 10_000_000) ? Math.floor(rawVs) : 0;
  const vsBy = sanitizeText(params.get('by') || '', 16);
  const vsCountry = sanitizeCountry(params.get('cc') || params.get('flag') || 'GL');
  if (vsScore > 0 && vsBy) {
    challengeBanner.textContent = `⚔ CHALLENGE (${vsCountry}): ${vsBy} claims ${vsScore.toLocaleString('en-US')} — Can you beat it?`;
    challengeBanner.classList.remove('hidden');
  }

  // Client-only Selfie (never uploaded)
  let selfieImg = null;
  inpSelfie.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        selfieImg = img;
        selfieStatus.classList.remove('hidden');
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });

  function loadRuns() {
    try {
      const parsed = JSON.parse(safeGet(KEY_RUNS, '[]'));
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  }
  function saveRun(scoreVal, comboVal) {
    if (scoreVal <= 0) return;
    const runs = loadRuns();
    runs.push({
      name: getDisplayName(),
      country: sanitizeCountry(selFlag.value),
      score: Math.floor(scoreVal),
      combo: Math.floor(comboVal),
      date: new Date().toISOString().slice(0, 10)
    });
    runs.sort((a, b) => b.score - a.score || b.combo - a.combo);
    safeSet(KEY_RUNS, JSON.stringify(runs.slice(0, 10)));
  }
  function getDisplayName() {
    return sanitizeText(inpName.value, 16) || 'Player';
  }
  function getTier(s) {
    return TARGET_TIERS.find((t) => s >= t.min) || TARGET_TIERS[TARGET_TIERS.length - 1];
  }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  selFlag.addEventListener('change', () => {
    countryCode = sanitizeCountry(selFlag.value);
    safeSet(KEY_COUNTRY, countryCode);
  });
  inpName.addEventListener('input', () => safeSet(KEY_NAME, inpName.value));

  // ---- Original Web Audio Synth + Mute also silences vibration (P2) ----
  let audioCtx = null;
  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  }
  function buzz(pattern) {
    if (!muted && navigator.vibrate) navigator.vibrate(pattern);
  }
  function tone(f1, f2, dur, type = 'sine', gainVal = 0.09) {
    if (muted || !audioCtx) return;
    try {
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f1, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, f2), now + dur);
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(now); osc.stop(now + dur + 0.02);
    } catch { /* ignore */ }
  }
  function sfxHit(comboVal, perfect) {
    const scale = [330, 392, 440, 523, 587, 659, 784, 880, 988, 1047, 1175];
    const base = scale[Math.min(scale.length - 1, comboVal)];
    tone(base, base * (perfect ? 1.35 : 1.15), perfect ? 0.2 : 0.14, 'triangle', 0.1);
    if (perfect) setTimeout(() => tone(base * 1.5, base * 1.75, 0.14, 'sine', 0.08), 55);
  }
  function sfxBank() {
    tone(523, 659, 0.12, 'sine', 0.09);
    setTimeout(() => tone(784, 1047, 0.18, 'sine', 0.09), 90);
    buzz([25, 20, 25]);
  }
  function sfxMiss() {
    tone(190, 55, 0.3, 'sawtooth', 0.11);
    buzz([60, 40, 90]);
  }
  function updateMuteUI() { btnMute.textContent = muted ? '🔇' : '🔊'; }
  updateMuteUI();

  let W = 0, H = 0, dpr = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.floor(W * dpr); canvas.height = Math.floor(H * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  // ---- Game State ----
  let mode = 'menu';
  let banked = 0, pot = 0, combo = 0, maxCombo = 0;
  let cashOutsLeft = MAX_CASH_OUTS;
  let lastLostPot = 0;
  let angle = -Math.PI / 2, dir = 1, speed = BASE_SPEED;
  let arcCenter = -Math.PI / 2, arcWidth = MAX_ARC_RAD;
  let shakeTime = 0, pulseScale = 1, floatText = '', floatAlpha = 0, floatColor = '#16C784';
  const particles = [], rings = [];

  function normAngle(a) {
    let x = a % (Math.PI * 2);
    if (x < 0) x += Math.PI * 2;
    return x;
  }
  function angleDiff(a, b) {
    const d = Math.abs(normAngle(a) - normAngle(b));
    return Math.min(d, Math.PI * 2 - d);
  }
  function dialRadius() {
    return Math.max(88, Math.min(144, Math.min(W, H - 150) * 0.34));
  }
  function dialCenterY() {
    return Math.max(150, H * 0.45);
  }

  function spawnTarget(action) {
    if (action === 'shrink') {
      arcWidth = Math.max(MIN_ARC_RAD, arcWidth * 0.85);
      speed = Math.min(MAX_SPEED, speed + 0.14);
    } else if (action === 'relax') {
      // P0-1: Cash Out only partially recovers width/speed — skill accumulates across run!
      arcWidth = Math.min(MAX_ARC_RAD, arcWidth / (0.85 * 0.85));
      speed = Math.max(BASE_SPEED, speed - 0.25);
    } else {
      arcWidth = MAX_ARC_RAD;
      speed = BASE_SPEED;
    }
    const offset = Math.PI * (0.65 + Math.random() * 0.9);
    arcCenter = normAngle(angle + dir * offset);
  }

  function emitSparks(x, y, color, count = 18) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 240;
      particles.push({
        x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
        r: 2.5 + Math.random() * 3.5, life: 0.45 + Math.random() * 0.3, maxLife: 0.75, color
      });
    }
  }
  function showFloat(text, color = '#16C784') { floatText = text; floatColor = color; floatAlpha = 1; }

  function updateHud() {
    hudBankEl.textContent = banked.toLocaleString('en-US');
    hudStreakEl.textContent = pot > 0 ? `+${pot.toLocaleString('en-US')} (x${combo})` : '0';
    btnBank.textContent = cashOutsLeft > 0
      ? (pot > 0 ? `CASH OUT +${pot.toLocaleString('en-US')} (${cashOutsLeft} LEFT)` : `CASH OUT (${cashOutsLeft} LEFT)`)
      : 'NO CASH OUTS LEFT';
    btnBank.disabled = pot <= 0 || cashOutsLeft <= 0;
  }

  function resetGame() {
    banked = 0; pot = 0; combo = 0; maxCombo = 0;
    cashOutsLeft = MAX_CASH_OUTS; lastLostPot = 0;
    angle = -Math.PI / 2; dir = 1; shakeTime = 0; pulseScale = 1;
    particles.length = 0; rings.length = 0;
    spawnTarget('reset');
    updateHud();
  }

  function startGame() {
    ensureAudio();
    resetGame();
    mode = 'playing';
    startOverlay.classList.add('hidden');
    gameOverOverlay.classList.add('hidden');
    boardOverlay.classList.add('hidden');
    hudEl.classList.remove('hidden');
    bankBarEl.classList.remove('hidden');
  }

  function cashOut() {
    if (mode !== 'playing' || pot <= 0 || cashOutsLeft <= 0) return;
    ensureAudio();
    banked += pot;
    cashOutsLeft--;
    showFloat(`BANKED +${pot.toLocaleString('en-US')}!`, '#16C784');
    pot = 0; combo = 0; dir *= -1;
    spawnTarget('relax');
    sfxBank();
    rings.push({ r: dialRadius(), maxR: dialRadius() * 1.65, alpha: 0.9, color: '#16C784' });
    updateHud();
  }

  function getRoastLine(scoreVal, lostPotVal) {
    if (vsScore > 0 && vsBy) {
      if (scoreVal > vsScore) return `👑 ${vsBy} JUST GOT COOKED! (${scoreVal.toLocaleString('en-US')} > ${vsScore.toLocaleString('en-US')})`;
      if (scoreVal < vsScore) return `🤡 ${vsBy} still leads (${vsScore.toLocaleString('en-US')} vs ${scoreVal.toLocaleString('en-US')}). Rematch?`;
      return `⚔ DEAD TIE with ${vsBy}! Run it back!`;
    }
    if (lostPotVal >= 120) {
      return pick([
        `💀 GREEDY! You just burned +${lostPotVal.toLocaleString('en-US')} pts!`,
        `🤡 RIP +${lostPotVal.toLocaleString('en-US')}! Should’ve cashed out.`,
        `😂 Ego killed +${lostPotVal.toLocaleString('en-US')} pts. One more try?`
      ]);
    }
    if (scoreVal === 0) {
      return pick([
        '😭 ZERO?! Didn’t even warm up!',
        '💀 0 pts? Even the target felt bad.',
        '👀 Try opening your eyes before tapping!'
      ]);
    }
    if (scoreVal < 80) {
      return pick([
        '😏 Cute warm-up… now try for real.',
        '😅 Rookie reflexes. Dare a friend to beat this?',
        '🫢 Is that your best? Prove me wrong.'
      ]);
    }
    if (scoreVal < 700) {
      return pick([
        '⚡ Decent hands — still beatable though.',
        '😏 Not bad! Now go break 1,000.',
        '🎯 Solid run. Tag someone to try 6 hits!'
      ]);
    }
    return pick([
      '🔥 DISGUSTING reflexes! Your friends are cooked.',
      '👑 Certified menace. Drop this on your Story!',
      '🧊 ICE COLD. Dare anyone to touch this score.'
    ]);
  }
  function getCardTaunt(scoreVal) {
    if (vsScore > 0 && vsBy && scoreVal > vsScore) return `${vsBy.toUpperCase()} GOT COOKED`;
    if (scoreVal >= 1500) return 'GRANDMASTER REFLEXES';
    if (scoreVal >= 700) return 'YOUR FRIENDS ARE COOKED';
    if (scoreVal >= 80) return 'BEAT THIS SCORE IF YOU CAN';
    return 'EASY TARGET… OR NOT?';
  }

  function fireShot() {
    if (mode !== 'playing') return;
    ensureAudio();
    const cx = W / 2, cy = dialCenterY(), rad = dialRadius();
    const diff = angleDiff(angle, arcCenter);
    // P0-2: Exact hitbox synced to `lineCap = 'butt'` visual arc + tiny 0.025 rad touch comfort
    const hitLimit = arcWidth * 0.5 + 0.025;
    if (diff <= hitLimit) {
      combo++;
      if (combo > maxCombo) maxCombo = combo;
      const isPerfect = diff <= arcWidth * PERFECT_FRAC;
      // Balanced curve (x1.6 per hit, linear +25% for PERFECT)
      pot = combo === 1 ? 10 : Math.round(pot * 1.6);
      if (isPerfect) pot = Math.round(pot * 1.25);

      const hitX = cx + Math.cos(angle) * rad;
      const hitY = cy + Math.sin(angle) * rad;
      sfxHit(combo, isPerfect);
      pulseScale = isPerfect ? 1.11 : 1.07;
      dir *= -1;
      emitSparks(hitX, hitY, isPerfect ? '#FFFFFF' : (combo >= 4 ? '#F0B90B' : '#16C784'), isPerfect ? 30 : 20);
      rings.push({ r: rad * 0.9, maxR: rad * 1.6, alpha: 0.9, color: isPerfect ? '#38BDF8' : '#F0B90B' });
      const hype = isPerfect
        ? pick([`ICE COLD! +${pot.toLocaleString('en-US')}`, `DEAD CENTER! +${pot.toLocaleString('en-US')}`])
        : (combo >= 5 ? `DON'T CHOKE! +${pot.toLocaleString('en-US')}` : `x${combo}! +${pot.toLocaleString('en-US')}`);
      showFloat(hype, isPerfect ? '#38BDF8' : '#F0B90B');
      spawnTarget('shrink');
      updateHud();
    } else {
      lastLostPot = pot;
      sfxMiss();
      shakeTime = 0.3;
      emitSparks(cx + Math.cos(angle) * rad, cy + Math.sin(angle) * rad, '#F43F5E', 28);
      mode = 'gameover';

      const isNew = banked > bestScore;
      if (isNew) {
        bestScore = banked;
        safeSet(KEY_BEST, bestScore);
      }
      saveRun(banked, maxCombo);

      const tier = getTier(banked);
      finalScoreEl.textContent = banked.toLocaleString('en-US');
      roastLineEl.textContent = getRoastLine(banked, lastLostPot);
      finalRankEl.textContent = tier.label;
      finalPctEl.textContent = tier.tier;
      finalComboEl.textContent = `x${maxCombo}`;
      startBestEl.textContent = bestScore.toLocaleString('en-US');
      newBestTag.classList.toggle('hidden', !isNew);
      shareToast.classList.add('hidden');

      setTimeout(() => {
        if (mode === 'gameover') {
          hudEl.classList.add('hidden');
          bankBarEl.classList.add('hidden');
          gameOverOverlay.classList.remove('hidden');
        }
      }, 340);
    }
  }

  // ---- Share Text & Challenge URL Builder ----
  function buildChallengeUrl(scoreVal = banked) {
    const q = new URLSearchParams({
      vs: String(scoreVal),
      by: getDisplayName(),
      cc: sanitizeCountry(selFlag.value)
    });
    return `${PUBLIC_URL}?${q.toString()}`;
  }

  function buildShareText(scoreVal = banked, comboVal = maxCombo) {
    const tier = getTier(scoreVal);
    const rawTag = sanitizeText(inpTagFriend.value, 24);
    const tagPart = rawTag ? ` @${rawTag} your turn — don’t choke!` : '';
    const vsResult = (vsScore > 0 && scoreVal > vsScore) ? ` (Beat ${vsBy}'s ${vsScore.toLocaleString('en-US')}!)` : '';
    const hook = pick([
      'Bet you can’t break my Shrink Shot score.',
      'Target shrinks 15% every hit. Don’t get greedy.',
      '3 Cash Outs max. How high can you go?'
    ]);
    return `😈 ${hook} [${sanitizeCountry(selFlag.value)}] ${getDisplayName()} banked ${scoreVal.toLocaleString('en-US')} pts (${tier.label}, max x${comboVal})${vsResult}!${tagPart} #ShrinkShot #ArcadeGame`;
  }

  function flashToast(msg) {
    shareToast.textContent = msg;
    shareToast.classList.remove('hidden');
    setTimeout(() => shareToast.classList.add('hidden'), 2600);
  }

  // ---- High-Res 9:16 Story Trophy Card Generator ----
  function generateStoryCardBlob() {
    return new Promise((resolve) => {
      const c = document.createElement('canvas');
      c.width = 1080; c.height = 1920;
      const g = c.getContext('2d');
      const tier = getTier(banked);

      const bg = g.createLinearGradient(0, 0, 1080, 1920);
      bg.addColorStop(0, '#0E1C36');
      bg.addColorStop(0.5, '#080E1C');
      bg.addColorStop(1, '#1A1308');
      g.fillStyle = bg;
      g.fillRect(0, 0, 1080, 1920);

      const glow = g.createRadialGradient(540, 920, 40, 540, 920, 520);
      glow.addColorStop(0, 'rgba(240, 185, 11, 0.22)');
      glow.addColorStop(1, 'rgba(240, 185, 11, 0)');
      g.fillStyle = glow;
      g.beginPath(); g.arc(540, 920, 520, 0, Math.PI * 2); g.fill();

      // Badge
      g.fillStyle = '#F0B90B';
      g.beginPath(); g.roundRect(290, 165, 500, 68, 34); g.fill();
      g.fillStyle = '#080E1C';
      g.font = '900 28px sans-serif';
      g.textAlign = 'center';
      g.fillText('SHRINK SHOT CHALLENGE', 540, 209, 460);

      // Title
      g.fillStyle = '#FFFFFF';
      g.font = '900 108px sans-serif';
      g.fillText('SHRINK', 540, 370, 940);
      g.fillStyle = '#F0B90B';
      g.fillText('SHOT', 540, 475, 940);

      // Optional circular Selfie (100% client-side)
      if (selfieImg) {
        const avR = 112, avY = 630;
        g.save();
        g.beginPath(); g.arc(540, avY, avR, 0, Math.PI * 2); g.closePath(); g.clip();
        const iw = selfieImg.width, ih = selfieImg.height;
        const scale = Math.max((avR * 2) / iw, (avR * 2) / ih);
        g.drawImage(selfieImg, 540 - (iw * scale) / 2, avY - (ih * scale) / 2, iw * scale, ih * scale);
        g.restore();
        g.strokeStyle = '#F0B90B';
        g.lineWidth = 8;
        g.beginPath(); g.arc(540, avY, avR + 4, 0, Math.PI * 2); g.stroke();
      }

      const ringCY = selfieImg ? 1020 : 920;
      g.strokeStyle = '#1E293B';
      g.lineWidth = 42;
      g.lineCap = 'butt';
      g.beginPath(); g.arc(540, ringCY, 285, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = '#16C784';
      g.beginPath(); g.arc(540, ringCY, 285, -Math.PI * 0.65, Math.PI * 0.12); g.stroke();

      g.fillStyle = '#94A3B8';
      g.font = '800 32px sans-serif';
      g.fillText('BANKED SCORE', 540, ringCY - 75, 500);
      g.fillStyle = '#FFFFFF';
      g.font = '900 150px sans-serif';
      g.fillText(banked.toLocaleString('en-US'), 540, ringCY + 78, 520);
      g.fillStyle = '#16C784';
      g.font = '800 40px sans-serif';
      g.fillText(`${tier.label}  •  ${tier.tier}`, 540, ringCY + 150, 520);

      // Player Tag & Stats Box (using clean ISO country label so Windows renders properly)
      const cName = COUNTRIES[sanitizeCountry(selFlag.value)] || 'Global';
      g.fillStyle = 'rgba(13, 22, 40, 0.9)';
      g.strokeStyle = 'rgba(240, 185, 11, 0.4)';
      g.lineWidth = 3;
      g.beginPath(); g.roundRect(110, 1345, 860, 210, 32); g.fill(); g.stroke();

      g.fillStyle = '#F8FAFC';
      g.font = '800 46px sans-serif';
      g.fillText(`${getDisplayName()}  •  ${cName}`, 540, 1432, 780);
      g.fillStyle = '#94A3B8';
      g.font = '700 34px sans-serif';
      g.fillText(`Max Combo: x${maxCombo}   •   Best: ${bestScore.toLocaleString('en-US')}`, 540, 1505, 780);

      g.fillStyle = '#F0B90B';
      g.font = '900 44px sans-serif';
      g.fillText(getCardTaunt(banked), 540, 1685, 920);
      g.fillStyle = '#38BDF8';
      g.font = '700 32px sans-serif';
      g.fillText('thf-radar.github.io/shrink-shot', 540, 1755, 920);
      g.fillStyle = '#64748B';
      g.font = '600 24px sans-serif';
      g.fillText('© 2026 thf-radar • All Rights Reserved', 540, 1835, 920);

      c.toBlob((blob) => resolve(blob), 'image/png');
    });
  }

  btnDownloadCard.addEventListener('click', async () => {
    const blob = await generateStoryCardBlob();
    if (!blob) return;
    const file = new File([blob], `shrink-shot-${banked}.png`, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Shrink Shot Score Card', text: buildShareText() });
        flashToast('Shared trophy card!');
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return; // P2: user cancelled, don't force download
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `shrink-shot-${banked}.png`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000); // P2: delayed revoke for Safari/Firefox
    flashToast('Saved 9:16 Story Card!');
  });

  btnShareX.addEventListener('click', () => {
    const chUrl = buildChallengeUrl();
    window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(buildShareText())}&url=${encodeURIComponent(chUrl)}`, '_blank', 'noopener');
  });
  btnShareFB.addEventListener('click', () => {
    const chUrl = buildChallengeUrl();
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(chUrl)}`, '_blank', 'noopener');
  });
  btnShareTG.addEventListener('click', () => {
    const chUrl = buildChallengeUrl();
    window.open(`https://t.me/share/url?url=${encodeURIComponent(chUrl)}&text=${encodeURIComponent(buildShareText())}`, '_blank', 'noopener');
  });
  btnShareNative.addEventListener('click', async () => {
    const chUrl = buildChallengeUrl();
    const msg = `${buildShareText()}\n⚔ Beat my score: ${chUrl}`;
    try {
      if (navigator.share) { await navigator.share({ title: 'Shrink Shot Challenge', text: msg, url: chUrl }); return; }
      await navigator.clipboard.writeText(msg);
      flashToast('Copied Challenge Link + @tag!');
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      flashToast('Ready — share ' + chUrl);
    }
  });
  btnQuickShareStart.addEventListener('click', async () => {
    const msg = `🎯 Shrink Shot — target shrinks 15% every hit. 3 Cash Outs max! ${PUBLIC_URL}`;
    try {
      if (navigator.share) { await navigator.share({ title: 'Shrink Shot', text: msg, url: PUBLIC_URL }); return; }
      await navigator.clipboard.writeText(msg);
    } catch { /* ignore */ }
  });

  // ---- P1-8: Safe DOM Ranking Modal (zero innerHTML with user strings) ----
  function makeRow(leftText, rightText, rightColor) {
    const row = document.createElement('div');
    row.className = 'tier-row';
    const left = document.createElement('span');
    left.textContent = leftText;
    const right = document.createElement('strong');
    right.textContent = rightText;
    right.style.color = rightColor;
    row.appendChild(left);
    row.appendChild(right);
    return row;
  }

  function openBoard() {
    dailyLabel.textContent = `Benchmark Targets • Saved Local Top 10`;
    globalTiersList.textContent = '';
    for (const t of TARGET_TIERS) {
      globalTiersList.appendChild(
        makeRow(t.label, `${t.min.toLocaleString('en-US')}+ pts (${t.tier})`, bestScore >= t.min ? '#16C784' : '#94A3B8')
      );
    }

    localBoardList.textContent = '';
    const runs = loadRuns();
    if (runs.length === 0) {
      localBoardList.appendChild(makeRow('No runs saved yet — play a round!', '', '#94A3B8'));
    } else {
      runs.forEach((r, i) => {
        const cc = sanitizeCountry(r.country);
        const nm = sanitizeText(r.name, 16) || 'Player';
        localBoardList.appendChild(
          makeRow(`#${i + 1} [${cc}] ${nm}`, `${Number(r.score || 0).toLocaleString('en-US')} (x${Number(r.combo || 0)})`, '#F0B90B')
        );
      });
    }
    boardOverlay.classList.remove('hidden');
  }
  btnOpenBoardStart.addEventListener('click', openBoard);
  btnOpenBoardEnd.addEventListener('click', openBoard);
  btnCloseBoard.addEventListener('click', () => boardOverlay.classList.add('hidden'));
  btnCloseBoardBottom.addEventListener('click', () => boardOverlay.classList.add('hidden'));

  // ---- Input Controls (P1-1, P1-2, P1-3 hardened) ----
  canvas.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) return; // P1-3: ignore multi-touch second finger
    if (e.target.closest('button')) return;
    if (mode === 'playing') { e.preventDefault(); fireShot(); }
  }, { passive: false });

  document.addEventListener('keydown', (e) => {
    // P1-1: never hijack keys while typing in ANY input, textarea, or select
    if (e.target && e.target.closest && e.target.closest('input, textarea, select')) return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (mode === 'playing') {
        fireShot();
      } else if (
        boardOverlay.classList.contains('hidden') &&
        (mode === 'menu' || (mode === 'gameover' && !gameOverOverlay.classList.contains('hidden')))
      ) {
        // P1-2: don't skip Game Over screen during the 340ms reveal delay
        startGame();
      }
    } else if (e.code === 'KeyB' || e.code === 'Enter') {
      if (mode === 'playing') cashOut();
    }
  });

  btnBank.addEventListener('click', (e) => { e.stopPropagation(); cashOut(); });
  btnPlay.addEventListener('click', startGame);
  btnRetry.addEventListener('click', startGame);
  btnMute.addEventListener('click', () => {
    muted = !muted;
    safeSet(KEY_MUTE, muted ? '1' : '0');
    updateMuteUI();
  });

  // ---- Loop ----
  function update(dt) {
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
    pulseScale += (1 - pulseScale) * Math.min(1, dt * 12);
    if (floatAlpha > 0) floatAlpha = Math.max(0, floatAlpha - dt * 1.45);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94; p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const rg = rings[i];
      rg.r += 280 * dt; rg.alpha = Math.max(0, 1 - (rg.r / rg.maxR));
      if (rg.r >= rg.maxR) rings.splice(i, 1);
    }
    if (mode === 'menu') { angle = normAngle(angle + 1.15 * dt); return; }
    if (mode !== 'playing') return;
    angle = normAngle(angle + dir * speed * dt);
  }

  function render() {
    ctx.save();
    if (shakeTime > 0) ctx.translate((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
    const bg = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, Math.max(W, H) * 0.72);
    bg.addColorStop(0, '#141D33'); bg.addColorStop(1, '#080E1C');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    const cx = W / 2, cy = dialCenterY(), rad = dialRadius() * pulseScale;

    for (const rg of rings) {
      ctx.strokeStyle = rg.color; ctx.globalAlpha = rg.alpha * 0.75; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cx, cy, rg.r, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Outer track ring
    ctx.strokeStyle = '#1E293B'; ctx.lineWidth = 24; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.stroke();

    // P0-2: Target arc drawn with `lineCap = 'butt'` so visual edges EXACTLY match hitbox!
    const startA = arcCenter - arcWidth * 0.5, endA = arcCenter + arcWidth * 0.5;
    ctx.strokeStyle = combo >= 4 ? '#F43F5E' : (combo >= 2 ? '#F0B90B' : '#16C784');
    ctx.lineWidth = 24; ctx.lineCap = 'butt';
    ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(cx, cy, rad, startA, endA); ctx.stroke();
    ctx.shadowBlur = 0;

    // P1-4: Center PERFECT zone synced to exact `PERFECT_FRAC`
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 6; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.arc(cx, cy, rad, arcCenter - arcWidth * PERFECT_FRAC, arcCenter + arcWidth * PERFECT_FRAC); ctx.stroke();

    ctx.textAlign = 'center';
    if (mode === 'playing') {
      ctx.fillStyle = pot > 0 ? '#F0B90B' : '#94A3B8';
      ctx.font = '900 42px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(pot > 0 ? `+${pot.toLocaleString('en-US')}` : 'TAP', cx, cy + 10);
      ctx.fillStyle = '#94A3B8';
      ctx.font = '700 11.5px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(`ARC ${Math.round((arcWidth * 180) / Math.PI)}° • CENTER = +25%`, cx, cy + 36);
    }

    const nx = cx + Math.cos(angle) * (rad + 14), ny = cy + Math.sin(angle) * (rad + 14);
    const ix = cx + Math.cos(angle) * (rad - 18), iy = cy + Math.sin(angle) * (rad - 18);
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.shadowColor = '#FFFFFF'; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.moveTo(ix, iy); ctx.lineTo(nx, ny); ctx.stroke();
    ctx.shadowBlur = 0;

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (floatAlpha > 0) {
      ctx.globalAlpha = floatAlpha; ctx.fillStyle = floatColor;
      ctx.font = '900 22px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(floatText, cx, cy - rad - 30 - (1 - floatAlpha) * 22);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  let lastTs = performance.now();
  function loop(ts) {
    const dt = Math.min(0.035, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  startBestEl.textContent = bestScore.toLocaleString('en-US');
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
  resetGame();
  requestAnimationFrame(loop);
})();
