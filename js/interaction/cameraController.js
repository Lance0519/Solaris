/**
 * SOLARIS — Interpolated Camera & OrbitControls Manager
 *
 * Provides silky-smooth transitions between heliocentric overview and
 * individual planet inspection, automatic sunlit 3/4 framing, and seamless
 * orbital delta-tracking so users can orbit and zoom around moving planets.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export const OVERVIEW_CAMERA_POS = new THREE.Vector3(0, 122, 214);
export const OVERVIEW_TARGET = new THREE.Vector3(0, 0, 0);

export class CameraController {
  constructor(camera, domElement, onModeChange) {
    this.camera = camera;
    this.onModeChange = onModeChange || (() => {});

    this.controls = new OrbitControls(camera, domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = true;
    this.controls.minDistance = 1.6;
    this.controls.maxDistance = 420;
    this.controls.rotateSpeed = 0.72;
    this.controls.zoomSpeed = 0.95;
    this.controls.panSpeed = 0.85;

    this.mode = 'overview'; // 'overview' | 'inspect'
    this.focusedEntity = null;

    // Transition interpolation state
    this.isTransitioning = false;
    this.desiredCameraPos = OVERVIEW_CAMERA_POS.clone();
    this.desiredTarget = OVERVIEW_TARGET.clone();
    this.desiredOffsetFromEntity = new THREE.Vector3();

    // Scratch vectors (zero per-frame allocation)
    this._entityPos = new THREE.Vector3();
    this._lastEntityPos = new THREE.Vector3();
    this._hasLastEntityPos = false;
    this._delta = new THREE.Vector3();
    this._toSun = new THREE.Vector3();
    this._side = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);

    // If the user grabs the controls during an automated glide, yield immediately
    this._onUserInteractStart = () => {
      this.isTransitioning = false;
    };
    this.controls.addEventListener('start', this._onUserInteractStart);

    // Initialize overview framing
    this.camera.position.copy(OVERVIEW_CAMERA_POS);
    this.controls.target.copy(OVERVIEW_TARGET);
    this.controls.update();
  }

  /**
   * Computes a well-lit 3/4 inspection offset relative to a body's current position,
   * showcasing both the sunlit day hemisphere and the shadow terminator.
   */
  _computeInspectionOffset(entity, worldPos, outVec) {
    const visual = entity.data.visual;
    const distance = Math.max(visual.radius * (visual.cameraDistanceMultiplier || 4.0), 2.4);

    if (entity.id === 'sun') {
      outVec.set(0.38, 0.28, 0.88).normalize().multiplyScalar(distance);
      return outVec;
    }

    // Direction toward Sun (0,0,0), rotated ~38 deg sideways and lifted ~22 deg for 3/4 terminator lighting
    this._toSun.copy(worldPos).negate();
    if (this._toSun.lengthSq() < 0.0001) {
      this._toSun.set(0, 0, 1);
    } else {
      this._toSun.normalize();
    }

    this._side.crossVectors(this._up, this._toSun).normalize();
    outVec
      .copy(this._toSun)
      .multiplyScalar(0.76)
      .addScaledVector(this._side, 0.56)
      .addScaledVector(this._up, 0.34)
      .normalize()
      .multiplyScalar(distance);

    return outVec;
  }

  /**
   * Smoothly focuses and locks orbital tracking onto a celestial entity.
   */
  focusOn(entity) {
    if (!entity) return;
    this.focusedEntity = entity;
    this.mode = 'inspect';

    entity.orbitalAnchor.getWorldPosition(this._entityPos);
    this._lastEntityPos.copy(this._entityPos);
    this._hasLastEntityPos = true;

    this._computeInspectionOffset(entity, this._entityPos, this.desiredOffsetFromEntity);
    this.desiredTarget.copy(this._entityPos);
    this.desiredCameraPos.copy(this._entityPos).add(this.desiredOffsetFromEntity);

    // Adjust zoom floor proportionally to the inspected body
    this.controls.minDistance = Math.max(entity.data.visual.radius * 1.45, 1.15);
    this.isTransitioning = true;
    this.onModeChange(this.mode, entity.id);
  }

  /**
   * Smoothly returns to the wide heliocentric overview.
   */
  resetToOverview() {
    this.focusedEntity = null;
    this._hasLastEntityPos = false;
    this.mode = 'overview';
    this.controls.minDistance = 12;

    this.desiredTarget.copy(OVERVIEW_TARGET);
    this.desiredCameraPos.copy(OVERVIEW_CAMERA_POS);
    this.isTransitioning = true;
    this.onModeChange(this.mode, null);
  }

  /**
   * Called once per animation frame with clamped delta time (seconds).
   */
  update(dt) {
    const smooth = 1 - Math.exp(-4.6 * dt);

    if (this.focusedEntity) {
      this.focusedEntity.orbitalAnchor.getWorldPosition(this._entityPos);

      if (this._hasLastEntityPos) {
        // Follow the moving planet's orbital translation seamlessly
        this._delta.subVectors(this._entityPos, this._lastEntityPos);
        this.camera.position.add(this._delta);
        this.controls.target.add(this._delta);
      }
      this._lastEntityPos.copy(this._entityPos);
      this._hasLastEntityPos = true;

      if (this.isTransitioning) {
        this.desiredTarget.copy(this._entityPos);
        this.desiredCameraPos.copy(this._entityPos).add(this.desiredOffsetFromEntity);

        this.controls.target.lerp(this.desiredTarget, smooth);
        this.camera.position.lerp(this.desiredCameraPos, smooth);

        const posDist = this.camera.position.distanceTo(this.desiredCameraPos);
        const tgtDist = this.controls.target.distanceTo(this.desiredTarget);
        if (posDist < 0.06 && tgtDist < 0.03) {
          this.camera.position.copy(this.desiredCameraPos);
          this.controls.target.copy(this.desiredTarget);
          this.isTransitioning = false;
        }
      }
    } else if (this.isTransitioning) {
      this.controls.target.lerp(this.desiredTarget, smooth);
      this.camera.position.lerp(this.desiredCameraPos, smooth);

      const posDist = this.camera.position.distanceTo(this.desiredCameraPos);
      const tgtDist = this.controls.target.distanceTo(this.desiredTarget);
      if (posDist < 0.12 && tgtDist < 0.06) {
        this.camera.position.copy(this.desiredCameraPos);
        this.controls.target.copy(this.desiredTarget);
        this.isTransitioning = false;
      }
    }

    this.controls.update();
  }

  dispose() {
    this.controls.removeEventListener('start', this._onUserInteractStart);
    this.controls.dispose();
  }
}
