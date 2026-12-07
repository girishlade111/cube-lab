export const FACE_INFO = Object.freeze({
  U: Object.freeze({ axis: 1, layer: 1, name: "Up", color: "white" }),
  D: Object.freeze({ axis: 1, layer: -1, name: "Down", color: "yellow" }),
  R: Object.freeze({ axis: 0, layer: 1, name: "Right", color: "red" }),
  L: Object.freeze({ axis: 0, layer: -1, name: "Left", color: "orange" }),
  F: Object.freeze({ axis: 2, layer: 1, name: "Front", color: "green" }),
  B: Object.freeze({ axis: 2, layer: -1, name: "Back", color: "blue" }),
});

const GRID = Object.freeze([-1, 0, 1]);
const FACE_BY_NORMAL = Object.freeze({
  "0,1,0": "U",
  "0,-1,0": "D",
  "1,0,0": "R",
  "-1,0,0": "L",
  "0,0,1": "F",
  "0,0,-1": "B",
});

function createCubies() {
  const cubies = [];

  // inv: cubies contains exactly the positions visited so far in the 3×3×3 grid, excluding the core.
  for (const x of GRID) {
    // term: x advances through the finite GRID.
    for (const y of GRID) {
      // term: y advances through the finite GRID.
      for (const z of GRID) {
        // term: z advances through the finite GRID.
        if (x === 0 && y === 0 && z === 0) continue;
        const home = [x, y, z];
        const stickers = [];

        // inv: stickers contains each outward face normal of this home position exactly once.
        for (const [face, info] of Object.entries(FACE_INFO)) {
          // term: the finite set of six face definitions is consumed once.
          if (home[info.axis] === info.layer) {
            const normal = [0, 0, 0];
            normal[info.axis] = info.layer;
            stickers.push({ normal, color: info.color });
          }
        }

        cubies.push({
          id: home.join(","),
          home,
          position: [...home],
          orientation: [1, 0, 0, 0, 1, 0, 0, 0, 1],
          stickers,
        });
      }
    }
  }

  return cubies;
}

function positiveQuarterTurn(vector, axis) {
  const [x, y, z] = vector;
  if (axis === 0) return [x, -z, y];
  if (axis === 1) return [z, y, -x];
  return [-y, x, z];
}

function rotateVector(vector, axis, quarterTurns) {
  const turns = ((quarterTurns % 4) + 4) % 4;
  if (turns === 0) return [...vector];
  if (turns === 1) return positiveQuarterTurn(vector, axis);
  if (turns === 2) return positiveQuarterTurn(positiveQuarterTurn(vector, axis), axis);
  return positiveQuarterTurn(
    positiveQuarterTurn(positiveQuarterTurn(vector, axis), axis),
    axis,
  );
}

function rotateOrientation(matrix, axis, quarterTurns) {
  const first = rotateVector([matrix[0], matrix[3], matrix[6]], axis, quarterTurns);
  const second = rotateVector([matrix[1], matrix[4], matrix[7]], axis, quarterTurns);
  const third = rotateVector([matrix[2], matrix[5], matrix[8]], axis, quarterTurns);
  return [
    first[0], second[0], third[0],
    first[1], second[1], third[1],
    first[2], second[2], third[2],
  ];
}

function validateMove(move) {
  if (!move || !Object.hasOwn(FACE_INFO, move.face)) {
    throw new TypeError("Move face must be one of U, D, L, R, F, or B.");
  }
  if (![1, -1, 2, -2].includes(move.turns)) {
    throw new TypeError("Move turns must be 1, -1, 2, or -2 quarter turns.");
  }
}

export function inverseMove(move) {
  validateMove(move);
  return { face: move.face, turns: -move.turns };
}

export function formatMove(move) {
  validateMove(move);
  if (Math.abs(move.turns) === 2) return `${move.face}2`;
  return `${move.face}${move.turns < 0 ? "′" : ""}`;
}

export function createScramble(length = 20, random = Math.random) {
  if (!Number.isInteger(length) || length < 0 || length > 100) {
    throw new RangeError("Scramble length must be an integer from 0 to 100.");
  }
  if (typeof random !== "function") {
    throw new TypeError("Scramble random source must be a function.");
  }

  const faces = Object.keys(FACE_INFO);
  const moves = [];
  let previousFace = null;
  const sample = () => {
    const value = random();
    if (!Number.isFinite(value) || value < 0 || value >= 1) {
      throw new RangeError("Scramble random source must return a number in [0, 1).");
    }
    return value;
  };

  // inv: moves contains exactly the requested legal moves, with no adjacent moves on the same face.
  for (let index = 0; index < length; index += 1) {
    // term: index increases by one and is bounded above by length.
    const choices = faces.filter((face) => face !== previousFace);
    const face = choices[Math.floor(sample() * choices.length)];
    const turns = sample() < 0.5 ? 1 : -1;
    moves.push({ face, turns });
    previousFace = face;
  }

  return moves;
}

export class RubiksCube {
  constructor() {
    this.cubies = createCubies();
  }

  applyMove(move) {
    validateMove(move);
    const { axis, layer } = FACE_INFO[move.face];
    const quarterTurns = -layer * move.turns;

    // inv: every cubie already visited is in its post-turn state; unvisited cubies are unchanged.
    for (const cubie of this.cubies) {
      // term: the finite 26-cubie array is consumed once.
      if (cubie.position[axis] !== layer) continue;
      cubie.position = rotateVector(cubie.position, axis, quarterTurns);
      cubie.orientation = rotateOrientation(cubie.orientation, axis, quarterTurns);
    }
  }

  isSolved() {
    // inv: every sticker checked so far faces its home color on the corresponding outer cube face.
    for (const cubie of this.cubies) {
      // term: the finite 26-cubie array is consumed once.
      for (const sticker of cubie.stickers) {
        // term: the finite sticker list on this cubie is consumed once.
        const [x, y, z] = sticker.normal;
        const worldNormal = [
          cubie.orientation[0] * x + cubie.orientation[1] * y + cubie.orientation[2] * z,
          cubie.orientation[3] * x + cubie.orientation[4] * y + cubie.orientation[5] * z,
          cubie.orientation[6] * x + cubie.orientation[7] * y + cubie.orientation[8] * z,
        ];
        const face = FACE_BY_NORMAL[worldNormal.join(",")];
        const axis = FACE_INFO[face].axis;
        if (cubie.position[axis] !== worldNormal[axis] || sticker.color !== FACE_INFO[face].color) {
          return false;
        }
      }
    }

    return true;
  }
}