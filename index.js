'use strict'
// Kept so `require('object-path/index.js')` and tools that read `main` keep working.
// The implementation lives in src/index.ts and is built to dist/ (see scripts/build.mjs).
module.exports = require('./dist/index.cjs')
