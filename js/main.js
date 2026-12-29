(function () {
  const config = Game.config;
  const canvas = document.getElementById('scene');
  const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9fd3f0);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x6b8f71, 1.6));

  const sun = new THREE.DirectionalLight(0xfff4dc, 2.6);
  sun.position.set(18, 34, 16);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -34;
  sun.shadow.camera.right = 34;
  sun.shadow.camera.top = 34;
  sun.shadow.camera.bottom = -34;
  sun.shadow.camera.far = 90;
  sun.shadow.normalBias = 0.04;
  scene.add(sun);

  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 200);
  const cameraTarget = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  const lookPoint = new THREE.Vector3();

  const arena = {
    ball: Game.createBall(),
    goals: [Game.createGoal(-1), Game.createGoal(1)]
  };
  scene.add(Game.createField(), arena.ball.mesh);
  arena.goals.forEach(function (goal) {
    scene.add(goal.mesh);
  });

  const profile = Game.createProfile();
  const hud = Game.createHud();
  const menu = Game.createMenu(profile, {
    onSolo: startSolo,
    onCreateRoom: createRoom,
    onJoinRoom: joinRoom,
    onResume: resume,
    onLeave: leaveToMenu
  });
  const lobby = Game.createLobby({
    onSize: function (size) {
      room.setTeamSize(size);
    },
    onTeam: function (team) {
      room.setTeam(team);
    },
    onShuffle: function () {
      room.shuffle();
    },
    onStart: function () {
      room.start();
    },
    onLeave: leaveToMenu
  });
  const input = Game.createInput({
    isPlaying: function () {
      return playing;
    },
    onRestart: restart,
    onMenu: toggleMenu
  });

  let match = null;
  let slots = [];
  let localIndex = 0;
  let room = null;
  let roomMatch = 0;
  let playing = false;
  let matchActive = false;
  let shownScorer = -1;
  let accumulator = 0;
  let previousTime = null;
  let tick = 0;
  let sentTick = 0;
  let sentControls = '';
  let pendingControls = [];

  function updateCamera(blend) {
    const place = match.cars[localIndex].mesh;
    const sin = Math.sin(place.rotation.y);
    const cos = Math.cos(place.rotation.y);
    cameraTarget.set(place.position.x + sin * 9.5, 6, place.position.z + cos * 9.5);
    lookTarget.set(place.position.x - sin * 6, 0.8, place.position.z - cos * 6);
    camera.position.lerp(cameraTarget, blend);
    lookPoint.lerp(lookTarget, blend);
    camera.lookAt(lookPoint);
  }

  function teamName(team) {
    const players = slots.filter(function (slot) {
      return slot.team === team;
    });
    return players.length === 1 ? players[0].name || 'Siz' : config.teams[team].label;
  }

  function showSlots(nextSlots) {
    slots.forEach(function (slot, index) {
      const next = nextSlots[index];
      if (room && slot.name !== next.name) match.cars[index].setName(next.name);
    });
    slots = nextSlots;
    hud.setTeams([teamName(0), teamName(1)]);
  }

  function beginMatch(nextSlots, nextIndex, botLevel) {
    if (match) match.dispose();
    match = Game.createMatch(scene, arena, nextSlots, botLevel);
    localIndex = nextIndex;
    slots = nextSlots;
    if (room) {
      slots.forEach(function (slot, index) {
        if (index !== localIndex) match.cars[index].setName(slot.name);
      });
    }
    tick = 0;
    sentTick = 0;
    sentControls = '';
    pendingControls = [];
    hud.setTeams([teamName(0), teamName(1)]);
    showProgress();
    updateCamera(1);
  }

  function showProgress() {
    const scorer = match.getScorer();
    hud.setScore(match.score);
    if (scorer === shownScorer) return;
    shownScorer = scorer;
    if (scorer < 0) {
      hud.hideGoal();
      updateCamera(1);
      return;
    }
    const name = teamName(scorer);
    hud.showGoal(name === 'Siz' ? 'Siz qol vurdunuz' : name + ' qol vurdu', scorer);
  }

  function hideGoal() {
    shownScorer = -1;
    hud.hideGoal();
  }

  function winnerText(team) {
    const name = teamName(team);
    return name === 'Siz' ? 'Siz qalib gəldiniz!' : name + ' qalib gəldi!';
  }

  function createSoloSlots(details) {
    return [
      { team: 0, name: details.name, plate: details.plate, bot: false },
      { team: 1, name: 'Kompüter', plate: '', bot: true }
    ];
  }

  function startSolo(levelKey, details) {
    hideGoal();
    beginMatch(createSoloSlots(details), 0, levelKey);
    hud.setLevel(config.levels[levelKey].label);
    menu.setStatus('', false);
    matchActive = true;
    play();
  }

  function play() {
    input.clear();
    menu.close();
    playing = true;
  }

  function resume() {
    if (room) {
      room.setPaused(false);
    } else {
      play();
    }
  }

  function toggleMenu() {
    if (!matchActive) return;
    if (room) {
      room.setPaused(playing);
    } else if (playing) {
      playing = false;
      menu.showMain('Fasilə', true);
    } else {
      play();
    }
  }

  function restart() {
    if (room && !room.isHost) {
      hud.showNotice('Oyunu yalnız otaq sahibi yenidən başlada bilər');
      return;
    }
    match.restart();
    showProgress();
    updateCamera(1);
  }

  function finishMatch() {
    const winner = match.score[0] > match.score[1] ? 0 : 1;
    if (room) {
      room.finish(winner);
      return;
    }
    playing = false;
    matchActive = false;
    hideGoal();
    menu.showMain(winnerText(winner), false);
  }

  function openRoom(create) {
    if (!config.network.relayUrl || window.location.protocol === 'file:') {
      menu.setStatus('Birgə oyun yalnız saytda işləyir.', false);
      return;
    }
    playing = false;
    matchActive = false;
    roomMatch = 0;
    hideGoal();
    hud.setLevel('');
    menu.setStatus('Qoşulur...', true);
    menu.showMain('Maşın futbolu', false);
    try {
      room = create({
        onRoom: showRoom,
        onState: applyState,
        onReplaced: function (index) {
          match.addDriver(index, config.network.botLevel);
        },
        onNotice: hud.showNotice,
        onFail: function (text) {
          closeRoom();
          menu.showMain('Maşın futbolu', false);
          menu.setStatus(text, false);
        }
      });
    } catch (error) {
      closeRoom();
      menu.setStatus('Bu brauzer birgə oyunu dəstəkləmir.', false);
    }
  }

  function createRoom(teamSize, details) {
    openRoom(function (events) {
      return Game.createRoomHost(details, teamSize, events);
    });
  }

  function joinRoom(code, details) {
    openRoom(function (events) {
      return Game.createRoomGuest(code, details, events);
    });
  }

  function closeRoom() {
    const current = room;
    room = null;
    playing = false;
    matchActive = false;
    hideGoal();
    if (current) current.close();
  }

  function leaveToMenu() {
    closeRoom();
    menu.setStatus('', false);
    menu.showMain('Maşın futbolu', false);
  }

  function showRoom(view) {
    menu.setStatus('', false);
    if (view.phase === 'lobby') {
      const isResult = view.winner >= 0 && roomMatch > 0;
      const wasPlaying = matchActive;
      playing = false;
      matchActive = false;
      hideGoal();
      lobby.render(view, room.isHost, room.code);
      menu.showRoom(isResult ? winnerText(view.winner) : 'Gözləmə otağı');
      if (wasPlaying) input.clear();
      return;
    }

    if (view.match !== roomMatch) {
      roomMatch = view.match;
      hideGoal();
      beginMatch(view.players, view.you, room.isHost ? config.network.botLevel : '');
    } else {
      showSlots(view.players);
    }
    matchActive = true;
    if (view.paused) {
      playing = false;
      pendingControls = [];
      if (room.isHost) room.sendState(match.save());
      menu.showPause('Fasilə: ' + view.pausedBy);
    } else if (!playing) {
      play();
    }
  }

  function applyState(state) {
    if (state.match !== roomMatch || state.cars.length !== match.cars.length) return;
    pendingControls = pendingControls.filter(function (item) {
      return item.tick > state.tick;
    }).slice(-config.network.maxReplaySteps);
    match.reconcile(state, localIndex, pendingControls, config.step);
    showProgress();
  }

  function stepGuest(dt) {
    const controls = input.read();
    const signature = Game.protocol.packControls(controls).join();
    tick += 1;
    pendingControls.push(Object.assign({ tick: tick }, controls));
    if (pendingControls.length > config.network.maxReplaySteps) pendingControls.shift();
    if (signature !== sentControls || tick - sentTick >= config.network.stepsPerMessage) {
      room.sendInput(tick, controls);
      sentControls = signature;
      sentTick = tick;
    }
    match.predict(localIndex, controls, dt);
  }

  function stepAuthority(dt) {
    const event = match.advance(function (index) {
      return index === localIndex ? input.read() : room.readControls(index);
    }, dt);
    if (event) showProgress();
    if (room) {
      tick += 1;
      room.countStep();
      if (event || tick % config.network.stepsPerMessage === 0) room.sendState(match.save());
    }
    if (event === 'finish') finishMatch();
  }

  function step(dt) {
    if (room && !room.isHost) {
      stepGuest(dt);
    } else {
      stepAuthority(dt);
    }
  }

  function resize() {
    const width = window.innerWidth;
    const height = Math.max(1, window.innerHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function frame(time) {
    const elapsed = previousTime === null ? 0 : Math.min((time - previousTime) / 1000, 0.1);
    previousTime = time;
    accumulator = playing ? accumulator + elapsed : 0;
    while (playing && accumulator >= config.step) {
      step(config.step);
      accumulator -= config.step;
    }
    match.draw(playing ? elapsed : 0);
    updateCamera(1 - Math.exp(-6 * elapsed));
    renderer.render(scene, camera);
    window.requestAnimationFrame(frame);
  }

  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && room && playing) room.setPaused(true);
  });
  window.addEventListener('pagehide', function () {
    if (room) closeRoom();
  });

  resize();
  beginMatch(createSoloSlots(profile.read()), 0, 'medium');
  menu.showMain('Maşın futbolu', false);
  window.requestAnimationFrame(frame);
})();
