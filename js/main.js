/**
 * SOLARIS — Interactive 3D Solar System Observatory Entry Point
 *
 * Orchestrates WebGL initialization, asynchronous procedural PBR texture synthesis,
 * Three.js scene graph & lighting, raycasting for hover/selection, smooth orbital
 * & rotational simulation using THREE.Timer, and synchronized UI telemetry.
 */

import * as THREE from 'three';
import { CELESTIAL_BODIES, CELESTIAL_MAP } from './data/celestialData.js';
import { generateAllTextures } from './rendering/textures.js';
import {
  buildSolarSystem,
  createLightingRig,
  createSelectionReticle,
  createStarfield,
  disposeObject,
  evaluateOrbitPosition,
} from './rendering/celestialFactory.js';
import { CameraController } from './interaction/cameraController.js';
import { LabelManager } from './interaction/labelManager.js';
import { UIController } from './ui/uiController.js';

const canvas = document.getElementById('solaris-canvas');
const labelsLayer = document.getElementById('labels-layer');

// Simulation state
const state = {
  isPaused: false,
  speed: 1.0,
  showOrbits: true,
  showLabels: true,
  selectedId: 'earth',
  hoveredId: null,
  elapsedSimTime: 0,
  contextLost: false,
};

let renderer = null;
let scene = null;
let camera = null;
let timer = null;
let cameraController = null;
let labelManager = null;
let uiController = null;
let starfield = null;
let lightingRig = null;
let entities = new Map();
let raycastTargets = [];
let selectionReticle = null;

// Scratch vectors for animation loop (zero per-frame GC allocations)
const _worldPos = new THREE.Vector3();
const _sunDir = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointerNDC = new THREE.Vector2();

// Pointer click-vs-drag detection
let pointerDownPos = { x: 0, y: 0 };
let isPointerDown = false;
let pointerMoved = false;

/**
 * Verifies WebGL support before constructing the renderer.
 */
function detectWebGLSupport() {
  try {
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

/**
 * Updates orbit line visual prominence based on hover & selection state.
 */
function refreshOrbitHighlights() {
  for (const [id, entity] of entities.entries()) {
    if (!entity.orbitLine) continue;
    entity.orbitLine.visible = state.showOrbits;

    const mat = entity.orbitLine.material;
    if (id === state.selectedId) {
      mat.opacity = 0.72;
    } else if (id === state.hoveredId) {
      mat.opacity = 0.56;
    } else {
      mat.opacity = entity.data.parentId ? 0.28 : 0.2;
    }
  }
}

function selectBody(bodyId, { focusCamera = false, openMobileInspector = false } = {}) {
  const entity = entities.get(bodyId);
  if (!entity) return;

  state.selectedId = bodyId;
  uiController.updateSelectedBody(bodyId);
  if (labelManager) labelManager.setSelected(bodyId);
  refreshOrbitHighlights();

  if (selectionReticle) {
    selectionReticle.visible = true;
    const baseScale = entity.data.visual.radius * (entity.data.visual.rings ? 2.65 : 1.55);
    selectionReticle.scale.setScalar(baseScale);
  }

  if (focusCamera && cameraController) {
    cameraController.focusOn(entity);
  }

  if (openMobileInspector) {
    uiController.openMobileInspectorIfNarrow();
  }
}

function setPaused(nextPaused) {
  state.isPaused = Boolean(nextPaused);
  uiController.updatePauseState(state.isPaused);
}

function setSpeed(nextSpeed) {
  const clamped = Math.max(0.1, Math.min(5.0, Number(nextSpeed) || 1.0));
  state.speed = Math.round(clamped * 10) / 10;
  uiController.updateSpeedState(state.speed);
}

function setOrbitsVisible(visible) {
  state.showOrbits = Boolean(visible);
  uiController.updateOrbitsState(state.showOrbits);
  refreshOrbitHighlights();
}

function setLabelsVisible(visible) {
  state.showLabels = Boolean(visible);
  uiController.updateLabelsState(state.showLabels);
  if (labelManager) labelManager.setVisible(state.showLabels);
}

function resetCamera() {
  if (cameraController) {
    cameraController.resetToOverview();
  }
}

/**
 * Raycasts the current pointer position against celestial bodies.
 */
function pickBodyAtClientCoords(clientX, clientY) {
  if (!camera || raycastTargets.length === 0) return null;
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;

  _pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  _pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;

  _raycaster.setFromCamera(_pointerNDC, camera);
  const hits = _raycaster.intersectObjects(raycastTargets, false);
  if (hits.length === 0) return null;

  return hits[0].object.userData.bodyId || null;
}

function bindViewportInteraction() {
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    isPointerDown = true;
    pointerMoved = false;
    pointerDownPos = { x: e.clientX, y: e.clientY };
  });

  canvas.addEventListener('pointermove', (e) => {
    if (isPointerDown) {
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (dx * dx + dy * dy > 36) {
        pointerMoved = true;
      }
      if (pointerMoved) {
        uiController.showHoverTooltip(null);
        return;
      }
    }

    const hitId = pickBodyAtClientCoords(e.clientX, e.clientY);
    if (hitId !== state.hoveredId) {
      state.hoveredId = hitId;
      canvas.classList.toggle('is-hovering-body', Boolean(hitId));
      if (labelManager) labelManager.setHovered(hitId);
      refreshOrbitHighlights();
    }

    if (hitId) {
      const body = CELESTIAL_MAP.get(hitId);
      uiController.showHoverTooltip(body, e.clientX, e.clientY);
    } else {
      uiController.showHoverTooltip(null);
    }
  });

  canvas.addEventListener('pointerup', (e) => {
    if (e.button !== 0) return;
    const wasClick = isPointerDown && !pointerMoved;
    isPointerDown = false;

    if (wasClick) {
      const hitId = pickBodyAtClientCoords(e.clientX, e.clientY);
      if (hitId) {
        selectBody(hitId, { focusCamera: true, openMobileInspector: true });
      }
    }
  });

  canvas.addEventListener('pointerleave', () => {
    isPointerDown = false;
    if (state.hoveredId !== null) {
      state.hoveredId = null;
      canvas.classList.remove('is-hovering-body');
      if (labelManager) labelManager.setHovered(null);
      refreshOrbitHighlights();
    }
    uiController.showHoverTooltip(null);
  });
}

