// Utilitários compartilhados (blog + admin)
export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function safeUrl(u) {
  const url = String(u).trim();
  if (/^(https?:|mailto:|\/|#)/i.test(url)) return url;
  return '#';
}

// Formatação simples: **negrito**, *itálico*, [texto](link)
export function inline(text) {
  let s = esc(text);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => {
    const href = safeUrl(u.replace(/&amp;/g, '&'));
    const ext = /^https?:/i.test(href);
    return `<a href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  return s.replace(/\n/g, '<br>');
}

export function paragraphs(text) {
  return String(text || '')
    .replace(/\r/g, '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${inline(p)}</p>`)
    .join('');
}

export function renderBlocks(blocks) {
  return (blocks || [])
    .map((b) => {
      if (b.type === 'text') return paragraphs(b.text);
      if (b.type === 'heading') return b.text?.trim() ? `<h2>${inline(b.text.trim())}</h2>` : '';
      if (b.type === 'quote') return b.text?.trim() ? `<blockquote>${paragraphs(b.text)}</blockquote>` : '';
      if (b.type === 'image' && b.src)
        return `<figure><img src="${esc(b.src)}" alt="${esc(b.alt || b.caption || '')}" loading="lazy" decoding="async">${
          b.caption ? `<figcaption>${inline(b.caption)}</figcaption>` : ''
        }</figure>`;
      return '';
    })
    .join('');
}

export async function api(path, opts = {}) {
  const res = await fetch(path, {
    credentials: 'same-origin',
    ...opts,
    headers: { ...(opts.body ? { 'Content-Type': 'application/json' } : {}), ...(opts.headers || {}) },
    body: opts.body && typeof opts.body !== 'string' ? JSON.stringify(opts.body) : opts.body,
  });
  let data = {};
  try { data = await res.json(); } catch {}
  if (!res.ok) throw Object.assign(new Error(data.error || `Erro ${res.status}`), { status: res.status });
  return data;
}
