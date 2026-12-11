# SEO and discoverability

Production notes for search and LLM discovery.

- Public assets: `robots.txt`, `sitemap.xml`, `sitemap_index.xml`, `llms.txt`, social images.
- Headers via `public/_headers` for Cloudflare Pages and `vercel.json` for Vercel: global `X-Robots-Tag: index, follow`, CSP, HSTS, frame protection, and `noindex` for auth-like routes.
- Only submit `https://smallms.com/sitemap_index.xml` in GSC.
- Update `<lastmod>` in sitemaps when content changes.
- Keep canonical URLs at apex domain without trailing slash.
