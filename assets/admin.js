import { esc, api, paragraphs } from '/assets/common.js';

/* ------------------------------------------------------------------ *
 * Ícones (traço fino, combinam com a Ubuntu Light)
 * ------------------------------------------------------------------ */
const P = {
  posts: '<path d="M5 4h14v16H5z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  tag: '<path d="M4 9h16M4 15h16M10 4 8 20M16 4l-2 16"/>',
  bio: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c1.2-3.6 4-5.5 7-5.5s5.8 1.9 7 5.5"/>',
  out: '<path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  list: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  more: '<circle cx="12" cy="5.5" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="12" cy="18.5" r="1.3"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  trash: '<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>',
  up: '<path d="m6 14 6-6 6 6"/>',
  down: '<path d="m6 10 6 6 6-6"/>',
  drag: '<circle cx="9" cy="6" r="1.2"/><circle cx="15" cy="6" r="1.2"/><circle cx="9" cy="12" r="1.2"/><circle cx="15" cy="12" r="1.2"/><circle cx="9" cy="18" r="1.2"/><circle cx="15" cy="18" r="1.2"/>',
  image: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m4 17 5-4.5 4 3.5 3-2.5 4 3.5"/>',
  text: '<path d="M5 6h14M5 10h14M5 14h14M5 18h9"/>',
  heading: '<path d="M6 5v14M18 5v14M6 12h12"/>',
  quote: '<path d="M7 7h4v5c0 2.5-1.5 4-4 4.5M14 7h4v5c0 2.5-1.5 4-4 4.5"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
};
const icon = (n) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;

const app = document.getElementById('app');
const state = { counts: null, tags: [], view: localStorage.getItem('sumasu.view') || 'grid' };
let leaveGuard = null; // função que confirma saída com alterações não salvas

/* ------------------------------------------------------------------ *
 * Utilidades de interface
 * ------------------------------------------------------------------ */
function toast(msg, err = false) {
  const t = document.createElement('div');
  t.className = 'toast' + (err ? ' err' : '');
  t.textContent = msg;
  document.getElementById('toasts').appendChild(t);
  setTimeout(() => t.remove(), 2800);
}

function confirmModal({ title, text, ok = 'Confirmar', danger = false }) {
  return new Promise((resolve) => {
    const back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML = `<div class="modal" role="dialog" aria-modal="true">
      <h3>${esc(title)}</h3><p>${esc(text)}</p>
      <div class="row"><button class="btn ghost" data-v="0">Cancelar</button><button class="btn ${danger ? 'danger' : 'primary'}" data-v="1">${esc(ok)}</button></div></div>`;
    const close = (v) => { back.remove(); document.removeEventListener('keydown', onKey); resolve(v); };
    const onKey = (e) => { if (e.key === 'Escape') close(false); };
    back.addEventListener('click', (e) => {
      if (e.target === back) return close(false);
      const b = e.target.closest('[data-v]');
      if (b) close(b.dataset.v === '1');
    });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(back);
    back.querySelector('[data-v="1"]').focus();
  });
}

function closeMenus() { document.querySelectorAll('.menu-pop').forEach((m) => m.remove()); }
document.addEventListener('click', (e) => { if (!e.target.closest('.menu-pop, [data-menu]')) closeMenus(); });

const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).replace('.', '') : '';

function localInput(d) {
  const x = d ? new Date(d) : new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return { date: `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`, time: `${pad(x.getHours())}:${pad(x.getMinutes())}` };
}

function slugify(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90);
}

function autosize(t) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; }

function postStatus(p) {
  if (p.status === 'published' && (p.scheduled || new Date(p.published_at) > new Date())) return ['scheduled', 'agendado'];
  return p.status === 'published' ? ['published', 'publicado'] : ['draft', 'rascunho'];
}

/* Compressão de imagem no navegador antes do envio */
async function compressImage(file) {
  if (file.type === 'image/gif' && file.size < 3 * 1024 * 1024) {
    const data = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(file); });
    return { data };
  }
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) throw new Error('Não consegui ler essa imagem');
  const max = 2000;
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d').drawImage(bmp, 0, 0, w, h);
  let q = 0.85, data;
  const type = c.toDataURL('image/webp').startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';
  do { data = c.toDataURL(type, q); q -= 0.1; } while (data.length > 4_000_000 && q > 0.4);
  return { data, width: w, height: h };
}
async function uploadImage(file) {
  const img = await compressImage(file);
  const { url } = await api('/api/images', { method: 'POST', body: img });
  return url;
}
function pickFile() {
  return new Promise((resolve) => {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = 'image/*';
    i.onchange = () => resolve(i.files[0] || null);
    i.click();
  });
}

/* ------------------------------------------------------------------ *
 * Roteamento (#/posts, #/posts/novo, #/posts/12, #/hashtags, #/bio)
 * ------------------------------------------------------------------ */
