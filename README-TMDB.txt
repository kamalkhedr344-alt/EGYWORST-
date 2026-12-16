EGYWORST — TMDB metadata integration
====================================

INSTALL (keep your original project and database)
1. Back up admin.html, server.js and movies.js.
2. Copy those three files from this update into your original project folder,
   replacing the old versions. Keep all other files and video folders.
3. Use Node.js 20.6+ (Node.js 22 or newer recommended).
4. Sign in at https://www.themoviedb.org/settings/api and obtain your
   API Read Access Token (a long Bearer token, not the shorter API key).
5. Copy .env.example to .env in the project folder and replace the placeholder.
   Keep your existing EGYWORST_DB_PASSWORD environment variable or put your
   existing database password in .env by uncommenting its example line.
   Do not share the token or commit .env to Git.
6. Stop the old Node server (Ctrl+C). Start the updated server from your
   original project folder:
       node --env-file=.env server.js
   (Run npm install first only if your original dependencies are not installed.)
7. Visit http://127.0.0.1:3000/admin.html on the server laptop.
8. Choose Movie or Show, search by title, select a result, review the imported
   metadata, enter your own authorized local video/episode path, then Save.
   Manual entry remains available. Searching does not save anything by itself.

The existing GET/PUT /api/catalog endpoints and MySQL table are unchanged.
New local-only GET endpoints:
    /api/tmdb/search?type=movie&query=Interstellar
    /api/tmdb/details?type=movie&id=157336
Use type=show for TV shows. TMDB does not supply full video files.

Credits: The required TMDB notice is included in the admin Credits section.
Before publishing, include the official approved TMDB logo in the site's
public About/Credits section with the notice already provided. See:
https://developer.themoviedb.org/docs/faq
https://www.themoviedb.org/about/logos-attribution
Use TMDB in accordance with its applicable terms and properly licensed videos.

Verification: JavaScript syntax checks and mocked API/frontend tests passed.
No live TMDB token, real MySQL database, or authenticated live environment
was supplied, so live integration and real video playback were not tested.
