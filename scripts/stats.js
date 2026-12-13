'use strict';
// How many times each release was downloaded, from GitHub's public release data:  npm run stats
// "Setup" also counts installed copies downloading the update for themselves.
const https = require('https');
const fs = require('fs');
const path = require('path');

const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
const { owner, repo } = pkg.build.publish;

function get(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'rob-run-overlay-stats', Accept: 'application/vnd.github+json' } }, res => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', c => { body += c; });
      res.on('end', () => {
        if (res.statusCode !== 200) return reject(new Error(`GitHub answered ${res.statusCode}: ${body.slice(0, 160)}`));
        try { resolve(JSON.parse(body)); } catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

const pad = (s, n, right) => (right ? String(s).padStart(n) : String(s).padEnd(n));

(async () => {
  const releases = await get(`https://api.github.com/repos/${owner}/${repo}/releases?per_page=100`);
  if (!releases.length) { console.log('No releases yet.'); return; }
  const count = (r, re) => r.assets.filter(a => re.test(a.name)).reduce((s, a) => s + a.download_count, 0);
  let setupAll = 0, portAll = 0;
  console.log(`Downloads for ${owner}/${repo}\n`);
  console.log(`${pad('Version', 10)}${pad('Released', 13)}${pad('Setup', 8, true)}${pad('Portable', 10, true)}${pad('Total', 8, true)}`);
  for (const r of releases.filter(x => !x.draft)) {
    const s = count(r, /Setup-.*\.exe$/), p = count(r, /Portable-.*\.exe$/);
    setupAll += s; portAll += p;
    console.log(`${pad(r.tag_name, 10)}${pad((r.published_at || '').slice(0, 10), 13)}${pad(s, 8, true)}${pad(p, 10, true)}${pad(s + p, 8, true)}`);
  }
  console.log(`${'-'.repeat(49)}\n${pad('All', 23)}${pad(setupAll, 8, true)}${pad(portAll, 10, true)}${pad(setupAll + portAll, 8, true)}`);
  console.log('\nSetup counts include installed copies updating themselves, so it runs ahead of new players.');
})().catch(e => { console.error('Could not get the numbers: ' + e.message); process.exitCode = 1; });
