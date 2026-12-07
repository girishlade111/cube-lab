# Cube Lab

Cube Lab is a small, browser-based 3D Rubik’s Cube puzzle. Turn faces, orbit and zoom around the cube, generate a scramble, and retrace your moves to return to the solved state.

The app is built with vanilla JavaScript, Three.js, and Vite. It runs entirely in the browser; it has no backend, account system, or server-side data store.

## Features

- Interactive 3D model of a standard 3 × 3 × 3 cube.
- Animated clockwise and counter-clockwise turns on all six faces.
- Mouse or touch drag to orbit the view and scroll or pinch to zoom.
- Keyboard shortcuts for face turns.
- A 20-move scramble that avoids repeating the same face on adjacent turns.
- Undo the latest move, solve by reversing the recorded move sequence, or reset the cube.
- Move count, solved/in-play status, and a recent-move history.
- Responsive layout, keyboard focus styling, and reduced-motion support.
- Design values organized in a JSON theme-token file.

## Controls

| Action | How to use it |
| --- | --- |
| Turn a face clockwise | Select a face button, or press `U`, `D`, `L`, `R`, `F`, or `B`. |
| Turn a face counter-clockwise | Select the counter-clockwise button, or hold `Shift` and press a face key. |
| Orbit the view | Drag across the 3D playfield. |
| Zoom | Scroll over the 3D playfield; touch devices can use a pinch gesture. |
| Scramble | Select **Scramble** to apply 20 generated turns. |
| Undo | Select **Undo** to reverse the latest recorded turn. |
| Solve | Select **Solve** to reverse the recorded move sequence in reverse order. |
| Reset | Select **Reset** to return the cube to solved and clear the recorded sequence. |

The history display shows the latest 12 turns. The move count reflects the number of moves currently in the recorded sequence, not a lifetime count of every animation performed.

> **About Solve:** this is a history-based undo, not an independent Rubik’s Cube solving algorithm. It can retrace turns made through the app’s controls and scramble button during the current page session. The cube state and move history are held in memory and are cleared when the page is reloaded.

## Tech Stack

- **Language:** JavaScript ES modules
- **3D rendering and controls:** Three.js, including `OrbitControls` and `RoundedBoxGeometry`
- **Development server and production bundler:** Vite
- **Tests:** Node.js built-in test runner (`node:test`)
- **Theme:** Design tokens in `tokens/theme.json`, resolved by `src/theme.js`
- **Package manager:** npm, with dependency versions recorded in `package-lock.json`

## Requirements

- Node.js `^20.19.0` or `>=22.12.0` (the supported versions required by the locked Vite 7 release).
- npm, included with Node.js.
- A modern browser with WebGL enabled.

No environment variables, database, API keys, or backend service are needed. The stylesheet requests Manrope and DM Mono from Google Fonts; if those fonts cannot be reached, the configured system-font fallbacks are used.

## Get Started

### 1. Clone the repository

```bash
git clone https://github.com/girishlade111/cube-lab.git
cd cube-lab
```

### 2. Install dependencies

Run `npm ci` to install the exact versions recorded in the lockfile:

```bash
npm ci
```

### 3. Start the development server

```bash
npm run dev
```

Open the local URL printed by Vite (normally [http://localhost:5173](http://localhost:5173)). The configured dev script binds to `0.0.0.0`, so the server may also be reachable from other devices on the same network, depending on your firewall and network settings.

## npm Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server. |
| `npm run build` | Create the optimized static production build in `dist/`. |
| `npm run preview` | Serve the production build locally for a final check (normally at `http://localhost:4173`). Run `npm run build` first. |
| `npm test` | Run the cube-logic tests with Node.js’s built-in test runner. |

## Tests

Run the test suite with:

```bash
npm test
```

The tests in `tests/cube.test.js` cover the cube’s initial solved state, legal turns and inverses, turn identities, deterministic scramble reversal, scramble validation, invalid move handling, and move notation. They exercise the puzzle model directly and do not require a browser or WebGL.

## Production Build

Create and locally inspect the static production build:

```bash
npm run build
npm run preview
```

Vite writes the deployable site to `dist/`. To publish it, configure your static hosting provider to use the project root as the build directory, `npm ci` as the install command, `npm run build` as the build command, and `dist` as the output directory. No server-side runtime is required. No hosting provider or deployment configuration is included in this repository.

## Project Structure

```text
.
├── index.html             # Page shell, accessible controls, and app entry point
├── package.json           # Dependencies and npm scripts
├── package-lock.json      # Reproducible npm dependency lockfile
├── src/
│   ├── cube.js             # Cube state, face turns, inverses, notation, scrambles
│   ├── main.js             # Three.js scene, animation, UI, and input handling
│   ├── style.css           # Responsive layout and interface styling
│   └── theme.js            # Theme-token resolution and CSS custom properties
├── tests/
│   └── cube.test.js        # Node.js tests for cube logic
└── tokens/
    └── theme.json          # Primitive and semantic design tokens
```

## How It Works

### Cube model

`src/cube.js` contains the browser-independent puzzle model. It creates 26 visible cubelets (the center core is not rendered), tracks each cubelet’s position and orientation, and models the six face turns. The model also validates moves, creates inverse moves, formats move notation, generates scrambles, and checks whether every sticker is back on its solved face.

### 3D view and interaction

`src/main.js` builds the Three.js scene and renders the model as cubelets with colored stickers. It uses `OrbitControls` for orbiting and zooming, animates turns, and synchronizes completed turns with the model and the UI history. During a turn sequence, controls are temporarily disabled to keep input and cube state in sync.

### Theme tokens and styling

`tokens/theme.json` holds primitive and semantic values for colors, spacing, typography, radii, and motion. `src/theme.js` resolves semantic references and applies CSS custom properties; `src/style.css` uses these properties for the interface. The stylesheet includes responsive breakpoints and a `prefers-reduced-motion` treatment.

### State and data

The current cube position and move history live in JavaScript memory. They are not written to local storage or sent to a server, and refreshing the page starts a new solved session. The Solve and Reset actions use the move history maintained by the app; they do not infer a solution for a cube state changed outside that recorded sequence.

## Troubleshooting

### `npm ci` or Vite reports an unsupported Node.js version

Check your installed version:

```bash
node --version
npm --version
```

Install Node.js `^20.19.0` or `>=22.12.0`, then run `npm ci` again.

### The 3D cube is blank or does not respond

Use a current browser with hardware acceleration and WebGL enabled. Check the browser’s developer console for WebGL or module-loading errors, and make sure the development server is still running.

### Google Fonts do not load

The app can still run with system fonts. Check the browser’s network access to Google Fonts if you want the intended Manrope and DM Mono typefaces.

### Production changes are not visible

Rebuild the site and deploy the contents of the new `dist/` directory:

```bash
npm run build
```

## Contributing

For a change, keep the cube model in `src/cube.js` independent of browser rendering where possible, and add or update focused tests in `tests/cube.test.js` when puzzle behavior changes. Before submitting a pull request, run:

```bash
npm test
npm run build
```

## License

No license file is currently included. Until a license is added, the repository does not grant an explicit open-source license for reuse.