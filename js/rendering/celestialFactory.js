/**
 * SOLARIS — 3D Celestial Factory & Scene Builders
 *
 * Reusable builders for the starfield, emissive Sun, planets, Earth's Moon,
 * Fresnel sunlit atmospheres, analytically-shadowed planetary rings, elliptical
 * orbit curves, lighting rig, and 3D selection reticle.
 */

import * as THREE from 'three';

const DEG2RAD = Math.PI / 180;

/**
 * Computes position along a slightly elliptical heliocentric (or geocentric) orbit.
 */
export function evaluateOrbitPosition(orbitRadius, eccentricity, angle, targetVec) {
  const a = orbitRadius;
  const e = eccentricity || 0;
  const b = a * Math.sqrt(1 - e * e);
  const c = a * e; // Focal offset so the Sun sits at one focus
  targetVec.set(Math.cos(angle) * a - c, 0, Math.sin(angle) * b);
  return targetVec;
}

/**
 * Creates a deep-space multi-spectral 3D starfield with a subtle inclined Milky Way band.
 */
export function createStarfield() {
  const totalStars = 7200;
  const positions = new Float32Array(totalStars * 3);
  const colors = new Float32Array(totalStars * 3);
  const sizes = new Float32Array(totalStars);
  const phases = new Float32Array(totalStars);

  // Realistic stellar spectral tint palette (O/B, A, F, G, K/M)
  const spectralPalette = [
    new THREE.Color('#9bbcff'),
    new THREE.Color('#cad8ff'),
    new THREE.Color('#f4f7ff'),
    new THREE.Color('#fff4e4'),
    new THREE.Color('#ffd8a8'),
    new THREE.Color('#ffb980'),
  ];

  // Deterministic pseudo-random helper
  let seed = 918273;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Galactic band tilt quaternion
  const galacticQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.48, 0.25, -0.34));
  const tempVec = new THREE.Vector3();

  for (let i = 0; i < totalStars; i++) {
    const inGalacticBand = i >= 4800;
    const radius = 440 + rand() * 520;

    if (inGalacticBand) {
      // Concentrated near galactic equator with Gaussian-like vertical spread
      const lon = rand() * Math.PI * 2;
      const lat = (rand() + rand() + rand() - 1.5) * 0.24;
      const cosLat = Math.cos(lat);
      tempVec.set(Math.cos(lon) * cosLat * radius, Math.sin(lat) * radius, Math.sin(lon) * cosLat * radius);
      tempVec.applyQuaternion(galacticQuat);
    } else {
      const u = rand() * 2 - 1;
      const theta = rand() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      tempVec.set(s * Math.cos(theta) * radius, u * radius, s * Math.sin(theta) * radius);
    }

    positions[i * 3] = tempVec.x;
    positions[i * 3 + 1] = tempVec.y;
    positions[i * 3 + 2] = tempVec.z;

    const palettePick = spectralPalette[Math.floor(Math.pow(rand(), 0.9) * spectralPalette.length)];
    const brightness = inGalacticBand ? 0.35 + rand() * 0.45 : 0.48 + Math.pow(rand(), 1.6) * 0.52;
    colors[i * 3] = palettePick.r * brightness;
    colors[i * 3 + 1] = palettePick.g * brightness;
    colors[i * 3 + 2] = palettePick.b * brightness;

    sizes[i] = inGalacticBand ? 0.9 + rand() * 1.4 : 1.1 + Math.pow(rand(), 3.2) * 3.4;
    phases[i] = rand() * Math.PI * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.5) },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      varying vec3 vColor;
      varying float vTwinkle;
      uniform float uTime;
      uniform float uPixelRatio;

      void main() {
        vColor = color;
        vTwinkle = 0.86 + 0.14 * sin(uTime * 1.4 + aPhase * 6.2831);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp(aSize * uPixelRatio * (340.0 / max(-mvPosition.z, 1.0)), 1.0, 5.5);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        float dist = length(c);
        if (dist > 0.5) discard;
        float core = smoothstep(0.5, 0.06, dist);
        float alpha = core * core * vTwinkle;
        gl_FragColor = vec4(vColor, alpha);
      }
    `,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.name = 'Starfield';
  points.frustumCulled = false;
  return { points, material };
}

/**
 * Builds the observatory lighting rig:
 * - Zero-decay solar PointLight at (0,0,0) for realistic radial illumination of all planets.
 * - Low cosmic HemisphereLight so night-sides preserve subtle silhouette readability.
 * - Single tightly-fitted shadow-casting DirectionalLight that aligns dynamically with
 *   the focused planetary system for crisp shadows at high frame rates.
 */
export function createLightingRig(scene) {
  const sunPointLight = new THREE.PointLight(0xfff4e2, 3.0, 0, 0);
  sunPointLight.position.set(0, 0, 0);
  sunPointLight.name = 'SunPointLight';
  scene.add(sunPointLight);

  const cosmicFill = new THREE.HemisphereLight(0x5275ad, 0x0b1020, 0.24);
  cosmicFill.name = 'CosmicHemisphereFill';
  scene.add(cosmicFill);

  // Subtle focused shadow caster (re-aimed each frame toward focused body or Earth)
  const shadowLight = new THREE.DirectionalLight(0xfff5e6, 0.55);
  shadowLight.name = 'FocusedShadowLight';
  shadowLight.castShadow = true;
  shadowLight.shadow.mapSize.set(1024, 1024);
  shadowLight.shadow.bias = -0.0004;
  shadowLight.shadow.normalBias = 0.02;
  const cam = shadowLight.shadow.camera;
  cam.near = 1;
  cam.far = 36;
  cam.left = -10;
  cam.right = 10;
  cam.top = 10;
  cam.bottom = -10;
  scene.add(shadowLight);
  scene.add(shadowLight.target);

  return { sunPointLight, cosmicFill, shadowLight };
}

/**
 * Creates a reusable elliptical orbit path LineLoop.
 */
export function createOrbitPath(orbitRadius, eccentricity, colorHex, segments = 192) {
  const positions = new Float32Array(segments * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    evaluateOrbitPosition(orbitRadius, eccentricity, angle, v);
    positions[i * 3] = v.x;
    positions[i * 3 + 1] = v.y;
    positions[i * 3 + 2] = v.z;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const material = new THREE.LineBasicMaterial({
    color: new THREE.Color(colorHex),
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });

  const line = new THREE.LineLoop(geometry, material);
  line.renderOrder = 1;
  return line;
}

/**
 * Creates a Fresnel sunlit atmospheric scattering shell around a planet.
 * Glows primarily on the sunlit limb and twilight terminator rather than uniformly.
 */
function createAtmosphereMesh(radius, config) {
  const geo = new THREE.SphereGeometry(radius * config.scale, 48, 32);
  const color = new THREE.Color(config.color);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: color },
      uOpacity: { value: config.opacity },
      uSunPosition: { value: new THREE.Vector3(0, 0, 0) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform vec3 uSunPosition;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunPosition - vWorldPos);

        float ndotv = max(dot(N, V), 0.0);
        // Peaks near the limb while smoothly feathering to 0 at the outer silhouette edge
        float limbBell = pow(1.0 - ndotv, 2.2) * smoothstep(0.0, 0.32, ndotv);
        float sunFacing = smoothstep(-0.28, 0.52, dot(N, L));
        float alpha = limbBell * (0.2 + 0.8 * sunFacing) * uOpacity * 2.1;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'Atmosphere';
  return mesh;
}

/**
 * Creates polar-UV planetary rings with real-time analytical planetary shadow casting
 * from the Sun onto the rings (so Saturn's globe casts a crisp shadow across its rings).
 */
function createRingMesh(planetRadius, ringConfig, ringTexture) {
  const { innerRadius, outerRadius, style } = ringConfig;
  const geometry = new THREE.RingGeometry(innerRadius, outerRadius, 144, 1);

  // Remap UVs so u = radial [0..1] from inner to outer edge
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const r = v.length();
    const u = (r - innerRadius) / (outerRadius - innerRadius);
    uv.setXY(i, u, 0.5);
  }
  uv.needsUpdate = true;
  geometry.rotateX(-Math.PI / 2);

  const fallbackColor = style === 'saturn' ? new THREE.Color('#d9c496') : new THREE.Color('#96c6d9');

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: ringTexture || null },
      uHasMap: { value: ringTexture ? 1.0 : 0.0 },
      uFallbackColor: { value: fallbackColor },
      uPlanetCenter: { value: new THREE.Vector3() },
      uPlanetRadius: { value: planetRadius * 0.99 },
      uSunPosition: { value: new THREE.Vector3(0, 0, 0) },
      uOpacityScale: { value: style === 'saturn' ? 0.96 : 0.55 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uHasMap;
      uniform vec3 uFallbackColor;
      uniform vec3 uPlanetCenter;
      uniform float uPlanetRadius;
      uniform vec3 uSunPosition;
      uniform float uOpacityScale;

      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vec4 tex = uHasMap > 0.5
          ? texture2D(uMap, vUv)
          : vec4(uFallbackColor, 0.65 * (1.0 - abs(vUv.x - 0.5) * 1.8));

        if (tex.a < 0.015) discard;

        // Analytical ray-sphere shadow check from ring fragment toward the Sun
        vec3 toSun = normalize(uSunPosition - vWorldPos);
        vec3 oc = vWorldPos - uPlanetCenter;
        float b = dot(oc, toSun);
        float shadow = 1.0;

        // Only fragments on the anti-solar side can be shadowed by the planet
        if (b < 0.0) {
          vec3 closest = oc - toSun * b;
          float perpDist = length(closest);
          shadow = smoothstep(uPlanetRadius * 0.97, uPlanetRadius * 1.03, perpDist);
        }

        // Subtle forward/back scatter illumination + ambient cosmic floor in shadow
        float lightFactor = mix(0.14, 1.05, shadow);
        vec3 finalColor = tex.rgb * lightFactor;
        gl_FragColor = vec4(finalColor, tex.a * uOpacityScale);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = `${style}_rings`;
  mesh.renderOrder = 2;
  return mesh;
}

/**
 * Builds the Sun assembly with an animated photosphere shader, Fresnel corona shell,
 * and subtle radial glow sprite.
 */
function buildSunEntity(data, textureBank) {
  const { radius } = data.visual;
  const texSet = textureBank.get('sun') || {};
  const glowTex = textureBank.get('solar_glow');

  const rootGroup = new THREE.Group();
  rootGroup.name = 'SunSystem';

  const axialTiltGroup = new THREE.Group();
  axialTiltGroup.rotation.z = data.visual.axialTiltDeg * DEG2RAD;
  rootGroup.add(axialTiltGroup);

  const geometry = new THREE.SphereGeometry(radius, 64, 48);
  const sunMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: texSet.map || null },
      uHasMap: { value: texSet.map ? 1.0 : 0.0 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uHasMap;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      void main() {
        vec2 uv1 = vec2(fract(vUv.x + uTime * 0.008), vUv.y);
        vec2 uv2 = vec2(fract(vUv.x - uTime * 0.005), clamp(vUv.y + sin(vUv.x * 18.0 + uTime * 0.4) * 0.004, 0.002, 0.998));

        vec3 baseCol = uHasMap > 0.5
          ? mix(texture2D(uMap, uv1).rgb, texture2D(uMap, uv2).rgb, 0.35)
          : vec3(1.0, 0.68, 0.22);

        // Solar limb darkening + hot golden chromosphere rim
        float ndotv = max(dot(normalize(vNormal), normalize(vViewDir)), 0.0);
        float limb = pow(ndotv, 0.42);
        float rim = pow(1.0 - ndotv, 2.8);

        vec3 photosphere = baseCol * (0.62 + 0.68 * limb);
        vec3 chromosphere = vec3(1.0, 0.56, 0.16) * rim * 0.9;
        gl_FragColor = vec4(photosphere + chromosphere, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geometry, sunMaterial);
  mesh.name = 'Sun';
  mesh.userData.bodyId = data.id;
  axialTiltGroup.add(mesh);

  // Subtle volumetric inner corona Fresnel shell
  const coronaGeo = new THREE.SphereGeometry(radius * 1.14, 48, 32);
  const coronaMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color('#ff9d3b') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float intensity = pow(clamp(0.68 - dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0), 2.4);
        gl_FragColor = vec4(uColor, intensity * 0.52);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
  });
  const coronaMesh = new THREE.Mesh(coronaGeo, coronaMat);
  coronaMesh.name = 'SunCorona';
  rootGroup.add(coronaMesh);

  // Restrained radial solar halo sprite
  if (glowTex) {
    const spriteMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: new THREE.Color('#ffbd63'),
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const glowSprite = new THREE.Sprite(spriteMat);
    glowSprite.scale.set(radius * 4.2, radius * 4.2, 1);
    glowSprite.name = 'SunHaloSprite';
    rootGroup.add(glowSprite);
  }

  return {
    id: data.id,
    data,
    rootGroup,
    orbitalAnchor: rootGroup,
    axialTiltGroup,
    mesh,
    hitTarget: mesh,
    orbitLine: null,
    ringMesh: null,
    cloudMesh: null,
    sunMaterial,
    angle: 0,
  };
}

/**
 * Reusable planetary builder for Mercury through Neptune and Earth's Moon.
 */
function buildPlanetEntity(data, textureBank) {
  const { visual } = data;
  const texSet = textureBank.get(data.id) || {};

  // Inclined orbital plane container
  const orbitTiltGroup = new THREE.Group();
  orbitTiltGroup.name = `${data.name}_OrbitPlane`;
  orbitTiltGroup.rotation.x = visual.orbitalInclinationDeg * DEG2RAD;
  // Slightly stagger ascending nodes so inclined orbits look authentic in 3D
  orbitTiltGroup.rotation.y = (visual.initialAngle * 0.45) % (Math.PI * 2);

  // Orbital path curve
  const orbitLine = createOrbitPath(
    visual.orbitRadius,
    visual.eccentricity,
    data.orbitColor,
    data.parentId ? 96 : 220
  );
  orbitLine.name = `${data.name}_OrbitLine`;
  orbitTiltGroup.add(orbitLine);

  // Moving anchor on the orbital curve
  const orbitalAnchor = new THREE.Group();
  orbitalAnchor.name = `${data.name}_Anchor`;
  evaluateOrbitPosition(visual.orbitRadius, visual.eccentricity, visual.initialAngle, orbitalAnchor.position);
  orbitTiltGroup.add(orbitalAnchor);

  // Axial tilt group (obliquity)
  const axialTiltGroup = new THREE.Group();
  axialTiltGroup.name = `${data.name}_AxialTilt`;
  axialTiltGroup.rotation.z = visual.axialTiltDeg * DEG2RAD;
  orbitalAnchor.add(axialTiltGroup);

  // Primary 3D planetary sphere
  const segments = visual.radius >= 2.0 ? 64 : 48;
  const geometry = new THREE.SphereGeometry(visual.radius, segments, Math.round(segments * 0.75));
  const isRocky = data.category === 'terrestrial' || data.category === 'satellite';

  const materialOptions = {
    color: texSet.map ? 0xffffff : new THREE.Color(data.indicatorColor),
    map: texSet.map || null,
    bumpMap: texSet.bumpMap || null,
    bumpScale: data.id === 'mercury' || data.id === 'moon' ? 0.035 : data.id === 'mars' ? 0.028 : 0.015,
    roughness: data.id === 'earth' ? 1.0 : isRocky ? 0.88 : 0.72,
    roughnessMap: texSet.roughnessMap || null,
    metalness: 0.02,
  };

  const material = new THREE.MeshStandardMaterial(materialOptions);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = data.name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.bodyId = data.id;
  axialTiltGroup.add(mesh);

  // Earth animated cloud deck
  let cloudMesh = null;
  if (visual.hasClouds && texSet.cloudMap) {
    const cloudGeo = new THREE.SphereGeometry(visual.radius * 1.016, 48, 36);
    const cloudMat = new THREE.MeshStandardMaterial({
      map: texSet.cloudMap,
      transparent: true,
      opacity: 0.78,
      roughness: 0.9,
      metalness: 0.0,
      depthWrite: false,
    });
    cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
    cloudMesh.name = 'EarthClouds';
    axialTiltGroup.add(cloudMesh);
  }

  // Sunlit Fresnel atmosphere shell
  let atmosphereMesh = null;
  if (visual.atmosphere) {
    atmosphereMesh = createAtmosphereMesh(visual.radius, visual.atmosphere);
    axialTiltGroup.add(atmosphereMesh);
  }

  // Planetary rings (Saturn & Uranus)
  let ringMesh = null;
  if (visual.rings) {
    const ringTex = textureBank.get(`ring_${visual.rings.style}`) || null;
    ringMesh = createRingMesh(visual.radius, visual.rings, ringTex);
    axialTiltGroup.add(ringMesh);
  }

  // Invisible padded hit sphere for small bodies so raycasting is effortless at overview distance
  let hitTarget = mesh;
  if (visual.radius < 1.8) {
    const padRadius = Math.max(visual.radius * 1.65, 1.45);
    const hitGeo = new THREE.SphereGeometry(padRadius, 16, 12);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    hitTarget = new THREE.Mesh(hitGeo, hitMat);
    hitTarget.name = `${data.name}_HitVolume`;
    hitTarget.userData.bodyId = data.id;
    orbitalAnchor.add(hitTarget);
  }

  return {
    id: data.id,
    data,
    rootGroup: orbitTiltGroup,
    orbitalAnchor,
    axialTiltGroup,
    mesh,
    hitTarget,
    orbitLine,
    ringMesh,
    cloudMesh,
    atmosphereMesh,
    angle: visual.initialAngle,
  };
}

/**
 * Builds the complete solar system hierarchy (Sun, 8 planets, Earth's Moon).
 */
export function buildSolarSystem(scene, bodiesData, textureBank) {
  const entities = new Map();
  const raycastTargets = [];

  // First pass: create Sun and primary planets attached to scene
  for (const data of bodiesData) {
    if (data.parentId) continue;

    const entity = data.id === 'sun'
      ? buildSunEntity(data, textureBank)
      : buildPlanetEntity(data, textureBank);

    scene.add(entity.rootGroup);
    entities.set(data.id, entity);
    raycastTargets.push(entity.hitTarget);
  }

  // Second pass: attach natural satellites (Earth's Moon) to their parent planet's orbital anchor
  for (const data of bodiesData) {
    if (!data.parentId) continue;
    const parentEntity = entities.get(data.parentId);
    if (!parentEntity) continue;

    const satellite = buildPlanetEntity(data, textureBank);
    parentEntity.orbitalAnchor.add(satellite.rootGroup);
    entities.set(data.id, satellite);
    raycastTargets.push(satellite.hitTarget);
  }

  return { entities, raycastTargets };
}

/**
 * Creates a refined 3D selection reticle that tracks the selected celestial body.
 */
export function createSelectionReticle(scene) {
  const group = new THREE.Group();
  group.name = 'SelectionReticle';
  group.visible = false;

  const segments = 96;
  const pts = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
  }

  const ringGeo = new THREE.BufferGeometry().setFromPoints(pts);
  const ringMat = new THREE.LineBasicMaterial({
    color: new THREE.Color('#38bdf8'),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const ring = new THREE.LineLoop(ringGeo, ringMat);
  group.add(ring);

  // Four subtle cardinal bracket ticks
  const tickPts = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    tickPts.push(new THREE.Vector3(c * 1.0, 0, s * 1.0));
    tickPts.push(new THREE.Vector3(c * 1.14, 0, s * 1.14));
  }
  const tickGeo = new THREE.BufferGeometry().setFromPoints(tickPts);
  const tickMat = new THREE.LineBasicMaterial({
    color: new THREE.Color('#a78bfa'),
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const ticks = new THREE.LineSegments(tickGeo, tickMat);
  group.add(ticks);

  scene.add(group);
  return group;
}

/**
 * Recursively disposes all GPU geometries, materials, and textures under an Object3D.
 */
export function disposeObject(root) {
  if (!root) return;
  root.traverse((obj) => {
    if (obj.geometry) {
      obj.geometry.dispose();
    }
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (mat.map) mat.map.dispose();
        if (mat.bumpMap) mat.bumpMap.dispose();
        if (mat.roughnessMap) mat.roughnessMap.dispose();
        if (mat.normalMap) mat.normalMap.dispose();
        if (mat.uniforms) {
          for (const key of Object.keys(mat.uniforms)) {
            const val = mat.uniforms[key]?.value;
            if (val && val.isTexture) val.dispose();
          }
        }
        mat.dispose();
      }
    }
  });
}
