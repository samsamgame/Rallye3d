import * as THREE from 'three';

export class RallyCar {
  constructor(scene, { color = 0xd7352a, accent = 0xf2bd3d, number = '07', enableSpotLight = false } = {}) {
    this.group = new THREE.Group();
    this.bodyPivot = new THREE.Group();
    this.group.add(this.bodyPivot);

    this.wheels = [];
    this.frontWheelPivots = [];
    this.headlightBeams = [];
    this.nitroFlames = [];
    this.tailLightMat = null;
    this.spotLight = null;
    this.enableSpotLight = enableSpotLight;

    this._buildBody(color, accent, number);
    scene.add(this.group);
  }

  setLivery({ color = 0xd7352a, accent = 0xf2bd3d, number = '07' } = {}) {
    this._clearGroup(this.bodyPivot);
    // Remove wheels & beams attached to outer group
    for (let i = this.group.children.length - 1; i >= 0; i--) {
      const child = this.group.children[i];
      if (child !== this.bodyPivot) {
        this._clearObject(child);
        this.group.remove(child);
      }
    }
    this.wheels = [];
    this.frontWheelPivots = [];
    this.headlightBeams = [];
    this.nitroFlames = [];
    this.spotLight = null;
    this._buildBody(color, accent, number);
  }

  _clearGroup(grp) {
    while (grp.children.length > 0) {
      const child = grp.children[0];
      this._clearObject(child);
      grp.remove(child);
    }
  }

  _clearObject(obj) {
    obj.traverse((node) => {
      if (node.geometry) node.geometry.dispose();
      if (node.material) {
        if (Array.isArray(node.material)) node.material.forEach((m) => m.dispose());
        else node.material.dispose();
      }
    });
  }

  setNightMode(enabled) {
    for (const beam of this.headlightBeams) {
      beam.visible = enabled;
    }
    if (this.spotLight) {
      this.spotLight.visible = enabled;
    }
  }

  setEffects({ braking = false, nitro = false, time = 0 } = {}) {
    if (this.tailLightMat) {
      this.tailLightMat.emissiveIntensity = braking ? 2.6 : 0.7;
      this.tailLightMat.color.setHex(braking ? 0xff3b30 : 0xd51e1e);
    }
    for (const flame of this.nitroFlames) {
      flame.visible = nitro;
      if (nitro) {
        const pulse = 0.85 + Math.sin(time * 42) * 0.25;
        flame.scale.set(1, pulse, 1);
      }
    }
  }

