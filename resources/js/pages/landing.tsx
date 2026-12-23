import {
    BrandDuel,
    CtaBand,
    FeatureShowcase,
    Hero,
    FeaturesList,
    MarketingShell,
    PricingSummary,
    StatStrip,
    WeekLoop,
} from '@/components/landing/sections';
import type { LandingStats } from '@/components/landing/sections';
import type { FatigueConfig } from '@/types/gm';

/** The public landing page at `/` (2026-11-25), for SVR GM Mode fans. */
export default function Landing({
    stats,
    fatigue_config,
}: {
    stats: LandingStats;
    fatigue_config: FatigueConfig;
}) {
    return (
        <MarketingShell title="Run your brand. Win the war." current="landing">
            <Hero fatigue={fatigue_config} />
            <BrandDuel />
            <PricingSummary />
            <StatStrip stats={stats} />
            <FeaturesList stats={stats} />
            <WeekLoop />
            <FeatureShowcase stats={stats} fatigue={fatigue_config} />
            <CtaBand stats={stats} />
        </MarketingShell>
    );
}
