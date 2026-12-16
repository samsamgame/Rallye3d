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
let raceStarted = true;

function resetRace() {
  elapsed = 0;
  playerZ = 7;
  playerOffset = 0;
  playerSpeed = 0;
  raceOver = false;
  raceStarted = true;
  rivalAI.reset(-9, -1.8);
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
  resultTextEl.textContent = won ? 'Vous franchissez la ligne en tête.' : 'Votre adversaire a pris la première place.';
  resultEl.hidden = false;
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.04);

  if (!raceOver && raceStarted) {
    elapsed += dt;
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
    if (offRoad) playerSpeed = Math.max(0, playerSpeed - 11 * dt);

    const playerHeading = road.headingAt(playerZ) - steer * 0.075 - playerOffset * 0.018;
    playerCar.setPose(playerX, road.heightAt(playerZ), playerZ, playerHeading, playerSpeed * dt);
    opponent.setPose(rivalAI.x, road.heightAt(rivalAI.z), rivalAI.z, road.headingAt(rivalAI.z), rivalAI.speed * dt);

    if (playerZ <= -TRACK_LENGTH) finishRace(playerZ < rivalAI.z);
    else if (rivalAI.z <= -TRACK_LENGTH) finishRace(false);

    speedEl.textContent = `${Math.round(playerSpeed * 3.6)} km/h`;
    positionEl.textContent = playerZ < rivalAI.z ? '1er / 2' : '2e / 2';
    timeEl.textContent = `${elapsed.toFixed(1)} s`;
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
