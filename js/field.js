Game.createField = function () {
  const { halfWidth, halfLength, wallHeight } = Game.config.field;
  const goal = Game.config.goal;
  const group = new THREE.Group();
  const wallThickness = 0.5;

  function addBox(width, height, depth, x, y, z, material) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  function addMarking(geometry, x, z) {
    const mesh = new THREE.Mesh(geometry, lineMaterial);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.02, z);
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  const baseMaterial = new THREE.MeshStandardMaterial({ color: 0x4b5a66, roughness: 0.9 });
  const wallMaterial = new THREE.MeshStandardMaterial({ color: 0xe9eef2, roughness: 0.6 });
  const trimMaterial = new THREE.MeshStandardMaterial({ color: 0xe4572e, roughness: 0.6 });
  const lineMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  const grassMaterials = [0x3f9b46, 0x378c3f].map(function (color) {
    return new THREE.MeshStandardMaterial({ color: color, roughness: 1 });
  });

  addBox(halfWidth * 2 + 3, 2, halfLength * 2 + 3, 0, -1.3, 0, baseMaterial);
  [-1, 1].forEach(function (side) {
    const goalZ = side * (halfLength + goal.depth / 2);
    addBox(goal.halfWidth * 2 + 3, 2, goal.depth + 1.5, 0, -1.3, goalZ + side * 0.5, baseMaterial);
    addBox(goal.halfWidth * 2, 0.3, goal.depth, 0, -0.15, goalZ, grassMaterials[side < 0 ? 1 : 0]);
  });

  const stripes = 12;
  const stripeLength = (halfLength * 2) / stripes;
  for (let i = 0; i < stripes; i += 1) {
    const z = -halfLength + stripeLength * (i + 0.5);
    addBox(halfWidth * 2, 0.3, stripeLength, 0, -0.15, z, grassMaterials[i % 2]);
  }

  const lineWidth = 0.18;
  addMarking(new THREE.PlaneGeometry(halfWidth * 2, lineWidth), 0, 0);
  addMarking(new THREE.RingGeometry(4.5 - lineWidth, 4.5, 64), 0, 0);

  const boxHalfWidth = 8.5;
  const boxDepth = 8;
  [-1, 1].forEach(function (side) {
    const boxCenter = side * (halfLength - boxDepth / 2);
    addMarking(new THREE.PlaneGeometry(goal.halfWidth * 2, lineWidth), 0, side * halfLength);
    addMarking(new THREE.PlaneGeometry(boxHalfWidth * 2, lineWidth), 0, side * (halfLength - boxDepth));
    addMarking(new THREE.PlaneGeometry(lineWidth, boxDepth), -boxHalfWidth, boxCenter);
    addMarking(new THREE.PlaneGeometry(lineWidth, boxDepth), boxHalfWidth, boxCenter);
  });

  function addWall(width, depth, x, z) {
    addBox(width, wallHeight, depth, x, wallHeight / 2, z, wallMaterial);
    addBox(width, 0.15, depth, x, wallHeight + 0.075, z, trimMaterial);
  }

  const offset = wallThickness / 2;
  addWall(wallThickness, halfLength * 2, -halfWidth - offset, 0);
  addWall(wallThickness, halfLength * 2, halfWidth + offset, 0);

  const outer = halfWidth + wallThickness;
  const inner = goal.halfWidth + goal.postRadius;
  const sideWidth = outer - inner;
  [-1, 1].forEach(function (side) {
    addWall(sideWidth, wallThickness, -(inner + sideWidth / 2), side * (halfLength + offset));
    addWall(sideWidth, wallThickness, inner + sideWidth / 2, side * (halfLength + offset));
  });

  return group;
};
