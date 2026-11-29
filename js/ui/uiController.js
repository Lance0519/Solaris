/**
 * SOLARIS — Observatory UI & State Controller
 *
 * Wires the Top Navigation, Left Celestial Catalog, Right Scientific Telemetry
 * Inspector, Bottom Simulation Dock, Scale Model Dialog, Hover Tooltip,
 * keyboard shortcuts, and responsive mobile drawers.
 */

import { CELESTIAL_BODIES, CELESTIAL_MAP, VISUAL_SCALING_NOTES } from '../data/celestialData.js';

const SHORT_DISTANCE_LABELS = {
  sun: '0.00 AU',
  mercury: '0.39 AU',
  venus: '0.72 AU',
  earth: '1.00 AU',
  moon: '384k km',
  mars: '1.52 AU',
  jupiter: '5.20 AU',
  saturn: '9.58 AU',
  uranus: '19.19 AU',
  neptune: '30.07 AU',
};

export class UIController {
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.selectedId = 'earth';
    this.viewMode = 'overview'; // 'overview' | 'inspect'
    this.isPaused = false;
    this.speed = 1.0;
    this.showOrbits = true;
    this.showLabels = true;

    this._cacheElements();
    this._renderCatalog();
    this._renderScaleModal();
    this._bindEvents();
    this.updateSelectedBody(this.selectedId);
    this.updateStatusBar();
  }

  _cacheElements() {
    this.el = {
      loadingOverlay: document.getElementById('loading-overlay'),
      loadingBar: document.getElementById('loading-progress-bar'),
      loadingStatus: document.getElementById('loading-status-text'),
      webglError: document.getElementById('webgl-error'),
      webglErrorMsg: document.getElementById('webgl-error-message'),

      statusPill: document.getElementById('sim-status-pill'),
      statusText: document.getElementById('sim-status-text'),
      modeText: document.getElementById('sim-mode-text'),

      leftSidebar: document.getElementById('left-sidebar'),
      rightPanel: document.getElementById('right-panel'),
      drawerBackdrop: document.getElementById('drawer-backdrop'),
      btnToggleSidebar: document.getElementById('btn-toggle-sidebar'),
      btnCloseSidebar: document.getElementById('btn-close-sidebar'),
      btnToggleInspector: document.getElementById('btn-toggle-inspector'),
      btnCloseInspector: document.getElementById('btn-close-inspector'),

      planetSearch: document.getElementById('planet-search'),
      planetList: document.getElementById('planet-list'),
      planetSearchEmpty: document.getElementById('planet-search-empty'),
      catalogCount: document.getElementById('catalog-count'),

      infoDesignation: document.getElementById('info-designation'),
      infoOrb: document.getElementById('info-orb'),
      infoName: document.getElementById('info-name'),
      infoType: document.getElementById('info-type'),
      infoMetricsGrid: document.getElementById('info-metrics-grid'),
      infoSecondarySpecs: document.getElementById('info-secondary-specs'),
      infoDescription: document.getElementById('info-description'),
      btnFocusBody: document.getElementById('btn-focus-body'),
      btnFocusLabel: document.getElementById('btn-focus-label'),
      btnReturnOverview: document.getElementById('btn-return-overview'),

      btnPlayPause: document.getElementById('btn-play-pause'),
      iconPause: document.getElementById('icon-pause'),
      iconPlay: document.getElementById('icon-play'),
      labelPlayPause: document.getElementById('label-play-pause'),
      speedSlider: document.getElementById('speed-slider'),
      speedValue: document.getElementById('speed-value'),
      btnToggleOrbits: document.getElementById('btn-toggle-orbits'),
      btnToggleLabels: document.getElementById('btn-toggle-labels'),
      btnViewMode: document.getElementById('btn-view-mode'),
      labelViewMode: document.getElementById('label-view-mode'),
      btnResetCamera: document.getElementById('btn-reset-camera'),

      btnScaleInfo: document.getElementById('btn-scale-info'),
      scaleModal: document.getElementById('scale-modal'),
      btnCloseScaleModal: document.getElementById('btn-close-scale-modal'),
      scaleModalTitle: document.getElementById('scale-modal-title'),
      scaleModalSummary: document.getElementById('scale-modal-summary'),
      scaleModalRules: document.getElementById('scale-modal-rules'),

      hoverTooltip: document.getElementById('hover-tooltip'),
      tooltipName: document.getElementById('tooltip-name'),
      tooltipMeta: document.getElementById('tooltip-meta'),
    };
  }

  _renderCatalog(filterQuery = '') {
    const q = filterQuery.trim().toLowerCase();
    const list = this.el.planetList;
    list.innerHTML = '';

    let matchCount = 0;

    for (const body of CELESTIAL_BODIES) {
      const searchable = `${body.name} ${body.type} ${body.designation}`.toLowerCase();
      if (q && !searchable.includes(q)) continue;

      matchCount += 1;
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'planet-item-btn';
      btn.dataset.bodyId = body.id;
      if (body.parentId) btn.classList.add('is-satellite');
      if (body.id === this.selectedId) btn.classList.add('is-selected');

      const indicator = document.createElement('span');
      indicator.className = 'planet-indicator';
      if (body.id === 'sun') indicator.classList.add('is-sun');
      if (body.id === 'saturn') indicator.classList.add('has-ring');
      indicator.style.background =
        body.id === 'sun'
          ? 'radial-gradient(circle at 35% 35%, #fef3c7, #f59e0b 65%, #c2410c)'
          : `radial-gradient(circle at 32% 30%, #ffffff 0%, ${body.indicatorColor} 36%, #0b1222 100%)`;

      const info = document.createElement('span');
      info.className = 'planet-item-info';

      const nameEl = document.createElement('span');
      nameEl.className = 'planet-item-name';
      nameEl.textContent = body.name;

      const typeEl = document.createElement('span');
      typeEl.className = 'planet-item-type';
      typeEl.textContent = body.type;

      info.appendChild(nameEl);
      info.appendChild(typeEl);

      const distEl = document.createElement('span');
      distEl.className = 'planet-item-au';
      distEl.textContent = SHORT_DISTANCE_LABELS[body.id] || '';

      btn.appendChild(indicator);
      btn.appendChild(info);
      btn.appendChild(distEl);

      btn.addEventListener('click', () => {
        this.callbacks.onSelectAndFocus(body.id);
        this.closeMobileDrawers();
      });

      li.appendChild(btn);
      list.appendChild(li);
    }

    this.el.catalogCount.textContent = `${matchCount} ${matchCount === 1 ? 'BODY' : 'BODIES'}`;
    this.el.planetSearchEmpty.hidden = matchCount > 0;
  }

  _renderScaleModal() {
    this.el.scaleModalTitle.textContent = VISUAL_SCALING_NOTES.title;
    this.el.scaleModalSummary.textContent = VISUAL_SCALING_NOTES.summary;
    this.el.scaleModalRules.innerHTML = '';

    for (const rule of VISUAL_SCALING_NOTES.rules) {
      const li = document.createElement('li');
      const label = document.createElement('span');
      label.className = 'modal-rule-label';
      label.textContent = rule.label;

      const detail = document.createElement('span');
      detail.className = 'modal-rule-detail';
      detail.textContent = rule.detail;

      li.appendChild(label);
      li.appendChild(detail);
      this.el.scaleModalRules.appendChild(li);
    }
  }

  _bindEvents() {
    // Search catalog
    this.el.planetSearch.addEventListener('input', (e) => {
      this._renderCatalog(e.target.value);
    });

    // Inspector actions
    this.el.btnFocusBody.addEventListener('click', () => {
      this.callbacks.onFocusBody(this.selectedId);
      this.closeMobileDrawers();
    });

    this.el.btnReturnOverview.addEventListener('click', () => {
      this.callbacks.onResetCamera();
    });

    // Bottom dock controls
    this.el.btnPlayPause.addEventListener('click', () => {
      this.callbacks.onTogglePause();
    });

    this.el.speedSlider.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      this.callbacks.onSpeedChange(val);
    });

    this.el.btnToggleOrbits.addEventListener('click', () => {
      this.callbacks.onToggleOrbits();
    });

    this.el.btnToggleLabels.addEventListener('click', () => {
      this.callbacks.onToggleLabels();
    });

    this.el.btnViewMode.addEventListener('click', () => {
      if (this.viewMode === 'inspect') {
        this.callbacks.onResetCamera();
      } else {
        this.callbacks.onFocusBody(this.selectedId);
      }
    });

    this.el.btnResetCamera.addEventListener('click', () => {
      this.callbacks.onResetCamera();
    });

    // Scale info modal
    this.el.btnScaleInfo.addEventListener('click', () => this.openScaleModal());
    this.el.btnCloseScaleModal.addEventListener('click', () => this.closeScaleModal());
    this.el.scaleModal.addEventListener('click', (e) => {
      if (e.target === this.el.scaleModal) this.closeScaleModal();
    });

    // Mobile drawer toggles
    this.el.btnToggleSidebar.addEventListener('click', () => this.toggleDrawer('sidebar'));
    this.el.btnCloseSidebar.addEventListener('click', () => this.closeMobileDrawers());
    this.el.btnToggleInspector.addEventListener('click', () => this.toggleDrawer('inspector'));
    this.el.btnCloseInspector.addEventListener('click', () => this.closeMobileDrawers());
    this.el.drawerBackdrop.addEventListener('click', () => this.closeMobileDrawers());

    // Keyboard shortcuts
    this._onKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA';

      if (e.key === 'Escape') {
        if (!this.el.scaleModal.hidden) {
          this.closeScaleModal();
        } else if (
          this.el.leftSidebar.classList.contains('is-open') ||
          this.el.rightPanel.classList.contains('is-open')
        ) {
          this.closeMobileDrawers();
        } else if (this.viewMode === 'inspect') {
          this.callbacks.onResetCamera();
        }
        return;
      }

      if (isTyping) return;

      if (e.code === 'Space') {
        e.preventDefault();
        this.callbacks.onTogglePause();
      } else if (e.key === 'o' || e.key === 'O') {
        this.callbacks.onToggleOrbits();
      } else if (e.key === 'l' || e.key === 'L') {
        this.callbacks.onToggleLabels();
      } else if (e.key === 'r' || e.key === 'R') {
        this.callbacks.onResetCamera();
      } else if (e.key >= '1' && e.key <= '9') {
        const order = ['sun', 'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
        const targetId = order[Number(e.key) - 1];
        if (targetId) this.callbacks.onSelectAndFocus(targetId);
      }
    };
    window.addEventListener('keydown', this._onKeyDown);
  }

  setLoadingProgress(fraction, message) {
    const pct = Math.max(6, Math.min(100, Math.round(fraction * 100)));
    this.el.loadingBar.style.width = `${pct}%`;
    if (message) this.el.loadingStatus.textContent = message;
  }

  hideLoading() {
    this.el.loadingBar.style.width = '100%';
    this.el.loadingOverlay.classList.add('is-complete');
    setTimeout(() => {
      this.el.loadingOverlay.hidden = true;
    }, 460);
  }

  showWebGLError(message) {
    if (message) this.el.webglErrorMsg.textContent = message;
    this.el.loadingOverlay.hidden = true;
    this.el.webglError.hidden = false;
  }

  updateSelectedBody(bodyId) {
    const body = CELESTIAL_MAP.get(bodyId);
    if (!body) return;
    this.selectedId = bodyId;

    // Sync active highlight in catalog
    const buttons = this.el.planetList.querySelectorAll('.planet-item-btn');
    buttons.forEach((btn) => {
      btn.classList.toggle('is-selected', btn.dataset.bodyId === bodyId);
    });

    // Update inspector hero
    this.el.infoDesignation.textContent = body.designation;
    this.el.infoName.textContent = body.name;
    this.el.infoType.textContent = body.type;
    this.el.infoOrb.style.background =
      body.id === 'sun'
        ? 'radial-gradient(circle at 35% 32%, #fef3c7, #f59e0b 58%, #b45309)'
        : `radial-gradient(circle at 30% 28%, #ffffff 0%, ${body.indicatorColor} 38%, #070d1c 100%)`;

    // Primary metrics grid
    const m = body.metrics;
    const metricItems = [
      { label: 'Average Diameter', value: m.diameter.value, precision: m.diameter.precision, wide: false },
      { label: 'Known Moons', value: m.knownMoons.value, precision: m.knownMoons.precision, wide: false },
      { label: 'Distance from Sun', value: m.distanceFromSun.value, precision: m.distanceFromSun.precision, wide: true },
      { label: 'Orbital Period', value: m.orbitalPeriod.value, precision: m.orbitalPeriod.precision, wide: false },
      { label: 'Rotation Period', value: m.rotationPeriod.value, precision: m.rotationPeriod.precision, wide: false },
    ];

    this.el.infoMetricsGrid.innerHTML = '';
    for (const item of metricItems) {
      const card = document.createElement('div');
      card.className = item.wide ? 'metric-card is-wide' : 'metric-card';

      const lbl = document.createElement('span');
      lbl.className = 'metric-label';
      lbl.textContent = item.label;

      const val = document.createElement('span');
      val.className = 'metric-value';
      val.textContent = item.value;

      const prec = document.createElement('span');
      prec.className = 'metric-precision';
      prec.textContent = item.precision;

      card.appendChild(lbl);
      card.appendChild(val);
      card.appendChild(prec);
      this.el.infoMetricsGrid.appendChild(card);
    }

    // Secondary physical telemetry
    const specs = [
      ['Surface Temp', m.surfaceTemp],
      ['Surface Gravity', m.gravity],
      ['Axial Tilt', m.axialTilt],
      ['Atmosphere', m.atmosphere],
    ];
    this.el.infoSecondarySpecs.innerHTML = '';
    for (const [label, val] of specs) {
      const row = document.createElement('div');
      row.className = 'spec-row';
      const dt = document.createElement('dt');
      dt.textContent = label;
      const dd = document.createElement('dd');
      dd.textContent = val;
      row.appendChild(dt);
      row.appendChild(dd);
      this.el.infoSecondarySpecs.appendChild(row);
    }

    this.el.infoDescription.textContent = body.description;
    this.updateViewMode(this.viewMode, this.viewMode === 'inspect' ? this.selectedId : null);
  }

  updatePauseState(isPaused) {
    this.isPaused = isPaused;
    this.el.iconPause.hidden = isPaused;
    this.el.iconPlay.hidden = !isPaused;
    this.el.labelPlayPause.textContent = isPaused ? 'Resume' : 'Pause';
    this.el.btnPlayPause.setAttribute('aria-pressed', String(isPaused));
    this.el.btnPlayPause.setAttribute('aria-label', isPaused ? 'Resume simulation' : 'Pause simulation');
    this.updateStatusBar();
  }

  updateSpeedState(speed) {
    this.speed = speed;
    this.el.speedSlider.value = String(speed);
    this.el.speedValue.textContent = `${speed.toFixed(1)}×`;
    this.updateStatusBar();
  }

  updateOrbitsState(visible) {
    this.showOrbits = visible;
    this.el.btnToggleOrbits.classList.toggle('is-active', visible);
    this.el.btnToggleOrbits.setAttribute('aria-pressed', String(visible));
  }

  updateLabelsState(visible) {
    this.showLabels = visible;
    this.el.btnToggleLabels.classList.toggle('is-active', visible);
    this.el.btnToggleLabels.setAttribute('aria-pressed', String(visible));
  }

  updateViewMode(mode, focusedId) {
    this.viewMode = mode;
    const isInspect = mode === 'inspect';
    this.el.btnViewMode.classList.toggle('is-active', isInspect);
    this.el.btnViewMode.setAttribute('aria-pressed', String(isInspect));
    this.el.labelViewMode.textContent = isInspect ? 'Overview' : 'Inspect';

    const focusedBody = focusedId ? CELESTIAL_MAP.get(focusedId) : null;
    this.el.btnFocusLabel.textContent =
      isInspect && focusedId === this.selectedId ? 'Re-Center' : 'Focus Camera';

    this.el.modeText.textContent =
      isInspect && focusedBody ? `TRACKING · ${focusedBody.name.toUpperCase()}` : 'OVERVIEW';
  }

  updateStatusBar() {
    this.el.statusPill.classList.toggle('is-paused', this.isPaused);
    this.el.statusText.textContent = this.isPaused
      ? 'PAUSED'
      : `LIVE · ${this.speed.toFixed(1)}×`;
  }

  showHoverTooltip(body, clientX, clientY) {
    if (!body) {
      this.el.hoverTooltip.hidden = true;
      return;
    }
    this.el.tooltipName.textContent = body.name;
    this.el.tooltipMeta.textContent = `${body.type} · ${SHORT_DISTANCE_LABELS[body.id] || ''}`;
    this.el.hoverTooltip.style.left = `${clientX}px`;
    this.el.hoverTooltip.style.top = `${clientY}px`;
    this.el.hoverTooltip.hidden = false;
  }

  openScaleModal() {
    this.el.scaleModal.hidden = false;
    this.el.btnScaleInfo.setAttribute('aria-expanded', 'true');
  }

  closeScaleModal() {
    this.el.scaleModal.hidden = true;
    this.el.btnScaleInfo.setAttribute('aria-expanded', 'false');
  }

  toggleDrawer(which) {
    const openSidebar = which === 'sidebar' && !this.el.leftSidebar.classList.contains('is-open');
    const openInspector = which === 'inspector' && !this.el.rightPanel.classList.contains('is-open');

    this.el.leftSidebar.classList.toggle('is-open', openSidebar);
    this.el.rightPanel.classList.toggle('is-open', openInspector);
    this.el.btnToggleSidebar.setAttribute('aria-expanded', String(openSidebar));
    this.el.btnToggleInspector.setAttribute('aria-expanded', String(openInspector));
    this.el.drawerBackdrop.hidden = !(openSidebar || openInspector);
  }

  openMobileInspectorIfNarrow() {
    if (window.innerWidth <= 920) {
      this.el.leftSidebar.classList.remove('is-open');
      this.el.rightPanel.classList.add('is-open');
      this.el.btnToggleSidebar.setAttribute('aria-expanded', 'false');
      this.el.btnToggleInspector.setAttribute('aria-expanded', 'true');
      this.el.drawerBackdrop.hidden = false;
    }
  }

  closeMobileDrawers() {
    this.el.leftSidebar.classList.remove('is-open');
    this.el.rightPanel.classList.remove('is-open');
    this.el.btnToggleSidebar.setAttribute('aria-expanded', 'false');
    this.el.btnToggleInspector.setAttribute('aria-expanded', 'false');
    this.el.drawerBackdrop.hidden = true;
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
  }
}
