window.Game = window.Game || {};

Game.config = {
  field: { halfWidth: 15, halfLength: 24, wallHeight: 1.2 },
  goal: { halfWidth: 5, height: 4, depth: 4, postRadius: 0.15, carDepth: 2 },
  ball: {
    radius: 1,
    gravity: 22,
    rollingFriction: 0.55,
    groundBounce: 0.55,
    wallBounce: 0.7,
    netBounce: 0.15,
    minWallSpeed: 1.5,
    maxSpeed: 40
  },
  car: {
    halfWidth: 1.1,
    halfLength: 2.1,
    height: 1.65,
    startDistance: 15,
    startSpread: 5,
    acceleration: 20,
    brake: 38,
    drag: 0.9,
    maxSpeed: 19,
    maxReverse: 9,
    turnRate: 2.4,
    wheelRadius: 0.45,
    bumperBounce: 0.3
  },
  hit: { bounce: 0.45, lift: 0.16, maxLift: 3.5, maxRise: 7, carSlowdown: 0.12 },
  teams: [
    { label: 'Ağ komanda', color: 0xdde6f2, startSide: 1 },
    { label: 'Mavi komanda', color: 0x1f6fd6, startSide: -1 }
  ],
  levels: {
    easy: { label: 'Zəif', power: 0.5, reaction: 0.9, aimError: 5, prediction: 0 },
    medium: { label: 'Orta', power: 0.66, reaction: 0.35, aimError: 2, prediction: 0.4 },
    hard: { label: 'Güclü', power: 1, reaction: 0.05, aimError: 0.2, prediction: 1 }
  },
  banners: [
    { text: 'Seyidin dönəri 3 manat', background: '#c8321f', color: '#ffffff' },
    { text: 'ASPA-nın uşaqları', background: '#12507f', color: '#ffffff' },
    { text: 'Maşın futbolu', background: '#ffd052', color: '#0c2030' },
    { text: 'UPD qəsəbəsi', background: '#1f7a4a', color: '#ffffff' },
    { text: 'Uduzan qoturdu', background: '#17191c', color: '#ffd052' }
  ],
  goalsToWin: 5,
  step: 1 / 120,
  goalPause: 2.5,
  network: {
    version: 1,
    idPrefix: 'car-football-',
    codeLength: 10,
    botLevel: 'medium',
    stepsPerMessage: 4,
    maxReplaySteps: 60,
    inputTimeoutSteps: 120,
    snapDistance: 4,
    maxBufferedBytes: 16384,
    maxMessagesPerSecond: 200,
    maxPendingConnections: 8,
    connectTimeout: 20000,
    silenceTimeout: 10000
  }
};
