export const G = { STATIC: 1, CARGO: 2, PLAYER: 4, GATE: 8, OFF: 16, BRIDGE: 32, DEBRIS: 64 };
export const groups = (member, filter) => ((member << 16) | filter) >>> 0;
export const GR = {
  static: groups(G.STATIC, G.CARGO | G.PLAYER | G.DEBRIS),
  off: groups(G.OFF, G.CARGO | G.PLAYER | G.DEBRIS),
  bridge: groups(G.BRIDGE, G.CARGO | G.PLAYER | G.DEBRIS),
  rope: groups(G.BRIDGE, G.CARGO),
  gate: groups(G.GATE, G.CARGO | G.PLAYER | G.DEBRIS),
  cargo: groups(G.CARGO, G.STATIC | G.PLAYER | G.GATE | G.OFF | G.BRIDGE),
  cargoLoose: groups(G.CARGO, G.STATIC | G.PLAYER | G.GATE | G.OFF), // 탈것 틈에 낀 목을 뺄 때: 탈것만 통과한다
  duck: groups(G.CARGO, G.PLAYER | G.GATE), // 숙인 기린 목
  player: groups(G.PLAYER, G.STATIC | G.PLAYER | G.CARGO | G.GATE | G.OFF | G.BRIDGE),
  playerFlat: groups(G.PLAYER, G.STATIC | G.OFF | G.BRIDGE),
  none: groups(G.PLAYER, 0), // 비눗방울 안: 아무것에도 안 부딪힌다
  playerGhost: groups(G.PLAYER, G.STATIC | G.GATE | G.OFF | G.BRIDGE),
  debris: groups(G.DEBRIS, G.STATIC | G.OFF | G.BRIDGE | G.GATE),
  groundRay: groups(G.PLAYER, G.STATIC | G.CARGO | G.OFF | G.BRIDGE | G.GATE),
  groundRayHold: groups(G.PLAYER, G.STATIC | G.OFF | G.BRIDGE | G.GATE),
  pathRay: groups(G.PLAYER, G.STATIC | G.BRIDGE), // 디디고 설 길만. 길옆 비탈은 뺀다
  cargoRay: groups(G.PLAYER, G.CARGO),
  viewRay: groups(G.DEBRIS, G.STATIC | G.OFF | G.GATE | G.BRIDGE), // 연기할 때 어느 쪽이 트여 있는지
  worldRay: groups(G.DEBRIS, G.STATIC | G.OFF | G.BRIDGE),
};
