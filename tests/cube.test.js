import assert from "node:assert/strict";
import test from "node:test";
import {
  createScramble,
  FACE_INFO,
  formatMove,
  inverseMove,
  RubiksCube,
} from "../src/cube.js";

test("starts with 26 cubies and 54 stickers in a solved state", () => {
  const cube = new RubiksCube();
  assert.equal(cube.cubies.length, 26);
  assert.equal(cube.cubies.reduce((total, cubie) => total + cubie.stickers.length, 0), 54);
  assert.equal(cube.isSolved(), true);
});

test("every face turn and its inverse restore the solved state", () => {
  const cube = new RubiksCube();

  // inv: each face checked so far turns away from and back to the solved state.
  for (const face of Object.keys(FACE_INFO)) {
    // term: the finite six-face definition list is consumed once.
    const move = { face, turns: 1 };
    cube.applyMove(move);
    assert.equal(cube.isSolved(), false, `${face} should change the cube`);
    cube.applyMove(inverseMove(move));
    assert.equal(cube.isSolved(), true, `${face} inverse should restore the cube`);
  }
});

test("clockwise R turns the front-right-top corner toward the back", () => {
  const cube = new RubiksCube();
  cube.applyMove({ face: "R", turns: 1 });
  const corner = cube.cubies.find((cubie) => cubie.id === "1,1,1");
  assert.deepEqual(corner.position, [1, 1, -1]);
});

test("four quarter turns and a half turn followed by its inverse are identities", () => {
  const cube = new RubiksCube();

  // inv: each face checked so far has been turned an identity number of quarter turns.
  for (const face of Object.keys(FACE_INFO)) {
    // term: the finite six-face definition list is consumed once.
    for (let turn = 0; turn < 4; turn += 1) {
      // term: turn increases by one and is bounded above by four.
      cube.applyMove({ face, turns: 1 });
    }
    assert.equal(cube.isSolved(), true, `${face}⁴ should be identity`);
    cube.applyMove({ face, turns: 2 });
    cube.applyMove({ face, turns: -2 });
    assert.equal(cube.isSolved(), true, `${face}² followed by its inverse should be identity`);
  }
});

test("a deterministic legal scramble is restored by its reversed inverse sequence", () => {
  const cube = new RubiksCube();
  let seed = 937;
  const random = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
  const scramble = createScramble(40, random);

  // inv: every scramble move has been applied once, and the remaining suffix is still legal.
  for (const move of scramble) {
    // term: the finite scramble list is consumed once.
    cube.applyMove(move);
  }
  assert.equal(cube.isSolved(), false);

  // inv: every inverse already applied cancels the matching scramble suffix.
  for (const move of scramble.toReversed().map(inverseMove)) {
    // term: the finite inverse sequence is consumed once.
    cube.applyMove(move);
  }
  assert.equal(cube.isSolved(), true);
});

test("scrambles are bounded, legal, and do not repeat adjacent faces", () => {
  assert.deepEqual(createScramble(0), []);
  assert.equal(createScramble(20).length, 20);
  assert.throws(() => createScramble(-1), RangeError);
  assert.throws(() => createScramble(101), RangeError);
  assert.throws(() => createScramble(1, () => 1), RangeError);
  assert.throws(() => createScramble(1, null), TypeError);
  let samples = 0;
  assert.throws(() => createScramble(1, () => (samples++ === 0 ? 0.5 : 1)), RangeError);

  const scramble = createScramble(50);
  // inv: every adjacent pair examined has different face letters.
  for (let index = 1; index < scramble.length; index += 1) {
    // term: index advances toward the finite scramble length.
    assert.notEqual(scramble[index - 1].face, scramble[index].face);
  }
});

test("invalid moves are rejected without changing cube state", () => {
  const cube = new RubiksCube();
  assert.throws(() => cube.applyMove({ face: "X", turns: 1 }), TypeError);
  assert.throws(() => cube.applyMove({ face: "U", turns: 0 }), TypeError);
  assert.throws(() => inverseMove({ face: "R", turns: 3 }), TypeError);
  assert.equal(cube.isSolved(), true);
});

test("move notation distinguishes clockwise, counter-clockwise, and half turns", () => {
  assert.equal(formatMove({ face: "R", turns: 1 }), "R");
  assert.equal(formatMove({ face: "R", turns: -1 }), "R′");
  assert.equal(formatMove({ face: "R", turns: 2 }), "R2");
  assert.equal(formatMove({ face: "R", turns: -2 }), "R2");
});