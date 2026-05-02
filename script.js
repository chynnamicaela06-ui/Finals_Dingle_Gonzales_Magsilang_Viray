let books = [];
let timer;
let lastSuggestions = [];

const getFavs = () => JSON.parse(localStorage.getItem("favs")) || [];
const getList = () => JSON.parse(localStorage.getItem("list")) || [];
const getRecent = () => JSON.parse(localStorage.getItem("recent")) || [];

/* DARK MODE */
function toggleDarkMode() {
    document.body.classList.toggle("dark");
    localStorage.setItem("dark", document.body.classList.contains("dark"));
}

window.onload = () => {
    if (localStorage.getItem("dark") === "true") {
        document.body.classList.add("dark");
    }

    /* SEARCH FOCUS / BLUR LOGIC */
    const searchInput = document.getElementById("search");
    const suggestionBox = document.getElementById("suggestions");

    searchInput.addEventListener("focus", () => {
        if (lastSuggestions.length > 0) {
            showSuggestions(lastSuggestions);
        }
    });

    searchInput.addEventListener("blur", () => {
        setTimeout(() => {
            suggestionBox.innerHTML = "";
        }, 150);
    });
};

/* STATUS */
function setStatus(msg, type = "info") {
    const el = document.getElementById("status");
    el.innerText = msg;
    el.className = "status " + type;
}

/* LOADING SKELETON */
function showSkeleton() {
    const c = document.getElementById("book-container");
    c.innerHTML = "";

    for (let i = 0; i < 8; i++) {
        c.innerHTML += `
      <div class="book-card skeleton">
        <div class="img"></div>
        <div class="text"></div>
      </div>
    `;
    }
}

/* SEARCH */
function debouncedSearch() {
    clearTimeout(timer);
    timer = setTimeout(searchBooks, 400);
}

async function searchBooks() {
    const q = document.getElementById("search").value.trim();
    if (!q) {
        setStatus("Please enter a search term", "error");
        return;
    }

    setStatus("Searching...");
    showSkeleton();

    try {
        const res = await fetch(`https://openlibrary.org/search.json?q=${q}`);
        const data = await res.json();

        books = data.docs.slice(0, 30);

        if (books.length === 0) {
            setStatus("No results found", "error");
        } else {
            setStatus(`Found ${books.length} books`, "success");
        }

        renderBooks(books);
        showSuggestions(data.docs);

    } catch (err) {
        setStatus("Something went wrong. Check your connection.", "error");
    }
}

/* SUGGESTIONS */
function showSuggestions(list) {
    const box = document.getElementById("suggestions");
    box.innerHTML = "";

    if (!list.length) return;

    lastSuggestions = list.slice(0, 5);

    lastSuggestions.forEach(b => {
        const el = document.createElement("div");
        el.innerText = b.title;

        el.onclick = () => {
            document.getElementById("search").value = b.title;
            box.innerHTML = "";
            searchBooks();
        };

        box.appendChild(el);
    });
}

/* CLICK OUTSIDE CLOSE */
document.addEventListener("click", (e) => {
    if (!e.target.closest(".search-box")) {
        document.getElementById("suggestions").innerHTML = "";
    }
});

/* QUICK SEARCH */
function quickSearch(term) {
    document.getElementById("search").value = term;
    searchBooks();
}

/* RENDER */
function renderBooks(list) {
    const c = document.getElementById("book-container");
    const favs = getFavs();

    c.innerHTML = "";

    list.forEach(b => {
        const img = b.cover_i
            ? `https://covers.openlibrary.org/b/id/${b.cover_i}-M.jpg`
            : "https://via.placeholder.com/200x300";

        c.innerHTML += `
      <div class="book-card" onclick="openModal('${b.key}')">
        <button class="fav-btn" onclick="event.stopPropagation(); toggleFavorite('${b.key}')">
          <i class="fa-solid fa-heart ${favs.includes(b.key) ? "active" : ""}"></i>
        </button>

        <img src="${img}" />
        <div class="book-info">
          <h3>${b.title}</h3>
          <p>${b.author_name?.[0] || "Unknown"}</p>
        </div>
      </div>
    `;
    });
}

/* FAVORITE */
function toggleFavorite(key) {
    let favs = getFavs();
    favs = favs.includes(key) ? favs.filter(f => f !== key) : [...favs, key];
    localStorage.setItem("favs", JSON.stringify(favs));
    renderBooks(books);
}

/* MODAL + RECENT */
async function openModal(key) {
    document.getElementById("modal").classList.remove("hidden");

    let recent = getRecent();
    recent = [key, ...recent.filter(r => r !== key)].slice(0, 10);
    localStorage.setItem("recent", JSON.stringify(recent));

    try {
        const res = await fetch(`https://openlibrary.org${key}.json`);
        const d = await res.json();

        document.getElementById("modalBody").innerHTML = `
      <h2>${d.title}</h2>

      <button onclick="toggleReadingList('${key}')">
        Add to Reading List
      </button>

      <p>${d.description?.value || d.description || "No description available."}</p>

      <div class="progress-wrap">
        <label>Reading Progress</label>
        <input type="range" min="0" max="100" value="${localStorage.getItem(key) || 0}"
        onchange="saveProgress('${key}', this.value)">
      </div>
    `;

    } catch {
        document.getElementById("modalBody").innerHTML = `<p>Failed to load book details.</p>`;
    }
}

function saveProgress(key, val) {
    localStorage.setItem(key, val);
}

function closeModal() {
    document.getElementById("modal").classList.add("hidden");
}

/* CLOSE MODAL CLICK OUTSIDE */
document.getElementById("modal").addEventListener("click", (e) => {
    if (e.target.id === "modal") {
        closeModal();
    }
});

/* READING LIST */
async function openReadingList() {
    const panel = document.getElementById("readingListPanel");
    const c = document.getElementById("readingListContent");

    panel.classList.remove("hidden");
    c.innerHTML = "<p>Loading...</p>";

    const list = getList();

    if (!list.length) {
        c.innerHTML = "<p>No books in your reading list.</p>";
        return;
    }

    c.innerHTML = "";

    for (let k of list) {
        try {
            const r = await fetch(`https://openlibrary.org${k}.json`);
            const d = await r.json();

            c.innerHTML += `
        <div class="read-item" onclick="openModal('${k}')">
          📘 ${d.title}
        </div>
      `;
        } catch {
            c.innerHTML += `<div class="read-item">Failed to load</div>`;
        }
    }
}

function closeReadingList() {
    document.getElementById("readingListPanel").classList.add("hidden");
}

function toggleReadingList(key) {
    let list = getList();
    list = list.includes(key) ? list.filter(i => i !== key) : [...list, key];
    localStorage.setItem("list", JSON.stringify(list));
}

/* FILTERS */
function showFavorites() {
    const favs = getFavs();
    renderBooks(books.filter(b => favs.includes(b.key)));
}

function showRecent() {
    const rec = getRecent();
    renderBooks(books.filter(b => rec.includes(b.key)));
}
function clearSearch() {
    const input = document.getElementById("search");
    const suggestions = document.getElementById("suggestions");

    input.value = "";
    suggestions.innerHTML = "";
    input.focus();
}

/* RESET */
function resetAll() {
    localStorage.clear();
    location.reload();
}