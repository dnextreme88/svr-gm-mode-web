import { Check, Plus, X } from 'lucide-react';
import type { LandingStats } from '@/components/landing/sections';
import { formatMoney, pluralize } from '@/lib/gm';

/**
 * The marketing pages' feature and plan lists (2026-11-25), kept in one place
 * so `/`, `/features` and `/pricing` can't disagree. Sorted from the frozen
 * spec's house-rule notes (docs/20261017-spec.md) and CLAUDE.md. Only what's
 * built is a feature; planned systems are Premium. `main` marks the five per
 * side the landing page's Features List shows.
 */

export type FeatureKind = 'changed' | 'new' | 'missing';

export type OriginalFeature = { text: string; main?: boolean };
export type WebAppFeature = { kind: FeatureKind; text: string; main?: boolean };

export const ORIGINAL_FEATURES: OriginalFeature[] = [
    {
        text: '14 pay-per-views: five per brand and the Big 4 interbrand PPVs (SummerSlam, Survivor Series, Royal Rumble, and WrestleMania)',
    },
    {
        text: 'Ability to manually draft 20 superstars on a $10M budget or use pre-defined WWE roster set by the original SVR 2006 GM Mode',
        main: true,
    },
    {
        text: 'Be the GM and run through the year competing against a rival GM as you either pick Raw or Smackdown',
        main: true,
    },
    { text: 'Book up to 6 matches and 2 promos on a weekly show' },
    {
        text: 'Calendar system, loosely based off the 2003 calendar (unusual but true and this is without March 31, though) with the ability to view past matches and book the current show/PPV.',
    },
    {
        text: 'Contract management (5 weeks/1 month, 3 months, 6 months, 9 months, and 1 year/12 months)',
        main: true,
    },
    {
        text: 'Emails from different people: brand commentators, superstars, and Vince McMahon',
    },
    {
        text: 'Fan support progression shown in graphs and determined every week',
    },
    {
        text: "Fixed PPV main events: Buried Alive (Survivor Series), Elimination Chamber (Raw, New Year's Revolution), and 30-Man Royal Rumble on its namesake PPV",
    },
    {
        text: 'Hometowns and countries based on where the weekly show/PPV is being aired at',
    },
    {
        text: 'New season that starts after the WrestleMania PPV and the post-draft that happens',
        main: true,
    },
    { text: 'Play, simulate or watch matches as you see fit' },
    { text: 'PPVs can have up to 4-6 matches depending on the PPV' },
    {
        text: 'Rivalries are started by booking a Single match between 2 superstars or by using a Start a Rivalry promo that ends if they are not booked on the match together',
        main: true,
    },
    { text: 'Superstar attributes' },
    { text: 'Superstar management on fatigue, morale, and injury' },
    {
        text: 'Superstar popularities and match star ratings based on quality of match types and rivalry progression',
    },
    {
        text: 'Trade proposals with the rival GM, up to 3 superstars from each brand are selected',
    },
    {
        text: 'Weekly News and Financials, and a long deficit that forces a choice',
    },
];