async function route() {
  closeMenus();
  const h = location.hash.replace(/^#\/?/, '') || 'posts';
  const [sec, id] = h.split('/');
  document.body.classList.toggle('editor-page', sec === 'posts' && !!id);
  if (sec === 'hashtags') return renderTags();
  if (sec === 'bio') return renderBio();
  if (sec === 'posts' && id) return renderEditor(id === 'novo' ? null : Number(id));
  return renderPosts();
}

let lastHash = location.hash;
window.addEventListener('hashchange', async () => {
  if (leaveGuard && !(await leaveGuard())) {
    history.replaceState(null, '', lastHash || '#/posts');
    return;
  }
  leaveGuard = null;
  lastHash = location.hash;
  route();
});

function shell(active, inner) {
  const nav = [
    ['posts', 'Posts', 'posts', state.counts ? state.counts.total : ''],
    ['hashtags', 'Hashtags', 'tag', state.tags.length || ''],
    ['bio', 'Bio', 'bio', ''],
  ];
  app.className = '';
  app.innerHTML = `
  <div class="shell">
    <aside class="side">
      <a class="brand" href="#/posts"><span class="jp">澄</span><b>sumasu</b></a>
      <nav class="nav">${nav.map(([k, label, ic, n]) => `<a href="#/${k}" class="${active === k ? 'on' : ''}">${icon(ic)}${label}<span class="count">${n}</span></a>`).join('')}</nav>
      <div class="bottom nav">
        <a href="/" target="_blank" rel="noopener">${icon('ext')}Ver o blog</a>
        <a href="#" data-logout>${icon('out')}Sair</a>
      </div>
    </aside>
    <main class="main">
      <div class="mobile-head"><a class="jp" href="/" target="_blank" rel="noopener" title="ver o blog">澄</a><button class="btn ghost sm" data-logout>${icon('out')}Sair</button></div>
      ${inner}
    </main>
  </div>
  <nav class="tabbar">
    ${nav.map(([k, label, ic]) => `<a href="#/${k}" class="${active === k ? 'on' : ''}">${icon(ic)}${label}</a>`).join('')}
    <a href="/" target="_blank" rel="noopener">${icon('ext')}Blog</a>
  </nav>`;
  app.querySelectorAll('[data-logout]').forEach((b) =>
    b.addEventListener('click', async (e) => {
      e.preventDefault();
      if (leaveGuard && !(await leaveGuard())) return;
      leaveGuard = null;
      await api('/api/auth', { method: 'POST', body: { action: 'logout' } }).catch(() => {});
      renderLogin();
    })
  );
  return app.querySelector('.main');
}

async function refreshMeta() {
  const [p, t] = await Promise.all([api('/api/posts?admin=1'), api('/api/tags')]);
  state.counts = p.counts;
  state.tags = t.tags;
  return p;
}

/* ------------------------------------------------------------------ *
 * Login
 * ------------------------------------------------------------------ */
function renderLogin(configured = true) {
  app.className = '';
  app.innerHTML = `
  <div class="login">
    <form autocomplete="on">
      <div class="brand"><span class="jp">澄</span><small>sumasu · admin</small></div>
      ${configured ? '' : `<div class="notice">O login ainda não foi configurado. Defina <b>ADMIN_USER</b> e <b>ADMIN_PASSWORD_HASH</b> nas variáveis de ambiente da Vercel e faça um novo deploy.</div>`}
      <label class="field"><span>Usuário</span><input class="input" name="user" autocomplete="username" autocapitalize="off" spellcheck="false" required></label>
      <label class="field"><span>Senha</span><input class="input" name="password" type="password" autocomplete="current-password" required></label>
      <div class="error" role="alert"></div>
      <button class="btn primary" type="submit">Entrar</button>
    </form>
  </div>`;
  const form = app.querySelector('form');
  form.user.focus();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('button');
    btn.disabled = true;
    form.querySelector('.error').textContent = '';
    try {
      await api('/api/auth', { method: 'POST', body: { action: 'login', user: form.user.value, password: form.password.value } });
      route();
    } catch (err) {
      form.querySelector('.error').textContent = err.message;
      form.password.select();
    } finally {
      btn.disabled = false;
    }
  });
}

/* ------------------------------------------------------------------ *
 * Lista de posts
 * ------------------------------------------------------------------ */
