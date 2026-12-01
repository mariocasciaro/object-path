// Builds dist/: CommonJS, ESM, a UMD file (CJS / AMD / browser global like 0.11.8), and type declarations.
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });
const common = { bundle: true, target: 'es2018', logLevel: 'warning' };

await build({ ...common, entryPoints: ['src/cjs.ts'], format: 'cjs', outfile: 'dist/index.cjs' });
await build({ ...common, entryPoints: ['src/index.ts'], format: 'esm', outfile: 'dist/index.mjs' });

// UMD: same wrapper shape as the original index.js (module.exports, AMD define, or root.objectPath).
const iife = await build({ ...common, entryPoints: ['src/index.ts'], format: 'iife', globalName: '__objectPath', write: false });
const body = iife.outputFiles[0].text;
writeFileSync('dist/object-path.umd.js', `(function (root, factory) {
  'use strict'
  if (typeof module === 'object' && typeof module.exports === 'object') {
    module.exports = factory()
  } else if (typeof define === 'function' && define.amd) {
    define([], factory)
  } else {
    root.objectPath = factory()
  }
})(this, function () {
${body}
  return __objectPath.default
})
`);

execFileSync('npx', ['tsc', '-p', '.'], { stdio: 'inherit' });
copyFileSync('dist/types/index.d.ts', 'dist/index.d.mts');
// CommonJS consumers get `export =` so `import op = require('object-path')` and esModuleInterop both work.
const dts = readFileSync('dist/types/index.d.ts', 'utf8');
const names = [...dts.matchAll(/^export (?:interface|type) (\w+)/gm)].map((m) => m[1]);
writeFileSync('dist/index.d.cts', dts
  .replace(/^export (interface|type) /gm, '$1 ')
  .replace('export default mod;', `declare namespace mod {\n  export type { ${names.join(', ')} };\n}\nexport = mod;`));
rmSync('dist/types', { recursive: true });
console.log('built dist/');
