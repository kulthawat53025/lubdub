window.__out = window.__out || {};
window.__ext = async function (id, label) {
  const pol = window.__pol || (window.__pol = trustedTypes.createPolicy('lubdub' + Math.random(), { createHTML: s => s }));
  const r = await fetch('/document/d/' + id + '/export?format=html', { credentials: 'include' });
  if (r.status !== 200) return 'ERR ' + r.status;
  const h = await r.text();
  const d = new DOMParser().parseFromString(pol.createHTML(h), 'text/html');
  const css = (d.querySelector('style') || {}).textContent || '';
  const lum = c => { c = c.replace('#', ''); if (c.length === 3) c = c.split('').map(x => x + x).join(''); const n = parseInt(c, 16); const R = n >> 16 & 255, G = n >> 8 & 255, B = n & 255; return [R, G, B, (R * 299 + G * 587 + B * 114) / 1000]; };
  const HL = {}, FC = {}, BD = {};
  for (const m of css.matchAll(/\.(c\d+)\{([^}]*)\}/g)) {
    const bg = m[2].match(/background-color:(#[0-9a-fA-F]{3,6})/); if (bg) { const [R, G, B, L] = lum(bg[1]); if (L < 235 || Math.max(R, G, B) - Math.min(R, G, B) > 40) HL[m[1]] = bg[1]; }
    const fc = m[2].match(/(?:^|;)color:(#[0-9a-fA-F]{3,6})/); if (fc) { const [R, G, B, L] = lum(fc[1]); if (Math.max(R, G, B) - Math.min(R, G, B) > 60) FC[m[1]] = fc[1]; }
    if (/font-weight:700/.test(m[2])) BD[m[1]] = 1;
  }
  const marks = el => { let hl = '', fc = '', b = 0; for (const s of [el, ...el.querySelectorAll('span')]) { if (!(s.textContent || '').trim()) continue; for (const c of s.classList) { if (HL[c]) hl = HL[c]; if (FC[c]) fc = FC[c]; if (BD[c]) b = 1; } } return { hl, fc, b }; };
  const imgs = [];
  const shrink = img => new Promise(res => { const im = new Image(); im.onload = () => { const s = Math.min(1, 640 / im.width); const cv = document.createElement('canvas'); cv.width = Math.round(im.width * s); cv.height = Math.round(im.height * s); const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(im, 0, 0, cv.width, cv.height); res(cv.toDataURL('image/webp', 0.62)); }; im.onerror = () => res(''); im.src = img.getAttribute('src'); });
  const els = [...d.body.querySelectorAll('p,li,h1,h2,h3,h4,h5,h6')];
  const qs = []; let sec = '', cur = null, tabTitle = '';
  const qre = /^\s*(\d{1,3})\s*[\.\)]\s*(.*)$/s, cre = /^\s*([A-Ea-e])\s*[\.\)]\s+(.*)$/s;
  for (const el of els) {
    const t = (el.textContent || '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
    const ims = [...el.querySelectorAll('img')];
    const imgIdx = []; for (const im of ims) { const u = await shrink(im); if (u) { imgs.push(u); imgIdx.push(imgs.length - 1); } }
    const isHead = /^H[1-6]$/.test(el.tagName) || el.classList.contains('subtitle') || el.classList.contains('title');
    if (isHead && t) { sec = t; cur = null; continue; }
    const m = marks(el);
    if (el.tagName === 'P' && qre.test(t)) { const mm = t.match(qre); cur = { sec, n: +mm[1], stem: mm[2], ch: [], img: imgIdx, ex: [] }; qs.push(cur); continue; }
    if (!cur) { continue; }
    if (el.tagName === 'LI' && t && cur.ex.length === 0) { cur.ch.push({ t, ...m }); if (imgIdx.length) cur.img.push(...imgIdx); continue; }
    if (el.tagName === 'P' && cre.test(t) && cur.ex.length === 0) { const mm = t.match(cre); cur.ch.push({ t: mm[2], L: mm[1].toUpperCase(), ...m }); continue; }
    if (imgIdx.length) cur.img.push(...imgIdx);
    if (t) { if (cur.ch.length === 0) cur.stem += '\n' + t; else cur.ex.push({ t, ...m }); }
  }
  window.__out[id] = { id, label, qs, imgs };
  const nA = qs.filter(q => q.ch.some(c => c.hl || c.fc)).length;
  return label + ': qs=' + qs.length + ' withMark=' + nA + ' imgs=' + imgs.length + ' imgKB=' + Math.round(imgs.join('').length / 1024);
};
window.__save = function (name) {
  const b = new Blob([JSON.stringify(window.__out)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); return 'saving ' + Math.round(b.size / 1024) + 'KB';
};
'ok';
