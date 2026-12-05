#!/usr/bin/env node
// Sanity check for a fresh checkout: Node version, module graph, and config defaults.
// ferry has no dependencies, so there is nothing to install.
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

const major = Number(process.versions.node.split('.')[0]);
if (major < 22) {
  console.error(`ferry needs Node 22 or newer (found ${process.version})`);
  process.exit(1);
}

const ferry = await import(join(root, 'src/index.js'));
if (ferry.VERSION !== pkg.version) {
  console.error(`version mismatch: package.json ${pkg.version}, src/index.js ${ferry.VERSION}`);
  process.exit(1);
}

const cfg = ferry.loadConfig({ env: {}, file: join(root, 'ferry.config.example.json') });
console.log(`ferry ${pkg.version} - environment OK (node ${process.version})`);
console.log(
  `example config: visibility=${ferry.formatDuration(cfg.visibilityTimeoutMs)} ` +
    `reaper=${ferry.formatDuration(cfg.reaperIntervalMs)} concurrency=${cfg.concurrency} maxAttempts=${cfg.maxAttempts}`,
);
