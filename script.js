// ExpiryCheck — single-page app. Pages switch with the URL hash: #dashboard, #inventory, #product?id=..., #settings

// ===== Mock data + localStorage helpers =====
const KEY = 'ec_products', SKEY = 'ec_settings';

// Formats a Date as YYYY-MM-DD using local time
const pad = n => String(n).padStart(2, '0');
const isoDate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// Returns today's date shifted by n days (used so sample data always has a status mix)
const offset = n => { const d = new Date(); d.setDate(d.getDate() + n); return isoDate(d); };
// Generates a simple unique id
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// [name, category, quantity, days until expiry, days since added, notes]
const SEED = [
  ['Lucky Me Pancit Canton', 'Food', 36, 180, -1, 'Best seller, restock weekly'],
  ['Bear Brand Powdered Milk 33g', 'Drinks', 20, 5, -2, ''],
  ['Century Tuna Flakes', 'Food', 18, 400, -3, ''],
  ['Safeguard Soap', 'Cosmetics', 12, 300, -4, ''],
  ['Biogesic Paracetamol 500mg', 'Medicine', 30, 2, -5, 'Keep away from sunlight'],
  ['Zonrox Bleach 1L', 'Cleaning Products', 6, -4, -40, ''],
  ['Coca-Cola 1.5L', 'Drinks', 10, 45, -6, ''],
  ['Premium Organic Almond Milk', 'Drinks', 4, 3, 0, 'Refrigerate after opening'],
  ['Gardenia Classic White Bread', 'Food', 5, -1, -6, 'Check for mold'],
  ['Nescafé 3-in-1 Original', 'Drinks', 40, 6, -8, ''],
  ['Skyflakes Crackers', 'Food', 25, 90, -9, ''],
  ['Alaska Evaporated Milk', 'Food', 15, -10, -60, ''],
  ['Neozep Forte', 'Medicine', 20, -2, -90, 'Return to supplier'],
  ['Joy Dishwashing Liquid', 'Cleaning Products', 8, 365, -10, ''],
  ['Palmolive Shampoo Sachet', 'Cosmetics', 48, 200, -11, ''],
  ['Magnolia Fresh Milk 1L', 'Drinks', 3, 1, -1, 'Refrigerated'],
  ['Argentina Corned Beef', 'Food', 14, 250, -12, ''],
  ['Kopiko Brown Coffee', 'Drinks', 30, 12, -13, ''],
  ['Colgate Toothpaste', 'Cosmetics', 9, 500, -14, ''],
  ['Fresh Eggs (1 tray)', 'Others', 2, 6, -3, ''],
];

// Builds the sample product list
function seedProducts() {
  return SEED.map(([name, category, quantity, exp, added, notes], i) => ({
    id: 'p' + (i + 1), name, category, quantity, expiryDate: offset(exp), notes, dateAdded: offset(added),
  }));
}

// Reads products; seeds sample data on the very first visit
function getProducts() {
 try {
    const raw = localStorage.getItem(KEY);

    if (raw !== null) {
      const list = JSON.parse(raw);
      if (Array.isArray(list)) return list;
    }
  } catch (e) {}

  saveProducts([]);
  return [];
}  

// Saves products to localStorage
function saveProducts(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {} }

// Reads settings with defaults (theme + "expiring soon" threshold in days)
function getSettings() {
  let s = {}; try { s = JSON.parse(localStorage.getItem(SKEY) || '{}'); } catch (e) {}
  return { theme: 'light', threshold: 7, motion: true, storeName: '', sidebarHidden: false, ...s };
}
// Saves settings to localStorage
function saveSettings(s) { try { localStorage.setItem(SKEY, JSON.stringify(s)); } catch (e) {} }

// ===== Shared helpers: status logic, layout, modals, toasts, product form =====
const $ = (s, r = document) => r.querySelector(s);
// Escapes user text before putting it into HTML
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CATS = ['Food', 'Drinks', 'Cosmetics', 'Medicine', 'Cleaning Products', 'Others'];
const ICON = { Food: '🍜', Drinks: '🥤', Cosmetics: '🧼', Medicine: '💊', 'Cleaning Products': '🧴', Others: '📦' };
const STATUS = { valid: 'Valid', soon: 'Expiring Soon', expired: 'Expired' };

