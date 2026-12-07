import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { createScramble, FACE_INFO, formatMove, inverseMove, RubiksCube } from "./cube.js";
import { getToken, getTokenValue } from "./theme.js";
import "./style.css";

const GRID_GAP = 1.04;
const CUBIE_SIZE = 0.96;
const STICKER_SIZE = 0.78;
const STICKER_OFFSET = CUBIE_SIZE / 2 + 0.004;
const cube = new RubiksCube();
const history = [];
const viewport = document.querySelector("#cube-viewport");
const statusElement = document.querySelector("#cube-status");
const statusText = document.querySelector("#status-text");
const moveCount = document.querySelector("#move-count");
const historyList = document.querySelector("#history-list");
const lastMoveLabel = document.querySelector("#last-move-label");
const turnControls = document.querySelector("#turn-controls");
const scrambleButton = document.querySelector("#scramble-button");
const solveButton = document.querySelector("#solve-button");
const undoButton = document.querySelector("#undo-button");
const resetButton = document.querySelector("#reset-button");
const colorNames = ["white", "yellow", "green", "blue", "red", "orange"];
const colorMaterials = new Map();
const cubeletViews = new Map();
const cubeletGeometry = new RoundedBoxGeometry(CUBIE_SIZE, CUBIE_SIZE, CUBIE_SIZE, 3, 0.075);
const cubeletMaterial = new THREE.MeshStandardMaterial({ color: getToken("semantic.cube-body"), roughness: 0.55 });
const stickerGeometry = new THREE.PlaneGeometry(STICKER_SIZE, STICKER_SIZE);
const cubeRoot = new THREE.Group();
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
const orientationMatrix = new THREE.Matrix4();
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const turnDuration = reduceMotion ? 0 : Number.parseFloat(getToken("semantic.move-duration"));
let busy = false;

function makeColorMaterials() {
  // inv: colorMaterials contains one reusable material for each of the six sticker colors.
  for (const color of colorNames) {
    // term: the finite list of six sticker colors is consumed once.
    colorMaterials.set(color, new THREE.MeshStandardMaterial({
      color: getToken(`semantic.cube-face-${color}`),
      roughness: 0.48,
      metalness: 0,
    }));
  }
}

function setCubeletTransform(view, state) {
  const [a, b, c, d, e, f, g, h, i] = state.orientation;
  orientationMatrix.set(a, b, c, 0, d, e, f, 0, g, h, i, 0, 0, 0, 0, 1);
  view.position.set(...state.position.map((coordinate) => coordinate * GRID_GAP));
  view.quaternion.setFromRotationMatrix(orientationMatrix);
}

function createCubelet(state) {
  const cubelet = new THREE.Group();
  const body = new THREE.Mesh(cubeletGeometry, cubeletMaterial);
  cubelet.add(body);

  // inv: each sticker in the cubie's solved home state is represented by one visible face mesh.
  for (const sticker of state.stickers) {
    // term: the finite sticker list for this cubie is consumed once.
    const normal = new THREE.Vector3(...sticker.normal);
    const mesh = new THREE.Mesh(
      stickerGeometry,
      colorMaterials.get(sticker.color),
    );
    mesh.position.copy(normal).multiplyScalar(STICKER_OFFSET);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    cubelet.add(mesh);
  }

  cubeRoot.add(cubelet);
  setCubeletTransform(cubelet, state);
  cubeletViews.set(state.id, cubelet);
}

