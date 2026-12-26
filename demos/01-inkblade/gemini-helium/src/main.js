// 《墨刃 · 一击决胜》主控循环、输入缓冲、战斗判定与界面流程

import { BossAI } from './ai.js';
import { SoundEngine } from './audio.js';
import { Fighter } from './fighter.js';
import { LEVELS, PLAYER_CONFIG, WORLD, getMindEyeLabel } from './levels.js';
import { ParticleSystem } from './particles.js';
import { InkRenderer } from './renderer.js';
import { SceneTextures } from './textures.js';
import { clamp, formatTime, formatTimeShort, lerp } from './utils.js';

const $ = (id) => document.getElementById(id);

const ui = {
  canvas: $('gameCanvas'),
  muteBtn: $('muteBtn'),
  titleOverlay: $('titleOverlay'),
  startBtn: $('startBtn'),
  hud: $('hud'),
  combatHint: $('combatHint'),
  playerHp: $('playerHp'),
  playerPosture: $('playerPosture'),
  playerStamina: $('playerStamina'),
  stageNum: $('stageNum'),
  stageName: $('stageName'),
  mindEyeTag: $('mindEyeTag'),
  comboText: $('comboText'),
  rankText: $('rankText'),
  bossHp: $('bossHp'),
  bossName: $('bossName'),
  bossSeal: $('bossSeal'),
  bossPosture: $('bossPosture'),
  bossVital: $('bossVital'),
  introBanner: $('introBanner'),
  introNumSeal: $('introNumSeal'),
  introTitle: $('introTitle'),
  introSub: $('introSub'),
  stageClearBanner: $('stageClearBanner'),
  clearTitle: $('clearTitle'),
  clearSub: $('clearSub'),
  defeatOverlay: $('defeatOverlay'),
  defeatDesc: $('defeatDesc'),
  defeatParry: $('defeatParry'),
  defeatCombo: $('defeatCombo'),
  defeatTime: $('defeatTime'),
  retryStageBtn: $('retryStageBtn'),
  defeatMenuBtn: $('defeatMenuBtn'),
  victoryOverlay: $('victoryOverlay'),
  noHitSeal: $('noHitSeal'),
  rankSeal: $('rankSeal'),
  vicTime: $('vicTime'),
  vicParries: $('vicParries'),
  vicCombo: $('vicCombo'),
  vicHits: $('vicHits'),
  vicComment: $('vicComment'),
  playAgainBtn: $('playAgainBtn'),
  vicMenuBtn: $('vicMenuBtn'),
};

const sound = new SoundEngine();
const textures = new SceneTextures();
const renderer = new InkRenderer(ui.canvas, textures);
const particles = new ParticleSystem();
const ai = new BossAI();

const player = new Fighter({
  isPlayer: true,
  archetype: 'player',
  x: LEVELS[0].playerSpawnX,
  facing: 1,
  maxLifePips: PLAYER_CONFIG.maxLifePips,
  maxVital: 100,
  maxPosture: PLAYER_CONFIG.maxPosture,
  postureDecay: PLAYER_CONFIG.postureDecay,
  moveSpeed: PLAYER_CONFIG.moveSpeed,
});

const boss = new Fighter({
  isPlayer: false,
  archetype: LEVELS[0].archetype,
  x: LEVELS[0].bossSpawnX,
  facing: -1,
  maxLifePips: 1,
  maxVital: LEVELS[0].maxVital,
  maxPosture: LEVELS[0].maxPosture,
  postureDecay: LEVELS[0].postureDecay,
  moveSpeed: LEVELS[0].moveSpeed,
});

const game = {
  phase: 'title', // title | intro | fighting | executing | clear | defeat | victory
  levelIndex: 0,
  elapsed: 0,
  phaseTimer: 0,
  hitstop: 0,
  slowMoTimer: 0,
  slowMoScale: 1,
  flashMode: 'paper',
  flashAlpha: 0,
  execCutLine: null,
  execPendingKill: false,
  execKillTimer: 0,
  combo: 0,
  comboTimer: 0,
  runTime: 0,
  stageTime: 0,
  totalParries: 0,
  stageParries: 0,
  maxCombo: 0,
  stageMaxCombo: 0,
  hitsTaken: 0,
  afterimageTimer: 0,
  cam: { x: 0, zoom: 1, targetZoom: 1, shakeX: 0, shakeY: 0, shakeMag: 0, shakeDirX: 0, shakeDirY: 0 },
};

const keys = new Set();
const inputBuf = { action: null, timer: 0 };
let heavyHeld = false;
let heavyHeldBy = null; // 'key' | 'mouse'
let prevMoveDir = 0;

