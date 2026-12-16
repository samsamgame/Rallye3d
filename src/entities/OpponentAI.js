import * as THREE from 'three';

export class OpponentAI {
  constructor({ startZ = -9, laneOffset = -1.8 } = {}) {
    this.speed = 33;
    this.heading = 0;
    this.reset(startZ, laneOffset);
  }

  reset(startZ, laneOffset) {
    this.z = startZ;
    this.laneOffset = laneOffset;
    this.x = 0;
    this.time = 0;
    this.speed = 33;
    this.heading = 0;
  }

  update(dt, road) {
    const prevX = this.x;
    const prevZ = this.z;
    this.time += dt;
    const paceTarget = 33.5 + Math.sin(this.time * 0.17) * 2;
    this.speed += (paceTarget - this.speed) * dt * 0.22;
    this.speed = THREE.MathUtils.clamp(this.speed, 25, 36);
    this.z -= this.speed * dt;
    const targetOffset = this.laneOffset + Math.sin(this.time * 0.48) * 0.75;
    this.x = road.centerAt(this.z) + targetOffset;

    const dz = this.z - prevZ;
    const dx = this.x - prevX;
    if (Math.abs(dz) > 1e-4 && prevX !== 0) {
      this.heading = -Math.atan2(dx, -dz);
    } else {
      this.heading = road.headingAt(this.z);
    }
  }
}
