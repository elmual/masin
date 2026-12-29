Game.createLink = function (connection, readMessage, events) {
  const settings = Game.config.network;
  let closed = false;
  let lastSeen = performance.now();
  let lastCheck = lastSeen;
  let windowStart = lastSeen;
  let received = 0;

  function send(message, canSkip) {
    if (closed || !connection.open) return;
    const channel = connection.dataChannel;
    if (canSkip && channel && channel.bufferedAmount > settings.maxBufferedBytes) return;
    connection.send(message);
  }

  function close() {
    if (closed) return;
    closed = true;
    window.clearInterval(timer);
    connection.close();
    events.onClose();
  }

  function isWithinRate(now) {
    if (now - windowStart > 1000) {
      windowStart = now;
      received = 0;
    }
    received += 1;
    return received <= settings.maxMessagesPerSecond;
  }

  const timer = window.setInterval(function () {
    const now = performance.now();
    if (!connection.open || now - lastCheck > 5000) lastSeen = now;
    lastCheck = now;
    if (now - lastSeen > settings.silenceTimeout) {
      close();
    } else {
      send({ type: 'ping' });
    }
  }, 1000);

  connection.on('data', function (data) {
    const now = performance.now();
    lastSeen = now;
    if (closed || !isWithinRate(now)) return;
    const message = readMessage(data);
    if (message && message.type !== 'ping') events.onMessage(message);
  });
  connection.on('close', close);
  connection.on('error', close);

  return { send: send, close: close };
};

Game.keepPeerReachable = function (peer) {
  peer.on('disconnected', function () {
    window.setTimeout(function () {
      if (!peer.destroyed && peer.disconnected) peer.reconnect();
    }, 2000);
  });
};
