#!/usr/bin/env node
'use strict';
// Generates the overlay's spoken alerts with ElevenLabs and bundles them into src/voice/.
//
//   node scripts/make-voice.js                 asks for your API key (hidden) and a voice, then makes every clip
//   node scripts/make-voice.js --list          lists the voices on your account
//   node scripts/make-voice.js --voice "Adam"  use a voice by name or id
//   node scripts/make-voice.js --force         remake clips that already exist
//   node scripts/make-voice.js --only city-5,city-1
//   node scripts/make-voice.js --model eleven_multilingual_v2
//
// The key comes from the ELEVENLABS_API_KEY environment variable or a hidden prompt. It is never saved or printed.
// The lines live in src/voice/lines.js; edit them there and run this again with --force.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const readline = require('readline');

const ROOT = path.join(__dirname, '..');
const VOICE_DIR = path.join(ROOT, 'src', 'voice');
const API = 'https://api.elevenlabs.io/v1';

const args = process.argv.slice(2);
const flag = n => args.includes('--' + n);
const opt = n => { const i = args.indexOf('--' + n); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : null; };

function loadLines() {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(VOICE_DIR, 'lines.js'), 'utf8'), ctx);
  return ctx.window.RR_VOICE_LINES || {};
}

// Terminals wrap pasted text in invisible "bracketed paste" markers (ESC[200~ ... ESC[201~).
// Strip those and anything else that can't be part of a key.
const cleanKey = s => String(s || '')
  .replace(/\u001b\[[0-9;]*[~A-Za-z]/g, '')
  .replace(/[^A-Za-z0-9_\-]/g, '');

function askHidden(question) {
  return new Promise(resolve => {
    const stdin = process.stdin;
    process.stdout.write(question);
    if (!stdin.isTTY) { // piped input: read one line
      const rl = readline.createInterface({ input: stdin });
      rl.once('line', l => { rl.close(); resolve(l.trim()); });
      return;
    }
    let s = '';
    stdin.setRawMode(true); stdin.resume(); stdin.setEncoding('utf8');
    const onData = chunk => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n' || ch === '\u0004') {
          stdin.setRawMode(false); stdin.pause(); stdin.removeListener('data', onData);
          process.stdout.write('\n');
          resolve(cleanKey(s));
          return;
        }
        if (ch === '\u0003') { process.stdout.write('\n'); process.exit(1); }
        if (ch === '\u007f' || ch === '\b') { s = s.slice(0, -1); continue; }
        s += ch;
      }
    };
    stdin.on('data', onData);
  });
}

function ask(question) {
  return new Promise(resolve => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(question, a => { rl.close(); resolve(a.trim()); });
  });
}

async function api(key, url, init = {}) {
  const res = await fetch(url, { ...init, headers: { 'xi-api-key': key, ...(init.headers || {}) } });
  if (!res.ok) {
    let detail = '';
    try { detail = JSON.stringify((await res.json()).detail || ''); } catch { /* not json */ }
    throw new Error(`ElevenLabs answered ${res.status} ${detail}`.trim());
  }
  return res;
}

