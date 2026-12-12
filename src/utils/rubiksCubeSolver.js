import Cube from 'cubejs';

// 奇藝標準配色：白頂黃底、綠前藍後、橘左紅右
export const COLORS = {
  W: { name: '白', hex: '#f8fafc' },
  Y: { name: '黃', hex: '#facc15' },
  G: { name: '綠', hex: '#22c55e' },
  B: { name: '藍', hex: '#3b82f6' },
  O: { name: '橘', hex: '#f97316' },
  R: { name: '紅', hex: '#ef4444' },
};

export const COLOR_SCHEMES = {
  standard: {
    id: 'standard',
    label: '標準配色（綠藍對面・紅橘對面｜橘左紅右）',
    desc: '白色朝上、綠色正對自己（橘左、紅右、藍後、黃底）',
    centers: { U: 'W', R: 'R', F: 'G', D: 'Y', L: 'O', B: 'B' },
  },
  gr_bo_ol: {
    id: 'gr_bo_ol',
    label: '綠紅對面・藍橘對面（橘左藍右）',
    desc: '白色朝上、綠色正對自己（橘左、藍右、紅後、黃底）',
    centers: { U: 'W', R: 'B', F: 'G', D: 'Y', L: 'O', B: 'R' },
  },
  gr_bo_bl: {
    id: 'gr_bo_bl',
    label: '綠紅對面・藍橘對面（藍左橘右）',
    desc: '白色朝上、綠色正對自己（藍左、橘右、紅後、黃底）',
    centers: { U: 'W', R: 'O', F: 'G', D: 'Y', L: 'B', B: 'R' },
  },
};

export const DEFAULT_CENTERS = COLOR_SCHEMES.standard.centers;

export function getFaceMeta(centers = DEFAULT_CENTERS) {
  return {
    U: { title: `頂面 (${COLORS[centers.U].name}心)`, offset: 0, center: centers.U },
    R: { title: `右面 (${COLORS[centers.R].name}心)`, offset: 9, center: centers.R },
    F: { title: `前面 (${COLORS[centers.F].name}心)`, offset: 18, center: centers.F },
    D: { title: `底面 (${COLORS[centers.D].name}心)`, offset: 27, center: centers.D },
    L: { title: `左面 (${COLORS[centers.L].name}心)`, offset: 36, center: centers.L },
    B: { title: `後面 (${COLORS[centers.B].name}心)`, offset: 45, center: centers.B },
  };
}

export const FACE_META = getFaceMeta(DEFAULT_CENTERS);

// 兒童白話指令對照表
export const MOVE_LABELS = {
  R: '右上',
  "R'": '右下',
  R2: '右轉2下',
  L: '左下',
  "L'": '左上',
  L2: '左轉2下',
  U: '頂左',
  "U'": '頂右',
  U2: '頂轉2下',
  D: '底右',
  "D'": '底左',
  D2: '底轉2下',
  F: '前右',
  "F'": '前左',
  F2: '前轉2下',
  B: '後左',
  "B'": '後右',
  B2: '後轉2下',
  y: '整顆左轉90°',
  "y'": '整顆右轉90°',
  y2: '整顆平轉180°',
  x: '整顆上翻90°',
  "x'": '整顆下翻90°',
  x2: '整顆上下翻轉180°（白底黃頂）',
};

export function createSolvedState(centers = DEFAULT_CENTERS) {
  const s = new Array(54);
  const metaMap = getFaceMeta(centers);
  for (const meta of Object.values(metaMap)) {
    for (let i = 0; i < 9; i++) s[meta.offset + i] = meta.center;
  }
  return s;
}

export function cloneState(s) {
  return s.slice();
}

export function isSolvedFaces(s) {
  for (const meta of Object.values(FACE_META)) {
    const c = s[meta.offset + 4];
    for (let i = 0; i < 9; i++) {
      if (s[meta.offset + i] !== c) return false;
    }
  }
  return true;
}

function rotateFaceCW(s, off) {
  const t = s.slice(off, off + 9);
  s[off + 0] = t[6];
  s[off + 1] = t[3];
  s[off + 2] = t[0];
  s[off + 3] = t[7];
  s[off + 4] = t[4];
  s[off + 5] = t[1];
  s[off + 6] = t[8];
  s[off + 7] = t[5];
  s[off + 8] = t[2];
}

