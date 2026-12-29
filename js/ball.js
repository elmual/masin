Game.createBallTexture = function () {
  const width = 1024;
  const height = 512;
  const phi = (1 + Math.sqrt(5)) / 2;
  const pentagonDistance = 2.327;
  const hexagonDistance = 2.267;
  const faces = [];

  function addFace(x, y, z, isPentagon) {
    const scale = 1 / (Math.hypot(x, y, z) * (isPentagon ? pentagonDistance : hexagonDistance));
    faces.push({ x: x * scale, y: y * scale, z: z * scale, isPentagon: isPentagon });
  }

  [-1, 1].forEach(function (a) {
    [-1, 1].forEach(function (b) {
      addFace(0, a, b * phi, true);
      addFace(a, b * phi, 0, true);
      addFace(b * phi, 0, a, true);
      addFace(0, b * phi, a / phi, false);
      addFace(a / phi, 0, b * phi, false);
      addFace(b * phi, a / phi, 0, false);
      addFace(a, b, 1, false);
      addFace(a, b, -1, false);
    });
  });

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  const image = context.createImageData(width, height);

  for (let row = 0; row < height; row += 1) {
    const polar = ((row + 0.5) / height) * Math.PI;
    for (let column = 0; column < width; column += 1) {
      const azimuth = ((column + 0.5) / width) * Math.PI * 2;
      const x = -Math.cos(azimuth) * Math.sin(polar);
      const y = Math.cos(polar);
      const z = Math.sin(azimuth) * Math.sin(polar);
      let best = -1;
      let second = -1;
      let nearest = null;

      for (const face of faces) {
        const value = x * face.x + y * face.y + z * face.z;
        if (value > best) {
          second = best;
          best = value;
          nearest = face;
        } else if (value > second) {
          second = value;
        }
      }

      const isDark = nearest.isPentagon || best - second < 0.006;
      const shade = isDark ? 28 : 245;
      const index = (row * width + column) * 4;
      image.data[index] = shade;
      image.data[index + 1] = shade;
      image.data[index + 2] = shade;
      image.data[index + 3] = 255;
    }
  }

  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
};

Game.createBall = function () {
  const settings = Game.config.ball;
  const radius = settings.radius;
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 48, 32),
    new THREE.MeshStandardMaterial({ map: Game.createBallTexture(), roughness: 0.45 })
  );
  mesh.castShadow = true;

  const position = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const velocity = new THREE.Vector3();
  const axis = new THREE.Vector3();
  const spin = new THREE.Quaternion();

  function reset() {
    position.set(0, radius, 0);
    velocity.set(0, 0, 0);
    mesh.quaternion.identity();
    offset.set(0, 0, 0);
    draw(0);
  }

  function draw(dt) {
    offset.multiplyScalar(Math.exp(-12 * dt));
    mesh.position.addVectors(position, offset);
  }

  function keepDrawnPlace(place) {
    offset.subVectors(place, position);
    if (offset.length() > Game.config.network.snapDistance) offset.set(0, 0, 0);
  }

  function save() {
    return position.toArray().concat(velocity.toArray(), mesh.quaternion.toArray());
  }

  function load(values) {
    position.fromArray(values, 0);
    velocity.fromArray(values, 3);
    mesh.quaternion.fromArray(values, 6).normalize();
  }

  function update(dt) {
    velocity.y -= settings.gravity * dt;

    if (position.y <= radius + 0.01) {
      const friction = Math.exp(-settings.rollingFriction * dt);
      velocity.x *= friction;
      velocity.z *= friction;
    }

    velocity.clampLength(0, settings.maxSpeed);
    position.addScaledVector(velocity, dt);

    if (position.y < radius) {
      position.y = radius;
      velocity.y = velocity.y < -1.5 ? -velocity.y * settings.groundBounce : 0;
    }

    const speed = Math.hypot(velocity.x, velocity.z);
    if (speed > 0.01) {
      axis.set(velocity.z / speed, 0, -velocity.x / speed);
      spin.setFromAxisAngle(axis, (speed * dt) / radius);
      mesh.quaternion.premultiply(spin).normalize();
    }
  }

  reset();
  return { mesh, position, velocity, radius, reset, update, draw, keepDrawnPlace, save, load };
};
