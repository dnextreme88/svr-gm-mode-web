import type { ReactNode } from 'react';
import { FatigueMeter } from '@/components/gm/fatigue-meter';
import { StreakMeter } from '@/components/gm/streak-meter';
import {
    ChyronTag,
    MarketingShell,
    Section,
    SectionHeading,
    StartButton,
} from '@/components/landing/sections';
import type { LandingStats } from '@/components/landing/sections';
import { formatMoney, pluralize } from '@/lib/gm';
import type { FatigueConfig } from '@/types/gm';

/** The numbers the summaries quote, from config (LandingController::rules). */
export type HowItPlaysRules = {
    weekly_matches: number;
    weekly_promos: number;
    ppv_matches: number;
    recovery_bars: number;
    losing_streak: number;
    unused_weeks: number;
    title_wait_weeks: number;
    rivalry_meetings: number;
    rivalry_window_weeks: number;
    rival_rivalries: number;
    faction_min: number;
    faction_max: number;
    faction_wins: number;
    weekly_crowd: [number, number];
    shared_ppv_crowd: [number, number];
};

type Topic = {
    id: string;
    title: string;
    lead: ReactNode;
    visual?: ReactNode;
    body: ReactNode[];
};

const crowd = (n: number) => n.toLocaleString('en-US');

/**
 * Each /gm/docs tab, in the docs' order, told the way a player meets it.
 * Edit the text here; keep it in step with the docs page.
 */
