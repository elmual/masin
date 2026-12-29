Game.createRoomGuest = function (code, profile, events) {
  const settings = Game.config.network;
  const protocol = Game.protocol;
  const reasons = {
    full: 'Otaq doludur.',
    playing: 'Oyun artıq başlayıb. Bitəndən sonra yenidən cəhd edin.',
    version: 'Oyunun versiyaları fərqlidir. Səhifəni yeniləyin.'
  };
  const peer = new Peer(protocol.createGuestId(), { debug: 0 });
  let link = null;
  let joined = false;
  let closed = false;

  const joinTimer = window.setTimeout(function () {
    fail('Qoşulmaq alınmadı. Otaq bağlana bilər və ya şəbəkə birbaşa bağlantıya icazə vermir.');
  }, settings.connectTimeout);

  function close() {
    if (closed) return;
    closed = true;
    window.clearTimeout(joinTimer);
    if (link) link.close();
    peer.destroy();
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

  function connect() {
    if (link || closed) return;
    const connection = peer.connect(settings.idPrefix + code, { serialization: 'json', reliable: true });
    link = Game.createLink(connection, protocol.readHostMessage, {
      onMessage: handleMessage,
      onClose: function () {
        fail(joined ? 'Otaqla bağlantı kəsildi.' : 'Qoşulmaq alınmadı.');
      }
    });
    connection.on('open', function () {
      link.send({
        type: 'hello',
        version: settings.version,
        name: profile.name,
        plate: profile.plate
      });
    });
  }

  peer.on('open', connect);
  peer.on('error', function (error) {
    if (joined) return;
    fail(error.type === 'peer-unavailable'
      ? 'Belə otaq tapılmadı. Linki yoxlayın.'
      : 'Qoşulmaq alınmadı. İnternet bağlantısını yoxlayın.');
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
