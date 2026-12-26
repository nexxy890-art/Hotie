const GITHUB_USERNAME = "nexxy890-art";
const REPO_NAME = "Hotie";
const IMAGES_FOLDER = "images";
const PAGE_SIZE = 5;

const $ = id => document.getElementById(id);

const gallery = $("gallery");
const statusEl = $("status");
const countBadge = $("countBadge");
const tabsEl = $("tabs");
const favViewBtn = $("favViewBtn");
const searchInput = $("searchInput");
const sortSelect = $("sortSelect");
const loadMoreBtn = $("loadMoreBtn");
const bgMusic = $("bgMusic");
const musicBtn = $("musicBtn");

let categories = [
  { id: "all", label: "All", keywords: [] },
  { id: "welcome", label: "Welcome", keywords: ["welcome", "wallkum"] },
  { id: "cute", label: "Cute", keywords: ["cute"] },
  { id: "love", label: "Love", keywords: ["love"] },
  { id: "attitude", label: "Attitude", keywords: ["attitude"] }
];

let imagesList = [];
let filteredList = [];
let favorites = new Set();
let activeCategory = "all";
let onlyFavorites = false;
let visibleCount = PAGE_SIZE;
let currentIndex = 0;

function detectCategory(name) {
  const lower = name.toLowerCase();
  for (const c of categories) {
    if (c.keywords && c.keywords.some(k => lower.includes(k))) return c.id;
  }
  return "general";
}

function renderTabs() {
  tabsEl.innerHTML = categories
    .map(c => `<button class="tab ${!onlyFavorites && c.id === activeCategory ? "active" : ""}" data-cat="${c.id}" type="button">${c.label}</button>`)
    .join("");
  favViewBtn.classList.toggle("active", onlyFavorites);
}

async function loadCategories() {
  try {
    const res = await fetch("./categories.json", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length) categories = data;
    }
  } catch {}
  renderTabs();
}

async function loadImages() {
  statusEl.style.display = "block";
  statusEl.textContent = "Loading images...";

  let names = [];
  try {
    const res = await fetch("./images.json", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) names = data;
    }
  } catch {}

  if (!names.length) {
    try {
      const api = `https://api.github.com/repos/${GITHUB_USERNAME}/${REPO_NAME}/contents/${IMAGES_FOLDER}`;
      const res = await fetch(api);
      if (res.ok) {
        const files = await res.json();
        names = files.filter(f => f.type === "file" && !f.name.endsWith(".txt")).map(f => f.name);
      }
    } catch {}
  }

  imagesList = names.map((name, order) => ({
    name,
    order,
    category: detectCategory(name),
    url: `./${IMAGES_FOLDER}/${encodeURIComponent(name)}`
  }));

  applyFilters(true);
}

function applyFilters(reset = false) {
  if (reset) visibleCount = PAGE_SIZE;
  const q = (searchInput.value || "").trim().toLowerCase();

  filteredList = imagesList.filter(item => {
    const favOk = !onlyFavorites || favorites.has(item.name);
    const catOk = onlyFavorites || activeCategory === "all" || item.category === activeCategory;
    const qOk = !q || item.name.toLowerCase().includes(q);
    return favOk && catOk && qOk;
  });

  const sort = sortSelect.value;
  if (sort === "az") filteredList.sort((a, b) => a.name.localeCompare(b.name));
  else if (sort === "za") filteredList.sort((a, b) => b.name.localeCompare(a.name));
  else filteredList.sort((a, b) => a.order - b.order);

  renderGallery();
}

