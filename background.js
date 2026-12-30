// Saves the Instagram videos you pick in the popup, with Chrome's downloads.
import { DEFAULTS } from './ig-core.js';

// Instagram's video servers expect instagram.com as the referrer. Only this extension's own
// requests (tabId -1) are changed, never your tabs.
chrome.declarativeNetRequest.updateSessionRules({
  removeRuleIds: [1],
  addRules: [{
    id: 1,
    priority: 1,
    action: { type: 'modifyHeaders', requestHeaders: [{ header: 'referer', operation: 'set', value: 'https://www.instagram.com/' }] },
    condition: { requestDomains: ['cdninstagram.com', 'fbcdn.net'], tabIds: [-1] },
  }],
}).catch((e) => console.warn('header rule', e));

let jobs = [];
const ports = new Set();
const ready = chrome.storage.session.get('jobs').then((s) => { jobs = s.jobs || []; });
let persistTimer;
function changed() {
  for (const p of ports) { try { p.postMessage({ type: 'state', jobs }); } catch (_) { /* closed */ } }
  clearTimeout(persistTimer);
  persistTimer = setTimeout(() => chrome.storage.session.set({ jobs }), 300);
}
const patch = (j, f) => { Object.assign(j, f); changed(); };

async function start(job) {
  const s = { ...DEFAULTS, ...((await chrome.storage.sync.get('settings')).settings || {}) };
  try {
    const downloadId = await chrome.downloads.download({ url: job.url, filename: job.filename, saveAs: !!s.saveAs, conflictAction: 'uniquify' });
    patch(job, { status: 'downloading', downloadId, progress: 0, error: null });
    watch();
  } catch (e) {
    patch(job, { status: 'error', error: String(e && e.message || e) });
  }
}

let poll = null;
function watch() {
  if (poll) return;
  poll = setInterval(async () => {
    const active = jobs.filter((j) => j.status === 'downloading');
    if (!active.length) { clearInterval(poll); poll = null; return; }
    for (const j of active) {
      const [d] = await chrome.downloads.search({ id: j.downloadId });
      if (d && d.totalBytes > 0) patch(j, { progress: d.bytesReceived / d.totalBytes, size: d.totalBytes });
    }
  }, 700);
}

chrome.downloads.onChanged.addListener(async (d) => {
  await ready;
  const job = jobs.find((j) => j.downloadId === d.id);
  if (!job || !d.state) return;
  if (d.state.current === 'complete') {
    const [item] = await chrome.downloads.search({ id: d.id });
    patch(job, { status: 'done', progress: 1, size: item ? item.fileSize : job.size });
  } else if (d.state.current === 'interrupted') {
    const code = d.error && d.error.current;
    patch(job, code === 'USER_CANCELED' ? { status: 'cancelled' }
      : { status: 'error', error: /FORBIDDEN|UNAUTHORIZED/.test(code || '') ? 'Instagram\'s link has expired. Reload the post, then download again.' : `Download failed (${code || 'interrupted'})` });
  }
});

let seq = Date.now();
chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'popup') return;
  ports.add(port);
  port.onDisconnect.addListener(() => ports.delete(port));
  ready.then(changed);
  port.onMessage.addListener(async (msg) => {
    await ready;
    if (msg.type === 'download') {
      for (const item of msg.items) {
        const job = { id: `j${(seq++).toString(36)}`, url: item.url, filename: item.filename, title: item.title, status: 'queued', progress: 0 };
        jobs.unshift(job);
        changed();
        start(job);
      }
    } else if (msg.type === 'cancel') {
      const job = jobs.find((j) => j.id === msg.jobId);
      if (job && job.downloadId) chrome.downloads.cancel(job.downloadId).catch(() => {});
    } else if (msg.type === 'retry') {
      const job = jobs.find((j) => j.id === msg.jobId);
      if (job && ['error', 'cancelled'].includes(job.status)) { patch(job, { status: 'queued', progress: 0 }); start(job); }
    } else if (msg.type === 'clear') {
      jobs = jobs.filter((j) => !['done', 'error', 'cancelled'].includes(j.status));
      changed();
    }
  });
});
