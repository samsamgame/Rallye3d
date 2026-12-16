import * as THREE from 'three';
import { InputTouch } from './core/InputTouch.js';
import { MountainRoad } from './world/MountainRoad.js';
import { getTrackConfig, getCarConfig } from './world/TrackConfigs.js';
import { RallyCar } from './entities/RallyCar.js';
import { OpponentAI } from './entities/OpponentAI.js';
import { RallyPhysics } from './physics/RallyPhysics.js';
import { EngineAudio } from './audio/EngineAudio.js';
import { DriftParticles } from './fx/DriftParticles.js';
import { RaceMenu } from './ui/RaceMenu.js';
import { PaceNotes } from './ui/PaceNotes.js';

const canvas = document.getElementById('game-canvas');
const speedEl = document.getElementById('speed-display');
const positionEl = document.getElementById('position-display');
const timeEl = document.getElementById('time-display');
const resultEl = document.getElementById('race-result');
const resultMedalEl = document.getElementById('result-medal');
const resultTitleEl = document.getElementById('result-title');
const resultTextEl = document.getElementById('result-text');
const metricTimeEl = document.getElementById('metric-time');
const metricSpeedEl = document.getElementById('metric-speed');
const metricDriftEl = document.getElementById('metric-drift');
const metricBestEl = document.getElementById('metric-best');
const unlockBannerEl = document.getElementById('unlock-banner');
const restartButton = document.getElementById('restart-button');
const countdownEl = document.getElementById('countdown');
const statusEl = document.getElementById('race-status');
const playerProgressEl = document.getElementById('progress-player');
const rivalProgressEl = document.getElementById('progress-rival');
const brandTitleEl = document.querySelector('.race-brand strong');
const brandEyebrowEl = document.querySelector('.race-brand .eyebrow');
const hintEl = document.getElementById('race-hint');

const comboHudEl = document.getElementById('combo-hud');
const comboMultEl = document.getElementById('combo-multiplier');
const comboPtsEl = document.getElementById('combo-points');
const nitroBtnEl = document.getElementById('btn-nitro');
const nitroFillEl = document.getElementById('nitro-fill');
const floatingPopupsEl = document.getElementById('floating-popups');

const muteBtnEl = document.getElementById('btn-mute');
const pauseBtnEl = document.getElementById('btn-pause');
const pauseOverlayEl = document.getElementById('pause-overlay');
const resumeButton = document.getElementById('resume-button');
const pauseRestartButton = document.getElementById('pause-restart-button');

const input = new InputTouch();
const audio = new EngineAudio();
const paceNotes = new PaceNotes();

let activeTrack = getTrackConfig(localStorage.getItem('rallye3d-track') || 'tourmalet');
let activeCar = getCarConfig(localStorage.getItem('rallye3d-car') || 'alpine-red');
let autoThrottlePref = localStorage.getItem('rallye3d-auto-throttle') === '1';
let savedMuted = localStorage.getItem('rallye3d-muted') === '1';

input.setAutoThrottle(autoThrottlePref);
audio.setMuted(savedMuted);
if (muteBtnEl) muteBtnEl.textContent = savedMuted ? '🔇' : '🔊';

const scene = new THREE.Scene();
scene.background = new THREE.Color(activeTrack.skyColor);
scene.fog = new THREE.Fog(activeTrack.fogColor, activeTrack.fogNear, activeTrack.fogFar);

const BASE_FOV = 62;
const camera = new THREE.PerspectiveCamera(BASE_FOV, window.innerWidth / window.innerHeight, 0.1, 500);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const hemiLight = new THREE.HemisphereLight(activeTrack.hemiSky, activeTrack.hemiGround, activeTrack.hemiIntensity);
scene.add(hemiLight);

const sun = new THREE.DirectionalLight(activeTrack.sunColor, activeTrack.sunIntensity);
sun.position.set(-35, 70, 35);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -35;
sun.shadow.camera.right = 35;
sun.shadow.camera.top = 45;
sun.shadow.camera.bottom = -45;
sun.shadow.camera.far = 150;
scene.add(sun);

const road = new MountainRoad(scene, activeTrack);
const playerCar = new RallyCar(scene, { ...activeCar, enableSpotLight: true });
const opponent = new RallyCar(scene, { color: 0x1767ad, accent: 0xf2bd3d, number: '12' });
const rivalAI = new OpponentAI({ startZ: -9, laneOffset: -1.8 });
const physics = new RallyPhysics({
  startZ: 7,
  maxSpeed: activeCar.maxSpeed,
  accelRate: activeCar.accelRate,
  brakeRate: activeCar.brakeRate,
  gripMultiplier: activeTrack.gripMultiplier,
});
const particles = new DriftParticles(scene);

