# browsergame.fun

Fast, lightweight indie browser arcade built with Astro, TypeScript, and plain CSS custom properties.

## Live Games

- **Robo Climb**: [roboclimb.browsergame.fun](https://roboclimb.browsergame.fun) — 3D neon tower precision rage platformer.
- **Stickman Duel**: [stickmanduel.browsergame.fun](https://stickmanduel.browsergame.fun) — 2D cinematic 60 Hz sword-fighting duel.

## Commands

```bash
npm install
npm run dev      # local dev server
npm run build    # typecheck & static production build to dist/
npm run preview  # preview production build locally
```

## Cloudflare Pages Deployment

This site is pre-configured for static deployment on **Cloudflare Pages**:

- **Framework preset**: `Astro`
- **Build command**: `npm run build`
- **Build output directory**: `dist`
- **Node.js version**: `18.17.1` or higher (recommended: `20.x`)
- **Headers & Caching**: Pre-configured in `public/_headers` (immutable cache for `_astro/` bundles, security headers, and asset caching).
- **Custom 404**: Generated at `dist/404.html` and automatically served by Cloudflare Pages.
- **Robots & Sitemap**: Pre-configured in `public/robots.txt` and auto-generated via `@astrojs/sitemap`.

## Architecture & Data

All games, routes, and metadata are driven by `src/data/games.json`:

- `"status": "live"`: Activates Play CTA on homepage cards, click-to-load responsive iframe player, fullscreen/restart controls, and direct game subdomain links.
- `"status": "dev"`: Displays preview card and deep technical breakdown with "In development" badge.
- `"status": "upcoming"`: Renders geometric pattern placeholder cards in the bento grid.

## SEO & Web Standards

- Full Schema.org JSON-LD structured data (`WebSite`, `Organization`, `ItemList`, `VideoGame`, `WebApplication`, `BreadcrumbList`, `FAQPage`, `AboutPage`, `ContactPage`).
- Open Graph and Twitter Card 1200x630 previews for social indexing.
- Semantic HTML5 headings, accessible landmarks, and WCAG AA contrast.
- Static generation (SSG) with self-referencing canonical URLs on every route.
