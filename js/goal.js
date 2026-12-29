Game.createGoal = function (side) {
  const { halfWidth, height, depth, postRadius } = Game.config.goal;
  const lineZ = -Game.config.field.halfLength;
  const backZ = lineZ - depth;
  const group = new THREE.Group();
  const frameMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });

  function addBar(from, to, radius) {
    const direction = new THREE.Vector3().subVectors(to, from);
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, direction.length(), 16),
      frameMaterial
    );
    bar.position.addVectors(from, to).multiplyScalar(0.5);
    bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    bar.castShadow = true;
    group.add(bar);
  }

  function point(x, y, z) {
    return new THREE.Vector3(x, y, z);
  }

  addBar(point(-halfWidth, height, lineZ), point(halfWidth, height, lineZ), postRadius);
  addBar(point(-halfWidth, height, backZ), point(halfWidth, height, backZ), 0.07);
  [-halfWidth, halfWidth].forEach(function (x) {
    addBar(point(x, 0, lineZ), point(x, height + postRadius, lineZ), postRadius);
    addBar(point(x, 0, backZ), point(x, height, backZ), 0.07);
    addBar(point(x, height, lineZ), point(x, height, backZ), 0.07);
  });

  const cell = 0.5;
  const vertices = [];
  function addThread(x1, y1, z1, x2, y2, z2) {
    vertices.push(x1, y1, z1, x2, y2, z2);
  }

  for (let x = -halfWidth; x <= halfWidth; x += cell) {
    addThread(x, 0, backZ, x, height, backZ);
    addThread(x, height, backZ, x, height, lineZ);
  }
  for (let y = 0; y <= height; y += cell) {
    addThread(-halfWidth, y, backZ, halfWidth, y, backZ);
    addThread(-halfWidth, y, backZ, -halfWidth, y, lineZ);
    addThread(halfWidth, y, backZ, halfWidth, y, lineZ);
  }
  for (let z = backZ; z <= lineZ; z += cell) {
    addThread(-halfWidth, height, z, halfWidth, height, z);
    addThread(-halfWidth, 0, z, -halfWidth, height, z);
    addThread(halfWidth, 0, z, halfWidth, height, z);
  }

  const netGeometry = new THREE.BufferGeometry();
  netGeometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  group.add(new THREE.LineSegments(
    netGeometry,
    new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 })
  ));

  if (side > 0) group.rotation.y = Math.PI;

  return {
    mesh: group,
    contains: function (ball) {
      const { x, y, z } = ball.position;
      return side * z > -lineZ + ball.radius && Math.abs(x) < halfWidth && y < height;
    }
  };
};
