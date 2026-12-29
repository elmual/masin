Game.openRelay = function (code, role, events) {
  const socket = new WebSocket(Game.config.network.relayUrl + '/room/' + code + '?role=' + role);
  let closed = false;

  socket.addEventListener('open', function () {
    if (!closed) events.onOpen();
  });
  socket.addEventListener('message', function (event) {
    if (closed || typeof event.data !== 'string') return;
    let message;
    try {
      message = JSON.parse(event.data);
    } catch (error) {
      return;
    }
    events.onMessage(message);
  });
  socket.addEventListener('close', function (event) {
    if (closed) return;
    closed = true;
    events.onClose(event.code);
  });

  return {
    send: function (message, canSkip) {
      if (closed || socket.readyState !== WebSocket.OPEN) return;
      if (canSkip && socket.bufferedAmount > Game.config.network.maxBufferedBytes) return;
      socket.send(JSON.stringify(message));
    },
    close: function () {
      closed = true;
      socket.close();
    }
  };
};
