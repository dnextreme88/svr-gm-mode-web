import { Head, Link } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { FatigueMeter } from '@/components/gm/fatigue-meter';
import { StreakMeter } from '@/components/gm/streak-meter';
import { WinningOdds } from '@/components/gm/winning-odds';
import { formatMoney, pluralize } from '@/lib/gm';
import { cn } from '@/lib/utils';
import {
    FeatureKey,
    ORIGINAL_FEATURES,
    WebAppFeatureItem,
    webAppFeatures,
} from '@/components/landing/catalog';
import { features, pricing } from '@/routes';
import gm from '@/routes/gm';
import type { FatigueConfig } from '@/types/gm';

/** The landing page's numbers, from the catalog and config. */
export type LandingStats = {
    match_types: number;
    ppvs: number;
    promos: number;
    weeks: number;
    roster_cap: number;
    budget: number;
    redraft_picks: number;
    buried_alive_weeks: number;
    trade_max: number;
    shared_ppv_matches: number;
    wrestlemania_matches: number;
    rematch_weeks: number;
};

const WORDMARK = 'SVR GM Mode';

/** A section of the page. `band` makes it a broadcast band (always dark). */
export function Section({
    id,
    band = false,
    alt = false,
    label,
    children,
}: {
    id?: string;
    band?: boolean;
    alt?: boolean;
    label?: string;
    children: ReactNode;
}) {
    return (
        <section
            id={id}
            aria-label={label}
            className={cn(
                'lp-section scroll-mt-16',
                band && 'lp-band lp-band-stage',
                alt && !band && 'bg-lp-surface-alt',
            )}
        >
            <div className="lp-container">{children}</div>
        </section>
    );
}

/** A section heading with its intro line under it (no eyebrow above). */
export function SectionHeading({
    title,
    children,
}: {
    title: string;
    children?: ReactNode;
}) {
    return (
        <div className="mb-10 max-w-2xl md:mb-14">
            <h2 className="font-display text-lp-h2 font-bold tracking-[0.01em] uppercase">
                {title}
            </h2>
            {children && (
                <p className="mt-4 text-lp-body-lg text-lp-muted">{children}</p>
            )}
        </div>
    );
}

/** A slanted broadcast tag (the in-game chyron), used inside cards only. */
export function ChyronTag({
    children,
    tone = 'red',
}: {
    children: ReactNode;
    tone?: 'red' | 'blue' | 'gold';
}) {
    const bg = {
        red: '[--gm-chyron-bg:var(--color-raw)] text-white',
        blue: '[--gm-chyron-bg:var(--color-sd)] text-white',
        gold: '[--gm-chyron-bg:var(--color-gold)] text-[#1a1204]',
    }[tone];

    return (
        <span
            className={cn(
                'gm-chyron inline-block py-1 pl-3 font-condensed text-sm font-bold tracking-[0.12em] uppercase',
                bg,
            )}
        >
            {children}
        </span>
    );
}

export function StartButton({ size = 'md' }: { size?: 'sm' | 'md' }) {
    return (
        <Link
            href={gm.saves.index.url()}
            className={cn(
                'gm-btn',
                size === 'md' ? 'min-h-12 px-6 text-base' : 'gm-btn-sm',
            )}
        >
            Start your career
        </Link>
    );
}

/** The marketing pages, each a link here. Hash links go through `/` so they work from every page. */
type MarketingPage = 'landing' | 'features' | 'pricing';

function navLinks(): Array<{
    label: string;
    href: string;
    page?: MarketingPage;
}> {
    return [
        {
            label: 'How it plays',
            href: '/#week',
        },
        {
            label: 'Features',
            href: features.url(),
            page: 'features',
        },
        {
            label: 'Pricing',
            href: pricing.url(),
            page: 'pricing',
        },
    ];
}

