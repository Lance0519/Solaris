/**
 * SOLARIS — 2D Projected Planetary Label Manager
 *
 * Projects 3D celestial positions into screen coordinates each frame,
 * handles frustum culling, hover/selection states, and declutters Earth's Moon
 * label at wide overview distances.
 */

import * as THREE from 'three';

export class LabelManager {
  constructor(containerEl, entities, onLabelClick) {
    this.container = containerEl;
    this.entities = entities;
    this.onLabelClick = onLabelClick;
    this.visible = true;
    this.selectedId = null;
    this.hoveredId = null;

    this._elements = new Map();
    this._projVec = new THREE.Vector3();
    this._earthPos = new THREE.Vector3();

    this._buildElements();
  }

  _buildElements() {
    this.container.innerHTML = '';

    for (const [id, entity] of this.entities.entries()) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'planet-label';
      btn.dataset.bodyId = id;
      btn.setAttribute('aria-label', `Select ${entity.data.name}`);

      const dot = document.createElement('span');
      dot.className = 'planet-label-dot';
      dot.style.backgroundColor = entity.data.indicatorColor;

      const text = document.createElement('span');
      text.className = 'planet-label-text';
      text.textContent = entity.data.name;

      btn.appendChild(dot);
      btn.appendChild(text);

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.onLabelClick) this.onLabelClick(id);
      });

      this.container.appendChild(btn);
      this._elements.set(id, btn);
    }
  }

  setVisible(isVisible) {
    this.visible = Boolean(isVisible);
    this.container.classList.toggle('is-hidden', !this.visible);
  }

  setSelected(id) {
    this.selectedId = id;
    for (const [key, el] of this._elements.entries()) {
      el.classList.toggle('is-selected', key === id);
    }
  }

  setHovered(id) {
    this.hoveredId = id;
    for (const [key, el] of this._elements.entries()) {
      el.classList.toggle('is-hovered', key === id);
    }
  }

  /**
   * Projects every celestial body into viewport pixels and updates transforms.
   */
  update(camera, width, height) {
    if (!this.visible) return;

    const earthEntity = this.entities.get('earth');
    let earthCamDist = Infinity;
    if (earthEntity) {
      earthEntity.orbitalAnchor.getWorldPosition(this._earthPos);
      earthCamDist = camera.position.distanceTo(this._earthPos);
    }

    for (const [id, entity] of this.entities.entries()) {
      const el = this._elements.get(id);
      if (!el) continue;

      // Show Moon label only when zoomed near Earth or when Moon itself is selected
      if (id === 'moon') {
        const showMoon = earthCamDist < 34 || this.selectedId === 'moon';
        if (!showMoon) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
      }

      entity.orbitalAnchor.getWorldPosition(this._projVec);
      const yLift = entity.data.visual.radius * (id === 'sun' ? 1.15 : 1.26);
      this._projVec.y += yLift;

      this._projVec.project(camera);

      // Behind camera or out of clip frustum
      if (
        this._projVec.z > 1 ||
        this._projVec.z < -1 ||
        this._projVec.x < -1.1 ||
        this._projVec.x > 1.1 ||
        this._projVec.y < -1.1 ||
        this._projVec.y > 1.1
      ) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        continue;
      }

      const x = (this._projVec.x * 0.5 + 0.5) * width;
      const y = Math.max(108, (-this._projVec.y * 0.5 + 0.5) * height);

      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
      el.style.opacity = '1';
      el.style.pointerEvents = 'auto';
    }
  }

  dispose() {
    this.container.innerHTML = '';
    this._elements.clear();
  }
}