export function webAppFeatures(
    stats: LandingStats,
): Array<[string, WebAppFeature[]]> {
    const groups: Array<[string, WebAppFeature[]]> = [
        [
            'Bookings',
            [
                {
                    kind: 'new',
                    text: 'Active Effects are shown during weekly shows and PPVs to inform you what is currently in play (eg. active rivalries and rematch clause eligibility)',
                },
                {
                    kind: 'new',
                    text: 'Allow former champion(s) to invoke the rematch clause for the title(s) they lost',
                },
                {
                    kind: 'changed',
                    text: `Better categorization of match types`,
                },
                {
                    kind: 'changed',
                    text: `Features ${pluralize(stats.match_types, 'match type')}, with new ones like Inferno, Gauntlets, Tornado Tag Turmoil as well as 5-Man and 6-Man match variants (outside of Battle Royal) for some match types`,
                    main: true,
                },
                {
                    kind: 'missing',
                    text: 'Hometowns and countries',
                },
                {
                    kind: 'new',
                    text: 'Re-order matches as you see fit',
                },
                {
                    kind: 'changed',
                    text: 'Injury risk depends on the fatigue a superstar ends the match on, shown on their fatigue bar as you book (the original had none and it will be random whether the superstar will have minor injuries or will have serious injuries after the show/PPV)',
                },
                {
                    kind: 'new',
                    text: 'Simulate weeks in advance (SVR 2008 GM Mode does allow simulation to advance dates but not for SVR 2006)',
                },
                {
                    kind: 'new',
                    text: "Stipulation feature (eg. #1 Contender's Match, Champion vs. Contender, Loser Leaves Show etc.) that drastically change your booking strategies for the succeeding weeks based on the results.",
                },
            ],
        ],
        [
            'Drafting',
            [
                {
                    kind: 'changed',
                    text: `${stats.roster_cap}-superstar rosters (the original had 20)`,
                },
                {
                    kind: 'changed',
                    text: `Ability to draft up to ${pluralize(stats.roster_cap, 'pick')} (the original allows up to 20), each signed between 1, 3, 6, 9, and 12 months`,
                },
                {
                    kind: 'changed',
                    text: 'Brands use the actual November 2005 rosters, chosen carefully for balance',
                },
                {
                    kind: 'new',
                    text: 'Categorizing picks by draft order or by show on initial draft picks',
                },
                {
                    kind: 'new',
                    text: `Filter feature for female superstars, male superstars, and match specialists during initial draft picks`,
                },
                {
                    kind: 'changed',
                    text: `Post-WrestleMania allow up to ${pluralize(stats.redraft_picks, 'draft pick')} (the original had 3) after every season with the immunity tag and manual draft pick tag applied to the winning brands`,
                },
                {
                    kind: 'new',
                    text: `Search feature to find the superstar and diva you need on a whim`,
                },
                {
                    kind: 'new',
                    text: `Slot-like animation to determine which brand goes first during initial draft picks`,
                },
                {
                    kind: 'changed',
                    text: `Starts with a ${formatMoney(stats.budget)} budget (the original had $10M), carried over between seasons`,
                },
            ],
        ],
        [
            'Emails',
            [
                {
                    kind: 'new',
                    text: 'Category feature for ease of access and readability',
                },
                {
                    kind: 'new',
                    text: 'Emails can be marked as read/unread and allows mass selection for one-click delete/read/unread',
                },
                {
                    kind: 'changed',
                    text: 'Reworked emails received across various personnel',
                },
                {
                    kind: 'changed',
                    text: 'Superstars email you when their morale drops or their contract is about to expire, and you are told when an unhappy superstar tries to defect to the rival brand',
                },
            ],
        ],
        [
            'News',
            [
                {
                    kind: 'changed',
                    text: 'Categories by brand (Raw, Smackdown) and WWE-related news',
                },
                {
                    kind: 'missing',
                    text: 'Different news article backgrounds',
                },
                {
                    kind: 'new',
                    text: 'Expanded news that watches the entire simulation based on current and past events',
                },
                {
                    kind: 'new',
                    text: 'News has tags for summary purposes (eg. "Main Event Hype Result" for the result of the Main Event Hype promo)',
                },
                {
                    kind: 'changed',
                    text: 'Reworked news event texts along with additions of new ones',
                },
                {
                    kind: 'new',
                    text: 'Tickers record every match result of the week on every brand',
                },
            ],
        ],
        [
            'Promos',
            [
                {
                    kind: 'changed',
                    text: 'Fatigue and potential injury risks for promos that involve physicalities (eg. Interference, Start a Rivalry etc.)',
                    main: true,
                },
                {
                    kind: 'changed',
                    text: `Features up to ${pluralize(stats.promos, 'promo')} with the ability to select where the promos air (the original only allows Promo 1 to be aired before Match 3, and Promo 2 to be aired before Match 5)`,
                },
                {
                    kind: 'new',
                    text: `Helper texts are shown below promos on how to use them`,
                },
                {
                    kind: 'new',
                    text: `Interview Space promo to hype match and increases winning odds of the superstar being interviewed (SVR 2007 and SVR 2008 had these, just not for SVR 2006)`,
                },
                {
                    kind: 'changed',
                    text: 'Promos such as Slander and Interference backfire when overused within a set number of weeks',
                },
            ],
        ],
        [
            'PPVs',
            [
                {
                    kind: 'new',
                    text: '6-Man Money in the Bank match hosted in WrestleMania, with the ability to cash in for a world title match at anytime until the next WrestleMania',
                    main: true,
                },
                {
                    kind: 'changed',
                    text: `${pluralize(stats.ppvs, 'pay-per-view')} (the original had 14), across ${pluralize(stats.weeks, 'week')} from April 2005 to WrestleMania`,
                },
                {
                    kind: 'new',
                    text: '30-man Royal Rumbles have records of entry numbers and eliminations per superstar',
                },
                {
                    kind: 'changed',
                    text: `Buried Alive moved to No Mercy (Smackdown), where the loser sits out ${pluralize(stats.buried_alive_weeks, 'week')} (the original had 2 weeks for the losing superstar sitting out)`,
                },
                {
                    kind: 'changed',
                    text: 'Interbrand tournament matches in WrestleMania are reworked to have a 1v1, a 2v2 and Money in the Bank matches between the brands with the winning brand getting a special tag meant for the Post-Wrestlemania draft',
                },
                {
                    kind: 'changed',
                    text: `Interbrand PPVs now house ${pluralize(stats.shared_ppv_matches, 'match slot')} (Royal Rumble, SummerSlam and Survivor Series) and ${pluralize(stats.wrestlemania_matches, 'match slot')} (WrestleMania)`,
                },
                {
                    kind: 'new',
                    text: 'New PPVs to balance out the brand-exclusive PPVs per calendar year',
                },
                {
                    kind: 'new',
                    text: 'Qualifying match stipulations made exclusively for the 5v5 Traditional Tag Match (Survivor Series) and Money in the Bank (WrestleMania)',
                },
                {
                    kind: 'new',
                    text: "Royal Rumble winner in the namesake match goes directly to the WrestleMania main event against their brand's world champion; if either of them is seriously injured, the winner's brand books an open main event instead",
                },
            ],
        ],
        [
            'Records',
            [
                {
                    kind: 'changed',
                    text: 'PPV results and per-superstar wins on the PPVs have records based on milestone events (eg. Most PPV main events, most Royal Rumble eliminations etc.)',
                },
                {
                    kind: 'new',
                    text: 'Title history featuring a full lineage from the first champion(s) to the current champion(s), full title match history, individual title stats, and Grand Slam champions (for male superstars only)',
                },
            ],
        ],
        [
            'Rival GMs',
            [
                {
                    kind: 'changed',
                    text: 'Books matches and carefully manages rivalries closely to what a real human does',
                },
                {
                    kind: 'changed',
                    text: 'Champions and seriously injured superstars are ineligible for trade',
                },
                {
                    kind: 'changed',
                    text: 'Hires superstars and divas on the free agency pool based on its needs (the original only had the rival GM always prioritizing the superstars with the highest popularities on the pool)',
                },
                {
                    kind: 'changed',
                    text: `Propose trades for up to ${pluralize(stats.trade_max, 'slot')} each (the original allows up to 3) with the addition of trading odds based on different criteria`,
                },
                {
                    kind: 'new',
                    text: 'Sends you trade offers periodically rather than it waiting for your trade offers',
                },
            ],
        ],
        [
            'Rivalries',
            [
                {
                    kind: 'changed',
                    text: 'Removal of rivalry limit',
                },
                {
                    kind: 'changed',
                    text: 'Visual indicators for rivalries ranging from 0 to 100 (the original had just thumbs-up/thumbs-down to determine how well the rivalry is going)',
                    main: true,
                },
            ],
        ],
        [
            'Roster',
            [
                {
                    kind: 'missing',
                    text: 'Customization attributes for Created Superstars',
                },
                {
                    kind: 'changed',
                    text: 'Fatigue and injuries have implications on how superstars are booked and what promos are available to them',
                },
                {
                    kind: 'missing',
                    text: 'Merchandise on superstar profiles',
                },
                {
                    kind: 'changed',
                    text: 'Morale is adjusted for realism',
                },
                {
                    kind: 'changed',
                    text: 'Reworked minor and serious injuries with additions of new ones and changed existing ones to balance it out',
                },
                {
                    kind: 'missing',
                    text: 'Superstar attributes',
                },
                {
                    kind: 'missing',
                    text: 'Superstar popularities',
                },
                {
                    kind: 'changed',
                    text: 'Superstar profiles are expanded to include contract history, injury history, and special info',
                },
                {
                    kind: 'new',
                    text: 'Tag teams can be formed dynamically depending on how often they are teamed up together',
                },
            ],
        ],
        [
            'Weekly show and PPV results',
            [
                {
                    kind: 'new',
                    text: 'Ability to pick the winner(s) of the matches by yourself',
                },
                {
                    kind: 'new',
                    text: 'Conditional stories based on who the participants of the match are and affects the match results (eg. a superstar vs. his/her rival, and a team competing together against another team)',
                },
                {
                    kind: 'new',
                    text: 'Every end of the show or PPV will now have a small walkthrough prior to being able to book the next show/PPV',
                },
                {
                    kind: 'new',
                    text: 'Iron Man and Ultimate Submission matches with scoring results',
                },
                {
                    kind: 'new',
                    text: 'Match specialties (SVR 2007 and SVR 2008 had these, just not for SVR 2006) for superstars involved on it affect outcome of the match',
                    main: true,
                },
                {
                    kind: 'missing',
                    text: 'Ratings on a per-match basis, weekly shows, and PPVs',
                },
                {
                    kind: 'new',
                    text: `The Money in the Bank winner may cash-in before, during and after a world title match of his brand`,
                },
                {
                    kind: 'new',
                    text: 'Winning odds (eg. match specialties, weight class modifiers, winning streaks etc.)',
                },
            ],
        ],
    ];

    // Each card lists its features A to Z (numbers by value, so 15 before 107).
    return groups.map(([title, items]) => [
        title,
        [...items].sort((a, b) =>
            a.text.localeCompare(b.text, 'en', { numeric: true }),
        ),
    ]);
}

