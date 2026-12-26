import fs from 'node:fs';
import path from 'node:path';
import { config, root, resolvePath, appVersion } from './config.mjs';
import {
  versionPattern, buildWeb, inventory, ensureKeys, deltaFiles, releaseNotes, stageRelease, writeSignedManifest,
} from './bundle.mjs';
import { assertMatchingWeb, readSignedManifest, stagedApkWeb } from './consistency.mjs';

const args = process.argv.slice(2);
const version = args.shift();
const usage = 'Usage: npm run ota:bundle -- <version> --kind fix|feature [--baseline | --apk-only] [--message "text"] [--min-shell N] [--block 1.0.1,...]';
try {
  if (!versionPattern.test(version || '')) throw new Error(usage);
  const opts = {};
  const switches = ['--baseline', '--apk-only'];
  const known = ['--kind', '--message', '--min-shell', '--block', ...switches];
  while (args.length) {
    const name = args.shift();
    if (!known.includes(name) || name in opts) throw new Error(usage);
    if (!switches.includes(name) && (!args.length || known.includes(args[0]))) throw new Error(usage);
    opts[name] = switches.includes(name) ? true : args.shift();
  }
  const kind = opts['--kind'];
  if (!['fix', 'feature'].includes(kind)) throw new Error(usage);
  const message = opts['--message'] ?? releaseNotes(version);
  if (!message.trim()) throw new Error(`No release notes for ${version}. Add them to whatsnew.json or supply --message.`);
  if (message.length > 10000) throw new Error('Message too long');
  const publishBaseline = opts['--baseline'];
  const apkOnly = opts['--apk-only'];
  if (publishBaseline && apkOnly) throw new Error(usage);
  const { baselineVersion, baselineMinShellApi } = config.bundle;
  const minShellApi = Number(opts['--min-shell'] ?? (publishBaseline ? baselineMinShellApi : config.build.minShellApi));
  if (!Number.isInteger(minShellApi) || minShellApi < 1 || minShellApi > 2147483647) throw new Error('Invalid --min-shell');
  const blocked = opts['--block'] ? opts['--block'].split(',') : [];
  if (blocked.length > 1000 || blocked.some(value => !versionPattern.test(value))) throw new Error('Invalid blocked version');
  if (blocked.includes(version)) throw new Error('A release cannot block itself');

  const current = appVersion();
  if (version !== current) throw new Error(`Bundle version must match package.json (${current})`);
  const output = path.join(root, 'dist', version);
  if (fs.existsSync(output)) throw new Error('Release already exists; remove it explicitly or choose a fresh version');
  const baselineParts = baselineVersion.split('.').map(Number);
  const comparison = version.split('.').map(Number).reduce(
    (order, part, index) => order || Math.sign(part - baselineParts[index]), 0);
  if (publishBaseline) {
    if (comparison !== 0 || minShellApi !== baselineMinShellApi) throw new Error('--baseline requires the configured baseline version and shell API');
  } else if (comparison <= 0) throw new Error('Release must exceed embedded version');
  const baseline = resolvePath(config.bundle.baselineDir);
  if (!fs.existsSync(baseline)) throw new Error('Freeze and archive the first APK baseline before preparing an OTA release');

  const signingKey = ensureKeys();
  const apks = stagedApkWeb().filter(entry => entry.manifest.version === version);
  if (apkOnly) {
    const shell = readSignedManifest(path.join(root, 'dist', `shell-${config.build.versionCode}`, config.artifacts.shellManifest));
    if (!apks.length || shell.embeddedWebVersion !== version || shell.shellApi !== minShellApi ||
        apks.some(({ manifest }) => manifest.minShellApi !== minShellApi)) {
      throw new Error('An APK-only update must require the new shell API and have a matching signed APK.');
    }
  }
  const releasedAt = apks[0]?.manifest.releasedAt || Date.now();
  let work;
  try {
    // Seeding the channel signs the contents of the first APK as they were frozen.
    if (!publishBaseline && !apkOnly) {
      const workRoot = path.join(root, '.local', 'release-web');
      fs.mkdirSync(workRoot, { recursive: true });
      work = fs.mkdtempSync(path.join(workRoot, `${version}-`));
      buildWeb(work, version);
    }
    const source = work ?? baseline;
    const files = apkOnly ? apks[0].manifest.files : inventory(source);
    const manifest = { schema: 1, version, minShellApi, releasedAt, expiresAt: releasedAt + 365 * 86400000,
      kind, message, blocked, files };
    for (const { apk, manifest: baked } of apks) assertMatchingWeb(baked, manifest, apk);

    // Every supported APK must have access to any files that differ from its own built-in version.
    const baselineRoot = path.dirname(baseline);
    const assets = new Map();
    if (!apkOnly) {
      const baselines = [publishBaseline ? files : inventory(baseline)];
      for (const entry of fs.readdirSync(baselineRoot, { withFileTypes: true })) {
        if (!entry.isDirectory() || entry.name === path.basename(baseline) || !versionPattern.test(entry.name)) continue;
        baselines.push(inventory(path.join(baselineRoot, entry.name)));
      }
      for (const file of deltaFiles(files, baselines)) if (file.size > 0) assets.set(file.asset, file);
    }
    stageRelease(output, staging => {
      for (const [asset, file] of assets) fs.copyFileSync(path.join(source, file.path), path.join(staging, asset));
      writeSignedManifest(path.join(staging, config.artifacts.manifest), manifest, signingKey);
    });
    const size = [...assets.values()].reduce((total, file) => total + file.size, 0);
    console.log(`Prepared dist/${version}: ${files.length} inventory entries, ${size} upload bytes, signed Ed25519.`);
  } finally {
    if (work) fs.rmSync(work, { recursive: true, force: true });
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