function currentLevel() {
  return LEVELS[game.levelIndex] || LEVELS[0];
}

function bufferAction(action) {
  inputBuf.action = action;
  inputBuf.timer = 0.16;
}

function triggerShake(mag, dirX = 0, dirY = 0) {
  game.cam.shakeMag = Math.max(game.cam.shakeMag, mag);
  game.cam.shakeDirX = dirX;
  game.cam.shakeDirY = dirY;
}

function triggerFlash(mode, alpha) {
  game.flashMode = mode;
  game.flashAlpha = Math.max(game.flashAlpha, alpha);
}

function triggerSlowMo(scale, realSeconds) {
  game.slowMoScale = scale;
  game.slowMoTimer = Math.max(game.slowMoTimer, realSeconds);
}

function setupLevel(index, keepRunStats = false) {
  game.levelIndex = clamp(index, 0, LEVELS.length - 1);
  const lvl = currentLevel();
  textures.prepareLevel(lvl);
  textures.clearGroundInk();
  particles.clearCombat();
  particles.configureAtmosphere(lvl.atmosphere);
  sound.setWindIntensity(lvl.atmosphere.windBase / 85);

  player.reset(lvl.playerSpawnX, 1);
  boss.reset(lvl.bossSpawnX, -1, lvl);
  ai.reset(game.levelIndex);

  game.stageTime = 0;
  game.stageParries = 0;
  game.stageMaxCombo = 0;
  game.combo = 0;
  game.comboTimer = 0;
  game.hitstop = 0;
  game.slowMoTimer = 0;
  game.slowMoScale = 1;
  game.flashAlpha = 0;
  game.execCutLine = null;
  game.execPendingKill = false;
  game.execKillTimer = 0;
  game.cam.x = 0;
  game.cam.zoom = 1;
  game.cam.targetZoom = 1;
  game.cam.shakeMag = 0;

  if (!keepRunStats) {
    game.runTime = 0;
    game.totalParries = 0;
    game.maxCombo = 0;
    game.hitsTaken = 0;
  }

  heavyHeld = false;
  heavyHeldBy = null;
  inputBuf.action = null;
  inputBuf.timer = 0;

  // 刷新 HUD 文案与命格点
  ui.stageNum.textContent = lvl.numeral;
  ui.stageName.textContent = lvl.shortName;
  ui.bossName.textContent = lvl.displayName;
  ui.bossSeal.textContent = lvl.sealChar;
  ui.introNumSeal.textContent = lvl.numeral;
  ui.introTitle.textContent = lvl.displayName;
  ui.introSub.textContent = lvl.subtitle;
  buildLifePips();
  updateHud();
}

function buildLifePips() {
  ui.playerHp.innerHTML = '';
  for (let i = 0; i < player.maxLifePips; i++) {
    const pip = document.createElement('span');
    pip.className = 'life-pip';
    ui.playerHp.appendChild(pip);
  }
  ui.bossHp.innerHTML = '';
  const bpip = document.createElement('span');
  bpip.className = 'life-pip';
  ui.bossHp.appendChild(bpip);
}

function showTitle() {
  game.phase = 'title';
  setupLevel(0, false);
  ui.titleOverlay.classList.remove('hidden');
  ui.hud.classList.add('hidden');
  ui.combatHint.classList.add('hidden');
  ui.introBanner.classList.add('hidden');
  ui.stageClearBanner.classList.add('hidden');
  ui.defeatOverlay.classList.add('hidden');
  ui.victoryOverlay.classList.add('hidden');
}

function startGame(levelIdx = 0, keepRunStats = false) {
  sound.unlock();
  sound.playGong();
  setupLevel(levelIdx, keepRunStats);
  game.phase = 'intro';
  game.phaseTimer = 1.45;
  ui.titleOverlay.classList.add('hidden');
  ui.defeatOverlay.classList.add('hidden');
  ui.victoryOverlay.classList.add('hidden');
  ui.stageClearBanner.classList.add('hidden');
  ui.hud.classList.remove('hidden');
  ui.combatHint.classList.remove('hidden');
  ui.introBanner.classList.remove('hidden');
}

function retryCurrentStage() {
  startGame(game.levelIndex, game.levelIndex > 0);
}

function addCombo(amount = 1) {
  game.combo += amount;
  game.comboTimer = 4.6;
  game.maxCombo = Math.max(game.maxCombo, game.combo);
  game.stageMaxCombo = Math.max(game.stageMaxCombo, game.combo);
}

