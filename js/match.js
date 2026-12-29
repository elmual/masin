Game.createMatch = function (scene, arena, slots, bots) {
  const config = Game.config;
  const ball = arena.ball;
  const drivers = [];
  const score = [0, 0];
  let controls = slots.map(function () {
    return { throttle: 0, steer: 0, brake: false };
  });
  let pause = 0;
  let scorer = -1;

  const cars = slots.map(function (slot, index) {
    const team = config.teams[slot.team];
    const teammates = slots.filter(function (other) {
      return other.team === slot.team;
    });
    const place = teammates.indexOf(slot) - (teammates.length - 1) / 2;
    const car = Game.createCar(
      { color: team.color, plate: slot.plate },
      team.startSide,
      place * 2 * config.car.startSpread * team.startSide
    );
    scene.add(car.mesh);
    if (bots && slot.bot) drivers[index] = createDriver(car, bots);
    return car;
  });

  function createDriver(car, levelKey) {
    const driver = Game.createAi(car, ball, -car.startSide);
    driver.setLevel(config.levels[levelKey]);
    return driver;
  }

  function resetPositions() {
    pause = 0;
    scorer = -1;
    ball.reset();
    cars.forEach(function (car) {
      car.reset();
    });
    drivers.forEach(function (driver) {
      driver.reset();
    });
  }

  function restart() {
    score[0] = 0;
    score[1] = 0;
    resetPositions();
  }

  function advance(readControls, dt) {
    controls = cars.map(function (car, index) {
      return drivers[index] ? drivers[index].decide(dt) : readControls(index);
    });
    Game.physics.step(cars, ball, controls, dt);

    if (pause > 0) {
      pause -= dt;
      if (pause > 0) return null;
      if (Math.max(score[0], score[1]) >= config.goalsToWin) return 'finish';
      resetPositions();
      return 'reset';
    }

    scorer = arena.goals.findIndex(function (goal) {
      return goal.contains(ball);
    });
    if (scorer < 0) return null;
    score[scorer] += 1;
    pause = config.goalPause;
    return 'goal';
  }

  function predict(localIndex, localControls, dt) {
    controls[localIndex] = localControls;
    Game.physics.step(cars, ball, controls, dt);
  }

  function load(state) {
    ball.load(state.ball);
    cars.forEach(function (car, index) {
      car.load(state.cars[index]);
    });
    controls = state.controls.slice();
    score[0] = state.score[0];
    score[1] = state.score[1];
    scorer = state.scorer;
  }

  function reconcile(state, localIndex, pendingControls, dt) {
    const places = cars.map(function (car) {
      return { x: car.mesh.position.x, z: car.mesh.position.z, heading: car.mesh.rotation.y };
    });
    const ballPlace = ball.mesh.position.clone();

    load(state);
    pendingControls.forEach(function (item) {
      predict(localIndex, item, dt);
    });
    cars.forEach(function (car, index) {
      car.keepDrawnPlace(places[index].x, places[index].z, places[index].heading);
    });
    ball.keepDrawnPlace(ballPlace);
  }

  restart();

  return {
    cars: cars,
    score: score,
    restart: restart,
    advance: advance,
    predict: predict,
    reconcile: reconcile,
    getScorer: function () {
      return scorer;
    },
    save: function () {
      return {
        ball: ball.save(),
        cars: cars.map(function (car) {
          return car.save();
        }),
        controls: controls,
        score: score,
        scorer: scorer
      };
    },
    addDriver: function (index, levelKey) {
      drivers[index] = createDriver(cars[index], levelKey);
    },
    draw: function (dt) {
      ball.draw(dt);
      cars.forEach(function (car) {
        car.draw(dt);
      });
    },
    dispose: function () {
      cars.forEach(function (car) {
        scene.remove(car.mesh);
        car.dispose();
      });
    }
  };
};
