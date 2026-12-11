# websmaLLMs

Static website that shows the results of the `smaLLMs` benchmark: the leaderboard, per-benchmark metrics, samples and coding-agent runs. Plain HTML, CSS and JavaScript, no dependencies, no build step beyond copying `public/`.

The whole site is the `public/` folder.


## Layout

- `public/index.html`, `public/css/style.css`: The page and its styles.
- `public/js/`: The modules: loading and checking the data feeds, the session view, the explorers, the SVG charts, and HTML building that escapes every value.
- `public/data/`: The exported benchmark feeds the page reads.
- `public/fonts/`: IBM Plex Mono, served from the site (SIL Open Font License).
- `public/robots.txt`, `sitemap.xml`, `sitemap_index.xml`, `llms.txt`, `llms-full.txt`: Discovery files.
- `public/_headers`, `vercel.json`: HTTP headers for Cloudflare Pages and Vercel. The Content-Security-Policy allows scripts only from this site.
- `docs/`: [SEO and discoverability](docs/seo.md), [data](docs/data.md).


## Status

| Check                                       | Linux |
|---------------------------------------------|-------|
| `node --check` on all 10 JavaScript modules | Y     |
| JSON parses, all 20 JSON files              | Y     |
| `npm run build` (in a scratch copy)         | Y     |
| The local preview serves the page (200)     | Y     |
| The page in a browser, with each view       | N     |
| The deployed site                           | N     |

N: not run.


## Use

Preview the site locally, without Node:

```sh
python3 -m http.server --bind 127.0.0.1 --directory public 8000
```

Open `http://127.0.0.1:8000`. The page loads `public/data/latest-session.json` when it is there, and a session file can also be imported from the toolbar. See [docs/data.md](docs/data.md).


## Build

```sh
npm run build
```

The script copies `public/` into `dist/`. `package.json` has no dependencies. Cloudflare Pages runs the same script and publishes `dist/`.


## License

See [LICENSE](LICENSE).
