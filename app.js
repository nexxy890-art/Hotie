const GITHUB_USERNAME = "nexxy890-art";
const REPO_NAME = "Hotie";
const IMAGES_FOLDER = "images";

const PAGE_SIZE = 5;
const CACHE_TTL = 10 * 60 * 1000;
const SETTINGS_KEY = `hotie_fresh_settings_${GITHUB_USERNAME}_${REPO_NAME}`;
const FAVS_KEY = `hotie_fresh_favs_${GITHUB_USERNAME}_${REPO_NAME}`;
const MUSIC_KEY = `hotie_fresh_music_${GITHUB_USERNAME}_${REPO_NAME}`;

const DEFAULT_SETTINGS = {
  sort: "latest",
  cardHeight: "268px",
  borderWidth: "4px",
  showNames: true
};

const IMG_EXTS = [".jpg", ".jpeg", ".png", ".gif", ".webp", ".avif"];

const $ = id => document.getElementById(id);

const gallery = $("gallery");
const statusEl = $("status");
const countBadge = $("countBadge");
const imgTotalEl = $("imgTotal");
const favTotalEl = $("favTotal");
const searchInput = $("searchInput");
const tabsEl = $("tabs");
const favViewBtn = $("favViewBtn");
const loadMoreBtn = $("loadMoreBtn");
const showNamesCheck = $("showNamesCheck");
const musicVolumeEl = $("musicVolume");
const saveNote = $("saveNote");
const toastEl = $("toast");
const bgMusic = $("bgMusic");
const musicBtn = $("musicBtn");

let categories = [
  { id: "all", label: "All", keywords: [] },
  { id: "welcome", label: "Welcome", keywords: ["welcome", "wallkum"] },
  { id: "cute", label: "Cute", keywords: ["cute"] },
  { id: "love", label: "Love", keywords: ["love"] },
  { id: "attitude", label: "Attitude", keywords: ["attitude"] }
];

let currentSettings = { ...DEFAULT_SETTINGS };
let favorites = new Set();
let imagesList = [];
let filteredList = [];
let activeCategory = "all";
let onlyFavorites = false;
let visibleCount = PAGE_SIZE;
let currentIndex = 0;

let musicWantedOn = false;
let musicPlaying = false;

function showToast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toastEl.classList.remove("show"), 2000);
}

function loadMusicPref() {
  let vol = 0.75;
  try {
    const raw = JSON.parse(localStorage.getItem(MUSIC_KEY) || "null");
    if (raw) {
      if (typeof raw.wantedOn === "boolean") musicWantedOn = raw.wantedOn;
      if (typeof raw.volume === "number") vol = Math.min(1, Math.max(0, raw.volume));
    }
  } catch {}
  if (bgMusic) {
    bgMusic.loop = true;
    bgMusic.volume = vol;
    bgMusic.muted = !musicWantedOn;
  }
  if (musicVolumeEl) musicVolumeEl.value = String(vol);
  syncMusicUI(musicWantedOn ? "Music: Saved Unmuted" : "Music: Muted");
}

function saveMusicPref() {
  try {
    localStorage.setItem(
      MUSIC_KEY,
      JSON.stringify({ wantedOn: musicWantedOn, volume: bgMusic ? bgMusic.volume : 0.75 })
    );
  } catch {}
}

function syncMusicUI(labelOverride) {
  if (!musicBtn) return;
  musicBtn.textContent = labelOverride || (musicPlaying ? "Music: Unmuted" : "Music: Muted");
  musicBtn.classList.toggle("playing", musicPlaying || musicWantedOn);
  musicBtn.setAttribute("aria-pressed", String(musicPlaying || musicWantedOn));
}

async function unmuteAndPlayMusic() {
  if (!bgMusic) return false;
  bgMusic.loop = true;
  bgMusic.muted = false;
  musicWantedOn = true;
  saveMusicPref();
  try {
    await bgMusic.play();
    musicPlaying = true;
    syncMusicUI("Music: Unmuted");
    return true;
  } catch {
    musicPlaying = false;
    syncMusicUI("Tap to Unmute");
    return false;
  }
}

function muteMusic(persistOff = true) {
  if (bgMusic) {
    bgMusic.muted = true;
    bgMusic.pause();
  }
  musicPlaying = false;
  if (persistOff) {
    musicWantedOn = false;
    saveMusicPref();
  }
  syncMusicUI("Music: Muted");
}