function cycle4(s, a, b, c, d) {
  for (let i = 0; i < a.length; i++) {
    const tmp = s[d[i]];
    s[d[i]] = s[c[i]];
    s[c[i]] = s[b[i]];
    s[b[i]] = s[a[i]];
    s[a[i]] = tmp;
  }
}

function applyQuarterCW(s, base) {
  if (base === 'U') {
    rotateFaceCW(s, 0);
    cycle4(s, [18, 19, 20], [36, 37, 38], [45, 46, 47], [9, 10, 11]);
  } else if (base === 'D') {
    rotateFaceCW(s, 27);
    cycle4(s, [24, 25, 26], [15, 16, 17], [51, 52, 53], [42, 43, 44]);
  } else if (base === 'R') {
    rotateFaceCW(s, 9);
    cycle4(s, [26, 23, 20], [8, 5, 2], [45, 48, 51], [35, 32, 29]);
  } else if (base === 'L') {
    rotateFaceCW(s, 36);
    cycle4(s, [0, 3, 6], [18, 21, 24], [27, 30, 33], [53, 50, 47]);
  } else if (base === 'F') {
    rotateFaceCW(s, 18);
    cycle4(s, [6, 7, 8], [9, 12, 15], [29, 28, 27], [44, 41, 38]);
  } else if (base === 'B') {
    rotateFaceCW(s, 45);
    cycle4(s, [2, 1, 0], [36, 39, 42], [33, 34, 35], [17, 14, 11]);
  } else if (base === 'x') {
    rotateFaceCW(s, 9);
    rotateFaceCW(s, 36);
    rotateFaceCW(s, 36);
    rotateFaceCW(s, 36);
    const oldU = s.slice(0, 9);
    const oldF = s.slice(18, 27);
    const oldD = s.slice(27, 36);
    const oldB = s.slice(45, 54);
    for (let i = 0; i < 9; i++) {
      s[0 + i] = oldF[i];
      s[18 + i] = oldD[i];
      s[27 + i] = oldB[8 - i];
      s[45 + i] = oldU[8 - i];
    }
  } else if (base === 'y') {
    rotateFaceCW(s, 0);
    rotateFaceCW(s, 27);
    rotateFaceCW(s, 27);
    rotateFaceCW(s, 27);
    const oldF = s.slice(18, 27);
    const oldR = s.slice(9, 18);
    const oldB = s.slice(45, 54);
    const oldL = s.slice(36, 45);
    for (let i = 0; i < 9; i++) {
      s[18 + i] = oldR[i];
      s[9 + i] = oldB[i];
      s[45 + i] = oldL[i];
      s[36 + i] = oldF[i];
    }
  }
}

export function applyMove(state, move) {
  const s = cloneState(state);
  const base = move[0];
  const suffix = move.slice(1);
  const turns = suffix === '2' ? 2 : suffix === "'" ? 3 : 1;
  for (let i = 0; i < turns; i++) applyQuarterCW(s, base);
  return s;
}

export function applySequence(state, moves) {
  let cur = cloneState(state);
  for (const m of moves) cur = applyMove(cur, m);
  return cur;
}

const CORNER_SPECS = [
  [8, 9, 20],   // URF
  [6, 18, 38],  // UFL
  [0, 36, 47],  // ULB
  [2, 45, 11],  // UBR
  [29, 26, 15], // DFR
  [27, 44, 24], // DLF
  [33, 53, 42], // DBL
  [35, 17, 51], // DRB
];

const CORNER_LABELS = [
  '頂-右-前',
  '頂-前-左',
  '頂-左-後',
  '頂-後-右',
  '底-前-右',
  '底-左-前',
  '底-後-左',
  '底-右-後',
];

const EDGE_SPECS = [
  [7, 19],  // UF
  [5, 10],  // UR
  [1, 46],  // UB
  [3, 37],  // UL
  [28, 25], // DF
  [32, 16], // DR
  [34, 52], // DB
  [30, 43], // DL
  [23, 12], // FR
  [21, 41], // FL
  [48, 14], // BR
  [50, 39], // BL
];

