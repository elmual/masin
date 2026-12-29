Game.createHud = function () {
  const labels = [document.getElementById('first-team'), document.getElementById('second-team')];
  const points = [document.getElementById('first-score'), document.getElementById('second-score')];
  const levelName = document.getElementById('level-name');
  const message = document.getElementById('goal-message');
  const scorer = document.getElementById('goal-scorer');
  const notice = document.getElementById('notice');
  let noticeTimer = 0;

  return {
    setTeams: function (names) {
      labels.forEach(function (label, index) {
        label.textContent = names[index];
      });
    },
    setScore: function (score) {
      points.forEach(function (point, index) {
        point.textContent = String(score[index]);
      });
    },
    setLevel: function (label) {
      levelName.textContent = label;
    },
    showGoal: function (text, team) {
      scorer.textContent = text;
      message.classList.toggle('by-second', team === 1);
      message.classList.add('visible');
    },
    hideGoal: function () {
      message.classList.remove('visible');
    },
    showNotice: function (text) {
      notice.textContent = text;
      notice.hidden = false;
      window.clearTimeout(noticeTimer);
      noticeTimer = window.setTimeout(function () {
        notice.hidden = true;
      }, 4000);
    }
  };
};