async function renderPosts() {
  const filters = { q: '', status: '' };
  const main = shell('posts', `<div class="boot" style="min-height:50vh"><div class="spinner"></div></div>`);
  let data;
  try { data = await refreshMeta(); } catch (e) { return handleErr(e); }
  const main2 = shell('posts', `
    <div class="topbar">
      <h1>Posts <span class="badge" id="count">${data.counts.total}</span></h1>
      <span class="spacer"></span>
      <a class="btn primary" href="#/posts/novo">${icon('plus')}Novo post</a>
    </div>
    <div class="tools">
      <label class="search">${icon('search')}<input class="input" type="search" placeholder="Buscar por título, resumo ou slug" aria-label="Buscar posts"></label>
      <div class="chips" role="tablist">
        <button class="chip on" data-s="">Todos <span class="n">${data.counts.total}</span></button>
        <button class="chip" data-s="published">Publicados <span class="n">${data.counts.published}</span></button>
        <button class="chip" data-s="draft">Rascunhos <span class="n">${data.counts.draft}</span></button>
      </div>
      <div class="view-toggle">
        <button data-v="grid" class="${state.view === 'grid' ? 'on' : ''}" title="Grade" aria-label="Ver em grade">${icon('grid')}</button>
        <button data-v="list" class="${state.view === 'list' ? 'on' : ''}" title="Lista" aria-label="Ver em lista">${icon('list')}</button>
      </div>
    </div>
    <div id="posts"></div>`);
  void main;
  const box = main2.querySelector('#posts');

  const draw = (posts) => {
    if (!posts.length) {
      box.className = '';
      box.innerHTML = filters.q || filters.status
        ? `<div class="empty">Nada encontrado com esse filtro.</div>`
        : `<div class="empty"><span class="jp">澄</span>Nenhum post ainda.<br><br><a class="btn primary" href="#/posts/novo">${icon('plus')}Escrever o primeiro</a></div>`;
      return;
    }
    box.className = 'posts ' + state.view;
    box.innerHTML = posts.map((p) => {
      const [cls, label] = postStatus(p);
      return `<article class="card" data-id="${p.id}" tabindex="0">
        <div class="cover">${p.cover_image ? `<img src="${esc(p.cover_image)}" alt="" loading="lazy">` : '<span class="jp">澄</span>'}</div>
        <div class="body">
          <h3 title="${esc(p.title)}">${esc(p.title || 'Sem título')}</h3>
          <div class="meta"><span class="status ${cls}">${label}</span><span>${fmtDate(p.published_at || p.updated_at)}</span></div>
          ${p.tags.length ? `<div class="ttags">${p.tags.map((t) => `<span class="mini-tag">#${esc(t.name)}</span>`).join('')}</div>` : ''}
        </div>
        <button class="btn icon ghost more" data-menu="${p.id}" aria-label="Opções">${icon('more')}</button>
      </article>`;
    }).join('');
  };
  draw(data.posts);

  let timer;
  const load = async () => {
    const qs = new URLSearchParams({ admin: '1' });
    if (filters.q) qs.set('q', filters.q);
    if (filters.status) qs.set('status', filters.status);
    try { const r = await api('/api/posts?' + qs); data.posts = r.posts; draw(r.posts); } catch (e) { handleErr(e); }
  };
  main2.querySelector('.search input').addEventListener('input', (e) => {
    filters.q = e.target.value.trim();
    clearTimeout(timer);
    timer = setTimeout(load, 220);
  });
  main2.querySelectorAll('.chip').forEach((c) => c.addEventListener('click', () => {
    main2.querySelectorAll('.chip').forEach((x) => x.classList.toggle('on', x === c));
    filters.status = c.dataset.s;
    load();
  }));
  main2.querySelectorAll('.view-toggle button').forEach((b) => b.addEventListener('click', () => {
    state.view = b.dataset.v;
    localStorage.setItem('sumasu.view', state.view);
    main2.querySelectorAll('.view-toggle button').forEach((x) => x.classList.toggle('on', x === b));
    draw(data.posts);
  }));

  box.addEventListener('click', async (e) => {
    const m = e.target.closest('[data-menu]');
    if (m) {
      e.stopPropagation();
      const open = m.parentElement.querySelector('.menu-pop');
      closeMenus();
      if (open) return;
      const p = data.posts.find((x) => x.id === Number(m.dataset.menu));
      const pop = document.createElement('div');
      pop.className = 'menu-pop';
      pop.style.cssText = 'top:46px;right:8px';
      pop.innerHTML = `
        <button data-a="edit">${icon('edit')}Editar</button>
        <a href="/p/${encodeURIComponent(p.slug)}${p.status === 'published' ? '' : '?preview=1'}" target="_blank" rel="noopener">${icon('eye')}${p.status === 'published' ? 'Ver no blog' : 'Pré-visualizar'}</a>
        <button data-a="dup">${icon('copy')}Duplicar</button>
        <button data-a="del" class="danger">${icon('trash')}Excluir</button>`;
      m.parentElement.appendChild(pop);
      pop.addEventListener('click', async (ev) => {
        ev.stopPropagation();
        const a = ev.target.closest('[data-a]')?.dataset.a;
        if (!a) return closeMenus();
        closeMenus();
        if (a === 'edit') location.hash = `#/posts/${p.id}`;
        if (a === 'dup') {
          try {
            const { post } = await api(`/api/posts?id=${p.id}`);
            const { post: np } = await api('/api/posts', { method: 'POST', body: { ...post, title: post.title + ' (cópia)', slug: post.slug + '-copia', status: 'draft', published_at: null, tags: post.tags.map((t) => t.name) } });
            toast('Post duplicado como rascunho');
            location.hash = `#/posts/${np.id}`;
          } catch (err) { handleErr(err); }
        }
        if (a === 'del') {
          if (await confirmModal({ title: 'Excluir post?', text: `“${p.title || 'Sem título'}” será apagado para sempre.`, ok: 'Excluir', danger: true })) {
            try { await api(`/api/posts?id=${p.id}`, { method: 'DELETE' }); toast('Post excluído'); renderPosts(); } catch (err) { handleErr(err); }
          }
        }
      });
      return;
    }
    const card = e.target.closest('.card');
    if (card && !e.target.closest('.menu-pop')) location.hash = `#/posts/${card.dataset.id}`;
  });
  box.addEventListener('keydown', (e) => {
    const card = e.target.closest('.card');
    if (card && e.key === 'Enter' && e.target === card) location.hash = `#/posts/${card.dataset.id}`;
  });
}

/* ------------------------------------------------------------------ *
 * Editor de post (blocos + configurações)
 * ------------------------------------------------------------------ */
const BLOCK_LABEL = { text: 'Texto', heading: 'Subtítulo', quote: 'Citação', image: 'Imagem' };