const clock = new THREE.Clock();
let totalTime = 0;
let elapsed = 0;
let raceOver = false;
let menuPaused = false;
let manualPaused = false;
const COUNTDOWN_SECONDS = 3;
let countdown = COUNTDOWN_SECONDS;
let lastBeepSecond = COUNTDOWN_SECONDS + 1;
let raceStarted = false;
let goDisplay = 0;
let statusFlashTimer = 0;
let shakeIntensity = 0;
let hitStopTimer = 0;
let currentSpeed = 0;

function spawnPopup(text, variant = '') {
  if (!floatingPopupsEl) return;
  const el = document.createElement('div');
  el.className = `float-popup ${variant}`.trim();
  el.textContent = text;
  floatingPopupsEl.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

function vibrate(ms = 14) {
  try { navigator.vibrate?.(ms); } catch {}
}

function updateHintBanner() {
  if (!hintEl) return;
  hintEl.textContent = autoThrottlePref
    ? 'Mode 1 pouce : Glissez sur l’écran pour tourner · Double-tap pour Nitro'
    : 'Glissez sur l’écran ou utilisez ◀ ▶ · ▲ pour accélérer · Espace pour freiner';
}

export function applySelection({ trackId, carId, autoThrottle, voiceEnabled } = {}) {
  if (trackId) {
    activeTrack = getTrackConfig(trackId);
    try { localStorage.setItem('rallye3d-track', activeTrack.id); } catch {}
  }
  if (carId) {
    activeCar = getCarConfig(carId);
    try { localStorage.setItem('rallye3d-car', activeCar.id); } catch {}
  }
  if (typeof autoThrottle === 'boolean') {
    autoThrottlePref = autoThrottle;
    input.setAutoThrottle(autoThrottlePref);
    try { localStorage.setItem('rallye3d-auto-throttle', autoThrottlePref ? '1' : '0'); } catch {}
  }
  if (typeof voiceEnabled === 'boolean') {
    paceNotes.setVoiceEnabled(voiceEnabled);
  }

  scene.background.setHex(activeTrack.skyColor);
  scene.fog.color.setHex(activeTrack.fogColor);
  scene.fog.near = activeTrack.fogNear;
  scene.fog.far = activeTrack.fogFar;
  hemiLight.color.setHex(activeTrack.hemiSky);
  hemiLight.groundColor.setHex(activeTrack.hemiGround);
  hemiLight.intensity = activeTrack.hemiIntensity;
  sun.color.setHex(activeTrack.sunColor);
  sun.intensity = activeTrack.sunIntensity;

  road.build(activeTrack);
  playerCar.setLivery(activeCar);
  playerCar.setNightMode(activeTrack.isNight);
  opponent.setNightMode(activeTrack.isNight);

  physics.maxSpeed = activeCar.maxSpeed;
  physics.accelRate = activeCar.accelRate;
  physics.brakeRate = activeCar.brakeRate;
  physics.gripMultiplier = activeTrack.gripMultiplier;

  if (brandEyebrowEl) brandEyebrowEl.textContent = activeTrack.subtitle.toUpperCase();
  if (brandTitleEl) brandTitleEl.textContent = activeTrack.name;
  updateHintBanner();

  resetRace();
}

const menu = new RaceMenu({
  initialTrackId: activeTrack.id,
  initialCarId: activeCar.id,
  initialAutoThrottle: autoThrottlePref,
  initialVoice: paceNotes.voiceEnabled,
  onApply: (selection) => applySelection(selection),
  onOpenChange: (isOpen) => {
    menuPaused = isOpen;
    if (isOpen) {
      audio.update({ active: false });
      paceNotes.update(0, { active: false });
    }
  },
});

function setManualPause(paused) {
  if (raceOver || menuPaused) return;
  manualPaused = Boolean(paused);
  if (pauseOverlayEl) pauseOverlayEl.hidden = !manualPaused;
  if (manualPaused) {
    audio.update({ active: false });
    paceNotes.update(0, { active: false });
  }
}

muteBtnEl?.addEventListener('click', () => {
  const muted = audio.toggleMute();
  muteBtnEl.textContent = muted ? '🔇' : '🔊';
  try { localStorage.setItem('rallye3d-muted', muted ? '1' : '0'); } catch {}
});

pauseBtnEl?.addEventListener('click', () => setManualPause(!manualPaused));
resumeButton?.addEventListener('click', () => setManualPause(false));
pauseRestartButton?.addEventListener('click', () => {
  setManualPause(false);
  resetRace();
});

nitroBtnEl?.addEventListener('click', () => {
  input.triggerNitroPulse();
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
    setManualPause(!manualPaused);
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && raceStarted && !raceOver && !menuPaused) {
    setManualPause(true);
  }
});

