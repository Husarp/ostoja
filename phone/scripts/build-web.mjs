// The web part of the phone app: the app that tools/build-round10-app.py builds, without its review page, plus web/.
//   node scripts/build-web.mjs [folder]        (default dist-web)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { appVersion, root } from './config.mjs';
import { checkWebView } from './webview-compat.mjs';

const project = path.dirname(root);
export const python = process.env.OSTOJA_PYTHON || (fs.existsSync('/tmp/ostoja-venv/bin/python') ? '/tmp/ostoja-venv/bin/python' : 'python3');
const nameOk = /^[A-Za-z0-9_][A-Za-z0-9_.@-]*$/;

function once(text, from, to, what) {
  const parts = text.split(from);
  if (parts.length !== 2) throw new Error(`${what}: expected exactly once, found ${parts.length - 1} times`);
  return parts.join(to);
}

export async function buildWeb(folder = 'dist-web') {
  const out = path.resolve(root, folder);
  const inside = (parent, file) => file === parent || file.startsWith(parent + path.sep);
  for (const kept of ['src', 'design', 'tools', 'phone/web', 'phone/scripts', 'phone/android', 'phone/core']) {
    if (inside(path.join(project, kept), out) || inside(out, path.join(project, kept))) throw new Error(`Build folder overlaps ${kept}: ${out}`);
  }
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  const run = spawnSync(python, [path.join(project, 'tools', 'build-round10-app.py')], { cwd: project, stdio: 'inherit', env: { ...process.env, OUT: out, APP_ONLY: '1' } });
  if (run.error || run.status !== 0) throw run.error || new Error('The app build failed (tools/build-round10-app.py)');

  // Only for the review page: the page itself, its starter and the room server inside the page.
  for (const file of ['index.html', 'page.js']) fs.rmSync(path.join(out, file), { force: true });
  const appFile = path.join(out, 'app.js');
  let app = fs.readFileSync(appFile, 'utf8');
  const relay = fs.readFileSync(path.join(project, 'tools', 'page-relay.js'), 'utf8');
  if (app.includes(relay)) app = once(app, relay, '', 'page-relay.js in app.js');
  if (/OstojaRelay\s*=|dk-option|data-actions/.test(app)) throw new Error('app.js still holds a part of the review page');
  fs.writeFileSync(appFile, app);

  // Only the button look the app starts with; the others wait for a choice on the review page.
  const skins = path.join(out, 'skins');
  if (fs.existsSync(skins)) {
    const own = app.match(/\bskin: '([^']*)'/)?.[1];
    if (own === undefined) throw new Error("Cannot find the app's own button look (skin: '…') in src/ui/app.js");
    for (const name of fs.readdirSync(skins)) if (name.replace(/\.css$/, '') !== `skin-${own}`) fs.rmSync(path.join(skins, name), { recursive: true });
    if (own && !fs.existsSync(path.join(skins, `skin-${own}.css`))) throw new Error(`Missing the app's button look skins/skin-${own}.css`);
  }

  for (const file of fs.readdirSync(path.join(root, 'web'))) {
    if (fs.existsSync(path.join(out, file))) throw new Error(`web/${file} would replace a file of the app`);
    fs.copyFileSync(path.join(root, 'web', file), path.join(out, file));
  }
  const version = appVersion();
  const releases = JSON.parse(fs.readFileSync(path.join(root, 'whatsnew.json'), 'utf8')), { notes = [], en = notes } = releases.find(r => r.version === version) ?? {}, news = { pl: notes, en };      // notes: Polish, en: the same lines in English
  fs.writeFileSync(path.join(out, 'version.js'), `window.BUNDLE = ${JSON.stringify({ version, news, releases })};\n`);

  await checkWebView(out, { compile: true });
  checkParts(fs.readdirSync(out).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(path.join(out, f), 'utf8')).join('\n'));
  checkFiles(out);
  return out;
}

// Every part of the app that is used must be in the bundle: a source file missing from the list in build-round10-app.py builds fine, but the app does not start.
export function checkParts(code) {
  const used = new Set([...code.matchAll(/\b(?:root|globalThis|window)\.(Ostoja[A-Z]\w*|OSTOJA_\w+)(?!\w|\?\.|\s*=[^=])/g)].map(m => m[1]));
  const missing = [...used].filter(name => !new RegExp(`\\b${name}\\s*=[^=]`).test(code));
  if (missing.length) throw new Error(`The app uses parts that are not in it: ${missing.join(', ')} (source files listed in tools/build-round10-app.py)`);
}

// Every file the page names must be there, and nothing may point out of the app (it works without the net).
function checkFiles(out) {
  const missing = [];
  let files = 0, bytes = 0;
  const walk = dir => {
    for (const entry of fs.readdirSync(path.join(out, dir), { withFileTypes: true })) {
      const relative = path.posix.join(dir, entry.name);
      if (!nameOk.test(entry.name) || relative.length > 200) throw new Error(`Invalid file name for updates: ${relative}`);
      if (entry.isDirectory()) { walk(relative); continue; }
      files++; bytes += fs.statSync(path.join(out, relative)).size;
      if (!entry.name.endsWith('.css')) continue;
      for (const [, url] of fs.readFileSync(path.join(out, relative), 'utf8').matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
        if (/^(?:data:|#|%23)/.test(url)) continue;
        if (/^(?:[a-z]+:)?\/\//i.test(url)) throw new Error(`${relative} loads from the net: ${url}`);
        if (!fs.existsSync(path.join(out, dir, decodeURIComponent(url.split(/[?#]/)[0])))) missing.push(`${relative}: ${url}`);
      }
    }
  };
  walk('');
  if (missing.length) throw new Error(`Missing files:\n${[...new Set(missing)].join('\n')}`);
  console.log(`Web part: ${files} files, ${(bytes / 1e6).toFixed(1)} MB in ${path.relative(root, out) || out}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length > 3) throw new Error('Usage: node scripts/build-web.mjs [folder]');
  await buildWeb(process.argv[2]);
}
