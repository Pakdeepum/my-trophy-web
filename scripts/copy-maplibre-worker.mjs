// Copy the maplibre-gl worker into public/ so it is served at /maplibre-gl-worker.mjs.
// maplibre-gl 6 resolves the worker next to its own module URL, which breaks after bundling.
import { copyFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const projectRoot = path.resolve(import.meta.dirname, '..');
const source = path.join(projectRoot, 'node_modules', 'maplibre-gl', 'dist', 'maplibre-gl-worker.mjs');
const targetDir = path.join(projectRoot, 'public');

mkdirSync(targetDir, { recursive: true });
copyFileSync(source, path.join(targetDir, 'maplibre-gl-worker.mjs'));
console.log('Copied maplibre-gl-worker.mjs to public/');
