"""Rebuild the six native fixture sets inside the coordinator's admitted lane."""
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
from pathlib import Path

SCHEMA = "sha256:0b12594dfa16eb25f247bcc26661ab67d3c6d5c689782895be7db6a5ce26201a"
BASE = Path(__file__).resolve().parent
EVIDENCE = Path.home() / "Studio-M1a/evidence"
RECORDS = EVIDENCE.parent / "The-Movies-headless-program"
ORIGINS = json.loads((BASE / "origins.json").read_bytes())
SETS = ORIGINS["sets"]
GIT = ["arch", "-arm64", "git", "-c", "gc.auto=0", "-c", "maintenance.auto=0", "--no-optional-locks"]


def sha(data):
    return hashlib.sha256(data).hexdigest()


def git(repo, *args):
    return subprocess.check_output([*GIT, "-C", str(repo), *args])


def original(tag):
    return EVIDENCE / SETS[tag]["historicalLane"] / "generated"


def digest_file(path):
    return sha(path.read_bytes())


def check_binding(root, binding):
    path = root / binding["file"]
    assert path.is_relative_to(root) and ".." not in path.parts
    assert path.stat().st_size == binding["bytes"] and digest_file(path) == binding["sha256"], path


def prepare(destination):
    producers = destination / "producer"
    producers.mkdir()
    for tag, source in SETS.items():
        original_path = original(tag)
        provenance = original_path / "PROVENANCE.json"
        assert digest_file(provenance) == source["originalProvenanceSha256"], provenance
        historical = json.loads(provenance.read_bytes())
        assert historical["engineCommit"] == ORIGINS["engineCommit"]
        for binding in historical["files"]:
            check_binding(original_path, binding)
        folder = producers / tag
        folder.mkdir()
        for name, item in source["files"].items():
            data = git(RECORDS, "show", ORIGINS["recordsCommit"] + ":" + item["path"])
            assert sha(data) == item["sha256"], (tag, name)
            if name in historical["scripts"]:
                assert historical["scripts"][name] == item["sha256"], (tag, name)
            (folder / name).write_bytes(data)
    subprocess.run(["/usr/bin/patch", "-s", "-p1", "-i", str(BASE / "producers.patch")], cwd=producers, check=True)
    for tag, source in SETS.items():
        for name, item in source["files"].items():
            path = producers / tag / name
            assert digest_file(path) == item["stagedSha256"], path
    return producers