const EDGE_LABELS = [
  '頂-前',
  '頂-右',
  '頂-後',
  '頂-左',
  '底-前',
  '底-右',
  '底-後',
  '底-左',
  '前-右',
  '前-左',
  '後-右',
  '後-左',
];

const POS_NAMES = [
  '左上角',
  '上中邊',
  '右上角',
  '左中邊',
  '中心',
  '右中邊',
  '左下角',
  '下中邊',
  '右下角',
];

const FACE_SHORT_NAMES = ['頂面', '右面', '前面', '底面', '左面', '後面'];

function formatStickerPos(idx) {
  const faceIdx = Math.floor(idx / 9);
  const posIdx = idx % 9;
  return `${FACE_SHORT_NAMES[faceIdx]}${POS_NAMES[posIdx]}`;
}

export function validateCube(s, centers = DEFAULT_CENTERS) {
  const counts = { W: 0, Y: 0, G: 0, B: 0, O: 0, R: 0 };
  for (const c of s) counts[c]++;
  for (const [k, v] of Object.entries(counts)) {
    if (v !== 9) {
      return {
        ok: false,
        msg: `顏色數量錯誤：「${COLORS[k].name}色」目前有 ${v} 格，必須剛好 9 格。`,
        errorIndices: [],
      };
    }
  }

  const opp = {
    [centers.U]: centers.D,
    [centers.D]: centers.U,
    [centers.F]: centers.B,
    [centers.B]: centers.F,
    [centers.L]: centers.R,
    [centers.R]: centers.L,
  };
  const oppText = `${COLORS[centers.U].name}與${COLORS[centers.D].name}、${COLORS[centers.F].name}與${COLORS[centers.B].name}、${COLORS[centers.L].name}與${COLORS[centers.R].name}`;
  const refSolved = createSolvedState(centers);
  const solvedCorners = CORNER_SPECS.map((idx) =>
    idx.map((i) => refSolved[i]).sort().join('')
  );
  const solvedEdges = EDGE_SPECS.map((idx) =>
    idx.map((i) => refSolved[i]).sort().join('')
  );

  let cornerTwist = 0;
  const cornerPerm = [];
  for (let i = 0; i < 8; i++) {
    const idxs = CORNER_SPECS[i];
    const cols = idxs.map((idx) => s[idx]);
    const colorNames = cols.map((c) => COLORS[c].name).join('、');
    const detail = idxs
      .map((idx, j) => `${formatStickerPos(idx)}:${COLORS[cols[j]].name}`)
      .join('、');
    if (opp[cols[0]] === cols[1] || opp[cols[0]] === cols[2] || opp[cols[1]] === cols[2]) {
      return {
        ok: false,
        msg: `角塊顏色衝突：「${CORNER_LABELS[i]}」填入了「${colorNames}」（${detail}），同時出現了對面色（目前方案對面色：${oppText}）。`,
        errorIndices: idxs,
      };
    }
    const key = cols.slice().sort().join('');
    const id = solvedCorners.indexOf(key);
    if (id === -1 || cornerPerm.includes(id)) {
      return {
        ok: false,
        msg: `角塊組合不合法：「${CORNER_LABELS[i]}」填入了「${colorNames}」（${detail}），請檢查是否填錯或與其他角塊重複。`,
        errorIndices: idxs,
      };
    }
    cornerPerm.push(id);
    const udIdx = cols.findIndex((c) => c === centers.U || c === centers.D);
    cornerTwist += udIdx;
  }
  if (cornerTwist % 3 !== 0) {
    const idxs = CORNER_SPECS[0];
    const detail = idxs
      .map((idx) => `${formatStickerPos(idx)}:${COLORS[s[idx]].name}`)
      .join('、');
    return {
      ok: false,
      msg: `角塊扭轉方向不合法：有單一角塊被扭轉了。可將任意一顆角塊扭轉 120°，例如標示的「${CORNER_LABELS[0]}」（${detail}）順／逆時針輪換三格。`,
      errorIndices: idxs,
    };
  }

  let edgeFlip = 0;
  const edgePerm = [];
  for (let i = 0; i < 12; i++) {
    const idxs = EDGE_SPECS[i];
    const cols = idxs.map((idx) => s[idx]);
    const colorNames = cols.map((c) => COLORS[c].name).join('、');
    const detail = idxs
      .map((idx, j) => `${formatStickerPos(idx)}:${COLORS[cols[j]].name}`)
      .join('、');
    if (opp[cols[0]] === cols[1]) {
      return {
        ok: false,
        msg: `邊塊顏色衝突：「${EDGE_LABELS[i]}」填入了「${colorNames}」（${detail}），出現了互為對面的顏色（目前方案對面色：${oppText}）。`,
        errorIndices: idxs,
      };
    }
    const key = cols.slice().sort().join('');
    const id = solvedEdges.indexOf(key);
    if (id === -1 || edgePerm.includes(id)) {
      return {
        ok: false,
        msg: `邊塊組合不合法：「${EDGE_LABELS[i]}」填入了「${colorNames}」（${detail}），請檢查是否填錯或與其他邊塊重複。`,
        errorIndices: idxs,
      };
    }
    edgePerm.push(id);
    const refPrimary = refSolved[EDGE_SPECS[id][0]];
    if (cols[0] !== refPrimary) edgeFlip++;
  }
  if (edgeFlip % 2 !== 0) {
    const idxs = EDGE_SPECS[0];
    const [a, b] = idxs;
    return {
      ok: false,
      msg: `邊塊翻轉方向不合法：有單一邊塊顏色貼反。可將任意一顆邊塊的兩面互換，例如將標示的「${EDGE_LABELS[0]}」對調：${formatStickerPos(a)}(${COLORS[s[a]].name}) ↔ ${formatStickerPos(b)}(${COLORS[s[b]].name})。`,
      errorIndices: idxs,
    };
  }

  let inv = 0;
  for (let i = 0; i < 8; i++) {
    for (let j = i + 1; j < 8; j++) {
      if (cornerPerm[i] > cornerPerm[j]) inv++;
    }
  }
  for (let i = 0; i < 12; i++) {
    for (let j = i + 1; j < 12; j++) {
      if (edgePerm[i] > edgePerm[j]) inv++;
    }
  }
  if (inv % 2 !== 0) {
    const [a1, a2] = EDGE_SPECS[0];
    const [b1, b2] = EDGE_SPECS[1];
    return {
      ok: false,
      msg: `方塊置換奇偶性錯誤：有兩個角塊或兩個邊塊位置互換了。可將標示的「${EDGE_LABELS[0]}」與「${EDGE_LABELS[1]}」整顆對調：${formatStickerPos(a1)}(${COLORS[s[a1]].name}) ↔ ${formatStickerPos(b1)}(${COLORS[s[b1]].name})，以及 ${formatStickerPos(a2)}(${COLORS[s[a2]].name}) ↔ ${formatStickerPos(b2)}(${COLORS[s[b2]].name})。`,
      errorIndices: [a1, a2, b1, b2],
    };
  }

  return { ok: true, msg: '六面顏色檢查通過！方塊狀態 100% 合法。', errorIndices: [] };
}