async function renderEditor(id) {
  shell('posts', `<div class="boot" style="min-height:50vh"><div class="spinner"></div></div>`);
  let post;
  try {
    if (!state.tags.length) await refreshMeta();
    post = id ? (await api(`/api/posts?id=${id}`)).post : null;
  } catch (e) { return handleErr(e); }

  const now = localInput();
  const doc = post
    ? { ...post, tags: post.tags.map((t) => t.name), blocks: post.blocks.length ? post.blocks : [{ type: 'text', text: '' }] }
    : { id: null, title: '', slug: '', excerpt: '', cover_image: null, status: 'draft', published_at: null, tags: [], blocks: [{ type: 'text', text: '' }] };
  const when = doc.published_at ? localInput(doc.published_at) : now;
  let slugTouched = !!doc.slug;
  let dirty = false;
  let saving = false;

  const main = shell('posts', `
    <div class="topbar">
      <a class="btn ghost sm" href="#/posts">${icon('back')}Posts</a>
      <span class="spacer"></span>
      <span class="save-state" id="saveState"></span>
    </div>
    <div class="editor">
      <section class="content">
        <textarea class="title-input" rows="1" placeholder="Título do post" aria-label="Título">${esc(doc.title)}</textarea>
        <div class="blocks" id="blocks"></div>
        <div class="add-bar">
          <button class="btn sm" data-add="text">${icon('text')}Texto</button>
          <button class="btn sm" data-add="heading">${icon('heading')}Subtítulo</button>
          <button class="btn sm" data-add="quote">${icon('quote')}Citação</button>
          <button class="btn sm" data-add="image">${icon('image')}Imagem</button>
        </div>
        <p class="hint" style="margin-top:10px">Formatação no texto: <code>**negrito**</code> <code>*itálico*</code> <code>[link](https://…)</code>. Deixe uma linha em branco para começar um novo parágrafo. Arraste os blocos pela alça ⠿ ou use as setas para reordenar.</p>
      </section>
      <aside class="settings">
        <div class="panel">
          <h4>Publicação</h4>
          <div class="seg" role="radiogroup" aria-label="Status">
            <button data-st="draft">Rascunho</button>
            <button data-st="published" class="pub">Publicado</button>
          </div>
          <div class="row2">
            <label class="field"><span>Data</span><input class="input" type="date" id="fDate" value="${when.date}"></label>
            <label class="field"><span>Hora</span><input class="input" type="time" id="fTime" value="${when.time}"></label>
          </div>
          <p class="hint" id="schedHint"></p>
        </div>
        <div class="panel">
          <h4>Hashtags</h4>
          <div class="tag-input" id="tagInput"><input placeholder="adicionar hashtag…" aria-label="Adicionar hashtag"></div>
          <div class="quick-tags" id="quickTags"></div>
        </div>
        <div class="panel">
          <h4>Detalhes</h4>
          <label class="field"><span>Endereço (slug)</span><div class="slug-wrap"><span>/p/</span><input class="input" id="fSlug" value="${esc(doc.slug)}" spellcheck="false" autocapitalize="off"></div></label>
          <label class="field"><span>Resumo</span><textarea class="textarea" id="fExcerpt" rows="3" placeholder="Uma ou duas frases sobre o post (aparece em compartilhamentos e buscadores)">${esc(doc.excerpt)}</textarea></label>
          <div class="field"><span>Imagem de capa</span><div id="coverBox"></div></div>
        </div>
        <div class="panel actions-col">
          <div class="row">
            <button class="btn" id="bPreview">${icon('eye')}Pré-visualizar</button>
            <button class="btn primary" id="bSave">${icon('check')}Salvar</button>
          </div>
          <div class="danger-zone">${doc.id ? `<button class="btn danger sm" id="bDelete">${icon('trash')}Excluir post</button>` : ''}</div>
        </div>
      </aside>
    </div>
    <div class="sticky-save"><button class="btn" id="mPreview">${icon('eye')}Prévia</button><button class="btn primary" id="mSave">${icon('check')}Salvar</button></div>`);

  const $ = (s) => main.querySelector(s);
  const blocksEl = $('#blocks');
  const titleEl = $('.title-input');
  const saveState = $('#saveState');

  const markDirty = () => {
    dirty = true;
    saveState.textContent = 'alterações não salvas';
    saveState.className = 'save-state dirty';
  };
  const markClean = (msg = 'salvo') => {
    dirty = false;
    saveState.textContent = msg;
    saveState.className = 'save-state';
  };
  if (doc.id) markClean(`atualizado ${fmtDate(doc.updated_at)}`);
  leaveGuard = async () => !dirty || confirmModal({ title: 'Sair sem salvar?', text: 'As alterações deste post serão perdidas.', ok: 'Sair', danger: true });
  window.onbeforeunload = (e) => { if (dirty && leaveGuard) { e.preventDefault(); e.returnValue = ''; } };

  /* --- título e slug --- */
  autosize(titleEl);
  titleEl.addEventListener('input', () => {
    titleEl.value = titleEl.value.replace(/\n/g, ' ');
    autosize(titleEl);
    doc.title = titleEl.value;
    if (!slugTouched) $('#fSlug').value = slugify(doc.title);
    markDirty();
  });
  $('#fSlug').addEventListener('input', (e) => { slugTouched = true; doc.slug = e.target.value; markDirty(); });
  $('#fSlug').addEventListener('blur', (e) => { e.target.value = slugify(e.target.value) || slugify(doc.title); slugTouched = !!e.target.value; });
  $('#fExcerpt').addEventListener('input', (e) => { doc.excerpt = e.target.value; markDirty(); });

  /* --- status e data --- */
  const drawStatus = () => {
    main.querySelectorAll('[data-st]').forEach((b) => b.classList.toggle('on', b.dataset.st === doc.status));
    const dt = new Date(`${$('#fDate').value}T${$('#fTime').value || '00:00'}`);
    const hint = $('#schedHint');
    if (doc.status === 'published' && dt > new Date()) hint.textContent = `Agendado: aparece no blog em ${dt.toLocaleString('pt-BR', { dateStyle: 'long', timeStyle: 'short' })}.`;
    else if (doc.status === 'published') hint.textContent = 'Visível no blog.';
    else hint.textContent = 'Rascunho: só você vê.';
  };
  main.querySelectorAll('[data-st]').forEach((b) => b.addEventListener('click', () => { doc.status = b.dataset.st; drawStatus(); markDirty(); }));
  $('#fDate').addEventListener('input', () => { drawStatus(); markDirty(); });
  $('#fTime').addEventListener('input', () => { drawStatus(); markDirty(); });
  drawStatus();

  /* --- hashtags --- */
  const tagBox = $('#tagInput');
  const tagField = tagBox.querySelector('input');
  let hl = 0;
  const drawTags = () => {
    tagBox.querySelectorAll('.t').forEach((t) => t.remove());
    doc.tags.forEach((name, i) => {
      const t = document.createElement('span');
      t.className = 't';
      t.innerHTML = `#${esc(name)}<button type="button" aria-label="remover ${esc(name)}">×</button>`;
      t.querySelector('button').onclick = () => { doc.tags.splice(i, 1); drawTags(); markDirty(); };
      tagBox.insertBefore(t, tagField);
    });
    const unused = state.tags.filter((t) => !doc.tags.some((n) => slugify(n) === t.slug));
    $('#quickTags').innerHTML = unused.slice(0, 12).map((t) => `<button type="button" data-q="${esc(t.name)}">#${esc(t.name)}</button>`).join('');
  };
  $('#quickTags').addEventListener('click', (e) => {
    const b = e.target.closest('[data-q]');
    if (b) { doc.tags.push(b.dataset.q); drawTags(); markDirty(); }
  });
  const addTag = (name) => {
    name = String(name).replace(/^#+/, '').trim();
    if (!name || doc.tags.some((n) => slugify(n) === slugify(name))) return;
    const existing = state.tags.find((t) => t.slug === slugify(name));
    doc.tags.push(existing ? existing.name : name);
    tagField.value = '';
    drawTags();
    drawSuggest();
    markDirty();
  };
  const drawSuggest = () => {
    tagBox.querySelector('.suggest')?.remove();
    const q = tagField.value.replace(/^#+/, '').trim();
    if (!q) return;
    const opts = state.tags.filter((t) => t.name.toLowerCase().includes(q.toLowerCase()) && !doc.tags.some((n) => slugify(n) === t.slug)).slice(0, 8);
    const exact = state.tags.some((t) => t.slug === slugify(q));
    const items = opts.map((t) => ({ v: t.name, label: `#${esc(t.name)}` }));
    if (!exact && slugify(q)) items.push({ v: q, label: `<span class="new">Criar #${esc(q)}</span>` });
    if (!items.length) return;
    hl = Math.min(hl, items.length - 1);
    const s = document.createElement('div');
    s.className = 'suggest';
    s.innerHTML = items.map((it, i) => `<button type="button" class="${i === hl ? 'hl' : ''}" data-v="${esc(it.v)}">${it.label}</button>`).join('');
    s.addEventListener('mousedown', (e) => { e.preventDefault(); const b = e.target.closest('[data-v]'); if (b) addTag(b.dataset.v); });
    tagBox.appendChild(s);
  };
  tagField.addEventListener('input', () => { hl = 0; drawSuggest(); });
  tagField.addEventListener('blur', () => setTimeout(() => tagBox.querySelector('.suggest')?.remove(), 120));
  tagField.addEventListener('keydown', (e) => {
    const s = tagBox.querySelector('.suggest');
    const btns = s ? [...s.querySelectorAll('button')] : [];
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!btns.length) return;
      hl = (hl + (e.key === 'ArrowDown' ? 1 : -1) + btns.length) % btns.length;
      drawSuggest();
    } else if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      if (btns[hl]) addTag(btns[hl].dataset.v);
      else addTag(tagField.value);
    } else if (e.key === 'Backspace' && !tagField.value && doc.tags.length) {
      doc.tags.pop(); drawTags(); markDirty();
    }
  });
  tagBox.addEventListener('click', (e) => { if (e.target === tagBox) tagField.focus(); });
  drawTags();

  /* --- capa --- */
  const drawCover = () => {
    const box = $('#coverBox');
    if (doc.cover_image) {
      box.innerHTML = `<div class="cover-box"><img src="${esc(doc.cover_image)}" alt="capa"><button class="btn sm" type="button" data-rm>${icon('x')}Remover</button></div>`;
      box.querySelector('[data-rm]').onclick = () => { doc.cover_image = null; drawCover(); markDirty(); };
    } else {
      box.innerHTML = `<div class="img-drop small" tabindex="0">${icon('image')}Enviar imagem de capa</div>`;
      bindDrop(box.querySelector('.img-drop'), async (file) => { doc.cover_image = await uploadImage(file); drawCover(); markDirty(); });
    }
  };
  drawCover();

  /* --- blocos --- */
  function bindDrop(el, onFile) {
    const run = async (file) => {
      if (!file) return;
      if (!file.type.startsWith('image/')) return toast('Escolha um arquivo de imagem', true);
      const parent = el.closest('.block, #coverBox') || el;
      const wait = document.createElement('div');
      wait.className = 'uploading';
      wait.innerHTML = '<div class="spinner"></div>';
      el.style.position = 'relative';
      el.appendChild(wait);
      try { await onFile(file); } catch (err) { handleErr(err); wait.remove(); }
      void parent;
    };
    el.addEventListener('click', async () => run(await pickFile()));
    el.addEventListener('keydown', async (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run(await pickFile()); } });
    el.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); el.classList.add('over'); } });
    el.addEventListener('dragleave', () => el.classList.remove('over'));
    el.addEventListener('drop', (e) => {
      if (!e.dataTransfer.files.length) return;
      e.preventDefault(); e.stopPropagation(); el.classList.remove('over');
      run(e.dataTransfer.files[0]);
    });
  }

  const drawBlocks = (focusIndex) => {
    blocksEl.innerHTML = '';
    doc.blocks.forEach((b, i) => {
      const el = document.createElement('div');
      el.className = `block ${b.type}`;
      el.dataset.i = i;
      el.innerHTML = `
        <div class="block-head">
          <span class="handle" draggable="true" title="Arrastar para reordenar">${icon('drag')}</span>
          <span class="kind">${BLOCK_LABEL[b.type]}</span>
          <div class="actions">
            <button class="btn icon ghost" data-act="up" title="Mover para cima" aria-label="Mover para cima" ${i === 0 ? 'disabled' : ''}>${icon('up')}</button>
            <button class="btn icon ghost" data-act="down" title="Mover para baixo" aria-label="Mover para baixo" ${i === doc.blocks.length - 1 ? 'disabled' : ''}>${icon('down')}</button>
            <button class="btn icon ghost" data-act="del" title="Remover bloco" aria-label="Remover bloco">${icon('trash')}</button>
          </div>
        </div>`;
      if (b.type === 'image') {
        const body = document.createElement('div');
        if (b.src) {
          body.innerHTML = `<div class="img-prev"><img src="${esc(b.src)}" alt=""><button class="btn sm replace" type="button">${icon('image')}Trocar</button></div>
            <div class="img-fields"><input class="input" data-f="caption" placeholder="Legenda (opcional)" value="${esc(b.caption || '')}"><input class="input" data-f="alt" placeholder="Descrição para acessibilidade" value="${esc(b.alt || '')}"></div>`;
          bindDrop(body.querySelector('.img-prev'), async (file) => { b.src = await uploadImage(file); drawBlocks(); markDirty(); });
          body.querySelectorAll('[data-f]').forEach((inp) => inp.addEventListener('input', () => { b[inp.dataset.f] = inp.value; markDirty(); }));
        } else {
          body.innerHTML = `<div class="img-drop" tabindex="0">${icon('image')}Clique ou arraste uma imagem aqui</div>`;
          bindDrop(body.querySelector('.img-drop'), async (file) => { b.src = await uploadImage(file); drawBlocks(); markDirty(); });
        }
        el.appendChild(body);
      } else {
        const t = document.createElement('textarea');
        t.className = 'bt';
        t.rows = 1;
        t.value = b.text || '';
        t.placeholder = b.type === 'heading' ? 'Subtítulo' : b.type === 'quote' ? 'Citação…' : 'Escreva aqui…';
        t.addEventListener('input', () => { b.text = t.value; autosize(t); markDirty(); });
        el.appendChild(t);
        requestAnimationFrame(() => autosize(t));
      }
      blocksEl.appendChild(el);
      const ins = document.createElement('div');
      ins.className = 'insert';
      ins.innerHTML = `<button class="btn sm" data-insert="${i + 1}" title="Inserir bloco aqui">${icon('plus')}</button>`;
      blocksEl.appendChild(ins);
    });
    if (focusIndex != null) {
      const target = blocksEl.querySelector(`.block[data-i="${focusIndex}"]`);
      target?.querySelector('textarea, .img-drop')?.focus();
      target?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  };

  const addBlock = (type, at = doc.blocks.length) => {
    doc.blocks.splice(at, 0, type === 'image' ? { type, src: '', caption: '', alt: '' } : { type, text: '' });
    drawBlocks(at);
    markDirty();
  };
  main.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', () => addBlock(b.dataset.add)));

  blocksEl.addEventListener('click', async (e) => {
    const ins = e.target.closest('[data-insert]');
    if (ins) {
      const at = Number(ins.dataset.insert);
      closeMenus();
      const pop = document.createElement('div');
      pop.className = 'menu-pop';
      pop.style.cssText = 'top:16px;left:50%;transform:translateX(-50%)';
      pop.innerHTML = Object.entries(BLOCK_LABEL).map(([k, l]) => `<button data-t="${k}">${icon(k)}${l}</button>`).join('');
      ins.parentElement.appendChild(pop);
      pop.setAttribute('data-menu', '');
      pop.addEventListener('click', (ev) => { const t = ev.target.closest('[data-t]'); if (t) { closeMenus(); addBlock(t.dataset.t, at); } });
      return;
    }
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const i = Number(btn.closest('.block').dataset.i);
    const act = btn.dataset.act;
    if (act === 'up' && i > 0) [doc.blocks[i - 1], doc.blocks[i]] = [doc.blocks[i], doc.blocks[i - 1]];
    if (act === 'down' && i < doc.blocks.length - 1) [doc.blocks[i + 1], doc.blocks[i]] = [doc.blocks[i], doc.blocks[i + 1]];
    if (act === 'del') {
      const b = doc.blocks[i];
      const empty = b.type === 'image' ? !b.src : !(b.text || '').trim();
      if (!empty && !(await confirmModal({ title: 'Remover bloco?', text: 'O conteúdo deste bloco será removido.', ok: 'Remover', danger: true }))) return;
      doc.blocks.splice(i, 1);
      if (!doc.blocks.length) doc.blocks.push({ type: 'text', text: '' });
    }
    drawBlocks();
    const moved = act === 'up' ? i - 1 : act === 'down' ? i + 1 : null;
    if (moved != null) blocksEl.querySelector(`.block[data-i="${moved}"] [data-act="${act}"]:not([disabled])`)?.focus();
    markDirty();
  });

  // Arrastar e soltar (mouse) para reordenar
  let dragFrom = null;
  blocksEl.addEventListener('dragstart', (e) => {
    const h = e.target.closest('.handle');
    if (!h) return;
    const block = h.closest('.block');
    dragFrom = Number(block.dataset.i);
    block.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(dragFrom));
    try { e.dataTransfer.setDragImage(block, 30, 20); } catch {}
  });
  const clearDrop = () => blocksEl.querySelectorAll('.drop-before, .drop-after').forEach((x) => x.classList.remove('drop-before', 'drop-after'));
  blocksEl.addEventListener('dragover', (e) => {
    if (dragFrom == null) return;
    const block = e.target.closest('.block');
    if (!block) return;
    e.preventDefault();
    clearDrop();
    const r = block.getBoundingClientRect();
    block.classList.add(e.clientY < r.top + r.height / 2 ? 'drop-before' : 'drop-after');
  });
  blocksEl.addEventListener('drop', (e) => {
    if (dragFrom == null) return;
    const block = e.target.closest('.block');
    if (!block) return;
    e.preventDefault();
    let to = Number(block.dataset.i) + (block.classList.contains('drop-after') ? 1 : 0);
    const [item] = doc.blocks.splice(dragFrom, 1);
    if (to > dragFrom) to--;
    doc.blocks.splice(to, 0, item);
    dragFrom = null;
    drawBlocks();
    markDirty();
  });
  blocksEl.addEventListener('dragend', () => { dragFrom = null; clearDrop(); blocksEl.querySelectorAll('.dragging').forEach((x) => x.classList.remove('dragging')); });

  drawBlocks();
  if (!doc.id) titleEl.focus();

  /* --- salvar / prévia / excluir --- */
  const payload = () => {
    const dt = new Date(`${$('#fDate').value}T${$('#fTime').value || '00:00'}`);
    return {
      title: doc.title.trim(),
      slug: slugify($('#fSlug').value) || slugify(doc.title) || undefined,
      excerpt: doc.excerpt,
      cover_image: doc.cover_image,
      blocks: doc.blocks.filter((b) => (b.type === 'image' ? b.src : (b.text || '').trim())),
      status: doc.status,
      published_at: isNaN(dt) ? null : dt.toISOString(),
      tags: doc.tags,
    };
  };
  const save = async () => {
    if (saving) return false;
    if (!doc.title.trim()) { toast('Dê um título ao post', true); titleEl.focus(); return false; }
    saving = true;
    saveState.textContent = 'salvando…';
    main.querySelectorAll('#bSave, #mSave').forEach((b) => (b.disabled = true));
    try {
      const body = payload();
      const r = doc.id
        ? await api(`/api/posts?id=${doc.id}`, { method: 'PUT', body })
        : await api('/api/posts', { method: 'POST', body });
      const wasNew = !doc.id;
      Object.assign(doc, { id: r.post.id, slug: r.post.slug, updated_at: r.post.updated_at });
      $('#fSlug').value = r.post.slug;
      slugTouched = true;
      markClean('salvo agora');
      api('/api/tags').then((t) => (state.tags = t.tags)).then(drawTags).catch(() => {});
      toast(doc.status === 'published' ? 'Post salvo e publicado' : 'Rascunho salvo');
      if (wasNew) {
        leaveGuard = null;
        history.replaceState(null, '', `#/posts/${doc.id}`);
        lastHash = location.hash;
        leaveGuard = async () => !dirty || confirmModal({ title: 'Sair sem salvar?', text: 'As alterações deste post serão perdidas.', ok: 'Sair', danger: true });
        $('.danger-zone').innerHTML = `<button class="btn danger sm" id="bDelete">${icon('trash')}Excluir post</button>`;
        $('#bDelete').onclick = del;
      }
      return true;
    } catch (err) {
      handleErr(err);
      saveState.textContent = 'erro ao salvar';
      return false;
    } finally {
      saving = false;
      main.querySelectorAll('#bSave, #mSave').forEach((b) => (b.disabled = false));
    }
  };
  const preview = async () => {
    const w = window.open('about:blank', '_blank');
    if (dirty || !doc.id) { if (!(await save())) { w?.close(); return; } }
    const url = `/p/${encodeURIComponent(doc.slug)}?preview=1`;
    if (w) w.location.href = url; else location.href = url;
  };
  async function del() {
    if (!(await confirmModal({ title: 'Excluir post?', text: `“${doc.title || 'Sem título'}” será apagado para sempre.`, ok: 'Excluir', danger: true }))) return;
    try {
      await api(`/api/posts?id=${doc.id}`, { method: 'DELETE' });
      dirty = false;
      leaveGuard = null;
      toast('Post excluído');
      location.hash = '#/posts';
    } catch (err) { handleErr(err); }
  }
  $('#bSave').onclick = save;
  $('#mSave').onclick = save;
  $('#bPreview').onclick = preview;
  $('#mPreview').onclick = preview;
  if ($('#bDelete')) $('#bDelete').onclick = del;
  main.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
  });
}

