#!/usr/local/bin/python3
"""Stage one private M1b lane from the verified native-r4 wrapper. Never launch it."""
import argparse
import ast
import hashlib
import json
import os
from pathlib import Path
import re
import shlex
import subprocess

EVIDENCE = Path(__file__).resolve().parent.parent
TEMPLATE = EVIDENCE / "native-r4"
ENGINE = EVIDENCE.parent / "The Movies - Unity Production Convergence 80H"
PROJECT = EVIDENCE.parent / "Project Studio - Unity Production Convergence 80H"
GIT = ["/Library/Developer/CommandLineTools/usr/bin/git", "-c", "gc.auto=0",
       "-c", "maintenance.auto=0", "--no-optional-locks"]


def template(name):
    return (TEMPLATE / name).read_text()


def replace_once(source, old, new):
    if source.count(old) != 1:
        raise ValueError(f"native-r4 template drift: {old!r}")
    return source.replace(old, new)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("lane", help="fresh basename under ~/Studio-M1a/evidence")
    parser.add_argument("unity_sha", help="full 40-character Unity commit ID")
    parser.add_argument("payload", type=Path, help="local Bash script, copied and SHA-256 pinned")
    parser.add_argument("engine_sha", help="full committed engine SHA admitted for this lane")
    args = parser.parse_args()
    if not re.fullmatch(r"[a-f0-9]{40}", args.engine_sha) or subprocess.check_output(
        GIT + ["-C", str(ENGINE), "rev-parse", "HEAD"], text=True).strip() != args.engine_sha:
        parser.error("expected the exact checked-out engine commit")

    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]*", args.lane):
        parser.error("expected a lane basename")
    if not re.fullmatch(r"[a-f0-9]{40}", args.unity_sha):
        parser.error("expected a full lowercase Unity SHA")
    if not args.payload.is_file():
        parser.error("expected a regular payload script")
    commit = subprocess.check_output(
        GIT + ["-C", str(PROJECT), "rev-parse", "--verify", args.unity_sha + "^{commit}"], text=True
    ).strip()
    if commit != args.unity_sha:
        parser.error("expected a local commit object")
    os.umask(0o077)
    lane = EVIDENCE / args.lane
    selection = json.loads(template("SELECTION.json"))
    selection.update(head=args.unity_sha, sourceManifestEntries=0, engineHead=args.engine_sha, purpose="M8 exact pair single-lane payload")
    editor = selection["editor"]
    launch = replace_once(template("launch.sh"), 'editor="$1"', f'editor={shlex.quote(editor)}')
    launch = replace_once(launch, 'jq --arg editor', '''(cd "$run" && shasum -a 256 -c STAGED-SHA256SUMS)
(set -C; : > "$run/ADMISSION-STARTED")
jq --arg editor''')
    launch = replace_once(launch, "4c4167671360fdfa13bad06594e64be075dfa2b8", args.unity_sha)
    # The verified editor is fixed. The binder still binds the actual current checkout at launch.
    launch = replace_once(launch, 'jq --arg editor "$editor" \'.editor = $editor\' "$run/SELECTION.json" > "$run/SELECTION.tmp"\nmv "$run/SELECTION.tmp" "$run/SELECTION.json"', 'cp "$run/SELECTION-TEMPLATE.json" "$run/SELECTION.json"')

    preflight = replace_once(template("equipment-run-preflight-r3.py"),
                             f"A = Path('{TEMPLATE}')", "A = Path(__file__).resolve().parent")
    preflight = replace_once(preflight, "    if name == 'node' and", r"""    if name == 'Project Studio - Unity Visual Spike' or name in {'npm run play', 'npm run studio'}:
        return True
    if name in {'sh', 'bash', 'zsh'} and re.search(r'(?:^|[ /])PLAY_PROJECT_STUDIO\.command(?:\s|$)', arguments):
        return True
    if name == 'node' and re.search(r'(?:dist/studio/(?:studio|engine)\.mjs|bridge/(?:supervisor/cli|server)\.ts)(?:\s|$)', arguments):
        return True
    if name == 'node' and""")
    preflight = replace_once(preflight, "runner, receipt = map(Path, sys.argv[1:])", """runner, receipt = map(Path, sys.argv[1:3])
    mode = sys.argv[3] if len(sys.argv) == 4 else 'before-lock'
    assert mode in {'before-lock', 'under-lock', 'postflight'}""")
    preflight = replace_once(preflight, "    assert not lock.exists() and not lock.is_symlink()", r"""    legacy = Path.home()/'studio-scratch'/'HEAVY-LANE-LOCK'
    editor_lock = A.parents[1]/'Project Studio - Unity Production Convergence 80H'/'Temp'/'UnityLockfile'
    for path in (legacy, editor_lock):
        assert not path.exists() and not path.is_symlink(), f'conflicting lock: {path}'
    assert not lock.is_symlink()
    if mode == 'before-lock':
        assert not lock.exists()
    else:
        marker = re.escape('lane-run ' + str(A/'lane.log') + ' token=')
        assert lock.is_file() and lock.stat().st_nlink == 1 and re.fullmatch(marker + r'[0-9a-fA-F-]{36}\n', lock.read_text()), 'lane ownership lost'""")
    preflight = replace_once(preflight, "allowed = free >= 3670016",
                             "allowed = free >= (3145728 if mode == 'postflight' else 3670016)")
    preflight = replace_once(preflight, "laneAbsent=True", "mode=mode, laneAbsent=(mode == 'before-lock')")
    preflight = replace_once(preflight, " Path(__file__)]", " runner.parent/'payload.sh', runner.parent/'STAGED-SHA256SUMS', Path(__file__)]")

    wrapper = replace_once(template("lane-run-r8.sh"),
        """  n=$((n+1))
  [ "$n" -le 360 ] || { log 'STOP: lane stayed locked 2 h'; exit 3; }
  sleep 20""", """  log 'STOP: competing lock won admission'; exit 3""")
    wrapper = replace_once(wrapper, """while [ -n "$(heavy)" ]; do
  n=$((n+1)); [ "$n" -le 120 ] || { log 'STOP: vitest or tsc still runs after 60 min'; exit 3; }
  sleep 30
done""", """[ -z "$(heavy)" ] || { log 'STOP: competing vitest or tsc'; exit 3; }""")

    run = template("run.sh").split("snapshot() {", 1)[0] + r'''snapshot() {
    local repo index failed=0
    for repo in "$engine" "$project" "$records"; do
        printf '%s\n' "$repo"
        g -C "$repo" rev-parse HEAD || failed=1
        g -C "$repo" status --porcelain || failed=1
        index="$(g -C "$repo" rev-parse --path-format=absolute --git-path index)" && shasum -a 256 "$index" || failed=1
        if [ -f "$repo/HANDOFF.md" ]; then shasum -a 256 "$repo/HANDOFF.md" || failed=1; fi
    done
    return "$failed"
}
integrity() {
    local repo status head failed=0
    (cd "$run" && shasum -a 256 -c STAGED-SHA256SUMS) || failed=1
    (cd "$run" && shasum -a 256 -c BOUND-SHA256SUMS) || failed=1
    (cd "$project" && "$run/verify-source.sh" "$run") || failed=1
    head="$(g -C "$engine" rev-parse HEAD)" && [ "$head" = '@ENGINE@' ] || failed=1
    head="$(g -C "$project" rev-parse HEAD)" && [ "$head" = '@UNITY@' ] || failed=1
    for repo in "$engine" "$project" "$records"; do
        status="$(g -C "$repo" status --porcelain)" && [ -z "$status" ] || failed=1
    done
    return "$failed"
}
finalize() {
    local result=$? checks=0
    trap - EXIT
    set +e
    snapshot > "$run/freeze-after.txt" || checks=1
    cmp "$run/freeze-before.txt" "$run/freeze-after.txt" || checks=1
    integrity || checks=1
    /usr/local/bin/python3 -I -B "$run/equipment-run-preflight-r3.py" "$run/run.sh" "$run/postflight.LOCAL.json" postflight || checks=1
    printf 'payload=%s wrapper=%s postflight=%s\n' "${payload_rc:-not-started}" "$result" "$checks" > "$run/outcome.txt"
    if [ "$result" -ne 0 ]; then exit "$result"; fi
    exit "$checks"
}
cd "$project"
snapshot > "$run/freeze-before.txt"
trap finalize EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM
integrity
export PATH="$HOME/.nvm/versions/node/v20.20.2/bin:$PATH"
[ "$(node -p 'process.version + " " + process.arch')" = "v20.20.2 arm64" ]
export project engine records editor run
/usr/local/bin/python3 -I -B "$run/equipment-run-preflight-r3.py" "$run/run.sh" "$run/admission.LOCAL.json" under-lock
payload_rc=0
/bin/bash "$run/payload.sh" || payload_rc=$?
exit "$payload_rc"
'''
    run = run.replace("@ENGINE@", args.engine_sha).replace("@UNITY@", args.unity_sha)
    launch = replace_once(launch, 'date -Iseconds > "$run/launch-at.txt"', '''(cd "$run" && shasum -a 256 SELECTION.json SOURCE-MANIFEST.json > BOUND-SHA256SUMS)
date -Iseconds > "$run/launch-at.txt"''')
    files = {"launch.sh": launch.encode(), "run.sh": run.encode(), "payload.sh": args.payload.read_bytes(),
             "bind.py": (TEMPLATE/"bind.py").read_bytes(), "verify-source.sh": (TEMPLATE/"verify-source.sh").read_bytes(),
             "lane-run-r8.sh": wrapper.encode(), "equipment-run-preflight-r3.py": preflight.encode(),
             "SELECTION-TEMPLATE.json": (json.dumps(selection, indent=2) + "\n").encode()}
    for name, data in files.items():
        if name.endswith(".sh"):
            subprocess.run(["/bin/bash", "-n"], input=data, check=True)
        elif name.endswith(".py"):
            ast.parse(data, filename=name)
    lane.mkdir(mode=0o700)
    for name, data in files.items():
        target = lane / name
        target.write_bytes(data)
        target.chmod(0o700 if name.endswith(".sh") else 0o600)
    (lane / "STAGED-SHA256SUMS").write_text("".join(
        f"{hashlib.sha256(data).hexdigest()}  {name}\n" for name, data in files.items()))
    print(f"Staged {lane}\nAuthorized launcher: /usr/bin/arch -arm64 /bin/bash {shlex.quote(str(lane/'launch.sh'))}")


if __name__ == "__main__":
    main()