function handleResize() {
  if (!renderer || !camera) return;
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  const dpr = Math.min(window.devicePixelRatio, 1.5);
  renderer.setPixelRatio(dpr);
  renderer.setSize(width, height, false);
  if (starfield) {
    starfield.material.uniforms.uPixelRatio.value = dpr;
  }
}

/**
 * Per-frame simulation update & Three.js render step.
 */
function animate() {
  timer.update();
  const dt = Math.min(Math.max(timer.getDelta(), 0), 0.1);
  const simDt = state.isPaused ? 0 : dt * state.speed;
  state.elapsedSimTime += simDt;

  // Starfield gentle twinkle (continues subtly even when orbits are paused)
  if (starfield) {
    starfield.material.uniforms.uTime.value += dt;
  }

  // Advance planetary orbits, rotations, clouds, and shader uniforms
  for (const entity of entities.values()) {
    const { visual } = entity.data;

    if (entity.id === 'sun') {
      if (entity.sunMaterial) {
        entity.sunMaterial.uniforms.uTime.value += state.isPaused ? dt * 0.15 : dt * (0.6 + state.speed * 0.4);
      }
      entity.mesh.rotation.y += visual.rotationSpeed * simDt;
      continue;
    }

    // Orbital revolution
    entity.angle += visual.orbitSpeed * simDt;
    evaluateOrbitPosition(visual.orbitRadius, visual.eccentricity, entity.angle, entity.orbitalAnchor.position);

    // Axial rotation (respects retrograde spin for Venus and Uranus)
    const spinDir = visual.retrograde ? -1 : 1;
    entity.mesh.rotation.y += visual.rotationSpeed * simDt * spinDir;

    if (entity.cloudMesh) {
      entity.cloudMesh.rotation.y += visual.rotationSpeed * 1.18 * simDt;
    }

    // Keep analytical planetary shadow center accurate for Saturn & Uranus rings
    if (entity.ringMesh) {
      entity.orbitalAnchor.getWorldPosition(_worldPos);
      entity.ringMesh.material.uniforms.uPlanetCenter.value.copy(_worldPos);
    }
  }

  // Align the dedicated shadow-casting directional light with the focused body (or Earth in overview)
  if (lightingRig && lightingRig.shadowLight) {
    const shadowTargetEntity =
      (cameraController?.focusedEntity && cameraController.focusedEntity.id !== 'sun'
        ? cameraController.focusedEntity
        : entities.get('earth')) || null;

    if (shadowTargetEntity) {
      shadowTargetEntity.orbitalAnchor.getWorldPosition(_worldPos);
      _sunDir.copy(_worldPos).normalize();
      lightingRig.shadowLight.target.position.copy(_worldPos);
      lightingRig.shadowLight.position.copy(_worldPos).addScaledVector(_sunDir, -16);
      lightingRig.shadowLight.target.updateMatrixWorld();
    }
  }

  // Track 3D selection reticle around currently selected body
  if (selectionReticle && selectionReticle.visible) {
    const selEntity = entities.get(state.selectedId);
    if (selEntity) {
      selEntity.orbitalAnchor.getWorldPosition(_worldPos);
      selectionReticle.position.copy(_worldPos);
      selectionReticle.rotation.y += dt * 0.35;
    }
  }

  // Smooth camera transitions & orbital target following
  if (cameraController) {
    cameraController.update(dt);
  }

  // Render scene (skip gracefully if WebGL context is currently lost)
  if (!state.contextLost) {
    renderer.render(scene, camera);
  }

  // Project 2D labels after camera matrices have updated
  if (labelManager) {
    labelManager.update(camera, window.innerWidth, window.innerHeight);
  }
}

