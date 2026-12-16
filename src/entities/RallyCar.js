import * as THREE from 'three';

export class RallyCar {
  constructor(scene, { color = 0xd7352a, accent = 0xf2bd3d, number = '07' } = {}) {
    this.group = new THREE.Group();
    this.wheels = [];
    this.headlightBeams = [];
    this._buildBody(color, accent, number);
    scene.add(this.group);
  }

  setLivery({ color = 0xd7352a, accent = 0xf2bd3d, number = '07' } = {}) {
    while (this.group.children.length > 0) {
      const child = this.group.children[0];
      this.group.remove(child);
    }
    this.wheels = [];
    this.headlightBeams = [];
    this._buildBody(color, accent, number);
  }

  setNightMode(enabled) {
    for (const beam of this.headlightBeams) {
      beam.visible = enabled;
    }
  }

  _buildBody(color, accent, number) {
    const paint = new THREE.MeshStandardMaterial({ color, metalness: 0.28, roughness: 0.36 });
    const trim = new THREE.MeshStandardMaterial({ color: 0x171b1e, metalness: 0.18, roughness: 0.62 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x172b38, metalness: 0.35, roughness: 0.2 });
    const accentPaint = new THREE.MeshStandardMaterial({ color: accent, metalness: 0.2, roughness: 0.38 });
    const headlight = new THREE.MeshStandardMaterial({ color: 0xfff1bd, emissive: 0xffd778, emissiveIntensity: 1.4 });
    const tailLight = new THREE.MeshStandardMaterial({ color: 0xd51e1e, emissive: 0x6b0808, emissiveIntensity: 0.7 });
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff3c4,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this._part(new THREE.BoxGeometry(1.88, 0.53, 3.9), paint, 0, 0.68, 0.05);
    this._part(new THREE.BoxGeometry(1.78, 0.17, 1.12), paint, 0, 0.96, -1.34);
    this._part(new THREE.BoxGeometry(1.78, 0.16, 0.9), paint, 0, 0.94, 1.48);
    this._part(new THREE.BoxGeometry(1.74, 0.16, 3.35), accentPaint, 0, 0.48, 0.02);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.43, 0.66, 1.85), glass);
    cabin.position.set(0, 1.16, 0.02);
    cabin.castShadow = true;
    this.group.add(cabin);
    this._part(new THREE.BoxGeometry(1.43, 0.12, 1.12), paint, 0, 1.53, 0.1);
    this._part(new THREE.BoxGeometry(1.36, 0.08, 0.12), trim, 0, 1.48, -0.71);
    this._part(new THREE.BoxGeometry(1.36, 0.08, 0.12), trim, 0, 1.48, 0.9);

    for (const side of [-1, 1]) {
      this._part(new THREE.BoxGeometry(0.06, 0.36, 1.12), trim, side * 0.74, 1.17, 0.08);
      this._part(new THREE.BoxGeometry(0.2, 0.2, 0.32), trim, side * 0.97, 0.92, -0.83);
      this._part(new THREE.BoxGeometry(0.07, 0.1, 0.46), accentPaint, side * 0.95, 0.83, 0.06);
      this._part(new THREE.BoxGeometry(0.06, 0.28, 0.26), tailLight, side * 0.84, 0.74, 1.91);
      this._part(new THREE.BoxGeometry(0.07, 0.2, 0.3), headlight, side * 0.63, 0.77, -1.99);

      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.4, 16, 12, 1, true), beamMat);
      cone.rotation.x = Math.PI / 2 - 0.06;
      cone.position.set(side * 0.63, 0.62, -10.0);
      cone.visible = false;
      this.group.add(cone);
      this.headlightBeams.push(cone);

      this._part(new THREE.BoxGeometry(0.12, 0.13, 0.42), trim, side * 0.97, 0.46, -1.18);
      this._part(new THREE.BoxGeometry(0.12, 0.13, 0.42), trim, side * 0.97, 0.46, 1.18);
      this._addWheel(side * 0.98, 0.38, -1.2);
      this._addWheel(side * 0.98, 0.38, 1.2);
      this._addNumber(number, side, accent);
    }

    this._part(new THREE.BoxGeometry(1.58, 0.24, 0.22), trim, 0, 0.43, -2.02);
    this._part(new THREE.BoxGeometry(1.72, 0.18, 0.22), trim, 0, 0.48, 1.98);
    this._part(new THREE.BoxGeometry(1.92, 0.11, 0.24), trim, 0, 1.47, 1.68);
    this._part(new THREE.BoxGeometry(0.12, 0.45, 0.12), trim, -0.55, 1.24, 1.6);
    this._part(new THREE.BoxGeometry(0.12, 0.45, 0.12), trim, 0.55, 1.24, 1.6);
    this._part(new THREE.BoxGeometry(0.46, 0.22, 0.08), trim, 0, 0.76, -2.12);
  }

  _part(geometry, material, x, y, z) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    return mesh;
  }

  _addWheel(x, y, z) {
    const tireMaterial = new THREE.MeshStandardMaterial({ color: 0x17191a, roughness: 0.94 });
    const rimMaterial = new THREE.MeshStandardMaterial({ color: 0xc3c7c5, metalness: 0.8, roughness: 0.24 });
    const wheel = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.23, 16), tireMaterial);
    tire.rotation.z = Math.PI / 2;
    wheel.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.245, 10), rimMaterial);
    rim.rotation.z = Math.PI / 2;
    wheel.add(rim);
    wheel.position.set(x, y, z);
    wheel.traverse((part) => {
      if (part.isMesh) part.castShadow = true;
    });
    this.group.add(wheel);
    this.wheels.push(wheel);
  }

  _addNumber(number, side, accent) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 96;
    const context = canvas.getContext('2d');
    context.fillStyle = `#${new THREE.Color(accent).getHexString()}`;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#101820';
    context.font = 'bold 68px system-ui, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(number, canvas.width / 2, canvas.height / 2 + 3);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const decal = new THREE.Mesh(
      new THREE.PlaneGeometry(0.58, 0.42),
      new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide })
    );
    decal.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    decal.position.set(side * 0.905, 0.97, 0.08);
    this.group.add(decal);
  }

  setPose(x, y, z, heading, wheelRotation, roll = 0) {
    this.group.position.set(x, y, z);
    this.group.rotation.order = 'YXZ';
    this.group.rotation.y = heading;
    this.group.rotation.z = roll;
    for (const wheel of this.wheels) wheel.rotation.x += wheelRotation;
  }
}
