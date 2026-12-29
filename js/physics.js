Game.physics = (function () {
  const { field, goal, ball: ballSettings, car: carSettings, hit } = Game.config;
  const up = new THREE.Vector3(0, 1, 0);
  const normal = new THREE.Vector3();
  const local = new THREE.Vector3();
  const closest = new THREE.Vector3();
  const carVelocity = new THREE.Vector3();
  const bodyOffsets = [-1, 0, 1].map(function (end) {
    return end * (carSettings.halfLength - carSettings.halfWidth);
  });

  function carExtents(car) {
    const sin = Math.abs(Math.sin(car.heading));
    const cos = Math.abs(Math.cos(car.heading));
    return {
      x: carSettings.halfWidth * cos + carSettings.halfLength * sin,
      z: carSettings.halfWidth * sin + carSettings.halfLength * cos
    };
  }

  function constrainCar(car) {
    const position = car.position;
    const extents = carExtents(car);
    const startX = position.x;
    const startZ = position.z;
    const mouth = goal.halfWidth - goal.postRadius - extents.x;
    const crossesLine = Math.abs(position.z) + extents.z > field.halfLength;

    car.inGoal = crossesLine && (car.inGoal || Math.abs(position.x) <= mouth);

    const limitX = car.inGoal ? Math.max(0, mouth) : field.halfWidth - extents.x;
    const limitZ = field.halfLength + (car.inGoal ? goal.carDepth : 0) - extents.z;
    position.x = THREE.MathUtils.clamp(position.x, -limitX, limitX);
    position.z = THREE.MathUtils.clamp(position.z, -limitZ, limitZ);

    const pushX = position.x - startX;
    const pushZ = position.z - startZ;
    const push = Math.hypot(pushX, pushZ);
    if (push > 0) {
      const direction = Math.sign(car.speed);
      const facing = -(pushX * Math.sin(car.heading) + pushZ * Math.cos(car.heading)) / push;
      const against = -facing * direction;
      if (against > 0) car.speed *= 1 - 0.12 * against;
    }
  }

  function bounceAxis(ball, axis, limit, side, bounce, minSpeed) {
    const beyond = side * (ball.position[axis] - limit);
    if (beyond <= 0) return;
    ball.position[axis] = limit;
    const outward = side * ball.velocity[axis];
    if (outward >= 0) {
      ball.velocity[axis] = -side * Math.max(outward * bounce, minSpeed);
    }
  }

  function bounceFromPoint(ball, x, y, z) {
    normal.set(ball.position.x - x, ball.position.y - y, ball.position.z - z);
    const distance = normal.length();
    const reach = ball.radius + goal.postRadius;
    if (distance >= reach || distance === 0) return;
    normal.divideScalar(distance);
    ball.position.addScaledVector(normal, reach - distance);
    const approach = ball.velocity.dot(normal);
    if (approach < 0) {
      ball.velocity.addScaledVector(normal, -(1 + ballSettings.wallBounce) * approach);
    }
  }

  function constrainBall(ball) {
    const position = ball.position;
    const radius = ball.radius;
    const side = position.z < 0 ? -1 : 1;
    const lineZ = side * field.halfLength;

    if (position.y <= goal.height) {
      bounceFromPoint(ball, -goal.halfWidth, position.y, lineZ);
      bounceFromPoint(ball, goal.halfWidth, position.y, lineZ);
    }
    if (Math.abs(position.x) < goal.halfWidth) {
      bounceFromPoint(ball, position.x, goal.height, lineZ);
    }

    if (side * position.z > field.halfLength) {
      bounceAxis(ball, 'x', goal.halfWidth - radius, 1, ballSettings.netBounce, 0);
      bounceAxis(ball, 'x', radius - goal.halfWidth, -1, ballSettings.netBounce, 0);
      bounceAxis(ball, 'y', goal.height - radius, 1, ballSettings.netBounce, 0);
      bounceAxis(ball, 'z', lineZ + side * (goal.depth - radius), side, ballSettings.netBounce, 0);
    } else {
      const inMouth = Math.abs(position.x) < goal.halfWidth && position.y < goal.height;
      bounceAxis(ball, 'x', field.halfWidth - radius, 1, ballSettings.wallBounce, ballSettings.minWallSpeed);
      bounceAxis(ball, 'x', radius - field.halfWidth, -1, ballSettings.wallBounce, ballSettings.minWallSpeed);
      if (!inMouth) bounceAxis(ball, 'z', lineZ - side * radius, side, ballSettings.wallBounce, ballSettings.minWallSpeed);
    }

    if (position.y < radius) position.y = radius;
  }

  function findCarContact(car, ball) {
    local.copy(ball.position).sub(car.position).applyAxisAngle(up, -car.heading);
    closest.set(
      THREE.MathUtils.clamp(local.x, -carSettings.halfWidth, carSettings.halfWidth),
      THREE.MathUtils.clamp(local.y, 0, carSettings.height),
      THREE.MathUtils.clamp(local.z, -carSettings.halfLength, carSettings.halfLength)
    );
    normal.subVectors(local, closest);
    const distance = normal.length();
    if (distance >= ball.radius) return 0;

    let depth;
    if (distance > 1e-6) {
      normal.divideScalar(distance);
      depth = ball.radius - distance;
    } else {
      const gapX = carSettings.halfWidth - Math.abs(local.x);
      const gapZ = carSettings.halfLength - Math.abs(local.z);
      if (gapX < gapZ) {
        normal.set(local.x < 0 ? -1 : 1, 0, 0);
      } else {
        normal.set(0, 0, local.z < 0 ? -1 : 1);
      }
      depth = ball.radius + Math.min(gapX, gapZ);
    }
    normal.applyAxisAngle(up, car.heading);
    return depth;
  }

  function collideCarWithBall(car, ball) {
    const depth = findCarContact(car, ball);
    if (depth <= 0) return;

    ball.position.addScaledVector(normal, depth);

    const armX = ball.position.x - car.position.x;
    const armZ = ball.position.z - car.position.z;
    carVelocity.set(
      -Math.sin(car.heading) * car.speed + car.turnSpeed * armZ,
      0,
      -Math.cos(car.heading) * car.speed - car.turnSpeed * armX
    );

    const impact = carVelocity.dot(normal) - ball.velocity.dot(normal);
    if (impact <= 0) return;
    ball.velocity.addScaledVector(normal, impact * (1 + hit.bounce));
    if (impact > 3 && normal.y < 0.5) {
      ball.velocity.y += Math.min(impact * hit.lift, hit.maxLift);
    }
    ball.velocity.y = Math.min(ball.velocity.y, hit.maxRise);
    car.speed *= 1 - hit.carSlowdown * Math.min(1, impact / carSettings.maxSpeed);
  }

  function separatePinnedCar(car, ball) {
    const depth = findCarContact(car, ball);
    if (depth <= 0.001 || normal.y > 0.5) return;
    car.position.x -= normal.x * depth;
    car.position.z -= normal.z * depth;
    car.speed *= 0.9;
    constrainCar(car);
  }

  function collideCars(first, second) {
    let depth = 0;
    let normalX = 0;
    let normalZ = 0;

    bodyOffsets.forEach(function (a) {
      const ax = first.position.x - Math.sin(first.heading) * a;
      const az = first.position.z - Math.cos(first.heading) * a;
      bodyOffsets.forEach(function (b) {
        const x = second.position.x - Math.sin(second.heading) * b - ax;
        const z = second.position.z - Math.cos(second.heading) * b - az;
        const distance = Math.hypot(x, z);
        const overlap = carSettings.halfWidth * 2 - distance;
        if (overlap > depth && distance > 1e-6) {
          depth = overlap;
          normalX = x / distance;
          normalZ = z / distance;
        }
      });
    });
    if (depth <= 0) return;

    first.position.x -= normalX * depth / 2;
    first.position.z -= normalZ * depth / 2;
    second.position.x += normalX * depth / 2;
    second.position.z += normalZ * depth / 2;

    const firstFacing = -(Math.sin(first.heading) * normalX + Math.cos(first.heading) * normalZ);
    const secondFacing = -(Math.sin(second.heading) * normalX + Math.cos(second.heading) * normalZ);
    const impact = first.speed * firstFacing - second.speed * secondFacing;
    if (impact > 0) {
      const impulse = impact * (1 + carSettings.bumperBounce) / 2;
      first.speed -= impulse * firstFacing;
      second.speed += impulse * secondFacing;
    }
    constrainCar(first);
    constrainCar(second);
  }

  return {
    step: function (cars, ball, controls, dt) {
      cars.forEach(function (car, index) {
        car.update(controls[index], dt);
        constrainCar(car);
      });
      cars.forEach(function (car, index) {
        cars.slice(index + 1).forEach(function (other) {
          collideCars(car, other);
        });
      });
      ball.update(dt);
      cars.forEach(function (car) {
        collideCarWithBall(car, ball);
      });
      constrainBall(ball);
      cars.forEach(function (car) {
        separatePinnedCar(car, ball);
      });
    }
  };
})();
