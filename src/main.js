import * as THREE from 'three';
import { InputTouch } from './core/InputTouch.js';
import { MountainRoad, TRACK_LENGTH } from './world/MountainRoad.js';
import { RallyCar } from './entities/RallyCar.js';
import { OpponentAI } from './entities/OpponentAI.js';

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
const input = new InputTouch();

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bc7dc);
scene.fog = new THREE.Fog(0x9bc7dc, 80, 330);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 500);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

scene.add(new THREE.HemisphereLight(0xe4f4ff, 0x546243, 2));
const sun = new THREE.DirectionalLight(0xffedcf, 3);
sun.position.set(-35, 70, 35);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -35;
sun.shadow.camera.right = 35;
sun.shadow.camera.top = 45;
sun.shadow.camera.bottom = -45;
sun.shadow.camera.far = 150;
scene.add(sun);

const road = new MountainRoad(scene);
const playerCar = new RallyCar(scene, { color: 0xd7352a, number: '07' });
const opponent = new RallyCar(scene, { color: 0x1767ad, accent: 0xf2bd3d, number: '12' });
const rivalAI = new OpponentAI({ startZ: -9, laneOffset: -1.8 });

const clock = new THREE.Clock();
let elapsed = 0;
let playerZ = 7;
let playerOffset = 0;
let playerSpeed = 0;
let raceOver = false;
const COUNTDOWN_SECONDS = 3;
let countdown = COUNTDOWN_SECONDS;
let raceStarted = false;
let collisionCooldown = 0;
let goDisplay = 0;

function resetRace() {
  elapsed = 0;
  playerZ = 7;
  playerOffset = 0;
  playerSpeed = 0;
  raceOver = false;
  countdown = COUNTDOWN_SECONDS;
  raceStarted = false;
  collisionCooldown = 0;
  goDisplay = 0;
  countdownEl.textContent = '3';
  statusEl.textContent = '';
  playerProgressEl.style.left = '0%';
  rivalProgressEl.style.left = '0%';
  rivalAI.reset(-9, -1.8);
  rivalAI.x = road.centerAt(-9) - 1.8;
  rivalAI.heading = road.headingAt(-9);
  resultEl.hidden = true;
  playerCar.setPose(road.centerAt(playerZ), road.heightAt(playerZ), playerZ, road.headingAt(playerZ), 0);
  opponent.setPose(road.centerAt(-9) - 1.8, road.heightAt(-9), -9, road.headingAt(-9), 0);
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
  resultTitleEl.textContent = won ? 'Victoire !' : 'Course terminée';
  const time = elapsed.toFixed(1);
  let bestText = '';
  try {
    const previous = Number(localStorage.getItem('rallye3d-best-time'));
    if (!previous || elapsed < previous) {
      localStorage.setItem('rallye3d-best-time', elapsed.toFixed(3));
      bestText = ` Nouveau record : ${time} s.`;
    } else {
      bestText = ` Meilleur temps : ${previous.toFixed(1)} s.`;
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
  let raceJustStarted = false;

  if (!raceOver && !raceStarted) {
    countdown -= realDt;
    if (countdown > 0) {
      countdownEl.textContent = `${Math.ceil(countdown)}`;
    } else {
      raceStarted = true;
      raceJustStarted = true;
      goDisplay = 0.7;
      countdownEl.textContent = 'PARTEZ !';
    }
  } else if (goDisplay > 0) {
    goDisplay -= realDt;
    if (goDisplay <= 0) countdownEl.textContent = '';
  }

  if (!raceOver && raceStarted) {
    if (!raceJustStarted) elapsed += realDt;
    const throttle = input.state.throttle ? 1 : 0;
    const brake = input.state.brake ? 1 : 0;
    const targetSpeed = throttle ? 42 : 0;
    playerSpeed += (targetSpeed - playerSpeed) * dt * (brake ? 6 : throttle ? 1.5 : 0.55);
    if (brake) playerSpeed = Math.max(0, playerSpeed - 27 * dt);

    const steer = (input.state.right ? 1 : 0) - (input.state.left ? 1 : 0);
    playerOffset += steer * dt * (2.5 + playerSpeed * 0.055);
    playerOffset *= Math.max(0, 1 - dt * 0.22);
    playerOffset = THREE.MathUtils.clamp(playerOffset, -8, 8);

    playerZ -= playerSpeed * dt;
    rivalAI.update(dt, road);
    const playerX = road.centerAt(playerZ) + playerOffset;
    const offRoad = Math.abs(playerOffset) > 5.2;
    if (offRoad) {
      playerSpeed = Math.max(0, playerSpeed - 11 * dt);
      statusEl.textContent = 'HORS-PISTE · ADHÉRENCE RÉDUITE';
    } else {
      statusEl.textContent = '';
    }

    collisionCooldown = Math.max(0, collisionCooldown - realDt);
    const longitudinalGap = Math.abs(playerZ - rivalAI.z);
    const lateralGap = Math.abs(playerX - rivalAI.x);
    if (collisionCooldown === 0 && longitudinalGap < 2.05 && lateralGap < 1.55) {
      playerSpeed = Math.min(playerSpeed, 12);
      rivalAI.speed = Math.max(25, rivalAI.speed - 4);
      playerOffset += playerX <= rivalAI.x ? -0.8 : 0.8;
      collisionCooldown = 1.1;
      statusEl.textContent = 'CONTACT';
    }

    const playerHeading = road.headingAt(playerZ) - steer * 0.075 - playerOffset * 0.018;
    playerCar.setPose(playerX, road.heightAt(playerZ), playerZ, playerHeading, playerSpeed * dt);
    opponent.setPose(rivalAI.x, road.heightAt(rivalAI.z), rivalAI.z, rivalAI.heading, rivalAI.speed * dt);

    if (playerZ <= -TRACK_LENGTH) finishRace(playerZ < rivalAI.z);
    else if (rivalAI.z <= -TRACK_LENGTH) finishRace(false);

    speedEl.textContent = `${Math.round(playerSpeed * 3.6)} km/h`;
    positionEl.textContent = playerZ < rivalAI.z ? '1er / 2' : '2e / 2';
    timeEl.textContent = `${elapsed.toFixed(1)} s`;

    const playerProgress = THREE.MathUtils.clamp((7 - playerZ) / (TRACK_LENGTH + 7), 0, 1);
    const rivalProgress = THREE.MathUtils.clamp((-9 - rivalAI.z) / (TRACK_LENGTH - 9), 0, 1);
    playerProgressEl.style.left = `${playerProgress * 100}%`;
    rivalProgressEl.style.left = `${rivalProgress * 100}%`;
  }

  const carPosition = playerCar.group.position;
  const heading = playerCar.group.rotation.y;
  const desiredCamera = new THREE.Vector3(0, 5.2, 11.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), heading);
  camera.position.lerp(carPosition.clone().add(desiredCamera), 1 - Math.exp(-3.5 * dt));
  camera.lookAt(carPosition.x, carPosition.y + 1.05, carPosition.z - 7);
  renderer.render(scene, camera);
}

resetRace();
animate();
