<p align="center">
  <img src="images/title.png" alt="EgWorst" width="360">
</p>

<p align="center">
  A simple movie and TV show streaming site built with HTML, CSS, JavaScript, Node.js and MySQL.<br>
  Made by university students for our <strong>Web Systems</strong> project.
</p>

---

## Features

**For viewers**
- Browse the full catalog of movies and shows as a poster grid
- Search by title, genre, cast or tag
- Filter by tag (Action, Anime, Comedy, ...) with one click
- Watch page with a built-in video player
- Shows have an **Episodes** grid: numbered buttons per season, season tabs, Previous / Next buttons, and auto-play of the next episode
- Poster, description, cast, genre, year and tags shown with the player

**For admins**
- Login page for the dashboard (demo only, see limitations)
- Add, edit and delete movies and shows
- Import title details and posters from TMDB
- Dashboard counters for total movies and total shows
- Quick-pick tag buttons, or type your own tags
- Add a whole season in one go from a folder, a list of paths or a path pattern
- Adding a season to a show with the same title merges it into the existing show

## Tech stack

| Part | Technology |
| --- | --- |
| Pages | HTML5 |
| Styling | CSS3 (single `style.css`, responsive grid) |
| Logic | Vanilla JavaScript, no frameworks or build step |
| Server | Node.js with Express 5 |
| Storage | MySQL (catalog) and `sessionStorage` (selected title) |
| Metadata | TMDB API |

## Project structure

```
.
├── INDEX.HTML        # Home page
├── movies.html       # Browse, search and filter
├── watch.html        # Player and episodes grid
├── admin-login.html  # Admin login
├── admin.html        # Admin dashboard (add / edit / delete)
├── movies.js         # Catalog logic shared by movies and admin pages
├── server.js         # API, TMDB lookup and file serving
├── style.css         # Site styles
├── package.json
├── public_key.pem    # MySQL server public key
├── favicon.ico
├── images/
│   ├── title.png     # EgWorst wordmark (top bar and home page)
│   ├── logo.png      # Icon logo
│   └── favicon.png   # Browser tab icon
└── videos/           # Put your MP4 files here (not included)
```

## Getting started

You need Node.js 20.6 or newer and MySQL 8.

1. Clone the repository and install the packages:
   ```bash
   git clone https://github.com/kamalkhedr344-alt/EGYWORST-.git
   cd EGYWORST-
   npm install
   ```
2. Create the database (choose your own password):
   ```sql
   CREATE DATABASE egyworst;
   USE egyworst;
   CREATE TABLE catalog (
     id INT PRIMARY KEY,
     revision BIGINT NOT NULL DEFAULT 0,
     titles JSON NOT NULL
   );
   INSERT INTO catalog (id, revision, titles) VALUES (1, 0, '[]');
   CREATE USER 'egyworst_app'@'localhost' IDENTIFIED BY 'your_password';
   CREATE USER 'egyworst_app'@'127.0.0.1' IDENTIFIED BY 'your_password';
   GRANT SELECT, UPDATE ON egyworst.* TO 'egyworst_app'@'localhost';
   GRANT SELECT, UPDATE ON egyworst.* TO 'egyworst_app'@'127.0.0.1';
   ```
3. Replace `public_key.pem` with your MySQL server's `public_key.pem` (found in the MySQL data folder).
4. Create a `.env` file:
   ```
   EGYWORST_DB_PASSWORD=your_password
   TMDB_ACCESS_TOKEN=your_tmdb_read_access_token
   ```
   The TMDB token is optional. Without it you can still enter titles by hand.
5. Put your video files in a `videos/` folder.
6. Start the server:
   ```bash
   node --env-file=.env server.js
   ```
   Then open <http://127.0.0.1:3000>.

> On Linux or macOS, file names may be case-sensitive. Rename `INDEX.HTML` to `index.html` if the home page does not load.

## How to add content

1. Go to **Admin Login** and sign in on the computer running the server.
2. Pick **Movie** or **Show** in the dropdown.
3. Search TMDB to fill in the details, or type the title, year, description, tags, cast and poster path yourself.
4. **Movie:** enter the MP4 path, for example `videos/my-film.mp4`.
5. **Show:** enter the season number, the first and last episode, and a path pattern:

   | Placeholder | Becomes |
   | --- | --- |
   | `{ep}` | `1`, `2`, `3` ... |
   | `{ep2}` | `01`, `02`, `03` ... |
   | `{season}` | `1`, `2` ... |
   | `{season2}` | `01`, `02` ... |

   Example: `videos/my-show/S{season2}E{ep2}.mp4` with season 1, episodes 1 to 10 creates `S01E01.mp4` to `S01E10.mp4`.
6. Click **Save**. The title now appears on the Movies page.

## Important notes and limitations

- **The admin login is a demo only.** The credentials are written in `admin-login.html` and checked in the browser, so anyone can read them and `admin.html` can be opened directly. A real site needs server-side authentication.
- **Saving works only on the server computer** (`127.0.0.1:3000`). Other devices on the network can browse.
- **Videos are not included.** You must provide your own MP4 files and make sure you have the right to use them.
- This product uses the TMDB API but is not endorsed or certified by TMDB.

## Ideas for the future

- Real authentication for the admin area
- Per-episode titles, air dates and directors
- Watch history and "continue watching"
- User accounts and favorites

## Team

- Mostafa Ibrahim 692400397
- Kamal Mostafa 692400406
- Yahia Osama 692400539
- Ahmed Amir 692400398
- Gerges Remon 692400414