/** Basic: everything in the game today. */
export function basicPlan(stats: LandingStats): string[] {
    return [
        'Raw or Smackdown against a rival GM, across full seasons',
        `${pluralize(stats.match_types, 'match type')} and every stipulation`,
        `${pluralize(stats.ppvs, 'pay-per-view')}, from the Royal Rumble to WrestleMania`,
        'Live results with Book to Win and visible winning odds',
        'Fatigue, injuries, morale, contracts, trades and factions',
        'Rivalry heat, promos, News, emails and title histories',
    ];
}

/** Premium: planned systems (CLAUDE.md's Deferred and TODOS), not built yet. */
export const PREMIUM_PLAN = [
    'Popularity for every superstar',
    'Match Rating: star ratings for every match',
    'The Power 25 ranking',
    'A third brand, ECW, with its four titles',
    'Face and heel alignment, with Turn promos',
    'Rival GM difficulty: Normal or Easy',
    'GM of the Year for the brand that draws the most fans',
    'New match types: Championship Scramble, Iron Survivor, WarGames and Mixed Tag',
    'Draft matches and Elimination Chamber Qualifying Matches',
    'Money in the Bank cash-ins on any title',
    'Factions that grow by adding new members',
    'Controller support',
];

const MARKERS: Record<
    FeatureKind,
    {
        icon: typeof Check;
        color: string;
        label: string;
        key: string;
    }
