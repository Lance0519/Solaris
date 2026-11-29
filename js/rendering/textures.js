/**
 * SOLARIS — Procedural PBR Planetary Texture Synthesizer
 *
 * Generates seamless equirectangular albedo, bump, roughness, cloud, and ring textures
 * directly onto offscreen canvases using 3D spherical noise sampling (zero polar pinching
 * and zero longitudinal seam). Runs incrementally across frames to avoid blocking the UI,
 * with resilient fallbacks if canvas or texture creation fails.
 */

import * as THREE from 'three';

// Deterministic PRNG (Mulberry32) so every planet has consistent, repeatable geography
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Fast 3D hash-based value noise with smooth quintic interpolation
function hash3(ix, iy, iz, seed) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 2147483647) + Math.imul(seed, 1597334677);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function fade(t) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function noise3D(x, y, z, seed) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);

  const fx = fade(x - ix);
  const fy = fade(y - iy);
  const fz = fade(z - iz);

  const n000 = hash3(ix, iy, iz, seed);
  const n100 = hash3(ix + 1, iy, iz, seed);
  const n010 = hash3(ix, iy + 1, iz, seed);
  const n110 = hash3(ix + 1, iy + 1, iz, seed);
  const n001 = hash3(ix, iy, iz + 1, seed);
  const n101 = hash3(ix + 1, iy, iz + 1, seed);
  const n011 = hash3(ix, iy + 1, iz + 1, seed);
  const n111 = hash3(ix + 1, iy + 1, iz + 1, seed);

  const nx00 = lerp(n000, n100, fx);
  const nx10 = lerp(n010, n110, fx);
  const nx01 = lerp(n001, n101, fx);
  const nx11 = lerp(n011, n111, fx);

  const nxy0 = lerp(nx00, nx10, fy);
  const nxy1 = lerp(nx01, nx11, fy);

  return lerp(nxy0, nxy1, fz);
}

function fbm3(x, y, z, seed, octaves = 5, lacunarity = 2.05, gain = 0.5) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise3D(x * freq, y * freq, z * freq, seed + i * 19);
    norm += amp;
    freq *= lacunarity;
    amp *= gain;
  }
  return sum / norm;
}

function ridgedFbm3(x, y, z, seed, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = noise3D(x * freq, y * freq, z * freq, seed + i * 31);
    const ridge = 1.0 - Math.abs(n * 2.0 - 1.0);
    sum += amp * ridge * ridge;
    norm += amp;
    freq *= 2.1;
    amp *= 0.5;
  }
  return sum / norm;
}

// Pre-generate deterministic spherical crater descriptors for rocky worlds
function generateCraters(count, seed, minR = 0.04, maxR = 0.28) {
  const rand = mulberry32(seed);
  const craters = [];
  for (let i = 0; i < count; i++) {
    const u = rand() * 2 - 1;
    const theta = rand() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const r = minR + Math.pow(rand(), 2.4) * (maxR - minR);
    craters.push({
      x: s * Math.cos(theta),
      y: u,
      z: s * Math.sin(theta),
      r,
      depth: 0.35 + rand() * 0.65,
      bright: rand() > 0.72,
    });
  }
  return craters;
}

function evaluateCraters(nx, ny, nz, craters) {
  let heightDelta = 0;
  let ejecta = 0;
  for (let i = 0; i < craters.length; i++) {
    const c = craters[i];
    const dx = nx - c.x;
    const dy = ny - c.y;
    const dz = nz - c.z;
    const distSq = dx * dx + dy * dy + dz * dz;
    const maxD = c.r * 1.45;
    if (distSq > maxD * maxD) continue;

    const d = Math.sqrt(distSq) / c.r;
    if (d < 1.0) {
      // Bowl floor
      const bowl = (d * d - 1.0) * 0.55 * c.depth;
      heightDelta += bowl;
    } else if (d < 1.45) {
      // Raised rim
      const rimT = 1.0 - (d - 1.0) / 0.45;
      heightDelta += rimT * rimT * 0.22 * c.depth;
      if (c.bright) {
        ejecta += rimT * 0.35;
      }
    }
  }
  return { heightDelta, ejecta: clamp(ejecta, 0, 1) };
}