function spawnAttackArc(fighter) {
  const a = fighter.attack;
  if (!a || !a.arc) return;
  const pose = fighter.lastPose || fighter.computePose();
  particles.spawnSlashArc({
    x: pose.shoulder.x + fighter.facing * 20,
    y: pose.shoulder.y + 8,
    radius: a.arc.r,
    startAngle: a.arc.start,
    endAngle: a.arc.end,
    facing: fighter.facing,
    thickness: a.arc.thick,
    color: a.arc.color,
    duration: a.iaido ? 0.30 : a.heavy ? 0.26 : 0.20,
  });
}

function beginExecution() {
  const dir = boss.x >= player.x ? 1 : -1;
  game.phase = 'executing';
  game.phaseTimer = 1.35;
  game.execPendingKill = true;
  game.execKillTimer = 0.08;
  player.triggerExecutionDash(dir, 0.26);
  // 确保穿越敌人到其背后一侧形成经典残心收刀构图
  const targetBehind = clamp(boss.x + dir * 135, WORLD.leftBound + 20, WORLD.rightBound - 20);
  player.vx = (targetBehind - player.x) / 0.24;

  sound.playExecution();
  triggerFlash('paper', 0.85);
  triggerShake(18, dir, -0.35);
  game.hitstop = 0.11;
  triggerSlowMo(0.18, 0.68);
  game.cam.targetZoom = 1.15;

  game.execCutLine = {
    y: boss.y - 76,
    angle: -0.09 * dir,
    alpha: 1,
  };

  particles.spawnSlashArc({
    x: boss.x,
    y: boss.y - 72,
    radius: 175,
    startAngle: -0.45,
    endAngle: 0.45,
    facing: dir,
    thickness: 44,
    color: 'iaido',
    duration: 0.42,
    isExecution: true,
  });
  addCombo(1);
}

function completeExecutionKill() {
  const dir = player.facing;
  boss.vital = 0;
  boss.triggerDeath();
  particles.spawnInkBurst(boss.x, boss.y - 76, dir, 42, 0.58, 1.35);
  particles.spawnInkBurst(boss.x, boss.y - 68, -dir, 14, 0.35, 0.72);
  particles.spawnParrySparks(boss.x, boss.y - 76, dir, true);
  // 地面直接印上标志性处决墨迹与朱砂斑
  textures.stampInk(boss.x + dir * 18, 28, true, false);
  textures.stampInk(boss.x + dir * 56, 20, true, true);
  textures.stampInk(boss.x - dir * 14, 24, false, false);
  textures.stampInk(boss.x + dir * 88, 14, false, true);
}

function tryPlayerAttack(type) {
  // 若敌方破防失衡，靠近即刻触发心眼一击处决
  if (boss.isStaggered() && boss.isAlive() && Math.abs(boss.x - player.x) <= 370) {
    beginExecution();
    return true;
  }
  if (!player.canAct()) return false;
  player.holdingGuard = false;
  player.facing = boss.x >= player.x ? 1 : -1;

  if (type === 'light') {
    const seq = ['light1', 'light2', 'light3'];
    const id = seq[player.comboStep % seq.length];
    player.comboStep = (player.comboStep + 1) % seq.length;
    player.comboResetTimer = 0.85;
    player.startAttack(id);
    sound.playWhoosh('light');
    return true;
  }
  if (type === 'heavy_charge') {
    player.startHeavyCharge();
    return true;
  }
  return false;
}

