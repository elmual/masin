Game.protocol = (function () {
  const settings = Game.config.network;
  const rules = Game.profileRules;
  const codeLetters = 'abcdefghjkmnpqrstuvwxyz23456789';
  const maxDistance = 100;
  const maxTick = 1e9;

  function isObject(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }

  function isNumber(value, limit) {
    return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= limit;
  }

  function isInteger(value, min, max) {
    return Number.isInteger(value) && value >= min && value <= max;
  }

  function isNumberList(value, limits) {
    return Array.isArray(value) && value.length === limits.length && value.every(function (item, index) {
      return isNumber(item, limits[index]);
    });
  }

  function randomText(length) {
    const limit = 256 - (256 % codeLetters.length);
    const bytes = new Uint8Array(1);
    let text = '';
    while (text.length < length) {
      window.crypto.getRandomValues(bytes);
      if (bytes[0] < limit) text += codeLetters[bytes[0] % codeLetters.length];
    }
    return text;
  }

  function readCode(value) {
    const text = String(value).slice(0, 2000).trim();
    const marker = text.lastIndexOf('#room=');
    const code = (marker < 0 ? text : text.slice(marker + 6)).toLowerCase();
    const isValid = code.length === settings.codeLength && Array.from(code).every(function (letter) {
      return codeLetters.includes(letter);
    });
    return isValid ? code : '';
  }

  function packControls(controls) {
    return [controls.throttle, controls.steer, Number(controls.brake)];
  }

  function readControls(value) {
    if (!isNumberList(value, [1, 1, 1])) return null;
    return { throttle: value[0], steer: value[1], brake: value[2] === 1 };
  }

  function readGuestMessage(message) {
    if (!isObject(message)) return null;
    switch (message.type) {
      case 'ping':
        return { type: 'ping' };
      case 'hello': {
        if (typeof message.name !== 'string' || typeof message.plate !== 'string') return null;
        return {
          type: 'hello',
          version: message.version,
          name: rules.cleanName(message.name),
          plate: rules.cleanPlate(message.plate)
        };
      }
      case 'team':
        return isInteger(message.team, 0, 1) ? { type: 'team', team: message.team } : null;
      case 'pause':
        return typeof message.paused === 'boolean' ? { type: 'pause', paused: message.paused } : null;
      case 'input': {
        const controls = readControls(message.controls);
        if (!controls || !isInteger(message.tick, 0, maxTick)) return null;
        return { type: 'input', tick: message.tick, controls: controls };
      }
      default:
        return null;
    }
  }

  function readPlayer(value) {
    if (!isObject(value) || !isInteger(value.team, 0, 1)) return null;
    if (typeof value.name !== 'string' || typeof value.plate !== 'string') return null;
    return {
      team: value.team,
      name: rules.cleanName(value.name),
      plate: rules.cleanPlate(value.plate),
      bot: value.bot === true
    };
  }

  function readRoom(message) {
    if (!Array.isArray(message.players) || message.players.length > 4) return null;
    const players = message.players.map(readPlayer);
    const isValid = players.every(Boolean) &&
      isInteger(message.teamSize, 1, 2) &&
      (message.phase === 'lobby' || message.phase === 'match') &&
      isInteger(message.match, 0, maxTick) &&
      isInteger(message.winner, -1, 1) &&
      isInteger(message.you, 0, players.length - 1) &&
      typeof message.pausedBy === 'string';
    if (!isValid) return null;
    return {
      type: 'room',
      teamSize: message.teamSize,
      phase: message.phase,
      match: message.match,
      winner: message.winner,
      you: message.you,
      paused: message.paused === true,
      pausedBy: rules.cleanName(message.pausedBy),
      players: players
    };
  }

  function readState(message) {
    const ballLimits = [maxDistance, maxDistance, maxDistance, 1000, 1000, 1000, 2, 2, 2, 2];
    const carLimits = [maxDistance, maxDistance, 1e6, 1000, 1, 1000, 1, 1];
    if (!Array.isArray(message.cars) || !Array.isArray(message.controls)) return null;
    if (message.cars.length > 4 || message.cars.length !== message.controls.length) return null;
    const controls = message.controls.map(readControls);
    const isValid = controls.every(Boolean) &&
      isInteger(message.match, 0, maxTick) &&
      isInteger(message.tick, 0, maxTick + 1000) &&
      isInteger(message.scorer, -1, 1) &&
      isNumberList(message.ball, ballLimits) &&
      isNumberList(message.score, [99, 99]) &&
      message.cars.every(function (car) {
        return isNumberList(car, carLimits);
      });
    if (!isValid) return null;
    return {
      type: 'state',
      match: message.match,
      tick: message.tick,
      scorer: message.scorer,
      score: message.score,
      ball: message.ball,
      cars: message.cars,
      controls: controls
    };
  }

  function readHostMessage(message) {
    if (!isObject(message)) return null;
    switch (message.type) {
      case 'ping':
        return { type: 'ping' };
      case 'reject':
        return ['full', 'playing', 'version'].includes(message.reason)
          ? { type: 'reject', reason: message.reason }
          : null;
      case 'room':
        return readRoom(message);
      case 'state':
        return readState(message);
      default:
        return null;
    }
  }

  function round(value) {
    return Math.round(value * 1e4) / 1e4;
  }

  return {
    createCode: function () {
      return randomText(settings.codeLength);
    },
    createGuestId: function () {
      return settings.idPrefix + 'guest-' + randomText(20);
    },
    readCode: readCode,
    packControls: packControls,
    packState: function (state) {
      return {
        type: 'state',
        scorer: state.scorer,
        score: state.score,
        ball: state.ball.map(round),
        cars: state.cars.map(function (car) {
          return car.map(round);
        }),
        controls: state.controls.map(packControls)
      };
    },
    readGuestMessage: readGuestMessage,
    readHostMessage: readHostMessage
  };
})();