function topics(
    stats: LandingStats,
    rules: HowItPlaysRules,
    fatigue: FatigueConfig,
): Topic[] {
    return [
        {
            id: 'match-types',
            title: 'Match types',
            lead: `${pluralize(stats.match_types, 'match type')}, from a one-on-one to the Royal Rumble.`,
            visual: (
                <div className="flex flex-wrap gap-2">
                    <ChyronTag>Ladder</ChyronTag>
                    <ChyronTag tone="blue">Hell in a Cell</ChyronTag>
                    <ChyronTag tone="gold">Gauntlet</ChyronTag>
                </div>
            ),
            body: [
                'Every match type belongs to a category, such as Normal Matches, Tables, Ladder or Steel Cage, and each one plays by its own rules. Some have no disqualifications or count-outs, and some can only be won one way: through a table, over the top rope or through the flames.',
                'Each type has a price and a fatigue cost. The bigger the spectacle, the more it costs you and the more it takes out of your superstars.',
                `A few matches only happen at their pay-per-view: the Elimination Chamber, Buried Alive (the loser disappears for ${pluralize(stats.buried_alive_weeks, 'week')}), the Royal Rumble, the Survivor Series elimination match and Money in the Bank at WrestleMania.`,
                "When you simulate a match, each side gets a chance to win. Match specialists, win streaks, managers, tag teams and stables, heavier weight classes and minor injuries all move it, and the card shows you why. Book the winner yourself and the odds don't matter.",
            ],
        },
        {
            id: 'fatigue-injuries',
            title: 'Fatigue & injuries',
            lead: 'Every match tires your superstars out. Push them too far and they get hurt.',
            visual: (
                <FatigueMeter
                    fatigue={40}
                    projected={70}
                    config={fatigue}
                    showLabel
                />
            ),
            body: [
                `Fatigue runs from 0 to ${fatigue.max}%, drawn as bars of ${fatigue.bar_size}% each. Matches add bars, and so do physical promos like Interference. The card shows where each superstar will end up before you book them.`,
                `Finishing at ${fatigue.safe_max}% or less is safe. Finishing at ${fatigue.safe_max + fatigue.bar_size}% or more always means an injury, and going past ${fatigue.max}% means a serious one.`,
                `Everyone recovers ${pluralize(rules.recovery_bars, 'bar')} at the end of every week, booked or not, so resting a tired superstar for a week works.`,
                'A minor injury still lets a superstar wrestle, at a cost to their winning odds, and it can get worse. A serious injury keeps them off your shows entirely, and a champion who gets seriously hurt gives up the title. The Trainer emails you about every injury.',
            ],
        },
        {
            id: 'morale',
            title: 'Morale',
            lead: 'Superstars want to wrestle, win and fight for titles. Ignore them and they get unhappy.',
            visual: <StreakMeter wins={0} losses={rules.losing_streak} />,
            body: [
                'Each superstar is Happy, Content, Unsatisfied or Upset, set by their worst complaint.',
                `They start complaining after losing ${pluralize(rules.losing_streak, 'match', 'matches')} in a row, going ${pluralize(rules.unused_weeks, 'week')} without being booked, or waiting ${pluralize(rules.title_wait_weeks, 'week')} for a title match. A long winning streak gets them asking for a better contract instead.`,
                'Unsatisfied and Upset superstars email you about it, and they may jump to the rival brand if it has room, leaving their titles behind. Book them, give them a win or a title shot, or renew their contract to keep them happy.',
            ],
        },
        {
            id: 'stipulations',
            title: 'Stipulations',
            lead: 'Add one stipulation to a match to raise the stakes.',
            visual: (
                <div className="flex flex-wrap gap-2">
                    <ChyronTag>Winner Takes All</ChyronTag>
                    <ChyronTag tone="blue">#1 Contender's Match</ChyronTag>
                    <ChyronTag tone="gold">Last Chance</ChyronTag>
                </div>
            ),
            body: [
                "Champion vs. Contender: the title isn't on the line, but if the contender wins they get a title match on your next show.",
                "#1 Contender's Match: the winner becomes the #1 contender, and the champion can only defend against them until they get their shot.",
                'Winner Takes All: champions put every singles title they hold on the line, and the winner walks out with all of them.',
                'Loser Leaves Show: the loser goes to Free Agency, and nobody can sign them for a while.',
                "Last Chance: once a champion has beaten the same challenger twice, one more title match can be booked as their last chance. Lose it, and the challenger can't face that champion for the title again while they hold it.",
                `On top of these, a champion who loses their title is owed a rematch within ${pluralize(stats.rematch_weeks, 'week')}.`,
            ],
        },
        {
            id: 'promos',
            title: 'Promos',
            lead: `${pluralize(stats.promos, 'promo')}, up to ${rules.weekly_promos} on each weekly show, each one airing before the match you choose.`,
            visual: (
                <div className="flex flex-wrap gap-2">
                    <ChyronTag>Interference</ChyronTag>
                    <ChyronTag tone="blue">Call-out</ChyronTag>
                    <ChyronTag tone="gold">Advertising</ChyronTag>
                </div>
            ),
            body: [
                'Every promo costs money and rolls for success. Most always work, while Interference, Slander and Call-out are gambles, and using Interference or Slander too often makes them backfire.',
                'Some promos earn money, like Advertising and Merchandise Sponsorship. Some build rivalries, like Start a Rivalry, Continue Rivalry and Call-out. Others look after your superstars: Inactive Superstar rests one, and a good Interview Space raises their odds in a match later that night.',
                `Rivalries also start on their own when the same two superstars face each other ${pluralize(rules.rivalry_meetings, 'time')} within ${pluralize(rules.rivalry_window_weeks, 'week')}. Keep them meeting to turn up the heat, or they cool off and end.`,
                'Physical promos tire the superstars in them like a short match. Pay-per-views have no promos.',
            ],
        },
        {
            id: 'news-email',
            title: 'News & email',
            lead: `${pluralize(stats.news_kinds, 'kind')} of news story and ${pluralize(stats.email_kinds, 'kind')} of email keep you in the loop.`,
            body: [
                "Every week gets its own News page: a headline for Raw, WWE and Smackdown, two stories for each brand, and a results ticker listing every match from each brand's weekly show.",
                'Title changes, pay-per-view main events, rivalries, streaks, injuries and trades compete for the headlines. Some news matters for later, such as a #1 contender waiting for their shot.',
                "Your inbox brings tips and reminders from your commentator (JR on Raw, Tazz on Smackdown), Vince McMahon ahead of the big pay-per-views, the Trainer about injuries, the rival GM with trade answers, offers and taunts, and your superstars when they're unhappy or their contracts are running out.",
            ],
        },
        {
            id: 'booking-scheduling',
            title: 'Booking and Scheduling',
            lead: 'Book the week, air it live, then see what happened.',
            body: [
                `A season runs ${pluralize(stats.weeks, 'week')}, from April to WrestleMania in March, with ${pluralize(stats.ppvs, 'pay-per-view')}. Raw airs on Monday, Smackdown on Friday, and pay-per-views on Sunday.`,
                `A weekly show has ${pluralize(rules.weekly_matches, 'match', 'matches')} and ${pluralize(rules.weekly_promos, 'promo')}; a pay-per-view has ${pluralize(rules.ppv_matches, 'match', 'matches')}. The last match is your main event. Pick each match type, the superstars, a title and a stipulation, or let Randomize and Preset fill the card for you.`,
                "The Active Effects box above your card reminds you of anything you owe: a title shot someone earned, a #1 contender, a rematch, a Money in the Bank briefcase, and your brand's rivalries.",
                "When you air the week, you decide each match live: book the winner yourself or simulate it. Then you see the week's money, the News and your email. Short on time? Simulate to here plays the weeks up to a show you pick.",
            ],
        },
        {
            id: 'fan-attendance',
            title: 'Fan attendance',
            lead: 'Every show draws a crowd, and the crowd pays the bills.',
            body: [
                `A weekly show draws between ${crowd(rules.weekly_crowd[0])} and ${crowd(rules.weekly_crowd[1])} fans, and the biggest pay-per-views up to ${crowd(rules.shared_ppv_crowd[1])}. Ticket sales and television money are your income.`,
                'Fans come for a full card, a strong main event and opening match (titles, gimmick matches, rivals facing off), hot rivalries, Legends, promos that land and superstars on a winning streak. Booking the same kind of match in the same spot as last week turns some of them away.',
                'The brand with the bigger crowd each week earns a bonus. Over the season, the crowd race decides who gets the best spots on the shared pay-per-views and the immunity tag in the WrestleMania season draft.',
                'Every show, match and promo costs money too, and injured superstars run up medical bills. The Financials page shows where it all went.',
            ],
        },
        {
            id: 'rosters-draft',
            title: 'Rosters & draft',
            lead: `Build a roster of up to ${pluralize(stats.roster_cap, 'superstar')}, with ${formatMoney(stats.budget)} to spend.`,
            body: [
                "Start your career by drafting your roster against the rival GM, one pick at a time, or take the real November 2005 rosters. Then crown your brand's champions.",
                `Contracts are paid in full when you sign them, and releasing a superstar early refunds what's left. Free Agency holds everyone without a brand out of ${pluralize(stats.superstars, 'superstar, Diva and Legend', 'superstars, Divas and Legends')}, and new signings join the following week.`,
                `Trade up to ${pluralize(stats.trade_max, 'superstar')} for ${stats.trade_max} with the rival GM, who answers by email. The Trade page shows how likely it is to say yes.`,
                `After WrestleMania, each brand drafts ${pluralize(stats.redraft_picks, 'superstar')} from the other in the WrestleMania season draft, with an immunity tag and a manual draft pick tag for the brands that earn them.`,
            ],
        },
        {
            id: 'rival-gm',
            title: 'Rival GM',
            lead: 'The other brand is run by a rival GM who plays to win.',
            visual: (
                <div className="flex flex-wrap gap-2">
                    <ChyronTag tone="blue">Trade offers</ChyronTag>
                    <ChyronTag>Taunts</ChyronTag>
                </div>
            ),
            body: [
                `It books its own shows with a plan: mostly keeping its superstars healthy, sometimes taking a risk, booking title matches, rematches and stipulations, and keeping up to ${pluralize(rules.rival_rivalries, 'rivalry', 'rivalries')} going.`,
                'It looks after its roster as well: it renews the contracts worth keeping, signs free agents, and books its unhappy superstars to put things right.',
                'It answers every trade you offer and sends you offers of its own, cashes in Money in the Bank when the time is right, and emails you before the big shared pay-per-views, sometimes politely, sometimes not.',
            ],
        },
        {
            id: 'factions',
            title: 'Factions',
            lead: 'Tag teams and stables, from the real ones to the ones you build.',
            body: [
                `The real tag teams and stables of the era are there from your first week, each with ${rules.faction_min} to ${pluralize(rules.faction_max, 'member')}.`,
                "When members team up they're billed under the faction's name, and a faction teaming together gets a boost to its winning odds.",
                `Male superstars who win ${pluralize(rules.faction_wins, 'match', 'matches')} together as a team form a new faction, and you get to name it.`,
                'Disband any faction from the Factions page. Each one has its own page with its record, titles and every match it fought together.',
            ],
        },
    ];
}

