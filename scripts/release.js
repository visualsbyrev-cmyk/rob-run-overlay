'use strict';
// Publishes what's in dist/ as a GitHub release. Installed copies find it within a few hours (or at their
// next start), download it in the background and install it the next time the overlay closes.
//
//   1. Raise "version" in package.json and add its notes at the top of src/whatsnew.js.
//   2. Commit and push.
//   3. npm run dist          (from a short folder path, see README)
//   4. npm run release       (add -- --dry-run to only show what it would do)
//
// Needs the GitHub CLI (gh), signed in to the account that owns the repo.
const fs = require('fs');
const path = require('path');
const os = require('os');
const vm = require('vm');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const v = pkg.version, tag = 'v' + v;
const { owner, repo } = pkg.build.publish;
const slug = `${owner}/${repo}`;
const DIST = path.join(ROOT, 'dist');
const DRY = process.argv.includes('--dry-run');
const FILES = [`Rob-Run-Overlay-Setup-${v}.exe`, `Rob-Run-Overlay-Setup-${v}.exe.blockmap`, 'latest.yml', `Rob-Run-Overlay-Portable-${v}.exe`];

const fail = msg => { process.stderr.write('\n' + msg + '\n'); process.exit(1); };
const run = (cmd, args) => execFileSync(cmd, args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' });

// 1. the build is there and is this version
for (const f of FILES) if (!fs.existsSync(path.join(DIST, f))) fail(`Missing dist/${f}. Run "npm run dist" first (from a short folder path).`);
const yml = fs.readFileSync(path.join(DIST, 'latest.yml'), 'utf8');
if (!new RegExp(`^version: ${v.replace(/\./g, '\\.')}\\s*$`, 'm').test(yml)) fail(`dist/latest.yml isn't for ${v}. Rebuild with "npm run dist".`);
const sha = crypto.createHash('sha512').update(fs.readFileSync(path.join(DIST, FILES[0]))).digest('base64');
if (!yml.includes(sha)) fail(`dist/latest.yml doesn't match ${FILES[0]}, so installed copies would reject the update. Rebuild with "npm run dist".`);

// 2. the code is pushed (the release tag goes on GitHub's main)
let head = '', up = '', dirty = '';
try {
  head = run('git', ['rev-parse', 'HEAD']).trim();
  up = run('git', ['rev-parse', '@{u}']).trim();
  dirty = run('git', ['status', '--porcelain', '--untracked-files=no']).trim();
} catch (e) { fail('Could not check git: ' + (e.stderr || e.message)); }
if (dirty) fail('There are uncommitted changes. Commit and push them first.');
if (head !== up) fail('Your latest commit isn\'t on GitHub yet. Push first (git push), then run this again.');

// 3. not released yet
try {
  run('gh', ['release', 'view', tag, '--repo', slug]);
  fail(`${tag} is already released. Raise "version" in package.json, rebuild, then run this again.`);
} catch (e) {
  if (!/not found/i.test(String(e.stderr || ''))) fail('Could not reach GitHub with gh. Is it installed and signed in (gh auth status)?\n' + (e.stderr || e.message));
}

// 4. notes: this version's "What's new" lines plus install help
const W = {};
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'src', 'whatsnew.js'), 'utf8'), { window: W });
const entry = (W.RR_WHATSNEW || []).find(e => e.v === v);
if (!entry) process.stderr.write(`Note: src/whatsnew.js has no entry for ${v}; the notes say "Fixes and improvements".\n`);
const notes = [
  '## What\'s new',
  ...(entry ? entry.items.map(i => '- ' + i) : ['- Fixes and improvements.']),
  '',
  '## Download',
  `- **Rob-Run-Overlay-Setup-${v}.exe** (recommended): installs in a few clicks, no admin rights needed, and keeps itself up to date.`,
  `- **Rob-Run-Overlay-Portable-${v}.exe**: runs without installing; it shows a download link when an update is out.`,
  '',
  '**Already installed?** You don\'t need to do anything: the overlay downloads this in the background and installs it the next time you close it.',
  '',
  'Windows may say "Windows protected your PC" because the app isn\'t code-signed: click **More info → Run anyway**. In ROB RUN, use Borderless Windowed.',
  '',
  'Unofficial fan tool, not made by or linked to Kefir. It never touches or changes the game (the game-log reader and item scanner are opt-in), but Kefir hasn\'t said whether overlay apps are allowed: use it at your own risk.'
].join('\n');
const notesFile = path.join(os.tmpdir(), `rro-release-${v}.md`);
fs.writeFileSync(notesFile, notes);

const args = ['release', 'create', tag, '--repo', slug, '--target', 'main', '--title', `Rob Run Overlay ${v}`,
  '--notes-file', notesFile, '--latest', ...FILES.map(f => path.join(DIST, f))];
if (DRY) {
  process.stdout.write(`Dry run: would publish ${tag} to ${slug} with:\n${FILES.map(f => '  dist/' + f).join('\n')}\n\nNotes:\n${notes}\n`);
  process.exit(0);
}
process.stdout.write(`Publishing ${tag} to ${slug} (uploading about ${Math.round(FILES.reduce((s, f) => s + fs.statSync(path.join(DIST, f)).size, 0) / 1048576)} MB)…\n`);
try {
  process.stdout.write(run('gh', args));
} catch (e) { fail('gh could not publish the release:\n' + (e.stderr || e.message)); }
process.stdout.write(`Done. Installed copies will pick up ${v} within a few hours, or at their next start.\n`);
