"""Verify the working or active campaign against an independent P18 control, including every Television work, agreement, receipt, cash ledger row and the full state digest."""
import argparse
import base64
import gzip
import hashlib
import io
import json
from pathlib import Path

MAX_BYTES = 64 * 1024 * 1024
sha = lambda data: hashlib.sha256(data).hexdigest()


def read_limited(path):
    with path.open("rb") as source:
        data = source.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise ValueError("File exceeds the bounded financial fixture reader size")
    return data


def unpack(cell):
    if isinstance(cell, str):
        return cell.encode("utf-8")
    size = cell["decodedBytes"]
    if cell["codec"] != "gzip-base64/v1" or not 0 < size <= MAX_BYTES:
        raise ValueError("Unknown or oversized checkpoint")
    packed = base64.b64decode(cell["data"], validate=True)
    with gzip.GzipFile(fileobj=io.BytesIO(packed)) as stream:
        plain = stream.read(size + 1)
    if len(plain) != size or sha(plain) != cell["sha256"]:
        raise ValueError("Checkpoint size or hash mismatch")
    return plain


def exactly_one(rows):
    (row,) = rows
    return row


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("provenance", type=Path)
parser.add_argument("library", type=Path)
parser.add_argument("--reference", required=True)
parser.add_argument("--slot", choices=["working", "active"], default="working")
args = parser.parse_args()
if not __debug__:
    raise RuntimeError("Run with normal Python assertions enabled")
p = json.loads(read_limited(args.provenance))
assert p["kind"] == "m5-television-producer/v1"
assert p["engineCommit"] == "18c3e8cfe11d0e294bef5e64aff362907ec2c627"
expected = p["referenceOnly"][args.reference]
library_bytes = read_limited(args.library)
library = json.loads(library_bytes)
assert library["libraryVersion"] in (1, 2)
if args.slot == "active":
    row = exactly_one(r for r in library["records"] if r["id"] == library["activeCampaignId"])
    checkpoint_bytes = unpack(row["checkpointJson"])
else:
    checkpoint_bytes = unpack(library["workingCheckpointJson"])
checkpoint = json.loads(checkpoint_bytes)
save_bytes = checkpoint["currentSaveJson"].encode()
save = json.loads(save_bytes)
assert save["saveVersion"] == p["liveSaveVersion"]
w = save["state"]
assert w["hollywood"]["playerStudioId"] == p["player"]
tv = w.get("television") or {}
facts = {k: tv.get(k, []) for k in ("series", "seasons", "agreements", "receipts")}
facts.update(week=w["market"]["tick"], cash=w["studio"]["cash"], stateDigest=sha(save_bytes),
             financeRows=[r for r in w["ledger"] if r["kind"].startswith("tv")])
assert checkpoint["currentStateDigest"] == facts["stateDigest"]
assert set(facts) == set(expected)
for key, value in facts.items():
    assert value == expected[key], "Native checkpoint differs from P18 engine control at " + key
print(json.dumps({"slot": args.slot, "reference": args.reference, "librarySHA256": sha(library_bytes),
                  "checkpointSHA256": sha(checkpoint_bytes), "stateDigest": facts["stateDigest"],
                  "referenceStateDigest": expected["stateDigest"], "stateDigestMatch": True, "week": facts["week"],
                  "cash": facts["cash"], "series": facts["series"],
                  "seasons": [{k: r.get(k) for k in ("seasonId", "seriesId", "agreementId", "status", "commitWeek",
                                "dueWeek", "finalWeek", "work", "cancellation")} for r in facts["seasons"]],
                  "agreements": facts["agreements"], "receipts": facts["receipts"], "financeRows": facts["financeRows"]},
                 indent=2))
