# browsergame.fun

Fast, lightweight indie browser arcade portal built with **Astro 4**, **TypeScript**, and plain CSS custom properties. Designed for instant zero-download gameplay, crisp performance, and clean SEO across desktop and mobile browsers.

**Live Portal:** [browsergame.fun](https://browsergame.fun)

---

## Playable Games

| Game | Genre | Live Subdomain | Highlights |
| :--- | :--- | :--- | :--- |
| **Stickman Duel** | 2D Precision Sword-Duel | [stickmanduel.browsergame.fun](https://stickmanduel.browsergame.fun) | 60 Hz deterministic core, Local 2P, Online 1v1 (WebRTC), 6-stage Boss Rush, Training Dojo |
| **Void Parry** | 3D Timing Action | [voidparry.browsergame.fun](https://voidparry.browsergame.fun) | 5 cosmic arenas, 8-streak Awakened Overdrive, 17 projectile types, mobile touch ready |
| **Robo Climb** | 3D Precision Rage Platformer | [roboclimb.browsergame.fun](https://roboclimb.browsergame.fun) | 10 handcrafted towers, UTC daily challenge tower, ghost replays, procedural Web Audio |

---

## Key Features

- **Data-Driven Game Catalog (`src/data/games.json`):** Single source of truth driving homepage bento cards, `/games/[slug]/` detail pages, controls tables, mechanics breakdowns, technical specs, and structured metadata (`live`, `dev`, and `upcoming` states).
- **Click-to-Load Embedded Player:** Responsive iframe player on each game page with fullscreen toggle, instant restart, mobile capability badges, and direct subdomain launch links.
- **Global Leaderboards & Community Threads:** Client-side integration (`src/lib/bgClient.ts`, `src/lib/communityUi.ts`) with `api.browsergame.fun` supporting player handles, deterministic SVG avatars (`src/lib/avatars.ts`), per-game leaderboard tabs, and paginated Reddit-style comment threads on both game pages and the home hub.
- **Static Site Generation & SEO:** Self-referencing canonical trailing-slash URLs, automated XML sitemap via `@astrojs/sitemap`, `noindex` custom `404.html` and utility routes (`/contact/`, `/privacy/`), Open Graph & Twitter Card previews (1200×630), semantic HTML5 landmarks, WCAG AA contrast, and Schema.org JSON-LD (`WebSite`, `Organization`, `ItemList`, `VideoGame`, `WebApplication`, `BreadcrumbList`, `AboutPage`, `ContactPage`).

---

## Tech Stack

- **Framework:** [Astro 4](https://astro.build/) (`output: 'static'`, `trailingSlash: 'always'`)
- **Language:** TypeScript (`@astrojs/check`)
- **Typography:** `@fontsource/bricolage-grotesque` & `@fontsource/instrument-sans`
- **Styling:** Plain CSS custom properties (`src/styles/global.css`, `src/styles/community.css`)
- **Integrations:** `@astrojs/sitemap`

---

## Project Structure

```text
browsergame-fun/
├── astro.config.mjs          # Static output, canonical site URL, sitemap & prefetch config
├── public/
│   ├── _headers              # Cloudflare Pages cache & security headers
│   ├── robots.txt            # Crawler directives & sitemap pointer
│   ├── site.webmanifest      # Web app manifest
│   └── images/               # Game thumbnails and 1200x630 Open Graph assets
└── src/
    ├── components/
    │   ├── CommentsPanel.astro
    │   ├── GameCard.astro
    │   ├── LeaderboardPanel.astro
    │   ├── PlayerBadge.astro
    │   └── UpcomingCard.astro
    ├── data/
    │   └── games.json        # Game catalog, controls, modes, mechanics & tech specs
    ├── layouts/
    │   └── BaseLayout.astro  # Head metadata, JSON-LD injection, header/footer shell
    ├── lib/
    │   ├── avatars.ts        # Deterministic SVG player avatars
    │   ├── bgClient.ts       # Typed client for api.browsergame.fun
    │   ├── communityUi.ts    # Leaderboard & threaded comment UI controllers
    │   └── types.ts
    ├── pages/
    │   ├── index.astro       # Home bento grid & all-games community hub
    │   ├── games/[slug].astro# Dynamic SSG route per game with player & boards
    │   ├── about.astro
    │   ├── contact.astro
    │   ├── privacy.astro
    │   └── 404.astro
    ├── styles/
    │   ├── global.css
    │   └── community.css
    └── types/
        └── game.ts
```

---

## Getting Started

### Prerequisites

- **Node.js** `18.17.1+` (`20.x` recommended)
- **npm**

### Installation & Local Development

```bash
npm install
npm run dev      # Start local Astro dev server (http://localhost:4321)
```

### Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start local development server |
| `npm run start` | Alias for `astro dev` |
| `npm run build` | Run `astro check` type-checking and build static output to `dist/` |
| `npm run preview` | Preview the production `dist/` build locally |

### Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PUBLIC_API_URL` | `https://api.browsergame.fun` | Optional override for the leaderboard & community API endpoint |

---

## Adding or Updating a Game

1. Add or update the entry in `src/data/games.json` (`status: "live" | "dev" | "upcoming"`).
2. Place card thumbnails and 1200×630 Open Graph images inside `public/images/`.
3. Run `npm run build` to validate TypeScript types (`astro check`) and generate static routes and the updated sitemap in `dist/`.

---

## Cloudflare Pages Deployment

This repository is pre-configured for zero-config static deployment on **Cloudflare Pages**:

- **Framework preset:** `Astro`
- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Node.js version:** `20.x` (minimum `18.17.1`)
- **Headers & Caching:** Configured in `public/_headers` (immutable caching for `_astro/` bundles and security headers)
- **404 & Sitemap:** Static `dist/404.html`, `public/robots.txt`, and `dist/sitemap-index.xml`
