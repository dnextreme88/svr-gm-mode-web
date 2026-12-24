import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { basicPlan, PREMIUM_PLAN } from '@/components/landing/catalog';
import {
    MarketingShell,
    Section,
    StartButton,
} from '@/components/landing/sections';
import type { LandingStats } from '@/components/landing/sections';
import { features } from '@/routes';

/**
 * Pricing (2026-11-25): Basic is everything in the game today; Premium lists
 * planned systems (CLAUDE.md's Deferred and TODOS) and isn't on sale. No
 * prices are set yet, so none are shown.
 */
export default function Pricing({ stats }: { stats: LandingStats }) {
    const basic = basicPlan(stats);

    return (
        <MarketingShell title="Pricing" current="pricing">
            <Section band label="Pricing">
                <h1 className="max-w-3xl font-display text-lp-display font-bold uppercase">
                    Pricing
                </h1>
                <p className="mt-6 max-w-2xl text-lp-body-lg text-ink-dim">
                    Two plans. Basic is the whole game as it stands today.
                    Premium are features planned in the future, so stay tuned!
                </p>
            </Section>
            <Section label="Plans">
                <div className="grid gap-4 lg:grid-cols-2">
                    <Plan
                        name="Basic"
                        price="Free"
                        summary="Everything in the game today."
                        items={basic}
                        action={
                            <div className="flex flex-wrap items-center gap-4">
                                <StartButton />
                                <Link
                                    href={features.url()}
                                    className="font-condensed font-semibold tracking-[0.12em] text-lp-accent uppercase underline-offset-4 hover:underline"
                                >
                                    See every feature
                                </Link>
                            </div>
                        }
                    />
                    <Plan
                        name="Premium"
                        price="Coming soon"
                        summary="Planned features, still being designed. They may change before they ship."
                        items={PREMIUM_PLAN}
                        action={
                            <p className="font-condensed font-semibold tracking-[0.12em] text-lp-muted uppercase">
                                Not available yet
                            </p>
                        }
                    />
                </div>
                <p className="mt-6 text-sm text-lp-muted">
                    Nothing is for sale yet, and prices aren't set.
                </p>
            </Section>
        </MarketingShell>
    );
}

function Plan({
    name,
    price,
    summary,
    items,
    action,
}: {
    name: string;
    price: string;
    summary: string;
    items: string[];
    action: ReactNode;
}) {
    return (
        <article className="lp-card flex flex-col">
            <h2 className="font-display text-lp-h2 font-bold uppercase">
                {name}
            </h2>
            <p className="mt-2 font-condensed text-3xl font-bold">{price}</p>
            <p className="mt-2 text-lp-muted">{summary}</p>
            <ul className="mt-6 mb-8 space-y-3">
                {[...items]
                    .sort((a, b) => a.localeCompare(b))
                    .map((item) => (
                        <li key={item} className="flex gap-3">
                            <span
                                aria-hidden
                                className="mt-2 size-2 shrink-0 bg-raw"
                            />
                            <span>{item}</span>
                        </li>
                    ))}
            </ul>
            <div className="mt-auto">{action}</div>
        </article>
    );
}
