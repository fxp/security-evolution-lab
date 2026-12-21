#!/usr/bin/env node
// Replay every registered contribution against the same public signal fixture.
const fs = require('node:fs');
const path = require('node:path');
const child = require('node:child_process');
const root = __dirname;
const registry = JSON.parse(fs.readFileSync(path.join(root, 'plugin-registry.json'), 'utf8'));
const input = JSON.stringify({signals:{electromagnetic:8.2,thermal:14.1,acoustic:2.4,vibration:3.8,optical:1.1,timing:42,power:6.5},history:[],state:{},metadata:{tick:7,simulator:'reference-signal-simulator',split:'smoke'}});
const rows=[];
for (const plugin of registry.plugins) {
  const manifest = path.join(root, plugin.path, 'manifest.json');
  const raw = child.execFileSync(process.execPath, [path.join(root, 'plugin_runner.cjs'), '--manifest', manifest, '--input', input], {encoding:'utf8'});
  const result = JSON.parse(raw);
  rows.push({id:plugin.id,kind:plugin.kind,actions:result.result.actions.length,passed:true});
}
console.log(JSON.stringify({schema:'archipelago.plugin-smoke.v1',passed:rows.length===registry.plugins.length,plugins:rows},null,2));
