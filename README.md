# Tianle Liang · Academic Homepage

Static academic homepage for https://leungtianle.github.io/.

## Edit the content

Update `content.md` to edit the profile, news, publications, education, and awards.
Store images and other public assets in `assets/`. Empty sections and their navigation
links are hidden automatically.

## Preview locally

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open http://localhost:8000/. Loading the HTML directly as a local file will prevent
the browser from fetching `content.md`.

## Publish with GitHub Pages

Use the repository `leungtianle/leungtianle.github.io`. In **Settings → Pages**, select
**Deploy from a branch**, branch `main`, and directory `/(root)`.

The `.nojekyll` file preserves the static files, including `content.md`, without
Jekyll processing. After Pages is configured, commits pushed to `main` publish
automatically. No build command, package installation, or custom domain is needed.

```sh
git add content.md assets/ index.html
git commit -m "Update academic homepage"
git push origin main
```

University logo attribution is recorded in `assets/sources.txt`.
