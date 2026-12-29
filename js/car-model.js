Game.createLabelTexture = function (width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};

Game.createPlateTexture = function (number) {
  return Game.createLabelTexture(1024, 224, function (context) {
    context.fillStyle = '#111111';
    context.fillRect(0, 0, 1024, 224);
    context.fillStyle = '#ffffff';
    context.fillRect(10, 10, 1004, 204);

    ['#0092bc', '#e4002b', '#00af66'].forEach(function (color, index) {
      context.fillStyle = color;
      context.fillRect(32, 44 + index * 22, 92, 22);
    });

    context.fillStyle = '#111111';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = 'bold 60px Arial, sans-serif';
    context.fillText('AZ', 78, 156);
    context.font = 'bold 172px Arial, sans-serif';
    context.fillText(number, 578, 120, 830);
  });
};

Game.createCarModel = function (style) {
  const { halfWidth, wheelRadius } = Game.config.car;
  const group = new THREE.Group();
  const wheelBase = 1.26;
  const wheels = [];
  const frontMounts = [];

  const paint = new THREE.MeshStandardMaterial({ color: style.color, roughness: 0.28, metalness: 0.25 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x111a22, roughness: 0.12, metalness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x18191c, roughness: 0.8 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xc9d1d8, roughness: 0.3, metalness: 0.6 });
  const headlight = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe8f3ff, emissiveIntensity: 0.9 });
  const taillight = new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xd00000, emissiveIntensity: 0.9 });

  function addMesh(geometry, material) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  function addBox(width, height, depth, x, y, z, material) {
    addMesh(new THREE.BoxGeometry(width, height, depth), material).position.set(x, y, z);
  }

  function addProfile(shape, width, centerX, bevel, material, taper) {
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: width - bevel * 2,
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 3,
      curveSegments: 20
    });
    geometry.translate(0, 0, bevel - width / 2);
    geometry.rotateY(Math.PI / 2);
    geometry.translate(centerX, 0, 0);

    if (taper) {
      const positions = geometry.attributes.position;
      for (let i = 0; i < positions.count; i += 1) {
        const rise = Math.max(0, positions.getY(i) - 1.08);
        positions.setX(i, positions.getX(i) * (1 - rise * 0.36));
      }
      geometry.computeVertexNormals();
    }
    addMesh(geometry, material);
  }

  function polygon(points) {
    return new THREE.Shape(points.map(function (point) {
      return new THREE.Vector2(point[0], point[1]);
    }));
  }

  function addBody() {
    const archRadius = 0.53;
    const sill = 0.3;
    const drop = wheelRadius - sill;
    const reach = Math.sqrt(archRadius * archRadius - drop * drop);
    const angle = Math.asin(drop / archRadius);
    const body = new THREE.Shape();

    body.moveTo(-1.96, sill);
    [-wheelBase, wheelBase].forEach(function (center) {
      body.lineTo(center - reach, sill);
      body.absarc(center, wheelRadius, archRadius, Math.PI + angle, -angle, true);
    });
    body.lineTo(1.96, sill);
    body.lineTo(2.04, 0.5);
    body.lineTo(2.04, 0.82);
    body.quadraticCurveTo(2.02, 0.98, 1.8, 1.01);
    body.lineTo(0.95, 1.1);
    body.lineTo(-1.75, 1.15);
    body.quadraticCurveTo(-1.98, 1.14, -2.0, 1.0);
    body.lineTo(-2.04, 0.6);
    addProfile(body, 2.06, 0, 0.04, paint, false);
    addBox(1.5, 0.6, 3.8, 0, 0.6, 0, dark);
  }

  function addCabin() {
    addProfile(polygon([
      [1.02, 1.06], [0.3, 1.58], [-0.9, 1.6], [-1.5, 1.5], [-1.88, 1.1]
    ]), 1.9, 0, 0.02, glass, true);
    addProfile(polygon([
      [0.34, 1.57], [0.24, 1.64], [-0.9, 1.67], [-1.72, 1.55], [-1.7, 1.49], [-0.9, 1.6]
    ]), 1.94, 0, 0.015, paint, true);
    addBox(1.15, 0.03, 1.1, 0, 1.672, 0.35, glass);

    [-1, 1].forEach(function (side) {
      addProfile(polygon([
        [-1.3, 1.1], [-1.9, 1.1], [-1.6, 1.53], [-1.42, 1.53]
      ]), 0.06, side * 0.94, 0, paint, true);
      addProfile(polygon([
        [1.08, 1.08], [0.98, 1.08], [0.24, 1.6], [0.34, 1.6]
      ]), 0.06, side * 0.93, 0, paint, true);
      addBox(0.04, 0.04, 1.5, side * 0.72, 1.7, 0.35, metal);
      addBox(0.2, 0.13, 0.12, side * 1.05, 1.17, -0.72, paint);
      addBox(0.02, 0.6, 0.015, side * 1.03, 0.8, -0.62, dark);
      addBox(0.02, 0.65, 0.015, side * 1.03, 0.8, 0.2, dark);
      addBox(0.03, 0.035, 0.2, side * 1.03, 0.95, 0.05, metal);
      addBox(0.03, 0.035, 0.2, side * 1.03, 0.95, 0.88, metal);
      addBox(0.05, 0.1, 1.45, side * 1.02, 0.35, 0, dark);
    });
  }

  function addLights() {
    addBox(1.86, 0.045, 0.06, 0, 0.86, -2.07, headlight);
    addBox(1.5, 0.2, 0.06, 0, 0.42, -2.04, dark);
    addBox(1.9, 0.08, 0.06, 0, 0.95, 2.03, taillight);
    addBox(1.7, 0.2, 0.06, 0, 0.4, 2.03, dark);
    [-1, 1].forEach(function (side) {
      addBox(0.4, 0.17, 0.05, side * 0.78, 0.66, -2.07, dark);
      addBox(0.13, 0.09, 0.05, side * 0.87, 0.66, -2.085, headlight);
      addBox(0.13, 0.09, 0.05, side * 0.69, 0.66, -2.085, headlight);
      addBox(0.1, 0.16, 0.06, side * 0.92, 0.95, 2.04, taillight);
    });
  }

  function addLabel(texture, width, height, x, y, z, facesFront) {
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshStandardMaterial({ map: texture, transparent: true, roughness: 0.6 })
    );
    label.position.set(x, y, z);
    if (facesFront) label.rotation.y = Math.PI;
    group.add(label);
  }

  function addLabels() {
    const badge = Game.createLabelTexture(256, 96, function (context) {
      context.fillStyle = '#15181b';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.font = 'bold 88px Arial, sans-serif';
      context.fillText('Q07', 128, 52);
    });
    addLabel(badge, 0.32, 0.12, 0.8, 0.8, 2.085, false);

    if (style.plate) {
      const plate = Game.createPlateTexture(style.plate);
      addLabel(plate, 1.1, 0.24, 0, 0.67, 2.1, false);
      addLabel(plate, 1.1, 0.24, 0, 0.46, -2.1, true);
    }
  }

  function addWheels() {
    const tireGeometry = new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.32, 32).rotateZ(Math.PI / 2);
    const rimGeometry = new THREE.CylinderGeometry(0.32, 0.32, 0.33, 32).rotateZ(Math.PI / 2);
    const slotGeometry = new THREE.BoxGeometry(0.34, 0.17, 0.11).translate(0, 0.19, 0);

    [-1, 1].forEach(function (end) {
      [-1, 1].forEach(function (side) {
        const mount = new THREE.Group();
        const wheel = new THREE.Group();
        const tire = new THREE.Mesh(tireGeometry, dark);
        tire.castShadow = true;
        wheel.add(tire, new THREE.Mesh(rimGeometry, metal));
        for (let i = 0; i < 5; i += 1) {
          const slot = new THREE.Mesh(slotGeometry, dark);
          slot.rotation.x = (i * Math.PI * 2) / 5;
          wheel.add(slot);
        }
        mount.position.set(side * (halfWidth - 0.18), wheelRadius, end * wheelBase);
        mount.add(wheel);
        group.add(mount);
        wheels.push(wheel);
        if (end < 0) frontMounts.push(mount);
      });
    });
  }

  addBody();
  addCabin();
  addLights();
  addLabels();
  addWheels();

  return { group, wheels, frontMounts };
};
