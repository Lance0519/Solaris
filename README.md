<div align="center">

<img src="./assets/favicon.svg" alt="SOLARIS Observatory Emblem" width="68" height="68" />

# SOLARIS

**Interactive 3D Solar System Observatory**

[![Three.js](https://img.shields.io/badge/Three.js-r187-0f172a?style=flat-square&logo=threedotjs&logoColor=38bdf8)](https://threejs.org/)
[![WebGL](https://img.shields.io/badge/Rendering-WebGL%20%2B%20GLSL-0f172a?style=flat-square&color=0ea5e9)](https://get.webgl.org/)
[![JavaScript](https://img.shields.io/badge/JavaScript-ES6%2B%20Modules-0f172a?style=flat-square&color=8b5cf6)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![CI](https://github.com/Lance0519/Solaris/actions/workflows/ci.yml/badge.svg)](https://github.com/Lance0519/Solaris/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-0f172a?style=flat-square&color=34d399)](./LICENSE)

*Explore the Sun, all eight major planets, Saturn's ring system, and Earth's Moon in real time—powered by vanilla ES6+, Three.js, custom GLSL shaders, and procedural PBR planetary surfaces.*

</div>

---

## Observatory Previews

<p align="center">
  <img src="./docs/screenshots/overview.png" alt="SOLARIS Solar System Overview" width="100%" />
</p>

| Saturn Ring System & Analytical Shadow | Earth Surface, Cloud Deck & Rayleigh Rim |
| :---: | :---: |
| <img src="./docs/screenshots/saturn-rings.png" alt="Saturn Inspection View" width="100%" /> | <img src="./docs/screenshots/earth-inspection.png" alt="Earth Inspection View" width="100%" /> |

---

## Key Capabilities

### 3D Rendering & Graphics Engineering
- **Procedural 3D-Noise PBR Textures** — Seamless equirectangular albedo, bump, roughness, and cloud textures generated on offscreen canvases using 3D spherical noise coordinates (`cos/sin` unit-sphere sampling) for zero polar pinching and zero longitudinal seams. Runs asynchronously across animation frames without blocking the UI.
- **Custom GLSL Planetary Shaders**:
  - **Animated Solar Photosphere** with granulation flow, limb darkening, Fresnel chromosphere rim, and additive radial corona halo.
  - **Sunlit Fresnel Atmospheres** that peak along the illuminated planetary limb and twilight terminator rather than glowing uniformly on the night side.
  - **Analytically Shadowed Planetary Rings** with polar radial UV mapping (Saturn's C-ring, B-ring, Cassini Division, A-ring, Encke Gap, and F-ring; Uranus's narrow icy ringlets) computing real-time ray-sphere planetary shadow occlusion from the Sun.
  - **Multi-Spectral 3D Starfield** featuring 7,200 stars across O/B/A/F/G/K/M color temperatures, an inclined Milky Way galactic band, and subtle depth-scaled twinkle.
- **Physically Inspired Motion** — True axial obliquities (including Venus's `177.36°` retrograde spin and Uranus's `97.77°` sideways roll), real orbital plane inclinations, elliptical orbits, and Earth's Moon orbiting Earth.
- **Performance & Reliability** — Capped HiDPI pixel ratio (`<= 1.5`), `ACESFilmicToneMapping`, `PCFShadowMap` directional shadow tracking, `THREE.Timer` clamped delta loop, WebGL capability fallback, context-loss recovery, and complete GPU resource disposal.

### Interactive Exploration & UI
- **Smooth Interpolated Camera System** — Exponentially damped transitions between heliocentric Overview and sunlit 3/4 Planet Inspection, with seamless orbital delta-tracking so you can freely orbit, pan, and zoom around moving planets.
- **Raycaster Hover & Click Picking** — Click-vs-drag threshold prevents accidental selection while orbiting, paired with padded hit volumes for small bodies, live hover tooltips, orbit-line highlighting, and a 3D selection reticle.
- **Observatory Glassmorphism HUD** — Searchable Celestial Catalog, live Scientific Telemetry Inspector (explicitly separating exact/defined values from approximate astronomical measurements), bottom simulation transport dock, Scale Model methodology dialog, and responsive mobile drawers.

---

## Controls & Shortcuts

| Input | Action |
| :--- | :--- |
| **Left-Drag** | Orbit camera around target |
| **Scroll Wheel / Pinch** | Zoom in / out |
| **Right-Drag** | Pan camera |
| **Click Body / Label / Sidebar** | Select body & smoothly focus camera |
| `Space` | Pause / Resume orbital simulation |
| `O` | Toggle orbital paths |
| `L` | Toggle 2D projected planetary labels |
| `R` | Reset camera to heliocentric overview |
| `Esc` | Close open dialog/drawer or return to overview |
| `1` – `9` | Quick-focus Sun (`1`) through Neptune (`9`) |

---

## Scientific Data & Visual Scaling

Scientific measurements are drawn from NASA Planetary Fact Sheets and IAU conventions, clearly distinguishing between defined/exact figures and approximate mean measurements.

| Body | Type | Mean Diameter | Distance from Sun | Orbital Period | Known Moons |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Sun** | G2V Main-Sequence Star | `≈ 1,392,700 km` | `0 AU` (exact origin) | `≈ 230M yr` (galactic) | N/A (8 planets) |
| **Mercury** | Terrestrial Planet | `≈ 4,879 km` | `≈ 0.387 AU` | `87.97 d` | `0` (exact) |
| **Venus** | Terrestrial Planet | `≈ 12,104 km` | `≈ 0.723 AU` | `224.70 d` | `0` (exact) |
| **Earth** | Terrestrial Planet | `≈ 12,742 km` | `1.000 AU` (IAU defined) | `365.256 d` | `1` (exact) |
| **Moon** | Natural Satellite | `≈ 3,474 km` | `≈ 384,400 km` from Earth | `27.32 d` | `0` (exact) |
| **Mars** | Terrestrial Planet | `≈ 6,779 km` | `≈ 1.524 AU` | `686.98 d` | `2` (exact) |
| **Jupiter** | Gas Giant | `≈ 139,820 km` | `≈ 5.204 AU` | `11.86 yr` | `95` (IAU/JPL) |
| **Saturn** | Gas Giant | `≈ 116,460 km` | `≈ 9.583 AU` | `29.45 yr` | `146+` (IAU/JPL) |
| **Uranus** | Ice Giant | `≈ 50,724 km` | `≈ 19.19 AU` | `84.02 yr` | `28` (IAU/JPL) |
| **Neptune** | Ice Giant | `≈ 49,244 km` | `≈ 30.07 AU` | `164.79 yr` | `16` (IAU/JPL) |

> **Visual Compression Model:** True solar system distances span over 4.5 billion km. To keep navigation fluid and planets readable, SOLARIS compresses radii and orbital spacing non-linearly while strictly preserving heliocentric order, true size hierarchy (`Sun > Jupiter > Saturn > Uranus > Neptune > Earth > Venus > Mars > Mercury > Moon`), axial tilts, and orbital inclinations.

---

## Project Architecture

```text
Solaris/
├── index.html                        # App shell, ES import map, observatory layout
├── server.mjs                        # Zero-dependency local static dev server
├── package.json                      # Three.js r187 dependency & npm scripts
├── assets/
│   └── favicon.svg                   # SOLARIS orbital emblem
├── css/
│   └── styles.css                    # Glassmorphism design system & responsive breakpoints
├── js/
│   ├── main.js                       # WebGL lifecycle, loop, raycaster, state orchestration
│   ├── data/
│   │   └── celestialData.js          # Scientific telemetry & visual scaling model
│   ├── rendering/
│   │   ├── textures.js               # Async 3D-noise procedural PBR texture synthesizer
│   │   └── celestialFactory.js       # Starfield, Sun, planets, atmospheres, rings, lights
│   ├── interaction/
│   │   ├── cameraController.js       # Smooth OrbitControls transitions & orbital tracking
│   │   └── labelManager.js           # 3D-to-2D projected clickable labels
│   └── ui/
│       └── uiController.js           # Sidebar, telemetry inspector, dock, shortcuts, drawers
├── scripts/
│   ├── verify.mjs                    # Dataset integrity, asset & HTTP server verification
│   └── build-pages.mjs               # Static bundle builder for GitHub Pages
└── .github/workflows/
    ├── ci.yml                        # Automated syntax, data integrity & server CI checks
    └── deploy-pages.yml              # GitHub Pages automated deployment workflow
```

---

## Getting Started

### Prerequisites
- **Node.js 18+** and **npm**
- Any modern WebGL-capable browser

### Run Locally
```bash
git clone https://github.com/Lance0519/Solaris.git
cd Solaris
npm install
npm start
```
Open **http://127.0.0.1:4173** in your browser.

### Verification & Static Build
```bash
# Run dataset integrity, asset checks, and local HTTP smoke tests
npm run check

# Build a self-contained static bundle in ./dist (for GitHub Pages or any static host)
npm run build:pages
```

### Deploying to GitHub Pages
This repository includes [.github/workflows/deploy-pages.yml](./.github/workflows/deploy-pages.yml). To publish a live site:
1. Open **Settings → Pages** in your GitHub repository.
2. Under **Build and deployment → Source**, select **GitHub Actions**.
3. Push to `main` (or trigger the workflow manually) — SOLARIS will automatically deploy to `https://lance0519.github.io/Solaris/`.

---

## License

Released under the [MIT License](./LICENSE).
