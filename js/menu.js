Game.createMenu = function (profile, actions) {
  const menu = document.getElementById('menu');
  const title = document.getElementById('menu-title');
  const views = {
    main: document.getElementById('main-view'),
    room: document.getElementById('room-view'),
    pause: document.getElementById('pause-view')
  };
  const status = document.getElementById('menu-status');
  const resumeButton = document.getElementById('resume');
  const roomResumeButton = document.getElementById('room-resume');
  const codeInput = document.getElementById('room-code');
  const joinForm = document.getElementById('join-form');
  const levelButtons = Array.from(document.querySelectorAll('[data-level]'));
  const createButtons = Array.from(document.querySelectorAll('[data-create]'));
  const networkControls = createButtons.concat(codeInput, document.getElementById('join-room'));

  function withProfile(action) {
    const details = profile.commit();
    if (details) action(details);
  }

  function readHash() {
    const code = Game.protocol.readCode(window.location.hash);
    if (code) codeInput.value = code;
    return code;
  }

  function mainButton() {
    if (!resumeButton.hidden) return resumeButton;
    return codeInput.value ? document.getElementById('join-room') : levelButtons[0];
  }

  function focusNextOnEnter(input, next) {
    input.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter' || event.isComposing) return;
      event.preventDefault();
      next().focus();
    });
  }

  function show(view, text) {
    Object.keys(views).forEach(function (key) {
      views[key].hidden = key !== view;
    });
    title.textContent = text;
    menu.hidden = false;
  }

  levelButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      withProfile(function (details) {
        actions.onSolo(button.dataset.level, details);
      });
    });
  });
  createButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      withProfile(function (details) {
        actions.onCreateRoom(Number(button.dataset.create), details);
      });
    });
  });
  joinForm.addEventListener('submit', function (event) {
    event.preventDefault();
    const code = Game.protocol.readCode(codeInput.value);
    if (!code) {
      status.textContent = 'Otağın linkini və ya kodunu düzgün yazın.';
      codeInput.focus();
      return;
    }
    withProfile(function (details) {
      actions.onJoinRoom(code, details);
    });
  });
  resumeButton.addEventListener('click', actions.onResume);
  roomResumeButton.addEventListener('click', actions.onResume);
  document.getElementById('pause-leave').addEventListener('click', actions.onLeave);
  focusNextOnEnter(profile.nameInput, function () {
    return profile.plateInput;
  });
  focusNextOnEnter(profile.plateInput, mainButton);
  window.addEventListener('hashchange', readHash);
  readHash();

  return {
    showMain: function (text, canResume) {
      resumeButton.hidden = !canResume;
      show('main', text);
      (profile.read().name ? mainButton() : profile.nameInput).focus();
    },
    showRoom: function (text) {
      show('room', text);
    },
    showPause: function (text) {
      show('pause', text);
      roomResumeButton.focus();
    },
    setStatus: function (text, isBusy) {
      status.textContent = text;
      networkControls.forEach(function (control) {
        control.disabled = isBusy;
      });
    },
    close: function () {
      menu.hidden = true;
      if (document.activeElement) document.activeElement.blur();
    }
  };
};
