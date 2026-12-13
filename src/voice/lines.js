'use strict';
// Every spoken alert. Keys are the ids RR.say() takes; timer ids speak their own line when they finish.
// scripts/make-voice.js turns these into ElevenLabs clips in this folder and lists them in clips.js.
// Without clips, the overlay speaks the same text with the Windows voice.
window.RR_VOICE_LINES = {
  'city-start': 'City timer started. Forty minutes.',
  'city-5': 'Five minutes left in the city.',
  'city-1': 'One minute left. Get to an extract.',
  'city-0': 'Time is up. Get out now.',
  'grow-1': 'Grow room one is ready.',
  'grow-2': 'Grow room two is ready.',
  'reactor-1': 'Reactor one batch is done.',
  'reactor-2': 'Reactor two batch is done.',
  'tray': 'Tray done.',
  'freezer': 'Freezer is done.',
  'workshop-1': 'Workshop one crates are ready.',
  'workshop-2': 'Workshop two crates are ready.',
  'bushes': 'All your bush stops are ready.',
  'patch': 'Kefir posted new patch notes.',
  'step': 'Step done.',
  'test': 'Rob Run Overlay. Voice check.'
};
