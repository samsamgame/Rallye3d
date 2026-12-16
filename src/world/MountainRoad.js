import * as THREE from 'three';
import { TRACK_CONFIGS } from './TrackConfigs.js';

export const TRACK_LENGTH = 1200;

export class MountainRoad {
  constructor(scene, config = TRACK_CONFIGS[0]) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.build(config);
  }

  build(config = TRACK_CONFIGS[0]) {
    this.config = config;
    this.length = config.length ?? TRACK_LENGTH;

    while (this.group.children.length > 0) {
      const child = this.group.children[0];
      this.group.remove(child);
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else child.material.dispose();
      }
    }

    this._buildTerrain();
    this._buildRoad();
    this._buildScenery();
    this._buildFinishGate();
  }

  centerAt(z) {
    const c = this.config;
    return Math.sin(z * c.freqA) * c.curveA + Math.sin(z * c.freqB) * c.curveB;
  }

  heightAt(z) {
    const c = this.config;
    return 0.35 + Math.sin(z * c.heightFreqA) * c.heightA + Math.sin(z * 0.013) * 0.16;
  }

  headingAt(z) {
    const forwardX = this.centerAt(z - 1) - this.centerAt(z + 1);
    return -Math.atan2(forwardX, 2);
  }

  _buildTerrain() {
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(2400, 3200),
      new THREE.MeshStandardMaterial({ color: this.config.groundColor, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.6, -this.length / 2);
    ground.receiveShadow = true;
    this.group.add(ground);

    const mountainMaterial = new THREE.MeshStandardMaterial({
      color: this.config.mountainColor,
      roughness: 1,
      flatShading: true,
    });
    for (let i = 0; i < 18; i++) {
      const height = 28 + (i % 5) * 8;
      const mountain = new THREE.Mesh(
        new THREE.ConeGeometry(height * 0.68, height, 5 + (i % 3), 1),
        mountainMaterial
      );
      mountain.position.set((i - 8) * 48 + (i % 2) * 13, height * 0.43 - 3, -120 - (i % 5) * 85);
      mountain.rotation.y = i * 0.57;
      mountain.castShadow = true;
      this.group.add(mountain);
    }
  }

  _buildRoad() {
    const startZ = 110;
    const endZ = -this.length - 100;
    const segments = Math.round((startZ - endZ) / 3.3);
    const roadVertices = [];
    const roadIndices = [];
    const leftEdgeVertices = [];
    const rightEdgeVertices = [];
    const centerMarks = [];

    for (let i = 0; i <= segments; i++) {
      const z = startZ + (endZ - startZ) * (i / segments);
      const centerX = this.centerAt(z);
      const slope = this.centerAt(z - 0.5) - this.centerAt(z + 0.5);
      const normal = new THREE.Vector2(1, slope).normalize();
      const halfWidth = 6.2;
      const y = this.heightAt(z);
      const left = new THREE.Vector3(centerX - normal.x * halfWidth, y, z + normal.y * halfWidth);
      const right = new THREE.Vector3(centerX + normal.x * halfWidth, y, z - normal.y * halfWidth);
      roadVertices.push(left.x, left.y, left.z, right.x, right.y, right.z);
      leftEdgeVertices.push(left.x, left.y + 0.035, left.z);
      rightEdgeVertices.push(right.x, right.y + 0.035, right.z);
      if (i < segments) {
        const index = i * 2;
        roadIndices.push(index, index + 1, index + 2, index + 1, index + 3, index + 2);
      }
      if (i % 8 === 0) centerMarks.push(new THREE.Vector3(centerX, y + 0.045, z));
    }

    const roadGeometry = new THREE.BufferGeometry();
    roadGeometry.setAttribute('position', new THREE.Float32BufferAttribute(roadVertices, 3));
    roadGeometry.setIndex(roadIndices);
    roadGeometry.computeVertexNormals();
    const roadMesh = new THREE.Mesh(
      roadGeometry,
      new THREE.MeshStandardMaterial({ color: this.config.roadColor, roughness: 0.88, side: THREE.DoubleSide })
    );
    roadMesh.receiveShadow = true;
    this.group.add(roadMesh);

    const edgeMaterial = new THREE.LineBasicMaterial({ color: this.config.edgeColor });
    for (const vertices of [leftEdgeVertices, rightEdgeVertices]) {
      const edgeGeometry = new THREE.BufferGeometry();
      edgeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
      this.group.add(new THREE.Line(edgeGeometry, edgeMaterial));
    }

    const dashGeometry = new THREE.BufferGeometry().setFromPoints(centerMarks);
    const centerLine = new THREE.Line(
      dashGeometry,
      new THREE.LineDashedMaterial({ color: this.config.edgeColor, dashSize: 2.8, gapSize: 2.2 })
    );
    centerLine.computeLineDistances();
    this.group.add(centerLine);

    this._buildGuardRails(startZ, endZ);
  }

  _buildGuardRails(startZ, endZ) {
    const railMaterial = new THREE.MeshStandardMaterial({ color: 0xb9c2c2, metalness: 0.55, roughness: 0.4 });
    const postMaterial = new THREE.MeshStandardMaterial({ color: 0x596262, metalness: 0.25, roughness: 0.65 });
    const postMatrices = [];
    const dummy = new THREE.Object3D();

    for (const side of [-1, 1]) {
      const points = [];
      for (let z = startZ; z >= endZ; z -= 3) {
        const x = this.centerAt(z) + side * 7.3;
        const y = this.heightAt(z) + 0.82;
        points.push(new THREE.Vector3(x, y, z));
        if (Math.round((startZ - z) / 3) % 4 === 0) {
          dummy.position.set(x, y - 0.45, z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          postMatrices.push(dummy.matrix.clone());
        }
      }
      const rail = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), points.length * 2, 0.09, 6, false),
        railMaterial
      );
      rail.castShadow = true;
      this.group.add(rail);
    }

    if (postMatrices.length > 0) {
      const posts = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.13, 1.05, 0.13),
        postMaterial,
        postMatrices.length
      );
      posts.castShadow = true;
      postMatrices.forEach((matrix, idx) => posts.setMatrixAt(idx, matrix));
      posts.instanceMatrix.needsUpdate = true;
      this.group.add(posts);
    }
  }

  _buildScenery() {
    const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x5b4632, roughness: 1 });
    const pineMaterial = new THREE.MeshStandardMaterial({
      color: this.config.pineColor,
      roughness: 1,
      flatShading: true,
    });
    const rockMaterial = new THREE.MeshStandardMaterial({
      color: this.config.rockColor,
      roughness: 1,
      flatShading: true,
    });
    let seed = 937;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const trunkMatrices = [];
    const crownMatrices = [];
    const rockMatrices = [];
    const dummy = new THREE.Object3D();

    for (let z = 90; z > -this.length - 80; z -= 12 + random() * 12) {
      const side = random() > 0.5 ? 1 : -1;
      const distance = 15 + random() * 32;
      const x = this.centerAt(z) + side * distance;
      const base = this.heightAt(z) - 0.5;
      const scale = 0.7 + random() * 1.1;
      if (random() > 0.25) {
        dummy.position.set(x, base + 1.2 * scale, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        trunkMatrices.push(dummy.matrix.clone());

        dummy.position.set(x, base + 3.1 * scale, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        crownMatrices.push(dummy.matrix.clone());
      } else {
        dummy.position.set(x, base + 0.25, z);
        dummy.rotation.set(0, random() * Math.PI, 0);
        dummy.scale.set(1.3, 0.7, 1);
        dummy.updateMatrix();
        rockMatrices.push(dummy.matrix.clone());
      }
    }

    if (trunkMatrices.length > 0) {
      const trunks = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.2, 0.32, 2.4, 5),
        trunkMaterial,
        trunkMatrices.length
      );
      trunks.castShadow = true;
      trunkMatrices.forEach((m, i) => trunks.setMatrixAt(i, m));
      trunks.instanceMatrix.needsUpdate = true;
      this.group.add(trunks);
    }

    if (crownMatrices.length > 0) {
      const crowns = new THREE.InstancedMesh(
        new THREE.ConeGeometry(1.65, 4.3, 6),
        pineMaterial,
        crownMatrices.length
      );
      crowns.castShadow = true;
      crownMatrices.forEach((m, i) => crowns.setMatrixAt(i, m));
      crowns.instanceMatrix.needsUpdate = true;
      this.group.add(crowns);
    }

    if (rockMatrices.length > 0) {
      const rocks = new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(1.5, 0),
        rockMaterial,
        rockMatrices.length
      );
      rocks.castShadow = true;
      rockMatrices.forEach((m, i) => rocks.setMatrixAt(i, m));
      rocks.instanceMatrix.needsUpdate = true;
      this.group.add(rocks);
    }
  }

  _buildFinishGate() {
    const z = -this.length;
    const x = this.centerAt(z);
    const postMaterial = new THREE.MeshStandardMaterial({ color: 0xf1e9d8, roughness: 0.6 });
    const redMaterial = new THREE.MeshStandardMaterial({ color: 0xd6322c, roughness: 0.6 });
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.5, 0.45), postMaterial);
      post.position.set(x + side * 6.1, this.heightAt(z) + 2.75, z);
      post.castShadow = true;
      this.group.add(post);
    }
    const banner = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.8, 0.35), redMaterial);
    banner.position.set(x, this.heightAt(z) + 5.35, z);
    this.group.add(banner);
    const bannerCanvas = document.createElement('canvas');
    bannerCanvas.width = 512;
    bannerCanvas.height = 96;
    const context = bannerCanvas.getContext('2d');
    for (let px = 0; px < bannerCanvas.width; px += 64) {
      context.fillStyle = px % 128 === 0 ? '#f5f0e2' : '#1d2529';
      context.fillRect(px, 0, 64, bannerCanvas.height);
    }
    context.fillStyle = '#d6322c';
    context.fillRect(112, 18, 288, 60);
    context.fillStyle = '#ffffff';
    context.font = 'bold 42px sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('ARRIVÉE', 256, 49);
    const bannerTexture = new THREE.CanvasTexture(bannerCanvas);
    bannerTexture.colorSpace = THREE.SRGBColorSpace;
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 0.55),
      new THREE.MeshBasicMaterial({ map: bannerTexture, side: THREE.DoubleSide })
    );
    label.position.set(x, this.heightAt(z) + 5.35, z - 0.19);
    this.group.add(label);
  }
}
