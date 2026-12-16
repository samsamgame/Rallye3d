import * as THREE from 'three';
import { InputTouch } from './core/InputTouch.js';

const canvas = document.getElementById('game-canvas');
const speedEl = document.getElementById('speed-display');
const input = new InputTouch();

// Scène & Rendu
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.FogExp2(0x87ceeb, 0.008);

const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 300);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

// Lumières (soleil de montagne)
scene.add(new THREE.HemisphereLight(0xffffff, 0x3b4d3b, 0.9));
const sun = new THREE.DirectionalLight(0xfff5e4, 1.2);
sun.position.set(30, 60, 20);
scene.add(sun);

// Route provisoire + repères (sera remplacé par src/world/MountainRoad.js)
const road = new THREE.Mesh(
  new THREE.PlaneGeometry(10, 2000),
  new THREE.MeshStandardMaterial({ color: 0x333842 })
);
road.rotation.x = -Math.PI / 2;
scene.add(road);

// Voiture provisoire (sera remplacé par src/entities/RallyCar.js)
const car = new THREE.Mesh(
  new THREE.BoxGeometry(1.6, 0.8, 3.2),
  new THREE.MeshStandardMaterial({ color: 0xe11d48 })
);
car.position.y = 0.5;
scene.add(car);

let speed = 0;
let heading = 0;
const clock = new THREE.Clock();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  const targetSpeed = input.state.brake ? 8 : 34;
  speed += (targetSpeed - speed) * dt * 2.5;

  const steer = (input.state.left ? 1 : 0) - (input.state.right ? 1 : 0);
  heading += steer * 1.8 * dt;

  car.rotation.y = heading;
  car.position.x -= Math.sin(heading) * speed * dt;
  car.position.z -= Math.cos(heading) * speed * dt;

  const camOffset = new THREE.Vector3(0, 3.2, 7.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), heading);
  camera.position.lerp(car.position.clone().add(camOffset), 0.15);
  camera.lookAt(car.position.x, car.position.y + 0.8, car.position.z - 6);

  speedEl.textContent = `${Math.round(speed * 3.6)} km/h`;
  renderer.render(scene, camera);
}

animate();
