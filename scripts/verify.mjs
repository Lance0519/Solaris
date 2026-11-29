/**
 * SOLARIS — Repository Integrity & Smoke Verification Script
 *
 * Validates:
 * 1. Celestial dataset schema, ordering, and scientific completeness.
 * 2. Presence of all referenced HTML/CSS/JS/Three.js runtime assets.
 * 3. Live HTTP serving from server.mjs on an ephemeral port.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CELESTIAL_BODIES, CELESTIAL_MAP, VISUAL_SCALING_NOTES } from '../js/data/celestialData.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

async function verifyDataset() {
  const expectedIds = [
    'sun',
    'mercury',
    'venus',
    'earth',
    'moon',
    'mars',
    'jupiter',
    'saturn',
    'uranus',
    'neptune',
  ];

  assert.equal(CELESTIAL_BODIES.length, expectedIds.length, 'Expected 10 celestial bodies');
  assert.deepEqual(
    CELESTIAL_BODIES.map((b) => b.id),
    expectedIds,
    'Heliocentric ordering mismatch'
  );

  // Verify visual size hierarchy is preserved:
  // Sun > Jupiter > Saturn > Uranus > Neptune > Earth > Venus > Mars > Mercury > Moon
  const sizeOrder = ['sun', 'jupiter', 'saturn', 'uranus', 'neptune', 'earth', 'venus', 'mars', 'mercury', 'moon'];
  for (let i = 0; i < sizeOrder.length - 1; i++) {
    const bigger = CELESTIAL_MAP.get(sizeOrder[i]);
    const smaller = CELESTIAL_MAP.get(sizeOrder[i + 1]);
    assert.ok(
      bigger.visual.radius > smaller.visual.radius,
      `Expected ${bigger.id} (${bigger.visual.radius}) > ${smaller.id} (${smaller.visual.radius})`
    );
  }

  // Verify heliocentric orbital spacing strictly increases from Mercury to Neptune
  const planets = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
  for (let i = 0; i < planets.length - 1; i++) {
    const inner = CELESTIAL_MAP.get(planets[i]);
    const outer = CELESTIAL_MAP.get(planets[i + 1]);
    assert.ok(
      outer.visual.orbitRadius > inner.visual.orbitRadius,
      `Expected orbitRadius of ${outer.id} > ${inner.id}`
    );
  }

  // Verify every body has required scientific fields
  for (const body of CELESTIAL_BODIES) {
    assert.ok(body.name && body.type && body.description, `Missing core metadata on ${body.id}`);
    assert.ok(body.metrics.diameter?.value && body.metrics.diameter?.precision, `Missing diameter on ${body.id}`);
    assert.ok(body.metrics.distanceFromSun?.value, `Missing distance on ${body.id}`);
    assert.ok(body.metrics.orbitalPeriod?.value, `Missing orbitalPeriod on ${body.id}`);
    assert.ok(body.metrics.rotationPeriod?.value, `Missing rotationPeriod on ${body.id}`);
    assert.ok(body.metrics.knownMoons?.value, `Missing knownMoons on ${body.id}`);
  }

  assert.ok(VISUAL_SCALING_NOTES.rules.length >= 4, 'Expected visual scaling documentation rules');
  console.log('✓ Celestial dataset integrity & scaling hierarchy verified');
}

async function verifyFiles() {
  const required = [
    'index.html',
    'css/styles.css',
    'assets/favicon.svg',
    'js/main.js',
    'js/data/celestialData.js',
    'js/rendering/textures.js',
    'js/rendering/celestialFactory.js',
    'js/interaction/cameraController.js',
    'js/interaction/labelManager.js',
    'js/ui/uiController.js',
    'node_modules/three/build/three.module.js',
    'node_modules/three/build/three.core.js',
    'node_modules/three/examples/jsm/controls/OrbitControls.js',
  ];

  for (const relPath of required) {
    await fs.access(path.join(rootDir, relPath));
  }
  console.log(`✓ All ${required.length} required application and Three.js runtime files present`);
}

async function verifyHttpServer() {
  const port = 4391;
  const child = spawn(process.execPath, [path.join(rootDir, 'server.mjs')], {
    cwd: rootDir,
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Server startup timed out')), 5000);
      child.stdout.on('data', (chunk) => {
        if (chunk.toString().includes(String(port))) {
          clearTimeout(timer);
          resolve();
        }
      });
      child.on('exit', (code) => {
        clearTimeout(timer);
        reject(new Error(`Server exited early with code ${code}`));
      });
    });

    const endpoints = [
      ['/', 'text/html'],
      ['/css/styles.css', 'text/css'],
      ['/js/main.js', 'text/javascript'],
      ['/assets/favicon.svg', 'image/svg+xml'],
      ['/node_modules/three/build/three.module.js', 'text/javascript'],
    ];

    for (const [urlPath, expectedMime] of endpoints) {
      const res = await fetch(`http://127.0.0.1:${port}${urlPath}`);
      assert.equal(res.status, 200, `Expected 200 for ${urlPath}, got ${res.status}`);
      const contentType = res.headers.get('content-type') || '';
      assert.ok(contentType.includes(expectedMime), `Unexpected MIME for ${urlPath}: ${contentType}`);
    }

    const notFound = await fetch(`http://127.0.0.1:${port}/does-not-exist`);
    assert.equal(notFound.status, 404, 'Expected 404 for missing route');

    console.log('✓ Local HTTP server verified across all static endpoints');
  } finally {
    child.kill();
  }
}

await verifyDataset();
await verifyFiles();
await verifyHttpServer();
console.log('All SOLARIS verification checks passed.');