function createScene() {
  scene.add(cubeRoot);
  scene.add(new THREE.AmbientLight(getToken("semantic.light-ambient"), 2.2));
  const keyLight = new THREE.DirectionalLight(getToken("semantic.light-key"), 3.2);
  keyLight.position.set(5, 8, 6);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(getToken("semantic.light-fill"), 1.4);
  fillLight.position.set(-5, 1, -4);
  scene.add(fillLight);

  camera.position.set(5.2, 4.2, 6.4);
  camera.lookAt(0, 0, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.domElement.className = "cube-canvas";
  renderer.domElement.setAttribute("aria-hidden", "true");
  viewport.append(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.enablePan = false;
  controls.minDistance = 5.2;
  controls.maxDistance = 12;
  controls.minPolarAngle = 0.35;
  controls.maxPolarAngle = Math.PI - 0.35;
  controls.target.set(0, 0, 0);

  makeColorMaterials();

  // inv: every model cubie has exactly one matching, transformable 3D cubelet.
  for (const state of cube.cubies) {
    // term: the finite 26-cubie model is consumed once.
    createCubelet(state);
  }

  const resizeObserver = new ResizeObserver((entries) => {
    const entry = entries[0];
    if (!entry || entry.contentRect.width === 0 || entry.contentRect.height === 0) return;
    camera.aspect = entry.contentRect.width / entry.contentRect.height;
    camera.updateProjectionMatrix();
    renderer.setSize(entry.contentRect.width, entry.contentRect.height, false);
  });
  resizeObserver.observe(viewport);

  renderer.setAnimationLoop(() => {
    controls.update();
    renderer.render(scene, camera);
  });
}

function cubicBezier(progress, curve) {
  if (progress === 0 || progress === 1) return progress;
  const [x1, y1, x2, y2] = curve;
  let parameter = progress;

  // inv: parameter remains in the unit interval while Newton's method approaches the input x value.
  for (let iteration = 0; iteration < 6; iteration += 1) {
    // term: iteration increases by one and is bounded above by six.
    const inverse = 1 - parameter;
    const x = 3 * inverse * inverse * parameter * x1 + 3 * inverse * parameter * parameter * x2 + parameter ** 3;
    const slope = 3 * inverse * inverse * x1 + 6 * inverse * parameter * (x2 - x1) + 3 * parameter * parameter * (1 - x2);
    if (slope === 0) break;
    parameter = THREE.MathUtils.clamp(parameter - (x - progress) / slope, 0, 1);
  }

  const inverse = 1 - parameter;
  return 3 * inverse * inverse * parameter * y1 + 3 * inverse * parameter * parameter * y2 + parameter ** 3;
}

function animateTurn(move) {
  const face = FACE_INFO[move.face];
  const angle = -face.layer * move.turns * Math.PI / 2;
  const pivot = new THREE.Group();
  const axisName = ["x", "y", "z"][face.axis];

  // inv: selectedViews contains every cubelet in the turned layer and no cubelet outside it.
  const selectedViews = cube.cubies
    .filter((state) => state.position[face.axis] === face.layer)
    .map((state) => cubeletViews.get(state.id));

  scene.add(pivot);
  cubeRoot.updateMatrixWorld(true);
  // inv: each selected cubelet is attached to the shared pivot once, preserving its world transform.
  for (const view of selectedViews) {
    // term: the finite nine-cubelet face layer is consumed once.
    pivot.attach(view);
  }

  return new Promise((resolve) => {
    const start = performance.now();
    function step(now) {
      const progress = turnDuration === 0 ? 1 : Math.min((now - start) / turnDuration, 1);
      pivot.rotation[axisName] = angle * cubicBezier(progress, getTokenValue("primitive.motion.ease-out"));
      if (progress < 1) {
        requestAnimationFrame(step);
        return;
      }

      cube.applyMove(move);
      // inv: every cubelet is back under cubeRoot at its integer lattice position and discrete orientation.
      for (const state of cube.cubies) {
        // term: the finite 26-cubie state is consumed once.
        const view = cubeletViews.get(state.id);
        if (view.parent === pivot) cubeRoot.add(view);
        setCubeletTransform(view, state);
      }
      scene.remove(pivot);
      resolve();
    }

    requestAnimationFrame(step);
  });
}

function renderHistory() {
  moveCount.textContent = String(history.length);
  historyList.replaceChildren();

  if (history.length === 0) {
    const empty = document.createElement("li");
    empty.className = "history-empty";
    empty.textContent = "Your move sequence appears here.";
    historyList.append(empty);
    return;
  }

  // inv: the visible sequence contains the most recent twelve recorded moves in original order.
  for (const move of history.slice(-12)) {
    // term: the finite recent-move slice is consumed once.
    const item = document.createElement("li");
    item.textContent = formatMove(move);
    historyList.append(item);
  }
}

function renderState(message) {
  const solved = cube.isSolved();
  statusElement.dataset.state = solved ? "solved" : "mixed";
  statusText.textContent = solved ? "Solved" : "In play";
  if (message) lastMoveLabel.textContent = message;
  renderHistory();
}

function setBusy(nextBusy, activity = "") {
  busy = nextBusy;
  turnControls.setAttribute("aria-busy", String(nextBusy));
  // inv: all face controls and action controls match the current interaction lock state.
  for (const button of turnControls.querySelectorAll("button")) {
    // term: the finite set of face-turn controls is consumed once.
    button.disabled = nextBusy;
  }
  scrambleButton.disabled = nextBusy;
  solveButton.disabled = nextBusy || history.length === 0;
  undoButton.disabled = nextBusy || history.length === 0;
  resetButton.disabled = nextBusy || history.length === 0;
  if (nextBusy && activity) {
    statusElement.dataset.state = "busy";
    statusText.textContent = activity;
  } else {
    statusElement.dataset.state = cube.isSolved() ? "solved" : "mixed";
    statusText.textContent = cube.isSolved() ? "Solved" : "In play";
  }
}

async function runSequence(moves, historyMode, activity) {
  if (busy) return;
  if (moves.length === 0) {
    renderState("Already solved");
    return;
  }

  setBusy(true, activity);
  try {
    // inv: each completed turn has changed cube state and history together; remaining moves are untouched.
    for (let index = 0; index < moves.length; index += 1) {
      // term: index increases by one and is bounded above by moves.length.
      const move = moves[index];
      await animateTurn(move);
      if (historyMode === "record") history.push({ ...move });
      if (historyMode === "remove") history.pop();
      lastMoveLabel.textContent = `${activity} ${index + 1} of ${moves.length}`;
      renderHistory();
    }
    if (historyMode === "clear") history.length = 0;
    const completionMessages = {
      Scrambling: "Scramble complete",
      Solving: "Solved",
      Resetting: "Cube reset",
      Undoing: "Move undone",
      Turning: `Turned ${formatMove(moves[moves.length - 1])}`,
    };
    renderState(completionMessages[activity]);
  } catch (error) {
    statusElement.dataset.state = "error";
    statusText.textContent = "Turn interrupted";
    lastMoveLabel.textContent = error instanceof Error ? error.message : "Try that move again.";
  } finally {
    setBusy(false);
  }
}

turnControls.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-face]");
  if (!button || busy) return;
  const move = { face: button.dataset.face, turns: Number(button.dataset.turns) };
  lastMoveLabel.textContent = `Turning ${formatMove(move)}`;
  void runSequence([move], "record", "Turning");
});

