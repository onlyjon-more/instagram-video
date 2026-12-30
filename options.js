import { ACCENT, DEFAULTS, buildFilename } from './ig-core.js';

document.documentElement.style.setProperty('--accent', matchMedia('(prefers-color-scheme: dark)').matches ? ACCENT.dark : ACCENT.light);

const SAMPLE = { key: 'C8xYz', code: 'C8xYz', username: 'somecreator', caption: 'Golden hour at the beach 🌅 #sunset #travel\nMore below…', takenAt: 1718000000, slides: 3, isReel: false, items: [{ slide: 1 }, { slide: 3 }] };
const SAMPLE_VERSION = { width: 1080, height: 1920 };

const SECTIONS = [
  ['Video', [
    { key: 'quality', type: 'select', label: 'Default quality', hint: 'Instagram keeps a few sizes of each video. You can still pick the size for each video in the popup.',
      options: [['best', 'Best available'], ['small', 'Smallest file']] },
  ]],
  ['File names', [
    { key: 'pattern', type: 'text', label: 'File name pattern', hint: 'Use {username} {caption} {date} {code} {quality} {n}. Carousel videos get "(2 of 5)" added unless you use {n}.' },
    { key: 'folder', type: 'text', label: 'Folder inside Downloads', hint: 'Leave empty for Downloads itself. Use / for subfolders, e.g. Instagram/Reels' },
    { key: 'removeHashtags', type: 'check', label: 'Remove #hashtags and @mentions from captions', hint: 'Only the first line of the caption is used.' },
    { key: 'captionLength', type: 'select', label: 'Longest caption in the file name', options: [['40', '40 characters'], ['80', '80 characters'], ['120', '120 characters']] },
    { key: 'preview', type: 'preview', label: 'Example' },
    { key: 'saveAs', type: 'check', label: 'Ask where to save each file' },
  ]],
];

const form = document.querySelector('#form');
let settings;

function field(f) {
  const wrap = document.createElement(f.type === 'check' ? 'label' : 'div');
  wrap.className = f.type === 'check' ? 'check' : 'field';
  if (f.type === 'check') {
    const input = Object.assign(document.createElement('input'), { type: 'checkbox', id: f.key, checked: !!settings[f.key] });
    const text = document.createElement('span');
    text.textContent = f.label;
    if (f.hint) { const h = document.createElement('div'); h.className = 'hint'; h.textContent = f.hint; text.append(h); }
    wrap.append(input, text);
    return wrap;
  }
  const label = document.createElement(f.type === 'preview' ? 'span' : 'label');
  label.textContent = f.label;
  if (f.type !== 'preview') label.htmlFor = f.key;
  wrap.append(label);
  let input;
  if (f.type === 'select') {
    input = document.createElement('select');
    for (const [v, t] of f.options) input.append(new Option(t, v, false, String(v) === String(settings[f.key])));
  } else if (f.type === 'text') {
    input = Object.assign(document.createElement('input'), { type: 'text', value: settings[f.key] ?? '' });
  } else {
    input = document.createElement('div');
    input.className = 'preview';
  }
  input.id = f.key;
  wrap.append(input);
  if (f.hint) { const h = document.createElement('div'); h.className = 'hint'; h.textContent = f.hint; wrap.append(h); }
  return wrap;
}

function read() {
  const out = { ...settings };
  for (const [, fields] of SECTIONS) for (const f of fields) {
    const el = document.getElementById(f.key);
    if (f.type === 'check') out[f.key] = el.checked;
    else if (f.type !== 'preview') out[f.key] = el.value;
  }
  return out;
}

function preview() {
  const s = read();
  document.getElementById('preview').textContent = 'Downloads/' + buildFilename(s.pattern, s.folder, SAMPLE, SAMPLE.items[1], SAMPLE_VERSION, { removeHashtags: s.removeHashtags, captionLength: Number(s.captionLength) });
}

let timer;
function save() {
  settings = read();
  preview();
  clearTimeout(timer);
  timer = setTimeout(async () => {
    await chrome.storage.sync.set({ settings });
    const el = document.getElementById('saved');
    el.textContent = 'Saved';
    setTimeout(() => { el.textContent = ''; }, 1500);
  }, 250);
}

chrome.storage.sync.get('settings').then(({ settings: s }) => {
  settings = { ...DEFAULTS, ...(s || {}) };
  for (const [title, fields] of SECTIONS) {
    const fs = document.createElement('fieldset');
    const lg = document.createElement('legend');
    lg.textContent = title;
    fs.append(lg, ...fields.map(field));
    form.append(fs);
  }
  const actions = document.createElement('div');
  actions.className = 'actions';
  const reset = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Reset to defaults' });
  reset.addEventListener('click', async () => { await chrome.storage.sync.set({ settings: { ...DEFAULTS } }); location.reload(); });
  actions.append(reset, Object.assign(document.createElement('span'), { className: 'saved', id: 'saved' }));
  form.append(actions);
  form.addEventListener('input', save);
  form.addEventListener('change', save);
  preview();
});
