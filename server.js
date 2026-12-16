const express = require("express");
const mysql = require("mysql2/promise");
const fs = require("node:fs");
const path = require("node:path");

const app = express();

const db = mysql.createPool({
  host: "127.0.0.1",
  port: 3306,
  user: "egyworst_app",
  password: process.env.EGYWORST_DB_PASSWORD,
  database: "egyworst",
  serverPublicKey: fs.readFileSync(
    path.join(__dirname, "public_key.pem"),
    "utf8"
  )
});

app.use(express.json({ limit: "2mb" }));

app.get("/api/catalog", async function (req, res) {
  try {
    const [rows] = await db.execute(
      "SELECT revision, titles FROM catalog WHERE id = 1"
    );

    const catalog = rows[0];

    if (!catalog) {
      return res.status(404).json({ error: "Catalog row is missing." });
    }

    const titles = typeof catalog.titles === "string"
      ? JSON.parse(catalog.titles)
      : catalog.titles;

    res.set("Cache-Control", "no-store");
    res.json({ revision: catalog.revision, titles });
  } catch (error) {
    console.error("MySQL read error:", error.message);
    res.status(500).json({ error: "Could not read the catalog." });
  }
});

app.put("/api/catalog", async function (req, res) {
  const address = req.socket.remoteAddress;

  if (address !== "127.0.0.1" && address !== "::ffff:127.0.0.1") {
    return res.status(403).json({
      error: "Open the admin dashboard on the laptop at 127.0.0.1:3000."
    });
  }

  const { revision, titles } = req.body || {};

  if (!Number.isSafeInteger(revision) || revision < 0 || !Array.isArray(titles)) {
    return res.status(400).json({ error: "Invalid catalog data." });
  }

  if (titles.some(item => !item || typeof item.title !== "string")) {
    return res.status(400).json({ error: "Every entry needs a title." });
  }

  try {
    const [result] = await db.execute(
      `UPDATE catalog
       SET titles = ?, revision = revision + 1
       WHERE id = 1 AND revision = ?`,
      [JSON.stringify(titles), revision]
    );

    if (result.affectedRows === 0) {
      return res.status(409).json({
        error: "The catalog changed. Reload it and try again."
      });
    }

    res.json({ revision: revision + 1 });
  } catch (error) {
    console.error("MySQL save error:", error.message);
    res.status(500).json({ error: "Could not save the catalog." });
  }
});

// TMDB metadata lookup (the token is never sent to the browser).
function tmdbLocalOnly(req, res, next) {
  if (!["127.0.0.1", "::ffff:127.0.0.1", "::1"].includes(req.socket.remoteAddress)) {
    return res.status(403).json({ error: "Use the admin dashboard at 127.0.0.1:3000." });
  }
  res.set("Cache-Control", "no-store");
  next();
}

async function tmdbRequest(endpoint, params) {
  const token = (process.env.TMDB_ACCESS_TOKEN || "").trim();
  if (!token) {
    throw Object.assign(new Error("TMDB_ACCESS_TOKEN is not configured on the server."), { status: 503 });
  }
  const url = new URL("https://api.themoviedb.org/3/" + endpoint);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const response = await fetch(url, {
    headers: { Authorization: "Bearer " + token, Accept: "application/json" },
    signal: AbortSignal.timeout(10000),
    redirect: "error"
  });
  if (!response.ok) {
    const status = response.status;
    const message = status === 401 || status === 403 ? "TMDB rejected the server token."
      : status === 429 ? "TMDB rate limit reached. Try again later."
      : status === 404 ? "Title not found on TMDB." : "TMDB is temporarily unavailable.";
    throw Object.assign(new Error(message), {
      status: status === 429 || status === 404 ? status : 502
    });
  }
  return response.json();
}

function tmdbPoster(posterPath) {
  return typeof posterPath === "string" && /^\/[A-Za-z0-9_.-]+$/.test(posterPath)
    ? "https://image.tmdb.org/t/p/w500" + posterPath : "";
}

function tmdbBasic(item, type) {
  const date = type === "movie" ? item.release_date : item.first_air_date;
  const year = typeof date === "string" ? date.slice(0, 4) : "";
  return {
    id: item.id,
    title: (type === "movie" ? item.title : item.name) || "",
    year: /^\d{4}$/.test(year) && +year >= 1888 && +year <= 2100 ? year : "",
    posterPath: tmdbPoster(item.poster_path)
  };
}

function tmdbError(res, error) {
  if (error.status) return res.status(error.status).json({ error: error.message });
  console.error("TMDB request failed:", error.name);
  return res.status(502).json({ error: "Could not reach TMDB. Check your internet connection and try again." });
}

app.get("/api/tmdb/search", tmdbLocalOnly, async function (req, res) {
  const { query, type } = req.query;
  if (typeof query !== "string" || !query.trim() || query.length > 200 ||
      !["movie", "show"].includes(type)) {
    return res.status(400).json({ error: "Enter a valid title and media type." });
  }
  try {
    const data = await tmdbRequest("search/" + (type === "movie" ? "movie" : "tv"), {
      query: query.trim(), language: "en-US", include_adult: "false", page: "1"
    });
    const results = (data.results || []).filter(item => !item.adult && Number.isSafeInteger(item.id))
      .slice(0, 10).map(item => tmdbBasic(item, type));
    res.json({ results });
  } catch (error) {
    tmdbError(res, error);
  }
});

app.get("/api/tmdb/details", tmdbLocalOnly, async function (req, res) {
  const { id, type } = req.query;
  if (typeof id !== "string" || !/^[1-9]\d{0,9}$/.test(id) || !["movie", "show"].includes(type)) {
    return res.status(400).json({ error: "Invalid TMDB title ID or type." });
  }
  try {
    const item = await tmdbRequest((type === "movie" ? "movie" : "tv") + "/" + id, {
      language: "en-US", append_to_response: "credits"
    });
    res.json({
      ...tmdbBasic(item, type),
      description: item.overview || "",
      genres: (item.genres || []).map(genre => genre.name).filter(Boolean),
      cast: (item.credits?.cast || []).slice(0, 12).map(actor => actor.name).filter(Boolean)
    });
  } catch (error) {
    tmdbError(res, error);
  }
});

const siteFiles = [
  "index.html",
  "movies.html",
  "watch.html",
  "admin.html",
  "admin-login.html",
  "movies.js",
  "style.css"
];

app.get("/", function (req, res) {
  res.redirect("/index.html");
});

for (const file of siteFiles) {
  app.get("/" + file, function (req, res) {
    res.sendFile(path.join(__dirname, file));
  });
}

app.use("/videos", express.static(path.join(__dirname, "videos")));
app.use("/posters", express.static(path.join(__dirname, "posters")));
app.use("/images", express.static(path.join(__dirname, "images")));

app.listen(3000, "0.0.0.0", function () {
  console.log("EGYWORST is running at http://127.0.0.1:3000");
});