function simplifyMoves(raw) {
  const out = [];
  for (const m of raw) {
    if (out.length === 0) {
      out.push(m);
      continue;
    }
    const prev = out[out.length - 1];
    if (prev[0] === m[0]) {
      const t1 = prev.endsWith('2') ? 2 : prev.endsWith("'") ? 3 : 1;
      const t2 = m.endsWith('2') ? 2 : m.endsWith("'") ? 3 : 1;
      const sum = (t1 + t2) % 4;
      out.pop();
      if (sum === 1) out.push(m[0]);
      else if (sum === 2) out.push(m[0] + '2');
      else if (sum === 3) out.push(m[0] + "'");
    } else {
      out.push(m);
    }
  }
  return out;
}

export function solveLBL(startState) {
  if (isSolvedFaces(startState)) return [];

  let s = cloneState(startState);
  const stages = [];

  function pushStage(title, moves) {
    const cleaned = simplifyMoves(moves);
    if (cleaned.length > 0) {
      stages.push({ title, moves: cleaned });
      s = applySequence(s, cleaned);
    }
  }

  // 準備階段：將白色中心翻至底部 (D)、黃色中心翻至頂部 (U)
  pushStage('準備動作：翻轉方塊（白底黃頂）', ['x2']);

  // 階段 1：白色小花與底部白色十字
  const step1Moves = [];
  let temp = cloneState(s);
  const BASIC_MOVES = ['U', "U'", 'U2', 'R', "R'", 'R2', 'L', "L'", 'L2', 'F', "F'", 'F2', 'B', "B'", 'B2', 'D', "D'", 'D2'];

  for (let count = 0; count < 4; count++) {
    const curTopWhites = [1, 3, 5, 7].filter((i) => temp[i] === 'W');
    if (curTopWhites.length === 4) break;
    const queue = [{ st: temp, path: [] }];
    const visited = new Set([temp.join('')]);
    while (queue.length > 0) {
      const { st, path } = queue.shift();
      const nowTop = [1, 3, 5, 7].filter((i) => st[i] === 'W');
      if (nowTop.length > curTopWhites.length && curTopWhites.every((idx) => st[idx] === 'W')) {
        temp = st;
        step1Moves.push(...path);
        break;
      }
      if (path.length >= 4) continue;
      for (const m of BASIC_MOVES) {
        const nxt = applyMove(st, m);
        const key = nxt.join('');
        if (!visited.has(key)) {
          visited.add(key);
          queue.push({ st: nxt, path: [...path, m] });
        }
      }
    }
  }

  for (let k = 0; k < 4; k++) {
    const allCrossDone =
      temp[28] === 'W' && temp[25] === temp[22] &&
      temp[32] === 'W' && temp[16] === temp[13] &&
      temp[34] === 'W' && temp[52] === temp[49] &&
      temp[30] === 'W' && temp[43] === temp[40];
    if (allCrossDone) break;
    for (let u = 0; u < 4; u++) {
      if (temp[7] === 'W' && temp[19] === temp[22]) {
        temp = applyMove(temp, 'F2');
        step1Moves.push('F2');
        break;
      }
      temp = applyMove(temp, 'U');
      step1Moves.push('U');
    }
    if (k < 3) {
      temp = applyMove(temp, 'y');
      step1Moves.push('y');
    }
  }
  pushStage('第一關：底部白色十字（白色小花降落）', step1Moves);

  // 階段 2：第一層四個白色角塊（依白色朝向選擇最短插入）
  const step2Moves = [];
  temp = cloneState(s);
  for (let c = 0; c < 4; c++) {
    const fCol = temp[22];
    const rCol = temp[13];
    const targetSet = ['W', fCol, rCol].sort().join('');

    const isSolvedDRF = () => temp[29] === 'W' && temp[26] === fCol && temp[15] === rCol;
    if (!isSolvedDRF()) {
      const botCorners = [
        { idx: [29, 26, 15], pre: [] },
        { idx: [27, 24, 44], pre: ["y'"] },
        { idx: [33, 42, 53], pre: ['y2'] },
        { idx: [35, 51, 17], pre: ['y'] },
      ];
      for (const bc of botCorners) {
        const key = bc.idx.map((i) => temp[i]).sort().join('');
        if (key === targetSet) {
          const post = bc.pre[0] === 'y' ? ["y'"] : bc.pre[0] === "y'" ? ['y'] : bc.pre;
          const kick = [...bc.pre, 'R', 'U', "R'", "U'", ...post];
          temp = applySequence(temp, kick);
          step2Moves.push(...kick);
          break;
        }
      }
      for (let u = 0; u < 4; u++) {
        const key = [8, 20, 9].map((i) => temp[i]).sort().join('');
        if (key === targetSet) break;
        temp = applyMove(temp, 'U');
        step2Moves.push('U');
      }
      if (temp[9] === 'W') {
        const alg = ['R', 'U', "R'", "U'"];
        temp = applySequence(temp, alg);
        step2Moves.push(...alg);
      } else if (temp[20] === 'W') {
        const alg = ['U', 'R', "U'", "R'"];
        temp = applySequence(temp, alg);
        step2Moves.push(...alg);
      } else if (temp[8] === 'W') {
        const alg = ['R', 'U2', "R'", "U'", 'R', 'U', "R'"];
        temp = applySequence(temp, alg);
        step2Moves.push(...alg);
      }
      let guard = 0;
      while (!isSolvedDRF() && guard++ < 6) {
        const alg = ['R', 'U', "R'", "U'"];
        temp = applySequence(temp, alg);
        step2Moves.push(...alg);
      }
    }
    if (c < 3) {
      temp = applyMove(temp, 'y');
      step2Moves.push('y');
    }
  }
  pushStage('第二關：復原第一層（白色四個角塊）', step2Moves);

  // 階段 3：第二層中間四個邊塊
  const step3Moves = [];
  temp = cloneState(s);
  const RIGHT_INS = ['U', 'R', "U'", "R'", "U'", "F'", 'U', 'F'];
  const LEFT_INS = ["U'", "L'", 'U', 'L', 'U', 'F', "U'", "F'"];

  for (let e = 0; e < 4; e++) {
    let foundTop = false;
    for (let u = 0; u < 4; u++) {
      if (temp[7] !== 'Y' && temp[19] !== 'Y') {
        foundTop = true;
        break;
      }
      temp = applyMove(temp, 'U');
      step3Moves.push('U');
    }
    if (!foundTop) {
      let kicked = false;
      for (let rot = 0; rot < 4; rot++) {
        if (temp[23] !== temp[22] || temp[12] !== temp[13]) {
          temp = applySequence(temp, RIGHT_INS);
          step3Moves.push(...RIGHT_INS);
          kicked = true;
          break;
        }
        temp = applyMove(temp, 'y');
        step3Moves.push('y');
      }
      if (!kicked) break;
      for (let u = 0; u < 4; u++) {
        if (temp[7] !== 'Y' && temp[19] !== 'Y') break;
        temp = applyMove(temp, 'U');
        step3Moves.push('U');
      }
    }
    const edgeFront = temp[19];
    const edgeTop = temp[7];
    for (let rot = 0; rot < 4 && temp[22] !== edgeFront; rot++) {
      temp = applyMove(temp, 'y');
      step3Moves.push('y');
      temp = applyMove(temp, "U'");
      step3Moves.push("U'");
    }
    if (edgeTop === temp[13]) {
      temp = applySequence(temp, RIGHT_INS);
      step3Moves.push(...RIGHT_INS);
    } else {
      temp = applySequence(temp, LEFT_INS);
      step3Moves.push(...LEFT_INS);
    }
  }
  pushStage('第三關：復原第二層（中間層四個邊塊）', step3Moves);

  // 階段 4：頂層黃色十字
  const step4Moves = [];
  temp = cloneState(s);
  const CROSS_ALG = ['F', 'R', 'U', "R'", "U'", "F'"];
  for (let g = 0; g < 4; g++) {
    const u1 = temp[1] === 'Y';
    const u3 = temp[3] === 'Y';
    const u5 = temp[5] === 'Y';
    const u7 = temp[7] === 'Y';
    const cnt = [u1, u3, u5, u7].filter(Boolean).length;
    if (cnt === 4) break;
    if (cnt === 2) {
      if ((u1 && u7) || (u3 && u5)) {
        if (!u3) {
          temp = applyMove(temp, 'U');
          step4Moves.push('U');
        }
      } else {
        for (let u = 0; u < 4 && !(temp[1] === 'Y' && temp[3] === 'Y'); u++) {
          temp = applyMove(temp, 'U');
          step4Moves.push('U');
        }
      }
    }
    temp = applySequence(temp, CROSS_ALG);
    step4Moves.push(...CROSS_ALG);
  }
  pushStage('第四關：頂層黃色十字', step4Moves);

  // 階段 5：頂面全黃（小魚 / 反向小魚口訣）
  const step5Moves = [];
  temp = cloneState(s);
  const SUNE_ALG = ['R', 'U', "R'", 'U', 'R', 'U2', "R'"];
  const ANTISUNE_ALG = ['R', 'U2', "R'", "U'", 'R', "U'", "R'"];
  for (let g = 0; g < 6; g++) {
    const yCorners = [0, 2, 6, 8].filter((i) => temp[i] === 'Y').length;
    if (yCorners === 4) break;
    if (yCorners === 1) {
      let useAnti = false;
      for (let u = 0; u < 4 && temp[6] !== 'Y'; u++) {
        temp = applyMove(temp, 'U');
        step5Moves.push('U');
      }
      if (temp[20] !== 'Y') {
        useAnti = true;
        // 反向小魚需要黃角在 UBR (2) 位置
        temp = applyMove(temp, 'U2');
        step5Moves.push('U2');
      }
      const alg = useAnti ? ANTISUNE_ALG : SUNE_ALG;
      temp = applySequence(temp, alg);
      step5Moves.push(...alg);
      continue;
    }
    if (yCorners === 0) {
      for (let u = 0; u < 4 && temp[36] !== 'Y'; u++) {
        temp = applyMove(temp, 'U');
        step5Moves.push('U');
      }
    } else {
      for (let u = 0; u < 4 && temp[18] !== 'Y'; u++) {
        temp = applyMove(temp, 'U');
        step5Moves.push('U');
      }
    }
    temp = applySequence(temp, SUNE_ALG);
    step5Moves.push(...SUNE_ALG);
  }
  pushStage('第五關：頂面全黃（小魚口訣）', step5Moves);

  // 階段 6：頂層四個角塊歸位（找眼睛）
  const step6Moves = [];
  temp = cloneState(s);
  const PLL_CORNER = ['R', 'U', "R'", "U'", "R'", 'F', 'R2', "U'", "R'", "U'", 'R', 'U', "R'", "F'"];
  for (let g = 0; g < 3; g++) {
    const hasEyes =
      temp[18] === temp[20] &&
      temp[9] === temp[11] &&
      temp[45] === temp[47] &&
      temp[36] === temp[38];
    if (hasEyes) break;
    const anyEyes =
      temp[18] === temp[20] ||
      temp[9] === temp[11] ||
      temp[45] === temp[47] ||
      temp[36] === temp[38];
    if (anyEyes) {
      for (let u = 0; u < 4 && temp[36] !== temp[38]; u++) {
        temp = applyMove(temp, 'U');
        step6Moves.push('U');
      }
    }
    temp = applySequence(temp, PLL_CORNER);
    step6Moves.push(...PLL_CORNER);
  }
  pushStage('第六關：頂層四個角塊歸位（找眼睛）', step6Moves);

  // 階段 7：頂層四個邊塊歸位（最後一關，自動擇優 Ua / Ub）
  const step7Moves = [];
  temp = cloneState(s);
  const PLL_UA = ['R', "U'", 'R', 'U', 'R', 'U', 'R', "U'", "R'", "U'", 'R2'];
  const PLL_UB = ['R2', 'U', 'R', 'U', "R'", "U'", "R'", "U'", "R'", 'U', "R'"];
  const isAllBars = (st) =>
    st[18] === st[19] && st[19] === st[20] &&
    st[9] === st[10] && st[10] === st[11] &&
    st[45] === st[46] && st[46] === st[47] &&
    st[36] === st[37] && st[37] === st[38];

  for (let g = 0; g < 3; g++) {
    if (isAllBars(temp)) break;

    const anyBar =
      (temp[18] === temp[19] && temp[19] === temp[20]) ||
      (temp[9] === temp[10] && temp[10] === temp[11]) ||
      (temp[45] === temp[46] && temp[46] === temp[47]) ||
      (temp[36] === temp[37] && temp[37] === temp[38]);
    if (anyBar) {
      for (let u = 0; u < 4 && !(temp[45] === temp[46] && temp[46] === temp[47]); u++) {
        temp = applyMove(temp, 'U');
        step7Moves.push('U');
      }
      if (isAllBars(applySequence(temp, PLL_UA))) {
        temp = applySequence(temp, PLL_UA);
        step7Moves.push(...PLL_UA);
      } else if (isAllBars(applySequence(temp, PLL_UB))) {
        temp = applySequence(temp, PLL_UB);
        step7Moves.push(...PLL_UB);
      } else {
        temp = applySequence(temp, PLL_UA);
        step7Moves.push(...PLL_UA);
      }
    } else {
      temp = applySequence(temp, PLL_UA);
      step7Moves.push(...PLL_UA);
    }
  }
  for (let u = 0; u < 4 && temp[19] !== temp[22]; u++) {
    temp = applyMove(temp, 'U');
    step7Moves.push('U');
  }
  pushStage('第七關：頂層四個邊塊歸位（最後一關！）', step7Moves);

  return stages;
}