function resetRace() {
  elapsed = 0;
  raceOver = false;
  manualPaused = false;
  if (pauseOverlayEl) pauseOverlayEl.hidden = true;
  countdown = COUNTDOWN_SECONDS;
  lastBeepSecond = COUNTDOWN_SECONDS + 1;
  raceStarted = false;
  goDisplay = 0;
  statusFlashTimer = 0;
  shakeIntensity = 0;
  hitStopTimer = 0;
  currentSpeed = 0;
  countdownEl.textContent = '3';
  statusEl.textContent = '';
  playerProgressEl.style.left = '0%';
  rivalProgressEl.style.left = '0%';
  if (comboMultEl) comboMultEl.textContent = 'x1';
  if (comboPtsEl) comboPtsEl.textContent = '0 PTS';
  if (nitroFillEl) nitroFillEl.style.width = '0%';
  if (nitroBtnEl) {
    nitroBtnEl.textContent = '⚡ NITRO 0%';
    nitroBtnEl.className = 'nitro-pill';
  }
  comboHudEl?.classList.remove('drifting', 'nitro-active');

  physics.reset(7);
  particles.reset();
  paceNotes.reset();
  rivalAI.baseSpeed = activeTrack.rivalSpeed;
  rivalAI.reset(-9, -1.8);
  rivalAI.x = road.centerAt(-9) - 1.8;
  rivalAI.heading = road.headingAt(-9);
  resultEl.hidden = true;
  playerCar.setPose(road.centerAt(7), road.heightAt(7), 7, road.headingAt(7), 0, 0, 0, 0);
  playerCar.setEffects({ braking: false, nitro: false });
  opponent.setPose(road.centerAt(-9) - 1.8, road.heightAt(-9), -9, road.headingAt(-9), 0, 0, 0, 0);
}

restartButton.addEventListener('click', resetRace);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
});

function finishRace(won) {
  raceOver = true;
  audio.update({ active: false });
  paceNotes.update(0, { active: false });

  const time = elapsed.toFixed(1);
  const maxKmh = Math.round(physics.maxSpeedReached * 3.6);
  const driftPts = Math.round(physics.driftScore);
  const storageKey = `rallye3d-best-${activeTrack.id}`;

  let bestText = '--';
  let isNewRecord = false;
  let newlyUnlockedCar = null;

  try {
    const prevWins = Number(localStorage.getItem('rallye3d-wins') || 0);
    if (won) {
      const nextWins = prevWins + 1;
      localStorage.setItem('rallye3d-wins', String(nextWins));
      if (prevWins === 0 && nextWins >= 1) {
        newlyUnlockedCar = 'TURBO S4 86 (Groupe B)';
      }
    }

    const previous = Number(localStorage.getItem(storageKey));
    if (!previous || elapsed < previous) {
      localStorage.setItem(storageKey, elapsed.toFixed(3));
      bestText = `${time} s (NOUVEAU)`;
      isNewRecord = true;
    } else {
      bestText = `${previous.toFixed(1)} s`;
    }
  } catch {}

  const medalLabel = elapsed <= activeTrack.goldTime
    ? '🥇 MÉDAILLE D’OR'
    : (elapsed <= activeTrack.silverTime ? '🥈 MÉDAILLE D’ARGENT' : '🥉 SPÉCIALE TERMINÉE');

  if (resultMedalEl) resultMedalEl.textContent = medalLabel;
  resultTitleEl.textContent = won ? 'Victoire !' : 'Course terminée';
  resultTextEl.textContent = won
    ? `Vous domptez le ${activeTrack.name} en ${time} s${isNewRecord ? ' — Nouveau record absolu !' : '.'}`
    : `Votre rival s'impose de justesse en ${time} s. Retentez votre chance !`;

  if (metricTimeEl) metricTimeEl.textContent = `${time} s`;
  if (metricSpeedEl) metricSpeedEl.textContent = `${maxKmh} km/h`;
  if (metricDriftEl) metricDriftEl.textContent = `${driftPts} pts`;
  if (metricBestEl) metricBestEl.textContent = bestText;

  if (unlockBannerEl) {
    if (newlyUnlockedCar) {
      unlockBannerEl.hidden = false;
      unlockBannerEl.textContent = `🔓 Voiture débloquée au Garage : ${newlyUnlockedCar} !`;
    } else {
      unlockBannerEl.hidden = true;
    }
  }

  vibrate(won ? 35 : 18);
  resultEl.hidden = false;
}

