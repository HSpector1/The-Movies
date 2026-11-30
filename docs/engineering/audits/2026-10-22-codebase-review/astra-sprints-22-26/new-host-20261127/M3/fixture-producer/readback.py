"""Read a frozen M3 working or named checkpoint and compare public closing facts to the producer."""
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
        raise ValueError("File exceeds the bounded R04 reader size")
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
parser.add_argument("--bid-week", type=int, choices=[163, 164], default=164)
parser.add_argument("--slot", choices=["working", "active"], default="working")
parser.add_argument("--require-state-digest", action="store_true")
args = parser.parse_args()
if not __debug__:
    raise RuntimeError("Run with normal Python assertions enabled")
provenance = json.loads(read_limited(args.provenance))
assert provenance["engineCommit"] == "18c3e8cfe11d0e294bef5e64aff362907ec2c627"
expected = provenance["referenceOnly"]["week" + str(args.bid_week)]
library_bytes = read_limited(args.library)
library = json.loads(library_bytes)
assert library["libraryVersion"] in (1, 2)
if args.slot == "active":
    record = exactly_one(row for row in library["records"] if row["id"] == library["activeCampaignId"])
    checkpoint_bytes = unpack(record["checkpointJson"])
else:
    checkpoint_bytes = unpack(library["workingCheckpointJson"])
checkpoint = json.loads(checkpoint_bytes)
save_bytes = checkpoint["currentSaveJson"].encode()
save = json.loads(save_bytes)
assert save["saveVersion"] == provenance["liveSaveVersion"]
world = save["state"]
player_id = world["hollywood"]["playerStudioId"]
assert player_id == provenance["player"]
e = exactly_one(row for row in world["rights"]["estates"] if row["estateId"] == expected["estateId"])
lot = exactly_one(row for row in e["lots"] if row["lotId"] == expected["lotId"])
bid = exactly_one(row for row in e["bids"] if row["lotId"] == lot["lotId"] and row["bidderId"] == player_id)
sale = exactly_one(row for row in world["rights"]["transactions"] if row["id"] == lot["transactionId"])
assert sale["kind"] == "estateSale" and sale["estateId"] == e["estateId"]
assert lot["winningBidId"] == bid["id"]
paid_to = exactly_one(row for row in world["hollywood"]["identities"] if row["studioId"] == sale["payerId"])
claims = {}
for row in world["studioClosure"]["claims"]:
    if row["closureId"] == e["closureId"]:
        group = claims.setdefault(row["kind"], {"kind": row["kind"], "count": 0, "paid": 0, "unpaid": 0})
        group["count"] += 1
        group["paid"] += row["paid"]
        group["unpaid"] += row["unpaid"]
facts = {
    "week": world["market"]["tick"], "estateId": e["estateId"], "lotId": lot["lotId"],
    "closureId": e["closureId"], "closedWeek": e["closedWeek"], "lotStatus": lot["status"],
    "ownBid": {"bidId": bid["id"], **{k: bid[k] for k in ("amount", "week", "status", "disqualification")}},
    "sale": {"amount": sale["amount"], "buyerId": sale["payerId"], "buyerName": paid_to["name"]},
    "transactionId": sale["id"], "archivedLots": [l["lotId"] for l in e["lots"] if l["status"] == "archived"],
    "claims": list(claims.values()),
}
for key, value in facts.items():
    assert value == expected[key], "Settlement differs from producer at " + key
state_digest = sha(save_bytes)
digest_match = state_digest == expected["stateDigest"]
if args.require_state_digest:
    assert digest_match, "Full game-state digest differs from producer"
print(json.dumps({"slot": args.slot, "librarySha256": sha(library_bytes), "checkpointSha256": sha(checkpoint_bytes),
                  "stateDigest": state_digest, "referenceStateDigest": expected["stateDigest"],
                  "stateDigestMatch": digest_match, "settlementMatch": True, "observed": facts}, indent=2))
