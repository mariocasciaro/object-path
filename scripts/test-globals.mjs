// Lets the unchanged mocha-style test.js (describe/it globals) run on Node's built-in test runner.
import { describe, it, before, after, beforeEach, afterEach } from 'node:test'
Object.assign(globalThis, { describe, it, before, after, beforeEach, afterEach })