// Turns "YYYY-MM-DD" into a local Date at midnight
const parseDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
// Today at midnight
const today = () => { const t = new Date(); t.setHours(0, 0, 0, 0); return t; };
// Whole days until expiry (negative = already expired)
const daysLeft = p => Math.round((parseDate(p.expiryDate) - today()) / 864e5);
// Status is always calculated, never typed by the user
function statusOf(p) { const d = daysLeft(p); return d < 0 ? 'expired' : d <= getSettings().threshold ? 'soon' : 'valid'; }
// Readable date, e.g. "Oct 12, 2026"
const fmtDate = s => parseDate(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
// "Expires in 3 days" / "Expired 2 days ago"
function daysText(p) {
  const d = daysLeft(p);
  if (d < 0) return `Expired ${-d} day${d === -1 ? '' : 's'} ago`;
  return d === 0 ? 'Expires today' : `Expires in ${d} day${d === 1 ? '' : 's'}`;
}
// Low-stock tag (quantity 3 or less)
const LOW_STOCK = 3;
const lowTag = p => p.quantity <= LOW_STOCK ? `<span class="low">${p.quantity === 0 ? 'Out of stock' : 'Low stock'}</span>` : '';
// % of shelf life left, from the date added to the expiry date
function lifePct(p) {
  const total = Math.round((parseDate(p.expiryDate) - parseDate(p.dateAdded)) / 864e5), left = daysLeft(p);
  if (left <= 0) return 0;
  if (total <= 0) return 100;
  return Math.max(4, Math.min(100, Math.round(left / total * 100)));
}
// Small colored progress bar (green / yellow / red follows the status)
const lifeBar = p => `<div class="life" role="img" aria-label="${lifePct(p)}% shelf life left"><span class="${statusOf(p)}" style="width:${lifePct(p)}%"></span></div>`;
// Column sorters for the inventory table
const SORTERS = {
  name: (a, b) => a.name.localeCompare(b.name),
  category: (a, b) => a.category.localeCompare(b.category),
  quantity: (a, b) => a.quantity - b.quantity,
  expiry: (a, b) => a.expiryDate.localeCompare(b.expiryDate),
  status: (a, b) => daysLeft(a) - daysLeft(b),
};
const pill = p => { const s = statusOf(p); return `<span class="pill ${s}">${STATUS[s]}</span>`; };
// Counts products per status
function counts(list) { const c = { total: list.length, valid: 0, soon: 0, expired: 0 }; list.forEach(p => c[statusOf(p)]++); return c; }

// Four summary cards; each links to the inventory filtered by that status
function statCards(c, labels) {
  const keys = [['total', ''], ['valid', 'valid'], ['soon', 'soon'], ['expired', 'expired']];
  return `<div class="stats">${keys.map(([k, s], i) =>
    `<a class="stat ${s}" href="#inventory${s ? '?status=' + s : ''}"><span>${labels[i]}${s === 'soon' ? ' ⚠️' : ''}</span><strong>${c[k]}</strong></a>`).join('')}</div>`;
}

// Donut chart of Valid / Expiring Soon / Expired (CSS only, with a text legend)
function healthChart(c) {
  if (!c.total) return '';
  const a = c.valid / c.total * 100, b = a + c.soon / c.total * 100;
  const pct = n => Math.round(n / c.total * 100) + '%';
  return `<div class="health"><div class="donut" role="img" aria-label="${c.valid} valid, ${c.soon} expiring soon, ${c.expired} expired" style="background:conic-gradient(var(--green) 0 ${a}%,var(--yellow-dot) ${a}% ${b}%,var(--red) ${b}% 100%)"><span>${pct(c.valid)}<small>valid</small></span></div>
    <ul class="legend"><li><span class="dot valid"></span>${STATUS.valid}: ${c.valid} (${pct(c.valid)})</li><li><span class="dot soon"></span>${STATUS.soon}: ${c.soon} (${pct(c.soon)})</li><li><span class="dot expired"></span>${STATUS.expired}: ${c.expired} (${pct(c.expired)})</li></ul></div>`;
}

// Draws the sidebar and wires up the mobile drawer
function layout() {
  const page = currentRoute;
  const links = [['home', '#home', '🏠', 'Home'], ['dashboard', '#dashboard', '▦', 'Dashboard'], ['inventory', '#inventory', '📦', 'Inventory'], ['settings', '#settings', '⚙️', 'Settings']];
  $('#sidebar').innerHTML = `<div class="logo"><div>⏳ <span class="label">ExpiryCheck</span>${getSettings().storeName ? `<small class="store-name label">${esc(getSettings().storeName)}</small>` : ''}</div></div>
    <nav class="nav" aria-label="Main">${links.map(([k, h, i, l]) =>
      `<a href="${h}" class="${k === page ? 'active' : ''}" ${k === page ? 'aria-current="page"' : ''} title="${l}"><span class="ico">${i}</span><span class="label">${l}</span></a>`).join('')}</nav>`;
  document.body.classList.toggle('sidebar-hidden', getSettings().sidebarHidden);
  $('#overlay').onclick = () => document.body.classList.remove('nav-open');
}
// Phones: opens/closes the slide-in drawer. Tablet/desktop: hides or shows the sidebar (remembered).
function toggleSidebar() {
  if (matchMedia('(max-width:767px)').matches) { document.body.classList.toggle('nav-open'); return; }
  const s = getSettings(); s.sidebarHidden = !s.sidebarHidden; saveSettings(s);
  document.body.classList.toggle('sidebar-hidden', s.sidebarHidden);
}
const menuBtn = () => `<button class="icon-btn menu-btn" onclick="toggleSidebar()" aria-label="Show or hide menu" title="Show or hide menu">☰</button>`;
// Two-letter initials for the profile avatar (falls back to SO = Store Owner)
const initials = n => (n.trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2) || 'SO').toUpperCase();

