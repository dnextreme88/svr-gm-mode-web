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
        text: 'Ability to manually draft 20 superstars on a $10M budget or use the pre-defined WWE roster set by the original SVR 2006 GM Mode',
        main: true,
    },
    {
        text: 'Be the GM and run through the year competing against a rival GM as you pick either Raw or Smackdown',
        main: true,
    },
    { text: 'Book up to 6 matches and 2 promos on a weekly show' },
    {
        text: 'Calendar system loosely based on 2003: WrestleMania airs on Sunday, March 30, and the next show is Monday Night Raw on April 1, skipping March 31. You can view past matches and book the current show/PPV',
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
        text: 'Hometowns and countries based on where the weekly show/PPV airs',
    },
    {
        text: 'New season that starts after the WrestleMania PPV and its post-WrestleMania draft',
        main: true,
    },
    { text: 'Play, simulate or watch matches as you see fit' },
    { text: 'PPVs have 4 to 6 matches' },
    {
        text: 'Rivalries are started by booking a Single match between 2 superstars or by using a Start a Rivalry promo that ends if they are not in a match together',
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
                    text: `Former champion(s) are owed a rematch within ${pluralize(stats.rematch_weeks, 'week')} of losing their title(s)`,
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
                    text: "Stipulations (eg. #1 Contender's Match, Champion vs. Contender, Loser Leaves Show etc.) that drastically change your booking strategies for the succeeding weeks based on the results.",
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
                    text: 'Brands use the actual November 2005 rosters, chosen carefully for balance',
                },
                {
                    kind: 'new',
                    text: 'Filter feature for female superstars, male superstars, and match specialists during initial draft picks',
                },
                {
                    kind: 'changed',
                    text: `The WrestleMania season draft allows up to ${pluralize(stats.redraft_picks, 'draft pick')} per brand (the original had 3), with an immunity tag and a manual draft pick tag for the brands that win them`,
                },
                {
                    kind: 'new',
                    text: 'Search feature to find superstars you need on a whim',
                },
                {
                    kind: 'new',
                    text: 'Slot-like animation to determine which brand goes first during initial draft picks',
                },
                {
                    kind: 'new',
                    text: 'Sort your picks by draft order or by show during the initial draft',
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
                    text: 'Mass delete or set all emails as read',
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
                    kind: 'changed',
                    text: 'News is more relevant and varied',
                },
                {
                    kind: 'new',
                    text: 'News has tags for summary purposes (eg. "Main Event Hype Result" for the result of the Main Event Hype promo)',
                },
                {
                    kind: 'new',
                    text: 'Tickers record every match result of the weekly show per brand',
                },
            ],
        ],
        [
            'Promos',
            [
                {
                    kind: 'changed',
                    text: 'Fatigue and potential injury risks for physical promos (eg. Interference, Start a Rivalry etc.)',
                    main: true,
                },
                {
                    kind: 'new',
                    text: 'Helper texts are shown below promos on how to use them',
                },
                {
                    kind: 'new',
                    text: 'Interview Space promo to hype a match, raising the winning odds of the superstar being interviewed (SVR 2007 and SVR 2008 had these, just not for SVR 2006)',
                },
                {
                    kind: 'changed',
                    text: 'Promos such as Slander and Interference backfire when overused within a set number of weeks',
                },
                {
                    kind: 'changed',
                    text: `Supports ${pluralize(stats.promos, 'promo')} with the ability to select where the promos air (the original only allows Promo 1 to be aired before Match 3, and Promo 2 to be aired before Match 5)`,
                },
            ],
        ],
        [
            'PPVs',
            [
                {
                    kind: 'new',
                    text: '6-Man Money in the Bank match hosted in WrestleMania, with the ability to cash in (before, during, or after) on a world title match at any time until the next WrestleMania',
                    main: true,
                },
                {
                    kind: 'changed',
                    text: `${pluralize(stats.ppvs, 'pay-per-view')} (the original had 14), across ${pluralize(stats.weeks, 'week')} running from April to March`,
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
                    text: 'Interbrand tournament matches in WrestleMania are reworked to have a 1v1, a 2v2 and a 6-Man Money in the Bank match between the brands with the winning brand getting a manual draft pick tag for the WrestleMania season draft',
                },
                {
                    kind: 'changed',
                    text: `Interbrand PPVs now house ${pluralize(stats.shared_ppv_matches, 'match slot')} (Royal Rumble, SummerSlam and Survivor Series) and ${pluralize(stats.wrestlemania_matches, 'match slot')} (WrestleMania)`,
                },
                {
                    kind: 'new',
                    text: 'New PPV (Tribute to the Troops) for Raw',
                },
                {
                    kind: 'changed',
                    text: 'Taboo Tuesday is renamed to Cyber Sunday',
                },
                {
                    kind: 'new',
                    text: 'Qualifying match stipulations made exclusively for the 5v5 Traditional Tag Elimination (Survivor Series) and 6-Man Money in the Bank (WrestleMania)',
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
                    text: 'Books matches and carefully manages rivalries much like a real GM would',
                },
                {
                    kind: 'changed',
                    text: 'Champions and seriously injured superstars are ineligible for trade',
                },
                {
                    kind: 'changed',
                    text: 'Hires superstars from the Free Agency pool based on its needs (the original only had the rival GM always prioritizing the superstars with the highest popularities on the pool)',
                },
                {
                    kind: 'changed',
                    text: `Propose trades for up to ${pluralize(stats.trade_max, 'superstar')} each (the original allows up to 3) with the addition of trading odds based on different criteria`,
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
                    text: 'After every weekly show or PPV, a short walkthrough (results, financials, news, emails) leads back to booking',
                },
                {
                    kind: 'new',
                    text: "Conditional stories based on who the participants of the match are and affects the match results (eg. a superstar costing their rival a match, or a tag team's signature spot winning it)",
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
        `${pluralize(stats.ppvs, 'pay-per-view')}, spanning from the Royal Rumble until Armageddon`,
        `${pluralize(stats.match_types, 'match type')} and every stipulation from the get-go`,
        'Fatigue, injuries, morale, contracts, and trades',
        'Raw or Smackdown against a rival GM, across full seasons with unlimited play',
        'Rival AI GM to replicate the feel of the original GM mode simulation with improved logic',
        'Rivalry heat, promos, News, emails and title histories',
        'Simulate and skip to a specific week/PPV',
    ];
}

/** Premium: planned systems (CLAUDE.md's Deferred and TODOS), not built yet. */
export const PREMIUM_PLAN = [
    'A third brand, ECW (based off SVR 2008), with custom four titles',
    'Controller support',
    'Face and heel alignments',
    'Factions that grow by adding new members',
    'GM Mode settings (as seen on SVR 2007 and SVR 2008 but obviously tailor-made for the web app)',
    'Match Ratings and Show Ratings',
    'Money in the Bank cash-ins on any title',
    'New match types: Championship Scramble, Iron Survivor, Mixed Tag Team, and WarGames',
    'Rival GM difficulty: Normal or Easy',
    'Popularity feature',
    'Power 25 ranking',
    'WrestleMania Draft matches and Elimination Chamber Qualifying Matches',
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