def verify(tag, result, engine_sha):
    baseline = json.loads((original(tag) / "PROVENANCE.json").read_bytes())
    capture = json.loads((result / "PROVENANCE.json").read_bytes())
    assert capture["engineCommit"] == engine_sha and capture["kind"] == baseline["kind"], tag
    assert capture.get("protocolVersion", capture.get("protocol")) == 4, tag
    assert capture.get("projectionVersion", capture.get("projection")) == 72, tag
    assert capture["schemaId"] == SCHEMA, tag
    assert capture.get("referenceOnly") == baseline.get("referenceOnly"), tag + " independent controls changed"
    assert set(capture.get("profiles", {})) == set(baseline.get("profiles", {}))
    for key, profile in capture.get("profiles", {}).items():
        historical = baseline["profiles"][key]
        for field in ("stateDigest", "week", "sessionId"):
            assert profile[field] == historical[field], (tag, key, field)
    for name, digest in capture["scripts"].items():
        assert SETS[tag]["files"][name]["stagedSha256"] == digest, (tag, name)
    for binding in capture["files"]:
        check_binding(result, binding)
    changed = {}
    old_by_name = {f["file"]: f for f in baseline["files"] if f["file"].startswith("unity/")}
    current_by_name = {f["file"]: f for f in capture["files"] if f["file"].startswith("unity/")}
    assert old_by_name.keys() == current_by_name.keys(), (tag, "fixture set")
    for name, previous in old_by_name.items():
        current = current_by_name[name]
        if name.endswith(".meta"):
            assert current == previous, (tag, "meta identity")
            continue
        assert current["sha256"] != previous["sha256"], (tag, "fixture did not migrate", name)
        changed[name] = {"historical": previous, "current": current}
        if not name.endswith(".manifest.json"):
            old_frames = json.loads((original(tag) / name).read_bytes())
            new_frames = json.loads((result / name).read_bytes())
            assert new_frames.keys() == old_frames.keys(), (tag, name, "scenarios")
            for key, frame in new_frames.items():
                if "response" in frame:
                    assert frame["response"]["schemaId"] == SCHEMA, (tag, key)
                if "request" in frame:
                    assert frame["request"]["schemaId"] == SCHEMA, (tag, key)
    return {
        "originalProvenanceSha256": SETS[tag]["originalProvenanceSha256"],
        "currentProvenanceSha256": digest_file(result / "PROVENANCE.json"),
        "comparedReferenceStates": list(baseline.get("referenceOnly", {})),
        "originalProfiles": baseline.get("profiles", {}),
        "currentProfiles": capture.get("profiles", {}),
        "files": changed,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path, help="fresh subdirectory of the coordinator's private evidence lane")
    parser.add_argument("--prepare-only", action="store_true", help="verify historical inputs, reconstruct and verify producer sources only")
    args = parser.parse_args()
    assert __debug__, "run with normal assertions enabled"
    os.umask(0o077)
    dest = args.destination.resolve()
    assert EVIDENCE.resolve() in dest.parents
    dest.mkdir()
    producers = prepare(dest)
    if args.prepare_only:
        print("Verified six source sets and their historical files.")
        return
    engine = Path(os.environ["engine"]).resolve()
    engine_sha = os.environ["M51_ENGINE_SHA"]
    assert re.fullmatch("[a-f0-9]{40}", engine_sha) and engine_sha != ORIGINS["engineCommit"]
    assert git(engine, "rev-parse", "HEAD").decode().strip() == engine_sha
    git(engine, "merge-base", "--is-ancestor", ORIGINS["engineCommit"], engine_sha)
    assert not git(engine, "status", "--porcelain")
    manifest = json.loads((engine / "generated/unity/project-studio-bridge.contract-manifest.json").read_bytes())
    assert (manifest["protocolVersion"], manifest["projectionVersion"], manifest["schemaId"]) == (4, 72, SCHEMA)
    assert (EVIDENCE.parent / "HEAVY-LANE-LOCK").is_file()
    node = shutil.which("node")
    assert subprocess.check_output([node, "-p", 'process.version+" "+process.arch']).strip() == b"v20.20.2 arm64"
    env = {**os.environ, "M51_M5_ORIGINAL": str(original("m5")), "M51_M5_LAB_ORIGINAL": str(original("m5-lab"))}
    receipt = {}
    for tag in SETS:
        output = dest / tag
        command = [node, str(producers / tag / "generate.mjs"), str(engine), str(output)]
        if tag == "m4-extra":
            command.extend([str(original("m4")), str(dest / "m4")])
        if tag == "m5-lab":
            command.append(str(original("m5")))
        if tag in ("m4", "m5"):
            command.append(str(RECORDS))
        log = dest / (tag + ".log")
        print("Running " + tag + " (" + str(log) + ")", flush=True)
        with log.open("xb") as stream:
            subprocess.run(command, env=env, cwd=dest, check=True, stdout=stream, stderr=subprocess.STDOUT)
        receipt[tag] = verify(tag, output, engine_sha)
        (output / "MIGRATION.json").write_text(json.dumps(receipt[tag], indent=2) + "\n")
    stage = dest / "unity"
    stage.mkdir()
    for tag, item in receipt.items():
        for name in item["files"]:
            source = dest / tag / name
            target = stage / Path(name).relative_to("unity")
            target.parent.mkdir(parents=True, exist_ok=True)
            assert not target.exists(), target
            shutil.copyfile(source, target)
    summary = dict(engineCommit=engine_sha, protocol=4, projection=72, schemaId=SCHEMA,
                   recordsSourceCommit=ORIGINS["recordsCommit"], originalEngine=ORIGINS["engineCommit"], sets=receipt)
    (dest / "MIGRATION.json").write_text(json.dumps(summary, indent=2) + "\n")
    print("Staged " + str(sum(len(s["files"]) for s in receipt.values())) + " fixture files in " + str(stage))


if __name__ == "__main__":
    main()