function mixRGB(c1, c2, t) {
  const k = clamp(t, 0, 1);
  return [
    lerp(c1[0], c2[0], k),
    lerp(c1[1], c2[1], k),
    lerp(c1[2], c2[2], k),
  ];
}

function makeCanvasTexture(canvas, isColor, maxAnisotropy) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = Math.min(maxAnisotropy || 4, 8);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates equirectangular albedo, bump, and optional roughness/cloud textures
 * for a given celestial body id.
 */
function buildPlanetTextures(bodyId, maxAnisotropy) {
  const isHero = ['sun', 'earth', 'jupiter', 'saturn', 'mars', 'neptune'].includes(bodyId);
  const width = isHero ? 768 : 512;
  const height = width / 2;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const colorCtx = colorCanvas.getContext('2d');
  const colorImg = colorCtx.createImageData(width, height);
  const cData = colorImg.data;

  const needsBump = bodyId !== 'sun';
  let bumpCanvas = null;
  let bumpCtx = null;
  let bumpImg = null;
  let bData = null;

  if (needsBump) {
    bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = width;
    bumpCanvas.height = height;
    bumpCtx = bumpCanvas.getContext('2d');
    bumpImg = bumpCtx.createImageData(width, height);
    bData = bumpImg.data;
  }

  const needsRoughness = bodyId === 'earth';
  let roughCanvas = null;
  let roughCtx = null;
  let roughImg = null;
  let rData = null;

  if (needsRoughness) {
    roughCanvas = document.createElement('canvas');
    roughCanvas.width = width;
    roughCanvas.height = height;
    roughCtx = roughCanvas.getContext('2d');
    roughImg = roughCtx.createImageData(width, height);
    rData = roughImg.data;
  }

  // Body-specific crater tables
  const craters =
    bodyId === 'mercury'
      ? generateCraters(95, 101, 0.045, 0.25)
      : bodyId === 'moon'
        ? generateCraters(110, 404, 0.04, 0.26)
        : bodyId === 'mars'
          ? generateCraters(45, 303, 0.04, 0.16)
          : null;

  for (let py = 0; py < height; py++) {
    const v = (py + 0.5) / height;
    const phi = v * Math.PI; // 0 = north pole, PI = south pole
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    const absLat = Math.abs(cosPhi); // 0 at equator, 1 at poles

    for (let px = 0; px < width; px++) {
      const u = (px + 0.5) / width;
      const theta = u * Math.PI * 2;
      const nx = sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);

      let rgb = [180, 180, 180];
      let bumpVal = 0.5;
      let roughVal = 0.85;

      if (bodyId === 'sun') {
        const warp = fbm3(nx * 3.2, ny * 3.2, nz * 3.2, 11, 4);
        const gran = fbm3((nx + warp * 0.45) * 9.5, (ny + warp * 0.45) * 9.5, (nz + warp * 0.45) * 9.5, 29, 5);
        const active = ridgedFbm3(nx * 4.5, ny * 4.5, nz * 4.5, 43, 3);
        const spots = fbm3(nx * 6.5, ny * 6.5, nz * 6.5, 71, 3);
        const latBelt = smoothstep(0.05, 0.3, absLat) * (1.0 - smoothstep(0.35, 0.65, absLat));
        const sunspot = smoothstep(0.76, 0.84, spots) * latBelt;

        let t = clamp(gran * 0.68 + active * 0.42 - sunspot * 0.68, 0, 1);
        const darkOrange = [175, 46, 8];
        const midOrange = [242, 118, 22];
        const brightGold = [255, 206, 84];
        const whiteHot = [255, 248, 220];

        if (t < 0.35) rgb = mixRGB(darkOrange, midOrange, t / 0.35);
        else if (t < 0.72) rgb = mixRGB(midOrange, brightGold, (t - 0.35) / 0.37);
        else rgb = mixRGB(brightGold, whiteHot, (t - 0.72) / 0.28);
      } else if (bodyId === 'mercury') {
        const base = fbm3(nx * 3.8, ny * 3.8, nz * 3.8, 102, 5);
        const fine = fbm3(nx * 14.0, ny * 14.0, nz * 14.0, 119, 3);
        const { heightDelta, ejecta } = evaluateCraters(nx, ny, nz, craters);
        const h = clamp(base * 0.65 + fine * 0.25 + heightDelta * 0.55 + 0.12, 0, 1);
        const darkBasalt = [78, 74, 72];
        const midSilicate = [138, 132, 126];
        const brightRegolith = [194, 188, 180];
        rgb = h < 0.55 ? mixRGB(darkBasalt, midSilicate, h / 0.55) : mixRGB(midSilicate, brightRegolith, (h - 0.55) / 0.45);
        if (ejecta > 0) rgb = mixRGB(rgb, [215, 210, 202], ejecta * 0.6);
        bumpVal = h;
      } else if (bodyId === 'venus') {
        const swirl = fbm3(nx * 2.8, ny * 2.2, nz * 2.8, 201, 4);
        const chevron = Math.sin((ny * 6.5 + swirl * 2.8 + Math.cos(theta * 2.0) * 0.35 * (1 - absLat)) * Math.PI);
        const clouds = fbm3(nx * 5.2 + swirl * 1.4, ny * 9.0, nz * 5.2 + swirl * 1.4, 217, 5);
        const t = clamp(0.45 + chevron * 0.22 + (clouds - 0.5) * 0.65, 0, 1);
        const deepAmber = [168, 114, 52];
        const warmGold = [224, 178, 104];
        const paleCream = [245, 224, 175];
        rgb = t < 0.5 ? mixRGB(deepAmber, warmGold, t / 0.5) : mixRGB(warmGold, paleCream, (t - 0.5) / 0.5);
        bumpVal = 0.5 + (clouds - 0.5) * 0.35;
      } else if (bodyId === 'earth') {
        const warpX = fbm3(nx * 2.1, ny * 2.1, nz * 2.1, 307, 3) - 0.5;
        const warpZ = fbm3(nx * 2.1 + 4.3, ny * 2.1 - 1.7, nz * 2.1 + 2.9, 313, 3) - 0.5;
        const continent = fbm3((nx + warpX * 0.45) * 2.35, (ny + warpX * 0.25) * 2.35, (nz + warpZ * 0.45) * 2.35, 331, 6);
        const detail = ridgedFbm3(nx * 8.0, ny * 8.0, nz * 8.0, 349, 4);
        const moisture = fbm3(nx * 3.8 + 7.1, ny * 3.8, nz * 3.8 - 3.2, 367, 4);

        const seaLevel = 0.505;
        const iceThreshold = 0.87 - (continent - 0.5) * 0.14;

        if (absLat > iceThreshold) {
          // Polar ice caps
          rgb = mixRGB([224, 236, 246], [248, 252, 255], smoothstep(iceThreshold, iceThreshold + 0.08, absLat));
          bumpVal = 0.58;
          roughVal = 0.72;
        } else if (continent < seaLevel) {
          // Oceans with coastal bathymetry
          const depthT = clamp(continent / seaLevel, 0, 1);
          const abyssal = [9, 28, 72];
          const midOcean = [18, 66, 134];
          const shallow = [38, 128, 172];
          rgb =
            depthT < 0.82
              ? mixRGB(abyssal, midOcean, depthT / 0.82)
              : mixRGB(midOcean, shallow, (depthT - 0.82) / 0.18);
          bumpVal = 0.42;
          roughVal = 0.26; // Specular sunlit oceans
        } else {
          // Landmasses with biomes + mountain ranges
          const elev = clamp((continent - seaLevel) / (1.0 - seaLevel), 0, 1);
          const mountain = elev * 0.7 + detail * 0.45;
          const desertBelt = smoothstep(0.14, 0.38, absLat) * (1.0 - smoothstep(0.45, 0.65, absLat));
          const aridity = clamp(desertBelt * 0.95 + (1.0 - moisture) * 0.55 - elev * 0.35, 0, 1);

          const lushForest = [34, 88, 44];
          const temperate = [68, 114, 58];
          const savanna = [148, 138, 86];
          const desert = [194, 166, 116];
          const highland = [118, 108, 96];
          const snowPeak = [236, 240, 244];

          let land = mixRGB(lushForest, temperate, clamp(moisture * 1.1, 0, 1));
          land = mixRGB(land, savanna, smoothstep(0.32, 0.62, aridity));
          land = mixRGB(land, desert, smoothstep(0.58, 0.85, aridity));

          if (mountain > 0.54) {
            land = mixRGB(land, highland, smoothstep(0.54, 0.74, mountain));
          }
          if (mountain > 0.76) {
            land = mixRGB(land, snowPeak, smoothstep(0.76, 0.92, mountain));
          }

          rgb = land;
          bumpVal = clamp(0.5 + elev * 0.35 + detail * 0.22, 0, 1);
          roughVal = 0.86;
        }
      } else if (bodyId === 'moon') {
        const maria = fbm3(nx * 2.1, ny * 2.1, nz * 2.1, 411, 4);
        const grain = fbm3(nx * 12.0, ny * 12.0, nz * 12.0, 429, 4);
        const { heightDelta, ejecta } = evaluateCraters(nx, ny, nz, craters);
        const isMaria = smoothstep(0.55, 0.38, maria);
        const highlandCol = [182, 180, 176];
        const mariaCol = [92, 94, 100];
        rgb = mixRGB(highlandCol, mariaCol, isMaria * 0.82);
        const shade = 0.82 + grain * 0.28 + heightDelta * 0.35;
        rgb = [clamp(rgb[0] * shade, 0, 255), clamp(rgb[1] * shade, 0, 255), clamp(rgb[2] * shade, 0, 255)];
        if (ejecta > 0) rgb = mixRGB(rgb, [222, 222, 220], ejecta * 0.5);
        bumpVal = clamp(0.5 + (grain - 0.5) * 0.35 + heightDelta * 0.6, 0, 1);
      } else if (bodyId === 'mars') {
        const crust = fbm3(nx * 3.1, ny * 3.1, nz * 3.1, 501, 5);
        const canyons = ridgedFbm3(nx * 5.2, ny * 5.2, nz * 5.2, 523, 4);
        const fine = fbm3(nx * 13.0, ny * 13.0, nz * 13.0, 541, 3);
        const { heightDelta } = evaluateCraters(nx, ny, nz, craters);

        // Polar ice caps
        const capEdge = 0.91 - (crust - 0.5) * 0.08;
        if (absLat > capEdge) {
          rgb = mixRGB([212, 198, 190], [244, 240, 236], smoothstep(capEdge, capEdge + 0.05, absLat));
          bumpVal = 0.62;
        } else {
          const darkBasalt = [110, 52, 34];
          const rustMid = [186, 86, 48];
          const ochreDust = [222, 134, 82];
          const h = clamp(crust * 0.72 + fine * 0.22 + heightDelta * 0.32, 0, 1);
          rgb = h < 0.48 ? mixRGB(darkBasalt, rustMid, h / 0.48) : mixRGB(rustMid, ochreDust, (h - 0.48) / 0.52);

          // Equatorial canyon rift (Valles Marineris inspired)
          const rift = Math.exp(-Math.pow((ny + 0.14) * 14, 2)) * Math.exp(-Math.pow((u - 0.36) * 9, 2));
          if (rift > 0.08) {
            rgb = mixRGB(rgb, [84, 38, 24], rift * 0.78);
            bumpVal = clamp(0.5 - rift * 0.4, 0, 1);
          } else {
            bumpVal = clamp(0.35 + h * 0.45 + canyons * 0.2 + heightDelta * 0.35, 0, 1);
          }
        }
      } else if (bodyId === 'jupiter') {
        const turb = fbm3(nx * 4.5, ny * 7.5, nz * 4.5, 601, 5);
        const eddy = fbm3(nx * 10.0 + turb * 1.6, ny * 16.0, nz * 10.0 + turb * 1.6, 619, 4);
        const latWarp = ny + (turb - 0.5) * 0.11 + (eddy - 0.5) * 0.035;

        const bandWave = Math.sin(latWarp * 24.0) * 0.5 + 0.5;
        const subBand = Math.sin(latWarp * 52.0 + turb * 4.0) * 0.5 + 0.5;

        const creamZone = [235, 221, 198];
        const ochreBelt = [196, 138, 92];
        const rustBelt = [152, 84, 52];
        const polarSlate = [138, 128, 118];

        let col = mixRGB(ochreBelt, creamZone, smoothstep(0.22, 0.78, bandWave));
        col = mixRGB(col, rustBelt, smoothstep(0.55, 0.92, subBand) * (1.0 - bandWave) * 0.75);
        col = mixRGB(col, polarSlate, smoothstep(0.68, 0.96, absLat));

        // Great Red Spot at ~22 deg south (ny ~ -0.37)
        const spotLat = (ny + 0.37) / 0.115;
        let dLon = u - 0.28;
        if (dLon > 0.5) dLon -= 1.0;
        if (dLon < -0.5) dLon += 1.0;
        const spotLon = dLon / 0.068;
        const spotDist = Math.sqrt(spotLat * spotLat + spotLon * spotLon);
        if (spotDist < 1.25) {
          const swirlRing = Math.sin(spotDist * 9.0 + eddy * 4.0) * 0.5 + 0.5;
          const spotMask = 1.0 - smoothstep(0.55, 1.15, spotDist);
          const grsCore = mixRGB([198, 72, 42], [228, 126, 78], swirlRing * 0.65);
          col = mixRGB(col, grsCore, spotMask * 0.92);
        }

        rgb = col;
        bumpVal = 0.5 + (eddy - 0.5) * 0.22;
      } else if (bodyId === 'saturn') {
        const turb = fbm3(nx * 3.5, ny * 8.0, nz * 3.5, 701, 4);
        const latWarp = ny + (turb - 0.5) * 0.045;
        const bands = Math.sin(latWarp * 30.0) * 0.5 + 0.5;
        const fineBands = Math.sin(latWarp * 72.0) * 0.5 + 0.5;

        const champagne = [235, 218, 174];
        const warmOchre = [204, 178, 124];
        const mutedTan = [176, 152, 108];
        const polarOlive = [132, 134, 118];

        let col = mixRGB(warmOchre, champagne, bands * 0.72 + fineBands * 0.28);
        col = mixRGB(col, mutedTan, smoothstep(0.4, 0.85, Math.sin(latWarp * 14.0) * 0.5 + 0.5) * 0.42);
        col = mixRGB(col, polarOlive, smoothstep(0.74, 0.98, absLat));

        rgb = col;
        bumpVal = 0.5 + (fineBands - 0.5) * 0.14;
      } else if (bodyId === 'uranus') {
        const haze = fbm3(nx * 3.0, ny * 6.0, nz * 3.0, 801, 4);
        const band = Math.sin((ny + (haze - 0.5) * 0.04) * 14.0) * 0.5 + 0.5;
        const deepAqua = [108, 194, 212];
        const paleCyan = [164, 228, 238];
        const polarHood = [194, 240, 246];
        let col = mixRGB(deepAqua, paleCyan, band * 0.55 + haze * 0.35);
        col = mixRGB(col, polarHood, smoothstep(0.55, 0.95, absLat) * 0.5);
        rgb = col;
        bumpVal = 0.5 + (haze - 0.5) * 0.08;
      } else if (bodyId === 'neptune') {
        const turb = fbm3(nx * 4.2, ny * 7.5, nz * 4.2, 901, 5);
        const streaks = fbm3(nx * 2.5, ny * 18.0, nz * 2.5, 929, 4);
        const latWarp = ny + (turb - 0.5) * 0.07;
        const band = Math.sin(latWarp * 20.0) * 0.5 + 0.5;

        const abyssBlue = [26, 54, 152];
        const cobaltBlue = [46, 94, 214];
        const cerulean = [88, 146, 242];
        const methaneCloud = [212, 232, 255];

        let col = mixRGB(abyssBlue, cobaltBlue, band * 0.7 + turb * 0.3);
        col = mixRGB(col, cerulean, smoothstep(0.58, 0.85, streaks) * 0.55);

        // High-altitude bright methane cirrus wisps
        const cirrus = smoothstep(0.76, 0.88, streaks * (0.65 + turb * 0.55));
        col = mixRGB(col, methaneCloud, cirrus * 0.72);

        // Great Dark Spot at ~20 deg south
        const spotLat = (ny + 0.34) / 0.1;
        let dLon = u - 0.62;
        if (dLon > 0.5) dLon -= 1.0;
        if (dLon < -0.5) dLon += 1.0;
        const spotLon = dLon / 0.055;
        const spotDist = Math.sqrt(spotLat * spotLat + spotLon * spotLon);
        if (spotDist < 1.2) {
          const spotMask = 1.0 - smoothstep(0.45, 1.15, spotDist);
          col = mixRGB(col, [18, 34, 108], spotMask * 0.78);
        }

        rgb = col;
        bumpVal = 0.5 + (streaks - 0.5) * 0.16;
      }

      const idx = (py * width + px) * 4;
      cData[idx] = clamp(Math.round(rgb[0]), 0, 255);
      cData[idx + 1] = clamp(Math.round(rgb[1]), 0, 255);
      cData[idx + 2] = clamp(Math.round(rgb[2]), 0, 255);
      cData[idx + 3] = 255;

      if (bData) {
        const b = clamp(Math.round(bumpVal * 255), 0, 255);
        bData[idx] = b;
        bData[idx + 1] = b;
        bData[idx + 2] = b;
        bData[idx + 3] = 255;
      }

      if (rData) {
        const r = clamp(Math.round(roughVal * 255), 0, 255);
        rData[idx] = r;
        rData[idx + 1] = r;
        rData[idx + 2] = r;
        rData[idx + 3] = 255;
      }
    }
  }

  colorCtx.putImageData(colorImg, 0, 0);
  const result = {
    map: makeCanvasTexture(colorCanvas, true, maxAnisotropy),
  };

  if (bumpCanvas && bumpCtx && bumpImg) {
    bumpCtx.putImageData(bumpImg, 0, 0);
    result.bumpMap = makeCanvasTexture(bumpCanvas, false, maxAnisotropy);
  }

  if (roughCanvas && roughCtx && roughImg) {
    roughCtx.putImageData(roughImg, 0, 0);
    result.roughnessMap = makeCanvasTexture(roughCanvas, false, maxAnisotropy);
  }

  if (bodyId === 'earth') {
    result.cloudMap = buildEarthCloudTexture(maxAnisotropy);
  }

  return result;
}

