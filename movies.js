const list = document.getElementById("movie-list");
const catalogMessage = document.getElementById("catalog-message");
const search = document.getElementById("search");
const tagFilter = document.getElementById("tag-filter");
const form = document.getElementById("movie-form");
const message = document.getElementById("message");

const fields = {
  title: document.getElementById("title"),
  year: document.getElementById("year"),
  description: document.getElementById("description")
};

const typeSelect = document.getElementById("type");
const castInput = document.getElementById("cast");
const tagsInput = document.getElementById("tags");
const tagPresets = document.getElementById("tag-presets");
const posterInput = document.getElementById("poster-path");
const videoInput = document.getElementById("video-path");
const movieOnly = document.getElementById("movie-only");
const showOnly = document.getElementById("show-only");
const seasonInput = document.getElementById("season");
const firstEpisodeInput = document.getElementById("ep-from");
const lastEpisodeInput = document.getElementById("ep-to");
const patternInput = document.getElementById("path-pattern");
const episodePathsInput = document.getElementById("episode-paths");
const seasonFolder = document.getElementById("season-folder");
const formTitle = document.getElementById("form-title");
const cancelButton = document.getElementById("cancel");

const presetGenres = [
  "Action", "Adventure", "Animation", "Anime", "Biography", "Comedy",
  "Crime", "Documentary", "Drama", "Family", "Fantasy", "History",
  "Horror", "Music", "Musical", "Mystery", "Reality TV", "Romance",
  "Sci-Fi", "Sport", "Thriller", "War", "Western"
];

let movies = [];
let revision = 0;
let catalogReady = false;
let saving = false;
let editingIndex = -1;
let activeGenre = "";
const tmdbForm = document.getElementById("tmdb-form");
const tmdbQuery = document.getElementById("tmdb-query");
const tmdbResults = document.getElementById("tmdb-results");
const tmdbStatus = document.getElementById("tmdb-status");
let tmdbRequestNumber = 0;

function resetTmdb(clearQuery = false) {
  if (!tmdbForm) return;
  tmdbRequestNumber++;
  if (clearQuery) tmdbQuery.value = "";
  tmdbResults.replaceChildren();
  tmdbStatus.textContent = "Or enter the details manually below.";
}

async function fetchTmdb(endpoint, params) {
  const response = await fetch("/api/tmdb/" + endpoint + "?" + new URLSearchParams(params), {
    cache: "no-store"
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "TMDB lookup failed.");
  return data;
}

async function importTmdb(id, type) {
  if (saving) return;
  const request = ++tmdbRequestNumber;
  tmdbStatus.textContent = "Loading title details…";
  try {
    const item = await fetchTmdb("details", { id, type });
    if (request !== tmdbRequestNumber || typeSelect.value !== type || saving) return;
    // Only metadata is imported; all local movie/episode paths are preserved.
    fields.title.value = item.title;
    fields.year.value = item.year;
    fields.description.value = item.description;
    tagsInput.value = item.genres.join(", ");
    castInput.value = item.cast.join(", ");
    posterInput.value = item.posterPath;
    syncPresets();
    tmdbResults.replaceChildren();
    tmdbStatus.textContent = "Details imported. Review them, add your video path if needed, and click Save.";
  } catch (error) {
    if (request === tmdbRequestNumber) tmdbStatus.textContent = error.message;
  }
}

async function searchTmdb(event) {
  event.preventDefault();
  if (saving) return;
  const query = tmdbQuery.value.trim();
  if (!query) return;
  const type = typeSelect.value;
  const request = ++tmdbRequestNumber;
  tmdbResults.replaceChildren();
  tmdbStatus.textContent = "Searching TMDB…";
  try {
    const data = await fetchTmdb("search", { query, type });
    if (request !== tmdbRequestNumber || typeSelect.value !== type || saving) return;
    for (const item of data.results) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "secondary";
      if (item.posterPath) {
        const image = document.createElement("img");
        image.src = item.posterPath;
        image.alt = "";
        image.loading = "lazy";
        image.onerror = () => image.remove();
        button.append(image);
      }
      const label = document.createElement("span");
      label.textContent = item.title + (item.year ? " (" + item.year + ")" : "");
      button.append(label);
      button.onclick = () => importTmdb(item.id, type);
      tmdbResults.append(button);
    }
    tmdbStatus.textContent = data.results.length ? "Select the correct title to import its information."
      : "No matches. Try another title or enter details manually.";
  } catch (error) {
    if (request === tmdbRequestNumber) tmdbStatus.textContent = error.message;
  }
}

function isShow(item) {
  return item.type === "show";
}

