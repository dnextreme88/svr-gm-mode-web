import {
    FeatureKey,
    ORIGINAL_FEATURES,
    WebAppFeatureItem,
    webAppFeatures,
} from '@/components/landing/catalog';
import {
    MarketingShell,
    Section,
    SectionHeading,
    StartButton,
} from '@/components/landing/sections';
import type { LandingStats } from '@/components/landing/sections';

/**
 * Every feature (2026-11-25): what SVR 2006 GM Mode had, then this web app's,
 * each marked changed or new. The lists live in `components/landing/catalog.tsx`.
 */
export default function Features({ stats }: { stats: LandingStats }) {
    return (
        <MarketingShell title="Features" current="features">
            <Section band label="Features">
                <h1 className="max-w-3xl font-display text-lp-display font-bold uppercase">
                    Main Features
                </h1>
                <p className="mt-6 max-w-2xl text-lp-body-lg text-ink-dim">
                    We list down what the original SVR 2006 GM Mode had along
                    with what changed and what was carried over in the web app.
                    It's not an exhaustive list but rather a detailed one.
                </p>
                <div className="mt-8">
                    <StartButton />
                </div>
            </Section>

            <Section id="original" label="Original SVR 2006 GM Mode" alt>
                <SectionHeading title="Original SVR 2006 GM Mode">
                    These are the original features from the SVR 2006 GM Mode.
                </SectionHeading>
                <ul className="list-disc space-y-3 pl-5 marker:text-lp-muted md:columns-2 md:gap-12 [&>li]:break-inside-avoid">
                    {ORIGINAL_FEATURES.map(({ text }) => (
                        <li key={text}>{text}</li>
                    ))}
                </ul>
            </Section>

            <Section id="web-app" label="SVR GM Mode web app">
                <SectionHeading title="SVR GM Mode web app">
                    The SVR GM Mode web app features a reworked GM Mode based
                    off the original with changes and new features as seen
                    below.
                </SectionHeading>
                <div className="mb-8">
                    <FeatureKey />
                </div>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {webAppFeatures(stats).map(([title, items]) => (
                        <div key={title} className="lp-card">
                            <h3 className="font-display text-lp-h3 font-bold uppercase">
                                {title}
                            </h3>
                            <ul className="mt-4 space-y-3">
                                {items.map((feature) => (
                                    <WebAppFeatureItem
                                        key={feature.text}
                                        feature={feature}
                                    />
                                ))}
                            </ul>
                        </div>
                    ))}
                </div>
            </Section>
        </MarketingShell>
    );
}
