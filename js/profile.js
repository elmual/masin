Game.profileRules = (function () {
  const maxNameLength = 16;
  const plateLetters = 'ABCDEFGHJKLMNOPRSTUVXYZ';

  function cleanName(value) {
    const text = String(value).slice(0, 200).replace(/\s+/g, ' ').replace(/\p{C}/gu, '').trim();
    return Array.from(text).slice(0, maxNameLength).join('').trim();
  }

  function cleanPlate(value) {
    const text = String(value).slice(0, 40).toUpperCase().replace(/İ/g, 'I').replace(/[\s-]/g, '');
    const parts = /^(\d{2})([A-Z]{2})(\d{3})$/.exec(text);
    return parts ? parts.slice(1).join(' ') : '';
  }

  function randomPlate() {
    function digits(count) {
      return String(Math.floor(Math.random() * Math.pow(10, count))).padStart(count, '0');
    }
    function letter() {
      return plateLetters[Math.floor(Math.random() * plateLetters.length)];
    }
    return digits(2) + ' ' + letter() + letter() + ' ' + digits(3);
  }

  return { maxNameLength, cleanName, cleanPlate, randomPlate };
})();

Game.createProfile = function () {
  const rules = Game.profileRules;
  const nameKey = 'car-football.player-name';
  const plateKey = 'car-football.plate';
  const nameInput = document.getElementById('player-name');
  const plateInput = document.getElementById('player-plate');
  const plateError = document.getElementById('plate-error');

  function load(key) {
    try {
      return window.localStorage.getItem(key) || '';
    } catch (error) {
      return '';
    }
  }

  function save(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (error) {
      return;
    }
  }

  function showPlateError(visible) {
    plateError.hidden = !visible;
    plateInput.setAttribute('aria-invalid', String(visible));
  }

  function checkPlate() {
    const plate = rules.cleanPlate(plateInput.value);
    if (plate) plateInput.value = plate;
    showPlateError(!plate);
    return plate;
  }

  nameInput.maxLength = rules.maxNameLength;
  nameInput.value = rules.cleanName(load(nameKey));
  plateInput.value = rules.cleanPlate(load(plateKey)) || rules.randomPlate();
  plateInput.addEventListener('change', checkPlate);
  plateInput.addEventListener('input', function () {
    showPlateError(false);
  });

  return {
    nameInput: nameInput,
    plateInput: plateInput,
    read: function () {
      return {
        name: rules.cleanName(nameInput.value),
        plate: rules.cleanPlate(plateInput.value)
      };
    },
    commit: function () {
      const plate = checkPlate();
      if (!plate) {
        plateInput.focus();
        return null;
      }
      const name = rules.cleanName(nameInput.value);
      nameInput.value = name;
      save(nameKey, name);
      save(plateKey, plate);
      return { name: name, plate: plate };
    }
  };
};
