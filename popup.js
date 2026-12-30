import { ACCENT, DEFAULTS, buildFilename, pickVersion, readFound, versionsOf } from './ig-core.js';

const $ = (s) => document.querySelector(s);
const port = chrome.runtime.connect({ name: 'popup' });
let settings = { ...DEFAULTS };

document.documentElement.style.setProperty('--accent', matchMedia('(prefers-color-scheme: dark)').matches ? ACCENT.dark : ACCENT.light);
const fmtSize = (b) => (!b ? '' : `${Math.max(0.1, b / 1e6).toFixed(1)} MB`);

function message(text, isError) {
  const card = document.createElement('div');
  card.className = 'card';
  const p = document.createElement('p');
  p.className = isError ? 'error' : 'muted';
  p.textContent = text;
  card.append(p);
  $('#found').replaceChildren(card);
}

const opts = () => ({ removeHashtags: settings.removeHashtags, captionLength: Number(settings.captionLength) || 80 });

function jobFor(post, item, sizeKey) {
  const v = pickVersion(item, sizeKey);
  return {
    url: v.url,
    filename: buildFilename(settings.pattern, settings.folder, post, item, v, opts()),
    title: `@${post.username || 'instagram'}${post.items.length > 1 ? ` · ${item.slide} of ${post.slides}` : ''}${post.caption ? ': ' + post.caption.split('\n')[0] : ''}`,
  };
}

function postBlock(post, highlight) {
  const card = document.createElement('div');
  card.className = 'card post';
  const head = document.createElement('p');
  head.className = 'post-head';
  const who = document.createElement('strong');
  who.textContent = `@${post.username || 'unknown'}`;
  const date = post.takenAt ? new Date(post.takenAt * 1000).toISOString().slice(0, 10) : '';
  const kind = post.isReel ? 'Reel' : post.slides > 1 ? `Post · ${post.slides} slides, ${post.items.length} video${post.items.length === 1 ? '' : 's'}` : 'Video post';
  head.append(who, ` · ${kind}${date ? ' · ' + date : ''}${highlight ? ' · this page' : ''}`);
  const cap = document.createElement('p');
  cap.className = 'post-caption';
  cap.textContent = post.caption ? post.caption.split('\n')[0] : '(no caption)';
  card.append(head, cap);

  const selects = [];
  for (const item of post.items) {
    const row = document.createElement('div');
    row.className = 'item';
    const img = document.createElement('img');
    img.src = item.thumb; img.alt = ''; img.referrerPolicy = 'no-referrer';
    const what = document.createElement('div');
    what.className = 'what';
    const label = document.createElement('span');
    label.textContent = post.slides > 1 ? `Slide ${item.slide} of ${post.slides}` : 'Video';
    const sel = document.createElement('select');
    sel.setAttribute('aria-label', 'Quality');
    const list = versionsOf(item);
    const def = pickVersion(item, settings.quality);
    for (const v of list) sel.append(new Option(`${Math.min(v.width, v.height)}p · ${v.width}×${v.height}`, `${v.width}x${v.height}`, false, v === def));
    if (list.length === 1) sel.disabled = true;
    what.append(label, sel);
    const btn = document.createElement('button');
    btn.textContent = 'Save';
    btn.addEventListener('click', () => port.postMessage({ type: 'download', items: [jobFor(post, item, sel.value)] }));
    row.append(img, what, btn);
    card.append(row);
    selects.push([item, sel]);
  }
  if (post.items.length > 1) {
    const all = document.createElement('button');
    all.className = 'primary all';
    all.textContent = `Save all ${post.items.length} videos`;
    all.addEventListener('click', () => port.postMessage({ type: 'download', items: selects.map(([item, sel]) => jobFor(post, item, sel.value)) }));
    card.append(all);
  }
  return card;
}

function render(found) {
  if (!found.ready) {
    message('Reload this Instagram page (Ctrl+R) so Instagram Video Saver can see its videos, then click the icon again.');
    return;
  }
  const here = found.posts.find((p) => found.code && p.code === found.code);
  const others = found.posts.filter((p) => p !== here);
  const out = [];
  if (here) out.push(postBlock(here, true));
  else if (found.code) {
    const card = document.createElement('div');
    card.className = 'card';
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'This post has no video, or Instagram hasn\'t loaded it yet. If it is a video, reload the page and let it play, then click the icon again.';
    card.append(p);
    out.push(card);
  }
  if (others.length) {
    if (here || found.code) {
      const det = document.createElement('details');
      det.className = 'others';
      const sum = document.createElement('summary');
      sum.textContent = `Other videos seen on this page (${others.length})`;
      det.append(sum, ...others.map((p) => postBlock(p, false)));
      out.push(det);
    } else {
      out.push(...others.map((p) => postBlock(p, false)));
    }
  }
  if (!out.length) {
    message('No videos yet. Scroll to a reel or video post (or open one) and let it play, then click the icon again.');
    return;
  }
  $('#found').replaceChildren(...out);
}

const STATUS = {
  queued: () => 'Waiting',
  downloading: (j) => `Downloading ${Math.round((j.progress || 0) * 100)}%${j.size ? ' of ' + fmtSize(j.size) : ''}`,
  done: (j) => `Saved · ${(j.filename || '').split('/').pop()}${j.size ? ' · ' + fmtSize(j.size) : ''}`,
  cancelled: () => 'Cancelled',
  error: (j) => j.error || 'Failed',
};
port.onMessage.addListener((msg) => {
  if (msg.type !== 'state') return;
  $('#queue-section').hidden = !msg.jobs.length;
  const tpl = $('#job-tpl');
  $('#queue').replaceChildren(...msg.jobs.map((j) => {
    const li = tpl.content.firstElementChild.cloneNode(true);
    li.dataset.s = j.status;
    li.querySelector('.job-title').textContent = j.title || 'Instagram video';
    li.querySelector('.bar span').style.width = `${j.status === 'done' ? 100 : Math.round((j.progress || 0) * 100)}%`;
    li.querySelector('.job-status').textContent = (STATUS[j.status] || (() => j.status))(j);
    const btn = li.querySelector('.job-btn');
    if (j.status === 'downloading') { btn.textContent = 'Cancel'; btn.onclick = () => port.postMessage({ type: 'cancel', jobId: j.id }); }
    else if (['error', 'cancelled'].includes(j.status)) { btn.textContent = 'Retry'; btn.onclick = () => port.postMessage({ type: 'retry', jobId: j.id }); }
    else btn.remove();
    return li;
  }));
});
$('#clear').addEventListener('click', () => port.postMessage({ type: 'clear' }));

(async () => {
  settings = { ...DEFAULTS, ...((await chrome.storage.sync.get('settings')).settings || {}) };
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !/^https:\/\/(www\.)?instagram\.com\//.test(tab.url || '')) {
    message('Open Instagram (a reel, a post, your feed or a profile), then click the icon again.');
    return;
  }
  try {
    const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readFound, world: 'MAIN' });
    render(res.result);
  } catch (e) {
    message(`Couldn't read this page: ${e.message || e}`, true);
  }
})();
