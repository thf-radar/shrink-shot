/**
 * Shrink Shot v2.0 — Global Viral One-Tap Risk/Reward Arcade
 * Features:
 * - Every hit shrinks the glowing target arc 15% and doubles your unbanked pot
 * - Dead-center PERFECT! bonus (+50% extra)
 * - Editable Player Tag & Country Flag
 * - Ranking & Global Target Benchmark Tiers + Local Top 10 Runs
 * - High-res 9:16 Story Trophy Card PNG Generator (TikTok, Facebook Story, Reels)
 * - One-tap share to X/Twitter, Facebook, Telegram, Native Share & Clipboard
 * - 100% original procedural visuals & Web Audio synth SFX
 */
(function () {
  'use strict';

  const PUBLIC_URL = 'https://thf-radar.github.io/shrink-shot/';
  const KEY_BEST = 'shrink_shot_best_v2';
  const KEY_RUNS = 'shrink_shot_runs_v2';
  const KEY_NAME = 'shrink_shot_name_v2';
  const KEY_FLAG = 'shrink_shot_flag_v2';
  const KEY_MUTE = 'shrink_shot_mute_v2';

  const GLOBAL_TIERS = [
    { label: 'Grandmaster 👑', min: 5000, pct: 'Top 0.5%' },
    { label: 'Legend 🔥', min: 2000, pct: 'Top 3%' },
    { label: 'Sniper ⚡', min: 800, pct: 'Top 10%' },
    { label: 'Sharpshooter ✨', min: 300, pct: 'Top 25%' },
    { label: 'Challenger', min: 80, pct: 'Top 50%' },
    { label: 'Rookie', min: 0, pct: 'Starter' }
  ];

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const hudEl = document.getElementById('hud');
  const hudBankEl = document.getElementById('hudBank');
  const hudStreakEl = document.getElementById('hudStreak');
  const btnBank = document.getElementById('btnBank');
  const btnMute = document.getElementById('btnMute');

  const startOverlay = document.getElementById('startOverlay');
  const startBestEl = document.getElementById('startBest');
  const selFlag = document.getElementById('selFlag');
  const inpName = document.getElementById('inpName');
  const btnPlay = document.getElementById('btnPlay');
  const btnOpenBoardStart = document.getElementById('btnOpenBoardStart');
  const btnQuickShareStart = document.getElementById('btnQuickShareStart');

  const gameOverOverlay = document.getElementById('gameOverOverlay');
  const finalScoreEl = document.getElementById('finalScore');
  const finalRankEl = document.getElementById('finalRank');
  const finalPctEl = document.getElementById('finalPct');
  const finalComboEl = document.getElementById('finalCombo');
  const newBestTag = document.getElementById('newBestTag');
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
  const challengeBanner = document.getElementById('challengeBanner');
  const roastLineEl = document.getElementById('roastLine');
  const inpSelfie = document.getElementById('inpSelfie');
  const inpTagFriend = document.getElementById('inpTagFriend');
  const selfieStatus = document.getElementById('selfieStatus');

  let lastLostPot = 0;
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function getRoastLine(scoreVal, lostPotVal) {
    if (vsScore > 0 && vsBy) {
      if (scoreVal > vsScore) return `👑 ${vsBy} JUST GOT COOKED! (${scoreVal.toLocaleString('en-US')} > ${vsScore.toLocaleString('en-US')}) Send this right now!`;
      if (scoreVal < vsScore) return `🤡 ${vsBy} still owns you (${vsScore.toLocaleString('en-US')} vs ${scoreVal.toLocaleString('en-US')}). Rematch?`;
      return `⚔ DEAD TIE with ${vsBy}! One more run for the crown!`;
    }
    if (lostPotVal >= 160) {
      return pick([
        `💀 GREEDY! You just burned +${lostPotVal.toLocaleString('en-US')} pts!`,
        `🤡 RIP +${lostPotVal.toLocaleString('en-US')}! CASH OUT exists for a reason.`,
        `😂 Ego killed +${lostPotVal.toLocaleString('en-US')} pts. Try again, legend.`
      ]);
    }
    if (scoreVal === 0) {
      return pick([
        '😭 ZERO?! Bro didn’t even blink!',
        '💀 0 pts? Even the target felt bad for you.',
        '👀 Try opening your eyes before tapping next time.'
      ]);
    }
    if (scoreVal < 100) {
      return pick([
        '😏 Cute warm-up… my grandma hits harder.',
        '😅 Rookie reflexes detected. Dare a friend to beat this?',
        '🫢 Is that really your best? Prove me wrong.'
      ]);
    }
    if (scoreVal < 800) {
      return pick([
        '⚡ Not bad… still way too easy to beat though.',
        '😏 Decent hands. Now go break 1,000 if you can.',
        '🎯 Mid-tier energy. Tag someone who can actually survive 6 hits!'
      ]);
    }
    return pick([
      '🔥 DISGUSTING reflexes! 99% of your friends are cooked.',
      '👑 Certified menace. Dare anyone to touch this score.',
      '🧊 ICE COLD. Drop this on your Story and watch them cry.'
    ]);
  }
  function getCardTaunt(scoreVal) {
    if (vsScore > 0 && vsBy && scoreVal > vsScore) return `${vsBy.toUpperCase()} GOT COOKED 👑`;
    if (scoreVal >= 2000) return '99% CHOKE. PROVE ME WRONG.';
    if (scoreVal >= 800) return 'YOUR FRIENDS ARE COOKED 🔥';
    if (scoreVal >= 100) return 'BET YOU CAN’T SURVIVE 6 HITS';
    return 'EASY TARGET… OR NOT? 😈';
  }

  // Read incoming friend challenge URL (?vs=1200&by=Thanh&flag=...)
  const params = new URLSearchParams(location.search);
  const vsScore = Number(params.get('vs') || 0);
  const vsBy = (params.get('by') || '').trim().slice(0, 18);
  const vsFlag = (params.get('flag') || '🌍').slice(0, 8);
  if (vsScore > 0 && vsBy) {
    challengeBanner.textContent = `⚔ CHALLENGE: ${vsFlag} ${vsBy} scored ${vsScore.toLocaleString('en-US')} — Can you beat it?`;
    challengeBanner.classList.remove('hidden');
  }

  // Local-only Selfie / Avatar image (never uploaded anywhere!)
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

  let bestScore = Number(localStorage.getItem(KEY_BEST) || 0);
  let muted = localStorage.getItem(KEY_MUTE) === '1';
  let playerName = localStorage.getItem(KEY_NAME) || '';
  let playerFlag = localStorage.getItem(KEY_FLAG) || '🌍';
  selFlag.value = playerFlag;
  inpName.value = playerName;

  function loadRuns() {
    try {
      const parsed = JSON.parse(localStorage.getItem(KEY_RUNS) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  }
  function saveRun(scoreVal, comboVal) {
    if (scoreVal <= 0) return;
    const runs = loadRuns();
    runs.push({
      name: getDisplayName(),
      flag: selFlag.value || '🌍',
      score: scoreVal,
      combo: comboVal,
      date: new Date().toISOString().slice(0, 10)
    });
    runs.sort((a, b) => b.score - a.score || b.combo - a.combo);
    localStorage.setItem(KEY_RUNS, JSON.stringify(runs.slice(0, 10)));
  }
  function getDisplayName() {
    return (inpName.value || '').trim() || 'Player';
  }
  function getTier(s) {
    return GLOBAL_TIERS.find((t) => s >= t.min) || GLOBAL_TIERS[GLOBAL_TIERS.length - 1];
  }

  selFlag.addEventListener('change', () => {
    playerFlag = selFlag.value;
    localStorage.setItem(KEY_FLAG, playerFlag);
  });
  inpName.addEventListener('input', () => {
    playerName = inpName.value;
    localStorage.setItem(KEY_NAME, playerName);
  });

  // ---- Original Web Audio Synth ----
  let audioCtx = null;
  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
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
    if (navigator.vibrate) navigator.vibrate([25, 20, 25]);
  }
  function sfxMiss() {
    tone(190, 55, 0.3, 'sawtooth', 0.11);
    if (navigator.vibrate) navigator.vibrate([60, 40, 90]);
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
  let angle = -Math.PI / 2, dir = 1, speed = 1.9;
  let arcCenter = -Math.PI / 2, arcWidth = 1.28;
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
  function dialRadius() { return Math.max(92, Math.min(148, Math.min(W, H) * 0.31)); }

  function spawnTarget(shrink = false) {
    if (shrink) {
      arcWidth = Math.max(0.24, arcWidth * 0.85);
      speed = Math.min(4.6, speed + 0.14);
    } else {
      arcWidth = 1.28;
      speed = 1.9;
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
    btnBank.disabled = pot <= 0;
  }

  function resetGame() {
    banked = 0; pot = 0; combo = 0; maxCombo = 0;
    angle = -Math.PI / 2; dir = 1; shakeTime = 0; pulseScale = 1;
    particles.length = 0; rings.length = 0;
    spawnTarget(false);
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
  }

  function cashOut() {
    if (mode !== 'playing' || pot <= 0) return;
    ensureAudio();
    banked += pot;
    showFloat(`BANKED +${pot.toLocaleString('en-US')}!`, '#16C784');
    pot = 0; combo = 0; dir *= -1;
    spawnTarget(false);
    sfxBank();
    rings.push({ r: dialRadius(), maxR: dialRadius() * 1.65, alpha: 0.9, color: '#16C784' });
    updateHud();
  }

  function fireShot() {
    if (mode !== 'playing') return;
    ensureAudio();
    const cx = W / 2, cy = H / 2 + 12, rad = dialRadius();
    const diff = angleDiff(angle, arcCenter);
    if (diff <= arcWidth * 0.5 + 0.045) {
      combo++;
      if (combo > maxCombo) maxCombo = combo;
      const isPerfect = diff <= arcWidth * 0.18;
      pot = combo === 1 ? 10 : pot * 2;
      if (isPerfect) pot = Math.round(pot * 1.5);
      const hitX = cx + Math.cos(angle) * rad;
      const hitY = cy + Math.sin(angle) * rad;
      sfxHit(combo, isPerfect);
      pulseScale = isPerfect ? 1.11 : 1.07;
      dir *= -1;
      emitSparks(hitX, hitY, isPerfect ? '#FFFFFF' : (combo >= 4 ? '#F0B90B' : '#16C784'), isPerfect ? 30 : 20);
      rings.push({ r: rad * 0.9, maxR: rad * 1.6, alpha: 0.9, color: isPerfect ? '#38BDF8' : '#F0B90B' });
      const hype = isPerfect
        ? pick([`ICE COLD! +${pot.toLocaleString('en-US')}`, `AIMBOT?! +${pot.toLocaleString('en-US')}`, `PERFECT! +${pot.toLocaleString('en-US')}`])
        : (combo >= 5 ? `DON'T CHOKE! +${pot.toLocaleString('en-US')}` : `x${combo}! +${pot.toLocaleString('en-US')}`);
      showFloat(hype, isPerfect ? '#38BDF8' : '#F0B90B');
      spawnTarget(true);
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
        localStorage.setItem(KEY_BEST, String(bestScore));
      }
      saveRun(banked, maxCombo);

      const tier = getTier(banked);
      finalScoreEl.textContent = banked.toLocaleString('en-US');
      roastLineEl.textContent = getRoastLine(banked, lastLostPot);
      finalRankEl.textContent = tier.label;
      finalPctEl.textContent = tier.pct;
      finalComboEl.textContent = `x${maxCombo}`;
      startBestEl.textContent = bestScore.toLocaleString('en-US');
      newBestTag.classList.toggle('hidden', !isNew);
      shareToast.classList.add('hidden');

      setTimeout(() => {
        if (mode === 'gameover') {
          hudEl.classList.add('hidden');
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
      flag: selFlag.value || '🌍'
    });
    return `${PUBLIC_URL}?${q.toString()}`;
  }

  function buildShareText(scoreVal = banked, comboVal = maxCombo) {
    const tier = getTier(scoreVal);
    const rawTag = (inpTagFriend.value || '').trim();
    const tagPart = rawTag ? ` ${rawTag.startsWith('@') ? rawTag : '@' + rawTag} your turn — don’t choke!` : '';
    const vsResult = (vsScore > 0 && scoreVal > vsScore) ? ` (JUST COOKED ${vsBy}'s ${vsScore.toLocaleString('en-US')}! 👑)` : '';
    const hook = pick([
      'Only 1% survive past 6 hits.',
      'Bet you choke before 500 pts.',
      'My reflexes > yours.',
      'Don’t click this unless you can handle losing.'
    ]);
    return `😈 ${hook} ${selFlag.value} ${getDisplayName()} dropped ${scoreVal.toLocaleString('en-US')} pts (${tier.label}, ${tier.pct}, max x${comboVal})${vsResult} on Shrink Shot!${tagPart} #ShrinkShot #InstagramReels #TikTokGaming`;
  }

  function flashToast(msg) {
    shareToast.textContent = msg;
    shareToast.classList.remove('hidden');
    setTimeout(() => shareToast.classList.add('hidden'), 2600);
  }

  // ---- High-Res 9:16 Story Trophy Card Generator (TikTok / FB Story / Reels) ----
  function generateStoryCardBlob() {
    return new Promise((resolve) => {
      const c = document.createElement('canvas');
      c.width = 1080; c.height = 1920;
      const g = c.getContext('2d');
      const tier = getTier(banked);

      // Background
      const bg = g.createLinearGradient(0, 0, 1080, 1920);
      bg.addColorStop(0, '#0E1C36');
      bg.addColorStop(0.5, '#080E1C');
      bg.addColorStop(1, '#1A1308');
      g.fillStyle = bg;
      g.fillRect(0, 0, 1080, 1920);

      // Subtle glow circles
      const glow = g.createRadialGradient(540, 880, 40, 540, 880, 520);
      glow.addColorStop(0, 'rgba(240, 185, 11, 0.22)');
      glow.addColorStop(1, 'rgba(240, 185, 11, 0)');
      g.fillStyle = glow;
      g.beginPath(); g.arc(540, 880, 520, 0, Math.PI * 2); g.fill();

      // Badge
      g.fillStyle = '#F0B90B';
      g.beginPath(); g.roundRect(300, 180, 480, 68, 34); g.fill();
      g.fillStyle = '#080E1C';
      g.font = '900 28px sans-serif';
      g.textAlign = 'center';
      g.fillText('GLOBAL CHALLENGE', 540, 224);

      // Title
      g.fillStyle = '#FFFFFF';
      g.font = '900 108px sans-serif';
      g.fillText('SHRINK', 540, 390);
      g.fillStyle = '#F0B90B';
      g.fillText('SHOT', 540, 495);

      // Optional circular Selfie / Avatar framed in glowing gold above score ring
      if (selfieImg) {
        const avR = 112;
        const avY = 640;
        g.save();
        g.beginPath(); g.arc(540, avY, avR, 0, Math.PI * 2); g.closePath(); g.clip();
        const iw = selfieImg.width, ih = selfieImg.height;
        const scale = Math.max((avR * 2) / iw, (avR * 2) / ih);
        const dw = iw * scale, dh = ih * scale;
        g.drawImage(selfieImg, 540 - dw / 2, avY - dh / 2, dw, dh);
        g.restore();
        g.strokeStyle = '#F0B90B';
        g.lineWidth = 8;
        g.beginPath(); g.arc(540, avY, avR + 4, 0, Math.PI * 2); g.stroke();
      }

      // Decorative Target Ring
      const ringCY = selfieImg ? 1020 : 920;
      g.strokeStyle = '#1E293B';
      g.lineWidth = 42;
      g.beginPath(); g.arc(540, ringCY, 285, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = '#16C784';
      g.lineCap = 'round';
      g.beginPath(); g.arc(540, ringCY, 285, -Math.PI * 0.65, Math.PI * 0.12); g.stroke();

      // Score
      g.fillStyle = '#94A3B8';
      g.font = '800 32px sans-serif';
      g.fillText('BANKED SCORE', 540, ringCY - 75);
      g.fillStyle = '#FFFFFF';
      g.font = '900 154px sans-serif';
      g.fillText(banked.toLocaleString('en-US'), 540, ringCY + 80);
      g.fillStyle = '#16C784';
      g.font = '800 42px sans-serif';
      g.fillText(`${tier.label}  •  ${tier.pct}`, 540, ringCY + 155);

      // Player Tag & Stats Box
      g.fillStyle = 'rgba(13, 22, 40, 0.9)';
      g.strokeStyle = 'rgba(240, 185, 11, 0.4)';
      g.lineWidth = 3;
      g.beginPath(); g.roundRect(120, 1340, 840, 220, 32); g.fill(); g.stroke();

      g.fillStyle = '#F8FAFC';
      g.font = '800 48px sans-serif';
      g.fillText(`${selFlag.value}  ${getDisplayName()}`, 540, 1430);
      g.fillStyle = '#94A3B8';
      g.font = '700 36px sans-serif';
      g.fillText(`Max Combo: x${maxCombo}   •   Best: ${bestScore.toLocaleString('en-US')}`, 540, 1505);

      // Call to action
      g.fillStyle = '#F0B90B';
      g.font = '900 44px sans-serif';
      g.fillText(getCardTaunt(banked), 540, 1690);
      g.fillStyle = '#38BDF8';
      g.font = '700 34px sans-serif';
      g.fillText('thf-radar.github.io/shrink-shot', 540, 1760);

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
      } catch { /* fallback download */ }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `shrink-shot-${banked}.png`; a.click();
    URL.revokeObjectURL(url);
    flashToast('Saved 9:16 Story Card! Upload to TikTok / FB Story!');
  });

  btnShareX.addEventListener('click', () => {
    const chUrl = buildChallengeUrl();
    const u = `https://twitter.com/intent/tweet?text=${encodeURIComponent(buildShareText())}&url=${encodeURIComponent(chUrl)}`;
    window.open(u, '_blank', 'noopener');
  });
  btnShareFB.addEventListener('click', () => {
    const chUrl = buildChallengeUrl();
    const u = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(chUrl)}&quote=${encodeURIComponent(buildShareText())}`;
    window.open(u, '_blank', 'noopener');
  });
  btnShareTG.addEventListener('click', () => {
    const chUrl = buildChallengeUrl();
    const u = `https://t.me/share/url?url=${encodeURIComponent(chUrl)}&text=${encodeURIComponent(buildShareText())}`;
    window.open(u, '_blank', 'noopener');
  });
  btnShareNative.addEventListener('click', async () => {
    const chUrl = buildChallengeUrl();
    const msg = `${buildShareText()}\n⚔ Beat my score: ${chUrl}`;
    try {
      if (navigator.share) { await navigator.share({ title: 'Shrink Shot Challenge', text: msg, url: chUrl }); return; }
      await navigator.clipboard.writeText(msg);
      flashToast('Copied Challenge Link + @tag! Paste to IG / TikTok / FB!');
    } catch { flashToast('Ready — share ' + chUrl); }
  });
  btnQuickShareStart.addEventListener('click', async () => {
    const msg = `🎯 Try Shrink Shot — every hit shrinks the target 15% & doubles your score! ${PUBLIC_URL}`;
    try {
      if (navigator.share) { await navigator.share({ title: 'Shrink Shot', text: msg, url: PUBLIC_URL }); return; }
      await navigator.clipboard.writeText(msg);
    } catch { /* ignore */ }
  });

  // ---- Ranking Modal ----
  function openBoard() {
    dailyLabel.textContent = `Global Challenge • ${new Date().toISOString().slice(0, 10)} (UTC)`;
    globalTiersList.innerHTML = GLOBAL_TIERS.map((t) =>
      `<div class="tier-row"><span>${t.label}</span><strong style="color:${bestScore >= t.min ? '#16C784' : '#94A3B8'}">${t.min.toLocaleString('en-US')}+ pts (${t.pct})</strong></div>`
    ).join('');

    const runs = loadRuns();
    localBoardList.innerHTML = runs.length === 0
      ? '<div class="tier-row"><span style="color:#94A3B8">No runs saved yet — play a round!</span></div>'
      : runs.map((r, i) =>
          `<div class="tier-row"><span>#${i + 1} ${r.flag} ${r.name}</span><strong style="color:#F0B90B">${r.score.toLocaleString('en-US')} (x${r.combo})</strong></div>`
        ).join('');

    boardOverlay.classList.remove('hidden');
  }
  btnOpenBoardStart.addEventListener('click', openBoard);
  btnOpenBoardEnd.addEventListener('click', openBoard);
  btnCloseBoard.addEventListener('click', () => boardOverlay.classList.add('hidden'));
  btnCloseBoardBottom.addEventListener('click', () => boardOverlay.classList.add('hidden'));

  // ---- Controls ----
  canvas.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    if (mode === 'playing') { e.preventDefault(); fireShot(); }
  }, { passive: false });

  document.addEventListener('keydown', (e) => {
    if (document.activeElement === inpName) return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (mode === 'playing') fireShot();
      else if (boardOverlay.classList.contains('hidden')) startGame();
    } else if (e.code === 'KeyB' || e.code === 'Enter') {
      if (mode === 'playing') cashOut();
    }
  });

  btnBank.addEventListener('click', (e) => { e.stopPropagation(); cashOut(); });
  btnPlay.addEventListener('click', startGame);
  btnRetry.addEventListener('click', startGame);
  btnMute.addEventListener('click', () => {
    muted = !muted;
    localStorage.setItem(KEY_MUTE, muted ? '1' : '0');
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

    const cx = W / 2, cy = H / 2 + 12, rad = dialRadius() * pulseScale;

    for (const rg of rings) {
      ctx.strokeStyle = rg.color; ctx.globalAlpha = rg.alpha * 0.75; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cx, cy, rg.r, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    ctx.strokeStyle = '#1E293B'; ctx.lineWidth = 24;
    ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.stroke();

    // Target arc
    const startA = arcCenter - arcWidth * 0.5, endA = arcCenter + arcWidth * 0.5;
    ctx.strokeStyle = combo >= 4 ? '#F43F5E' : (combo >= 2 ? '#F0B90B' : '#16C784');
    ctx.lineWidth = 24; ctx.lineCap = 'round';
    ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.arc(cx, cy, rad, startA, endA); ctx.stroke();
    ctx.shadowBlur = 0;

    // Bright center PERFECT zone sliver
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(cx, cy, rad, arcCenter - arcWidth * 0.16, arcCenter + arcWidth * 0.16); ctx.stroke();

    ctx.textAlign = 'center';
    if (mode === 'playing') {
      ctx.fillStyle = pot > 0 ? '#F0B90B' : '#94A3B8';
      ctx.font = '900 42px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(pot > 0 ? `+${pot.toLocaleString('en-US')}` : 'TAP', cx, cy + 12);
      ctx.fillStyle = '#94A3B8';
      ctx.font = '700 12px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(`TARGET ${Math.round((arcWidth * 180) / Math.PI)}° • CENTER = +50%`, cx, cy + 38);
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
      ctx.font = '900 24px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(floatText, cx, cy - rad - 34 - (1 - floatAlpha) * 24);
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
