"""Align cross-host paths only; compare unmodified names, outcomes, timing and error messages."""
from pathlib import Path
import json,sys,re,subprocess
lane, engine, sprint27, sprint26 = map(Path,sys.argv[1:])
compare=sprint27.parent/'compare-full.py'
code=compare.read_text()
prefix="PREFIX = re.compile("
mark=code.index(prefix); rowend=code.index('\n',mark)
extra = '\nPREFIX = re.compile("(?:" + PREFIX.pattern + ")|" + re.escape(' + repr(str(engine) + '/') + '))'
code = code[:rowend] + extra + code[rowend:]
compile(code, str(compare), 'exec')
adapter=lane/'compare-local-paths.py';adapter.write_text(code)
for tag,path in [('SPRINT27',sprint27),('SPRINT26',sprint26)]:
 with (lane/f'CLASSIFIED-{tag}.txt').open('w') as report:
  subprocess.run([sys.executable,'-I',str(adapter),str(lane/'bridge-tests.json'),str(path)],check=True,stdout=report)