function renderGallery() {
  const slice = filteredList.slice(0, visibleCount);
  countBadge.textContent = `${slice.length} / ${filteredList.length}`;

  if (!filteredList.length) {
    gallery.innerHTML = "";
    loadMoreBtn.style.display = "none";
    statusEl.style.display = "block";
    statusEl.textContent = "No images found. Add photos to images/ and images.json.";
    return;
  }

  statusEl.style.display = "none";
  gallery.innerHTML = "";

  slice.forEach((item, idx) => {
    const isFav = favorites.has(item.name);
    const card = document.createElement("article");
    card.className = "card";
    card.innerHTML = `
      <div class="thumb-wrap">
        <span class="badge">${item.category}</span>
        <button class="heart-btn ${isFav ? "active" : ""}" type="button">♥</button>
        <img src="${item.url}" alt="${item.name}" loading="lazy" />
      </div>
      <div class="card-footer">
        <span class="name">${item.name}</span>
        <button class="dl-btn" type="button">Download</button>
      </div>
    `;

    card.querySelector("img").addEventListener("click", () => openLightbox(idx));
    card.querySelector(".heart-btn").addEventListener("click", e => {
      e.stopPropagation();
      if (favorites.has(item.name)) favorites.delete(item.name);
      else favorites.add(item.name);
      applyFilters(false);
    });
    card.querySelector(".dl-btn").addEventListener("click", () => {
      const a = document.createElement("a");
      a.href = item.url;
      a.download = item.name;
      a.click();
    });

    gallery.appendChild(card);
  });

  const left = filteredList.length - visibleCount;
  if (left > 0) {
    loadMoreBtn.style.display = "inline-block";
    loadMoreBtn.textContent = `Show ${Math.min(PAGE_SIZE, left)} More (${left} left)`;
  } else {
    loadMoreBtn.style.display = "none";
  }
}

const lightbox = $("lightbox");
const lbImg = $("lbImg");
function openLightbox(idx) {
  currentIndex = idx;
  const item = filteredList[currentIndex];
  if (!item) return;
  lbImg.src = item.url;
  lightbox.classList.add("open");
}
$("lbClose").addEventListener("click", () => lightbox.classList.remove("open"));
lightbox.addEventListener("click", e => { if (e.target === lightbox) lightbox.classList.remove("open"); });
$("prevBtn").addEventListener("click", () => openLightbox((currentIndex - 1 + filteredList.length) % filteredList.length));
$("nextBtn").addEventListener("click", () => openLightbox((currentIndex + 1) % filteredList.length));
$("lbFavBtn").addEventListener("click", () => {
  const item = filteredList[currentIndex];
  if (!item) return;
  if (favorites.has(item.name)) favorites.delete(item.name);
  else favorites.add(item.name);
  applyFilters(false);
});
$("lbDownload").addEventListener("click", () => {
  const item = filteredList[currentIndex];
  if (!item) return;
  const a = document.createElement("a");
  a.href = item.url;
  a.download = item.name;
  a.click();
});

musicBtn.addEventListener("click", async () => {
  if (bgMusic.paused) {
    bgMusic.loop = true;
    await bgMusic.play().catch(() => {});
    musicBtn.textContent = "Music: On";
    musicBtn.classList.add("playing");
  } else {
    bgMusic.pause();
    musicBtn.textContent = "Music: Off";
    musicBtn.classList.remove("playing");
  }
});

$("musicVolume").addEventListener("input", e => { bgMusic.volume = Number(e.target.value); });
$("settingsBtn").addEventListener("click", () => $("settingsPanel").classList.toggle("open"));
$("densitySelect").addEventListener("change", e => document.documentElement.style.setProperty("--card-h", e.target.value));
$("borderSelect").addEventListener("change", e => document.documentElement.style.setProperty("--border-w", e.target.value));
$("showNamesCheck").addEventListener("change", e => document.body.classList.toggle("hide-names", !e.target.checked));

$("surpriseBtn").addEventListener("click", () => {
  if (!imagesList.length) return;
  filteredList = [...imagesList];
  visibleCount = imagesList.length;
  renderGallery();
  openLightbox(Math.floor(Math.random() * imagesList.length));
});

$("shareBtn").addEventListener("click", async () => {
  const url = "https://nexxy890-art.github.io/Hotie/";
  if (navigator.share) { try { await navigator.share({ title: "Hotie", url }); return; } catch {} }
  try { await navigator.clipboard.writeText(url); alert("Link copied!"); } catch {}
});

$("refreshBtn").addEventListener("click", loadImages);
tabsEl.addEventListener("click", e => {
  const btn = e.target.closest(".tab");
  if (!btn) return;
  onlyFavorites = false;
  activeCategory = btn.dataset.cat;
  renderTabs();
  applyFilters(true);
});
favViewBtn.addEventListener("click", () => { onlyFavorites = !onlyFavorites; renderTabs(); applyFilters(true); });
searchInput.addEventListener("input", () => applyFilters(true));
sortSelect.addEventListener("change", () => applyFilters(true));
loadMoreBtn.addEventListener("click", () => { visibleCount += PAGE_SIZE; renderGallery(); });

(async function init() {
  await loadCategories();
  await loadImages();
})();