/**
 * How it plays (2026-12-24): a plain-language summary of /gm/docs, one
 * section per docs tab, backgrounds alternating from plain.
 */
export default function HowItPlays({
    stats,
    fatigue_config,
    rules,
}: {
    stats: LandingStats;
    fatigue_config: FatigueConfig;
    rules: HowItPlaysRules;
}) {
    return (
        <MarketingShell title="How it plays" current="how-it-plays">
            <Section band label="How it plays">
                <h1 className="max-w-3xl font-display text-lp-display font-bold uppercase">
                    How it plays
                </h1>
                <p className="mt-6 max-w-2xl text-lp-body-lg text-ink-dim">
                    Everything you need to know to run your brand. What you see
                    here is equivalent to the game's Report pages, though not
                    verbatim, it's more expanded to fit the web app version and
                    the features it brings. The full rules are in the game's
                    documentation once you start a career.
                </p>
            </Section>
            {topics(stats, rules, fatigue_config).map((topic, i) => (
                <Section
                    key={topic.id}
                    id={topic.id}
                    label={topic.title}
                    alt={i % 2 === 1}
                    fill="half"
                >
                    <SectionHeading title={topic.title}>
                        {topic.lead}
                    </SectionHeading>
                    {topic.visual && <div className="mb-8">{topic.visual}</div>}
                    {/* Cards across the full width, like the other pages; an odd last card spans both columns. */}
                    <div className="grid gap-4 md:grid-cols-2">
                        {topic.body.map((text, j) => (
                            <p
                                key={j}
                                className="lp-card text-lp-muted md:odd:last:col-span-2"
                            >
                                {text}
                            </p>
                        ))}
                    </div>
                </Section>
            ))}
            <Section alt fill="half" label="Start playing">
                <h2 className="font-display text-lp-display font-bold uppercase">
                    Ready to book?
                </h2>
                <div className="mt-6">
                    <StartButton />
                </div>
            </Section>
        </MarketingShell>
    );
}
