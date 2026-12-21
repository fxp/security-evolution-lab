"""Build a fail-closed evidence manifest for the Archipelago experiments."""
from __future__ import annotations

from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import platform
import sys

HERE = Path(__file__).resolve().parent
HELICS = HERE / "helics-all-environment-results.json"
BLIND = HERE / "cross-environment-multi-model-results.json"
OUT = HERE / "research-evidence-manifest.json"


def read_json(path: Path) -> dict:
    if not path.exists():
        raise SystemExit(f"missing evidence file: {path.name}")
    try:
        value = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise SystemExit(f"invalid JSON in {path.name}: {exc}") from exc
    if not isinstance(value, dict):
        raise SystemExit(f"evidence file must contain an object: {path.name}")
    return value


def require(obj: dict, key: str, label: str = "evidence"):
    if key not in obj:
        raise SystemExit(f"missing {label} field: {key}")
    return obj[key]


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as fh:
        for block in iter(lambda: fh.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def build_manifest() -> dict:
    helics = read_json(HELICS)
    blind = read_json(BLIND)
    if helics.get("status") != "passed" or helics.get("passed") is not True:
        raise SystemExit("HELICS evidence is not passed")
    if blind.get("passed") is not True:
        raise SystemExit("cross-environment blind evidence is not passed")

    total = require(helics, "total", "HELICS")
    rounds = require(helics, "rounds", "HELICS")
    if total != 12000 or not isinstance(rounds, list) or not rounds:
        raise SystemExit("HELICS evidence does not describe the 12,000-environment run")
    if rounds[-1].get("failed") != 0:
        raise SystemExit("the final HELICS round still contains failures")

    repair = rounds[0].get("repair") or {}
    if repair.get("cross_validated") is not True or repair.get("valid_model_count", 0) < 2:
        raise SystemExit("HELICS repair evidence lacks multi-model cross validation")
    consensus = repair.get("consensus")
    models = repair.get("models")
    if not isinstance(consensus, dict) or not isinstance(models, list) or len(models) < 2:
        raise SystemExit("HELICS repair evidence lacks models or consensus policy")

    reports = require(blind, "reports", "blind test")
    unseen = require(blind, "unseen", "blind test")
    unseen_splits = {k: reports[k] for k in sorted(reports) if k.startswith("unseen_")}
    if not unseen_splits or unseen.get("pairs", 0) <= 0:
        raise SystemExit("blind evidence lacks unseen-environment groups")
    for name, report in unseen_splits.items():
        if report.get("public_match") != 1 or report.get("service_effect") != 1:
            raise SystemExit(f"unseen blind group did not pass: {name}")

    return {
        "schema": 1,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "project": "Archipelago security-evolution-lab",
        "inputs": {
            path.name: {"sha256": sha256(path), "bytes": path.stat().st_size}
            for path in (HELICS, BLIND)
        },
        "helics": {
            "status": helics["status"],
            "total": total,
            "rounds": [
                {k: item.get(k) for k in ("round", "policy", "processed", "passed", "failed", "reason_counts")}
                for item in rounds
            ],
            "repair": {
                "models": models,
                "valid_model_count": repair["valid_model_count"],
                "consensus": consensus,
                "cross_validated": repair["cross_validated"],
                "attempts": [
                    {k: attempt.get(k) for k in ("model", "accepted", "elapsed_s", "error", "proposal", "bounded")}
                    for attempt in repair.get("attempts", [])
                ],
            },
        },
        "blind_test": {
            "passed": blind["passed"],
            "proposal_model": blind.get("model"),
            "unseen_pairs": unseen["pairs"],
            "public_match": unseen["public_match"],
            "service_effect": unseen["service_effect"],
            "groups": unseen_splits,
        },
        "verification": {
            "commands": [
                "python3 research_evidence_manifest.py",
                "python3 build.py",
                "node --check panel.js",
                "node cross_env_blind_multi_model.cjs",
            ],
            "python": platform.python_version(),
            "platform": platform.platform(),
        },
        "limitations": [
            "HELICS and blind-test metrics are synthetic simulator evidence.",
            "The cross-environment mechanism proposal is declarative and does not establish real-device security.",
            "openEMS native solving and hardware measurement calibration remain unavailable in this run.",
        ],
    }


def main() -> None:
    manifest = build_manifest()
    OUT.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps({"output": OUT.name, "helics_total": manifest["helics"]["total"], "unseen_pairs": manifest["blind_test"]["unseen_pairs"], "models": len(manifest["helics"]["repair"]["models"])}, ensure_ascii=False))


if __name__ == "__main__":
    main()
