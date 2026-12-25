"""Prints every file of the project that the app build reads (sources, pictures, fonts), one per line.
The repo holds exactly these files of design/ and none of the drafts:
  python3 phone/scripts/needed.py | git add -f --pathspec-from-file=-
scripts/android.mjs compares the list with the repo before a release."""
import contextlib, os, runpy, sys, tempfile
ROOT = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')) + '/'
seen, outside = set(), set()
def hook(event, args):
    if event not in ('open', 'shutil.copyfile') or not args or not isinstance(args[0], (str, os.PathLike)): return
    path = os.path.realpath(os.fspath(args[0]))
    if not os.path.isfile(path): return
    if path.startswith(ROOT) and '__pycache__' not in path: seen.add(path[len(ROOT):])
    elif path.startswith(os.path.expanduser('~/code/')): outside.add(path)
with tempfile.TemporaryDirectory() as out, contextlib.redirect_stdout(sys.stderr):
    os.environ.update(OUT=out, APP_ONLY='1'); sys.dont_write_bytecode = True; sys.path.insert(0, ROOT + 'tools'); script = ROOT + 'tools/build-round10-app.py'; sys.argv = [script]; sys.addaudithook(hook)
    try: runpy.run_path(script, run_name='__main__')
    except SystemExit as e:
        if e.code: raise
seen.add('tools/page-relay.js')      # phone/scripts/build-web.mjs cuts it out of app.js
print('\n'.join(sorted(seen)))
for path in sorted(outside): print('outside the project:', path, file=sys.stderr)