function loadFavorites() {
  try {
    const arr = JSON.parse(localStorage.getItem(FAVS_KEY) || "[]");
    if (Array.isArray(arr)) favorites = new Set(arr);
  } catch {}
  if (favTotalEl) favTotalEl.textContent = String(favorites.size);
}

function saveFavorites() {
  try { localStorage.setItem(FAVS_KEY, JSON.stringify([...favorites])); } catch {}
  if (favTotalEl) favTotalEl.textContent = String(favorites.size);
}

function loadSavedSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) currentSettings = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {}
}

function applySettingsToUI() {
  document.documentElement.style.setProperty("--card-h", currentSettings.cardHeight);
  document.documentElement.style.setProperty("--border-w", currentSettings.borderWidth);
  document.body.classList.toggle("hide-names", !currentSettings.showNames);
  if (showNamesCheck) showNamesCheck.checked = currentSettings.showNames;
}

function buildCustomDropdown(containerId, options, getValue, onSelect) {
  const root = $(containerId);
  if (!root) return () => {};
  function render() {
    const current = getValue();
    const activeOpt = options.find(o => o.value === current) || options[0];
    root.innerHTML = `
      <button class="dd-btn" type="button" aria-expanded="false">
        <span>${activeOpt.label}</span><span>▾</span>
      </button>
      <div class="dd-menu" role="listbox">
        ${options.map(o => `<button class="dd-option" type="button" role="option" data-val="${o.value}" aria-selected="${o.value === current}">${o.label}<span>${o.value === current ? "●" : ""}</span></button>`).join("")}
      </div>
    `;
    const btn = root.querySelector(".dd-btn");
    btn?.addEventListener("click", e => {
      e.stopPropagation();
      const willOpen = !root.classList.contains("open");
      document.querySelectorAll(".dd.open").forEach(d => d.classList.remove("open"));
      root.classList.toggle("open", willOpen);
      btn.setAttribute("aria-expanded", String(willOpen));
    });
    root.querySelectorAll(".dd-option").forEach(optBtn => {
      optBtn.addEventListener("click", () => {
        onSelect(optBtn.dataset.val);
        root.classList.remove("open");
        render();
      });
    });
  }
  render();
  return render;
}

document.addEventListener("click", e => {
  document.querySelectorAll(".dd.open").forEach(d => d.classList.remove("open"));
  if (musicWantedOn && !musicPlaying && !e.target.closest("#musicBtn")) {
    unmuteAndPlayMusic();
  }
});

loadSavedSettings();
loadFavorites();
loadMusicPref();
applySettingsToUI();

const renderSortDD = buildCustomDropdown("ddSort", [
  { value: "latest", label: "Latest (New first)" },
  { value: "az", label: "Name (A–Z)" },
  { value: "za", label: "Name (Z–A)" }
], () => currentSettings.sort, val => { currentSettings.sort = val; applyFilters(true); });

const renderDensityDD = buildCustomDropdown("ddDensity", [
  { value: "215px", label: "Compact" },
  { value: "268px", label: "Balanced" },
  { value: "335px", label: "Tall" }
], () => currentSettings.cardHeight, val => { currentSettings.cardHeight = val; applySettingsToUI(); });

const renderBorderDD = buildCustomDropdown("ddBorder", [
  { value: "2px", label: "Medium (2px)" },
  { value: "4px", label: "Thick (4px)" },
  { value: "5px", label: "Extra Thick (5px)" }
], () => currentSettings.borderWidth, val => { currentSettings.borderWidth = val; applySettingsToUI(); });

async function fetchWithTimeout(url, ms = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try { return await fetch(url, { cache: "no-store", signal: controller.signal }); }
  finally { clearTimeout(timer); }
}

async function loadCategories() {
  try {
    const res = await fetchWithTimeout("./categories.json", 3000);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length) categories = data;
    }
  } catch {}
  renderTabs();
}

function renderTabs() {
  if (!tabsEl) return;
  tabsEl.innerHTML = categories
    .map(cat => `<button class="tab ${!onlyFavorites && cat.id === activeCategory ? "active" : ""}" data-cat="${cat.id}" type="button">${cat.label}</button>`)
    .join("");
  favViewBtn?.classList.toggle("active", onlyFavorites);
}