function handleAttackHit(attacker, defender) {
  const atk = attacker.attack;
  if (!atk || atk.isFeint) return;
  const dist = Math.abs(defender.x - attacker.x);
  const facingOk = (defender.x - attacker.x) * attacker.facing >= -28;
  if (dist > atk.range || !facingOk) return;

  // 对手处于无敌瞬步：触发完美闪避
  if (defender.iframeTimer > 0) {
    if (defender.isPlayer && !defender.dashPerfectTriggered) {
      defender.dashPerfectTriggered = true;
      defender.posture = Math.max(0, defender.posture - 12);
      defender.stamina = Math.min(defender.maxStamina, defender.stamina + 22);
      addCombo(1);
      triggerSlowMo(0.32, 0.16);
      sound.playDash();
      particles.spawnGuardRipple(defender.x, defender.y - 68);
    }
    return;
  }

  attacker.attackHitApplied = true;
  const contactX = (attacker.x + defender.x) * 0.5;
  const contactY = defender.y - 78;
  const dir = attacker.facing;

  // 破防状态下被命中直接触发一击决胜处决
  if (!defender.isPlayer && defender.isStaggered()) {
    beginExecution();
    return;
  }

  // 精准弹反
  if (defender.isParryActive()) {
    defender.triggerParrySuccess();
    const postureToAttacker = atk.parryPosture ?? (atk.heavy ? 44 : 30);
    const broken = attacker.addPosture(postureToAttacker);
    sound.playParry(atk.heavy ? 1.0 : 0.72);
    particles.spawnParrySparks(contactX, contactY, -dir, Boolean(atk.heavy || broken));
    game.hitstop = atk.heavy ? 0.095 : 0.072;
    triggerSlowMo(0.24, atk.heavy ? 0.18 : 0.12);
    triggerShake(atk.heavy ? 12 : 8, dir, -0.2);
    triggerFlash('paper', atk.heavy ? 0.28 : 0.16);
    game.cam.targetZoom = 1.055;

    if (defender.isPlayer) {
      game.totalParries++;
      game.stageParries++;
      addCombo(1);
    }

    if (broken) {
      attacker.triggerStagger(attacker.isPlayer ? 0.9 : 2.75, -dir * 220);
      sound.playPostureBreak();
      particles.spawnPostureRing(attacker.x, attacker.y - 74);
      triggerShake(15, -dir, 0);
      triggerFlash('cinnabar', 0.2);
    } else {
      attacker.triggerHitstun(atk.heavy ? 0.34 : 0.26, -dir * 165);
    }
    return;
  }

  // 普通防御（居合重斩可撕开防御）
  if (defender.isGuarding() && !(atk.iaido && attacker.isPlayer)) {
    const broken = defender.addPosture(atk.guardPosture);
    sound.playGuard();
    particles.spawnGuardRipple(contactX, contactY);
    game.hitstop = 0.042;
    triggerShake(5, dir, 0);
    defender.vx = dir * (atk.heavy ? 240 : 120);
    if (broken) {
      defender.triggerStagger(defender.isPlayer ? 0.85 : 2.6, dir * 240);
      sound.playPostureBreak();
      particles.spawnPostureRing(defender.x, defender.y - 74);
      triggerShake(14, dir, 0);
      triggerFlash('cinnabar', 0.22);
    }
    return;
  }

  // 实打实命中
  const heavy = Boolean(atk.heavy);
  sound.playHit(heavy);
  particles.spawnInkBurst(defender.x, contactY, dir, heavy ? 24 : 13, heavy ? 0.45 : 0.26, heavy ? 1.1 : 0.82);
  particles.spawnParrySparks(contactX, contactY, dir, false);
  textures.stampInk(defender.x + dir * 24, heavy ? 16 : 9, heavy, true);
  game.hitstop = heavy ? 0.088 : 0.048;
  triggerShake(heavy ? 13 : 6, dir, 0.15);
  triggerFlash(heavy ? 'cinnabar' : 'ink', heavy ? 0.24 : 0.08);

  if (defender.isPlayer) {
    game.hitsTaken++;
    game.combo = 0;
    game.comboTimer = 0;
    defender.lifePips = Math.max(0, defender.lifePips - (heavy ? 2 : 1));
    defender.addPosture(atk.postureDmg);
    if (defender.lifePips <= 0) {
      defender.triggerDeath();
      game.phase = 'defeat';
      game.phaseTimer = 0;
      sound.playPostureBreak();
      triggerSlowMo(0.25, 0.55);
      showDefeatOverlay();
      return;
    }
    defender.triggerHitstun(heavy ? 0.38 : 0.26, dir * (heavy ? 310 : 185));
  } else {
    // 打击首领：削减气血与架势；蓄力居合在破绽/残血时直接一击决胜
    addCombo(1);
    defender.vital = Math.max(0, defender.vital - atk.vitalDmg);
    const postureBroken = defender.addPosture(atk.postureDmg);
    const exposedKill = atk.iaido && (defender.vital <= defender.maxVital * 0.45 || defender.state === 'attack');
    if (defender.vital <= 0 || exposedKill) {
      beginExecution();
      return;
    }
    if (postureBroken) {
      defender.triggerStagger(2.75, dir * 260);
      sound.playPostureBreak();
      particles.spawnPostureRing(defender.x, defender.y - 74);
      triggerSlowMo(0.28, 0.22);
      triggerShake(16, dir, 0);
      triggerFlash('cinnabar', 0.24);
    } else if (heavy || defender.state !== 'attack' || defender.attackPhase !== 'active') {
      defender.triggerHitstun(heavy ? 0.36 : 0.22, dir * (heavy ? 280 : 155));
    }
  }
}