async function main() {
  const lines = loadLines();
  const ids = Object.keys(lines);
  let key = cleanKey(process.env.ELEVENLABS_API_KEY || '');
  if (!key) key = await askHidden('ElevenLabs API key (paste it, then press Enter; typing is hidden): ');
  if (!key) { console.error('No API key given.'); process.exitCode = 1; return; }
  console.log(`Key received: ${key.length} characters${key.startsWith('sk_') ? '' : " (ElevenLabs keys usually start with sk_; check you copied the whole key)"}.`);

  const voices = (await (await api(key, API + '/voices')).json()).voices || [];
  if (!voices.length) { console.error('No voices found on this ElevenLabs account.'); process.exitCode = 1; return; }
  if (flag('list')) {
    voices.forEach(v => console.log(`${v.voice_id}  ${v.name}  (${v.category || 'voice'})`));
    return;
  }

  let voice = null;
  const want = opt('voice');
  if (want) {
    voice = voices.find(v => v.voice_id === want) || voices.find(v => v.name.toLowerCase() === want.toLowerCase())
      || voices.find(v => v.name.toLowerCase().includes(want.toLowerCase()));
    if (!voice) { console.error(`No voice called "${want}". Run with --list to see them.`); process.exitCode = 1; return; }
  } else {
    // default (premade) voices and your own work on every plan; Voice Library voices need a paid plan for the API
    const kind = v => v.category === 'premade' ? 'default' : (v.category === 'cloned' || v.category === 'generated') ? 'yours' : 'library, paid plans only';
    const rank = v => ({ default: 0, yours: 1 }[kind(v)] ?? 2);
    const list = voices.slice().sort((a, b) => rank(a) - rank(b)).slice(0, 40);
    list.forEach((v, i) => console.log(`${String(i + 1).padStart(2)}. ${v.name}  [${kind(v)}]`));
    const pick = await ask(`Pick a voice (1-${list.length}, Enter for 1): `);
    voice = list[(parseInt(pick, 10) || 1) - 1] || list[0];
  }
  console.log(`Voice: ${voice.name}`);

  const model = opt('model') || 'eleven_multilingual_v2';
  const only = opt('only') ? opt('only').split(',').map(s => s.trim()).filter(Boolean) : null;
  const clipsFile = path.join(VOICE_DIR, 'clips.js');
  const clips = {};
  try {
    const ctx = { window: {} };
    vm.runInNewContext(fs.readFileSync(clipsFile, 'utf8'), ctx);
    Object.assign(clips, ctx.window.RR_VOICE_CLIPS || {});
  } catch { /* first run */ }

  let made = 0;
  for (const id of ids) {
    if (only && !only.includes(id)) continue;
    const file = id + '.mp3';
    const out = path.join(VOICE_DIR, file);
    if (fs.existsSync(out) && !flag('force')) { clips[id] = file; continue; }
    process.stdout.write(`  ${id}: "${lines[id]}" … `);
    const res = await api(key, `${API}/text-to-speech/${encodeURIComponent(voice.voice_id)}?output_format=mp3_44100_128`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify({ text: lines[id], model_id: model, voice_settings: { stability: 0.5, similarity_boost: 0.75 } })
    });
    fs.writeFileSync(out, Buffer.from(await res.arrayBuffer()));
    clips[id] = file;
    made++;
    console.log('done');
  }

  // keep only clips that still have a line
  for (const id of Object.keys(clips)) if (!lines[id] || !fs.existsSync(path.join(VOICE_DIR, clips[id]))) delete clips[id];
  fs.writeFileSync(clipsFile,
    "'use strict';\n// Written by scripts/make-voice.js: line id -> bundled ElevenLabs clip in this folder.\n" +
    `// Voice: ${voice.name.replace(/[\r\n]/g, ' ')} · model: ${model}\n` +
    `window.RR_VOICE_CLIPS = ${JSON.stringify(clips, null, 2)};\n`);
  console.log(`\n${made} new clip(s), ${Object.keys(clips).length} bundled. Rebuild the app (npm run dist) to ship them.`);
  console.log('ElevenLabs terms: free plans need attribution and are non-commercial; check your plan before sharing the clips.');
}

main().catch(err => {
  const msg = String(err && err.message || err);
  console.error('\n' + msg);
  if (/\b401\b/.test(msg)) console.error('That key was rejected. Check it is still active on elevenlabs.io (API Keys) and has Text to Speech and Voices access, then run npm run voice again.');
  if (/\b402\b/.test(msg)) console.error('That voice needs a paid ElevenLabs plan. Run npm run voice again and pick one marked [default].');
  process.exitCode = 1; // let Node close the terminal handle itself (process.exit here can crash on Windows)
});
