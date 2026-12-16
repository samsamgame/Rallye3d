import * as THREE from 'three';

const POOL_SIZE = 180;

export class DriftParticles {
  constructor(scene) {
    this.particles = [];
    this.cursor = 0;
    this.spawnAccum = 0;
    this.nitroAccum = 0;
    this.dummy = new THREE.Object3D();
    this.color = new THREE.Color();

    const geometry = new THREE.DodecahedronGeometry(0.18, 0);
    const material = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    });

    this.mesh = new THREE.InstancedMesh(geometry, material, POOL_SIZE);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    for (let i = 0; i < POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 1,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        scale: 1,
        grow: 1,
        gravity: 0,
      });
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, this.color.setHex(0xffffff));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    scene.add(this.mesh);
  }

  reset() {
    this.spawnAccum = 0;
    this.nitroAccum = 0;
    for (let i = 0; i < POOL_SIZE; i++) {
      this.particles[i].active = false;
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  _spawn(pos, vel, hexColor, maxLife, scale, grow, gravity = 0) {
    const idx = this.cursor;
    const p = this.particles[idx];
    this.cursor = (this.cursor + 1) % POOL_SIZE;

    p.active = true;
    p.life = 0;
    p.maxLife = maxLife;
    p.pos.copy(pos);
    p.vel.copy(vel);
    p.scale = scale;
    p.grow = grow;
    p.gravity = gravity;

    this.color.setHex(hexColor);
    this.mesh.setColorAt(idx, this.color);
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt, state) {
    if (state) {
      const { x, y, z, heading, speed, isDrifting, offRoad, hitRail, isNitro, isSnow } = state;
      const sin = Math.sin(heading);
      const cos = Math.cos(heading);

      const emitRearWheels = (hexColor, maxLife, scale, grow, gravity, spread) => {
        for (const side of [-0.92, 0.92]) {
          const wx = x + side * cos + 1.2 * sin;
          const wz = z - side * sin + 1.2 * cos;
          const pos = new THREE.Vector3(wx, y + 0.16, wz);
          const vel = new THREE.Vector3(
            (Math.random() - 0.5) * spread + sin * speed * 0.18,
            0.75 + Math.random() * 1.15,
            (Math.random() - 0.5) * spread + cos * speed * 0.18
          );
          this._spawn(pos, vel, hexColor, maxLife, scale, grow, gravity);
        }
      };

      if (offRoad && speed > 4) {
        this.spawnAccum += dt * (28 + speed * 0.65);
        const offRoadColor = isSnow ? 0xe6f2fa : 0x7c6344;
        while (this.spawnAccum >= 1) {
          this.spawnAccum -= 1;
          emitRearWheels(offRoadColor, 0.44, 0.68, 1.45, 9.5, 3.2);
        }
      } else if (isDrifting) {
        this.spawnAccum += dt * 36;
        const driftColor = isSnow ? 0xdbeeff : 0xeef3f7;
        while (this.spawnAccum >= 1) {
          this.spawnAccum -= 1;
          emitRearWheels(driftColor, 0.56, 0.88, 2.4, -0.4, 1.6);
        }
      } else {
        this.spawnAccum = 0;
      }

      if (isNitro && speed > 8) {
        this.nitroAccum += dt * 48;
        while (this.nitroAccum >= 1) {
          this.nitroAccum -= 1;
          for (const side of [-0.42, 0.42]) {
            const ex = x + side * cos + 1.98 * sin;
            const ez = z - side * sin + 1.98 * cos;
            const pos = new THREE.Vector3(ex, y + 0.42, ez);
            const vel = new THREE.Vector3(
              sin * (8 + Math.random() * 4) + (Math.random() - 0.5) * 0.8,
              0.25 + Math.random() * 0.4,
              cos * (8 + Math.random() * 4) + (Math.random() - 0.5) * 0.8
            );
            this._spawn(pos, vel, Math.random() > 0.35 ? 0x38bdf8 : 0xfde047, 0.22, 0.55, 0.4, 0);
          }
        }
      } else {
        this.nitroAccum = 0;
      }

      if (hitRail) {
        const railSide = Math.sign(x) || 1;
        const contactPos = new THREE.Vector3(x + railSide * 0.9, y + 0.65, z);
        for (let i = 0; i < 16; i++) {
          const vel = new THREE.Vector3(
            -railSide * (1.5 + Math.random() * 4.5),
            1.8 + Math.random() * 3.8,
            (Math.random() - 0.5) * 6 + speed * 0.25
          );
          this._spawn(contactPos, vel, i % 2 === 0 ? 0xffd24c : 0xff7b29, 0.3, 0.48, 0.3, 14);
        }
      }
    }

    let dirty = false;
    for (let i = 0; i < POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;

      dirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this.dummy.scale.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }

      const t = p.life / p.maxLife;
      p.vel.y -= p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);

      const s = p.scale * (1 - t) * (1 + t * p.grow);
      this.dummy.position.copy(p.pos);
      this.dummy.rotation.set(p.life * 3.2, p.life * 2.1, 0);
      this.dummy.scale.setScalar(Math.max(0.001, s));
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }

    if (dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