function showDefeatOverlay() {
  const lvl = currentLevel();
  ui.defeatDesc.textContent = `败于 ${lvl.numeral} · ${lvl.shortName}`;
  ui.defeatParry.textContent = String(game.stageParries);
  ui.defeatCombo.textContent = String(game.stageMaxCombo);
  ui.defeatTime.textContent = formatTimeShort(game.stageTime);
  ui.combatHint.classList.add('hidden');
  setTimeout(() => {
    if (game.phase === 'defeat') ui.defeatOverlay.classList.remove('hidden');
  }, 560);
}

function showVictoryOverlay() {
  game.phase = 'victory';
  ui.hud.classList.add('hidden');
  ui.combatHint.classList.add('hidden');
  ui.stageClearBanner.classList.add('hidden');

  ui.vicTime.textContent = formatTime(game.runTime);
  ui.vicParries.textContent = String(game.totalParries);
  ui.vicCombo.textContent = String(game.maxCombo);
  ui.vicHits.textContent = String(game.hitsTaken);

  const noHit = game.hitsTaken === 0;
  ui.noHitSeal.classList.toggle('inactive', !noHit);
  ui.noHitSeal.textContent = noHit ? '无伤' : `受创${game.hitsTaken}`;

  let rank = '初成';
  let comment = '锋芒初露，再炼心眼。';
  if (noHit && game.totalParries >= 6) {
    rank = '绝世';
    comment = '一刃定乾坤，竹露未沾衣。';
  } else if (game.hitsTaken <= 2 && game.totalParries >= 4) {
    rank = '宗师';
    comment = '心眼通明，三关尽折于一念之间。';
  } else if (game.hitsTaken <= 5) {
    rank = '上乘';
    comment = '沉锋待隙，已有大家气象。';
  }
  ui.rankSeal.textContent = rank;
  ui.vicComment.textContent = comment;
  ui.victoryOverlay.classList.remove('hidden');
}

function updateHud() {
  const pips = ui.playerHp.children;
  for (let i = 0; i < pips.length; i++) {
    pips[i].classList.toggle('lost', i >= player.lifePips);
  }
  const pPost = clamp((player.posture / player.maxPosture) * 100, 0, 100);
  ui.playerPosture.style.width = `${pPost}%`;
  ui.playerPosture.parentElement.classList.toggle('danger', pPost >= 72 && !player.isStaggered());
  ui.playerPosture.parentElement.classList.toggle('broken', player.isStaggered());
  ui.playerStamina.style.width = `${clamp((player.stamina / player.maxStamina) * 100, 0, 100)}%`;

  const bPost = clamp((boss.posture / boss.maxPosture) * 100, 0, 100);
  ui.bossPosture.style.width = `${bPost}%`;
  ui.bossPosture.parentElement.classList.toggle('danger', bPost >= 72 && !boss.isStaggered());
  ui.bossPosture.parentElement.classList.toggle('broken', boss.isStaggered());
  ui.bossVital.style.width = `${clamp((boss.vital / boss.maxVital) * 100, 0, 100)}%`;
  const bp = ui.bossHp.children[0];
  if (bp) bp.classList.toggle('lost', !boss.isAlive());

  if (game.combo >= 2 && game.phase === 'fighting') {
    ui.mindEyeTag.classList.remove('hidden');
    ui.comboText.textContent = `${game.combo} 连`;
    ui.rankText.textContent = getMindEyeLabel(game.combo);
  } else {
    ui.mindEyeTag.classList.add('hidden');
  }
}

