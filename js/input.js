Game.createInput = function (options) {
  const bindings = {
    KeyW: 'forward',
    ArrowUp: 'forward',
    KeyS: 'backward',
    ArrowDown: 'backward',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
    Space: 'brake'
  };
  const pressed = new Set();

  function isActive(action) {
    for (const code of pressed) {
      if (bindings[code] === action) return true;
    }
    return false;
  }

  window.addEventListener('keydown', function (event) {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.code === 'Escape' && !event.repeat) {
      options.onMenu();
      return;
    }
    if (!options.isPlaying()) return;
    if (event.code === 'KeyR' && !event.repeat) {
      options.onRestart();
      return;
    }
    if (bindings[event.code]) {
      pressed.add(event.code);
      event.preventDefault();
    }
  });

  window.addEventListener('keyup', function (event) {
    pressed.delete(event.code);
  });

  function clear() {
    pressed.clear();
  }

  window.addEventListener('blur', clear);

  return {
    clear: clear,
    read: function () {
      return {
        throttle: Number(isActive('forward')) - Number(isActive('backward')),
        steer: Number(isActive('left')) - Number(isActive('right')),
        brake: isActive('brake')
      };
    }
  };
};
