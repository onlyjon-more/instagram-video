// Shared helpers for Instagram Video Saver (popup, background, settings).

export const DEFAULTS = {
  quality: 'best', // best | small
  pattern: '{username} - {caption}', // tokens: {username} {caption} {date} {code} {quality} {n}
  folder: 'Instagram',
  removeHashtags: true,
  captionLength: 80,
  saveAs: false,
};
export const ACCENT = { light: '#c2410c', dark: '#fb923c' };

// Injected into the Instagram tab (page context): returns the videos the page has received so far.
export function readFound() {
  const s = window.__igSaver;
  if (!s) return { ready: false, posts: [], code: null };
  s.scanPage();
  const m = location.pathname.match(/\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/);
  const posts = [...s.store.values()].sort((a, b) => b.seenAt - a.seenAt).slice(0, 60);
  return { ready: true, posts, code: m ? m[1] : null };
}

// Distinct sizes of one video, biggest first.
export function versionsOf(item) {
  const seen = new Map();
  for (const v of item.versions) {
    const k = `${v.width}x${v.height}`;
    if (!seen.has(k)) seen.set(k, v);
  }
  return [...seen.values()].sort((a, b) => b.width * b.height - a.width * a.height);
}

export function pickVersion(item, quality) {
  const list = versionsOf(item);
  if (/^\d+x\d+$/.test(quality || '')) return list.find((v) => `${v.width}x${v.height}` === quality) || list[0];
  return quality === 'small' ? list[list.length - 1] : list[0];
}

export function cleanName(s, max = 150) {
  return String(s || '')
    .replace(/[\u0000-\u001f<>:"/\\|?*\u007f]+/g, ' ')
    .replace(/\s+/g, ' ').trim()
    .replace(/^[.\s]+|[.\s]+$/g, '')
    .slice(0, max).trim();
}

export function tidyCaption(text, removeHashtags = true) {
  // First line only: captions often continue with paragraphs of hashtags or links.
  let t = String(text || '').split(/\n/).map((l) => l.trim()).filter(Boolean)[0] || '';
  if (removeHashtags) t = t.replace(/(^|\s)#(?=[\p{N}_]*\p{L})[\p{L}\p{N}_.]+/gu, ' ');
  return t.replace(/(^|\s)@[\w.]+/g, ' ').replace(/\s+/g, ' ').trim() || (removeHashtags ? '' : t);
}

// Tokens: {username} {caption} {date} {code} {quality} {n}. Carousel slides get "(2 of 5)" added
// unless the pattern already uses {n}.
export function buildFilename(pattern, folder, post, item, version, opts = {}) {
  const max = opts.captionLength || 80;
  let caption = cleanName(tidyCaption(post.caption, opts.removeHashtags !== false), max);
  if (caption.length >= max - 1) caption = caption.replace(/\s+\S*$/, '') + '…';
  const date = post.takenAt ? new Date(post.takenAt * 1000).toISOString().slice(0, 10) : '';
  const quality = version ? `${Math.min(version.width, version.height)}p` : '';
  const multi = post.items.length > 1 || post.slides > 1;
  let name = String(pattern || DEFAULTS.pattern)
    .replace(/\{username\}/g, post.username || 'instagram')
    .replace(/\{caption\}/g, caption)
    .replace(/\{date\}/g, date)
    .replace(/\{code\}/g, post.code || post.key)
    .replace(/\{quality\}/g, quality)
    .replace(/\{n\}/g, String(item.slide || 1));
  name = name.replace(/\s*-\s*-\s*/g, ' - ').replace(/^\s*-\s*|\s*-\s*$/g, '').replace(/\(\s*\)|\[\s*\]/g, '').trim();
  if (!caption && !/\{(caption|code|date)\}/.test(pattern) || cleanName(name) === cleanName(post.username)) {
    name = `${post.username || 'instagram'} - ${post.isReel ? 'Reel' : 'Post'} ${post.code || post.key}`;
  }
  if (multi && !/\{n\}/.test(pattern)) name += ` (${item.slide} of ${post.slides})`;
  const parts = String(folder || '').split(/[\\/]+/).map((p) => cleanName(p, 80)).filter(Boolean);
  return [...parts, `${cleanName(name, 180)}.mp4`].join('/');
}