let fastSolverInitialized = false;

export function isFastSolverReady() {
  return fastSolverInitialized;
}

export function initFastSolver() {
  if (!fastSolverInitialized) {
    Cube.initSolver();
    fastSolverInitialized = true;
  }
}

export function solveFast(startState, centers = DEFAULT_CENTERS) {
  if (isSolvedFaces(startState)) return [];
  initFastSolver();
  const colorToFace = {
    [centers.U]: 'U',
    [centers.R]: 'R',
    [centers.F]: 'F',
    [centers.D]: 'D',
    [centers.L]: 'L',
    [centers.B]: 'B',
  };
  const faceletStr = startState.map((c) => colorToFace[c]).join('');
  const sol = Cube.fromString(faceletStr).solve().trim();
  const moves = sol ? sol.split(/\s+/).filter(Boolean) : [];
  if (moves.length === 0) return [];
  return [
    {
      title: `快速最短步數解法（Kociemba・共 ${moves.length} 步）`,
      moves,
    },
  ];
}

export function getCubieStickerIndices(x, y, z) {
  const res = {};
  if (y === 1) res.U = (z + 1) * 3 + (x + 1);
  if (y === -1) res.D = 27 + (1 - z) * 3 + (x + 1);
  if (z === 1) res.F = 18 + (1 - y) * 3 + (x + 1);
  if (z === -1) res.B = 45 + (1 - y) * 3 + (1 - x);
  if (x === 1) res.R = 9 + (1 - y) * 3 + (1 - z);
  if (x === -1) res.L = 36 + (1 - y) * 3 + (z + 1);
  return res;
}

