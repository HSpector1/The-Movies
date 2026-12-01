"""Describe every file and symlink in the installed Unity application bundle."""
from pathlib import Path
import hashlib
import json
import os
import stat
import sys

root = Path(sys.argv[1]).resolve(strict=True)
entries = {}
for path in sorted(root.rglob('*')):
    name = path.relative_to(root).as_posix()
    mode = path.lstat().st_mode
    if stat.S_ISLNK(mode):
        entries[name] = {'target': os.readlink(path)}
    elif stat.S_ISREG(mode):
        with path.open('rb') as reader:
            hasher = hashlib.sha256()
            for chunk in iter(lambda: reader.read(1024 * 1024), b''):
                hasher.update(chunk)
            digest = hasher.hexdigest()
        entries[name] = {'sha256': digest, 'mode': stat.S_IMODE(mode)}
print(json.dumps(entries, indent=2, sort_keys=True))
