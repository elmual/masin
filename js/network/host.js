Game.createRoomHost = function (profile, teamSize, events) {
  const settings = Game.config.network;
  const protocol = Game.protocol;
  const code = protocol.createCode();
  const links = new Map();
  const room = { teamSize: teamSize, phase: 'lobby', match: 0, winner: -1, paused: false, pausedBy: '' };
  let members = [createMember(profile, 0, null)];
  let slots = [];
  let ready = false;
  let closed = false;

  function createMember(details, team, link) {
    return {
      name: details.name || 'Oyunçu',
      plate: details.plate,
      team: team,
      link: link,
      controls: { throttle: 0, steer: 0, brake: false },
      tick: 0,
      age: 0
    };
  }

  function describe(viewer) {
    const list = room.phase === 'match' ? slots : members;
    return {
      type: 'room',
      teamSize: room.teamSize,
      phase: room.phase,
      match: room.match,
      winner: room.winner,
      paused: room.paused,
      pausedBy: room.pausedBy,
      you: room.phase === 'match'
        ? slots.findIndex(function (slot) { return slot.member === viewer; })
        : members.indexOf(viewer),
      players: list.map(function (item) {
        return { team: item.team, name: item.name, plate: item.plate, bot: item.bot === true };
      })
    };
  }

  function publish() {
    if (closed) return;
    members.forEach(function (member) {
      if (member.link) member.link.send(describe(member));
    });
    if (ready) events.onRoom(describe(members[0]));
  }

  function countTeam(team) {
    return members.filter(function (member) {
      return member.team === team;
    }).length;
  }

  function changeTeam(member, team) {
    if (room.phase !== 'lobby' || room.teamSize < 2 || member.team === team) return;
    if (countTeam(team) >= room.teamSize) return;
    member.team = team;
    publish();
  }

  function setPaused(member, paused) {
    if (room.phase !== 'match' || room.paused === paused) return;
    room.paused = paused;
    room.pausedBy = paused ? member.name : '';
    publish();
  }

  function addMember(link, message) {
    let reason = '';
    if (message.version !== settings.version || !message.plate) reason = 'version';
    else if (room.phase === 'match') reason = 'playing';
    else if (members.length >= room.teamSize * 2) reason = 'full';
    if (reason) {
      link.send({ type: 'reject', reason: reason });
      window.setTimeout(link.close, 500);
      return null;
    }
    const member = createMember(message, countTeam(0) <= countTeam(1) ? 0 : 1, link);
    members.push(member);
    publish();
    return member;
  }

  function removeMember(member) {
    members = members.filter(function (item) {
      return item !== member;
    });
    if (closed) return;
    const index = slots.findIndex(function (slot) {
      return slot.member === member;
    });
    if (room.phase === 'match' && index >= 0) {
      slots[index] = { team: member.team, name: 'Kompüter', plate: member.plate, bot: true, member: null };
      events.onReplaced(index);
      if (room.paused && room.pausedBy === member.name) {
        room.paused = false;
        room.pausedBy = '';
      }
    }
    events.onNotice(member.name + ' oyundan çıxdı');
    publish();
  }

  function handleMessage(member, message) {
    if (message.type === 'team') {
      changeTeam(member, message.team);
    } else if (message.type === 'pause') {
      setPaused(member, message.paused);
    } else if (message.type === 'input') {
      member.controls = message.controls;
      member.tick = message.tick;
      member.age = 0;
    }
  }

  function accept(id) {
    let member = null;
    let refused = false;
    const connection = {
      send: function (message, canSkip) {
        relay.send({ to: id, data: message }, canSkip);
      },
      close: function () {
        relay.send({ to: id, close: true });
      }
    };
    const link = Game.createLink(connection, protocol.readGuestMessage, {
      onMessage: function (message) {
        if (member) {
          handleMessage(member, message);
        } else if (message.type === 'hello' && !refused) {
          member = addMember(link, message);
          refused = !member;
        }
      },
      onClose: function () {
        links.delete(id);
        if (member) removeMember(member);
      }
    });
    links.set(id, link);
    window.setTimeout(function () {
      if (!member) link.close();
    }, settings.connectTimeout);
  }

  function handleRelay(message) {
    if (typeof message !== 'object' || message === null || typeof message.from !== 'string') return;
    const link = links.get(message.from);
    if (message.event === 'open') {
      if (!link) accept(message.from);
    } else if (link && message.event === 'close') {
      link.close();
    } else if (link) {
      link.receive(message.data);
    }
  }

  function close() {
    if (closed) return;
    closed = true;
    window.clearTimeout(openTimer);
    relay.close();
    Array.from(links.values()).forEach(function (link) {
      link.close();
    });
  }

  function fail(text) {
    if (closed) return;
    close();
    events.onFail(text);
  }

  const relay = Game.openRelay(code, 'host', {
    onOpen: function () {
      window.clearTimeout(openTimer);
      ready = true;
      publish();
    },
    onMessage: handleRelay,
    onClose: function () {
      fail(ready
        ? 'Serverlə bağlantı kəsildi, otaq bağlandı.'
        : 'Otaq yaratmaq alınmadı. İnternet bağlantısını yoxlayın.');
    }
  });
  const openTimer = window.setTimeout(function () {
    fail('Server cavab vermir. Bir az sonra yenidən cəhd edin.');
  }, settings.connectTimeout);

  return {
    isHost: true,
    code: code,
    close: close,
    setTeam: function (team) {
      changeTeam(members[0], team);
    },
    setPaused: function (paused) {
      setPaused(members[0], paused);
    },
    setTeamSize: function (size) {
      if (room.phase !== 'lobby' || members.length > size * 2) return;
      room.teamSize = size;
      members.forEach(function (member, index) {
        member.team = index % 2;
      });
      publish();
    },
    shuffle: function () {
      if (room.phase !== 'lobby') return;
      const order = members.map(function (member) {
        return { member: member, key: Math.random() };
      }).sort(function (a, b) {
        return a.key - b.key;
      });
      order.forEach(function (item, index) {
        item.member.team = index % 2;
      });
      publish();
    },
    start: function () {
      if (room.phase !== 'lobby' || members.length < 2) return;
      slots = [];
      [0, 1].forEach(function (team) {
        const players = members.filter(function (member) {
          return member.team === team;
        });
        for (let i = 0; i < room.teamSize; i += 1) {
          const member = players[i];
          slots.push(member
            ? { team: team, name: member.name, plate: member.plate, bot: false, member: member }
            : { team: team, name: 'Kompüter', plate: '', bot: true, member: null });
        }
      });
      members.forEach(function (member) {
        member.controls = { throttle: 0, steer: 0, brake: false };
        member.tick = 0;
        member.age = 0;
      });
      room.phase = 'match';
      room.match += 1;
      room.winner = -1;
      room.paused = false;
      room.pausedBy = '';
      publish();
    },
    finish: function (winner) {
      room.phase = 'lobby';
      room.winner = winner;
      room.paused = false;
      room.pausedBy = '';
      publish();
    },
    readControls: function (index) {
      const member = slots[index].member;
      if (!member || member.age > settings.inputTimeoutSteps) {
        return { throttle: 0, steer: 0, brake: false };
      }
      return member.controls;
    },
    countStep: function () {
      members.forEach(function (member) {
        member.age += 1;
      });
    },
    sendState: function (state) {
      const message = protocol.packState(state);
      members.forEach(function (member) {
        if (!member.link) return;
        member.link.send(Object.assign({}, message, {
          match: room.match,
          tick: member.tick + member.age
        }), true);
      });
    }
  };
};
