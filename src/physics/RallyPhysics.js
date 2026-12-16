import * as THREE from 'three';

export class RallyPhysics {
  constructor(options = {}) {
    this.maxSpeed = options.maxSpeed ?? 44;
    this.accelRate = options.accelRate ?? 22;
    this.brakeRate = options.brakeRate ?? 34;
    this.coastDrag = options.coastDrag ?? 0.55;
    this.roadHalfWidth = options.roadHalfWidth ?? 5.2;
    this.railOffset = options.railOffset ?? 7.1;
    this.gripMultiplier = options.gripMultiplier ?? 1.0;
    this.reset(options.startZ ?? 7);
  }

  reset(startZ = 7) {
    this.z = startZ;
    this.offset = 0;
    this.speed = 0;
    this.lateralVel = 0;
    this.driftAngle = 0;
    this.driftIntensity = 0;
    this.rollAngle = 0;
    this.offRoad = false;
    this.hitRail = false;
    this.isDrifting = false;
    this.collisionCooldown = 0;
  }

  update(dt, inputState, road, rivalAI = null) {
    this.hitRail = false;
    this.collisionCooldown = Math.max(0, this.collisionCooldown - dt);

    const throttle = inputState.throttle ? 1 : 0;
    const brake = inputState.brake ? 1 : 0;
    const steer = (inputState.right ? 1 : 0) - (inputState.left ? 1 : 0);

    // 1. Surface & grip
    this.offRoad = Math.abs(this.offset) > this.roadHalfWidth;
    const surfaceGrip = (this.offRoad ? 0.52 : 1.0) * this.gripMultiplier;

    // 2. Longitudinal speed
    const effectiveMaxSpeed = this.offRoad ? this.maxSpeed * 0.68 : this.maxSpeed;
    if (throttle && !brake) {
      const accelFactor = 1 - (this.speed / effectiveMaxSpeed) * 0.45;
      this.speed += this.accelRate * Math.max(0.25, accelFactor) * surfaceGrip * dt;
    } else if (brake) {
      this.speed = Math.max(0, this.speed - this.brakeRate * (0.65 + 0.35 * surfaceGrip) * dt);
    } else {
      this.speed *= Math.max(0, 1 - this.coastDrag * dt);
    }

    // Drift speed scrub
    this.speed = Math.max(0, this.speed - Math.abs(this.driftAngle) * 5.5 * dt);
    this.speed = Math.min(this.speed, effectiveMaxSpeed);

    // 3. Road curvature centrifugal pull
    const curvature = (road.centerAt(this.z - 2) - 2 * road.centerAt(this.z) + road.centerAt(this.z + 2)) / 4;
    const centrifugalForce = -curvature * this.speed * this.speed * 0.055;

    // 4. Steering, lateral inertia & drift trigger
    const speedRatio = THREE.MathUtils.clamp(this.speed / this.maxSpeed, 0, 1);
    const turnAuthority = (3.4 + this.speed * 0.14) * surfaceGrip;
    const targetLateralVel = steer * turnAuthority + centrifugalForce * 0.38;

    // Braking while steering at speed initiates a rally drift
    const driftTrigger = brake && Math.abs(steer) > 0 && this.speed > 14;
    const lateralResponsiveness = driftTrigger ? 3.2 : (6.5 * surfaceGrip);
    this.lateralVel += (targetLateralVel - this.lateralVel) * Math.min(1, lateralResponsiveness * dt);

    // Natural damping when no steer
    if (steer === 0) {
      this.lateralVel *= Math.max(0, 1 - 2.6 * surfaceGrip * dt);
    }

    // 5. Drift angle & counter-steer
    const targetDrift = driftTrigger
      ? steer * 0.44 * speedRatio
      : THREE.MathUtils.clamp((this.lateralVel - steer * 2.2) * 0.032 + steer * 0.12 * speedRatio, -0.52, 0.52);

    const driftDecay = driftTrigger ? 7.0 : 4.2;
    this.driftAngle += (targetDrift - this.driftAngle) * Math.min(1, driftDecay * dt);
    this.driftIntensity = THREE.MathUtils.clamp(Math.abs(this.driftAngle) / 0.38, 0, 1);
    this.isDrifting = this.driftIntensity > 0.35 && this.speed > 12;

    // Body roll proportional to lateral acceleration
    const targetRoll = THREE.MathUtils.clamp(-this.lateralVel * 0.012, -0.14, 0.14);
    this.rollAngle += (targetRoll - this.rollAngle) * Math.min(1, 8 * dt);

    // 6. Integrate position
    this.z -= this.speed * dt;
    this.offset += this.lateralVel * dt;

    // 7. Guard rail bounce
    if (Math.abs(this.offset) >= this.railOffset) {
      const sign = Math.sign(this.offset);
      this.offset = sign * this.railOffset;
      this.lateralVel = -this.lateralVel * 0.45;
      this.speed *= 0.82;
      this.driftAngle *= 0.4;
      this.hitRail = true;
    }

    const x = road.centerAt(this.z) + this.offset;
    const y = road.heightAt(this.z);

    // 8. Rival car contact
    let hitRival = false;
    if (rivalAI && this.collisionCooldown === 0) {
      const longitudinalGap = Math.abs(this.z - rivalAI.z);
      const lateralGap = Math.abs(x - rivalAI.x);
      if (longitudinalGap < 2.05 && lateralGap < 1.55) {
        this.speed = Math.min(this.speed, Math.max(12, rivalAI.speed * 0.72));
        rivalAI.speed = Math.max(25, rivalAI.speed - 3.5);
        const pushDir = x <= rivalAI.x ? -1 : 1;
        this.lateralVel += pushDir * 4.5;
        this.offset += pushDir * 0.45;
        this.collisionCooldown = 1.0;
        hitRival = true;
      }
    }

    const heading = road.headingAt(this.z) - this.driftAngle - steer * 0.05;

    return {
      x,
      y,
      z: this.z,
      heading,
      roll: this.rollAngle,
      speed: this.speed,
      offRoad: this.offRoad,
      isDrifting: this.isDrifting,
      driftIntensity: this.driftIntensity,
      hitRail: this.hitRail,
      hitRival,
    };
  }
}