export function LandingNav({ current }: { current: MarketingPage }) {
    return (
        <header className="sticky top-0 z-30 border-b border-lp-border bg-lp-surface/95 shadow-lg shadow-black/10 backdrop-blur">
            <nav
                aria-label="Main"
                className="lp-container flex h-16 items-center justify-between gap-4 px-4 md:px-6"
            >
                <a
                    href="/#top"
                    className="font-display text-xl font-bold tracking-[0.04em] uppercase"
                >
                    {WORDMARK}
                </a>
                <ul className="hidden items-center gap-6 font-condensed text-sm font-semibold tracking-[0.12em] text-lp-muted uppercase md:flex">
                    {navLinks().map((link) => (
                        <li key={link.label}>
                            <NavLink link={link} current={current} />
                        </li>
                    ))}
                </ul>
                <StartButton size="sm" />
            </nav>
        </header>
    );
}

function NavLink({
    link,
    current,
}: {
    link: { label: string; href: string; page?: MarketingPage };
    current: MarketingPage;
}) {
    const here = link.page === current;
    const className = cn('hover:text-lp-text', here && 'text-lp-text');

    // Pages go through Inertia; hash links stay plain so they scroll on `/`.
    return link.page ? (
        <Link
            href={link.href}
            className={className}
            aria-current={here ? 'page' : undefined}
        >
            {link.label}
        </Link>
    ) : (
        <a href={link.href} className={className}>
            {link.label}
        </a>
    );
}

/** The shell every marketing page shares: skip link, nav, main and footer. */
export function MarketingShell({
    title,
    current,
    children,
}: {
    title: string;
    current: MarketingPage;
    children: ReactNode;
}) {
    return (
        <div className="lp-root min-h-screen">
            <Head title={title} />
            <a
                href="#main"
                className="sr-only z-50 bg-arena-2 px-4 py-2 text-ink focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
            >
                Skip to main content
            </a>
            <LandingNav current={current} />
            <main id="main" tabIndex={-1} className="outline-none">
                {children}
            </main>
            <LandingFooter current={current} />
        </div>
    );
}

/** A sample main event: real meters, no real names or images. */
function SampleMatchCard({ fatigue }: { fatigue: FatigueConfig }) {
    return (
        <figure
            aria-label="A sample main event"
            className="border border-white/10 bg-arena-2/80 p-5 shadow-2xl shadow-black/40 md:p-6"
        >
            <div className="flex flex-wrap items-center gap-2">
                <ChyronTag>Main Event · Ladder</ChyronTag>
                <ChyronTag tone="gold">Title on the line</ChyronTag>
            </div>
            <p className="mt-5 font-display text-2xl font-bold uppercase md:text-3xl">
                Your champion
                <span className="mx-3 text-ink-faint">vs</span>
                The challenger
            </p>
            <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                    <dt className="font-condensed text-xs font-semibold tracking-[0.14em] text-ink-dim uppercase">
                        Champion's fatigue
                    </dt>
                    <dd className="mt-2">
                        <FatigueMeter
                            fatigue={40}
                            projected={70}
                            config={fatigue}
                            showLabel
                        />
                    </dd>
                </div>
                <div>
                    <dt className="font-condensed text-xs font-semibold tracking-[0.14em] text-ink-dim uppercase">
                        Challenger's streak
                    </dt>
                    <dd className="mt-2">
                        <StreakMeter wins={6} losses={0} />
                    </dd>
                </div>
            </dl>
            <WinningOdds
                className="mt-6 max-w-none"
                odds={[
                    {
                        side: 1,
                        label: 'Your champion',
                        chance: 55,
                        points: 10,
                        factors: [
                            {
                                label: 'Ladder specialist',
                                points: 10,
                            },
                        ],
                    },
                    {
                        side: 2,
                        label: 'The challenger',
                        chance: 45,
                        points: 5,
                        factors: [
                            {
                                label: '5+ win streak',
                                points: 5,
                            },
                        ],
                    },
                ]}
            />
        </figure>
    );
}

export function Hero({ fatigue }: { fatigue: FatigueConfig }) {
    return (
        <Section id="top" band label="Introduction">
            <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
                <div className="lp-rise">
                    <h1 className="font-display text-lp-display-xl font-bold tracking-[0.01em] uppercase">
                        Run the brand.
                        <span className="block text-gold">Win the war.</span>
                    </h1>
                    <p className="mt-6 max-w-xl text-lp-body-lg text-ink-dim">
                        The SmackDown vs Raw 2006 GM Mode you remember, rebuilt
                        in the browser. Draft your roster, book every show, air
                        the week and outdraw a rival GM who books, trades and
                        taunts to beat you.
                    </p>
                    <div className="mt-8 flex flex-wrap items-center gap-3">
                        <StartButton />
                        <a
                            href="#features-list"
                            className="gm-btn gm-btn-ghost min-h-12 px-6 text-base"
                        >
                            See what's new
                        </a>
                    </div>
                </div>
                <SampleMatchCard fatigue={fatigue} />
            </div>
        </Section>
    );
}

