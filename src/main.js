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
const resultTitleEl = document.getElementById('result-title');
const resultTextEl = document.getElementById('result-text');
const restartButton = document.getElementById('restart-button');
const countdownEl = document.getElementById('countdown');
const statusEl = document.getElementById('race-status');
const playerProgressEl = document.getElementById('progress-player');
const rivalProgressEl = document.getElementById('progress-rival');
const brandTitleEl = document.querySelector('.race-brand strong');
const brandEyebrowEl = document.querySelector('.race-brand .eyebrow');

const input = new InputTouch();
const audio = new EngineAudio();
const paceNotes = new PaceNotes();

let activeTrack = getTrackConfig(localStorage.getItem('rallye3d-track') || 'tourmalet');
let activeCar = getCarConfig(localStorage.getItem('rallye3d-car') || 'alpine-red');
let autoThrottlePref = localStorage.getItem('rallye3d-auto-throttle') === '1';
input.setAutoThrottle(autoThrottlePref);

const scene = new THREE.Scene();
scene.background = new THREE.Color(activeTrack.skyColor);
scene.fog = new THREE.Fog(activeTrack.fogColor, activeTrack.fogNear, activeTrack.fogFar);

const BASE_FOV = 62;
const camera = new THREE.PerspectiveCamera(BASE_FOV, window.innerWidth / window.innerHeight, 0.1, 500);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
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
const playerCar = new RallyCar(scene, activeCar);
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
let elapsed = 0;
let raceOver = false;
let menuPaused = false;
const COUNTDOWN_SECONDS = 3;
let countdown = COUNTDOWN_SECONDS;
let lastBeepSecond = COUNTDOWN_SECONDS + 1;
let raceStarted = false;
let goDisplay = 0;
let statusFlashTimer = 0;
let shakeIntensity = 0;
let currentSpeed = 0;

export function applySelection({ trackId, carId, autoThrottle } = {}) {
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

  resetRace();
}

const menu = new RaceMenu({
  initialTrackId: activeTrack.id,
  initialCarId: activeCar.id,
  initialAutoThrottle: autoThrottlePref,
  onApply: (selection) => applySelection(selection),
  onOpenChange: (isOpen) => {
    menuPaused = isOpen;
    if (isOpen) {
      audio.update({ active: false });
      paceNotes.update(0, { active: false });
    }
  },
});

function resetRace() {
  elapsed = 0;
  raceOver = false;
  countdown = COUNTDOWN_SECONDS;
  lastBeepSecond = COUNTDOWN_SECONDS + 1;
  raceStarted = false;
  goDisplay = 0;
  statusFlashTimer = 0;
  shakeIntensity = 0;
  currentSpeed = 0;
  countdownEl.textContent = '3';
  statusEl.textContent = '';
  playerProgressEl.style.left = '0%';
  rivalProgressEl.style.left = '0%';
  physics.reset(7);
  particles.reset();
  paceNotes.reset();
  rivalAI.reset(-9, -1.8);
  rivalAI.speed = activeTrack.rivalSpeed;
  rivalAI.x = road.centerAt(-9) - 1.8;
  rivalAI.heading = road.headingAt(-9);
  resultEl.hidden = true;
  playerCar.setPose(road.centerAt(7), road.heightAt(7), 7, road.headingAt(7), 0, 0);
  opponent.setPose(road.centerAt(-9) - 1.8, road.heightAt(-9), -9, road.headingAt(-9), 0, 0);
}

restartButton.addEventListener('click', resetRace);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
});

function finishRace(won) {
  raceOver = true;
  audio.update({ active: false });
  paceNotes.update(0, { active: false });
  resultTitleEl.textContent = won ? 'Victoire !' : 'Course terminée';
  const time = elapsed.toFixed(1);
  const storageKey = `rallye3d-best-${activeTrack.id}`;
  let bestText = '';
  try {
    const previous = Number(localStorage.getItem(storageKey));
    if (!previous || elapsed < previous) {
      localStorage.setItem(storageKey, elapsed.toFixed(3));
      bestText = ` Nouveau record (${activeTrack.name}) : ${time} s.`;
    } else {
      bestText = ` Record du col : ${previous.toFixed(1)} s.`;
    }
  } catch {
    bestText = '';
  }
  resultTextEl.textContent = won
    ? `Vous franchissez la ligne en tête en ${time} s.${bestText}`
    : `Votre adversaire a pris la première place en ${time} s.${bestText}`;
  resultEl.hidden = false;
}