// ----- Modal (closes with X, Cancel, Esc, or overlay click; traps focus) -----
let lastFocus;
function openModal(title, body) {
  closeModal(); lastFocus = document.activeElement;
  const m = document.createElement('div'); m.className = 'modal-bg'; m.id = 'modal';
  m.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="mt">
    <div class="modal-head"><h3 id="mt">${esc(title)}</h3><button type="button" class="icon-btn" data-close aria-label="Close">✕</button></div>${body}</div>`;
  m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) closeModal(); });
  document.body.append(m);
  (m.querySelector('input,select,#yes') || m.querySelector('button')).focus();
  return m;
}
function closeModal() { const m = $('#modal'); if (m) { m.remove(); lastFocus && lastFocus.focus && lastFocus.focus(); } }
document.addEventListener('keydown', e => {
  const m = $('#modal'); if (!m) return;
  if (e.key === 'Escape') closeModal();
  if (e.key === 'Tab') {
    const f = [...m.querySelectorAll('button,input,select,textarea')].filter(x => !x.disabled);
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});
// Yes/No confirmation (msg may contain escaped HTML)
function confirmModal(msg, onYes, label = 'Delete') {
  const m = openModal('Please confirm', `<p>${msg}</p><div class="modal-actions"><button class="btn" data-close>Cancel</button><button class="btn danger" id="yes">${label}</button></div>`);
  m.querySelector('#yes').onclick = () => { closeModal(); onYes(); };
}
// Small notification at the bottom
// Toast with an Undo button (stays 6 seconds)
function toastUndo(msg, onUndo) {
  const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status');
  t.append(msg + ' ');
  const b = document.createElement('button'); b.type = 'button'; b.className = 'toast-undo'; b.textContent = 'Undo';
  b.onclick = () => { t.remove(); onUndo(); };
  t.append(b); document.body.append(t); setTimeout(() => t.remove(), 6000);
}
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.append(t); setTimeout(() => t.remove(), 2500); }

// ----- Add / Edit product form with client-side validation -----
function productForm(p, onDone) {
  const e = p || {};
  const m = openModal(p ? 'Edit product' : 'Add product', `<form id="pf" novalidate>
    <label>Product name<input name="name" value="${esc(e.name)}" maxlength="60"></label><small class="err" data-for="name"></small>
    <label>Category<select name="category"><option value="">Select a category</option>${CATS.map(c => `<option ${c === e.category ? 'selected' : ''}>${c}</option>`).join('')}</select></label><small class="err" data-for="category"></small>
    <div class="row2">
      <div><label>Quantity<input name="quantity" type="number" min="0" step="1" value="${e.quantity ?? ''}"></label><small class="err" data-for="quantity"></small></div>
      <div><label>Expiry date<input name="expiryDate" type="date" value="${e.expiryDate || ''}"></label><small class="err" data-for="expiryDate"></small></div>
    </div>
    <label>Notes (optional)<textarea name="notes" rows="2">${esc(e.notes)}</textarea></label>
    <div class="modal-actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn primary" id="save">Save product</button></div>
  </form>`);
  const f = m.querySelector('#pf'), touched = new Set();

  // Validates every field, shows inline errors, enables Save only when valid
  function check() {
    const v = Object.fromEntries(new FormData(f)), er = {};
    const n = v.name.trim();
    if (n.length < 2 || n.length > 60) er.name = 'Name must be 2–60 characters.';
    if (!v.category) er.category = 'Choose a category.';
    if (v.quantity === '' || !Number.isInteger(+v.quantity) || +v.quantity < 0) er.quantity = 'Enter a whole number, 0 or higher.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v.expiryDate)) er.expiryDate = 'Choose a valid date.';
    f.querySelectorAll('.err').forEach(s => { const k = s.dataset.for; s.textContent = touched.has(k) ? er[k] || '' : ''; s.classList.remove('warn'); });
    // Past date is allowed, but warn the user
    if (!er.expiryDate && touched.has('expiryDate') && parseDate(v.expiryDate) < today()) {
      const s = f.querySelector('[data-for=expiryDate]'); s.textContent = 'This date has already passed.'; s.classList.add('warn');
    }
    const ok = !Object.keys(er).length;
    m.querySelector('#save').disabled = !ok;
    return ok && v;
  }
  ['input', 'change', 'focusout'].forEach(t => f.addEventListener(t, ev => { if (ev.target.name) { touched.add(ev.target.name); check(); } }));
  check();

  f.onsubmit = ev => {
    ev.preventDefault(); const v = check(); if (!v) return;
    const list = getProducts();
    const data = { name: v.name.trim(), category: v.category, quantity: +v.quantity, expiryDate: v.expiryDate, notes: v.notes.trim() };
    if (p) Object.assign(list.find(x => x.id === p.id), data);
    else list.push({ id: uid(), dateAdded: isoDate(new Date()), ...data });
    saveProducts(list); closeModal(); toast(p ? 'Product updated' : 'Product added'); onDone && onDone();
  };
}

// Asks for confirmation, then deletes
function deleteProduct(p, onDone) {
  confirmModal(`Are you sure you want to delete <b>${esc(p.name)}</b>?`, () => {
    const all = getProducts(), idx = all.findIndex(x => x.id === p.id);
    saveProducts(all.filter(x => x.id !== p.id));
    // Undo puts the product back in its old position and redraws the current page
    toastUndo('Product deleted', () => { const cur = getProducts(); cur.splice(Math.min(idx, cur.length), 0, p); saveProducts(cur); router(); });
    onDone && onDone();
  });
}

// Asks for confirmation, then deletes several products at once (with Undo)
function deleteMany(ids, onDone) {
  const n = ids.length; if (!n) return;
  confirmModal(`Delete <b>${n} product${n > 1 ? 's' : ''}</b>? You can undo right after.`, () => {
    const all = getProducts();
    const removed = all.map((p, idx) => ({ p, idx })).filter(x => ids.includes(x.p.id));
    saveProducts(all.filter(x => !ids.includes(x.id)));
    // Undo re-inserts each product at its old position, in order
    toastUndo(`${n} product${n > 1 ? 's' : ''} deleted`, () => { const cur = getProducts(); removed.forEach(({ p, idx }) => cur.splice(Math.min(idx, cur.length), 0, p)); saveProducts(cur); router(); });
    onDone && onDone();
  });
}

// One table row used on the Dashboard and Inventory
function productCell(p) {
  return `<td data-label="Product"><a class="prod" href="#product?id=${p.id}"><span class="thumb" aria-hidden="true">${ICON[p.category]}</span>${esc(p.name)}</a></td>
    <td data-label="Category">${p.category}</td><td data-label="Quantity">${p.quantity} ${lowTag(p)}</td><td data-label="Expiry date"><div class="exp">${fmtDate(p.expiryDate)}${lifeBar(p)}</div></td>`;
}

// Closes open dropdowns (bell + row menu) when clicking elsewhere or pressing Esc
function closeMenus() {
  $('#rowmenu')?.remove();
  [['#notif', '#bell'], ['#pmenu', '#profile']].forEach(([m, b]) => { const d = $(m); if (d) { d.hidden = true; $(b)?.setAttribute('aria-expanded', 'false'); } });
}
document.addEventListener('click', closeMenus);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenus(); });

// =====================================================================
// PAGE 1: Dashboard
// =====================================================================
function dashboardPage() {
  const byUrgency = (a, b) => daysLeft(a) - daysLeft(b);
  const list = getProducts(), c = counts(list);
  const flagged = list.filter(p => statusOf(p) !== 'valid').sort(byUrgency);   // for the bell
  const critical = list.filter(p => daysLeft(p) <= 3).sort(byUrgency);         // expired or ≤3 days
  const recent = [...list].sort((a, b) => b.dateAdded.localeCompare(a.dateAdded)).slice(0, 5);

  $('#main').innerHTML = `
  <header class="topbar">${menuBtn()}
    
<div class="top-search-wrap">
  <form class="search" id="topsearch" role="search">
    <span aria-hidden="true">🔍</span>
    <input name="search" placeholder="Search products..." aria-label="Search products">
  </form>
  <p id="topsearchMessage" class="search-message" aria-live="polite"></p>
</div>

    <div class="bell-wrap">
      <button class="icon-btn" id="bell" aria-label="Notifications (${flagged.length})" aria-expanded="false" aria-haspopup="true">🔔${flagged.length ? `<span class="badge">${flagged.length}</span>` : ''}</button>
    
<div class="dropdown" id="notif" hidden>${flagged.length ? flagged.map(p =>
  `<a href="#product?id=${p.id}">
    <span class="dot ${statusOf(p)}"></span>
    <strong>${esc(p.name)}</strong>
    <small>${statusOf(p) === 'expired'
      ? '⚠️ This product has expired.'
      : '⏳ ' + daysText(p)}</small>
  </a>`).join('') : '<p class="muted">✅ No alerts right now.</p>'}</div>
</div>  
    <div class="profile-wrap">
      <button class="profile" id="profile" aria-label="Profile menu" aria-expanded="false" aria-haspopup="true"><span class="avatar">${esc(initials(getSettings().storeName))}</span><span class="label">${esc(getSettings().storeName || 'Store Owner')}</span> ▾</button>
      <div class="dropdown" id="pmenu" hidden>
        <a href="#settings">✏️ Edit store name</a>
        <a href="#settings">⚙️ Settings</a>
        <button id="themeBtn">${getSettings().theme === 'dark' ? '☀️ Switch to light mode' : '🌙 Switch to dark mode'}</button>
      </div>
    </div>
  </header>

  <section class="panel"><h1>Overview</h1>${statCards(c, ['Total inventory', 'Valid products', 'Expiring soon', 'Expired'])}${healthChart(c)}</section>

  <div class="dash-grid">
    <section><h2>Recently added products</h2>
      <div class="card table-wrap"><table class="table responsive">
        <thead><tr><th>Product info</th><th>Category</th><th>Quantity</th><th>Expiry date</th><th><span class="sr">Status</span></th></tr></thead>
        <tbody>${recent.map(p => `<tr>${productCell(p)}<td data-label="Status"><span class="dot ${statusOf(p)}" title="${STATUS[statusOf(p)]}"></span><span class="sr">${STATUS[statusOf(p)]}</span></td></tr>`).join('')
          || '<tr><td colspan="5" class="empty">No products yet. Add one from the Inventory page.</td></tr>'}</tbody>
      </table></div>
    </section>
    <section><h2>Critical expiration alert</h2>
      <div class="card alerts">${critical.length ? critical.map(p =>
        `<a class="alert-item" href="#product?id=${p.id}"><span class="dot ${statusOf(p)}"></span><span><b>${esc(p.name)}</b><small class="${statusOf(p)}-text">${daysText(p)}</small></span></a>`).join('')
        : '<p class="empty">✅ Nothing expires in the next 3 days.</p>'}</div>
    </section>
  </div>`;

  // Search: go to Inventory with the search term
 
const topSearch = $('#topsearch');
const searchInput = topSearch.querySelector('input[name="search"]');
const searchMessage = $('#topsearchMessage');

// Check product while typing
searchInput.oninput = () => {
  const value = searchInput.value.trim();

  searchMessage.textContent = '';
  searchMessage.className = 'search-message';

  if (!value) return;

  const products = getProducts();

  const found = products.some(p =>
    p.name.toLowerCase().includes(value.toLowerCase())
  );

  if (found) {
    searchMessage.textContent = '✓ Product found!';
    searchMessage.classList.add('success');
  } else {
    searchMessage.textContent = '✕ Product not registered in the system.';
    searchMessage.classList.add('error');
  }
};

// Navigate when Enter is pressed
topSearch.onsubmit = e => {
  e.preventDefault();

  const value = searchInput.value.trim();
  if (!value) return;

  const products = getProducts();

  const found = products.some(p =>
    p.name.toLowerCase().includes(value.toLowerCase())
  );

  if (found) {
    searchMessage.textContent = '✓ Product found! Opening inventory...';
    searchMessage.className = 'search-message success';

    setTimeout(() => {
      location.hash = '#inventory?search=' + encodeURIComponent(value);
    }, 1000);
  } else {
    searchMessage.textContent = '✕ Product not registered in the system.';
    searchMessage.className = 'search-message error';
  }
};



  // Notification dropdown toggle
  const bell = $('#bell'), dd = $('#notif');
  bell.onclick = e => { e.stopPropagation(); const open = dd.hidden; closeMenus(); dd.hidden = !open; bell.setAttribute('aria-expanded', open); };
  // Profile dropdown toggle + dark mode shortcut
  const prof = $('#profile'), pm = $('#pmenu');
  prof.onclick = e => { e.stopPropagation(); const open = pm.hidden; closeMenus(); pm.hidden = !open; prof.setAttribute('aria-expanded', open); };
  $('#themeBtn').onclick = () => { const s = getSettings(); s.theme = s.theme === 'dark' ? 'light' : 'dark'; saveSettings(s); document.documentElement.dataset.theme = s.theme; };
}

// =====================================================================
// PAGE 2: Product Inventory
// =====================================================================

function inventoryPage(params) {
  const st = { search: params.get('search') || '', cat: '', status: params.get('status') || '', page: 1, sort: 'expiry', dir: 1, sel: new Set(), viewKey: '', selecting: false };
  const PER_PAGE = 5;

  $('#main').innerHTML = `
  <header class="page-head">${menuBtn()}<h1>Product Inventory</h1><button class="btn primary" id="add">+ Add product</button></header>
  <div id="stats"></div>
  <div class="card filters">
    <label class="search"><span aria-hidden="true">🔍</span><input id="fs" placeholder="Filter by product name..." aria-label="Filter by product name"></label>
    <select id="fc" aria-label="Filter by category"><option value="">All categories</option>${CATS.map(c => `<option>${c}</option>`).join('')}</select>
    <select id="fst" aria-label="Filter by status"><option value="">All status</option><option value="valid">Valid</option><option value="soon">Expiring Soon</option><option value="expired">Expired</option></select>

    <button class="btn btn-secondary" id="clearFilters" type="button">
      Clear All Filters
    </button>
    <button class="btn" id="selectMode" type="button" aria-pressed="false">Select</button>
  </div>
  <div class="card table-wrap" id="invCard">
    <div class="bulk">
      <label class="bulk-all"><input type="checkbox" id="selAll"> Select all on this page</label>
      <span id="bulkCount" aria-live="polite"></span>
      <button class="btn danger" id="bulkDel" type="button" hidden></button>
    </div>
    <table class="table responsive">
      <thead><tr><th class="chk"><span class="sr">Select</span></th>${[['name', 'Product name'], ['category', 'Category'], ['quantity', 'Quantity'], ['expiry', 'Expiry date'], ['status', 'Status']].map(([k, l]) => `<th><button class="sort" data-sort="${k}">${l} <span class="arr"></span></button></th>`).join('')}<th><span class="sr">Actions</span></th></tr></thead>
      <tbody id="rows"></tbody>
    </table>
    <nav class="pager" id="pager" aria-label="Pages"></nav>
  </div>`;


  $('#fs').value = st.search; $('#fst').value = st.status;
  $('#fs').oninput = e => { st.search = e.target.value; st.page = 1; render(); };
  $('#fc').onchange = e => { st.cat = e.target.value; st.page = 1; render(); };
  $('#fst').onchange = e => { st.status = e.target.value; st.page = 1; render(); };

  // Clear all inventory filters
  $('#clearFilters').onclick = () => {
    st.search = '';
    st.cat = '';
    st.status = '';
    st.page = 1;

    $('#fs').value = '';
    $('#fc').value = '';
    $('#fst').value = '';

    render();
  };

  $('#add').onclick = () => productForm(null, render);
  // Click a column title to sort; click again to reverse
  document.querySelector('.table thead').onclick = e => {
    const b = e.target.closest('[data-sort]'); if (!b) return;
    st.dir = st.sort === b.dataset.sort ? -st.dir : 1; st.sort = b.dataset.sort; st.page = 1; render();
  };

  // Applies all filters together, then paginates
  function render() {
    const all = getProducts();
    $('#stats').innerHTML = statCards(counts(all), ['Total products', 'Valid products', 'Expiring soon', 'Expired']);
    const term = st.search.trim().toLowerCase();
    const list = all.filter(p => p.name.toLowerCase().includes(term) && (!st.cat || p.category === st.cat) && (!st.status || statusOf(p) === st.status))
                    .sort((a, b) => SORTERS[st.sort](a, b) * st.dir);
    const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
    st.page = Math.min(st.page, pages);
    const rows = list.slice((st.page - 1) * PER_PAGE, st.page * PER_PAGE);

    // Show the sort arrow on the active column
    document.querySelectorAll('.sort').forEach(b => {
      const on = b.dataset.sort === st.sort;
      b.querySelector('.arr').textContent = on ? (st.dir > 0 ? '▲' : '▼') : '';
      b.closest('th').setAttribute('aria-sort', on ? (st.dir > 0 ? 'ascending' : 'descending') : 'none');
    });
    // Selection only lives while the same search, filters, and page are shown
    const key = [term, st.cat, st.status, st.page].join('|');
    if (key !== st.viewKey) { st.sel.clear(); st.viewKey = key; }
    const ids = new Set(rows.map(p => p.id));
    st.sel = new Set([...st.sel].filter(id => ids.has(id)));
    $('#rows').innerHTML = rows.map(p => `<tr><td class="chk" data-label="Select"><input type="checkbox" data-sel="${p.id}" aria-label="Select ${esc(p.name)}" ${st.sel.has(p.id) ? 'checked' : ''}></td>${productCell(p)}<td data-label="Status">${pill(p)}</td>
      <td class="act"><button class="icon-btn" data-menu="${p.id}" aria-label="Actions for ${esc(p.name)}" aria-haspopup="menu">⋯</button></td></tr>`).join('')
      || '<tr><td colspan="7" class="empty">No products match your filters. Try a different search or category.</td></tr>';

  
$('#pager').innerHTML =
  `<button class="pg" data-p="${st.page - 1}" ${st.page === 1 ? 'disabled' : ''} aria-label="Previous page">&lt;</button>`
  + `<button class="pg on" aria-current="page">${st.page}</button>`
  + `<button class="pg" data-p="${st.page + 1}" ${st.page === pages ? 'disabled' : ''} aria-label="Next page">&gt;</button>`;
    syncBulk(rows.length);
  }

  // Updates the bulk bar: count, Delete button, and the select-all checkbox state
  function syncBulk(shown) {
    const n = st.sel.size, all = $('#selAll');
    all.disabled = !shown; all.checked = shown > 0 && n === shown; all.indeterminate = n > 0 && n < shown;
    $('#bulkCount').textContent = n ? `${n} selected` : '';
    const b = $('#bulkDel'); b.hidden = !n; b.textContent = `Delete selected (${n})`;
  }
  $('#selAll').onchange = e => {
    document.querySelectorAll('[data-sel]').forEach(c => { c.checked = e.target.checked; e.target.checked ? st.sel.add(c.dataset.sel) : st.sel.delete(c.dataset.sel); });
    syncBulk(document.querySelectorAll('[data-sel]').length);
  };
  $('#rows').onchange = e => {
    const c = e.target.closest('[data-sel]'); if (!c) return;
    c.checked ? st.sel.add(c.dataset.sel) : st.sel.delete(c.dataset.sel);
    syncBulk(document.querySelectorAll('[data-sel]').length);
  };
  // "Select" turns on selection mode (checkboxes + bulk bar); "Cancel" hides them again
  function setSelecting(on) {
    st.selecting = on; if (!on) st.sel.clear();
    $('#invCard').classList.toggle('selecting', on);
    const b = $('#selectMode'); b.textContent = on ? 'Cancel' : 'Select'; b.setAttribute('aria-pressed', on);
    render();
  }
  $('#selectMode').onclick = () => setSelecting(!st.selecting);
  $('#bulkDel').onclick = () => deleteMany([...st.sel], () => { setSelecting(false); });

  $('#pager').onclick = e => { const b = e.target.closest('[data-p]'); if (b && !b.disabled) { st.page = +b.dataset.p; render(); } };

  // "⋯" row action menu: View details / Edit / Delete
  $('#rows').onclick = e => {
    const btn = e.target.closest('[data-menu]'); if (!btn) return;
    e.stopPropagation(); $('#rowmenu')?.remove();
    const p = getProducts().find(x => x.id === btn.dataset.menu);
    const m = document.createElement('div');
    m.className = 'dropdown menu'; m.id = 'rowmenu'; m.setAttribute('role', 'menu');
    m.innerHTML = `<a role="menuitem" href="#product?id=${p.id}">View details</a><button role="menuitem" data-a="edit">Edit</button><button role="menuitem" class="danger-text" data-a="del">Delete</button>`;
    btn.parentElement.append(m); m.querySelector('a').focus();
    m.onclick = ev => { const a = ev.target.dataset.a; m.remove(); if (a === 'edit') productForm(p, render); if (a === 'del') deleteProduct(p, render); };
  };

  render();
}

// =====================================================================
// PAGE 3: Product Details
// =====================================================================
const TIPS = {
  valid: 'In good condition. No action needed yet.',
  soon: 'Sell or use soon. Move it to the front of the shelf.',
  expired: 'Remove from the shelf and dispose of it safely.',
};

function productPage(params) {
  const id = params.get('id');
  const p = getProducts().find(x => x.id === id);
  const head = `<header class="page-head">${menuBtn()}<a class="back" href="#inventory">← Back to inventory</a></header>`;
  if (!p) {
    $('#main').innerHTML = `${head}<div class="card empty"><h2>Product not found</h2><p>It may have been deleted.</p><a class="btn primary" href="#inventory">Go to inventory</a></div>`;
    return;
  }
  const s = statusOf(p);
  $('#main').innerHTML = `${head}
  <p class="muted label-sm">product</p><h1 class="pname">${esc(p.name)}</h1>
  <div class="detail-grid">
    <section class="card">
      <span class="badge-status ${s}">${STATUS[s].toUpperCase()}</span>
      <div class="hero" aria-hidden="true">${ICON[p.category]}</div>
      <div class="kv"><div><small>Category</small><b>${p.category}</b></div><div><small>Quantity</small><b>${p.quantity} ${lowTag(p)}</b></div></div>
      <div class="kv"><div><small>Expiry date</small><b>${fmtDate(p.expiryDate)}</b></div><div><small>Date added</small><b>${fmtDate(p.dateAdded)}</b></div></div>
      <div class="kv"><div style="grid-column:1/-1"><small>Shelf life remaining</small>${lifeBar(p)}</div></div>
    </section>
    <div class="side">
      <section class="card"><h3>Current stock</h3>
        <div class="stock"><button class="icon-btn" id="minus" aria-label="Decrease stock" ${p.quantity === 0 ? 'disabled' : ''}>−</button><strong aria-live="polite">${p.quantity}</strong><button class="icon-btn" id="plus" aria-label="Increase stock">+</button></div>
      </section>
      <section class="card"><h3>Product context</h3>
        <p class="${s}-text"><b>${daysText(p)}</b></p><p>${TIPS[s]}</p>${p.quantity <= LOW_STOCK ? `<p class="expired-text"><b>${p.quantity === 0 ? 'Out of stock.' : 'Low stock.'}</b> Consider restocking soon.</p>` : ''}
        <p class="muted">${p.notes ? esc(p.notes) : 'No notes added.'}</p>
      </section>
    </div>
  </div>
  <div class="card action-bar ${s}">
    <span class="ab-msg">${s === 'valid' ? '✅ This product is in good condition' : '⚠️ Immediate Attention Required'}</span>
    <div><button class="btn" id="edit">Edit product</button><button class="btn danger" id="del">Delete product</button></div>
  </div>`;

  const again = () => productPage(params);
  // Updates stock by +1 / -1 (never below 0)
  const changeStock = n => { const l = getProducts(), x = l.find(x => x.id === id); x.quantity = Math.max(0, x.quantity + n); saveProducts(l); again(); };
  $('#minus').onclick = () => changeStock(-1);
  $('#plus').onclick = () => changeStock(1);
  $('#edit').onclick = () => productForm(p, again);
  $('#del').onclick = () => deleteProduct(p, () => setTimeout(() => location.hash = '#inventory', 700));
}

// Checks backup data and keeps only well-formed products
function cleanImport(data) {
  if (!Array.isArray(data)) return null;
  const dateOk = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(new Date(d));
  return data.filter(p => p && typeof p.name === 'string' && p.name.trim().length >= 2 && CATS.includes(p.category) && Number.isInteger(p.quantity) && p.quantity >= 0 && dateOk(p.expiryDate))
    .map((p, i) => ({ id: String(p.id || 'i' + Date.now() + i), name: p.name.trim().slice(0, 60), category: p.category, quantity: p.quantity,
      expiryDate: p.expiryDate, notes: String(p.notes || '').slice(0, 200), dateAdded: dateOk(p.dateAdded) ? p.dateAdded : offset(0) }));
}

// =====================================================================
// PAGE 4: Settings
// =====================================================================
function settingsPage() {
  const s = getSettings();
  $('#main').innerHTML = `
  <header class="page-head">${menuBtn()}<h1>Settings</h1></header>
  <section class="card setting"><div><h3>Store name</h3><p class="muted">Shown in the sidebar. Leave empty to hide it.</p></div>
    <div><input type="text" id="store" maxlength="40" value="${esc(s.storeName)}" placeholder="e.g. Aling Nena's Store" aria-label="Store name"></div></section>
  <section class="card setting"><div><h3>Dark mode</h3><p class="muted">Switch between a light and dark theme.</p></div>
    <label class="switch"><input type="checkbox" id="theme" aria-label="Dark mode" ${s.theme === 'dark' ? 'checked' : ''}><span class="track"></span></label></section>
  <section class="card setting"><div><h3>Animated background</h3><p class="muted">Show the slowly moving color background.</p></div>
    <label class="switch"><input type="checkbox" id="motion" aria-label="Animated background" ${s.motion ? 'checked' : ''}><span class="track"></span></label></section>
  <section class="card setting"><div><h3>Expiring soon threshold</h3><p class="muted">Products expiring within this many days are marked Expiring Soon.</p></div>
    <div><input type="number" id="th" min="1" max="30" value="${s.threshold}" aria-label="Threshold in days"> days<small class="err" id="therr"></small></div></section>
  <section class="card setting"><div><h3>Data</h3><p class="muted">Products are saved in this browser only.</p></div>
    <div class="btns"><button class="btn" id="export">Export backup</button><button class="btn" id="import">Import backup</button><input type="file" id="importFile" accept="application/json,.json" hidden><button class="btn" id="reset">Reset to sample data</button><button class="btn danger" id="clear">Clear all products</button></div></section>`;

  // Saves the store name and refreshes the sidebar
  $('#store').onchange = e => {
    s.storeName = e.target.value.trim().slice(0, 40);
    saveSettings(s);
    layout();
    toast('Store name saved');
  };
  $('#theme').onchange = e => { s.theme = e.target.checked ? 'dark' : 'light'; saveSettings(s); document.documentElement.dataset.theme = s.theme; };
  $('#motion').onchange = e => { s.motion = e.target.checked; saveSettings(s); document.documentElement.dataset.bg = s.motion ? 'on' : 'off'; };
  // Validates 1–30 and saves
  $('#th').onchange = e => {
    const v = +e.target.value, ok = Number.isInteger(v) && v >= 1 && v <= 30;
    $('#therr').textContent = ok ? '' : 'Enter a whole number from 1 to 30.';
    if (ok) { s.threshold = v; saveSettings(s); toast('Threshold saved'); }
  };
  // Backup: download all products as a JSON file
  $('#export').onclick = () => {
    const blob = new Blob([JSON.stringify({ app: 'ExpiryCheck', exported: offset(0), products: getProducts() }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `expirycheck-backup-${offset(0)}.json`;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('Backup downloaded');
  };
  // Restore: read a backup file, keep only valid products, ask before replacing
  $('#import').onclick = () => $('#importFile').click();
  $('#importFile').onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      let list = null;
      try { const d = JSON.parse(r.result); list = cleanImport(Array.isArray(d) ? d : d.products); } catch (err) {}
      if (!list || !list.length) { toast('Could not read that backup file'); return; }
      confirmModal(`Replace all products with the ${list.length} product(s) from this backup?`, () => { saveProducts(list); toast('Backup imported'); }, 'Import');
    };
    r.readAsText(f); e.target.value = '';
  };
  $('#reset').onclick = () => confirmModal('Replace all products with the sample data?', () => { saveProducts(seedProducts()); toast('Sample data restored'); }, 'Reset');
  $('#clear').onclick = () => confirmModal('Delete <b>all</b> products? This cannot be undone.', () => { saveProducts([]); toast('All products cleared'); }, 'Clear all');
}

// =====================================================================
// PAGE 0: Landing page (welcome screen, no sidebar)
// =====================================================================
function homePage() {
  const feats = [['🔔', 'Instant alerts', 'See what is expired or expiring soon the moment you open the app.'],
    ['🔍', 'Search & filter', 'Find any product by name, category, or status in seconds.'],
    ['📊', 'Live dashboard', 'Totals and statuses update automatically as you add products.'],
    ['📱', 'Works everywhere', 'Responsive design for mobile, tablet, and desktop. No install needed.']];
  $('#main').innerHTML = `
  <section class="hero-land">
    <span class="chip">⏳ ExpiryCheck</span>
    <h1>Never let a product expire unnoticed.</h1>
    <p>Track expiry dates, spot items that need attention, and cut waste. Made for sari-sari stores, mini groceries, and households.</p>
    <div class="cta"><a class="btn primary big" href="#dashboard">Get Started</a><a class="btn big" href="#inventory">View Inventory</a></div>
  </section>
  <section class="feat">${feats.map(([i, t, d]) => `<div class="card"><div class="feat-ico" aria-hidden="true">${i}</div><h3>${t}</h3><p class="muted">${d}</p></div>`).join('')}</section>
  <section class="card"><h2>Who is it for?</h2><div class="personas">
    <div><h3>🏪 Small store owner</h3><p class="muted">Manages many products on shelves and needs to quickly spot items that need attention.</p></div>
    <div><h3>🏠 Household owner</h3><p class="muted">Keeps food, medicine, cosmetics, and cleaning products and wants to avoid forgetting expiry dates.</p></div>
  </div></section>`;
}

// =====================================================================
// ROUTER: reads the URL hash and shows the matching page
// =====================================================================
let currentRoute = 'home';
const PAGES = { home: homePage, dashboard: dashboardPage, inventory: inventoryPage, product: productPage, settings: settingsPage };
const TITLES = { home: 'Welcome', dashboard: 'Dashboard', inventory: 'Inventory', product: 'Product Details', settings: 'Settings' };

function router() {
  const [route, query] = location.hash.slice(1).split('?');
  currentRoute = PAGES[route] ? route : 'home';
  document.body.classList.toggle('landing', currentRoute === 'home');
  document.body.classList.remove('nav-open');
  closeModal();
  layout();
  document.title = `${TITLES[currentRoute]} · ExpiryCheck`;
  PAGES[currentRoute](new URLSearchParams(query || ''));
  window.scrollTo(0, 0);
  // Fade-in animation for the new page (class is removed after it finishes)
  const main = $('#main'); main.classList.remove('enter'); void main.offsetWidth; main.classList.add('enter');
  setTimeout(() => main.classList.remove('enter'), 900);
  countUp();
}

// Makes the summary numbers count up from 0 when a page loads
function countUp() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll('.stat strong').forEach(el => {
    const end = +el.textContent; if (!end) return;
    const t0 = performance.now();
    (function tick(t) {
      const k = Math.min(1, (t - t0) / 700);
      el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3)));   // ease-out
      if (k < 1) requestAnimationFrame(tick);
    })(t0);
  });
}
// Cute floating products in the background (hidden by the Animated background switch or reduced motion)
(function floaters() {
  const items = ['🍜', '🥤', '🧼', '💊', '🧴', '📦', '🥛', '🍞', '🥚', '🧃', '🍪', '🧀', '🍎', '☕'];
  const box = document.createElement('div'); box.className = 'floaters'; box.setAttribute('aria-hidden', 'true');
  items.forEach((emoji, i) => {
    const el = document.createElement('span'); el.textContent = emoji;
    el.style.left = ((i * 7.3 + 4) % 92) + '%';
    el.style.fontSize = (26 + (i * 11) % 24) + 'px';
    el.style.animationDuration = (24 + (i * 5) % 18) + 's';
    el.style.animationDelay = '-' + ((i * 4) % 24) + 's';
    box.append(el);
  });
  document.body.append(box);
})();

window.addEventListener('hashchange', router);
router();