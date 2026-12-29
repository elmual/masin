Game.createAi = function (car, ball, attackSide) {
  const { field, goal, car: carSettings } = Game.config;
  const seen = { x: 0, z: 0, aimX: 0 };
  let level = Game.config.levels.medium;
  let reactionTimer = 0;
  let stuckTime = 0;
  let anchorX = 0;
  let anchorZ = 0;
  let escapeTime = 0;
  let escapeSteer = 1;

  function clamp(value, limit) {
    return THREE.MathUtils.clamp(value, -limit, limit);
  }

  function randomError() {
    return (Math.random() * 2 - 1) * level.aimError;
  }

  function observe() {
    const distance = Math.hypot(ball.position.x - car.position.x, ball.position.z - car.position.z);
    const lead = Math.min(distance / carSettings.maxSpeed, 1) * level.prediction;
    seen.x = clamp(ball.position.x + ball.velocity.x * lead, field.halfWidth - 1) + randomError() * 0.4;
    seen.z = clamp(ball.position.z + ball.velocity.z * lead, field.halfLength - 1) + randomError() * 0.4;
    seen.aimX = randomError();
  }

  function chooseTarget() {
    const ballX = seen.x - car.position.x;
    const ballZ = seen.z - car.position.z;
    const goalZ = attackSide * (field.halfLength + 2) - seen.z;
    const facingGoal = ballZ * attackSide > 0.5;
    const straightX = facingGoal ? seen.x + (ballX / ballZ) * goalZ : 0;
    const goalX = clamp(straightX, goal.halfWidth - 2) + seen.aimX - seen.x;
    const goalDistance = Math.hypot(goalX, goalZ);
    const shotX = goalX / goalDistance;
    const shotZ = goalZ / goalDistance;
    const distance = Math.max(Math.hypot(ballX, ballZ), 0.01);
    const alignment = (ballX * shotX + ballZ * shotZ) / distance;

    if (alignment > 0.85) {
      const behind = Math.min(distance * 0.4, 4);
      return { x: seen.x - shotX * behind, z: seen.z - shotZ * behind };
    }

    let x = seen.x - shotX * 5;
    let z = seen.z - shotZ * 5;
    if (alignment < 0.1) {
      const across = ballX * shotZ - ballZ * shotX;
      let side = across > 0 ? -1 : 1;
      if (Math.abs(seen.x + shotZ * side * 4) > field.halfWidth - 2) side = -side;
      x += shotZ * side * 4;
      z -= shotX * side * 4;
    }
    return { x: clamp(x, field.halfWidth - 2.5), z: clamp(z, field.halfLength - 2.5) };
  }

  function steerTo(target) {
    const x = target.x - car.position.x;
    const z = target.z - car.position.z;
    const desired = Math.atan2(-x, -z);
    const error = Math.atan2(Math.sin(desired - car.heading), Math.cos(desired - car.heading));
    const size = Math.abs(error);

    if (size > 2.2 && Math.hypot(x, z) < 9) {
      return { throttle: -1, steer: -Math.sign(error), brake: false };
    }

    const curve = size < Math.PI / 2 ? Math.sin(size) : 1;
    const turnRadius = Math.hypot(x, z) / Math.max(2 * curve, 0.01);
    const safeSpeed = Math.max(turnRadius * carSettings.turnRate * 0.8, 5);
    const throttle = clamp((safeSpeed - car.speed) * 0.5, 1);
    return { throttle: throttle, steer: clamp(error * 2.5, 1), brake: false };
  }

  return {
    setLevel: function (value) {
      level = value;
      car.power = value.power;
    },
    reset: function () {
      reactionTimer = 0;
      stuckTime = 0;
      escapeTime = 0;
    },
    decide: function (dt) {
      reactionTimer -= dt;
      if (reactionTimer <= 0) {
        observe();
        reactionTimer = level.reaction;
      }

      if (escapeTime > 0) {
        escapeTime -= dt;
        return { throttle: -1, steer: escapeSteer, brake: false };
      }

      stuckTime += dt;
      if (Math.hypot(car.position.x - anchorX, car.position.z - anchorZ) > 1.5) {
        anchorX = car.position.x;
        anchorZ = car.position.z;
        stuckTime = 0;
      }
      if (stuckTime > 1) {
        stuckTime = 0;
        escapeTime = 0.8;
        escapeSteer = Math.random() < 0.5 ? -1 : 1;
      }
      return steerTo(chooseTarget());
    }
  };
};