> = {
    changed: {
        icon: Check,
        color: 'text-lp-changed',
        label: 'Changed: ',
        key: 'Changed from the original GM Mode',
    },
    new: {
        icon: Plus,
        color: 'text-lp-new',
        label: 'New: ',
        key: 'New features',
    },
    missing: {
        icon: X,
        color: 'text-lp-missing',
        label: 'Not built yet: ',
        key: 'Not yet implemented',
    },
};

/** The blue check (changed), green plus (new) or red X (missing) before a web app feature. */
export function FeatureMarker({ kind }: { kind: FeatureKind }) {
    const { icon: Icon, color } = MARKERS[kind];

    return (
        <Icon
            aria-hidden
            strokeWidth={3}
            className={`mt-0.5 size-5 shrink-0 ${color}`}
        />
    );
}

/** A web app feature with its marker, and the marker's meaning for screen readers. */
export function WebAppFeatureItem({ feature }: { feature: WebAppFeature }) {
    return (
        <li className="flex gap-3">
            <FeatureMarker kind={feature.kind} />
            <span>
                <span className="sr-only">{MARKERS[feature.kind].label}</span>
                {feature.text}
            </span>
        </li>
    );
}

/** The key for the markers. */
export function FeatureKey() {
    return (
        <ul aria-label="Key" className="flex flex-wrap gap-x-8 gap-y-2">
            {(Object.keys(MARKERS) as FeatureKind[]).map((kind) => (
                <li key={kind} className="flex items-center gap-2">
                    <FeatureMarker kind={kind} />
                    {MARKERS[kind].key}
                </li>
            ))}
        </ul>
    );
}
