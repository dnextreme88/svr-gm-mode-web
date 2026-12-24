import { Head, Link } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { FatigueMeter } from '@/components/gm/fatigue-meter';
import { StreakMeter } from '@/components/gm/streak-meter';
import { WinningOdds } from '@/components/gm/winning-odds';
import { brandLogo, brandLogoSize } from '@/lib/assets';
import { formatMoney, pluralize } from '@/lib/gm';
import { cn } from '@/lib/utils';
import {
    ORIGINAL_FEATURES,
    WebAppFeatureItem,
    webAppFeatures,
} from '@/components/landing/catalog';
import { features, howItPlays, pricing } from '@/routes';
import gm from '@/routes/gm';
import type { FatigueConfig, WinningOddsSide } from '@/types/gm';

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
    /** Every superstar, Diva and Legend in the catalog. */
    superstars: number;
    /** NewsEventType and EmailTemplate cases. */
    news_kinds: number;
    email_kinds: number;
};

const WORDMARK = 'SVR GM Mode';

/**
 * Fades its section in the first time it scrolls into view. Before the
 * effect runs (server render, tests, no IntersectionObserver) it stays shown.
 */
function useReveal<T extends HTMLElement = HTMLDivElement>() {
    const ref = useRef<T>(null);
    const [state, setState] = useState<'idle' | 'hidden' | 'shown'>('idle');

    useEffect(() => {
        const el = ref.current;

        if (!el || typeof IntersectionObserver === 'undefined') {
            return;
        }

        setState('hidden');
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setState('shown');
                    observer.disconnect();
                }
            },
            { rootMargin: '0px 0px -10% 0px' },
        );
        observer.observe(el);

        return () => observer.disconnect();
    }, []);

    return {
        ref,
        state,
    };
}

/**
 * A section of the page. `band` makes it a broadcast band (always dark);
 * `fill` makes it at least a whole (`screen`) or half (`half`) screen tall,
 * content centred, and fades it in on scroll.
 */
export function Section({
    id,
    band = false,
    alt = false,
    fill,
    label,
    children,
}: {
    id?: string;
    band?: boolean;
    alt?: boolean;
    fill?: 'screen' | 'half';
    label?: string;
    children: ReactNode;
}) {
    const reveal = useReveal();

    return (
        <section
            id={id}
            aria-label={label}
            className={cn(
                'lp-section scroll-mt-16',
                band && 'lp-band lp-band-stage',
                alt && !band && 'bg-lp-surface-alt',
                fill === 'screen' && 'lp-section-fill',
                fill === 'half' && 'lp-section-fill lp-section-half',
            )}
        >
            <div
                ref={fill ? reveal.ref : undefined}
                className={cn(
                    'lp-container',
                    fill && reveal.state !== 'idle' && 'lp-reveal',
                    reveal.state === 'shown' && 'lp-reveal-shown',
                )}
            >
                {children}
            </div>
        </section>
    );
}