  _buildBody(color, accent, number) {
    const paint = new THREE.MeshStandardMaterial({ color, metalness: 0.3, roughness: 0.34 });
    const trim = new THREE.MeshStandardMaterial({ color: 0x171b1e, metalness: 0.18, roughness: 0.62 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x172b38, metalness: 0.4, roughness: 0.18 });
    const accentPaint = new THREE.MeshStandardMaterial({ color: accent, metalness: 0.22, roughness: 0.36 });
    const headlight = new THREE.MeshStandardMaterial({ color: 0xfff4c8, emissive: 0xffd778, emissiveIntensity: 1.5 });
    this.tailLightMat = new THREE.MeshStandardMaterial({ color: 0xd51e1e, emissive: 0x990b0b, emissiveIntensity: 0.7 });

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff3c4,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });

    this._part(new THREE.BoxGeometry(1.88, 0.53, 3.9), paint, 0, 0.68, 0.05);
    this._part(new THREE.BoxGeometry(1.78, 0.17, 1.12), paint, 0, 0.96, -1.34);
    this._part(new THREE.BoxGeometry(1.78, 0.16, 0.9), paint, 0, 0.94, 1.48);
    this._part(new THREE.BoxGeometry(1.74, 0.16, 3.35), accentPaint, 0, 0.48, 0.02);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.43, 0.66, 1.85), glass);
    cabin.position.set(0, 1.16, 0.02);
    cabin.castShadow = true;
    this.bodyPivot.add(cabin);
    this._part(new THREE.BoxGeometry(1.43, 0.12, 1.12), paint, 0, 1.53, 0.1);
    this._part(new THREE.BoxGeometry(1.36, 0.08, 0.12), trim, 0, 1.48, -0.71);
    this._part(new THREE.BoxGeometry(1.36, 0.08, 0.12), trim, 0, 1.48, 0.9);

    // Rally night hood light pod (4 auxiliary lamps)
    this._part(new THREE.BoxGeometry(0.96, 0.14, 0.2), trim, 0, 1.07, -1.62);
    for (const lx of [-0.34, -0.11, 0.11, 0.34]) {
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 10), headlight);
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(lx, 1.08, -1.73);
      this.bodyPivot.add(lamp);
    }

    for (const side of [-1, 1]) {
      this._part(new THREE.BoxGeometry(0.06, 0.36, 1.12), trim, side * 0.74, 1.17, 0.08);
      this._part(new THREE.BoxGeometry(0.2, 0.2, 0.32), trim, side * 0.97, 0.92, -0.83);
      this._part(new THREE.BoxGeometry(0.07, 0.1, 0.46), accentPaint, side * 0.95, 0.83, 0.06);
      this._part(new THREE.BoxGeometry(0.06, 0.28, 0.26), this.tailLightMat, side * 0.84, 0.74, 1.91);
      this._part(new THREE.BoxGeometry(0.07, 0.2, 0.3), headlight, side * 0.63, 0.77, -1.99);

      // Nitro exhaust pipes & flames
      this._part(new THREE.CylinderGeometry(0.07, 0.08, 0.22, 8), trim, side * 0.42, 0.42, 2.02).rotation.x = Math.PI / 2;
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.75, 8), flameMat);
      flame.rotation.x = Math.PI / 2;
      flame.position.set(side * 0.42, 0.42, 2.45);
      flame.visible = false;
      this.bodyPivot.add(flame);
      this.nitroFlames.push(flame);

      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.5, 18, 12, 1, true), beamMat);
      cone.rotation.x = Math.PI / 2 - 0.06;
      cone.position.set(side * 0.63, 0.62, -10.8);
      cone.visible = false;
      this.group.add(cone);
      this.headlightBeams.push(cone);

      this._part(new THREE.BoxGeometry(0.12, 0.13, 0.42), trim, side * 0.97, 0.46, -1.18);
      this._part(new THREE.BoxGeometry(0.12, 0.13, 0.42), trim, side * 0.97, 0.46, 1.18);
      this._addWheel(side * 0.98, 0.38, -1.2, true);
      this._addWheel(side * 0.98, 0.38, 1.2, false);
      this._addNumber(number, side, accent);
    }

    if (this.enableSpotLight) {
      this.spotLight = new THREE.SpotLight(0xfff1cc, 18, 65, Math.PI / 4.2, 0.45, 1.1);
      this.spotLight.position.set(0, 1.25, -1.8);
      this.spotLight.target.position.set(0, 0.1, -24);
      this.spotLight.visible = false;
      this.group.add(this.spotLight);
      this.group.add(this.spotLight.target);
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
    this.bodyPivot.add(mesh);
    return mesh;
  }

  _addWheel(x, y, z, isFront = false) {
    const tireMaterial = new THREE.MeshStandardMaterial({ color: 0x17191a, roughness: 0.94 });
    const rimMaterial = new THREE.MeshStandardMaterial({ color: 0xd0d5d3, metalness: 0.82, roughness: 0.22 });
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);

    const wheel = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.23, 16), tireMaterial);
    tire.rotation.z = Math.PI / 2;
    wheel.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.245, 10), rimMaterial);
    rim.rotation.z = Math.PI / 2;
    wheel.add(rim);
    wheel.traverse((part) => {
      if (part.isMesh) part.castShadow = true;
    });

    pivot.add(wheel);
    this.group.add(pivot);
    this.wheels.push(wheel);
    if (isFront) {
      this.frontWheelPivots.push(pivot);
    }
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
    this.bodyPivot.add(decal);
  }

  setPose(x, y, z, heading, wheelRotation, roll = 0, pitch = 0, steerAngle = 0) {
    this.group.position.set(x, y, z);
    this.group.rotation.y = heading;

    this.bodyPivot.rotation.order = 'ZXY';
    this.bodyPivot.rotation.z = roll;
    this.bodyPivot.rotation.x = pitch;

    for (const pivot of this.frontWheelPivots) {
      pivot.rotation.y = -steerAngle;
    }
    for (const wheel of this.wheels) {
      wheel.rotation.x += wheelRotation;
    }
  }
}
