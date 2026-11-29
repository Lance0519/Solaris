# Contributing to SOLARIS

Thank you for your interest in improving **SOLARIS — Interactive 3D Solar System Observatory**.

## Development Setup

```bash
git clone https://github.com/Lance0519/Solaris.git
cd Solaris
npm install
npm start
```

Before opening a pull request, run the verification suite:

```bash
npm run check
npm run build:pages
```

## Architectural & Code Standards

- **Zero unnecessary dependencies**: Keep the application built on standard HTML5, CSS3, ES6+ modules, and Three.js without introducing heavy frameworks or bundlers.
- **Separation of concerns**: Keep scientific telemetry inside `js/data/celestialData.js`, 3D scene/material generation inside `js/rendering/`, camera & label interaction inside `js/interaction/`, and DOM presentation inside `js/ui/`.
- **Three.js r187 conventions**:
  - Tag color textures with `THREE.SRGBColorSpace`; leave data maps (`bumpMap`, `roughnessMap`) linear.
  - Use `THREE.Timer` with clamped delta time (never deprecated `THREE.Clock`).
  - Avoid per-frame heap allocations inside the animation loop; reuse module-scoped `THREE.Vector3` scratch objects.
  - Dispose any newly allocated GPU geometries, materials, or textures cleanly.
- **Scientific accuracy**: Cite NASA Planetary Fact Sheets or IAU definitions when adding or updating astronomical figures, and distinguish exact/defined values from approximate means.
- **UI polish**: Use crisp inline SVG iconography rather than emojis, maintain keyboard accessibility, and test both desktop and mobile viewports.
