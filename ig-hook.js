// Runs inside your Instagram tabs (page context, from the moment the page starts loading).
//
// It doesn't make any requests of its own. It watches the data Instagram's own page receives while
// you browse (the page's built-in data and the responses to its own requests) and keeps a list of
// the videos in it: reels, video posts and video slides in carousels, with their quality versions.
// The extension's popup reads that list.
(() => {
  if (window.__igSaver) return;
  const store = new Map(); // key (shortcode or id) -> post
  window.__igSaver = { store, scanPage, seen: 0 };

  const str = (v) => (typeof v === 'string' ? v : '');

  // One media object, in either of the two shapes Instagram uses.
  function videoItem(m) {
    if (!m || typeof m !== 'object') return null;
    if (Array.isArray(m.video_versions) && m.video_versions.length) {
      const thumbs = (m.image_versions2 && m.image_versions2.candidates) || [];
      return {
        id: String(m.pk || m.id || ''),
        versions: m.video_versions.filter((v) => v && v.url).map((v) => ({ width: v.width || 0, height: v.height || 0, url: v.url })),
        thumb: thumbs.length ? thumbs[thumbs.length - 1].url : '',
        seconds: m.video_duration || 0,
      };
    }
    if (m.is_video && m.video_url) {
      const d = m.dimensions || {};
      return { id: String(m.id || ''), versions: [{ width: d.width || 0, height: d.height || 0, url: m.video_url }], thumb: m.display_url || '', seconds: m.video_duration || 0 };
    }
    return null;
  }

  function addPost(m) {
    const code = str(m.code) || str(m.shortcode);
    const owner = m.user || m.owner || {};
    const caption = (m.caption && (m.caption.text || '')) || (m.edge_media_to_caption && m.edge_media_to_caption.edges && m.edge_media_to_caption.edges[0] && m.edge_media_to_caption.edges[0].node.text) || '';
    const children = m.carousel_media || (m.edge_sidecar_to_children && m.edge_sidecar_to_children.edges && m.edge_sidecar_to_children.edges.map((e) => e.node));
    const slides = Array.isArray(children) && children.length ? children : [m];
    const items = [];
    slides.forEach((s, i) => {
      const v = videoItem(s);
      if (v && v.versions.length) items.push({ ...v, slide: i + 1 });
    });
    if (!items.length) return;
    const key = code || String(m.pk || m.id || items[0].id);
    const prev = store.get(key);
    const post = {
      key,
      code,
      username: str(owner.username) || (prev && prev.username) || '',
      fullName: str(owner.full_name) || '',
      caption: caption || (prev && prev.caption) || '',
      takenAt: m.taken_at || m.taken_at_timestamp || (prev && prev.takenAt) || 0,
      slides: slides.length,
      isReel: m.product_type === 'clips' || m.product_type === 'igtv' || false,
      items,
      seenAt: Date.now(),
    };
    store.set(key, post);
    window.__igSaver.seen++;
  }

  // Walk any JSON value and pick out every post that has video in it.
  function walk(v, depth = 0) {
    if (!v || typeof v !== 'object' || depth > 60) return;
    if (Array.isArray(v)) { for (const x of v) walk(x, depth + 1); return; }
    const isPost = (Array.isArray(v.video_versions) && v.video_versions.length) || (v.is_video && v.video_url)
      || (Array.isArray(v.carousel_media) && v.carousel_media.some((c) => c && (c.video_versions || c.video_url)))
      || (v.edge_sidecar_to_children && v.shortcode);
    if (isPost && (v.code || v.shortcode || v.pk || v.id)) {
      addPost(v);
      return; // its slides are handled by addPost
    }
    for (const k in v) walk(v[k], depth + 1);
  }

  function readJsonText(text) {
    if (!text || text.length < 20 || !/video_versions|video_url/.test(text)) return;
    const body = text.replace(/^for \(;;\);/, '');
    // Some responses are several JSON documents, one per line.
    for (const chunk of body.split(/\n(?=[{[])/)) {
      try { walk(JSON.parse(chunk)); } catch (_) { /* not JSON */ }
    }
  }

  // The data Instagram puts in the page itself when it loads.
  function scanPage() {
    for (const s of document.querySelectorAll('script[type="application/json"]')) {
      if (s.__igScanned) continue;
      s.__igScanned = true;
      readJsonText(s.textContent);
    }
  }
  document.addEventListener('DOMContentLoaded', scanPage);

  // Responses to the page's own requests.
  const origFetch = window.fetch;
  window.fetch = async function () {
    const res = await origFetch.apply(this, arguments);
    try {
      const type = res.headers.get('content-type') || '';
      if (/json|javascript|text/.test(type)) res.clone().text().then(readJsonText).catch(() => {});
    } catch (_) { /* never break the page */ }
    return res;
  };
  const send = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function () {
    this.addEventListener('load', () => {
      try {
        if (this.responseType === '' || this.responseType === 'text') readJsonText(this.responseText);
        else if (this.responseType === 'json' && this.response) walk(this.response);
      } catch (_) { /* ignore */ }
    });
    return send.apply(this, arguments);
  };
})();