scrambleButton.addEventListener("click", () => {
  const moves = createScramble(20);
  lastMoveLabel.textContent = "Mixing the faces";
  void runSequence(moves, "record", "Scrambling");
});

undoButton.addEventListener("click", () => {
  if (busy || history.length === 0) return;
  const move = inverseMove(history[history.length - 1]);
  lastMoveLabel.textContent = `Undoing ${formatMove(history[history.length - 1])}`;
  void runSequence([move], "remove", "Undoing");
});

solveButton.addEventListener("click", () => {
  if (busy || history.length === 0) return;
  const solution = history.toReversed().map(inverseMove);
  lastMoveLabel.textContent = "Following the move history home";
  void runSequence(solution, "remove", "Solving");
});

resetButton.addEventListener("click", () => {
  if (busy || history.length === 0) return;
  const solution = history.toReversed().map(inverseMove);
  lastMoveLabel.textContent = "Returning to the solved cube";
  void runSequence(solution, "clear", "Resetting");
});

window.addEventListener("keydown", (event) => {
  const target = event.target;
  if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
  if (event.ctrlKey || event.altKey || event.metaKey || busy) return;
  const face = event.key.toUpperCase();
  if (!Object.hasOwn(FACE_INFO, face)) return;
  event.preventDefault();
  const move = { face, turns: event.shiftKey ? -1 : 1 };
  lastMoveLabel.textContent = `Turning ${formatMove(move)}`;
  void runSequence([move], "record", "Turning");
});

createScene();
renderState();