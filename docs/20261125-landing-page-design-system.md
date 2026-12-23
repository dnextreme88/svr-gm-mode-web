# Landing Page & Its Design System

**Executed:** 2026-11-25 · Branch `feature/20261125-landing-design-system`

## Why

`/` used to redirect to `/gm`. The game will become a SaaS later. First it needs a public landing page aimed at fans of SmackDown vs Raw's GM Mode: the GM Mode they remember, extended with deeper systems.

## Decisions

- **Hybrid look:** a neutral shell (nav, stats, plain sections, footer) that follows light or dark, and broadcast bands (hero, features, closing call to action) that always use the GM arena look.
- **Fan project:** no belts or PPV logos on the page (the Pick your brand cards are the one place with the brand logos), and no real superstars in the sample match. The footer says it's fan-made and not affiliated with or endorsed by WWE.
- **Honest copy:** the numbers come from the server (`LandingController`: match types, PPVs and promos from the catalog; season weeks, roster cap and budget from `config/gm.php`). Deferred systems (Popularity, Match Rating, Power 25) are listed only as "coming later". The "original, and what's new" section lists what SVR 2006 GM Mode had and what this version adds, both taken from the frozen spec's house-rule markings.

## Tokens (`resources/css/landing.css`)

| Layer | Tokens |
| --- | --- |
| Primitives | gm.css's arena, ink, raw, sd, gold and silver, plus a paper ramp: `--color-paper`, `-1`, `-2`, `--color-paper-ink`, `--color-paper-ink-dim` |
| Semantic | `--lp-surface`, `--lp-surface-alt`, `--lp-text`, `--lp-text-muted`, `--lp-border`, `--lp-accent` (dark gold on paper, gold on dark), `--lp-focus`, `--lp-accent-a` (red), `--lp-accent-b` (blue), `--lp-section-y` |
| Utilities | `bg-lp-surface`, `bg-lp-surface-alt`, `text-lp-text`, `text-lp-muted`, `border-lp-border`, `text-lp-accent` |
| Type | Oswald (`font-display`) for headings, Barlow Condensed (`font-condensed`) for labels, buttons and numbers, Barlow (`font-gm`) for body. Fluid sizes: `text-lp-display-xl`, `text-lp-display`, `text-lp-h2`, `text-lp-h3`, `text-lp-body-lg` |
| Layout | `.lp-section` (section rhythm, 16px phone gutter), `.lp-container` (1600px, the GM pages' width), `.lp-card` |
| Modes | `.lp-root` is light; `.dark .lp-root` (the class `app.blade.php` sets) is dark; `.lp-band` is always dark, `.lp-band-stage` adds red and blue rig lights and scanlines |
| Motion | `.lp-rise` reuses `--animate-gm-rise`, off under reduced motion |

## Components (`resources/js/components/landing/sections.tsx`)

`LandingNav`, `Hero` (with a sample main event built from the real `FatigueMeter`, `StreakMeter` and `WinningOdds`), `StatStrip`, `BrandDuel` (each brand's logo on its card), `WeekLoop` (Draft through the WrestleMania season draft), `FeatureShowcase` and `FeatureCard`, `FeaturesList` (five main features from each version, linking to `/features`), `PricingSummary` (linking to `/pricing`), `CtaBand`, `LandingFooter`, `Section fill` (`screen` for the hero, the GM Playbook and the feature showcase, `half` for the rest: at least that much of the screen tall, rising and fading in the first time it scrolls into view; reduced motion skips it), `CountUp` (the By the Numbers stats count up from 0 when they come into view), and `ChyronTag` (the in-game chyron, used inside cards only). Buttons are `.gm-btn` and `.gm-btn-ghost`, so slants and focus rings match the game.

House rules that carry over: no eyebrow headings, "superstars" never "wrestlers", `pluralize` for counts, no information only on hover, 44px touch targets.

## Wiring

- `routes/web.php`: `GET /` → `LandingController@home` (`home`), `GET /features` (`features`), `GET /pricing` (`pricing`) and `GET /how-it-plays` (`how-it-plays`, 2026-12-24).
- `resources/js/app.tsx`: the `landing`, `features` and `pricing` pages get no `GmLayout`; they share `MarketingShell` (nav, skip link, footer).
- `/features` lists the original SVR 2006 GM Mode's features, then the web app's, each marked changed (blue check), new (green plus) or not built yet (red X). `/pricing` has Basic (everything built today) and Premium (planned systems, coming soon, no price yet). Every list lives in `components/landing/catalog.tsx`. `/how-it-plays` sums up `/gm/docs` in plain words, one section per docs tab, its numbers from `LandingController::rules()`; the nav links to it instead of the landing page's GM Playbook section.
- A shareable Design System artifact in Claude mirrors these tokens and components.

## Tests

- `tests/Feature/Http/GmScreensTest.php`: `/`, `/features`, `/pricing` and `/how-it-plays` render with the server's numbers, and `/gm` still opens.
- `resources/js/pages/landing.test.tsx`: every Start your career button goes to `/gm`, the nav, the headline and numbers render, and the disclaimer is there with no images.
