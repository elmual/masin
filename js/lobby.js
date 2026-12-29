Game.createLobby = function (actions) {
  const linkInput = document.getElementById('room-link');
  const copyButton = document.getElementById('copy-link');
  const hostControls = document.getElementById('host-controls');
  const sizeButtons = Array.from(document.querySelectorAll('[data-size]'));
  const teamLists = Array.from(document.querySelectorAll('[data-team-list]'));
  const teamButtons = Array.from(document.querySelectorAll('[data-team]'));
  const shuffleButton = document.getElementById('shuffle-teams');
  const startButton = document.getElementById('start-match');
  const hint = document.getElementById('room-hint');

  function createPlayer(player, isLocal) {
    const item = document.createElement('li');
    const name = document.createElement('span');
    const plate = document.createElement('span');
    name.className = 'player-name';
    name.textContent = player.name + (isLocal ? ' (siz)' : '');
    plate.className = 'player-plate';
    plate.textContent = player.plate;
    item.append(name, plate);
    return item;
  }

  function createEmptyPlace(teamSize) {
    const item = document.createElement('li');
    item.className = 'empty-place';
    item.textContent = teamSize > 1 ? 'Boş yer (kompüter)' : 'Rəqib gözlənilir';
    return item;
  }

  function describeHint(room, isHost) {
    if (room.players.length < 2) return 'Linki dostunuza göndərin və onun qoşulmasını gözləyin.';
    if (!isHost) return 'Otaq sahibinin oyunu başlatmasını gözləyin.';
    if (room.players.length < room.teamSize * 2) return 'Başlasanız, boş yerlərdə kompüter oynayacaq.';
    return 'Hamı yerindədir, başlaya bilərsiniz.';
  }

  copyButton.addEventListener('click', async function () {
    linkInput.select();
    try {
      await navigator.clipboard.writeText(linkInput.value);
      copyButton.textContent = 'Kopyalandı';
    } catch (error) {
      copyButton.textContent = 'Ctrl+C basın';
    }
    window.setTimeout(function () {
      copyButton.textContent = 'Kopyala';
    }, 2000);
  });
  sizeButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      actions.onSize(Number(button.dataset.size));
    });
  });
  teamButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      actions.onTeam(Number(button.dataset.team));
    });
  });
  shuffleButton.addEventListener('click', actions.onShuffle);
  startButton.addEventListener('click', actions.onStart);
  document.getElementById('leave-room').addEventListener('click', actions.onLeave);

  return {
    render: function (room, isHost, code) {
      const isLocalFile = window.location.protocol === 'file:';
      linkInput.value = isLocalFile ? code : window.location.href.split('#')[0] + '#room=' + code;
      hostControls.hidden = !isHost;
      startButton.hidden = !isHost;
      startButton.disabled = room.players.length < 2;
      shuffleButton.hidden = room.teamSize < 2;
      sizeButtons.forEach(function (button) {
        const size = Number(button.dataset.size);
        button.setAttribute('aria-pressed', String(size === room.teamSize));
        button.disabled = room.players.length > size * 2;
      });
      teamLists.forEach(function (list, team) {
        const items = [];
        room.players.forEach(function (player, index) {
          if (player.team === team) items.push(createPlayer(player, index === room.you));
        });
        const isFull = items.length >= room.teamSize;
        while (items.length < room.teamSize) items.push(createEmptyPlace(room.teamSize));
        list.replaceChildren.apply(list, items);
        teamButtons[team].hidden = room.teamSize < 2 || room.players[room.you].team === team;
        teamButtons[team].disabled = isFull;
      });
      hint.textContent = describeHint(room, isHost);
    }
  };
};