/* ------------------------------------------------------------------ *
 * Hashtags
 * ------------------------------------------------------------------ */
async function renderTags() {
  shell('hashtags', `<div class="boot" style="min-height:50vh"><div class="spinner"></div></div>`);
  try { await refreshMeta(); } catch (e) { return handleErr(e); }
  const main = shell('hashtags', `
    <div class="topbar"><h1>Hashtags <span class="badge">${state.tags.length}</span></h1></div>
    <div class="tags-wrap">
      <form class="tag-add"><input class="input" placeholder="Nova hashtag (ex.: leituras)" aria-label="Nova hashtag" maxlength="60"><button class="btn primary">${icon('plus')}Criar</button></form>
      <div class="tag-rows" id="rows"></div>
      <p class="hint" style="margin-top:14px">As hashtags funcionam como categorias. No blog, clicar numa hashtag mostra a lista só com os posts dela. Renomear atualiza todos os posts.</p>
    </div>`);
  const rows = main.querySelector('#rows');
  const draw = () => {
    if (!state.tags.length) { rows.innerHTML = `<div class="empty">Nenhuma hashtag ainda.</div>`; return; }
    rows.innerHTML = state.tags.map((t) => `
      <div class="tag-row" data-id="${t.id}">
        <span class="name">#${esc(t.name)}</span>
        <a class="slug" href="/lista?tag=${encodeURIComponent(t.slug)}" target="_blank" rel="noopener">/lista?tag=${esc(t.slug)}</a>
        <span class="n">${t.total_count} ${t.total_count === 1 ? 'post' : 'posts'}</span>
        <div class="acts">
          <button class="btn icon ghost" data-a="edit" title="Renomear" aria-label="Renomear">${icon('edit')}</button>
          <button class="btn icon ghost" data-a="del" title="Excluir" aria-label="Excluir">${icon('trash')}</button>
        </div>
      </div>`).join('');
  };
  draw();
  main.querySelector('.tag-add').addEventListener('submit', async (e) => {
    e.preventDefault();
    const inp = e.target.querySelector('input');
    const name = inp.value.replace(/^#+/, '').trim();
    if (!name) return;
    try {
      await api('/api/tags', { method: 'POST', body: { name } });
      inp.value = '';
      toast(`#${name} criada`);
      await refreshMeta();
      draw();
    } catch (err) { handleErr(err); }
  });
  rows.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const row = b.closest('.tag-row');
    const t = state.tags.find((x) => x.id === Number(row.dataset.id));
    if (b.dataset.a === 'del') {
      const txt = t.total_count ? `Ela será removida de ${t.total_count} ${t.total_count === 1 ? 'post' : 'posts'}. Os posts continuam existindo.` : 'Ela não está em nenhum post.';
      if (!(await confirmModal({ title: `Excluir #${t.name}?`, text: txt, ok: 'Excluir', danger: true }))) return;
      try { await api(`/api/tags?id=${t.id}`, { method: 'DELETE' }); toast('Hashtag excluída'); await refreshMeta(); draw(); } catch (err) { handleErr(err); }
    }
    if (b.dataset.a === 'edit') {
      row.innerHTML = `<form style="display:flex;gap:8px;flex:1;flex-wrap:wrap;align-items:center"><input class="input" value="${esc(t.name)}" maxlength="60" aria-label="Novo nome"><button class="btn primary sm">Salvar</button><button type="button" class="btn ghost sm" data-cancel>Cancelar</button></form>`;
      const f = row.querySelector('form');
      const inp = f.querySelector('input');
      inp.focus(); inp.select();
      f.querySelector('[data-cancel]').onclick = draw;
      f.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        try { await api(`/api/tags?id=${t.id}`, { method: 'PUT', body: { name: inp.value } }); toast('Hashtag renomeada'); await refreshMeta(); draw(); } catch (err) { handleErr(err); }
      });
    }
  });
}

