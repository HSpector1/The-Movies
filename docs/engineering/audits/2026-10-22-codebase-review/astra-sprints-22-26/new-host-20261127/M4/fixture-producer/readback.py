"""Read a frozen M4 working or named checkpoint and compare its financial transactions and game-state digest to a producer reference."""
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
parser.add_argument("--reference", required=True,
                    choices=["warning", "quoted", "quoted135", "shortcut", "industry", "paid", "partial",
                             "expired", "acquired", "acquired163"])
parser.add_argument("--slot", choices=["working", "active"], default="working")
args = parser.parse_args()
if not __debug__:
    raise RuntimeError("Run with normal Python assertions enabled")
provenance = json.loads(read_limited(args.provenance))
assert provenance["kind"] == "m4-financial-producer/v1"
assert provenance["engineCommit"] == "18c3e8cfe11d0e294bef5e64aff362907ec2c627"
expected = provenance["referenceOnly"][args.reference]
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
player = world["hollywood"]["playerStudioId"]
assert player == provenance["player"]
reports = [r for r in world["rights"]["diligence"] if r["recipientId"] == player]
acquisitions = [r for r in world["rights"]["absorptions"] if r["buyerId"] == player]
close_fields = ("id", "week", "buyerId", "targetId", "disclosureId", "quotedAtWeek", "quoteAgePolicyVersion",
                "consideration", "cashBeforeExits", "exitCharges", "postExitCash", "outlay", "contracts",
                "facilities", "titleEventIds")
titles = {event_id for close in acquisitions for event_id in close["titleEventIds"]}
money_kinds = {"loanPrincipal", "loanInstallment", "dueDiligenceFee", "acquisitionOutlay"}
facts = {
    "week": world["market"]["tick"], "cash": world["studio"]["cash"], "stateDigest": sha(save_bytes),
    "loans": [r for r in world["corporateCondition"]["loans"] if r["studioId"] == player],
    "reports": [{k: v for k, v in row.items() if k != "body"} for row in reports],
    "findings": [row["body"] for row in reports],
    "acquisitions": [{k: row[k] for k in close_fields} for row in acquisitions],
    "transferredTitles": [row for row in world["rights"]["titleEvents"] if row["id"] in titles],
    "financeRows": [row for row in world["ledger"] if row["kind"] in money_kinds],
    "targetCashAfterClose": [exactly_one(b for b in world["hollywood"]["businesses"]
                                        if b["studioId"] == a["targetId"])["account"]["cash"] for a in acquisitions],
}
assert checkpoint["currentStateDigest"] == facts["stateDigest"]
assert set(facts) == set(expected)
for key, value in facts.items():
    assert value == expected[key], "Native save differs from producer at " + key
# Compare complete saved findings, transferred title events and linked contracts above. Output only
# narrow receipt / settlement facts so a published readback does not contain the paid report body.
print(json.dumps({
    "slot": args.slot, "reference": args.reference, "librarySha256": sha(library_bytes),
    "checkpointSha256": sha(checkpoint_bytes), "stateDigest": facts["stateDigest"],
    "referenceStateDigest": expected["stateDigest"], "stateDigestMatch": True,
    "week": facts["week"], "cash": facts["cash"], "loans": facts["loans"], "paidReceipts": facts["reports"],
    "absorptions": facts["acquisitions"], "verifiedTransferredTitleCount": len(facts["transferredTitles"]),
    "targetCashAfterClose": facts["targetCashAfterClose"], "financeRows": facts["financeRows"],
    "verifiedPaidFindingsCount": len(facts["findings"]),
}, indent=2))