function detectCategory(filename) {
  const lower = filename.toLowerCase();
  for (const cat of categories) {
    if (cat.keywords && cat.keywords.some(k => lower.includes(k))) return cat.id;
  }
  return "general";
}

function mergeManifestFirst(manifestItems, apiItems) {
  const map = new Map();
  [...manifestItems, ...apiItems].forEach(it => {
    if (it && it.name && !map.has(it.name)) map.set(it.name, it);
  });
  return [...map.values()];
}

async function loadImages(force = false) {
  const cacheKey = `hotie_fresh_imgs_${GITHUB_USERNAME}_${REPO_NAME}`;
  let cached = null;
  try { cached = JSON.parse(sessionStorage.getItem(cacheKey) || "null"); } catch {}
  if (force) { try { sessionStorage.removeItem(cacheKey); } catch {} cached = null; }

  if (statusEl) {
    statusEl.style.display = "block";
    statusEl.textContent = "Loading Hotie images...";
  }

  let manifestItems = [];
  try {
    const mRes = await fetchWithTimeout(`./images.json?t=${Date.now()}`, 3500);
    if (mRes.ok) {
      const names = await mRes.json();
      if (Array.isArray(names)) {
        manifestItems = names
          .filter(n => typeof n === "string" && IMG_EXTS.some(ext => n.toLowerCase().endsWith(ext)))
          .map((name, order) => ({
            name, order, category: detectCategory(name),
            url: `./${IMAGES_FOLDER}/${encodeURIComponent(name)}`,
            rawUrl: `https://raw.githubusercontent.com/${GITHUB_USERNAME}/${REPO_NAME}/main/${IMAGES_FOLDER}/${encodeURIComponent(name)}`
          }));
      }
    }
  } catch {}

  let apiItems = [];
  try {
    const apiUrl = `https://api.github.com/repos/${GITHUB_USERNAME}/${REPO_NAME}/contents/${IMAGES_FOLDER}?t=${Date.now()}`;
    const res = await fetchWithTimeout(apiUrl, 5000);
    if (res.ok) {
      const files = await res.json();
      if (Array.isArray(files)) {
        apiItems = files
          .filter(f => f && f.type === "file" && IMG_EXTS.some(ext => f.name.toLowerCase().endsWith(ext)))
          .map((f, idx) => ({
            name: f.name, order: manifestItems.length + idx, category: detectCategory(f.name),
            url: `./${IMAGES_FOLDER}/${encodeURIComponent(f.name)}`,
            rawUrl: f.download_url
          }));
      }
    }
  } catch {}

  const baseList = apiItems.length ? mergeManifestFirst(manifestItems, apiItems) : manifestItems;
  if (baseList.length) {
    imagesList = baseList;
    try { sessionStorage.setItem(cacheKey, JSON.stringify({ time: Date.now(), items: imagesList })); } catch {}
  } else if (cached && Array.isArray(cached.items)) {
    imagesList = cached.items;
  } else {
    imagesList = [];
  }

  if (imgTotalEl) imgTotalEl.textContent = String(imagesList.length);
  applyFilters(true);
}

function applyFilters(resetPage = false) {
  if (resetPage) visibleCount = PAGE_SIZE;
  const q = (searchInput?.value || "").trim().toLowerCase();

  filteredList = imagesList.filter(item => {
    const favOk = !onlyFavorites || favorites.has(item.name);
    const catOk = onlyFavorites || activeCategory === "all" || item.category === activeCategory;
    const qOk = !q || item.name.toLowerCase().includes(q);
    return favOk && catOk && qOk;
  });

  if (currentSettings.sort === "latest") filteredList.sort((a, b) => (a.order ?? 9999) - (b.order ?? 9999));
  else if (currentSettings.sort === "az") filteredList.sort((a, b) => a.name.localeCompare(b.name));
  else if (currentSettings.sort === "za") filteredList.sort((a, b) => b.name.localeCompare(a.name));

  renderGallery();
}

function toggleFavorite(name, btnEl) {
  const willSave = !favorites.has(name);
  if (willSave) favorites.add(name); else favorites.delete(name);
  saveFavorites();
  if (btnEl) {
    btnEl.classList.toggle("active", willSave);
    btnEl.classList.remove("pop");
    void btnEl.offsetWidth;
    if (willSave) btnEl.classList.add("pop");
  }
  showToast(willSave ? "Saved to Favorites ♥" : "Removed from Favorites");
  if (onlyFavorites) applyFilters(false);
}