function parseGenres(text) {
  const genres = new Map();

  for (const part of text.split(",")) {
    const genre = part.trim();
    const key = genre.toLowerCase();

    if (genre && !genres.has(key)) {
      genres.set(key, genre);
    }
  }

  return Array.from(genres.values());
}

function savedGenres(movie) {
  return parseGenres([movie.genre || "", ...(movie.tags || [])].join(","));
}

function makeGenreButton(label, value) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "secondary tag-btn";
  button.textContent = label;
  button.dataset.tag = value;
  return button;
}

function setGenreActive(button, active) {
  button.classList.toggle("active", active);
  button.setAttribute("aria-pressed", String(active));
}

function updateGenreFilter() {
  if (!tagFilter) return;

  const genres = parseGenres(movies.flatMap(savedGenres).join(","))
    .sort((a, b) => a.localeCompare(b));

  if (!genres.some(genre => genre.toLowerCase() === activeGenre)) {
    activeGenre = "";
  }

  tagFilter.replaceChildren();
  tagFilter.hidden = genres.length === 0;

  const options = [
    { label: "All", value: "" },
    ...genres.map(genre => ({ label: genre, value: genre.toLowerCase() }))
  ];

  for (const option of options) {
    const button = makeGenreButton(option.label, option.value);
    setGenreActive(button, activeGenre === option.value);

    button.onclick = function () {
      activeGenre = option.value;
      showMovies();

      const selected = Array.from(tagFilter.children).find(
        item => item.dataset.tag === activeGenre
      );

      if (selected) selected.focus();
    };

    tagFilter.append(button);
  }
}

function syncPresets() {
  const selected = parseGenres(tagsInput.value).map(genre => genre.toLowerCase());

  for (const button of tagPresets.children) {
    setGenreActive(button, selected.includes(button.dataset.tag));
  }
}

function updateType() {
  const show = typeSelect.value === "show";

  movieOnly.hidden = show;
  showOnly.hidden = !show;
  videoInput.required = !show;
  seasonInput.required = false;
  firstEpisodeInput.required = false;
  lastEpisodeInput.required = false;
  patternInput.required = false;
}

function resetForm() {
  form.reset();
  resetTmdb(true);
  editingIndex = -1;
  typeSelect.disabled = false;
  formTitle.textContent = "Add";
  cancelButton.hidden = true;
  updateType();
  syncPresets();
}

function startEdit(movie, index) {
  if (!catalogReady || saving) return;

  resetForm();
  editingIndex = index;
  typeSelect.value = isShow(movie) ? "show" : "movie";
  typeSelect.disabled = true;

  for (const name in fields) {
    fields[name].value = movie[name] ?? "";
  }

  castInput.value = movie.cast || "";
  tagsInput.value = savedGenres(movie).join(", ");
  posterInput.value = movie.posterPath || "";

  if (isShow(movie)) {
    message.textContent =
      "Leave the episode paths and pattern blank to keep the current seasons.";
  } else {
    videoInput.value = movie.videoPath || "";
    message.textContent = "";
  }

  formTitle.textContent = "Edit";
  cancelButton.hidden = false;
  updateType();
  syncPresets();
  fields.title.focus();
}

function makeMovieCard(movie, index, genres) {
  const card = document.createElement("article");
  card.className = "movie-card";

  const poster = document.createElement("div");
  poster.className = "poster";

  const fallback = document.createElement("span");
  fallback.textContent = movie.title;
  poster.append(fallback);

  if (movie.posterPath) {
    const image = document.createElement("img");
    image.alt = "";
    image.loading = "lazy";

    image.onload = function () {
      fallback.hidden = true;
    };

    image.onerror = function () {
      image.remove();
    };

    poster.append(image);
    image.src = movie.posterPath;
  }

  const content = document.createElement("div");
  content.className = "movie-content";

  const title = document.createElement(form ? "h3" : "h2");
  title.textContent = movie.title;
  content.append(title);

  const details = [isShow(movie) ? "Show" : "", movie.year]
    .filter(Boolean)
    .join(" · ");

  if (details) {
    const info = document.createElement("p");
    info.className = "muted";
    info.textContent = details;
    content.append(info);
  }

  if (isShow(movie)) {
    const seasons = movie.seasons || [];
    const episodeCount = seasons.reduce(
      (total, season) => total + (season.episodes || []).length, 0
    );

    const info = document.createElement("p");
    info.className = "muted";
    info.textContent =
      seasons.length + (seasons.length === 1 ? " season · " : " seasons · ") +
      episodeCount + (episodeCount === 1 ? " episode" : " episodes");
    content.append(info);
  }

  if (genres.length > 0) {
    const row = document.createElement("div");
    row.className = "tags";

    for (const genre of genres) {
      const chip = document.createElement("span");
      chip.className = "tag";
      chip.textContent = genre;
      row.append(chip);
    }

    content.append(row);
  }

  const watch = document.createElement("a");
  watch.className = "button";
  watch.textContent = "Watch";
  watch.href = "watch.html?from=" + (form ? "admin.html" : "movies.html");

  watch.onclick = function (event) {
    event.preventDefault();
    sessionStorage.setItem("egyworstSelectedMovie", JSON.stringify(movie));
    window.location.href = watch.href;
  };

  content.append(watch);

  if (form) {
    const edit = document.createElement("button");
    edit.type = "button";
    edit.textContent = "Edit";
    edit.onclick = function () {
      startEdit(movie, index);
    };

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "secondary";
    remove.textContent = "Delete";
    remove.onclick = function () {
      if (!catalogReady || saving) return;

      if (confirm('Delete "' + movie.title + '"?')) {
        const updatedMovies = movies.filter((_, position) => position !== index);
        saveMovies(updatedMovies, "Deleted.");
      }
    };

    const actions = document.createElement("div");
    actions.className = "actions";
    actions.append(edit, remove);
    content.append(actions);
  }

  card.append(poster, content);
  return card;
}

