Game.createRoomGuest = function (code, profile, events) {
  const settings = Game.config.network;
  const protocol = Game.protocol;
  const reasons = {
    full: 'Otaq doludur.',
    playing: 'Oyun artıq başlayıb. Bitəndən sonra yenidən cəhd edin.',
    version: 'Oyunun versiyaları fərqlidir. Səhifəni yeniləyin.'
  };
  let joined = false;
  let closed = false;

  const joinTimer = window.setTimeout(function () {
    fail('Otaq cavab vermir. Bir az sonra yenidən cəhd edin.');
  }, settings.connectTimeout);

  function close() {
    if (closed) return;
    closed = true;
    window.clearTimeout(joinTimer);
    link.close();
    relay.close();
  }

  function fail(text) {
    if (closed) return;
    close();
    events.onFail(text);
  }

  function handleMessage(message) {
    if (closed) return;
    if (message.type === 'reject') {
      fail(reasons[message.reason]);
    } else if (message.type === 'room') {
      joined = true;
      window.clearTimeout(joinTimer);
      events.onRoom(message);
    } else if (message.type === 'state' && joined) {
      events.onState(message);
    }
  }

  function describeClose(code) {
    if (code === 4004) return 'Belə otaq tapılmadı. Linki yoxlayın, otaq sahibinin səhifəsi açıq olmalıdır.';
    if (code === 4000) return 'Otaq sahibi çıxdı, otaq bağlandı.';
    if (code === 4008) return reasons.full;
    return joined ? 'Otaqla bağlantı kəsildi.' : 'Qoşulmaq alınmadı. İnternet bağlantısını yoxlayın.';
  }

  const relay = Game.openRelay(code, 'guest', {
    onOpen: function () {
      link.send({
        type: 'hello',
        version: settings.version,
        name: profile.name,
        plate: profile.plate
      });
    },
    onMessage: function (message) {
      link.receive(message);
    },
    onClose: function (closeCode) {
      fail(describeClose(closeCode));
    }
  });
  const link = Game.createLink(relay, protocol.readHostMessage, {
    onMessage: handleMessage,
    onClose: function () {
      fail(describeClose(0));
    }
  });

  return {
    isHost: false,
    code: code,
    close: close,
    setTeam: function (team) {
      link.send({ type: 'team', team: team });
    },
    setPaused: function (paused) {
      link.send({ type: 'pause', paused: paused });
    },
    sendInput: function (tick, controls) {
      link.send({ type: 'input', tick: tick, controls: protocol.packControls(controls) }, true);
    }
  };
};
