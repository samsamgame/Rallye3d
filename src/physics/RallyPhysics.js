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
    this.pitchAngle = 0;
    this.steerAngle = 0;
    this.offRoad = false;
    this.hitRail = false;
    this.isDrifting = false;
    this.collisionCooldown = 0;

    // Arcade drift combo, apex clipping & Nitro Overdrive state
    this.driftScore = 0;
    this.currentChainScore = 0;
    this.comboMultiplier = 1;
    this.comboTimer = 0;
    this.lastDriftDir = 0;
    this.nitroCharge = 0; // 0 to 100
    this.nitroTimer = 0;
    this.apexCooldown = 0;
    this.maxSpeedReached = 0;
  }

  activateNitro() {
    if (this.nitroTimer <= 0 && this.nitroCharge >= 50) {
      this.nitroTimer = 2.6 * (this.nitroCharge / 100);
      this.nitroCharge = 0;
      return true;
    }
    return false;
  }

  update(dt, inputState, road, rivalAI = null) {
    this.hitRail = false;
    this.collisionCooldown = Math.max(0, this.collisionCooldown - dt);
    this.apexCooldown = Math.max(0, this.apexCooldown - dt);

    const events = {
      comboUp: false,
      apexBonus: false,
      nitroStarted: false,
      comboBroken: false,
    };

    if (inputState.nitro) {
      if (this.activateNitro()) {
        events.nitroStarted = true;
      }
    }

    const isNitro = this.nitroTimer > 0;
    if (isNitro) {
      this.nitroTimer = Math.max(0, this.nitroTimer - dt);
    }

    const throttle = inputState.throttle ? 1 : 0;
    const brake = inputState.brake ? 1 : 0;
    const rawSteer = typeof inputState.steerAxis === 'number' && Math.abs(inputState.steerAxis) > 0.01
      ? THREE.MathUtils.clamp(inputState.steerAxis, -1, 1)
      : ((inputState.right ? 1 : 0) - (inputState.left ? 1 : 0));

    // Smooth visual front wheel steer angle
    this.steerAngle += (rawSteer * 0.42 - this.steerAngle) * Math.min(1, 14 * dt);

    // 1. Surface & grip
    this.offRoad = Math.abs(this.offset) > this.roadHalfWidth;
    const surfaceGrip = (this.offRoad ? 0.54 : 1.0) * this.gripMultiplier;

    // 2. Longitudinal speed & Nitro Overdrive boost
    const nitroSpeedMult = isNitro ? 1.18 : 1.0;
    const nitroAccelMult = isNitro ? 1.55 : 1.0;
    const effectiveMaxSpeed = (this.offRoad ? this.maxSpeed * 0.72 : this.maxSpeed) * nitroSpeedMult;

    if ((throttle || isNitro) && !brake) {
      const accelFactor = 1 - (this.speed / effectiveMaxSpeed) * 0.42;
      this.speed += this.accelRate * nitroAccelMult * Math.max(0.28, accelFactor) * surfaceGrip * dt;
    } else if (brake) {
      this.speed = Math.max(0, this.speed - this.brakeRate * (0.68 + 0.32 * surfaceGrip) * dt);
    } else {
      this.speed *= Math.max(0, 1 - this.coastDrag * dt);
    }

    // Drift speed scrub (reduced during Nitro Overdrive)
    const scrubFactor = isNitro ? 1.8 : 4.8;
    this.speed = Math.max(0, this.speed - Math.abs(this.driftAngle) * scrubFactor * dt);
    this.speed = Math.min(this.speed, effectiveMaxSpeed);
    this.maxSpeedReached = Math.max(this.maxSpeedReached, this.speed);

    // Dynamic chassis pitch (squat on accel/nitro, dive on brake)
    const targetPitch = brake && this.speed > 4
      ? -0.045
      : ((throttle || isNitro) ? (isNitro ? 0.042 : 0.022) * (1 - this.speed / (effectiveMaxSpeed + 1)) : 0);
    this.pitchAngle += (targetPitch - this.pitchAngle) * Math.min(1, 9 * dt);

    // 3. Road curvature centrifugal pull
    const curvature = (road.centerAt(this.z - 2) - 2 * road.centerAt(this.z) + road.centerAt(this.z + 2)) / 4;
    const centrifugalForce = -curvature * this.speed * this.speed * 0.052;

    // 4. Steering, lateral inertia & rally drift initiation
    const speedRatio = THREE.MathUtils.clamp(this.speed / this.maxSpeed, 0, 1);
    const turnAuthority = (3.6 + this.speed * 0.145) * surfaceGrip;
    const targetLateralVel = rawSteer * turnAuthority + centrifugalForce * 0.36;

    const driftTrigger = brake && Math.abs(rawSteer) > 0.15 && this.speed > 13;
    const lateralResponsiveness = driftTrigger ? 3.3 : (6.8 * surfaceGrip);
    this.lateralVel += (targetLateralVel - this.lateralVel) * Math.min(1, lateralResponsiveness * dt);

    if (Math.abs(rawSteer) < 0.05) {
      this.lateralVel *= Math.max(0, 1 - 2.7 * surfaceGrip * dt);
    }

    // 5. Drift angle & counter-steer
    const targetDrift = driftTrigger
      ? rawSteer * 0.46 * speedRatio
      : THREE.MathUtils.clamp((this.lateralVel - rawSteer * 2.2) * 0.032 + rawSteer * 0.13 * speedRatio, -0.54, 0.54);

    const driftDecay = driftTrigger ? 7.2 : 4.3;
    this.driftAngle += (targetDrift - this.driftAngle) * Math.min(1, driftDecay * dt);
    this.driftIntensity = THREE.MathUtils.clamp(Math.abs(this.driftAngle) / 0.36, 0, 1);
    this.isDrifting = this.driftIntensity > 0.34 && this.speed > 12;

    // 6. Drift Combo & Nitro Gauge accumulation
    if (this.isDrifting && !this.offRoad) {
      const driftDir = Math.sign(this.driftAngle) || Math.sign(rawSteer);
      if (driftDir !== 0 && this.lastDriftDir !== 0 && driftDir !== this.lastDriftDir && this.comboTimer > 0) {
        // Scandinavian flick / corner-to-corner drift chain!
        this.comboMultiplier = Math.min(8, this.comboMultiplier + 1);
        events.comboUp = true;
      }
      if (driftDir !== 0) this.lastDriftDir = driftDir;
      this.comboTimer = 2.4;

      const ptsEarned = (140 + this.driftIntensity * 220) * this.comboMultiplier * dt;
      this.currentChainScore += ptsEarned;
      this.driftScore += ptsEarned;

      if (!isNitro) {
        const prevCharge = this.nitroCharge;
        this.nitroCharge = Math.min(100, this.nitroCharge + (14 + this.driftIntensity * 16) * dt);
        if (prevCharge < 100 && this.nitroCharge >= 100) {
          // Auto-trigger Overdrive at 100% for exhilarating one-thumb flow!
          if (this.activateNitro()) {
            events.nitroStarted = true;
          }
        }
      }
    } else if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0) {
        this.comboMultiplier = 1;
        this.currentChainScore = 0;
        this.lastDriftDir = 0;
      }
    }

    // Body roll proportional to lateral acceleration
    const targetRoll = THREE.MathUtils.clamp(-this.lateralVel * 0.013, -0.15, 0.15);
    this.rollAngle += (targetRoll - this.rollAngle) * Math.min(1, 8.5 * dt);

    // 7. Integrate position
    this.z -= this.speed * dt;
    this.offset += this.lateralVel * dt;

    // 8. Apex clipping bonus ("Rasage Corde") on inner edge of sharp curves
    if (!this.offRoad && this.apexCooldown === 0 && this.speed > 18 && Math.abs(curvature) > 0.00026) {
      const insideSign = Math.sign(curvature); // +1 if road bends right (+X)
      if (Math.sign(this.offset) === insideSign && Math.abs(this.offset) > 3.5 && Math.abs(this.offset) <= this.roadHalfWidth) {
        this.apexCooldown = 2.5;
        this.comboMultiplier = Math.min(8, this.comboMultiplier + 1);
        this.comboTimer = 2.5;
        const bonus = 250 * this.comboMultiplier;
        this.driftScore += bonus;
        this.nitroCharge = Math.min(100, this.nitroCharge + 18);
        events.apexBonus = true;
      }
    }

    // 9. Guard rail bounce
    if (Math.abs(this.offset) >= this.railOffset) {
      const sign = Math.sign(this.offset);
      this.offset = sign * this.railOffset;
      this.lateralVel = -this.lateralVel * 0.45;
      this.speed *= 0.82;
      this.driftAngle *= 0.4;
      this.hitRail = true;
      if (this.comboMultiplier > 1 || this.currentChainScore > 120) {
        events.comboBroken = true;
      }
      this.comboMultiplier = 1;
      this.currentChainScore = 0;
      this.comboTimer = 0;
      this.lastDriftDir = 0;
    }

    const x = road.centerAt(this.z) + this.offset;
    const y = road.heightAt(this.z);

    // 10. Rival car contact
    let hitRival = false;
    if (rivalAI && this.collisionCooldown === 0) {
      const longitudinalGap = Math.abs(this.z - rivalAI.z);
      const lateralGap = Math.abs(x - rivalAI.x);
      if (longitudinalGap < 2.05 && lateralGap < 1.55) {
        this.speed = Math.min(this.speed, Math.max(14, rivalAI.speed * 0.76));
        rivalAI.speed = Math.max(25, rivalAI.speed - 3.5);
        const pushDir = x <= rivalAI.x ? -1 : 1;
        this.lateralVel += pushDir * 4.5;
        this.offset += pushDir * 0.45;
        this.collisionCooldown = 1.0;
        hitRival = true;
      }
    }

    const heading = road.headingAt(this.z) - this.driftAngle - rawSteer * 0.05;

    return {
      x,
      y,
      z: this.z,
      heading,
      roll: this.rollAngle,
      pitch: this.pitchAngle,
      steerAngle: this.steerAngle,
      speed: this.speed,
      offRoad: this.offRoad,
      isDrifting: this.isDrifting,
      driftIntensity: this.driftIntensity,
      isNitro,
      nitroCharge: this.nitroCharge,
      nitroTimer: this.nitroTimer,
      driftScore: Math.round(this.driftScore),
      comboMultiplier: this.comboMultiplier,
      hitRail: this.hitRail,
      hitRival,
      events,
    };
  }
}