/** A section heading with its intro line under it (no eyebrow above). */
export function SectionHeading({
    title,
    children,
}: {
    title: ReactNode;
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

/** The marketing pages, each a link here. */
type MarketingPage = 'landing' | 'how-it-plays' | 'features' | 'pricing';

function navLinks(): Array<{
    label: string;
    href: string;
    page?: MarketingPage;
}> {
    return [
        {
            label: 'How it plays',
            href: howItPlays.url(),
            page: 'how-it-plays',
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

type OddsFactor = WinningOddsSide['factors'][number];

/**
 * Random modifiers for the sample main event, worked out the game's way
 * (`WinningOdds`): 50% each, plus a side's points, less the other's, kept
 * within 5–95%. `roll` returns a number in [0, 1).
 */
export function sampleOdds(roll: () => number): WinningOddsSide[] {
    const pick = (items: Array<OddsFactor | null>) =>
        items[Math.floor(roll() * items.length)];
    const sides = ['The champion', 'The challenger'].map((label, i) => {
        const factors = [
            pick([
                null,
                {
                    label: 'Ladder specialist',
                    points: 10,
                },
            ]),
            pick([
                null,
                {
                    label: '5+ win streak',
                    points: 5,
                },
                {
                    label: '10+ win streak',
                    points: 10,
                },
            ]),
            pick([
                null,
                {
                    label: 'Interview Space succeeded',
                    points: 5,
                },
                {
                    label: 'Interview Space failed',
                    points: -5,
                },
            ]),
            pick([
                null,
                null,
                null,
                {
                    label: 'Minor injury',
                    points: -10,
                },
            ]),
        ].filter((f): f is OddsFactor => f !== null);

        return {
            side: i + 1,
            label,
            factors,
            points: factors.reduce((sum, f) => sum + f.points, 0),
        };
    });
    const first = Math.min(
        95,
        Math.max(5, 50 + sides[0].points - sides[1].points),
    );

    return sides.map((side, i) => ({
        ...side,
        chance: i === 0 ? first : 100 - first,
    }));
}

/** Not the game's seeded RNG: this only dresses up the marketing page. */
function browserRoll(): number {
    return crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
}

/** A sample main event: real meters, no real names or images. */
function SampleMatchCard({ fatigue }: { fatigue: FatigueConfig }) {
    // Fixed on the server render, re-rolled once the page is in the browser.
    const [odds, setOdds] = useState<WinningOddsSide[]>(() =>
        sampleOdds(() => 0.5),
    );

    useEffect(() => setOdds(sampleOdds(browserRoll)), []);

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
                The champion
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
            <WinningOdds className="mt-6 max-w-none" odds={odds} />
        </figure>
    );
}

export function Hero({ fatigue }: { fatigue: FatigueConfig }) {
    return (
        <Section id="top" band fill="screen" label="Introduction">
            <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
                <div className="lp-rise">
                    <h1 className="font-display text-lp-display-xl font-bold tracking-[0.01em] uppercase">
                        Run your brand.
                        <span className="block text-gold">Win the war.</span>
                    </h1>
                    <p className="mt-6 max-w-xl text-lp-body-lg text-ink-dim">
                        The SmackDown vs Raw 2006 GM Mode you remember, rebuilt
                        in the browser! Draft your roster, book every show, win
                        the fans every year while beating a rival GM who books,
                        trades and even taunts you! Enhanced and improved over
                        the original along with an expanded roster, increasing
                        the action!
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

/*
 * By the Numbers' animation timings, in milliseconds. Tweak these to taste.
 * COUNT_UP_MS: how long each stat takes to count up from 0.
 * SCRAMBLE_*: the heading's scramble reveal takes SCRAMBLE_BASE_MS plus
 * SCRAMBLE_PER_CHAR_MS for each letter, at most SCRAMBLE_MAX_MS.
 */
const COUNT_UP_MS = 1800;
const SCRAMBLE_BASE_MS = 3000;
const SCRAMBLE_PER_CHAR_MS = 800;
const SCRAMBLE_MAX_MS = 1200;

const SCRAMBLE_GLYPHS = '!<>-_\\/[]{}=+*^?#01';

/** `text` with every letter but the first `settled` (and spaces) as a random glyph. */
export function scramble(
    text: string,
    settled: number,
    roll: () => number,
): string {
    return text
        .split('')
        .map((ch, i) =>
            i < settled || ch === ' '
                ? ch
                : SCRAMBLE_GLYPHS[Math.floor(roll() * SCRAMBLE_GLYPHS.length)],
        )
        .join('');
}

/**
 * Text that shows as random glyphs, then decodes left to right the first time
 * it scrolls into view. Real text until then (server render, tests, no
 * observer); reduced motion skips it. Screen readers only get the real text.
 */
export function ScrambleText({ text }: { text: string }) {
    const { ref, state } = useReveal<HTMLSpanElement>();
    const [shown, setShown] = useState(text);

    useEffect(() => {
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
            return;
        }

        if (state === 'hidden') {
            setShown(scramble(text, 0, browserRoll));
        }

        if (state !== 'shown') {
            return;
        }

        const duration = Math.min(
            SCRAMBLE_MAX_MS,
            SCRAMBLE_BASE_MS + text.length * SCRAMBLE_PER_CHAR_MS,
        );
        let frame = 0;
        const start = performance.now();
        const tick = (now: number) => {
            const t = Math.min(1, (now - start) / duration);
            setShown(scramble(text, Math.floor(t * text.length), browserRoll));

            if (t < 1) {
                frame = requestAnimationFrame(tick);
            }
        };
        frame = requestAnimationFrame(tick);

        return () => cancelAnimationFrame(frame);
    }, [state, text]);

    return (
        <span ref={ref}>
            <span className="sr-only">{text}</span>
            <span aria-hidden>{shown}</span>
        </span>
    );
}

/**
 * A number that counts up from 0 the first time it scrolls into view. It
 * renders the real value until then (server render, tests, no observer), and
 * reduced motion skips the count. Screen readers only get the real value.
 */
export function CountUp({
    value,
    format = String,
}: {
    value: number;
    format?: (n: number) => string;
}) {
    const { ref, state } = useReveal<HTMLSpanElement>();
    const [shown, setShown] = useState(value);

    useEffect(() => {
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
            return;
        }

        if (state === 'hidden') {
            setShown(0);
        }

        if (state !== 'shown') {
            return;
        }

        let frame = 0;
        const start = performance.now();
        const tick = (now: number) => {
            const t = Math.min(1, (now - start) / COUNT_UP_MS);
            // Ease out: quick at first, settling on the value.
            setShown(Math.round(value * (1 - (1 - t) ** 3)));

            if (t < 1) {
                frame = requestAnimationFrame(tick);
            }
        };
        frame = requestAnimationFrame(tick);

        return () => cancelAnimationFrame(frame);
    }, [state, value]);

    return (
        <span ref={ref}>
            <span className="sr-only">{format(value)}</span>
            <span aria-hidden>{format(shown)}</span>
        </span>
    );
}

export function StatStrip({ stats }: { stats: LandingStats }) {
    const items: Array<[number, string, ((n: number) => string)?]> = [
        [stats.match_types, 'match types'],
        [stats.ppvs, 'pay-per-views every season'],
        [stats.promos, 'promos'],
        [stats.weeks, 'weeks, from April to March'],
        [stats.roster_cap, 'superstars per roster'],
        [stats.superstars, 'superstars, Divas and Legends to sign'],
        [stats.news_kinds, 'kinds of news story'],
        [stats.email_kinds, 'kinds of GM email'],
        [stats.budget, 'starting budget', formatMoney],
    ];

    return (
        <Section fill="half" label="By the Numbers">
            <SectionHeading title={<ScrambleText text="By the Numbers..." />} />
            <dl className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
                {items.map(([value, label, format]) => (
                    <div key={label} className="flex flex-col-reverse gap-1">
                        <dt className="text-sm text-lp-muted">{label}</dt>
                        <dd className="font-condensed text-4xl font-bold tabular-nums">
                            <CountUp value={value} format={format} />
                        </dd>
                    </div>
                ))}
            </dl>
        </Section>
    );
}

export function BrandDuel() {
    const sides = [
        {
            brand: 'raw' as const,
            night: 'Monday Night Raw',
            text: "Take Raw and its Monday show. You possess an exclusive title meant for Divas, the Women's title, as well as having 1 new, extra exclusive PPV compared to Smackdown",
        },
        {
            brand: 'smackdown' as const,
            night: 'Friday Night Smackdown',
            text: 'Take Smackdown and its Friday show. Same budget, same cap with Raw but you possess an exclusive title for Cruiserweights and Light Heavyweights, the Cruiserweight title as well as having more superstars being booked to more matches',
        },
    ];

    return (
        <Section label="Pick your brand" fill="half">
            <SectionHeading title="Pick your brand">
                Compete with the rival AI! Select your brand prior to starting
                the season. Take the fight through the entire season by winning
                fans every week while strategizing on how you beat your rival
                based on your booking strategies and skills. Use every resources
                you have at your disposal.
            </SectionHeading>
            <div className="grid gap-4 md:grid-cols-2">
                {sides.map((side) => (
                    <div key={side.night} className="lp-card">
                        <img
                            src={brandLogo[side.brand]}
                            {...brandLogoSize[side.brand]}
                            alt=""
                            className="mb-4 h-12 w-auto"
                        />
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
            'Start your season either by drafting your roster manually or using the original 2005 roster, curated for balance and creativity.',
        ],
        [
            'Book',
            'Plan matches, decide the participants, engage them in title matches or even add stipulations (not possible with the original game). Run optional promos that can now be inserted between matches and you can now decide where to put them!',
        ],
        [
            'Air',
            'Decide the outcomes: simulate it or book the winners yourself. Some of your match-making decisions affect your future bookings!',
        ],
        [
            'Financials',
            'Track your earnings, along with a user-friendly graphical interface to display the data if you don\t prefer the numbers.',
        ],
        [
            'Emails',
            'Receive updates across WWE personnel: from JR or Tazz (depending on your brand), your medical trainer, your rival GM, your superstars, and Vince McMahon. Crafted and formatted for the web version.',
        ],
        [
            'News',
            'Breaking headlines and stories for the week for your reading pleasure.',
        ],
        [
            'Season draft',
            'Ending the season already? After WrestleMania, each brand drafts 10 superstars from the other along with the implications of two special tags: immunity tag and manual draft pick tag.',
        ],
    ];

    return (
        <Section id="week" fill="screen" label="How it plays">
            <SectionHeading title="The GM Playbook">
                Book it like the original - plan your matches, decide who wins,
                and ensure your rivalries are in tip-top shape to outwit the
                rival GM who will try to gain more fans than you and strategize
                its booking to outmatch you. You just cannot play it like the
                original, though as this is a web-based version.
            </SectionHeading>
            <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
        <Section id="features" band fill="screen" label="Features">
            <SectionHeading title="A faithful adaptation of the original. Enhanced.">
                Similar mechanics as before, improved over the original. You
                have more control over your matches and superstars. The web app
                is done to enhance the user experience reliving the old GM Mode
                of yesteryears while keeping the fun.
            </SectionHeading>
            {/* Six headliners, two to a row. The rest is on /features. */}
            <div className="grid gap-4 md:grid-cols-2">
                <FeatureCard
                    title="Deeper booking strategies"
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
                    {stats.match_types} match types, from Single to Battle Royal
                    along with a slew of new match types such as Inferno and
                    Tornado Tag Turmoil. Stipulations like Loser Leaves Show and
                    Last Chance, Money in the Bank cash-ins on world title
                    matches, and Qualifying Matches are added for immersion and
                    provides deeper booking strategies as you see fit. It's your
                    call!
                </FeatureCard>
                <FeatureCard
                    title="Decide matches with ease"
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
                    You control your show: book the winners yourself or simulate
                    the matches. Winning odds are there to help you decide who
                    wins when simulating, because they make a difference on who
                    should win and who should lose. Every modifier is explained,
                    ranging from superstars with match specialties, winning
                    streaks, teams, and weight classes.
                </FeatureCard>
                <FeatureCard
                    title="A living roster"
                    visual={
                        <div className="flex flex-wrap items-center gap-10">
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
                    Injuries are not inflicted to your superstars on random
                    intervals like what the original does - there's now a system
                    to ensure the injury risks are shown to you before you
                    engage your superstars on matches they might regret taking
                    part of. Superstars will still complain when they lose, or
                    do not participate in title matches but it won't be harder
                    to manage these morale unlike before. Make sure they don't
                    jump ship to the rival brand, though!
                </FeatureCard>
                <FeatureCard
                    title="A rival GM that fights back"
                    visual={<ChyronTag tone="blue">Trade Offers</ChyronTag>}
                >
                    Didn't you find it strange that you can only propose trades
                    when the rival AI didn't from the original game? Well, now
                    they should! Your rival GM won't just sit back and depend on
                    you to do the trading because they will periodically ask for
                    trades. They also book their matches carefully: prioritizing
                    rivalries, title rematches, stipulations and tends to his
                    superstars' needs too. You can rely on him on emails
                    periodically as well, taunting you before some PPVs just to
                    get the action going or express disapproval if you are
                    having more fans than him!
                </FeatureCard>
                <FeatureCard
                    title="Relevant news"
                    visual={
                        <div className="flex flex-wrap gap-2">
                            <ChyronTag tone="gold">News headlines</ChyronTag>
                            <ChyronTag>Results ticker</ChyronTag>
                        </div>
                    }
                >
                    A weekly News page like before but carefully crafted and
                    curated to be a little more like a hub for everything GM
                    mode related. Animated tickers showing the results from both
                    brands of that week ensure an up-to-date forecast of what is
                    going behind the scenes on both brands. It's optional to
                    read every news, but some news are worth reading because it
                    affects future shows and PPVs.
                </FeatureCard>
                <FeatureCard
                    title="Title histories"
                    visual={
                        <div className="flex flex-wrap gap-2">
                            <ChyronTag tone="gold">Title lineage</ChyronTag>
                            <ChyronTag tone="blue">Current reigns</ChyronTag>
                            <ChyronTag>Grand Slam</ChyronTag>
                        </div>
                    }
                >
                    Titles now have records so you know who used to hold the
                    titles and who has the most reigns. There's no need to guess
                    these every single time! All titles respect their full
                    lineage across seasons: what matches were held, how they won
                    it, how long they kept it, and how many defenses they made
                    prior to dropping the titles. A chart tracks each brand's
                    current reigns, along with a useful statistical data that
                    names the most reigns and even a special milestone: Grand
                    Slam champions. The original never had any sort of title
                    history and its now here on the web version! As they say,
                    "History has been made."
                </FeatureCard>
            </div>
        </Section>
    );
}

/** Five main features from each version, and the way to the full list. */
export function FeaturesList({ stats }: { stats: LandingStats }) {
    const byText = (a: { text: string }, b: { text: string }) =>
        a.text.localeCompare(b.text);
    const original = ORIGINAL_FEATURES.filter((f) => f.main).sort(byText);
    const webApp = webAppFeatures(stats)
        .flatMap(([, items]) => items)
        .filter((f) => f.main)
        .sort(byText);

    return (
        <Section id="features-list" label="Features List" alt fill="half">
            <SectionHeading title="Features List">
                A short summary of the GM mode you remember, along with what the
                web version adds on top of it. Crafted for gamers, wrestling
                afficionados, and GM Mode enthusiasts!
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
                {/* <FeatureKey /> */}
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
        <Section id="pricing" alt fill="half" label="Pricing">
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
        <Section alt fill="half" label="Start playing">
            <div className="flex flex-col items-start gap-6">
                <div>
                    <h2 className="font-display text-lp-display font-bold uppercase">
                        Your first draft is waiting
                    </h2>
                    <p className="mt-3 text-lp-body-lg text-lp-muted">
                        {formatMoney(stats.budget)} in the bank,{' '}
                        {pluralize(stats.roster_cap, 'roster spot')} to fill and{' '}
                        {pluralize(stats.weeks, 'week')} until WrestleMania.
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
                    Smackdown vs Raw 2006 - a fan-made GM mode web version. Not
                    affiliated with or endorsed by WWE.
                </p>
            </div>
        </footer>
    );
}