/**
 * Initializes the SOLARIS Observatory application.
 */
async function init() {
  uiController = new UIController({
    onSelectAndFocus: (id) => selectBody(id, { focusCamera: true }),
    onFocusBody: (id) => selectBody(id, { focusCamera: true }),
    onResetCamera: () => resetCamera(),
    onTogglePause: () => setPaused(!state.isPaused),
    onSpeedChange: (val) => setSpeed(val),
    onToggleOrbits: () => setOrbitsVisible(!state.showOrbits),
    onToggleLabels: () => setLabelsVisible(!state.showLabels),
  });

  if (!detectWebGLSupport()) {
    uiController.showWebGLError(
      'Your browser or GPU driver does not support WebGL rendering. Enable hardware acceleration or try a modern WebGL-capable browser.'
    );
    return;
  }

  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    console.error('[SOLARIS] Failed to initialize WebGLRenderer:', err);
    uiController.showWebGLError('WebGL context initialization failed. Please check your browser graphics settings.');
    return;
  }

  const dpr = Math.min(window.devicePixelRatio, 1.5);
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  // Resilient WebGL context loss/restore lifecycle
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    state.contextLost = true;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    state.contextLost = false;
  });

  scene = new THREE.Scene();
  scene.background = new THREE.Color('#03060e');

  camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.25, 2200);

  // Build starfield and lighting rig
  starfield = createStarfield();
  scene.add(starfield.points);
  lightingRig = createLightingRig(scene);

  // Synthesize procedural PBR textures incrementally without blocking UI
  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
  const textureBank = await generateAllTextures(CELESTIAL_BODIES, maxAnisotropy, (progress, statusText) => {
    uiController.setLoadingProgress(progress, statusText);
  });

  // Construct 3D solar system entities
  const built = buildSolarSystem(scene, CELESTIAL_BODIES, textureBank);
  entities = built.entities;
  raycastTargets = built.raycastTargets;

  selectionReticle = createSelectionReticle(scene);

  // Camera controller & OrbitControls
  cameraController = new CameraController(camera, renderer.domElement, (mode, focusedId) => {
    uiController.updateViewMode(mode, focusedId);
  });

  // 2D projected labels
  labelManager = new LabelManager(labelsLayer, entities, (id) => {
    selectBody(id, { focusCamera: true, openMobileInspector: true });
  });

  // Default selected telemetry (Earth) while starting in wide solar system overview
  selectBody('earth', { focusCamera: false });

  bindViewportInteraction();
  window.addEventListener('resize', handleResize);

  // Start r187-compliant Timer animation loop
  timer = new THREE.Timer();
  timer.connect(document);
  renderer.setAnimationLoop(animate);

  // Expose diagnostic & verification interface
  window.__SOLARIS__ = {
    renderer,
    scene,
    camera,
    controls: cameraController.controls,
    state,
    entities,
    selectBody: (id, focus = true) => selectBody(id, { focusCamera: focus }),
    resetCamera,
    setPaused,
    setSpeed,
    setOrbitsVisible,
    setLabelsVisible,
  };
  Object.assign(window, { renderer, scene });

  uiController.hideLoading();
}

// Graceful resource cleanup on page unload
window.addEventListener('beforeunload', () => {
  if (renderer) renderer.setAnimationLoop(null);
  if (timer) timer.dispose();
  if (cameraController) cameraController.dispose();
  if (labelManager) labelManager.dispose();
  if (uiController) uiController.dispose();
  if (scene) disposeObject(scene);
  if (renderer) renderer.dispose();
  window.removeEventListener('resize', handleResize);
});

init();
