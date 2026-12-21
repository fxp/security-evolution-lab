#!/usr/bin/env node
// Run a contribution plugin against platform-owned signals in a restricted VM.
// The plugin never receives hidden truth, a judge, filesystem, network, or process.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = __dirname;
const CONTRACT = JSON.parse(fs.readFileSync(path.join(ROOT, 'plugins/signal-simulator-contract.json'), 'utf8'));
const SIGNALS = new Set(CONTRACT.signals.map(x => x.id));
const ACTIONS = new Map(CONTRACT.actions.map(x => [x.id, x]));
const FORBIDDEN = /(?:require|process|child_process|fs\.|net\.|fetch\(|XMLHttpRequest|WebSocket|eval\(|Function\(|constructor|prototype|__proto__|globalThis|document\.|window\.)/i;
const jsonClone = value => JSON.parse(JSON.stringify(value ?? null));
const freeze = value => {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
  Object.freeze(value);
  for (const child of Object.values(value)) freeze(child);
  return value;
};
const boundedNumber = (value, fallback = 0) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(-1e6, Math.min(1e6, n)) : fallback;
};
function arg(name, fallback) {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
function fail(message) { throw new Error(message); }
function loadManifest(manifestPath) {
  const absolute = path.resolve(ROOT, manifestPath || 'plugins/examples/agent-cross-signal-guardian/manifest.json');
  const manifest = JSON.parse(fs.readFileSync(absolute, 'utf8'));
  if (manifest.schema !== 'archipelago.plugin.v1') fail('unsupported plugin schema');
  if (!['attack', 'defense', 'agent'].includes(manifest.kind)) fail('invalid plugin kind');
  const entry = path.resolve(path.dirname(absolute), manifest.entry);
  if (!entry.startsWith(path.join(ROOT, 'plugins') + path.sep)) fail('entry escapes plugin root');
  const source = fs.readFileSync(entry, 'utf8');
  if (FORBIDDEN.test(source)) fail('plugin contains a forbidden escape hatch');
  return {manifest, entry, source};
}
function makeSandbox(source, timeout) {
  const module = {exports: {}};
  const safeMath = Object.freeze({abs: Math.abs, ceil: Math.ceil, floor: Math.floor, max: Math.max, min: Math.min, pow: Math.pow, round: Math.round, sqrt: Math.sqrt});
  const safeJSON = Object.freeze({parse: JSON.parse, stringify: JSON.stringify});
  const sandbox = {module, exports: module.exports, Math: safeMath, JSON: safeJSON};
  vm.createContext(sandbox, {name: 'archipelago-plugin'});
  vm.runInContext(source, sandbox, {timeout, filename: 'contributor-plugin.js'});
  if (!sandbox.module.exports || typeof sandbox.module.exports.step !== 'function') fail('plugin must export step(ctx)');
  return sandbox.module.exports;
}
function sanitizeContext(manifest, input) {
  const allowed = new Set(manifest.permissions.read_signals || []);
  const signals = {};
  for (const id of allowed) signals[id] = boundedNumber(input.signals?.[id]);
  const history = Array.isArray(input.history) ? input.history.slice(-16).map(x => jsonClone(x)) : [];
  return freeze({
    signals,
    history,
    state: jsonClone(input.state || {}),
    metadata: {tick: boundedNumber(input.metadata?.tick), simulator: String(input.metadata?.simulator || 'platform'), split: String(input.metadata?.split || 'unknown')},
    capabilities: {read_signals: [...allowed], emit_actions: [...(manifest.permissions.emit_actions || [])]}
  });
}
function validateResult(manifest, result) {
  if (!result || typeof result !== 'object' || Array.isArray(result)) fail('step result must be an object');
  const actions = Array.isArray(result.actions) ? result.actions : [];
  if (actions.length > manifest.limits.max_actions) fail('plugin emitted too many actions');
  const allowed = new Set(manifest.permissions.emit_actions || []);
  for (const action of actions) {
    if (!action || typeof action.type !== 'string' || !ACTIONS.has(action.type)) fail('unknown action type');
    if (!allowed.has(action.type)) fail(`action ${action.type} is not in manifest permissions`);
    const spec = ACTIONS.get(action.type);
    for (const field of spec.fields) {
      if (!(field in action)) fail(`action ${action.type} missing ${field}`);
      if (typeof action[field] === 'number' && !Number.isFinite(action[field])) fail(`action ${action.type} has non-finite ${field}`);
    }
    if (action.channel && !SIGNALS.has(action.channel) && action.channel !== 'multimodal') fail('action references unknown channel');
  }
  const state = jsonClone(result.state || {});
  if (Buffer.byteLength(JSON.stringify(state), 'utf8') > manifest.limits.state_bytes) fail('plugin state exceeds manifest limit');
  const observation = jsonClone(result.observation || {});
  return {observation, actions, state};
}
function run() {
  const {manifest, source} = loadManifest(arg('--manifest'));
  const raw = arg('--input', null);
  const input = raw ? JSON.parse(raw) : {signals: {electromagnetic: 8.2, thermal: 14.1, acoustic: 2.4, vibration: 3.8, optical: 1.1, timing: 42, power: 6.5}, history: [], state: {}, metadata: {tick: 7, simulator: 'reference-signal-simulator', split: 'unseen_attack'}};
  const plugin = makeSandbox(source, manifest.limits.timeout_ms);
  const context = sanitizeContext(manifest, input);
  const result = validateResult(manifest, plugin.step(context));
  return {schema: 'archipelago.plugin-run.v1', plugin: {id: manifest.id, version: manifest.version, kind: manifest.kind}, input: {signals: context.signals, metadata: context.metadata}, result, sandbox: {runtime: 'node-vm', timeout_ms: manifest.limits.timeout_ms, hidden_truth: false, filesystem: false, network: false}};
}
try { console.log(JSON.stringify(run(), null, 2)); }
catch (error) { console.error(JSON.stringify({schema: 'archipelago.plugin-run.v1', passed: false, error: String(error.message || error)})); process.exitCode = 1; }