function buildEarthCloudTexture(maxAnisotropy) {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(width, height);
  const data = img.data;

  for (let py = 0; py < height; py++) {
    const v = (py + 0.5) / height;
    const phi = v * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);

    for (let px = 0; px < width; px++) {
      const u = (px + 0.5) / width;
      const theta = u * Math.PI * 2;
      const nx = sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);

      const swirl = fbm3(nx * 3.0, ny * 3.0, nz * 3.0, 389, 3);
      const c = fbm3((nx + swirl * 0.5) * 4.6, (ny + swirl * 0.35) * 4.6, (nz - swirl * 0.5) * 4.6, 397, 5);
      const alpha = smoothstep(0.5, 0.74, c) * 0.88;

      const idx = (py * width + px) * 4;
      data[idx] = 248;
      data[idx + 1] = 252;
      data[idx + 2] = 255;
      data[idx + 3] = clamp(Math.round(alpha * 255), 0, 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  return makeCanvasTexture(canvas, true, maxAnisotropy);
}

/**
 * Generates radial ring textures (u = 0 inner edge, u = 1 outer edge)
 * for Saturn (with C-ring, B-ring, Cassini Division, A-ring, Encke Gap, F-ring)
 * and Uranus (delicate narrow icy/dusty ringlets).
 */
export function buildRingTexture(style = 'saturn', maxAnisotropy = 4) {
  const width = 1024;
  const height = 16;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(width, height);
  const data = img.data;

  for (let x = 0; x < width; x++) {
    const t = x / (width - 1);
    let r = 220;
    let g = 205;
    let b = 175;
    let a = 0;

    if (style === 'saturn') {
      const fineRipple =
        Math.sin(t * 210) * 0.08 +
        Math.sin(t * 540 + 1.2) * 0.05 +
        Math.sin(t * 980) * 0.03;

      if (t < 0.18) {
        // C-Ring: faint, dusty translucent inner band
        const k = smoothstep(0.02, 0.18, t);
        r = 168;
        g = 154;
        b = 132;
        a = k * (0.24 + fineRipple * 0.5);
      } else if (t < 0.58) {
        // B-Ring: brightest, densest icy ring band
        const k = (t - 0.18) / 0.4;
        const tone = 0.85 + Math.sin(k * Math.PI) * 0.15 + fineRipple;
        r = clamp(238 * tone, 0, 255);
        g = clamp(220 * tone, 0, 255);
        b = clamp(182 * tone, 0, 255);
        a = clamp(0.76 + Math.sin(k * 18) * 0.09 + fineRipple, 0.4, 0.94);
      } else if (t < 0.655) {
        // Cassini Division: iconic dark gap
        const edge = Math.min(smoothstep(0.58, 0.595, t), 1 - smoothstep(0.64, 0.655, t));
        r = 110;
        g = 102;
        b = 92;
        a = lerp(0.45, 0.04, edge);
      } else if (t < 0.94) {
        // A-Ring with Encke Gap around t = 0.865
        const encke = 1.0 - Math.exp(-Math.pow((t - 0.865) / 0.008, 2));
        const fadeOut = 1.0 - smoothstep(0.9, 0.94, t);
        const tone = 0.82 + fineRipple * 0.9;
        r = clamp(216 * tone, 0, 255);
        g = clamp(202 * tone, 0, 255);
        b = clamp(174 * tone, 0, 255);
        a = clamp((0.56 + fineRipple * 0.8) * encke * fadeOut, 0, 0.82);
      } else if (t > 0.965 && t < 0.985) {
        // Delicate outer F-ring
        const fPeak = 1.0 - Math.abs(t - 0.975) / 0.01;
        r = 212;
        g = 200;
        b = 178;
        a = fPeak * 0.32;
      }
    } else {
      // Uranus subtle narrow icy-slate rings
      const ringlets =
        Math.exp(-Math.pow((t - 0.22) / 0.02, 2)) * 0.22 +
        Math.exp(-Math.pow((t - 0.48) / 0.015, 2)) * 0.25 +
        Math.exp(-Math.pow((t - 0.72) / 0.025, 2)) * 0.2 +
        Math.exp(-Math.pow((t - 0.9) / 0.03, 2)) * 0.34;
      r = 158;
      g = 206;
      b = 224;
      a = clamp(ringlets, 0, 0.4);
    }

    for (let y = 0; y < height; y++) {
      const idx = (y * width + x) * 4;
      data[idx] = Math.round(r);
      data[idx + 1] = Math.round(g);
      data[idx + 2] = Math.round(b);
      data[idx + 3] = Math.round(clamp(a, 0, 1) * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = Math.min(maxAnisotropy || 4, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Soft radial glow sprite texture for the Sun's subtle outer corona halo.
 */
export function buildSolarGlowTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 248, 224, 0.95)');
  grad.addColorStop(0.18, 'rgba(255, 210, 118, 0.62)');
  grad.addColorStop(0.42, 'rgba(245, 134, 42, 0.22)');
  grad.addColorStop(0.7, 'rgba(217, 78, 24, 0.06)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates all celestial texture sets asynchronously (one body per animation frame)
 * so the loading bar updates smoothly and the main thread stays responsive.
 * Gracefully falls back to empty texture descriptors if any individual body fails.
 */
export async function generateAllTextures(bodies, maxAnisotropy, onProgress) {
  const textureBank = new Map();
  const total = bodies.length + 2; // bodies + ring textures + solar glow
  let completed = 0;

  const yieldFrame = () =>
    new Promise((resolve) => {
      requestAnimationFrame(() => resolve());
    });

  for (const body of bodies) {
    try {
      const set = buildPlanetTextures(body.id, maxAnisotropy);
      textureBank.set(body.id, set);
    } catch (err) {
      console.warn(`[SOLARIS] Procedural texture failed for "${body.id}", using fallback material.`, err);
      textureBank.set(body.id, {});
    }
    completed += 1;
    if (onProgress) {
      onProgress(completed / total, `Synthesizing ${body.name} surface maps`);
    }
    await yieldFrame();
  }

  try {
    textureBank.set('ring_saturn', buildRingTexture('saturn', maxAnisotropy));
    textureBank.set('ring_uranus', buildRingTexture('uranus', maxAnisotropy));
  } catch (err) {
    console.warn('[SOLARIS] Ring texture synthesis failed, using fallback ring material.', err);
  }
  completed += 1;
  if (onProgress) onProgress(completed / total, 'Synthesizing planetary ring spectra');
  await yieldFrame();

  try {
    textureBank.set('solar_glow', buildSolarGlowTexture());
  } catch (err) {
    console.warn('[SOLARIS] Solar glow texture synthesis failed.', err);
  }
  completed += 1;
  if (onProgress) onProgress(1, 'Calibrating observatory optics');
  await yieldFrame();

  return textureBank;
}