function processPlayerInput() {
  if (game.phase !== 'fighting' && game.phase !== 'intro') {
    player.walkDir = 0;
    return;
  }
  if (!player.isAlive()) return;

  const left = keys.has('KeyA') || keys.has('ArrowLeft');
  const right = keys.has('KeyD') || keys.has('ArrowRight');
  const moveDir = (right ? 1 : 0) - (left ? 1 : 0);
  player.walkDir = player.state === 'idle' || player.state === 'walk' ? moveDir : 0;

  // 起步/折返扬尘与轻步音效
  if (player.state === 'walk' && moveDir !== 0 && (moveDir !== prevMoveDir || player.stepAccum > 78)) {
    particles.spawnDust(player.x, WORLD.groundY, -moveDir, moveDir !== prevMoveDir ? 4 : 2, 0.85);
    if (moveDir !== prevMoveDir) textures.stampScuff(player.x, moveDir);
    sound.playStep();
    player.stepAccum = 0;
  }
  prevMoveDir = moveDir;

  // 待机自动面向对手
  if (player.state === 'idle' || player.state === 'walk' || player.state === 'guard') {
    player.facing = boss.x >= player.x ? 1 : -1;
  }

  // 消耗输入缓冲
  if (inputBuf.action && inputBuf.timer > 0) {
    let used = false;
    if (inputBuf.action === 'light') {
      used = tryPlayerAttack('light');
    } else if (inputBuf.action === 'heavy') {
      if (boss.isStaggered() && boss.isAlive() && Math.abs(boss.x - player.x) <= 370) {
        beginExecution();
        used = true;
      } else if (player.canAct()) {
        player.holdingGuard = false;
        player.facing = boss.x >= player.x ? 1 : -1;
        if (heavyHeld) {
          used = tryPlayerAttack('heavy_charge');
        } else {
          player.startAttack('heavy');
          sound.playWhoosh('heavy');
          used = true;
        }
      }
    } else if (inputBuf.action === 'parry') {
      if (player.canAct() || (player.state === 'attack' && player.attackPhase === 'recovery')) {
        player.facing = boss.x >= player.x ? 1 : -1;
        player.triggerParry(game.elapsed);
        used = true;
      }
    } else if (inputBuf.action === 'dash') {
      if (player.canAct() || (player.state === 'attack' && player.attackPhase === 'recovery') || (player.state === 'stagger' && player.stateTime > 0.55)) {
        const dashDir = moveDir !== 0 ? moveDir : player.facing;
        used = player.triggerDash(dashDir);
        if (used) {
          sound.playDash();
          particles.spawnDust(player.x, WORLD.groundY, -dashDir, 6, 1.15);
          textures.stampScuff(player.x, dashDir);
        }
      }
    }
    if (used) {
      inputBuf.action = null;
      inputBuf.timer = 0;
    }
  }

  // 居合蓄势释放（若超过 0.9s 自动稳稳挥出以免拖沓）
  if (player.state === 'heavy_charge' && (!heavyHeld || player.chargeTime >= 0.92)) {
    const isIaido = player.releaseHeavyCharge();
    sound.playWhoosh(isIaido ? 'iaido' : 'heavy');
    if (isIaido) {
      particles.spawnDust(player.x, WORLD.groundY, -player.facing, 7, 1.25);
      triggerShake(4, player.facing, 0);
    }
  }
}

