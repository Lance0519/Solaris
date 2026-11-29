/**
 * SOLARIS — Static Site Packager for GitHub Pages
 *
 * Produces a self-contained static bundle inside ./dist/ containing
 * HTML, CSS, ES modules, SVG assets, and the exact Three.js runtime files
 * referenced by the import map (with zero bundler overhead).
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

async function copyRecursive(src, dest) {
  await fs.mkdir(path.dirname(dest), { recursive: true });
  await fs.cp(src, dest, { recursive: true });
}

await fs.rm(distDir, { recursive: true, force: true });
await fs.mkdir(distDir, { recursive: true });

// Core web application files
await copyRecursive(path.join(rootDir, 'index.html'), path.join(distDir, 'index.html'));
await copyRecursive(path.join(rootDir, 'css'), path.join(distDir, 'css'));
await copyRecursive(path.join(rootDir, 'js'), path.join(distDir, 'js'));
await copyRecursive(path.join(rootDir, 'assets'), path.join(distDir, 'assets'));

// Pinned Three.js ES module files referenced by the import map
const threeFiles = [
  'node_modules/three/build/three.module.js',
  'node_modules/three/build/three.core.js',
  'node_modules/three/examples/jsm/controls/OrbitControls.js',
];

for (const rel of threeFiles) {
  await copyRecursive(path.join(rootDir, rel), path.join(distDir, rel));
}

// Disable Jekyll processing on GitHub Pages so directories are served verbatim
await fs.writeFile(path.join(distDir, '.nojekyll'), '');

console.log('✓ Built static GitHub Pages bundle in ./dist');