function animate() {
  requestAnimationFrame(animate);
  const realDt = clock.getDelta();
  const dt = Math.min(realDt, 0.04);

  if (menuPaused) {
    renderer.render(scene, camera);
    return;
  }

  let raceJustStarted = false;

  if (!raceOver && !raceStarted) {
    countdown -= realDt;
    if (countdown > 0) {
      const sec = Math.ceil(countdown);
      countdownEl.textContent = `${sec}`;
      if (sec < lastBeepSecond) {
        lastBeepSecond = sec;
        audio.playBeep(false);
      }
    } else {
      raceStarted = true;
      raceJustStarted = true;
      goDisplay = 0.7;
      countdownEl.textContent = 'PARTEZ !';
      audio.playBeep(true);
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

  if (!raceOver && raceStarted) {
    if (!raceJustStarted) elapsed += realDt;
    rivalAI.update(dt, road);
    const state = physics.update(dt, input.state, road, rivalAI);
    currentSpeed = state.speed;

    statusFlashTimer = Math.max(0, statusFlashTimer - realDt);
    if (state.hitRival) {
      statusEl.textContent = 'CONTACT ADVERSAIRE';
      statusFlashTimer = 0.8;
      shakeIntensity = Math.max(shakeIntensity, 0.34);
      audio.playImpact(false);
    } else if (state.hitRail) {
      statusEl.textContent = 'GLISSIÈRE !';
      statusFlashTimer = 0.7;
      shakeIntensity = Math.max(shakeIntensity, 0.28);
      audio.playImpact(true);
    } else if (statusFlashTimer === 0) {
      if (state.offRoad) {
        statusEl.textContent = 'HORS-PISTE · ADHÉRENCE RÉDUITE';
      } else if (state.isDrifting) {
        statusEl.textContent = 'DÉRAPAGE CONTRÔLÉ';
      } else {
        statusEl.textContent = '';
      }
    }

    if (state.offRoad && state.speed > 6) {
      shakeIntensity = Math.max(shakeIntensity, 0.08 * (state.speed / physics.maxSpeed));
    }

    audio.update({
      speed: state.speed,
      maxSpeed: physics.maxSpeed,
      throttle: input.state.throttle,
      isDrifting: state.isDrifting,
      driftIntensity: state.driftIntensity,
      offRoad: state.offRoad,
      active: true,
    });

    particles.update(dt, state);
    paceNotes.update(dt, { z: state.z, speed: state.speed, road, active: true });

    playerCar.setPose(state.x, state.y, state.z, state.heading, state.speed * dt, state.roll);
    opponent.setPose(rivalAI.x, road.heightAt(rivalAI.z), rivalAI.z, rivalAI.heading, rivalAI.speed * dt, 0);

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
    particles.update(dt, null);
  }

  // Dynamic speed FOV + impact/gravel micro-shake
  const speedRatio = THREE.MathUtils.clamp(currentSpeed / physics.maxSpeed, 0, 1);
  const targetFov = BASE_FOV + speedRatio * 12;
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov += (targetFov - camera.fov) * Math.min(1, 5 * dt);
    camera.updateProjectionMatrix();
  }

  shakeIntensity = Math.max(0, shakeIntensity - 1.4 * dt);
  const shakeX = (Math.random() - 0.5) * shakeIntensity;
  const shakeY = (Math.random() - 0.5) * shakeIntensity * 0.75;

  const carPosition = playerCar.group.position;
  const heading = playerCar.group.rotation.y;
  const desiredCamera = new THREE.Vector3(0, 5.2, 11.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), heading);
  camera.position.lerp(carPosition.clone().add(desiredCamera), 1 - Math.exp(-3.5 * dt));
  camera.position.x += shakeX;
  camera.position.y += shakeY;
  camera.lookAt(carPosition.x + shakeX * 0.5, carPosition.y + 1.05, carPosition.z - 7);
  renderer.render(scene, camera);
}

applySelection();
animate();