/* ------------------------------------------------------------------ *
 * Bio
 * ------------------------------------------------------------------ */
async function renderBio() {
  shell('bio', `<div class="boot" style="min-height:50vh"><div class="spinner"></div></div>`);
  let bio;
  try {
    if (!state.counts) await refreshMeta();
    bio = (await api('/api/bio')).bio;
  } catch (e) { return handleErr(e); }
  let dirty = false;
  const main = shell('bio', `
    <div class="topbar">
      <h1>Bio</h1><span class="spacer"></span>
      <span class="save-state" id="st"></span>
      <a class="btn" href="/bio" target="_blank" rel="noopener">${icon('ext')}Ver página</a>
      <button class="btn primary" id="save">${icon('check')}Salvar</button>
    </div>
    <div class="bio-wrap">
      <div class="field">
        <span>Texto da página 澄ます</span>
        <textarea class="textarea" id="txt" placeholder="Explique o propósito do blog, o que significam sumasu e sumaseba…">${esc(bio.text || '')}</textarea>
        <p class="hint">Linha em branco separa parágrafos. Formatação: <code>**negrito**</code> <code>*itálico*</code> <code>[link](https://…)</code></p>
      </div>
      <div class="field"><span>Prévia</span>
        <div class="bio-preview"><div class="inner"><span class="jp">澄ます</span><div class="article" id="prev"></div></div></div>
      </div>
    </div>`);
  const txt = main.querySelector('#txt');
  const prev = main.querySelector('#prev');
  const st = main.querySelector('#st');
  const draw = () => (prev.innerHTML = paragraphs(txt.value) || '<p style="opacity:.5">(vazio)</p>');
  draw();
  leaveGuard = async () => !dirty || confirmModal({ title: 'Sair sem salvar?', text: 'As alterações da bio serão perdidas.', ok: 'Sair', danger: true });
  txt.addEventListener('input', () => { dirty = true; st.textContent = 'alterações não salvas'; st.className = 'save-state dirty'; draw(); });
  const save = async () => {
    try {
      await api('/api/bio', { method: 'PUT', body: { text: txt.value } });
      dirty = false;
      st.textContent = 'salvo agora';
      st.className = 'save-state';
      toast('Bio atualizada');
    } catch (err) { handleErr(err); }
  };
  main.querySelector('#save').onclick = save;
  txt.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); } });
}

/* ------------------------------------------------------------------ */
function handleErr(err) {
  if (err.status === 401) { leaveGuard = null; return renderLogin(); }
  console.error(err);
  toast(err.message || 'Algo deu errado', true);
}

(async () => {
  try {
    const me = await api('/api/auth');
    if (!me.admin) return renderLogin(me.configured);
    route();
  } catch (e) {
    app.className = 'boot';
    app.innerHTML = `<div class="notice" style="max-width:420px">Não foi possível falar com o servidor: ${esc(e.message)}</div>`;
  }
})();