function step(rawDt) {
  const dtReal = Math.min(rawDt, 0.05);
  game.elapsed += dtReal;

  // 闪屏与处决切线衰减（基于真实时间）
  if (game.flashAlpha > 0) game.flashAlpha = Math.max(0, game.flashAlpha - dtReal * 2.9);
  if (game.execCutLine) {
    game.execCutLine.alpha = Math.max(0, game.execCutLine.alpha - dtReal * 1.45);
    if (game.execCutLine.alpha <= 0) game.execCutLine = null;
  }

  // 顿帧冻结战斗物理，只保留微震屏
  if (game.hitstop > 0) {
    game.hitstop = Math.max(0, game.hitstop - dtReal);
    updateCamera(dtReal);
    return;
  }

  // 慢动作时间缩放
  let scale = 1;
  if (game.slowMoTimer > 0) {
    game.slowMoTimer = Math.max(0, game.slowMoTimer - dtReal);
    scale = game.slowMoScale;
  }
  const dt = dtReal * scale;
  const lvl = currentLevel();

  if (inputBuf.timer > 0) inputBuf.timer = Math.max(0, inputBuf.timer - dtReal);
  if (game.comboTimer > 0) {
    game.comboTimer -= dtReal;
    if (game.comboTimer <= 0) game.combo = 0;
  }

  // 标题页：双人呼吸对峙动画 + 庭院落叶微风
  if (game.phase === 'title') {
    player.update(dt, lvl.atmosphere.windBase);
    boss.update(dt, lvl.atmosphere.windBase);
    particles.update(dt, lvl.atmosphere, null);
    updateCamera(dtReal);
    return;
  }

  // 开场印章阶段（后半段即可响应玩家操作）
  if (game.phase === 'intro') {
    game.phaseTimer -= dtReal;
    if (game.phaseTimer < 0.72) {
      ui.introBanner.classList.add('hidden');
      processPlayerInput();
    }
    if (game.phaseTimer <= 0) {
      game.phase = 'fighting';
    }
  } else if (game.phase === 'fighting') {
    game.stageTime += dtReal;
    game.runTime += dtReal;
    processPlayerInput();
    ai.update(dt, boss, player, lvl, {
      elapsed: game.elapsed,
      onHop: (b, awayDir) => {
        particles.spawnDust(b.x, WORLD.groundY, -awayDir, 5, 1.0);
        sound.playDash();
      },
    });
  } else if (game.phase === 'executing') {
    game.phaseTimer -= dtReal;
    if (game.execPendingKill) {
      game.execKillTimer -= dtReal;
      if (game.execKillTimer <= 0) {
        game.execPendingKill = false;
        completeExecutionKill();
      }
    }
    if (game.phaseTimer <= 0) {
      const clearLvl = currentLevel();
      ui.clearTitle.textContent = game.levelIndex === LEVELS.length - 1 ? '墨刃绝世' : '一击决胜';
      ui.clearSub.textContent = clearLvl.clearNote;
      ui.stageClearBanner.classList.remove('hidden');
      sound.playGong();
      game.phase = 'clear';
      game.phaseTimer = 1.65;
      game.cam.targetZoom = 1.0;
    }
  } else if (game.phase === 'clear') {
    game.phaseTimer -= dtReal;
    if (game.phaseTimer <= 0) {
      ui.stageClearBanner.classList.add('hidden');
      if (game.levelIndex < LEVELS.length - 1) {
        startGame(game.levelIndex + 1, true);
      } else {
        showVictoryOverlay();
      }
    }
  }

  // 更新角色物理与布料
  player.update(dt, lvl.atmosphere.windBase);
  boss.update(dt, lvl.atmosphere.windBase);

  // 防止角色完全穿透重叠（瞬步或处决冲刺除外）
  if (player.isAlive() && boss.isAlive() && player.state !== 'dash' && player.state !== 'execute_dash') {
    const gap = boss.x - player.x;
    const minGap = 62;
    if (Math.abs(gap) < minGap) {
      const push = (minGap - Math.abs(gap)) * 0.5;
      const sign = gap >= 0 ? 1 : -1;
      player.x = clamp(player.x - sign * push, WORLD.leftBound, WORLD.rightBound);
      boss.x = clamp(boss.x + sign * push, WORLD.leftBound, WORLD.rightBound);
    }
  }

  // 杀意闪光音效 & 飞白刀弧触发 & 攻击命中判定
  for (const f of [player, boss]) {
    if (f.state === 'attack' && f.attack) {
      if (f.attackPhase === 'windup' && f.attack.glint && !f.glintFired && f.stateTime >= f.attack.windup * 0.25) {
        f.glintFired = true;
        if (!f.isPlayer) sound.playGlint();
      }
      if (f.attackPhase === 'active') {
        if (!f.attackArcSpawned) {
          f.attackArcSpawned = true;
          spawnAttackArc(f);
          if (!f.isPlayer) sound.playWhoosh(f.attack.iaido ? 'iaido' : f.attack.heavy ? 'heavy' : 'light');
        }
        if (!f.attackHitApplied && game.phase === 'fighting') {
          handleAttackHit(f, f.isPlayer ? boss : player);
        }
      }
    }
  }

  // 残影生成（瞬步 / 居合 / 处决）
  game.afterimageTimer -= dtReal;
  if (game.afterimageTimer <= 0) {
    const needPlayerGhost = player.state === 'dash' || player.state === 'execute_dash' || (player.state === 'attack' && player.attack?.iaido && player.attackPhase === 'active');
    const needBossGhost = boss.state === 'hop' || (boss.state === 'attack' && boss.attack?.iaido && boss.attackPhase === 'active');
    if (needPlayerGhost && player.lastPose) {
      particles.spawnAfterimage({ archetype: player.archetype, pose: player.lastPose, facing: player.facing, isPlayer: true });
      game.afterimageTimer = 0.036;
    } else if (needBossGhost && boss.lastPose) {
      particles.spawnAfterimage({ archetype: boss.archetype, pose: boss.lastPose, facing: boss.facing, isPlayer: false });
      game.afterimageTimer = 0.04;
    }
  }

  particles.update(dt, lvl.atmosphere, (x, r, isCin, isStr) => {
    textures.stampInk(x, r, isCin, isStr);
  });

  updateCamera(dtReal);
  updateHud();
}