export function getCubieStickers(state, x, y, z) {
  const indices = getCubieStickerIndices(x, y, z);
  const res = {};
  for (const [k, idx] of Object.entries(indices)) {
    res[k] = state[idx];
  }
  return res;
}

export function getMoveTransform(move, t) {
  if (!move) return null;
  const base = move[0];
  const suf = move.slice(1);
  const dir = suf === "'" ? -1 : 1;
  const mag = suf === '2' ? Math.PI : Math.PI / 2;
  const angle = dir * mag * t;

  if (base === 'R') return { axis: 'x', angle: -angle, filter: (x) => x === 1 };
  if (base === 'L') return { axis: 'x', angle, filter: (x) => x === -1 };
  if (base === 'U') return { axis: 'y', angle: -angle, filter: (_x, y) => y === 1 };
  if (base === 'D') return { axis: 'y', angle, filter: (_x, y) => y === -1 };
  if (base === 'F') return { axis: 'z', angle: -angle, filter: (_x, _y, z) => z === 1 };
  if (base === 'B') return { axis: 'z', angle, filter: (_x, _y, z) => z === -1 };
  if (base === 'x') return { axis: 'x', angle: -angle, filter: () => true };
  if (base === 'y') return { axis: 'y', angle: -angle, filter: () => true };
  return null;
}