function renderGallery() {
  if (!gallery) return;
  const slice = filteredList.slice(0, visibleCount);
  if (countBadge) countBadge.textContent = `${slice.length} / ${filteredList.length}`;

  if (!filteredList.length) {
    gallery.innerHTML = "";
    if (loadMoreBtn) loadMoreBtn.style.display = "none";
    if (statusEl) {
      statusEl.style.display = "block";
      statusEl.textContent = onlyFavorites
        ? "Abhi koi image favorite nahi ki gayi — kisi bhi image ke ♥ par tap karein."
        : "Is filter mein koi image nahi mili.";
    }
    return;
  }

  if (statusEl) statusEl.style.display = "none";
  const frag = document.createDocumentFragment();

  slice.forEach((item, idx) => {
    const isFav = favorites.has(item.name);
    const card = document.createElement("article");
    card.className = "card";
    card.innerHTML = `
      <div class="thumb-wrap">
        <span class="badge">${item.category}</span>
        <button class="heart-btn ${isFav ? "active" : ""}" type="button" aria-label="Favorite ${item.name}">♥</button>
        <img src="${item.url}" alt="${item.name}" loading="lazy" decoding="async" />
      </div>
      <div class="card-footer">
        <span class="name" title="${item.name}">${item.name}</span>
        <div class="card-actions">
          <button class="mini-btn share-card-btn" type="button">Share</button>
          <button class="dl-btn" type="button">Download</button>
        </div>
      </div>
    `;

    const img = card.querySelector("img");
    img.addEventListener("error", () => {
      if (img.dataset.retried) return;
      img.dataset.retried = "1";
      img.src = item.rawUrl;
    });
    img.addEventListener("click", () => openLightbox(idx));

    const heartBtn = card.querySelector(".heart-btn");
    heartBtn.addEventListener("click", e => { e.stopPropagation(); toggleFavorite(item.name, heartBtn); });

    card.querySelector(".share-card-btn").addEventListener("click", () => shareImage(item));
    card.querySelector(".dl-btn").addEventListener("click", () => downloadImage(item.url, item.name));
    frag.appendChild(card);
  });

  gallery.replaceChildren(frag);

  const remaining = filteredList.length - visibleCount;
  if (loadMoreBtn) {
    if (remaining > 0) {
      loadMoreBtn.textContent = `Show ${Math.min(PAGE_SIZE, remaining)} More (${remaining} left)`;
      loadMoreBtn.style.display = "inline-flex";
    } else {
      loadMoreBtn.style.display = "none";
    }
  }
}

async function shareImage(item) {
  const fullUrl = new URL(item.url, window.location.href).href;
  const text = `Check out this drop on Hotie: ${item.name}`;
  if (navigator.share) { try { await navigator.share({ title: "Hotie", text, url: fullUrl }); return; } catch {} }
  try { await navigator.clipboard.writeText(`${text} — ${fullUrl}`); showToast("Image link copied!"); } catch { showToast(fullUrl); }
}

async function downloadImage(url, filename) {
  showToast("Downloading...");
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objUrl);
  } catch { window.open(url, "_blank", "noopener"); }
}

musicBtn?.addEventListener("click", async e => {
  e.stopPropagation();
  if (musicPlaying) {
    muteMusic(true);
    showToast("Music Muted (Saved)");
  } else {
    const ok = await unmuteAndPlayMusic();
    showToast(ok ? "Music Unmuted & Looping (Saved)" : "music.mp3 check karein");
  }
});

musicVolumeEl?.addEventListener("input", e => {
  if (bgMusic) bgMusic.volume = Number(e.target.value);
  saveMusicPref();
});

$("surpriseBtn")?.addEventListener("click", () => {
  if (!imagesList.length) return;
  const rand = imagesList[Math.floor(Math.random() * imagesList.length)];
  onlyFavorites = false;
  activeCategory = "all";
  if (searchInput) searchInput.value = "";
  renderTabs();
  filteredList = [...imagesList];
  const idx = filteredList.findIndex(x => x.name === rand.name);
  visibleCount = Math.max(PAGE_SIZE, idx + 1);
  renderGallery();
  openLightbox(Math.max(0, idx));
  showToast("Surprise drop!");
});