export function StatStrip({ stats }: { stats: LandingStats }) {
    const items = [
        [String(stats.match_types), 'match types'],
        [String(stats.ppvs), 'pay-per-views a season'],
        [String(stats.promos), 'promos'],
        [String(stats.weeks), 'weeks, April to WrestleMania'],
        [String(stats.roster_cap), 'superstars per roster'],
        [formatMoney(stats.budget), 'starting budget'],
    ];

    return (
        <section aria-label="The game in numbers" className="lp-section !py-10">
            <dl className="lp-container grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-6">
                {items.map(([value, label]) => (
                    <div key={label} className="flex flex-col-reverse gap-1">
                        <dt className="text-sm text-lp-muted">{label}</dt>
                        <dd className="font-condensed text-4xl font-bold tabular-nums">
                            {value}
                        </dd>
                    </div>
                ))}
            </dl>
        </section>
    );
}

export function BrandDuel() {
    const sides = [
        {
            night: 'Monday Night Raw',
            text: 'Take Raw and its Monday show. Book six matches and two promos a week, plus its own pay-per-views.',
        },
        {
            night: 'Friday Night Smackdown',
            text: 'Take Smackdown and its Friday show. Same budget, same cap, a different roster and calendar of pay-per-views.',
        },
    ];

    return (
        <Section label="Pick your brand" alt>
            <SectionHeading title="Pick your brand">
                One brand is yours. The other goes to a rival GM, and every
                shared pay-per-view is a fight for the bigger crowd.
            </SectionHeading>
            <div className="grid gap-4 md:grid-cols-2">
                {sides.map((side) => (
                    <div key={side.night} className="lp-card">
                        <h3 className="font-display text-lp-h3 font-bold uppercase">
                            {side.night}
                        </h3>
                        <p className="mt-3 text-lp-muted">{side.text}</p>
                    </div>
                ))}
            </div>
        </Section>
    );
}

export function WeekLoop() {
    const steps = [
        [
            'Draft',
            'Up to 30 picks each, or start with the real November 2005 rosters.',
        ],
        [
            'Book',
            'Match type, superstars, stipulation, title. Promos between matches.',
        ],
        [
            'Air',
            'Decide each match live: simulate it on the odds, or book the winner.',
        ],
        [
            'News',
            'Headlines, stories and emails from JR, Tazz, Vince and your rival.',
        ],
        [
            'Season draft',
            'After WrestleMania, each brand drafts 10 superstars from the other.',
        ],
    ];

    return (
        <Section id="week" label="How it plays">
            <SectionHeading title="Draft. Book. Air the week.">
                The loop you know from the original, played one week at a time
                across a full season.
            </SectionHeading>
            <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
                {steps.map(([name, text], i) => (
                    <li key={name} className="lp-card flex items-center gap-4">
                        {/* The <ol> already numbers the steps for screen readers. */}
                        <span
                            aria-hidden
                            className="flex size-12 shrink-0 items-center justify-center bg-raw font-condensed text-2xl font-bold text-white tabular-nums"
                        >
                            {i + 1}
                        </span>
                        <div>
                            <h3 className="font-display text-lp-h3 font-bold uppercase">
                                {name}
                            </h3>
                            <p className="mt-1 text-sm text-lp-muted">{text}</p>
                        </div>
                    </li>
                ))}
            </ol>
        </Section>
    );
}

function FeatureCard({
    title,
    visual,
    className,
    children,
}: {
    title: string;
    visual: ReactNode;
    className?: string;
    children: ReactNode;
}) {
    return (
        <article
            className={cn(
                'flex flex-col border border-white/10 bg-arena-2/70 p-6',
                className,
            )}
        >
            <div className="mb-5 min-h-16">{visual}</div>
            <h3 className="font-display text-lp-h3 font-bold uppercase">
                {title}
            </h3>
            <p className="mt-3 text-ink-dim">{children}</p>
        </article>
    );
}