function updateCamera(dtReal) {
  const midX = (player.x + boss.x) * 0.5;
  const targetX = clamp(midX - WORLD.width * 0.5, -180, 180);
  game.cam.x = lerp(game.cam.x, targetX, 1 - Math.exp(-5.5 * dtReal));

  // 对峙自然拉回缩放
  if (game.phase !== 'executing') {
    const closeBonus = clamp((240 - Math.abs(boss.x - player.x)) / 180, 0, 1) * 0.025;
    game.cam.targetZoom = lerp(game.cam.targetZoom, 1 + closeBonus, 1 - Math.exp(-3.2 * dtReal));
  }
  game.cam.zoom = lerp(game.cam.zoom, game.cam.targetZoom, 1 - Math.exp(-6.5 * dtReal));

  if (game.cam.shakeMag > 0.2) {
    game.cam.shakeX = (Math.random() * 2 - 1 + game.cam.shakeDirX * 0.5) * game.cam.shakeMag;
    game.cam.shakeY = (Math.random() * 2 - 1 + game.cam.shakeDirY * 0.5) * game.cam.shakeMag * 0.7;
    game.cam.shakeMag *= Math.pow(0.0025, dtReal);
  } else {
    game.cam.shakeMag = 0;
    game.cam.shakeX = 0;
    game.cam.shakeY = 0;
  }
}

function onKeyDown(e) {
  sound.unlock();
  if (e.repeat && (e.code === 'KeyJ' || e.code === 'KeyK' || e.code === 'KeyL' || e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight')) {
    e.preventDefault();
    return;
  }
  keys.add(e.code);

  if (e.code === 'KeyM') {
    toggleMuteUI();
    return;
  }
  if (e.code === 'Enter' && game.phase === 'title') {
    startGame(0, false);
    return;
  }
  if (e.code === 'KeyR' && game.phase === 'defeat') {
    retryCurrentStage();
    return;
  }
  if (game.phase !== 'fighting' && game.phase !== 'intro') return;

  if (e.code === 'Space' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
    e.preventDefault();
  }
  if (e.code === 'KeyJ' || e.code === 'KeyE') {
    bufferAction('light');
  } else if (e.code === 'KeyK') {
    heavyHeld = true;
    heavyHeldBy = 'key';
    bufferAction('heavy');
  } else if (e.code === 'KeyL' || e.code === 'Space') {
    player.holdingGuard = true;
    bufferAction('parry');
  } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    bufferAction('dash');
  }
}

function onKeyUp(e) {
  keys.delete(e.code);
  if (e.code === 'KeyK' && heavyHeldBy === 'key') {
    heavyHeld = false;
    heavyHeldBy = null;
  }
  if (e.code === 'KeyL' || e.code === 'Space') {
    if (!keys.has('KeyL') && !keys.has('Space')) {
      player.holdingGuard = false;
    }
  }
}

function onMouseDown(e) {
  if (e.target !== ui.canvas) return;
  sound.unlock();
  if (game.phase !== 'fighting' && game.phase !== 'intro') return;
  if (e.button === 0) {
    bufferAction('light');
  } else if (e.button === 2) {
    e.preventDefault();
    heavyHeld = true;
    heavyHeldBy = 'mouse';
    bufferAction('heavy');
  }
}

function onMouseUp(e) {
  if (e.button === 2 && heavyHeldBy === 'mouse') {
    heavyHeld = false;
    heavyHeldBy = null;
  }
}

function toggleMuteUI() {
  sound.unlock();
  const muted = sound.toggleMute();
  ui.muteBtn.classList.toggle('muted', muted);
  ui.muteBtn.querySelector('.seal-char').textContent = muted ? '静' : '音';
}

// 事件绑定
window.addEventListener('resize', () => renderer.resize());
window.addEventListener('keydown', onKeyDown);
window.addEventListener('keyup', onKeyUp);
window.addEventListener('blur', () => {
  keys.clear();
  heavyHeld = false;
  player.holdingGuard = false;
});
ui.canvas.addEventListener('mousedown', onMouseDown);
window.addEventListener('mouseup', onMouseUp);
ui.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

ui.muteBtn.addEventListener('click', toggleMuteUI);
ui.startBtn.addEventListener('click', () => startGame(0, false));
ui.retryStageBtn.addEventListener('click', retryCurrentStage);
ui.defeatMenuBtn.addEventListener('click', showTitle);
ui.playAgainBtn.addEventListener('click', () => startGame(0, false));
ui.vicMenuBtn.addEventListener('click', showTitle);

// 初始化标题活态场景
showTitle();

let lastTs = performance.now();
function frame(ts) {
  const dt = (ts - lastTs) / 1000;
  lastTs = ts;
  step(dt);
  renderer.render({
    level: currentLevel(),
    player,
    boss,
    particles,
    cam: game.cam,
    time: game.elapsed,
    flashMode: game.flashMode,
    flashAlpha: game.flashAlpha,
    execCutLine: game.execCutLine,
    isTitle: game.phase === 'title',
  });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