export function encodeCubeStateCode({ schemeId, cube, currentStep }) {
  const safeScheme = COLOR_SCHEMES[schemeId] ? schemeId : 'standard';
  const cubeStr = Array.isArray(cube) ? cube.join('') : '';
  const step = Math.max(0, Math.floor(Number(currentStep) || 0));
  return `RC1:${safeScheme}:${cubeStr}:${step}`;
}

export function decodeCubeStateCode(rawCode) {
  if (typeof rawCode !== 'string') {
    return { ok: false, msg: '請輸入狀態代碼。' };
  }
  const trimmed = rawCode.trim();
  const parts = trimmed.split(':');
  if (parts.length !== 4 || parts[0] !== 'RC1') {
    return { ok: false, msg: '代碼格式錯誤：開頭必須為 RC1:。' };
  }
  const [, schemeId, cubeStr, stepStr] = parts;
  if (!COLOR_SCHEMES[schemeId]) {
    return { ok: false, msg: '代碼中的配色方案無效。' };
  }
  if (!/^[WYGBOR]{54}$/.test(cubeStr)) {
    return { ok: false, msg: '代碼中的方塊顏色資料不完整（需為 54 格顏色）。' };
  }
  const step = Number(stepStr);
  if (!Number.isInteger(step) || step < 0) {
    return { ok: false, msg: '代碼中的步數格式不正確。' };
  }
  return {
    ok: true,
    schemeId,
    cube: cubeStr.split(''),
    currentStep: step,
  };
}