export function FeatureShowcase({
    stats,
    fatigue,
}: {
    stats: LandingStats;
    fatigue: FatigueConfig;
}) {
    return (
        <Section id="features" band label="Features">
            <SectionHeading title="Everything the original did, and more">
                Deeper systems under the same menus, so every booking decision
                has a cost.
            </SectionHeading>
            {/* Five headliners: two wide cards, then three. The rest is on /features. */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-6">
                <FeatureCard
                    className="lg:col-span-3"
                    title="Deeper booking"
                    visual={
                        <div className="flex flex-wrap gap-2">
                            <ChyronTag>Winner Takes All</ChyronTag>
                            <ChyronTag tone="blue">
                                #1 Contender's Match
                            </ChyronTag>
                            <ChyronTag tone="gold">Money in the Bank</ChyronTag>
                        </div>
                    }
                >
                    {stats.match_types} match types, from Single to Inferno and
                    Tornado Tag Turmoil. Stipulations like Loser Leaves Show and
                    Last Chance, Money in the Bank cash-ins on world title
                    matches, and Qualifying Matches on the road to Survivor
                    Series and WrestleMania.
                </FeatureCard>
                <FeatureCard
                    className="lg:col-span-3"
                    title="Live results you call"
                    visual={
                        <WinningOdds
                            className="max-w-none"
                            odds={[
                                {
                                    side: 1,
                                    label: 'Your pick',
                                    chance: 60,
                                    points: 10,
                                    factors: [
                                        {
                                            label: 'Manager in the corner',
                                            points: 10,
                                        },
                                    ],
                                },
                                {
                                    side: 2,
                                    label: 'The other side',
                                    chance: 40,
                                    points: 0,
                                    factors: [],
                                },
                            ]}
                        />
                    }
                >
                    Air the show one match at a time. Book the winner, or
                    simulate it on winning odds you can see, with every modifier
                    explained: specialties, streaks, managers, factions and
                    weight class.
                </FeatureCard>
                <FeatureCard
                    className="lg:col-span-2"
                    title="A living roster"
                    visual={
                        <div className="flex flex-wrap items-center gap-6">
                            <FatigueMeter
                                fatigue={80}
                                config={fatigue}
                                showLabel
                            />
                            <StreakMeter wins={0} losses={4} />
                        </div>
                    }
                >
                    Fatigue builds with every match and injuries follow.
                    Superstars complain when they lose, sit idle or wait too
                    long for a title shot, and the unhappy ones may jump ship.
                    Contracts run out, trades go 5-for-5, and factions form from
                    the teams that keep winning.
                </FeatureCard>
                <FeatureCard
                    className="lg:col-span-2"
                    title="A rival GM that fights back"
                    visual={
                        <ChyronTag tone="blue">
                            Rival GM · Trade offer
                        </ChyronTag>
                    }
                >
                    The other brand books with a plan: careful or aggressive
                    matches, rivalries, title rematches and morale fixes. It
                    sends you trade offers, answers yours, and emails a taunt
                    before every shared pay-per-view.
                </FeatureCard>
                <FeatureCard
                    className="lg:col-span-2"
                    title="The season's story"
                    visual={
                        <ChyronTag tone="gold">This week's headline</ChyronTag>
                    }
                >
                    A weekly News page and inbox, a crowd and gate for every
                    show, full title lineages and a pay-per-view records book.
                    WrestleMania closes the season with a WrestleMania season
                    draft between the brands.
                </FeatureCard>
            </div>
        </Section>
    );
}

/** Five main features from each version, and the way to the full list. */
export function FeaturesList({ stats }: { stats: LandingStats }) {
    const original = ORIGINAL_FEATURES.filter((f) => f.main);
    const webApp = webAppFeatures(stats)
        .flatMap(([, items]) => items)
        .filter((f) => f.main);

    return (
        <Section id="features-list" label="Features List" alt>
            <SectionHeading title="Features List">
                The GM Mode you remember, and what this web version changes and
                adds.
            </SectionHeading>
            <div className="grid gap-4 lg:grid-cols-2">
                <div className="lp-card">
                    <h3 className="font-display text-lp-h3 font-bold uppercase">
                        Original SVR 2006 GM Mode
                    </h3>
                    <ul className="mt-4 list-disc space-y-3 pl-5 marker:text-lp-muted">
                        {original.map(({ text }) => (
                            <li key={text}>{text}</li>
                        ))}
                    </ul>
                </div>
                <div className="lp-card">
                    <h3 className="font-display text-lp-h3 font-bold uppercase">
                        SVR GM Mode web app
                    </h3>
                    <ul className="mt-4 space-y-3">
                        {webApp.map((feature) => (
                            <WebAppFeatureItem
                                key={feature.text}
                                feature={feature}
                            />
                        ))}
                    </ul>
                </div>
            </div>
            <div className="mt-6 flex flex-col gap-6 text-sm text-lp-muted md:flex-row md:items-center md:justify-between">
                <FeatureKey />
                <Link
                    href={features.url()}
                    className="gm-btn min-h-12 px-6 text-base"
                >
                    See every feature
                </Link>
            </div>
        </Section>
    );
}

/** The two plans in brief, and the way to the pricing page. */
export function PricingSummary() {
    const plans = [
        {
            name: 'Basic',
            price: 'Free',
            text: 'Everything in the game today: both brands, full seasons, every match type and every system on the features page.',
        },
        {
            name: 'Premium',
            price: 'Coming soon',
            text: 'Planned systems, not built yet: Popularity, Match Rating, the Power 25 ranking, an ECW brand, face and heel turns, and more.',
        },
    ];

    return (
        <Section id="pricing" label="Pricing">
            <SectionHeading title="Pricing">
                Two plans. Nothing is for sale yet, and prices aren't set.
            </SectionHeading>
            <div className="grid gap-4 md:grid-cols-2">
                {plans.map((plan) => (
                    <div key={plan.name} className="lp-card">
                        <h3 className="font-display text-lp-h3 font-bold uppercase">
                            {plan.name}
                        </h3>
                        <p className="mt-1 font-condensed text-2xl font-bold">
                            {plan.price}
                        </p>
                        <p className="mt-3 text-lp-muted">{plan.text}</p>
                    </div>
                ))}
            </div>
            <div className="mt-6">
                <Link
                    href={pricing.url()}
                    className="gm-btn min-h-12 px-6 text-base"
                >
                    See pricing
                </Link>
            </div>
        </Section>
    );
}

export function CtaBand({ stats }: { stats: LandingStats }) {
    return (
        <Section band label="Start playing">
            <div className="flex flex-col items-start gap-6 md:flex-row md:items-center md:justify-between">
                <div>
                    <h2 className="font-display text-lp-display font-bold uppercase">
                        Your first draft is waiting
                    </h2>
                    <p className="mt-3 text-lp-body-lg text-ink-dim">
                        {formatMoney(stats.budget)} in the bank,{' '}
                        {pluralize(stats.roster_cap, 'roster spot')} to fill and{' '}
                        {pluralize(stats.weeks, 'week')} to WrestleMania.
                    </p>
                </div>
                <StartButton />
            </div>
        </Section>
    );
}

export function LandingFooter({ current }: { current: MarketingPage }) {
    return (
        <footer className="border-t border-lp-border px-4 py-10 md:px-6">
            <div className="lp-container flex flex-col gap-4 text-sm text-lp-muted md:flex-row md:items-center md:justify-between">
                <span className="font-display text-lg font-bold tracking-[0.04em] text-lp-text uppercase">
                    {WORDMARK}
                </span>
                {/* The header hides these links on phones, so they live here too. */}
                <nav aria-label="Footer">
                    <ul className="flex flex-wrap gap-x-6 gap-y-2 font-condensed font-semibold tracking-[0.12em] uppercase">
                        {navLinks().map((link) => (
                            <li key={link.label}>
                                <NavLink link={link} current={current} />
                            </li>
                        ))}
                    </ul>
                </nav>
                <p>
                    Smackdown vs Raw 2006 – a fan-made GM mode web version. Not
                    affiliated with or endorsed by WWE.
                </p>
            </div>
        </footer>
    );
}
