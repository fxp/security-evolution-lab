"""Validate and index Archipelago contribution plugins.

The platform owns signal simulators and the action vocabulary. Contributors only
ship a manifest plus a sandboxed step function. This registry is fail-closed:
invalid manifests, path escapes and executable escape hatches never enter the UI.
"""
from __future__ import annotations
import json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PLUGIN_ROOT = ROOT / "plugins"
OUT = ROOT / "plugin-registry.json"
FORBIDDEN = re.compile(r"(?:require|process|child_process|fs\.|net\.|fetch\(|XMLHttpRequest|WebSocket|eval\(|Function\(|constructor|prototype|__proto__|globalThis|document\.|window\.)")
ID_RE = re.compile(r"^[a-z0-9][a-z0-9._-]{2,63}$")
VERSION_RE = re.compile(r"^\d+\.\d+\.\d+$")
KINDS = {"attack", "defense", "agent"}


def fail(errors: list[str], message: str) -> None:
    errors.append(message)


def validate_manifest(manifest: dict, manifest_path: Path, contract: dict) -> tuple[dict | None, list[str]]:
    errors: list[str] = []
    required = ["schema", "id", "name", "version", "kind", "simulators", "entry", "permissions", "limits"]
    for key in required:
        if key not in manifest:
            fail(errors, f"{manifest_path}: missing {key}")
    if errors:
        return None, errors
    if manifest["schema"] != "archipelago.plugin.v1": fail(errors, f"{manifest_path}: unsupported schema")
    if not isinstance(manifest["id"], str) or not ID_RE.fullmatch(manifest["id"]): fail(errors, f"{manifest_path}: invalid id")
    if not isinstance(manifest["name"], str) or not 2 <= len(manifest["name"]) <= 120: fail(errors, f"{manifest_path}: invalid name")
    if not isinstance(manifest["version"], str) or not VERSION_RE.fullmatch(manifest["version"]): fail(errors, f"{manifest_path}: invalid version")
    if manifest["kind"] not in KINDS: fail(errors, f"{manifest_path}: invalid kind")
    if not isinstance(manifest["simulators"], list) or not manifest["simulators"]: fail(errors, f"{manifest_path}: simulators must be non-empty")
    signal_ids = {x["id"] for x in contract["signals"]}
    for simulator in manifest["simulators"]:
        if simulator not in signal_ids: fail(errors, f"{manifest_path}: unknown simulator signal {simulator}")
    entry = manifest["entry"]
    if not isinstance(entry, str) or not entry.endswith(".js") or ".." in Path(entry).parts: fail(errors, f"{manifest_path}: invalid entry")
    entry_path = (manifest_path.parent / entry).resolve()
    if PLUGIN_ROOT not in entry_path.parents: fail(errors, f"{manifest_path}: entry escapes plugin root")
    if not entry_path.is_file(): fail(errors, f"{manifest_path}: entry missing {entry}")
    permissions = manifest["permissions"]
    if not isinstance(permissions, dict): fail(errors, f"{manifest_path}: permissions must be object")
    else:
        for key in ("read_signals", "emit_actions"):
            if not isinstance(permissions.get(key), list): fail(errors, f"{manifest_path}: permissions.{key} must be array")
        for signal in permissions.get("read_signals", []):
            if signal not in signal_ids: fail(errors, f"{manifest_path}: permission reads unknown signal {signal}")
        action_ids = {x["id"] for x in contract["actions"]}
        for action in permissions.get("emit_actions", []):
            if action not in action_ids: fail(errors, f"{manifest_path}: permission emits unknown action {action}")
    limits = manifest["limits"]
    if not isinstance(limits, dict): fail(errors, f"{manifest_path}: limits must be object")
    else:
        bounds = {"timeout_ms": (1, 100), "state_bytes": (0, 65536), "max_actions": (1, 32)}
        for key, (lo, hi) in bounds.items():
            value = limits.get(key)
            if not isinstance(value, int) or not lo <= value <= hi: fail(errors, f"{manifest_path}: invalid limits.{key}")
    try:
        code = entry_path.read_text()
        if FORBIDDEN.search(code): fail(errors, f"{manifest_path}: forbidden runtime escape hatch in entry")
        if "module.exports" not in code: fail(errors, f"{manifest_path}: entry must export module.exports")
    except OSError as exc:
        fail(errors, f"{manifest_path}: cannot read entry: {exc}")
    if errors: return None, errors
    relative = manifest_path.parent.relative_to(ROOT).as_posix()
    return {**manifest, "path": relative, "entry_path": f"{relative}/{entry}"}, []


def main() -> int:
    contract = json.loads((PLUGIN_ROOT / "signal-simulator-contract.json").read_text())
    manifests = sorted(PLUGIN_ROOT.glob("**/manifest.json"))
    plugins, errors = [], []
    for path in manifests:
        plugin, plugin_errors = validate_manifest(json.loads(path.read_text()), path, contract)
        errors.extend(plugin_errors)
        if plugin: plugins.append(plugin)
    ids = [p["id"] for p in plugins]
    if len(ids) != len(set(ids)): errors.append("duplicate plugin id")
    output = {
        "schema": "archipelago.plugin-registry.v1",
        "platform": {"contract": "plugins/signal-simulator-contract.json", "sandbox": "node-vm", "review_required_for": ["network", "filesystem", "native_solver", "hidden_truth"], "signals": [x["id"] for x in contract["signals"]], "actions": [x["id"] for x in contract["actions"]]},
        "plugins": plugins,
        "validation": {"passed": not errors, "plugin_count": len(plugins), "errors": errors}
    }
    OUT.write_text(json.dumps(output, indent=2, ensure_ascii=False) + "\n")
    print(json.dumps({"output": str(OUT.name), "passed": not errors, "plugin_count": len(plugins), "errors": errors}, ensure_ascii=False))
    return 0 if not errors else 1

if __name__ == "__main__":
    raise SystemExit(main())