function showMovies() {
  list.replaceChildren();
  updateGenreFilter();

  const query = search ? search.value.trim().toLowerCase() : "";

  movies.forEach(function (movie, index) {
    const genres = savedGenres(movie);
    const searchableText = [movie.title, movie.cast || "", ...genres]
      .join(" ")
      .toLowerCase();

    if (!searchableText.includes(query)) return;
    if (activeGenre && !genres.some(genre => genre.toLowerCase() === activeGenre)) {
      return;
    }

    list.append(makeMovieCard(movie, index, genres));
  });

  if (movies.length === 0) {
    catalogMessage.textContent = "Nothing has been added yet.";
  } else if (list.children.length === 0) {
    catalogMessage.textContent = "Nothing matches your search.";
  } else {
    catalogMessage.textContent = "";
  }

  if (form) {
    const showCount = movies.filter(isShow).length;
    document.getElementById("show-count").textContent = showCount;
    document.getElementById("movie-count").textContent = movies.length - showCount;
  }
}

async function loadMovies() {
  const response = await fetch("/api/catalog", { cache: "no-store" });

  if (!response.ok) {
    throw new Error("Could not load the catalog.");
  }

  const catalog = await response.json();
  movies = catalog.titles;
  revision = catalog.revision;
  showMovies();
  catalogReady = true;
}

async function saveMovies(updatedMovies, successMessage) {
  saving = true;
  message.textContent = "Saving...";

  try {
    const response = await fetch("/api/catalog", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ revision, titles: updatedMovies })
    });

    if (response.status === 403) {
      message.textContent =
        "Open the admin dashboard on the laptop at 127.0.0.1:3000 to save changes.";
      return;
    }

    if (response.status === 409) {
      resetForm();
      await loadMovies();
      message.textContent =
        "The latest catalog is loaded. Please retry your edit.";
      return;
    }

    if (!response.ok) {
      throw new Error("Could not save the catalog.");
    }

    const result = await response.json();
    movies = updatedMovies;
    revision = result.revision;
    resetForm();
    showMovies();
    message.textContent = successMessage;
  } catch (error) {
    console.error(error);
    catalogReady = false;
    message.textContent =
      "Could not confirm the save. Refresh to check the latest catalog.";
  } finally {
    saving = false;
  }
}

function buildEpisodes(pattern, season, first, last) {
  const episodes = [];

  for (let number = first; number <= last; number++) {
    const videoPath = pattern.replace(
      /\{(ep|season)(\d*)\}/g,
      function (_, field, padding) {
        const value = field === "ep" ? number : season;
        return String(value).padStart(Number(padding) || 1, "0");
      }
    );

    episodes.push({ number, videoPath });
  }

  return episodes;
}