function animate() {
  requestAnimationFrame(animate);
  const realDt = clock.getDelta();
  const dt = Math.min(realDt, 0.05);
  totalTime += dt;

  if (menuPaused || manualPaused) {
    renderer.render(scene, camera);
    return;
  }

  if (hitStopTimer > 0) {
    hitStopTimer = Math.max(0, hitStopTimer - realDt);
    renderer.render(scene, camera);
    return;
  }

  road.update(dt, playerCar.group.position.z);

  let raceJustStarted = false;

  if (!raceOver && !raceStarted) {
    countdown -= realDt;
    if (countdown > 0) {
      const sec = Math.ceil(countdown);
      countdownEl.textContent = `${sec}`;
      if (sec < lastBeepSecond) {
        lastBeepSecond = sec;
        audio.playBeep(false);
        vibrate(10);
      }
    } else {
      raceStarted = true;
      raceJustStarted = true;
      goDisplay = 0.75;
      countdownEl.textContent = 'PARTEZ !';
      audio.playBeep(true);
      vibrate(24);
    }
    audio.update({
      speed: 0,
      maxSpeed: physics.maxSpeed,
      throttle: input.state.throttle,
      active: true,
    });
    particles.update(dt, null);
    paceNotes.update(dt, { active: false });
  } else if (goDisplay > 0) {
    goDisplay -= realDt;
    if (goDisplay <= 0) countdownEl.textContent = '';
  }

  let activeNitro = false;

  if (!raceOver && raceStarted) {
    if (!raceJustStarted) elapsed += realDt;
    rivalAI.update(dt, road, physics.z);

    const frameInput = {
      ...input.state,
      nitro: input.consumeNitroPulse(),
    };
    const state = physics.update(dt, frameInput, road, rivalAI);
    currentSpeed = state.speed;
    activeNitro = state.isNitro;

    if (state.events.nitroStarted) {
      spawnPopup('⚡ NITRO OVERDRIVE !', 'cyan');
      audio.playNitroBoost();
      shakeIntensity = Math.max(shakeIntensity, 0.22);
      vibrate(25);
    }
    if (state.events.comboUp) {
      spawnPopup(`ENCHAÎNEMENT DRIFT x${state.comboMultiplier} !`);
      audio.playComboChime(state.comboMultiplier);
      vibrate(12);
    }
    if (state.events.apexBonus) {
      spawnPopup(`RASAGE CORDE +${250 * state.comboMultiplier}`, 'green');
      audio.playComboChime(state.comboMultiplier + 1);
      vibrate(14);
    }

    statusFlashTimer = Math.max(0, statusFlashTimer - realDt);
    if (state.hitRival) {
      statusEl.textContent = 'CONTACT ADVERSAIRE';
      statusFlashTimer = 0.85;
      shakeIntensity = Math.max(shakeIntensity, 0.38);
      hitStopTimer = 0.032;
      audio.playImpact(false);
      vibrate(28);
    } else if (state.hitRail) {
      statusEl.textContent = 'GLISSIÈRE !';
      statusFlashTimer = 0.75;
      shakeIntensity = Math.max(shakeIntensity, 0.32);
      hitStopTimer = 0.028;
      audio.playImpact(true);
      vibrate(22);
    } else if (statusFlashTimer === 0) {
      if (state.isNitro) {
        statusEl.textContent = '⚡ NITRO OVERDRIVE ACTIF';
      } else if (state.offRoad) {
        statusEl.textContent = activeTrack.isSnow ? 'NEIGE PROFONDE · ADHÉRENCE RÉDUITE' : 'HORS-PISTE · ADHÉRENCE RÉDUITE';
      } else if (state.isDrifting) {
        statusEl.textContent = `DÉRAPAGE CONTRÔLÉ · COMBO x${state.comboMultiplier}`;
      } else {
        statusEl.textContent = '';
      }
    }

    if (state.offRoad && state.speed > 6) {
      shakeIntensity = Math.max(shakeIntensity, 0.08 * (state.speed / physics.maxSpeed));
    }

    // Update Combo & Nitro HUD
    if (comboMultEl) comboMultEl.textContent = `x${state.comboMultiplier}`;
    if (comboPtsEl) comboPtsEl.textContent = `${state.driftScore} PTS`;
    const pct = state.isNitro ? Math.round((state.nitroTimer / 2.6) * 100) : Math.round(state.nitroCharge);
    if (nitroFillEl) nitroFillEl.style.width = `${THREE.MathUtils.clamp(pct, 0, 100)}%`;
    if (nitroBtnEl) {
      if (state.isNitro) {
        nitroBtnEl.textContent = '⚡ ACTIF';
        nitroBtnEl.className = 'nitro-pill active';
      } else if (state.nitroCharge >= 50) {
        nitroBtnEl.textContent = `⚡ PRÊT ${pct}%`;
        nitroBtnEl.className = 'nitro-pill ready';
      } else {
        nitroBtnEl.textContent = `⚡ NITRO ${pct}%`;
        nitroBtnEl.className = 'nitro-pill';
      }
    }
    comboHudEl?.classList.toggle('drifting', state.isDrifting && !state.offRoad);
    comboHudEl?.classList.toggle('nitro-active', state.isNitro);

    audio.update({
      speed: state.speed,
      maxSpeed: physics.maxSpeed,
      throttle: input.state.throttle,
      isDrifting: state.isDrifting,
      driftIntensity: state.driftIntensity,
      offRoad: state.offRoad,
      isNitro: state.isNitro,
      isIce: activeTrack.isSnow,
      active: true,
    });

    particles.update(dt, { ...state, isSnow: activeTrack.isSnow });
    paceNotes.update(dt, { z: state.z, speed: state.speed, road, active: true });

    playerCar.setPose(state.x, state.y, state.z, state.heading, state.speed * dt, state.roll, state.pitch, state.steerAngle);
    playerCar.setEffects({ braking: input.state.brake, nitro: state.isNitro, time: totalTime });

    opponent.setPose(rivalAI.x, road.heightAt(rivalAI.z), rivalAI.z, rivalAI.heading, rivalAI.speed * dt, rivalAI.roll, 0, rivalAI.steerAngle);

    if (state.z <= -road.length) finishRace(state.z < rivalAI.z);
    else if (rivalAI.z <= -road.length) finishRace(false);

    speedEl.textContent = `${Math.round(state.speed * 3.6)} km/h`;
    positionEl.textContent = state.z < rivalAI.z ? '1er / 2' : '2e / 2';
    timeEl.textContent = `${elapsed.toFixed(1)} s`;

    const playerProgress = THREE.MathUtils.clamp((7 - state.z) / (road.length + 7), 0, 1);
    const rivalProgress = THREE.MathUtils.clamp((-9 - rivalAI.z) / (road.length - 9), 0, 1);
    playerProgressEl.style.left = `${playerProgress * 100}%`;
    rivalProgressEl.style.left = `${rivalProgress * 100}%`;
  } else if (raceOver) {
    currentSpeed *= Math.max(0, 1 - 2.5 * dt);
    playerCar.setEffects({ braking: true, nitro: false, time: totalTime });
    particles.update(dt, null);
  }

  // Dynamic speed + Nitro FOV & damped micro-shake
  const speedRatio = THREE.MathUtils.clamp(currentSpeed / physics.maxSpeed, 0, 1.2);
  const targetFov = BASE_FOV + speedRatio * 12 + (activeNitro ? 6 : 0);
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov += (targetFov - camera.fov) * Math.min(1, 5.5 * dt);
    camera.updateProjectionMatrix();
  }

  shakeIntensity = Math.max(0, shakeIntensity - 1.5 * dt);
  const shakeX = (Math.random() - 0.5) * shakeIntensity;
  const shakeY = (Math.random() - 0.5) * shakeIntensity * 0.75;

  const carPosition = playerCar.group.position;
  const heading = playerCar.group.rotation.y;
  const desiredCamera = new THREE.Vector3(0, 5.1, 11.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), heading);
  camera.position.lerp(carPosition.clone().add(desiredCamera), 1 - Math.exp(-3.8 * dt));
  camera.position.x += shakeX;
  camera.position.y += shakeY;
  camera.lookAt(carPosition.x + shakeX * 0.5, carPosition.y + 1.05, carPosition.z - 7.5);
  renderer.render(scene, camera);
}

applySelection();
animate();
