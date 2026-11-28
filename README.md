# Tintwork

> See your colors work.

Tintwork turns a handful of brand colors into a role-based design spec (text, surface, border, focus, status) and shows it working in a live preview, so contrast and consistency problems show up before you ship.

## Features

- **Role-based spec** — colors are assigned roles (canvas, surface, ink, muted, brand, border, divider, focus, status) with contrast requirements, generated in OKLCH with light and dark values.
- **DESIGN.md import and export** — import a `DESIGN.md` (tokens, components, rules) with a review step, and export it back; imports are round-trip safe.
- **Live preview** — style guide, components and full screens (landing, login, dashboard, mobile) in light, dark or side by side, with a color-vision simulation.
- **Audit and inspect** — Audit outlines every pair that fails contrast and offers one-click fixes; Inspect shows which roles an element uses and jumps to its control.
- **Rules checks** — rules from your DESIGN.md are evaluated live and warn when an edit breaks one.
- **Compare A/B** — keep one spec as A and edit toward B.
- **Exports** — Tailwind v4, CSS variables, JSON, shadcn, Figma tokens, PNG, and share links.
- **English and Indonesian UI.**

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | React 19 + TypeScript |
| Build | Vite 8 |
| Styling | Tailwind CSS 4 |
| Client State | Zustand |
| Animation | Framer Motion |
| Font API | Google Fonts API |
| Export | html-to-image |

## Getting Started

### Prerequisites

- Node.js 18+
- npm / yarn / pnpm
- Google Fonts API Key (untuk font list)

### Installation

```bash
git clone <repo-url>
cd color-pallet
npm install
```

### Environment Setup

```bash
cp .env.example .env.local
```

Edit `.env.local`:

```env
VITE_GOOGLE_FONTS_API_KEY=your_api_key_here
```

Dapatkan API key dari [Google Cloud Console](https://console.cloud.google.com/) → Enable "Web Fonts Developer API".

### Development

```bash
npm run dev
```

Buka `http://localhost:5173`

### Build

```bash
npm run build
```

```bash
npm run preview
```

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start dev server |
| `npm run build` | Production build |
| `npm run preview` | Preview production build |
| `npm run lint` | Run oxlint |
| `npm test` | Run unit tests (vitest) |
| `npm run check:no-hex` | Fail on hex literals in preview/components |

## Documentation

- [docs/PRD-v2.md](./docs/PRD-v2.md) — current product spec (Tintwork)
- [PRD.md](./PRD.md), [ARCHITECTURE.md](./ARCHITECTURE.md), [API.md](./API.md) — legacy documents, kept for history

## License

MIT
