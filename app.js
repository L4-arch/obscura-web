(() => {
  'use strict';

  const STORAGE_KEY = 'videotheque.items.v1';
  const CATEGORIES_KEY = 'videotheque.categories.v1';
  const STARS_KEY = 'videotheque.stars.v1';
  const PUBLISH_KEY = 'videotheque.editeLe.v1';   // date de la dernière modification locale
  const TOKEN_KEY = 'videotheque.github.jeton';   // jeton GitHub (reste dans ce navigateur)
  const REPO = 'L4-arch/obscura-web';

  let items = loadItemsLocal();
  let categories = loadCategoriesLocal();
  let stars = loadStarsLocal();
  let editingId = null;
  let editingStarId = null;
  let currentView = 'videos';
  let currentStarProfile = '';
  let autoFillToken = 0;
  let lastAutoFilledUrl = '';
  let currentPlayerUrl = '';
  let starSearchToken = 0;

  // Elements
  const $ = (id) => document.getElementById(id);
  const sidebar = $('sidebar');
  const mobileNavBtn = $('mobileNavBtn');
  const navItems = Array.from(document.querySelectorAll('.nav-item'));
  const navVideoCount = $('navVideoCount');
  const navStarCount = $('navStarCount');
  const navCategoryCount = $('navCategoryCount');
  const sidebarCategories = $('sidebarCategories');
  const stats = $('stats');
  const viewTitle = $('viewTitle');
  const viewSub = $('viewSub');

  const videosView = $('videosView');
  const starsView = $('starsView');
  const categoriesView = $('categoriesView');

  const videoGrid = $('videoGrid');
  const emptyState = $('emptyState');
  const searchInput = $('searchInput');
  const groupFilter = $('groupFilter');
  const actorFilter = $('actorFilter');
  const groupByCategoryToggle = $('groupByCategoryToggle');
  const activeFilterBar = $('activeFilterBar');

  const starSearchInput = $('starSearchInput');
  const addStarBtn = $('addStarBtn');
  const starGrid = $('starGrid');
  const starEmptyState = $('starEmptyState');
  const starStats = $('starStats');
  const starOnlineResult = $('starOnlineResult');

  const categoryGrid = $('categoryGrid');
  const categoryEmpty = $('categoryEmpty');
  const categoryForm = $('categoryForm');
  const categoryNameInput = $('categoryNameInput');

  const cardTemplate = $('cardTemplate');
  const starCardTemplate = $('starCardTemplate');

  // Video dialog
  const videoDialog = $('videoDialog');
  const videoForm = $('videoForm');
  const dialogTitle = $('dialogTitle');
  const videoId = $('videoId');
  const titleInput = $('titleInput');
  const urlInput = $('urlInput');
  const urlStatus = $('urlStatus');
  const actorInput = $('actorInput');
  const starSuggestions = $('starSuggestions');
  const groupInput = $('groupInput');
  const quickAddCategoryBtn = $('quickAddCategoryBtn');
  const newCategoryInput = $('newCategoryInput');
  const thumbnailInput = $('thumbnailInput');
  const notesInput = $('notesInput');
  const previewFrame = $('previewFrame');

  // Player
  const playerDialog = $('playerDialog');
  const playerTitle = $('playerTitle');
  const playerMeta = $('playerMeta');
  const playerFrame = $('playerFrame');
  const playerExternalLink = $('playerExternalLink');
  const playerPrivateBtn = $('playerPrivateBtn');

  // Category dialog
  const categoryDialog = $('categoryDialog');
  const categoryList = $('categoryList');
  const manageCategoriesBtn = $('manageCategoriesBtn');

  // Publication GitHub (synchronisation entre appareils)
  const publishBtn = $('publishBtn');
  const publishStatus = $('publishStatus');

  // Star dialog/profile
  const starDialog = $('starDialog');
  const starForm = $('starForm');
  const starDialogTitle = $('starDialogTitle');
  const starIdInput = $('starId');
  const starNameInput = $('starNameInput');
  const starImageInput = $('starImageInput');
  const starNotesInput = $('starNotesInput');
  const starSearchStatus = $('starSearchStatus');
  const starLookupPreview = $('starLookupPreview');

  const starProfileDialog = $('starProfileDialog');
  const starProfileAvatar = $('starProfileAvatar');
  const starProfileName = $('starProfileName');
  const starProfileMeta = $('starProfileMeta');
  const starProfileNotes = $('starProfileNotes');
  const starProfileVideos = $('starProfileVideos');
  const starProfileOnline = $('starProfileOnline');

  // ---- Init ----
  bootstrap();

  function bindEvents() {
    mobileNavBtn.addEventListener('click', () => sidebar.classList.toggle('open'));
    document.addEventListener('click', (e) => {
      if (window.innerWidth <= 980 && sidebar.classList.contains('open') && !sidebar.contains(e.target) && e.target !== mobileNavBtn) {
        sidebar.classList.remove('open');
      }
    });

    navItems.forEach(btn => btn.addEventListener('click', () => { setView(btn.dataset.view); sidebar.classList.remove('open'); }));
    manageCategoriesBtn.addEventListener('click', () => setView('categories'));
    publishBtn.addEventListener('click', () => publierSurGitHub());

    $('openAddBtn').addEventListener('click', () => openEditor());
    $('emptyAddBtn').addEventListener('click', () => openEditor());
    $('closeDialogBtn').addEventListener('click', closeEditor);
    $('cancelDialogBtn').addEventListener('click', closeEditor);
    videoForm.addEventListener('submit', onSaveVideo);
    urlInput.addEventListener('input', debounce(handleUrlInput, 350));
    urlInput.addEventListener('blur', () => handleUrlInput());
    thumbnailInput.addEventListener('input', debounce(updateFormPreview, 250));
    quickAddCategoryBtn.addEventListener('click', () => { newCategoryInput.hidden = !newCategoryInput.hidden; if (!newCategoryInput.hidden) newCategoryInput.focus(); });

    searchInput.addEventListener('input', renderVideos);
    groupFilter.addEventListener('change', renderVideos);
    actorFilter.addEventListener('change', renderVideos);
    groupByCategoryToggle.addEventListener('change', renderVideos);

    addStarBtn.addEventListener('click', () => openStarEditor());
    starSearchInput.addEventListener('input', debounce(onStarSearchInput, 450));
    starForm.addEventListener('submit', onStarSave);
    $('closeStarDialogBtn').addEventListener('click', () => starDialog.close());
    $('cancelStarDialogBtn').addEventListener('click', () => starDialog.close());
    $('starAutoSearchBtn').addEventListener('click', () => lookupStarAndFill(starNameInput.value.trim(), true));

    $('closeStarProfileBtn').addEventListener('click', () => starProfileDialog.close());
    $('editStarProfileBtn').addEventListener('click', () => {
      const star = getStarByName(currentStarProfile) || { id: '', name: currentStarProfile, image: '', notes: '' };
      openStarEditor(star);
    });
    $('refreshStarProfileBtn').addEventListener('click', () => refreshStarProfileOnline(currentStarProfile));
    $('addVideoForStarBtn').addEventListener('click', () => { starProfileDialog.close(); openEditor(null, { actor: currentStarProfile }); });

    categoryForm.addEventListener('submit', onCategorySubmit);
    $('closeCategoryDialogBtn').addEventListener('click', () => categoryDialog.close());

    $('closePlayerBtn').addEventListener('click', closePlayer);
    playerPrivateBtn.addEventListener('click', copyCurrentVideoForPrivate);

    videoDialog.addEventListener('click', (e) => { if (e.target === videoDialog) closeEditor(); });
    playerDialog.addEventListener('click', (e) => { if (e.target === playerDialog) closePlayer(); });
    playerDialog.addEventListener('close', () => { playerFrame.innerHTML = ''; });
    categoryDialog.addEventListener('click', (e) => { if (e.target === categoryDialog) categoryDialog.close(); });
    starDialog.addEventListener('click', (e) => { if (e.target === starDialog) starDialog.close(); });
    starProfileDialog.addEventListener('click', (e) => { if (e.target === starProfileDialog) starProfileDialog.close(); });
  }

  // ---- Storage ----
  async function bootstrap() {
    await loadAllFromBackend();
    bindEvents();
    setView('videos', { silent: true });
    render();
  }

  // GitHub Pages (ou fichier local) : pas de serveur Python, tout est statique.
  const SANS_SERVEUR = location.protocol === 'file:' || /(^|\.)github\.io$/.test(location.hostname);

  async function loadAllFromBackend() {
    // Sur GitHub Pages (ou en fichier local) il n'y a pas de serveur Python :
    // on saute directement sur la version statique pour éviter une erreur 404.
    try {
      if (SANS_SERVEUR) throw new Error('statique');
      const res = await fetch('/api/data', { cache: 'no-store' });
      if (!res.ok) throw new Error('bad response');
      const data = await res.json();
      items = Array.isArray(data.items) ? data.items.filter(Boolean).map(normalizeItem) : [];
      categories = normalizeCategories(Array.isArray(data.categories) ? data.categories : []);
      stars = normalizeStars(Array.isArray(data.stars) ? data.stars : []);
      return;
    } catch {
      // Version statique (GitHub Pages) : pas de serveur Python.
      // On compare les dates : la version la plus récente gagne.
      //  - local  = ce que vous avez modifié dans CE navigateur
      //  - publié = data.json (ce que « Publier sur GitHub » a envoyé)
      let publie = null;
      try {
        const res = await fetch('data.json', { cache: 'no-store' });
        if (res.ok) publie = await res.json();
      } catch {}
      let localExiste = false;
      try { localExiste = localStorage.getItem(STORAGE_KEY) !== null; } catch {}
      let majLocale = Number(localStorage.getItem(PUBLISH_KEY) || 0);
      if (localExiste && !majLocale) {
        // Première fois avec cette version : on date les modifications locales
        // à la vidéo la plus récente, pour ne jamais les écraser par erreur.
        try {
          const loc = loadItemsLocal();
          majLocale = loc.reduce((m, i) => Math.max(m, Number(i.createdAt) || 0), 0);
          if (majLocale) localStorage.setItem(PUBLISH_KEY, String(majLocale));
        } catch {}
      }
      const majPubliee = publie ? Number(publie.updatedAt || 0) : 0;
      if (localExiste && majPubliee <= majLocale) {
        items = loadItemsLocal();
        categories = normalizeCategories(loadCategoriesLocal());
        stars = normalizeStars(loadStarsLocal());
        return;
      }
      if (publie) {
        items = Array.isArray(publie.items) ? publie.items.filter(Boolean).map(normalizeItem) : [];
        categories = normalizeCategories(Array.isArray(publie.categories) ? publie.categories : []);
        stars = normalizeStars(Array.isArray(publie.stars) ? publie.stars : []);
        return;
      }
      items = loadItemsLocal();
      categories = normalizeCategories(loadCategoriesLocal());
      stars = normalizeStars(loadStarsLocal());
    }
  }

  function loadItemsLocal() {
    try { const raw = localStorage.getItem(STORAGE_KEY); const p = raw ? JSON.parse(raw) : []; return Array.isArray(p) ? p.filter(Boolean).map(normalizeItem) : []; }
    catch { return []; }
  }
  function normalizeItem(v) {
    return {
      id: String(v.id || uid()),
      title: String(v.title || '').trim(),
      url: String(v.url || '').trim(),
      actor: String(v.actor || '').trim(),
      group: String(v.group || '').trim(),
      thumbnail: String(v.thumbnail || '').trim(),
      autoThumbnail: String(v.autoThumbnail || '').trim(),
      embedUrl: String(v.embedUrl || '').trim(),
      notes: String(v.notes || '').trim(),
      createdAt: Number(v.createdAt) || Date.now(),
    };
  }
  function loadCategoriesLocal() {
    try { const raw = localStorage.getItem(CATEGORIES_KEY); const arr = raw ? JSON.parse(raw) : []; return Array.isArray(arr) ? arr : []; } catch { return []; }
  }
  function loadStarsLocal() {
    try { const raw = localStorage.getItem(STARS_KEY); const arr = raw ? JSON.parse(raw) : []; return Array.isArray(arr) ? arr : []; } catch { return []; }
  }
  function normalizeCategories(arr) {
    const map = new Map();
    for (const n of arr) addNameToMap(map, n);
    for (const item of items) addNameToMap(map, item.group);
    return mapValuesSorted(map);
  }
  function normalizeStars(arr) {
    const map = new Map();
    for (const s of arr) { const n = normalizeStar(s); if (n.name) map.set(n.name.toLocaleLowerCase('fr'), n); }
    for (const item of items) {
      const name = String(item.actor || '').trim(); if (!name) continue;
      const k = name.toLocaleLowerCase('fr');
      if (!map.has(k)) map.set(k, { id: uid(), name, image: '', notes: '', createdAt: Date.now() });
    }
    return Array.from(map.values()).sort(sortByName);
  }
  function normalizeStar(s) {
    return { id: String(s?.id || uid()), name: String(s?.name || '').trim(), image: String(s?.image || '').trim(), notes: String(s?.notes || '').trim(), createdAt: Number(s?.createdAt) || Date.now() };
  }

  let saveTimer = null;
  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveAll, 150);
  }
  async function saveAll() {
    const payload = { items, categories, stars };
    try {
      if (SANS_SERVEUR) throw new Error('statique');
      const res = await fetch('/api/data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('save failed');
      return;
    } catch {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      localStorage.setItem(CATEGORIES_KEY, JSON.stringify(categories));
      localStorage.setItem(STARS_KEY, JSON.stringify(stars));
      localStorage.setItem(PUBLISH_KEY, String(Date.now()));
    }
  }
  function saveItems() { scheduleSave(); }
  function saveCategories() { scheduleSave(); }
  function saveStars() { scheduleSave(); }

  // ---- Publication GitHub : PC → téléphone ----
  function direStatut(msg, classe) {
    publishStatus.hidden = !msg;
    publishStatus.textContent = msg || '';
    publishStatus.className = 'side-status' + (classe ? ' ' + classe : '');
  }
  function base64De(str) {
    const octets = new TextEncoder().encode(str);
    let binaire = '';
    const bloc = 0x8000;
    for (let i = 0; i < octets.length; i += bloc) binaire += String.fromCharCode.apply(null, octets.subarray(i, i + bloc));
    return btoa(binaire);
  }
  async function publierSurGitHub() {
    let jeton = '';
    try { jeton = localStorage.getItem(TOKEN_KEY) || ''; } catch {}
    const saisi = prompt(
      'Collez votre jeton GitHub (Personal Access Token) pour publier votre collection.\n' +
      'Il reste uniquement dans ce navigateur.\n\n' +
      'Création : github.com/settings/tokens → Generate new token (classic) → cochez « repo »',
      jeton
    );
    if (saisi === null) return;
    jeton = saisi.trim();
    if (!jeton) { direStatut('Jeton manquant : rien n’a été publié.', 'err'); return; }
    try { localStorage.setItem(TOKEN_KEY, jeton); } catch {}
    publishBtn.disabled = true;
    direStatut('Publication en cours…');
    try {
      const payload = { items, categories, stars, updatedAt: Date.now() };
      const contenu = base64De(JSON.stringify(payload));
      const entetes = { Authorization: 'Bearer ' + jeton, Accept: 'application/vnd.github+json' };
      const lecture = await fetch(`https://api.github.com/repos/${REPO}/contents/data.json`, { headers: entetes });
      if (!lecture.ok) throw new Error('lecture du dépôt (erreur ' + lecture.status + ')');
      const actuel = await lecture.json();
      const ecriture = await fetch(`https://api.github.com/repos/${REPO}/contents/data.json`, {
        method: 'PUT',
        headers: { ...entetes, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: `Mise à jour de la collection (${items.length} vidéos)`, content: contenu, sha: actuel.sha }),
      });
      if (!ecriture.ok) {
        const d = await ecriture.json().catch(() => ({}));
        throw new Error('écriture (erreur ' + ecriture.status + ')' + (d && d.message ? ' : ' + d.message : ''));
      }
      try { localStorage.setItem(PUBLISH_KEY, String(payload.updatedAt)); } catch {}
      direStatut(`✓ Publié : ${items.length} vidéos en ligne. Sur l’autre appareil, rechargez la page (comptez jusqu’à 10 min).`, 'ok');
    } catch (e) {
      direStatut('Échec : ' + (e && e.message ? e.message : e), 'err');
    } finally {
      publishBtn.disabled = false;
    }
  }

  // ---- Helpers ----
  function uid() { return window.crypto?.randomUUID ? crypto.randomUUID() : 'v_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10); }
  function normalizeUrl(url) {
    const raw = String(url || '').trim();
    if (!raw) return '';
    if (/^(https?:|data:|blob:)/i.test(raw)) return raw;
    return 'https://' + raw;
  }
  function isValidHttpUrl(value) { try { const u = new URL(value); return u.protocol === 'http:' || u.protocol === 'https:'; } catch { return false; } }
  function debounce(fn, delay) { let t; return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), delay); }; }
  function addNameToMap(map, name) { const val = String(name || '').trim(); if (!val) return; const k = val.toLocaleLowerCase('fr'); if (!map.has(k)) map.set(k, val); }
  function mapValuesSorted(map) { return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' })); }
  function sortByName(a, b) { return a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }); }
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c])); }

  function getAllCategories() { const m = new Map(); for (const c of categories) addNameToMap(m, c); for (const i of items) addNameToMap(m, i.group); return mapValuesSorted(m); }
  function getStarNames() { const m = new Map(); for (const s of stars) addNameToMap(m, s.name); for (const i of items) addNameToMap(m, i.actor); return mapValuesSorted(m); }
  function getStarByName(name) { const k = String(name || '').trim().toLocaleLowerCase('fr'); return k ? stars.find(s => s.name.toLocaleLowerCase('fr') === k) || null : null; }
  function ensureStar(name) {
    const val = String(name || '').trim();
    if (!val) return null;
    const k = val.toLocaleLowerCase('fr');
    let star = stars.find(s => s.name.toLocaleLowerCase('fr') === k);
    if (!star) { star = { id: uid(), name: val, image: '', notes: '', createdAt: Date.now() }; stars.push(star); stars.sort(sortByName); saveStars(); }
    return star;
  }

  // ---- View / Nav ----
  function setView(view, opts = {}) {
    currentView = ['videos', 'stars', 'categories'].includes(view) ? view : 'videos';
    navItems.forEach(btn => btn.classList.toggle('active', btn.dataset.view === currentView));
    videosView.hidden = currentView !== 'videos';
    starsView.hidden = currentView !== 'stars';
    categoriesView.hidden = currentView !== 'categories';
    const meta = {
      videos: ['Vidéos', 'Toutes vos vidéos au même endroit'],
      stars: ['Stars', 'Recherchez une star et consultez sa fiche'],
      categories: ['Catégories', 'Organisez vos vidéos'],
    }[currentView];
    viewTitle.textContent = meta[0];
    viewSub.textContent = meta[1];
    if (!opts.silent) render();
  }

  function render() {
    updateChrome();
    renderVideos();
    renderStars();
    renderCategories();
  }

  function updateChrome() {
    const cats = getAllCategories();
    const starNames = getStarNames();
    navVideoCount.textContent = String(items.length);
    navStarCount.textContent = String(starNames.length);
    navCategoryCount.textContent = String(cats.length);
    stats.textContent = `${items.length} vidéo${items.length > 1 ? 's' : ''} · ${starNames.length} star${starNames.length > 1 ? 's' : ''}`;
    syncSelect(groupFilter, cats, 'Toutes les catégories');
    syncSelect(actorFilter, starNames, 'Toutes les stars');
    syncCategoryInput(cats);
    syncStarSuggestions(starNames);
    renderSidebarCategories(cats);
  }

  function syncSelect(select, values, allLabel) {
    const current = select.value;
    select.innerHTML = `<option value="">${escapeHtml(allLabel)}</option>` + values.map(v => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join('');
    select.value = values.includes(current) ? current : '';
  }
  function syncCategoryInput(groups) {
    const current = groupInput.value;
    groupInput.innerHTML = `<option value="">Aucune catégorie</option>` + groups.map(g => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`).join('');
    if (current && !groups.includes(current)) groupInput.insertAdjacentHTML('beforeend', `<option value="${escapeHtml(current)}">${escapeHtml(current)}</option>`);
    groupInput.value = current || '';
  }
  function syncStarSuggestions(names) { starSuggestions.innerHTML = names.map(n => `<option value="${escapeHtml(n)}"></option>`).join(''); }

  function renderSidebarCategories(cats) {
    sidebarCategories.innerHTML = '';
    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = 'side-cat' + (!groupFilter.value ? ' active' : '');
    allBtn.innerHTML = `<span class="side-cat-name">Toutes</span><span class="side-cat-count">${items.length}</span>`;
    allBtn.addEventListener('click', () => { groupFilter.value = ''; setView('videos'); renderVideos(); });
    sidebarCategories.appendChild(allBtn);
    for (const c of cats) {
      const count = items.filter(i => i.group === c).length;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'side-cat' + (groupFilter.value === c ? ' active' : '');
      btn.innerHTML = `<span class="side-cat-name">${escapeHtml(c)}</span><span class="side-cat-count">${count}</span>`;
      btn.addEventListener('click', () => { groupFilter.value = c; setView('videos'); renderVideos(); });
      sidebarCategories.appendChild(btn);
    }
  }

  function renderActiveFilterBar() {
    activeFilterBar.innerHTML = '';
    const chips = [];
    if (searchInput.value.trim()) chips.push({ label: `Recherche: ${searchInput.value.trim()}`, clear: () => { searchInput.value = ''; } });
    if (groupFilter.value) chips.push({ label: `Catégorie: ${groupFilter.value}`, clear: () => { groupFilter.value = ''; } });
    if (actorFilter.value) chips.push({ label: `Star: ${actorFilter.value}`, clear: () => { actorFilter.value = ''; } });
    activeFilterBar.hidden = chips.length === 0;
    for (const c of chips) {
      const el = document.createElement('span');
      el.className = 'filter-chip';
      el.innerHTML = `<span>${escapeHtml(c.label)}</span>`;
      const x = document.createElement('button');
      x.type = 'button';
      x.setAttribute('aria-label', 'Retirer le filtre');
      x.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';
      x.addEventListener('click', () => { c.clear(); renderVideos(); updateChrome(); });
      el.appendChild(x);
      activeFilterBar.appendChild(el);
    }
  }

  // ---- Videos ----
  function getFilteredItems() {
    const q = searchInput.value.trim().toLocaleLowerCase('fr');
    const group = groupFilter.value;
    const actor = actorFilter.value;
    return items.filter(item => {
      if (group && item.group !== group) return false;
      if (actor && item.actor !== actor) return false;
      if (!q) return true;
      const hay = `${item.title} ${item.actor} ${item.group} ${item.notes} ${item.url}`.toLocaleLowerCase('fr');
      return hay.includes(q);
    }).sort((a, b) => b.createdAt - a.createdAt || a.title.localeCompare(b.title, 'fr'));
  }

  function renderVideos() {
    updateChrome();
    renderActiveFilterBar();
    const filtered = getFilteredItems();
    videoGrid.innerHTML = '';

    if (!filtered.length) {
      emptyState.hidden = false;
      const hasFilters = searchInput.value.trim() || groupFilter.value || actorFilter.value;
      emptyState.querySelector('h2').textContent = hasFilters ? 'Aucun résultat' : 'Aucune vidéo';
      emptyState.querySelector('p').textContent = hasFilters ? 'Essayez de modifier vos filtres.' : 'Ajoutez un lien vidéo pour commencer.';
      $('emptyAddBtn').style.display = hasFilters ? 'none' : '';
      return;
    }

    emptyState.hidden = true;
    const frag = document.createDocumentFragment();
    const groupByCategory = groupByCategoryToggle.checked && !groupFilter.value;
    if (groupByCategory) {
      const groups = new Map();
      for (const item of filtered) { const k = item.group || ''; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(item); }
      const keys = Array.from(groups.keys()).sort((a, b) => { if (!a) return 1; if (!b) return -1; return a.localeCompare(b, 'fr', { sensitivity: 'base' }); });
      for (const k of keys) frag.appendChild(renderCategorySection(k || 'Sans catégorie', groups.get(k)));
    } else {
      for (const item of filtered) frag.appendChild(renderCard(item));
    }
    videoGrid.appendChild(frag);
  }

  function renderCategorySection(name, sectionItems) {
    const section = document.createElement('section');
    section.className = 'category-section';
    const header = document.createElement('h2');
    header.className = 'category-section-header';
    header.textContent = name;
    const count = document.createElement('span');
    count.className = 'category-section-count';
    count.textContent = String(sectionItems.length);
    header.appendChild(count);
    section.appendChild(header);
    const grid = document.createElement('div');
    grid.className = 'video-grid';
    for (const item of sectionItems) grid.appendChild(renderCard(item));
    section.appendChild(grid);
    return section;
  }

  function renderCard(item) {
    const node = cardTemplate.content.firstElementChild.cloneNode(true);
    const thumb = node.querySelector('.card-thumb');
    attachSmartThumbnail(thumb, item, `Aperçu de ${item.title}`);
    node.querySelector('[data-role="group"]').textContent = item.group || '';
    node.querySelector('[data-role="title"]').textContent = item.title || 'Sans titre';
    const actorBtn = node.querySelector('[data-action="open-star"]');
    actorBtn.querySelector('[data-role="actor"]').textContent = item.actor || 'Star inconnue';
    actorBtn.addEventListener('click', () => { if (item.actor) openStarProfile(item.actor); else { setView('stars'); } });
    node.querySelector('[data-role="notes"]').textContent = item.notes || '';
    node.querySelector('[data-role="open-link"]').href = normalizeUrl(item.url);
    node.querySelector('[data-action="preview"]').addEventListener('click', () => openPlayer(item));
    node.querySelector('[data-action="edit"]').addEventListener('click', () => openEditor(item));
    node.querySelector('[data-action="delete"]').addEventListener('click', () => deleteItem(item.id));
    return node;
  }

  // ---- Thumbnails / metadata ----
  function getDirectThumbnailCandidates(url) {
    const normalized = normalizeUrl(url);
    const out = [];
    const add = (u) => { const s = String(u || '').trim(); if (s && !out.includes(s)) out.push(s); };
    const yt = getYouTubeId(normalized);
    if (yt) {
      add(`https://i.ytimg.com/vi/${yt}/maxresdefault.jpg`);
      add(`https://i.ytimg.com/vi/${yt}/hqdefault.jpg`);
      add(`https://img.youtube.com/vi/${yt}/hqdefault.jpg`);
    }
    const vimeo = getVimeoId(normalized);
    if (vimeo) add(`https://vumbnail.com/${vimeo}.jpg`);
    const dm = getDailymotionId(normalized);
    if (dm) add(`https://www.dailymotion.com/thumbnail/video/${dm}`);
    try {
      const u = new URL(normalized);
      add(`https://image.thum.io/get/width/640/noanimate/${normalized}`);
      add(`https://s.wordpress.com/mshots/v1/${encodeURIComponent(normalized)}?w=640`);
      add(`https://www.google.com/s2/favicons?sz=128&domain_url=${encodeURIComponent(u.origin)}`);
    } catch {}
    return out;
  }
  function getThumbnailCandidates(itemOrUrl, explicitThumbnail) {
    const isItem = itemOrUrl && typeof itemOrUrl === 'object';
    const url = isItem ? itemOrUrl.url : itemOrUrl;
    const explicit = String(explicitThumbnail !== undefined ? explicitThumbnail : (isItem ? itemOrUrl.thumbnail : '') || '').trim();
    const out = [];
    const add = (u) => { const n = normalizeUrl(String(u || '').trim()); if (n && !out.includes(n)) out.push(n); };
    if (explicit) add(explicit);
    if (isItem && itemOrUrl.autoThumbnail) add(itemOrUrl.autoThumbnail);
    for (const c of getDirectThumbnailCandidates(url)) add(c);
    return out;
  }
  function getThumbnail(itemOrUrl, explicitThumbnail) { return getThumbnailCandidates(itemOrUrl, explicitThumbnail)[0] || ''; }

  function attachSmartThumbnail(img, item, alt) {
    const candidates = getThumbnailCandidates(item);
    img.alt = alt || '';
    let i = 0;
    const tryNext = () => {
      if (i >= candidates.length) { img.removeAttribute('src'); img.alt = ''; img.onerror = null; return; }
      const src = candidates[i++];
      img.onerror = tryNext;
      img.src = src;
      img.onload = () => {
        img.onerror = null;
        if (!item.thumbnail && src !== item.autoThumbnail && /^https?:/i.test(src)) {
          item.autoThumbnail = src;
          const idx = items.findIndex(x => x.id === item.id);
          if (idx !== -1) { items[idx].autoThumbnail = src; saveItems(); }
        }
      };
    };
    if (!candidates.length) { img.removeAttribute('src'); img.alt = ''; return; }
    tryNext();
  }

  function getYouTubeId(url) {
    try {
      const u = new URL(normalizeUrl(url));
      const host = u.hostname.replace(/^www\./, '').toLowerCase();
      if (host === 'youtu.be') return cleanVideoId(u.pathname.split('/').filter(Boolean)[0]);
      if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
        if (u.pathname === '/watch') return cleanVideoId(u.searchParams.get('v'));
        const parts = u.pathname.split('/').filter(Boolean);
        if (['embed', 'shorts', 'v', 'live'].includes(parts[0])) return cleanVideoId(parts[1]);
      }
    } catch {}
    return '';
  }
  function getVimeoId(url) {
    try { const u = new URL(normalizeUrl(url)); const host = u.hostname.replace(/^www\./, '').toLowerCase(); if (host !== 'vimeo.com' && host !== 'player.vimeo.com') return ''; return (u.pathname.split('/').filter(Boolean).find(p => /^\d+$/.test(p)) || ''); } catch { return ''; }
  }
  function getDailymotionId(url) {
    try {
      const u = new URL(normalizeUrl(url)); const host = u.hostname.replace(/^www\./, '').toLowerCase();
      if (host === 'dai.ly') return cleanVideoId(u.pathname.split('/').filter(Boolean)[0]);
      if (!host.endsWith('dailymotion.com')) return '';
      const parts = u.pathname.split('/').filter(Boolean);
      const idx = parts.indexOf('video');
      if (idx >= 0 && parts[idx + 1]) return cleanVideoId(parts[idx + 1]);
      const last = parts[parts.length - 1] || '';
      const m = last.match(/([a-zA-Z0-9]+)/);
      return m ? cleanVideoId(m[1]) : '';
    } catch { return ''; }
  }
  function cleanVideoId(id) { if (!id) return ''; const m = String(id).match(/[a-zA-Z0-9_-]{6,}/); return m ? m[0] : ''; }
  function decodeHtml(str) { return String(str).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' '); }

  async function fetchWithTimeout(url, ms = 7000) {
    if (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) return fetch(url, { signal: AbortSignal.timeout(ms) });
    const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
    try { return await fetch(url, { signal: c.signal }); } finally { clearTimeout(t); }
  }
  async function fetchOEmbed(endpoint) {
    try { const res = await fetchWithTimeout(endpoint); if (!res.ok) return {}; const data = await res.json(); return { title: String(data.title || '').trim(), author: String(data.author_name || '').trim(), thumbnail: String(data.thumbnail_url || '').trim() }; } catch { return {}; }
  }
  async function fetchNoembed(url) {
    try { const res = await fetchWithTimeout(`https://noembed.com/embed?url=${encodeURIComponent(url)}`); if (!res.ok) return {}; const data = await res.json(); if (data.error) return {}; return { title: String(data.title || '').trim(), author: String(data.author_name || '').trim(), thumbnail: String(data.thumbnail_url || '').trim() }; } catch { return {}; }
  }
  async function fetchMicrolink(url) {
    try {
      const res = await fetchWithTimeout(`https://api.microlink.io/?url=${encodeURIComponent(url)}&screenshot=true&meta=true`);
      if (!res.ok) return {}; const data = await res.json(); if (data?.status !== 'success') return {}; const d = data.data || {};
      const img = d.image?.url || d.image || d.thumbnail?.url || d.thumbnail || d.screenshot?.url || '';
      return { title: String(d.title || '').trim(), author: String(d.author || d.publisher || '').trim(), thumbnail: String(img || '').trim() };
    } catch { return {}; }
  }
  async function fetchPageMeta(url) {
    const proxies = [
      (u) => `https://r.jina.ai/http://${u.replace(/^https?:\/\//i, '')}`,
      (u) => `https://r.jina.ai/https://${u.replace(/^https?:\/\//i, '')}`,
      (u) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`,
    ];
    for (const build of proxies) {
      try {
        const res = await fetchWithTimeout(build(url), 7000); if (!res.ok) continue;
        const text = await res.text(); if (!text) continue;
        const meta = extractMetaFromText(text, url);
        if (meta.title || meta.author || meta.thumbnail || meta.embedUrl) return meta;
      } catch {}
    }
    return {};
  }
  function extractMetaFromText(text, baseUrl) {
    const limit = text.length > 250000 ? text.slice(0, 250000) : text;
    const pick = (...patterns) => { for (const re of patterns) { const m = limit.match(re); if (m?.[1]) return decodeHtml(m[1].trim()); } return ''; };
    const resolveMaybe = (u) => { const raw = String(u || '').trim(); if (!raw) return ''; try { return new URL(raw, baseUrl).href; } catch { return raw; } };
    return {
      title: pick(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i, /<meta[^>]+name=["']twitter:title["'][^>]+content=["']([^"']+)["']/i, /<title[^>]*>([^<]+)<\/title>/i, /^Title:\s*(.+)$/mi),
      author: pick(/<meta[^>]+name=["']author["'][^>]+content=["']([^"']+)["']/i, /<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i),
      thumbnail: resolveMaybe(pick(/<meta[^>]+property=["']og:image(?::secure_url|:url)?["'][^>]+content=["']([^"']+)["']/i, /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i)),
      embedUrl: resolveMaybe(pick(/<meta[^>]+property=["']og:video(?::secure_url|:url)?["'][^>]+content=["']([^"']+)["']/i, /<meta[^>]+name=["']twitter:player["'][^>]+content=["']([^"']+)["']/i)),
    };
  }

  function isImageLoadable(url) {
    return new Promise((resolve) => {
      const src = normalizeUrl(String(url || '').trim());
      if (!src) return resolve(false);
      const img = new Image(); let done = false;
      const finish = (ok) => { if (done) return; done = true; img.onload = img.onerror = null; resolve(ok); };
      const t = setTimeout(() => finish(false), 4500);
      img.onload = () => { clearTimeout(t); finish(true); };
      img.onerror = () => { clearTimeout(t); finish(false); };
      img.referrerPolicy = 'no-referrer';
      img.src = src;
    });
  }
  async function findLoadableImage(candidates) { for (const c of candidates || []) { if (await isImageLoadable(c)) return c; } return ''; }

  async function fetchVideoMetadata(url) {
    const normalized = normalizeUrl(url);
    const providers = [fetchNoembed(normalized), fetchMicrolink(normalized), fetchPageMeta(normalized)];
    const yt = getYouTubeId(normalized); if (yt) providers.push(fetchOEmbed(`https://www.youtube.com/oembed?url=${encodeURIComponent(normalized)}&format=json`));
    const vimeo = getVimeoId(normalized); if (vimeo) providers.push(fetchOEmbed(`https://vimeo.com/api/oembed.json?url=${encodeURIComponent(normalized)}`));
    const dm = getDailymotionId(normalized); if (dm) providers.push(fetchOEmbed(`https://www.dailymotion.com/services/oembed?url=${encodeURIComponent(normalized)}`));
    const results = await Promise.allSettled(providers);
    const merged = { title: '', author: '', thumbnail: '', embedUrl: '' };
    for (const r of results) { const v = r.status === 'fulfilled' ? r.value || {} : {}; if (!merged.title && v.title) merged.title = v.title; if (!merged.author && v.author) merged.author = v.author; if (!merged.thumbnail && v.thumbnail) merged.thumbnail = v.thumbnail; if (!merged.embedUrl && v.embedUrl) merged.embedUrl = v.embedUrl; }
    if (!merged.thumbnail) merged.thumbnail = await findLoadableImage(getDirectThumbnailCandidates(normalized));
    else if (!(await isImageLoadable(merged.thumbnail))) merged.thumbnail = await findLoadableImage(getDirectThumbnailCandidates(normalized));
    return merged;
  }

  function fallbackTitleFromUrl(url) {
    try {
      const u = new URL(normalizeUrl(url));
      const yt = getYouTubeId(url); if (yt) return `Vidéo YouTube (${yt})`;
      const parts = u.pathname.split('/').filter(Boolean);
      const last = parts[parts.length - 1] || u.hostname;
      const cleaned = decodeURIComponent(last).replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
      if (cleaned && cleaned.length > 2) return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
      return u.hostname.replace(/^www\./, '');
    } catch { return 'Nouvelle vidéo'; }
  }
  function fallbackActorFromUrl(url) { try { return new URL(normalizeUrl(url)).hostname.replace(/^www\./, ''); } catch { return 'Inconnu'; } }

  // ---- Video form ----
  function openEditor(item, preset = {}) {
    editingId = item ? item.id : null;
    dialogTitle.textContent = item ? 'Modifier la vidéo' : 'Ajouter une vidéo';
    videoId.value = item?.id || '';
    titleInput.value = item?.title || '';
    urlInput.value = item?.url || '';
    urlInput.dataset.embedUrl = item?.embedUrl || '';
    actorInput.value = item?.actor || preset.actor || '';
    newCategoryInput.value = '';
    newCategoryInput.hidden = true;
    updateChrome();
    groupInput.value = item?.group || preset.group || '';
    thumbnailInput.value = item?.thumbnail || '';
    notesInput.value = item?.notes || '';
    lastAutoFilledUrl = item ? normalizeUrl(item.url) : '';
    setUrlStatus(item ? 'Modifiez les champs si besoin.' : 'Collez l\'URL : le titre, la star et l\'aperçu seront remplis automatiquement quand possible.', '');
    updateFormPreview();
    videoDialog.showModal();
    (item ? titleInput : urlInput).focus();
  }
  function closeEditor() { videoDialog.close(); videoForm.reset(); editingId = null; newCategoryInput.hidden = true; newCategoryInput.value = ''; lastAutoFilledUrl = ''; autoFillToken++; urlInput.dataset.embedUrl = ''; setUrlStatus('Collez l\'URL : le titre, la star et l\'aperçu seront remplis automatiquement quand possible.', ''); previewFrame.innerHTML = '<div class="preview-placeholder">L\'aperçu apparaîtra ici</div>'; }
  function setUrlStatus(msg, state) { urlStatus.textContent = msg; urlStatus.dataset.state = state || ''; }

  function updateFormPreview() {
    const url = urlInput.value.trim();
    const explicit = thumbnailInput.value.trim();
    const candidates = getThumbnailCandidates(url, explicit);
    previewFrame.innerHTML = '';
    if (candidates.length) {
      const img = document.createElement('img'); img.alt = 'Aperçu'; let i = 0;
      const tryNext = () => { if (i >= candidates.length) { renderPreviewEmbedOrPlaceholder(url); return; } img.onerror = tryNext; img.src = candidates[i++]; };
      tryNext(); previewFrame.appendChild(img); return;
    }
    renderPreviewEmbedOrPlaceholder(url);
  }
  function renderPreviewEmbedOrPlaceholder(url) {
    previewFrame.innerHTML = '';
    if (url) {
      const embed = getEmbedInfo(url);
      if (embed.type === 'iframe') {
        const iframe = document.createElement('iframe');
        iframe.src = embed.src.replace('autoplay=1', 'autoplay=0');
        iframe.title = 'Aperçu vidéo'; iframe.loading = 'lazy';
        iframe.allow = 'accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
        iframe.allowFullscreen = true; previewFrame.appendChild(iframe); return;
      }
    }
    previewFrame.innerHTML = '<div class="preview-placeholder">L\'aperçu apparaîtra ici</div>';
  }

  async function handleUrlInput(force = false) {
    const raw = urlInput.value.trim();
    updateFormPreview();
    if (!raw) { setUrlStatus('Collez l\'URL : le titre, la star et l\'aperçu seront remplis automatiquement quand possible.', ''); return; }
    const normalized = normalizeUrl(raw);
    if (!isValidHttpUrl(normalized)) { setUrlStatus('URL invalide. Vérifiez le lien.', 'error'); return; }
    if (!force && normalized === lastAutoFilledUrl) return;
    const token = ++autoFillToken;
    setUrlStatus('Recherche des informations, aperçu et source lisible...', 'loading');
    if (!titleInput.value.trim()) titleInput.value = fallbackTitleFromUrl(normalized);
    if (!actorInput.value.trim()) actorInput.value = fallbackActorFromUrl(normalized);
    if (!thumbnailInput.value.trim()) { const t = getThumbnail(normalized, ''); if (t) thumbnailInput.value = t; }
    updateFormPreview();
    const meta = await fetchVideoMetadata(normalized);
    if (token !== autoFillToken) return;
    if (meta.title) titleInput.value = meta.title;
    if (meta.author) actorInput.value = meta.author;
    if (meta.thumbnail) thumbnailInput.value = meta.thumbnail;
    urlInput.dataset.embedUrl = meta.embedUrl || '';
    lastAutoFilledUrl = normalized;
    setUrlStatus(meta.thumbnail || meta.title || meta.author ? 'Informations récupérées automatiquement. Vous pouvez modifier avant d\'enregistrer.' : 'Métadonnées limitées, mais l\'app tentera plusieurs méthodes de lecture.', meta.thumbnail || meta.title ? 'success' : 'warning');
    updateFormPreview();
  }

  async function onSaveVideo(e) {
    e.preventDefault();
    const rawUrl = urlInput.value.trim();
    const url = normalizeUrl(rawUrl);
    if (!rawUrl) { videoForm.reportValidity(); return; }
    if (!isValidHttpUrl(url)) { urlInput.setCustomValidity('Veuillez entrer une URL valide (http/https).'); urlInput.reportValidity(); urlInput.setCustomValidity(''); return; }
    if (!titleInput.value.trim() || !actorInput.value.trim()) await handleUrlInput(true);
    let title = titleInput.value.trim();
    let actor = actorInput.value.trim();
    let group = groupInput.value.trim();
    const newCat = newCategoryInput.value.trim();
    if (newCat) group = addCategory(newCat) || newCat;
    let thumbnail = thumbnailInput.value.trim() ? normalizeUrl(thumbnailInput.value.trim()) : '';
    let autoThumbnail = '';
    const embedUrl = String(urlInput.dataset.embedUrl || '').trim();
    const notes = notesInput.value.trim();
    if (!title) title = fallbackTitleFromUrl(url);
    if (!actor) actor = fallbackActorFromUrl(url);
    if (!thumbnail) { autoThumbnail = await findLoadableImage(getDirectThumbnailCandidates(url)); if (!autoThumbnail) autoThumbnail = getThumbnail(url, ''); }
    if (thumbnail && !isValidHttpUrl(thumbnail)) { thumbnailInput.setCustomValidity('Veuillez entrer une URL d\'image valide (http/https).'); thumbnailInput.reportValidity(); thumbnailInput.setCustomValidity(''); return; }

    if (actor) ensureStar(actor);
    if (editingId) {
      const idx = items.findIndex(i => i.id === editingId);
      if (idx !== -1) {
        const prev = items[idx];
        items[idx] = { ...prev, title, url, actor, group, thumbnail, autoThumbnail: thumbnail ? prev.autoThumbnail : (autoThumbnail || prev.autoThumbnail), embedUrl: embedUrl || prev.embedUrl || '', notes };
      }
    } else {
      items.push({ id: uid(), title, url, actor, group, thumbnail, autoThumbnail, embedUrl, notes, createdAt: Date.now() });
    }
    saveItems();
    closeEditor();
    render();
    if (starProfileDialog.open && currentStarProfile) openStarProfile(currentStarProfile, true);
  }

  function deleteItem(id) {
    const item = items.find(i => i.id === id);
    if (!item || !window.confirm(`Supprimer "${item.title}" ?`)) return;
    items = items.filter(i => i.id !== id);
    saveItems();
    render();
    if (starProfileDialog.open && currentStarProfile) openStarProfile(currentStarProfile, true);
  }
  // ---- Categories ----
  function addCategory(name) {
    const val = String(name || '').trim();
    if (!val) return '';
    const k = val.toLocaleLowerCase('fr');
    const existing = categories.find(c => c.toLocaleLowerCase('fr') === k);
    if (existing) return existing;
    categories.push(val);
    categories.sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }));
    saveCategories();
    return val;
  }
  function onCategorySubmit(e) {
    e.preventDefault();
    const name = categoryNameInput.value.trim();
    if (!name) return;
    addCategory(name);
    categoryNameInput.value = '';
    render();
    renderCategoryManager();
  }
  function renderCategories() {
    const cats = getAllCategories();
    categoryGrid.innerHTML = '';
    categoryEmpty.hidden = cats.length > 0;
    for (const c of cats) {
      const count = items.filter(i => i.group === c).length;
      const card = document.createElement('article');
      card.className = 'category-card';
      card.innerHTML = `
        <div class="category-card-head">
          <div>
            <h3 class="category-card-title">${escapeHtml(c)}</h3>
            <div class="category-card-meta">${count} vidéo${count > 1 ? 's' : ''}</div>
          </div>
        </div>
        <div class="category-card-actions">
          <button type="button" class="btn btn-sm btn-ghost" data-act="view">Voir les vidéos</button>
          <button type="button" class="btn btn-sm btn-ghost" data-act="delete">Supprimer</button>
        </div>`;
      card.querySelector('[data-act="view"]').addEventListener('click', () => { groupFilter.value = c; setView('videos'); renderVideos(); });
      card.querySelector('[data-act="delete"]').addEventListener('click', () => deleteCategory(c));
      categoryGrid.appendChild(card);
    }
    renderCategoryManager();
  }
  function renderCategoryManager() {
    const cats = getAllCategories();
    categoryList.innerHTML = '';
    if (!cats.length) { categoryList.innerHTML = '<div class="category-empty">Aucune catégorie.</div>'; return; }
    for (const c of cats) {
      const count = items.filter(i => i.group === c).length;
      const row = document.createElement('div');
      row.className = 'category-item';
      row.innerHTML = `<div><span class="category-item-name">${escapeHtml(c)}</span><span class="category-item-count">${count} vidéo${count > 1 ? 's' : ''}</span></div>`;
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'btn btn-sm btn-ghost'; del.textContent = 'Supprimer';
      del.addEventListener('click', () => deleteCategory(c));
      row.appendChild(del);
      categoryList.appendChild(row);
    }
  }
  function deleteCategory(name) {
    const count = items.filter(i => i.group === name).length;
    const msg = count > 0 ? `Supprimer la catégorie "${name}" ? Les ${count} vidéo(s) associée(s) ne seront pas supprimées.` : `Supprimer la catégorie "${name}" ?`;
    if (!window.confirm(msg)) return;
    const k = name.toLocaleLowerCase('fr');
    categories = categories.filter(c => c.toLocaleLowerCase('fr') !== k);
    items = items.map(i => i.group.toLocaleLowerCase('fr') === k ? { ...i, group: '' } : i);
    saveCategories(); saveItems();
    if (groupFilter.value.toLocaleLowerCase('fr') === k) groupFilter.value = '';
    render();
  }

  // ---- Stars ----
  function renderStars() {
    const q = starSearchInput.value.trim().toLocaleLowerCase('fr');
    const list = getStarNames().map(name => {
      const star = getStarByName(name) || { id: '', name, image: '', notes: '' };
      const count = items.filter(i => i.actor.toLocaleLowerCase('fr') === name.toLocaleLowerCase('fr')).length;
      return { ...star, count };
    }).filter(s => !q || s.name.toLocaleLowerCase('fr').includes(q) || String(s.notes || '').toLocaleLowerCase('fr').includes(q))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }));

    starGrid.innerHTML = '';
    starStats.textContent = `${list.length} star${list.length > 1 ? 's' : ''}`;
    starEmptyState.hidden = list.length > 0 || !!q;
    if (!list.length && !q) return;

    const frag = document.createDocumentFragment();
    for (const star of list) frag.appendChild(renderStarCard(star));
    starGrid.appendChild(frag);
  }

  function renderStarCard(star) {
    const node = starCardTemplate.content.firstElementChild.cloneNode(true);
    renderAvatar(node.querySelector('[data-role="avatar"]'), star.name, star.image);
    node.querySelector('[data-role="name"]').textContent = star.name;
    node.querySelector('[data-role="meta"]').textContent = `${star.count} vidéo${star.count > 1 ? 's' : ''}`;
    node.querySelector('[data-action="open-star-profile"]').addEventListener('click', () => openStarProfile(star.name));
    node.querySelector('[data-action="edit-star"]').addEventListener('click', (e) => { e.stopPropagation(); openStarEditor(getStarByName(star.name) || star); });
    return node;
  }

  function renderAvatar(el, name, image) {
    el.innerHTML = '';
    const imgUrl = String(image || '').trim();
    if (imgUrl) {
      const img = document.createElement('img');
      img.src = normalizeUrl(imgUrl);
      img.alt = name || '';
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => { el.innerHTML = ''; el.textContent = initials(name); };
      el.appendChild(img);
    } else {
      el.textContent = initials(name);
    }
  }
  function initials(name) { const parts = String(name || '').trim().split(/\s+/).filter(Boolean); return ((parts[0]?.[0] || '?') + (parts[1]?.[0] || '')).toUpperCase(); }

  function openStarEditor(star) {
    editingStarId = star && star.id ? star.id : null;
    starDialogTitle.textContent = editingStarId ? 'Modifier la star' : 'Ajouter une star';
    starIdInput.value = editingStarId || '';
    starNameInput.value = star?.name || '';
    starImageInput.value = star?.image || '';
    starNotesInput.value = star?.notes || '';
    starSearchStatus.textContent = 'La photo peut être recherchée automatiquement.';
    starSearchStatus.dataset.state = '';
    starLookupPreview.hidden = true;
    starLookupPreview.innerHTML = '';
    starDialog.showModal();
    starNameInput.focus();
  }

  async function onStarSave(e) {
    e.preventDefault();
    const name = starNameInput.value.trim();
    if (!name) { starForm.reportValidity(); return; }
    const image = starImageInput.value.trim() ? normalizeUrl(starImageInput.value.trim()) : '';
    const notes = starNotesInput.value.trim();
    const k = name.toLocaleLowerCase('fr');
    const existingByName = stars.find(s => s.name.toLocaleLowerCase('fr') === k && s.id !== editingStarId);
    if (existingByName) { alert('Une star avec ce nom existe déjà.'); return; }

    if (editingStarId) {
      const idx = stars.findIndex(s => s.id === editingStarId);
      if (idx !== -1) {
        const prevName = stars[idx].name;
        stars[idx] = { ...stars[idx], name, image, notes };
        if (prevName.toLocaleLowerCase('fr') !== k) {
          items = items.map(i => i.actor.toLocaleLowerCase('fr') === prevName.toLocaleLowerCase('fr') ? { ...i, actor: name } : i);
          saveItems();
        }
      }
    } else {
      stars.push({ id: uid(), name, image, notes, createdAt: Date.now() });
    }
    stars.sort(sortByName);
    saveStars();
    starDialog.close();
    render();
    if (starProfileDialog.open) openStarProfile(name, true);
  }
  function openStarProfile(name, refreshOnly = false) {
    const star = getStarByName(name) || { id: '', name: String(name || '').trim(), image: '', notes: '' };
    currentStarProfile = star.name;
    renderAvatar(starProfileAvatar, star.name, star.image);
    starProfileName.textContent = star.name;
    const videos = items.filter(i => i.actor.toLocaleLowerCase('fr') === star.name.toLocaleLowerCase('fr')).sort((a, b) => b.createdAt - a.createdAt);
    starProfileMeta.textContent = `${videos.length} vidéo${videos.length > 1 ? 's' : ''}`;
    starProfileNotes.textContent = star.notes || 'Aucune note pour cette star.';
    starProfileVideos.innerHTML = '';
    if (videos.length) {
      const frag = document.createDocumentFragment();
      for (const v of videos) frag.appendChild(renderCard(v));
      starProfileVideos.appendChild(frag);
    } else {
      starProfileVideos.innerHTML = '<div class="category-empty">Aucune vidéo pour cette star. Ajoutez-en une ou cherchez sur internet.</div>';
    }
    starProfileOnline.hidden = true;
    starProfileOnline.innerHTML = '';
    if (!refreshOnly && !starProfileDialog.open) starProfileDialog.showModal();
  }

  async function refreshStarProfileOnline(name) {
    const q = String(name || currentStarProfile || '').trim();
    if (!q) return;
    starProfileOnline.hidden = false;
    starProfileOnline.innerHTML = '<div class="loading-line">Recherche internet en cours...</div>';
    const data = await searchStarProfileOnly(q);
    renderOnlineStarResult(starProfileOnline, data, { mode: 'profile' });
  }

  async function onStarSearchInput() {
    const q = starSearchInput.value.trim();
    renderStars();
    starOnlineResult.hidden = !q;
    if (!q) { starOnlineResult.innerHTML = ''; return; }
    const token = ++starSearchToken;
    starOnlineResult.innerHTML = '<div class="loading-line">Recherche de la star sur internet...</div>';
    const data = await searchStarProfileOnly(q);
    if (token !== starSearchToken) return;
    renderOnlineStarResult(starOnlineResult, data, { mode: 'search' });
  }

  async function lookupStarAndFill(name, force) {
    const q = String(name || '').trim();
    if (!q) return;
    starSearchStatus.textContent = 'Recherche internet en cours...';
    starSearchStatus.dataset.state = 'loading';
    starLookupPreview.hidden = false;
    starLookupPreview.innerHTML = '<div class="loading-line">Recherche photo et infos...</div>';
    const data = await searchStarProfileOnly(q);
    if (data.profile?.image && (force || !starImageInput.value.trim())) starImageInput.value = data.profile.image;
    if (data.profile?.description && (force || !starNotesInput.value.trim())) starNotesInput.value = data.profile.description;
    starSearchStatus.textContent = data.profile ? 'Informations trouvées. Vous pouvez modifier avant d\'enregistrer.' : 'Aucune fiche fiable trouvée, vous pouvez remplir manuellement.';
    starSearchStatus.dataset.state = data.profile ? 'success' : 'warning';
    renderOnlineStarResult(starLookupPreview, data, { mode: 'lookup' });
  }

  function renderOnlineStarResult(container, data, opts = {}) {
    const profile = data.profile;
    container.hidden = false;
    if (!profile) {
      container.innerHTML = `<div class="category-empty">Aucune fiche fiable trouvée pour "${escapeHtml(data.query || '')}". Vous pouvez créer la fiche manuellement.</div>`;
      return;
    }
    container.innerHTML = `
      <div class="star-online-head">
        <div>
          <h3>${opts.mode === 'profile' ? 'Fiche internet' : 'Résultat internet'}</h3>
          <p>Informations publiques trouvées automatiquement. Vérifiez avant d'enregistrer.</p>
        </div>
      </div>
      <div class="star-online-profile">
        ${profile.image ? `<img src="${escapeHtml(profile.image)}" alt="${escapeHtml(profile.title || data.query)}" referrerpolicy="no-referrer">` : `<div class="star-avatar star-avatar-lg">${escapeHtml(initials(profile.title || data.query))}</div>`}
        <div>
          <h4>${escapeHtml(profile.title || data.query)}</h4>
          <p>${escapeHtml(profile.description || 'Profil trouvé sur internet.')}</p>
          <div class="star-online-actions">
            <button type="button" class="btn btn-sm btn-primary" data-act="save-star">Enregistrer la fiche star</button>
            <button type="button" class="btn btn-sm btn-ghost" data-act="add-video">Ajouter une vidéo manuellement</button>
            ${profile.pageUrl ? `<a class="btn btn-sm btn-ghost" href="${escapeHtml(profile.pageUrl)}" target="_blank" rel="noopener noreferrer">Source</a>` : ''}
          </div>
        </div>
      </div>`;

    const saveBtn = container.querySelector('[data-act="save-star"]');
    if (saveBtn) saveBtn.addEventListener('click', () => {
      const name = profile.title || data.query;
      const existing = getStarByName(name);
      if (existing) {
        existing.image = existing.image || profile.image || '';
        existing.notes = existing.notes || profile.description || '';
        saveStars();
      } else {
        stars.push({ id: uid(), name, image: profile.image || '', notes: profile.description || '', createdAt: Date.now() });
        stars.sort(sortByName);
        saveStars();
      }
      render();
      openStarProfile(name, starProfileDialog.open);
      saveBtn.textContent = 'Fiche enregistrée';
      saveBtn.disabled = true;
    });

    const addVideoBtn = container.querySelector('[data-act="add-video"]');
    if (addVideoBtn) addVideoBtn.addEventListener('click', () => {
      const name = profile.title || data.query;
      ensureStar(name); saveStars(); render();
      openEditor(null, { actor: name });
    });
  }

  async function searchStarProfileOnly(query) {
    const q = String(query || '').trim();
    if (!q) return { query: q, profile: null };
    const profile = await searchStarProfile(q);
    return { query: q, profile };
  }

  async function searchStarProfile(query) {
    // Wikipedia APIs: search + summary + thumbnail. CORS-friendly.
    const attempts = [query, `${query} acteur`, `${query} actrice`, `${query} singer`, `${query} artist`];
    for (const a of attempts) {
      try {
        const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(a)}&format=json&origin=*`;
        const res = await fetchWithTimeout(searchUrl, 7000);
        if (!res.ok) continue;
        const data = await res.json();
        const results = data?.query?.search || [];
        for (const r of results.slice(0, 5)) {
          const title = String(r.title || '').trim();
          if (!title) continue;
          const summary = await fetchWikiSummary(title);
          if (!summary) continue;
          if (!isLikelyPerson(summary, query)) continue;
          return summary;
        }
      } catch {}
    }
    // fallback: try direct summary
    const direct = await fetchWikiSummary(query);
    if (direct) return direct;
    return null;
  }

  function isLikelyPerson(summary, query) {
    const desc = `${summary.description || ''} ${summary.extract || ''}`.toLowerCase();
    const q = String(query).toLowerCase();
    const hasQuery = q.split(/\s+/).filter(Boolean).every(p => (summary.title || '').toLowerCase().includes(p) || desc.includes(p));
    const personHints = ['actor', 'actress', 'singer', 'rapper', 'musician', 'model', 'comedian', 'person', 'born', 'footballer', 'player', 'artist', 'influencer', 'youtuber', 'director'];
    return hasQuery || personHints.some(h => desc.includes(h));
  }

  async function fetchWikiSummary(title) {
    const endpoint = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`;
    try {
      const res = await fetchWithTimeout(endpoint, 7000);
      if (!res.ok) return null;
      const d = await res.json();
      if (d.type === 'disambiguation' || d.type === 'no-extract') return null;
      const image = d.thumbnail?.source || d.originalimage?.source || '';
      return {
        title: String(d.title || title).trim(),
        description: String(d.extract || d.description || '').trim(),
        image: image,
        pageUrl: d.content_urls?.desktop?.page || d.content_urls?.mobile?.page || '',
      };
    } catch { return null; }
  }

  // ---- Player / embed ----
  function getEmbedInfo(itemOrUrl) {
    const isItem = itemOrUrl && typeof itemOrUrl === 'object';
    const rawUrl = isItem ? itemOrUrl.url : itemOrUrl;
    const normalized = normalizeUrl(rawUrl);
    const explicitEmbed = isItem ? String(itemOrUrl.embedUrl || '').trim() : '';
    if (explicitEmbed) {
      const u = normalizeUrl(explicitEmbed);
      if (/\.(m3u8)(\?|#|$)/i.test(u)) return { type: 'hls', src: u };
      if (/\.(mp4|webm|ogg|m4v|mov)(\?|#|$)/i.test(u)) return { type: 'video', src: u };
      return { type: 'iframe', src: u };
    }
    const yt = getYouTubeId(normalized); if (yt) return { type: 'iframe', src: `https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&rel=0` };
    const vimeo = getVimeoId(normalized); if (vimeo) return { type: 'iframe', src: `https://player.vimeo.com/video/${vimeo}?autoplay=1` };
    const dm = getDailymotionId(normalized); if (dm) return { type: 'iframe', src: `https://www.dailymotion.com/embed/video/${dm}?autoplay=1` };
    const twitch = getTwitchEmbed(normalized); if (twitch) return twitch;
    const drive = getGoogleDriveEmbed(normalized); if (drive) return drive;
    const dropbox = getDropboxEmbed(normalized); if (dropbox) return dropbox;
    if (/\.(m3u8)(\?|#|$)/i.test(normalized)) return { type: 'hls', src: normalized };
    if (/\.(mp4|webm|ogg|m4v|mov)(\?|#|$)/i.test(normalized)) return { type: 'video', src: normalized };
    return { type: 'link', src: normalized };
  }
  function getTwitchEmbed(url) {
    try {
      const u = new URL(normalizeUrl(url)); const host = u.hostname.replace(/^www\./, '').toLowerCase();
      if (!host.endsWith('twitch.tv')) return null;
      const parts = u.pathname.split('/').filter(Boolean); const parent = location.hostname || 'localhost';
      if (parts[0] === 'videos' && /^\d+$/.test(parts[1] || '')) return { type: 'iframe', src: `https://player.twitch.tv/?video=v${parts[1]}&parent=${encodeURIComponent(parent)}&autoplay=true` };
      if (parts[0] === 'clip' && parts[1]) return { type: 'iframe', src: `https://clips.twitch.tv/embed?clip=${encodeURIComponent(parts[1])}&parent=${encodeURIComponent(parent)}&autoplay=true` };
      if (parts[0] && !['directory', 'downloads', 'p', 'settings', 'clips'].includes(parts[0])) return { type: 'iframe', src: `https://player.twitch.tv/?channel=${encodeURIComponent(parts[0])}&parent=${encodeURIComponent(parent)}&autoplay=true` };
    } catch {}
    return null;
  }
  function getGoogleDriveEmbed(url) { try { const u = new URL(normalizeUrl(url)); if (!u.hostname.toLowerCase().includes('drive.google.com')) return null; const m = u.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/); const id = m ? m[1] : u.searchParams.get('id'); if (id) return { type: 'iframe', src: `https://drive.google.com/file/d/${id}/preview` }; } catch {} return null; }
  function getDropboxEmbed(url) { try { const u = new URL(normalizeUrl(url)); if (!u.hostname.toLowerCase().includes('dropbox.com')) return null; if (!/\.(mp4|webm|ogg|m4v|mov)(\?|$)/i.test(u.pathname + u.search)) return null; u.searchParams.set('raw', '1'); u.searchParams.delete('dl'); return { type: 'video', src: u.toString() }; } catch {} return null; }

  function openPlayer(item) {
    playerTitle.textContent = item.title;
    playerMeta.textContent = [item.actor, item.group].filter(Boolean).join(' • ');
    currentPlayerUrl = normalizeUrl(item.url);
    playerExternalLink.href = currentPlayerUrl;
    playerFrame.innerHTML = '';
    renderPlayer(item);
    playerDialog.showModal();
  }
  function closePlayer() { playerDialog.close(); }

  function renderPlayer(item) {
    playerFrame.innerHTML = '';
    const attempts = buildPlayerAttempts(item);
    let index = 0;
    const status = document.createElement('div'); status.className = 'player-status'; status.textContent = 'Chargement du lecteur...';
    const mount = document.createElement('div'); mount.className = 'player-mount';
    playerFrame.append(status, mount);
    const tryNext = async () => {
      if (index >= attempts.length) { status.remove(); mount.innerHTML = ''; mount.appendChild(buildPlayerFallback(item)); return; }
      const attempt = attempts[index++]; status.textContent = attempt.label;
      mount.innerHTML = '';
      try { await attempt.render(mount); status.remove(); } catch { tryNext(); }
    };
    tryNext();
  }

  function buildPlayerAttempts(item) {
    const normalized = normalizeUrl(item.url);
    const embed = getEmbedInfo(item);
    const attempts = []; const seen = new Set();
    const add = (k, a) => { if (!k || seen.has(k)) return; seen.add(k); attempts.push(a); };
    if (embed.type !== 'link') add(embed.type + ':' + embed.src, createEmbedAttempt(embed, 'Lecteur intégré...'));
    const yt = getYouTubeId(normalized);
    if (yt) { add('yt1', createEmbedAttempt({ type: 'iframe', src: `https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&rel=0` }, 'Lecteur YouTube...')); add('yt2', createEmbedAttempt({ type: 'iframe', src: `https://www.youtube.com/embed/${yt}?autoplay=1&rel=0` }, 'Lecteur YouTube alternatif...')); }
    const vimeo = getVimeoId(normalized); if (vimeo) add('vm', createEmbedAttempt({ type: 'iframe', src: `https://player.vimeo.com/video/${vimeo}?autoplay=1` }, 'Lecteur Vimeo...'));
    const dm = getDailymotionId(normalized); if (dm) add('dm', createEmbedAttempt({ type: 'iframe', src: `https://www.dailymotion.com/embed/video/${dm}?autoplay=1` }, 'Lecteur Dailymotion...'));
    add('generic', { label: 'Tentative de lecteur générique...', render: (mount) => new Promise((resolve) => { const iframe = document.createElement('iframe'); iframe.src = normalized; iframe.title = 'Lecteur vidéo'; iframe.allow = 'autoplay; fullscreen; picture-in-picture'; iframe.allowFullscreen = true; iframe.onload = () => resolve(); iframe.onerror = () => resolve(); mount.appendChild(iframe); setTimeout(resolve, 2500); }) });
    return attempts;
  }

  function createEmbedAttempt(embed, label) {
    return {
      label,
      render: (mount) => new Promise((resolve, reject) => {
        if (embed.type === 'iframe') {
          const iframe = document.createElement('iframe');
          iframe.src = embed.src; iframe.title = 'Lecteur vidéo';
          iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen';
          iframe.allowFullscreen = true; iframe.referrerPolicy = 'strict-origin-when-cross-origin';
          let settled = false; const ok = () => { if (!settled) { settled = true; resolve(); } };
          iframe.onload = ok; iframe.onerror = () => { if (!settled) { settled = true; reject(new Error('iframe')); } };
          mount.appendChild(iframe); setTimeout(ok, 2500); return;
        }
        if (embed.type === 'hls') {
          const video = document.createElement('video'); video.controls = true; video.autoplay = true; video.playsInline = true; mount.appendChild(video);
          if (video.canPlayType('application/vnd.apple.mpegurl')) { video.src = embed.src; video.onloadedmetadata = () => resolve(); video.onerror = () => reject(); return; }
          if (window.Hls && window.Hls.isSupported()) {
            const hls = new window.Hls(); hls.loadSource(embed.src); hls.attachMedia(video);
            hls.on(window.Hls.Events.MANIFEST_PARSED, () => { resolve(); video.play().catch(() => {}); });
            hls.on(window.Hls.Events.ERROR, (_, data) => { if (data?.fatal) { hls.destroy(); reject(); } }); return;
          }
          reject(); return;
        }
        if (embed.type === 'video') {
          const video = document.createElement('video'); video.src = embed.src; video.controls = true; video.autoplay = true; video.playsInline = true;
          video.onloadedmetadata = () => resolve(); video.onerror = () => reject(); mount.appendChild(video); return;
        }
        reject();
      })
    };
  }

  function buildPlayerFallback(item) {
    const fallback = document.createElement('div');
    fallback.className = 'player-fallback';
    const img = document.createElement('img'); img.alt = ''; img.style.maxHeight = '50%'; img.style.objectFit = 'contain';
    attachSmartThumbnail(img, item, ''); if (getThumbnailCandidates(item).length) fallback.appendChild(img);
    const p = document.createElement('p'); p.textContent = 'Impossible de lire cette vidéo directement dans l\'application.'; fallback.appendChild(p);
    const hint = document.createElement('p'); hint.style.fontSize = '0.85rem'; hint.style.opacity = '0.8';
    hint.textContent = 'Certains sites bloquent l\'intégration. Ouvrez le lien ou copiez-le pour le tester en navigation privée.'; fallback.appendChild(hint);
    const actions = document.createElement('div'); actions.className = 'player-fallback-actions';
    const open = document.createElement('a'); open.className = 'btn btn-primary btn-sm'; open.href = normalizeUrl(item.url); open.target = '_blank'; open.rel = 'noopener noreferrer'; open.textContent = 'Ouvrir le lien';
    const copy = document.createElement('button'); copy.type = 'button'; copy.className = 'btn btn-ghost btn-sm'; copy.textContent = 'Copier pour navigation privée'; copy.addEventListener('click', () => copyVideoForPrivate(item.url, copy));
    actions.append(open, copy); fallback.appendChild(actions);
    return fallback;
  }

  async function copyCurrentVideoForPrivate() { if (currentPlayerUrl) await copyVideoForPrivate(currentPlayerUrl, playerPrivateBtn); }
  async function copyVideoForPrivate(url, btn) {
    const normalized = normalizeUrl(url); const original = btn ? btn.textContent : '';
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(normalized);
      else { const ta = document.createElement('textarea'); ta.value = normalized; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
      if (btn) { btn.textContent = 'Lien copié'; setTimeout(() => { btn.textContent = original; }, 1600); }
    } catch { window.prompt('Copiez ce lien et ouvrez-le en navigation privée :', normalized); if (btn) btn.textContent = original; }
  }

})();
