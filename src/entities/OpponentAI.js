export class OpponentAI {
  constructor({ startZ = -9, laneOffset = -1.8 } = {}) {
    this.speed = 31;
    this.reset(startZ, laneOffset);
  }

  reset(startZ, laneOffset) {
    this.z = startZ;
    this.laneOffset = laneOffset;
    this.x = 0;
    this.time = 0;
  }

  update(dt, road) {
    this.time += dt;
    this.z -= this.speed * dt;
    const targetOffset = this.laneOffset + Math.sin(this.time * 0.48) * 0.8;
    this.x = road.centerAt(this.z) + targetOffset;
  }
}
