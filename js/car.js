Game.createNameTag = function (name) {
  const texture = Game.createLabelTexture(512, 96, function (context) {
    context.font = 'bold 52px "Segoe UI", Arial, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.lineJoin = 'round';
    context.lineWidth = 12;
    context.strokeStyle = '#0c2030';
    context.strokeText(name, 256, 50, 480);
    context.fillStyle = '#ffffff';
    context.fillText(name, 256, 50, 480);
  });
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
  tag.scale.set(5.4, 1, 1);
  tag.position.y = 2.7;
  return tag;
};

Game.createCar = function (style, startSide, startX) {
  const settings = Game.config.car;
  const model = Game.createCarModel(style);
  const mesh = model.group;
  const position = new THREE.Vector3();
  const offset = { x: 0, z: 0, heading: 0 };
  let steering = 0;
  let tag = null;

  const car = {
    mesh: mesh,
    position: position,
    startSide: startSide,
    heading: 0,
    speed: 0,
    turnSpeed: 0,
    power: 1,
    inGoal: false
  };

  function clearOffset() {
    offset.x = 0;
    offset.z = 0;
    offset.heading = 0;
  }

  function approachZero(value, amount) {
    return Math.sign(value) * Math.max(0, Math.abs(value) - amount);
  }

  car.reset = function () {
    position.set(startX, 0, startSide * settings.startDistance);
    car.heading = startSide > 0 ? 0 : Math.PI;
    car.speed = 0;
    car.turnSpeed = 0;
    car.inGoal = false;
    steering = 0;
    clearOffset();
    car.draw(0);
  };

  car.update = function (controls, dt) {
    const opposing = controls.throttle * car.speed < 0;
    if (controls.brake) {
      car.speed = approachZero(car.speed, settings.brake * dt);
    } else if (controls.throttle !== 0) {
      const power = opposing ? settings.brake : settings.acceleration * car.power;
      car.speed += controls.throttle * power * dt;
    } else {
      car.speed = approachZero(car.speed * Math.exp(-settings.drag * dt), dt);
    }
    car.speed = THREE.MathUtils.clamp(
      car.speed,
      -settings.maxReverse * car.power,
      settings.maxSpeed * car.power
    );

    steering += (controls.steer - steering) * (1 - Math.exp(-10 * dt));
    const grip = THREE.MathUtils.clamp(car.speed / 6, -1, 1);
    car.turnSpeed = steering * settings.turnRate * grip;
    car.heading += car.turnSpeed * dt;

    position.x -= Math.sin(car.heading) * car.speed * dt;
    position.z -= Math.cos(car.heading) * car.speed * dt;
  };

  car.draw = function (dt) {
    const fade = Math.exp(-12 * dt);
    offset.x *= fade;
    offset.z *= fade;
    offset.heading *= fade;
    mesh.position.set(position.x + offset.x, 0, position.z + offset.z);
    mesh.rotation.y = car.heading + offset.heading;

    model.wheels.forEach(function (wheel) {
      wheel.rotation.x -= (car.speed * dt) / settings.wheelRadius;
    });
    model.frontMounts.forEach(function (mount) {
      mount.rotation.y = steering * 0.45;
    });
  };

  car.save = function () {
    return [
      position.x, position.z, car.heading, car.speed, steering, car.turnSpeed,
      Number(car.inGoal), car.power
    ];
  };

  car.load = function (values) {
    position.x = values[0];
    position.z = values[1];
    car.heading = values[2];
    car.speed = values[3];
    steering = values[4];
    car.turnSpeed = values[5];
    car.inGoal = values[6] === 1;
    car.power = values[7];
  };

  car.keepDrawnPlace = function (x, z, heading) {
    const turn = heading - car.heading;
    clearOffset();
    if (Math.hypot(x - position.x, z - position.z) > Game.config.network.snapDistance) return;
    offset.x = x - position.x;
    offset.z = z - position.z;
    offset.heading = Math.atan2(Math.sin(turn), Math.cos(turn));
  };

  car.setName = function (name) {
    if (tag) {
      mesh.remove(tag);
      tag.material.map.dispose();
      tag.material.dispose();
      tag = null;
    }
    if (name) {
      tag = Game.createNameTag(name);
      mesh.add(tag);
    }
  };

  car.dispose = function () {
    car.setName('');
    mesh.traverse(function (part) {
      if (!part.isMesh) return;
      part.geometry.dispose();
      if (part.material.map) part.material.map.dispose();
      part.material.dispose();
    });
  };

  car.reset();
  return car;
};