const lightbox = $("lightbox");
const lbImg = $("lbImg");
const lbFavBtn = $("lbFavBtn");

function syncLightboxFav() {
  const item = filteredList[currentIndex];
  if (!item || !lbFavBtn) return;
  lbFavBtn.textContent = favorites.has(item.name) ? "♥ Saved" : "♡ Save";
}

function openLightbox(idx) {
  currentIndex = idx;
  const item = filteredList[currentIndex];
  if (!item || !lightbox || !lbImg) return;
  lbImg.src = item.url;
  lbImg.alt = item.name;
  syncLightboxFav();
  lightbox.classList.add("open");
}

function closeLightbox() { lightbox?.classList.remove("open"); if (lbImg) lbImg.src = ""; }
$("lbClose")?.addEventListener("click", closeLightbox);
lightbox?.addEventListener("click", e => { if (e.target === lightbox) closeLightbox(); });
$("prevBtn")?.addEventListener("click", () => { if (filteredList.length) openLightbox((currentIndex - 1 + filteredList.length) % filteredList.length); });
$("nextBtn")?.addEventListener("click", () => { if (filteredList.length) openLightbox((currentIndex + 1) % filteredList.length); });
lbFavBtn?.addEventListener("click", () => {
  const item = filteredList[currentIndex];
  if (!item) return;
  toggleFavorite(item.name);
  syncLightboxFav();
  renderGallery();
});
$("lbShareBtn")?.addEventListener("click", () => { const item = filteredList[currentIndex]; if (item) shareImage(item); });
$("lbDownload")?.addEventListener("click", () => { const item = filteredList[currentIndex]; if (item) downloadImage(item.url, item.name); });

let touchStartX = 0;
lightbox?.addEventListener("touchstart", e => { touchStartX = e.changedTouches[0].clientX; }, { passive: true });
lightbox?.addEventListener("touchend", e => {
  const dx = e.changedTouches[0].clientX - touchStartX;
  if (Math.abs(dx) > 50 && filteredList.length) {
    openLightbox(dx < 0 ? (currentIndex + 1) % filteredList.length : (currentIndex - 1 + filteredList.length) % filteredList.length);
  }
}, { passive: true });

tabsEl?.addEventListener("click", e => {
  const btn = e.target.closest(".tab");
  if (!btn) return;
  onlyFavorites = false;
  activeCategory = btn.dataset.cat;
  renderTabs();
  applyFilters(true);
});

favViewBtn?.addEventListener("click", () => {
  onlyFavorites = !onlyFavorites;
  renderTabs();
  applyFilters(true);
});

searchInput?.addEventListener("input", () => applyFilters(true));
loadMoreBtn?.addEventListener("click", () => { visibleCount += PAGE_SIZE; renderGallery(); });
$("refreshBtn")?.addEventListener("click", () => { showToast("Refreshing images..."); loadImages(true); });

$("shareBtn")?.addEventListener("click", async () => {
  const url = "https://nexxy890-art.github.io/Hotie/";
  const msg = `Hotie — Curated Visual Vault: Welcome, Cute, Love & Attitude drops in one place ${url}`;
  if (navigator.share) { try { await navigator.share({ title: "Hotie", text: msg, url }); return; } catch {} }
  try { await navigator.clipboard.writeText(msg); showToast("Vault link & message copied!"); } catch { showToast(url); }
});

const settingsPanel = $("settingsPanel");
$("settingsBtn")?.addEventListener("click", () => settingsPanel?.classList.toggle("open"));
showNamesCheck?.addEventListener("change", e => { currentSettings.showNames = e.target.checked; applySettingsToUI(); });

$("saveSettingsBtn")?.addEventListener("click", () => {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(currentSettings));
    saveMusicPref();
    if (saveNote) saveNote.textContent = "Saved permanently!";
    showToast("Settings & music saved");
    setTimeout(() => { if (saveNote) saveNote.textContent = ""; }, 2500);
  } catch { if (saveNote) saveNote.textContent = "Storage blocked"; }
});

$("resetSettingsBtn")?.addEventListener("click", () => {
  currentSettings = { ...DEFAULT_SETTINGS };
  localStorage.removeItem(SETTINGS_KEY);
  localStorage.removeItem(MUSIC_KEY);
  if (bgMusic) bgMus