function saveTitle(event) {
  event.preventDefault();

  if (saving) return;

  if (!catalogReady) {
    message.textContent = "Refresh the page to load the catalog before saving.";
    return;
  }

  const base = {};

  for (const name in fields) {
    base[name] = fields[name].value.trim();
  }

  if (!base.title) {
    message.textContent = "Enter the title.";
    return;
  }

  base.cast = castInput.value.trim();
  base.tags = parseGenres(tagsInput.value);
  base.genre = base.tags.join(", ");
  base.posterPath = posterInput.value.trim();

  const updatedMovies = movies.slice();

  if (typeSelect.value === "movie") {
    const videoPath = videoInput.value.trim();

    if (!videoPath) {
      message.textContent = "Enter the video path.";
      return;
    }

    const movie = { ...base, type: "movie", videoPath };

    if (editingIndex === -1) {
      updatedMovies.push(movie);
    } else {
      updatedMovies[editingIndex] = movie;
    }

    saveMovies(updatedMovies, "Movie saved.");
    return;
  }

  const pattern = patternInput.value.trim();
  const paths = episodePathsInput.value
    .split(/\r?\n/)
    .map(value => value.trim())
    .filter(Boolean);

  const keepSeasons =
    editingIndex !== -1 && paths.length === 0 && pattern === "";

  let targetIndex = editingIndex;

  if (targetIndex === -1) {
    targetIndex = movies.findIndex(
      item => isShow(item) && item.title.toLowerCase() === base.title.toLowerCase()
    );
  }

  const existing = targetIndex === -1 ? null : movies[targetIndex];
  let seasons = existing?.seasons || [];

  if (keepSeasons && !seasons.some(item => item.episodes?.some(ep => ep.videoPath))) {
    message.textContent = "Add at least one episode video path.";
    return;
  }

  let successMessage = "Show updated.";

  if (!keepSeasons) {
    const season = Number(seasonInput.value || "1");
    const first = Number(firstEpisodeInput.value || "1");
    const last = Number(lastEpisodeInput.value || String(first));

    if (!Number.isSafeInteger(season) || season < 1 ||
        !Number.isSafeInteger(first) || first < 1) {
      message.textContent = "Enter a valid season and first episode number.";
      return;
    }

    let episodes;

    if (paths.length > 0) {
      episodes = paths.map((videoPath, index) => ({
        number: first + index,
        videoPath
      }));
    } else {
      if (!/\{ep\d*\}/.test(pattern)) {
        message.textContent =
          "Choose a season folder, paste episode paths, or enter a pattern with {ep}.";
        return;
      }

      if (!Number.isSafeInteger(last) || last < first || last - first >= 500) {
        message.textContent = "Enter a valid range of up to 500 episodes.";
        return;
      }

      episodes = buildEpisodes(pattern, season, first, last);
    }

    seasons = seasons.filter(item => item.season !== season);
    seasons.push({ season, episodes });
    seasons.sort((a, b) => a.season - b.season);

    successMessage =
      "Season " + season + " saved with " + episodes.length +
      (episodes.length === 1 ? " episode." : " episodes.");
  }

  const firstVideo = seasons
    .flatMap(item => item.episodes || [])
    .find(episode => episode.videoPath);

  const show = {
    ...existing,
    ...base,
    type: "show",
    seasons,
    videoPath: firstVideo?.videoPath || ""
  };

  if (targetIndex === -1) {
    updatedMovies.push(show);
  } else {
    updatedMovies[targetIndex] = show;
  }

  saveMovies(updatedMovies, successMessage);
}

if (search) {
  search.oninput = function () {
    if (catalogReady) showMovies();
  };
}

if (form) {
  for (const genre of presetGenres) {
    const key = genre.toLowerCase();
    const button = makeGenreButton(genre, key);

    button.onclick = function () {
      const selected = parseGenres(tagsInput.value);
      const index = selected.findIndex(item => item.toLowerCase() === key);

      if (index === -1) {
        selected.push(genre);
      } else {
        selected.splice(index, 1);
      }

      tagsInput.value = selected.join(", ");
      syncPresets();
    };

    tagPresets.append(button);
  }

  seasonFolder.onchange = function () {
    const files = Array.from(seasonFolder.files)
      .filter(file => /\.(mp4|m4v|webm|mov|mkv|avi|ogv)$/i.test(file.name))
      .sort((a, b) => a.webkitRelativePath.localeCompare(
        b.webkitRelativePath, undefined, { numeric: true }
      ));

    episodePathsInput.value = files.map(function (file) {
      const relativePath = file.webkitRelativePath
        .split("/")
        .map(encodeURIComponent)
        .join("/");

      return "/videos/" + relativePath;
    }).join("\n");

    message.textContent = files.length
      ? files.length + " video files selected. Check the order before saving."
      : "No video files found in that folder.";
  };

  tagsInput.oninput = syncPresets;
  typeSelect.onchange = function () {
    updateType();
    resetTmdb();
  };
  if (tmdbForm) {
    tmdbForm.onsubmit = searchTmdb;
    tmdbQuery.oninput = () => resetTmdb();
  }
  form.onsubmit = saveTitle;

  cancelButton.onclick = function () {
    if (saving) return;
    resetForm();
    message.textContent = "";
  };

  updateType();
  syncPresets();
}

catalogMessage.textContent = "Loading catalog...";

loadMovies().catch(function (error) {
  console.error(error);
  catalogMessage.textContent =
    "Could not load the catalog. Open EGYWORST through Node on port 3000.";
});