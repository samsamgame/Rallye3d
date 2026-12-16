import * as THREE from 'three';

export class OpponentAI {
  constructor({ startZ = -9, laneOffset = -1.8 } = {}) {
    this.baseSpeed = 33.5;
    this.speed = 33.5;
    this.heading = 0;
    this.roll = 0;
    this.steerAngle = 0;
    this.reset(startZ, laneOffset);
  }

  reset(startZ, laneOffset) {
    this.z = startZ;
    this.laneOffset = laneOffset;
    this.currentOffset = laneOffset;
    this.x = 0;
    this.time = 0;
    this.speed = this.baseSpeed;
    this.heading = 0;
    this.roll = 0;
    this.steerAngle = 0;
  }

  update(dt, road, playerZ = null) {
    const prevX = this.x;
    const prevZ = this.z;
    this.time += dt;

    // Look ahead to read upcoming corner sharpness
    const lookZ = this.z - 28;
    const d2 = (road.centerAt(lookZ - 3) - 2 * road.centerAt(lookZ) + road.centerAt(lookZ + 3)) / 9;
    const cornerSeverity = THREE.MathUtils.clamp(Math.abs(d2) / 0.00055, 0, 1);

    // Subtle fair rubber-banding so battles stay intense
    let rubberBand = 0;
    if (typeof playerZ === 'number') {
      const gap = playerZ - this.z; // positive when rival is ahead
      if (gap > 42) rubberBand = -2.2;
      else if (gap < -35) rubberBand = 2.4;
    }

    const paceTarget = (this.baseSpeed + rubberBand) * (1 - cornerSeverity * 0.16) + Math.sin(this.time * 0.23) * 1.1;
    this.speed += (paceTarget - this.speed) * Math.min(1, dt * 1.8);
    this.speed = THREE.MathUtils.clamp(this.speed, 24, 41);

    // Cut toward the apex on corners while weaving gently on straights
    const apexShift = Math.sign(d2) * cornerSeverity * 1.4;
    const desiredOffset = THREE.MathUtils.clamp(
      this.laneOffset * 0.65 + apexShift + Math.sin(this.time * 0.45) * 0.55,
      -3.6,
      3.6
    );
    const prevOffset = this.currentOffset;
    this.currentOffset += (desiredOffset - this.currentOffset) * Math.min(1, dt * 2.4);

    this.z -= this.speed * dt;
    this.x = road.centerAt(this.z) + this.currentOffset;

    const dz = this.z - prevZ;
    const dx = this.x - prevX;
    if (Math.abs(dz) > 1e-4 && prevX !== 0) {
      this.heading = -Math.atan2(dx, -dz);
    } else {
      this.heading = road.headingAt(this.z);
    }

    const lateralRate = (this.currentOffset - prevOffset) / Math.max(0.001, dt);
    this.roll += (THREE.MathUtils.clamp(-lateralRate * 0.025, -0.12, 0.12) - this.roll) * Math.min(1, 8 * dt);
    this.steerAngle = THREE.MathUtils.clamp(d2 * 650, -0.35, 0.35);
  }
}
