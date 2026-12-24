import { Head, Link, usePage } from '@inertiajs/react';
import { useLayoutEffect, useRef, useState } from 'react';
import type React from 'react';
import { SpecialtyBadge } from '@/components/gm/badges';
import { PpvBug } from '@/components/gm/brand-bug';
import { FatigueCost } from '@/components/gm/fatigue-cost';
import { FatigueMeter } from '@/components/gm/fatigue-meter';
import { FilterGroup } from '@/components/gm/filter-group';
import { PageTitle, Panel } from '@/components/gm/panel';
import { ariaSort, nextSort, SortHeader } from '@/components/gm/sort-header';
import { successLabel } from '@/components/gm/promo-slots';
import { WrestlerName } from '@/components/gm/wrestler-name';
import { brandName, formatMoney, pluralize } from '@/lib/gm';
import { useSortUrl, useUrlParam } from '@/lib/use-url-param';
import { cn } from '@/lib/utils';
import gm from '@/routes/gm';
import type {
    Brand,
    ContractLength,
    MatchFamily,
    PpvKey,
    RosterType,
    Stipulation,
    WeightClass,
} from '@/types/enums';
import { ContractLengthLabels } from '@/types/enums';
import type { FatigueConfig, GameShell } from '@/types/gm';

type Variant = {
    id: number;
    variant: string;
    sides: number[];
    competitors: number;
    managers: number;
    fatigue_bars: number;
    cost: number;
    dq: boolean;
    countout: boolean;
    rope_breaks: boolean;
    ring_out: boolean;
    captain_fall: boolean;
    timed: boolean;
    titles_allowed: boolean;
    divas_only: boolean;
    divas_allowed: boolean;
    elimination: boolean;
    ppv_only: boolean;
    ppv_exclusive: string | null;
    brand: Brand | null;
    gm_bookable: boolean;
    special_referee: boolean;
    win_condition: string | null;
};

type Promo = {
    key: string;
    name: string;
    amount: number;
    variable_amount: boolean;
    success_rate: number;
    success_range?: [number, number] | null;
    fatigue_bars: number;
    /** Extra end-of-week recovery for the target (Inactive Superstar). */
    recovery_bars: number;
    targets_rival: boolean;
    requirement: string | null;
    effect: string;
};

type Injury = {
    label: string;
    severity: 'minor' | 'serious';
    min_weeks: number;
    max_weeks: number;
    escalates_to: string | null;
};

type NewsEvent = {
    type: string;
    label: string;
    group: string;
    card: 'brand' | 'wwe' | 'either';
    tier: string;
    active: boolean;
    /** Its weight in the draw for headlines and stories (house rule, 2026-11-21). */
    priority: number;
    /** How the priority varies, where it does. */
    priority_note: string | null;
    headline: string;
    summary: string;
    /** The summary's other readings (house rule, 2026-11-11). */
    summary_variants?: Array<{ variant: string; summary: string }>;
};

type GmEmail = {
    email: string;
    from: string;
    when: string;
    /** Every body it can have, by situation (house rule, 2026-11-11). */
    bodies?: Array<{ label: string; texts: string[] }>;
};

/** A story catalog group: a promo, or a quiet-week card. */
type StoryGroup = {
    key: string;
    name: string;
    situations: Array<{
        situation: string;
        label: string;
        extra: boolean;
        variants: Array<{ headline: string; summary: string }>;
    }>;
};

type AttendanceSlotPoints = {
    world_title: number;
    other_title: number;
    gimmick: number;
    rivals: number;
};

type Props = {
    match_types: Array<{
        family: MatchFamily;
        label: string;
        variants: Variant[];
    }>;
    injuries: { minor: Injury[]; serious: Injury[] };
    fatigue: {
        bar_size: number;
        max: number;
        safe_max: number;
        serious_at: number;
        rest_recovery_bars: number;
        serious_share: number;
        escalation_chance: number;
    };
    specialists: Array<{
        name: string;
        roster_type: RosterType;
        weight_class: WeightClass;
        specialties: MatchFamily[];
    }>;
    /** Salaries, running costs and income (house rule, 2026-11-15). */
    finances?: {
        salaries: Record<string, number>;
        months: Record<string, number>;
        /** Production per brand per night, by part (house rule, 2026-12-24). */
        show_cost: Record<
            'weekly' | 'ppv',
            { arena: number; crew: number; miscellaneous: number }
        >;
        television: { base: number; per_point: number };
        medical: { minor: number; serious: number };
        attendance_bonus: number;
        ticket_prices: Record<string, number>;
    };
    /** Winning odds (house rule, 2026-11-21): percentage points per side. */
    winning_odds?: {
        specialty: number;
        streaks: Record<string, number>;
        interview_space: number;
        minor_injury: number;
        manager: number;
        faction: number;
        weight_class_step: number;
        min_chance: number;
    };
    rosters: {
        cap: number;
        starting_budget: number;
        contract_weeks: number;
        wwe_contract_weeks?: number;
        legends_draftable: boolean;
        ai_roll_max: number;
        ai_focus_from: number;
        wwe: Record<
            'raw' | 'smackdown',
            Array<{
                name: string;
                roster_type: RosterType;
                weight_class: WeightClass;
            }>
        >;
    };
    morale: {
        thresholds: Record<
            | 'losing_streak'
            | 'contract_extension'
            | 'title_match'
            | 'inactivity',
            [number, number, number]
        >;
        champions_exempt: boolean;
        defection_unsatisfied_percent: number;
        defection_upset_percent: number;
        blocked_sit_out_weeks: number;
    };
    rival: {
        booking: {
            intergender_chance: number;
            min_diva_matches: number;
            careful_chance: number;
            careful_max_fatigue: number;
            aggressive_max_fatigue: number;
            aggressive_min_bars: number;
        };
        titles: {
            main_event_chance: { weekly: number; ppv: number };
            other_slot_chance: number;
            interbrand_world_chance: number;
            champion_vs_contender_chance: number;
            number_one_contender_chance: number;
            winner_takes_all_chance: { weekly: number; ppv: number };
            winner_takes_all_triple_chance: number;
        };
        promos: {
            interference_every_weeks: number;
            slander_gap_weeks: Record<string, number>;
            title_hype_weights: Record<'world' | 'second' | 'other', number>;
        };
        rivalries: {
            max_per_brand: number;
            refill_wait_weeks: number;
            rivalry_match_chance: number;
            blowoff_min_heat?: number;
            blowoff_min_matches?: number;
            blowoff_ppv_chance?: number;
        };
        roster: {
            renew_at_weeks_left: number;
            renew_length: number;
            target_size: number;
            cash_reserve: number;
            save_ahead_weeks: number;
            max_divas?: Record<string, number>;
            renewal: {
                decide_at_weeks_left: number;
                lengths: number[];
                losing_share: number;
                losing_expire: number;
                title_wins: Record<string, number>;
                title_wins_keep: number;
                complaint_share: number;
                complaint_expire: number;
                busy_share: number;
                busy_keep: number;
                idle_share: number;
                idle_expire: number;
                default_keep: number;
            };
        };
        trades: {
            base_value: number;
            legend_value: number;
            focus_value: number;
            specialty_value: number;
            minor_injury_value: number;
            win_streak_step: number;
            win_streak_value: number;
            loss_streak_from: number;
            loss_streak_value: number;
            tag_partner_value: number;
            full_tag_team_value: number;
            full_stable_value: number;
            world_reign_bands: Record<string, number>;
            repeat_title_reigns: number;
            repeat_title_value: number;
            fair_accept: number;
            fair_ahead_accept: Record<string, number>;
            unfair_accept: number;
            /** Its own offers (house rule, 2026-11-21). */
            offers?: {
                every_weeks: number;
                answer_weeks: number;
                ahead: number[];
            };
        };
        mitb: { cash_in_champion_fatigue: number; cash_in_weeks_left: number };
        max_focus_picks: number;
        teammate_chance: number;
        /** Its draft contracts, in weeks, and what it keeps back (2026-11-21). */
        draft_lengths?: number[];
        draft_reserve?: [number, number];
        low_cash: number;
    };
    stipulations: Array<{ value: Stipulation; label: string }>;
    promos: {
        slots: number;
        types: Promo[];
        merchandise_chances: number[];
        merchandise_payouts: number[];
        advertising?: number;
        interference_payout?: { success: number; failure: number };
        call_out_heat?: number;
        overuse: { window_weeks: number; max_uses: number };
        rivalry_heat?: {
            auto_create_meetings: number;
            auto_create_window_weeks: number;
            start_heat: number;
            heat_per_meeting: number;
            heat_per_ppv_meeting: number;
            heat_per_interference?: number;
            idle_decay: number;
            heating_up_threshold: number;
            max_heat: number;
            heat_colors?: [number, number];
        };
    };
    news: {
        stories_per_brand: number;
        groups: string[];
        events: NewsEvent[];
        /** House rule (2026-11-07): conditional match stories. */
        stories?: ConditionalStoryDoc[];
    };
    /** House rule (2026-11-07): the Rematch Clause Active Effect. */
    rematch_clause?: { weeks: number; rival_chances: number[] };
    attendance: {
        ranges: Record<'weekly' | 'brand_ppv' | 'shared_ppv', [number, number]>;
        points: {
            full_card: {
                match_one: number;
                main_event: number;
                every_slot: number;
            };
            main_event: AttendanceSlotPoints;
            match_one: AttendanceSlotPoints;
            hot_rivalry: number;
            hot_rivalry_max: number;
            legends: Record<string, number>;
            rival_promos: { success: number; backfire: number };
            other_promos: { success: number; failure: number };
            win_streak: Record<string, number>;
            repeat_slot: number;
            repeat_max: number;
        };
        hot_heat: number;
        noise: number;
        ticket_prices: Record<'weekly' | 'brand_ppv' | 'shared_ppv', number>;
        drives_income: boolean;
    };
    promo_stories: StoryGroup[];
    quiet_stories: StoryGroup[];
    emails: GmEmail[];
    results: {
        buried_alive_weeks: number;
        rumble_entrants_per_brand: number;
    };
    factions: {
        min_members: number;
        max_members: number;
        formation_wins: number;
        formation_max_size: number;
        seeded: SeededFaction[];
    };
    calendar: {
        weekly_show_days: Record<'raw' | 'smackdown', string>;
        redraft_picks: number;
        weeks_per_season: number;
        season_start: string;
        season_end: string;
        ppvs: Array<{
            key: string;
            name: string;
            season_week: number;
            date: string;
            brand_scope: string;
        }>;
    };
};

const tabs = [
    {
        key: 'matches',
        label: 'Match types',
    },
    {
        key: 'injuries',
        label: 'Fatigue & injuries',
    },
    {
        key: 'morale',
        label: 'Morale',
    },
    {
        key: 'stipulations',
        label: 'Stipulations',
    },
    {
        key: 'promos',
        label: 'Promos',
    },
    {
        key: 'news',
        label: 'News & email',
    },
    {
        key: 'schedule',
        label: 'Booking and Scheduling',
    },
    {
        key: 'attendance',
        label: 'Fan attendance',
    },
    {
        key: 'rosters',
        label: 'Rosters & draft',
    },
    {
        key: 'rival',
        label: 'Rival GM',
    },
    {
        key: 'factions',
        label: 'Factions',
    },
] as const;

type TabKey = (typeof tabs)[number]['key'];

type ConditionalStoryDoc = {
    story: string;
    who: string;
    when: string;
    chances: string;
    cooldown: string;
    changes_result: boolean;
};

/** Rule summaries from spec §22. */
const stipulationRules: Record<Stipulation, string[]> = {
    champion_vs_contender: [
        'Always 1 vs 1 (singles title) or 2 vs 2 (tag title), with the title not on the line. One side is exactly the champion(s); the other side holds no title at all.',
        'A champion with several titles can put any one of them up: pick it in the modal. Only one title per match.',
        'If the contender wins, they earn a title match on the next card booked after it: won at a PPV, that week’s weekly show; won on a weekly show, next week’s. The card can’t air until that match is booked, and the card reminds you when you open it.',
        'A seriously injured contender gets the shot on the first show after they recover. Minor injuries don’t delay it.',
        'If the champion wins, nothing changes.',
    ],
    loser_leaves_show: [
        'The loser is released to Free Agency right after the show. In a tag match the whole losing team leaves. Only 1v1 and 2v2 matches can take it.',
        'The loser’s remaining contract is refunded to their brand’s budget.',
        'Any title the loser holds is vacated, and any Money in the Bank briefcase is voided.',
        'Neither brand can sign them for 4 weeks.',
    ],
    last_chance: [
        'Only bookable once the same champion(s) and contender(s) have met in at least 2 title matches this reign, with the champion winning every one.',
        'If the contender wins, they become champion as normal.',
        'If they lose, they can’t face the same champion(s) in a title match until the title changes hands. The pickers show them as Can’t book.',
    ],
    winner_takes_all: [
        'Only 1 vs 1 or a triple threat, with every competitor a champion. No title is picked: every singles title they hold is on the line (never a tag title or the Women’s title, so no Divas).',
        'A decisive win gives the winner every contested title. A DQ or count-out changes nothing.',
        'A contested title can’t be on the line anywhere else on the card.',
    ],
    number_one_contender: [
        'Any non-title match whose sides fit the title: one superstar per side for a singles title (a Battle Royal or Gauntlet too), 2 vs 2 or 2 vs 2 vs 2 for a tag title, all Divas for the Women’s title. Nobody in it holds that title.',
        'The winner(s) become the #1 contender(s), with no deadline. Until then, that title can only be defended against them.',
        'It’s voided if a contender leaves the brand or is seriously injured. If the title is vacated first, you choose: award it to the contender(s) or forfeit.',
    ],
};

function sidesLabel(sides: number[]): string {
    return sides.join(' vs ');
}

function Badge({ children }: { children: string }) {
    return (
        <span className="inline-flex px-1.5 py-px font-condensed text-xs font-semibold tracking-wider text-ink uppercase ring-1 ring-white/25">
            {children}
        </span>
    );
}

/** The rule badges that apply to a variant, alphabetically for easy comparison. */
function variantBadges(v: Variant): string[] {
    const badges: Array<[boolean, string]> = [
        [v.rope_breaks, 'Rope breaks'],
        [v.dq, 'DQ'],
        [v.ring_out, 'Ring out'],
        [v.titles_allowed, 'Titles'],
        [v.elimination, 'Elimination'],
        [v.timed, 'Timed'],
        [v.special_referee, 'Special referee'],
        [v.divas_only, 'Divas only'],
        [!v.divas_only && !v.divas_allowed, 'No Divas'],
        [v.ppv_only && v.ppv_exclusive === null, 'PPV only'],
        [v.ppv_exclusive !== null, `${v.ppv_exclusive} only`],
        [v.brand !== null, v.brand ? `${brandName(v.brand)} only` : ''],
    ];

    return badges
        .filter(([applies]) => applies)
        .map(([, label]) => label)
        .sort((a, b) => a.localeCompare(b));
}

/** What each rule badge means (house rules, spec §10 Match rules). */
const matchRules: Array<{ rule: string; detail: string }> = [
    {
        rule: 'Rope breaks',
        detail: 'Superstars can grab the ropes to break a submission hold.',
    },
    {
        rule: 'DQ',
        detail: 'Hitting the referee, using a weapon, or repeating dirty moves after the referee steps in is a loss by disqualification.',
    },
    {
        rule: 'Ring out',
        detail: 'Superstars can leave the ring.',
    },
    {
        rule: 'Titles',
        detail: 'A championship can be booked on the line in the match.',
    },
    {
        rule: 'Elimination',
        detail: 'Competitors are eliminated one at a time. The last superstar or team left wins.',
    },
    {
        rule: 'Timed',
        detail: 'Runs to a time limit and ends on a score, such as 3–1: falls in an Iron Man (pinfall, submission, DQ or count-out all count), submissions only in an Ultimate Submission. Never a tie.',
    },
    {
        rule: 'Special referee',
        detail: 'A superstar from your roster referees the match. They can’t compete in or manage it, can’t be seriously injured, and take no fatigue.',
    },
];

/** Display names for seeded win conditions that read better shortened. */
const winConditionLabels: Record<string, string> = {
    'Put through a table': 'Table',
};

/** What each win condition means. */
const winConditions: Array<{ rule: string; detail: string }> = [
    {
        rule: 'Pinfall',
        detail: 'Pin the opponent’s shoulders to the mat for a three-count.',
    },
    {
        rule: 'Submission',
        detail: 'Make the opponent give up to a hold.',
    },
    {
        rule: 'Count-out',
        detail: 'The referee counts to 10 when an active competitor is outside the ring. A superstar counted out loses the match for themselves or their team.',
    },
    {
        rule: 'Captain fall',
        detail: 'Pin, submit, disqualify or count out the other team’s captain (the first superstar on their side, tagged (Cpt) on the results screen). Partners can be eliminated along the way, but only the captain’s fall ends it: their whole team loses.',
    },
    {
        rule: 'Table',
        detail: 'Put an opponent through a table.',
    },
    {
        rule: 'Briefcase retrieval',
        detail: 'Climb a ladder and grab the briefcase hanging above the ring (Ladder matches). In Money in the Bank, the briefcase is a world title shot.',
    },
    {
        rule: 'Cage escape',
        detail: 'Escape the steel cage, through the door or over the top.',
    },
    {
        rule: 'Last one in the ring',
        detail: 'Throw opponents over the top rope to the floor. The last superstar left in the ring wins.',
    },
    {
        rule: 'Over the top rope',
        detail: 'The only way to win a Battle Royal: throw opponents over the top rope to the floor to eliminate them. The last superstar left wins.',
    },
    {
        rule: 'Thrown through the flames',
        detail: 'Throw the opponent through the flames that surround the ring (Inferno matches).',
    },
    {
        rule: 'Buried alive',
        detail: 'Put the opponent in the grave and bury them.',
    },
    {
        rule: 'First blood',
        detail: 'Be the first to make the opponent bleed.',
    },
    {
        rule: 'Bra & Panties',
        detail: 'Strip the opponent down to her bra and panties.',
    },
    {
        rule: 'Most falls',
        detail: 'Score the most pinfalls and submissions before time runs out.',
    },
    {
        rule: '10-count',
        detail: 'Knock the opponent down so they can’t answer the referee’s 10-count.',
    },
];

/** The ways a variant can be won, alphabetically. */
function variantWinConditions(v: Variant): string[] {
    const conditions = v.captain_fall
        ? ['Captain fall']
        : v.win_condition === null
          ? ['Pinfall', 'Submission']
          : [winConditionLabels[v.win_condition] ?? v.win_condition];

    if (v.countout && !v.captain_fall) {
        conditions.push('Count-out');
    }

    return conditions.sort((a, b) => a.localeCompare(b));
}

function RuleList({
    title,
    rules,
}: {
    title: string;
    rules: Array<{ rule: string; detail: string }>;
}) {
    return (
        <Panel title={title}>
            <dl className="space-y-4 text-sm">
                {[...rules]
                    .sort((a, b) => a.rule.localeCompare(b.rule))
                    .map((r) => (
                        <div key={r.rule}>
                            <dt className="font-semibold text-ink">{r.rule}</dt>
                            <dd className="mt-0.5 text-ink-dim">{r.detail}</dd>
                        </div>
                    ))}
            </dl>
        </Panel>
    );
}

function MatchTypes({
    families,
    buriedWeeks,
    rumbleEntrants,
    specialists,
    winningOdds,
}: {
    families: Props['match_types'];
    buriedWeeks: number;
    rumbleEntrants: number;
    specialists: Props['specialists'];
    winningOdds?: Props['winning_odds'];
}) {
    return (
        <div className="space-y-6">
            <div className="grid items-start gap-6 md:grid-cols-2">
                <RuleList title="Match rules" rules={matchRules} />
                <RuleList title="Win conditions" rules={winConditions} />
            </div>
            <div className="grid items-start gap-6 md:grid-cols-2 xl:grid-cols-3">
                <Panel title="30-man Royal Rumble">
                    <ul
                        data-testid="royal-rumble-rules"
                        className="list-disc space-y-2 pl-4 text-sm text-ink"
                    >
                        <li>
                            Held only at the Royal Rumble PPV, an interbrand
                            card: {pluralize(rumbleEntrants, 'entrant')} from
                            Raw and {rumbleEntrants} from Smackdown. It’s the
                            Royal Rumble card’s main event, and you pick your
                            entrants from its Pick entrants button.
                        </li>
                        <li>
                            Superstars are thrown over the top rope; the last
                            one left in the ring wins. No rope breaks,
                            count-outs or ring outs.
                        </li>
                        <li>No titles on the line, and no Divas.</li>
                        <li data-testid="rumble-record">
                            Entry numbers are drawn when it airs. Every
                            entrant’s number, eliminations and result go on
                            their profile’s Special info.
                        </li>
                        <li>
                            The rival GM enters non-champions first. Only when
                            it has fewer than{' '}
                            {pluralize(rumbleEntrants, 'non-champion')} does it
                            add champions, those not booked elsewhere that night
                            before those who are.
                        </li>
                        <li>
                            The winner headlines that season’s WrestleMania: the
                            main event is the winner against their own brand’s
                            world champion, for the world title.
                        </li>
                    </ul>
                </Panel>
                <Panel title="Buried Alive">
                    <ul
                        data-testid="buried-alive-rules"
                        className="list-disc space-y-2 pl-4 text-sm text-ink"
                    >
                        <li>Only at No Mercy, Smackdown’s PPV.</li>
                        <li>
                            Won by burying the opponent alive. No DQs and no
                            count-outs.
                        </li>
                        <li>
                            The loser is gone for{' '}
                            <span data-testid="buried-weeks">
                                {buriedWeeks}
                            </span>{' '}
                            weeks: they can’t be booked as anything (match,
                            promo, manager or referee). The result reads “He is
                            nowhere to be seen”.
                        </li>
                        <li>
                            Their contract pauses for those weeks: it doesn’t
                            count down and costs no upkeep.
                        </li>
                        <li>
                            Being buried can’t injure the loser. The winner can
                            still get hurt.
                        </li>
                    </ul>
                </Panel>
                <Panel title="Gauntlet">
                    <ul
                        data-testid="gauntlet-rules"
                        className="list-disc space-y-2 pl-4 text-sm text-ink"
                    >
                        <li>
                            Four, five or six entrants in one match slot (4-Man,
                            5-Man or 6-Man Gauntlet), fought as one singles bout
                            fewer than the entrants. Entrants 1 and 2 open; each
                            bout’s winner faces the next entrant, and whoever
                            wins the last bout wins the Gauntlet.
                        </li>
                        <li data-testid="tornado-tag-turmoil">
                            <strong>Tornado Tag Turmoil:</strong> the same with
                            five tag teams (10 superstars): teams 1 and 2 open,
                            each bout’s winning team faces the next team, and
                            the team that wins the last of the four bouts wins
                            it. It can be a #1 Contender’s Match for a tag
                            title.
                        </li>
                        <li>
                            Each bout is a normal singles match (a tag match in
                            Tornado Tag Turmoil): pinfall, submission, DQ or
                            count-out.
                        </li>
                        <li>
                            The record counts once: the winner gets one win, and
                            everyone else one loss each. Every entrant takes a
                            flat 3 fatigue bars.
                        </li>
                        <li>
                            No titles, and the only stipulation is a #1
                            Contender’s Match: the winner (the winning team in a
                            Tornado Tag Turmoil) becomes the contender.
                        </li>
                        <li>
                            Book to Win goes bout by bout, in order: pick each
                            bout’s winner, and the next entrant steps in.
                        </li>
                        <li>
                            On the card each entrant is labelled in gold by
                            their order, from 1st Participant up.
                        </li>
                    </ul>
                </Panel>
                <Panel title="Money in the Bank">
                    <ul
                        data-testid="mitb-rules"
                        className="list-disc space-y-2 pl-4 text-sm text-ink"
                    >
                        <li>
                            A 6-man Ladder match at WrestleMania, no titles and
                            no Divas. The winner holds a briefcase: a shot at
                            their brand’s world title, good for 52 weeks or
                            until the next WrestleMania. It’s voided if the
                            holder leaves the brand.
                        </li>
                        <li>
                            <strong>Before the show:</strong> Cash in from the
                            card screen and pick where the match goes, before
                            any match or after the Main Event. It’s an extra
                            match, the only way past a card’s 6 matches (5 on a
                            PPV).
                        </li>
                        <li>
                            <strong>During a world title match:</strong> while
                            it’s the match to decide, the holder runs in and
                            joins it. The match grows by one: a singles match
                            becomes a Triple Threat, a Triple Threat a Fatal
                            4-Way.
                        </li>
                        <li>
                            <strong>After a world title match:</strong> once
                            it’s decided, you’re asked whether the holder cashes
                            in on whoever walks out champion. A title match goes
                            on straight after it.
                        </li>
                        <li>
                            The briefcase is spent either way. The holder only
                            becomes champion by winning the match. Cash-ins are
                            for the world title only for now.
                        </li>
                    </ul>
                </Panel>
            </div>
            <Panel title="Managers">
                <ul
                    data-testid="manager-rules"
                    className="list-disc space-y-2 pl-4 text-sm text-ink"
                >
                    <li>
                        Anyone on the roster can manage a w/ Manager match they
                        aren’t competing in. Every manager slot must be filled,
                        like every competitor slot: Save stays greyed out until
                        it is, and Randomize and Preset fill managers from
                        superstars not on the card.
                    </li>
                    <li>
                        A manager wins or loses with their side: a win or a loss
                        on their record, but no fatigue and no winning or losing
                        streak.
                    </li>
                    <li>
                        Results, outcome cards and Book to Win name each side’s
                        manager: “Shelton Benjamin def. Snitsky w/ Eugene”.
                    </li>
                </ul>
            </Panel>
            <WinningOddsDocs odds={winningOdds} />
            <Specialties specialists={specialists} />
            {families.map((family) => (
                <Panel
                    key={family.family}
                    className="gm-cv-panel"
                    title={
                        <span className="text-xl tracking-[0.08em]">
                            {family.label}
                            <span className="ml-2 text-ink-faint">
                                {family.variants.length}
                            </span>
                        </span>
                    }
                    bodyClassName="p-0 overflow-x-auto"
                >
                    <table className="gm-table">
                        <thead>
                            <tr>
                                <th>Variant</th>
                                <th>Sides</th>
                                <th>Fatigue</th>
                                <th className="text-right">Cost</th>
                                <th>Rules</th>
                                <th>Win condition</th>
                            </tr>
                        </thead>
                        <tbody>
                            {family.variants.map((v) => (
                                <tr key={v.id}>
                                    <td className="font-semibold">
                                        {v.variant}
                                        {!v.gm_bookable && (
                                            <span className="ml-2 font-condensed text-xs tracking-wider text-ink-faint uppercase">
                                                Not bookable
                                            </span>
                                        )}
                                    </td>
                                    <td className="gm-num whitespace-nowrap">
                                        {sidesLabel(v.sides)}
                                        <span className="ml-1.5 text-ink-dim">
                                            ({v.competitors})
                                        </span>
                                        {v.managers > 0 && (
                                            <span className="ml-1.5 text-ink-dim">
                                                +{v.managers} mgr
                                            </span>
                                        )}
                                    </td>
                                    <td>
                                        <FatigueCost bars={v.fatigue_bars} />
                                    </td>
                                    <td className="gm-num text-right">
                                        {v.cost > 0 ? formatMoney(v.cost) : '—'}
                                    </td>
                                    <td>
                                        <div className="flex flex-wrap gap-1">
                                            {variantBadges(v).map((label) => (
                                                <Badge key={label}>
                                                    {label}
                                                </Badge>
                                            ))}
                                        </div>
                                    </td>
                                    <td>
                                        <div className="flex flex-wrap gap-1">
                                            {variantWinConditions(v).map(
                                                (label) => (
                                                    <Badge key={label}>
                                                        {label}
                                                    </Badge>
                                                ),
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </Panel>
            ))}
        </div>
    );
}

type InjurySortKey = 'injury' | 'duration';

const INJURY_SORT_KEYS: readonly InjurySortKey[] = ['injury', 'duration'];

/** By duration, shortest first, unless the player sorts otherwise. */
const INJURY_DEFAULT_SORT = {
    key: 'duration',
    dir: 'asc',
} as const;

/**
 * Sort an injury list (2026-11-20): by name, or by duration (shortest
 * minimum first, then the shorter maximum, then the name).
 */
export function sortInjuries(
    rows: Injury[],
    sort: { key: InjurySortKey; dir: 'asc' | 'desc' } | null,
): Injury[] {
    const by = sort ?? INJURY_DEFAULT_SORT;
    const flip = by.dir === 'asc' ? 1 : -1;

    return [...rows].sort((a, b) => {
        const order =
            by.key === 'injury'
                ? a.label.localeCompare(b.label)
                : a.min_weeks - b.min_weeks ||
                  a.max_weeks - b.max_weeks ||
                  a.label.localeCompare(b.label);

        return order * flip;
    });
}

function InjuryTable({
    title,
    rows,
    param,
}: {
    title: string;
    rows: Injury[];
    /** The table's sort in the URL (`?minor_sort=injury:asc`). */
    param: string;
}) {
    const escalates = rows.some((r) => r.escalates_to !== null);
    const [sort, setSort] = useSortUrl<InjurySortKey>(
        INJURY_SORT_KEYS,
        param,
        INJURY_DEFAULT_SORT,
    );
    const sorted = sortInjuries(rows, sort);
    const header = (key: InjurySortKey, label: string) => (
        <th aria-sort={ariaSort(sort, key)}>
            <SortHeader
                label={label}
                active={sort?.key === key ? sort.dir : null}
                onClick={() => setSort((s) => nextSort(s, key))}
            />
        </th>
    );

    return (
        <Panel title={title} bodyClassName="p-0">
            <table className="gm-table">
                <thead>
                    <tr>
                        {header('injury', 'Injury')}
                        {header('duration', 'Duration')}
                        {escalates && <th>Escalates to</th>}
                    </tr>
                </thead>
                <tbody>
                    {sorted.map((r) => (
                        <tr key={r.label}>
                            <td className="font-semibold">{r.label}</td>
                            <td className="gm-num">
                                {r.min_weeks === r.max_weeks
                                    ? pluralize(r.min_weeks, 'week')
                                    : `${r.min_weeks}–${pluralize(r.max_weeks, 'week')}`}
                            </td>
                            {escalates && (
                                <td className="text-ink-dim">
                                    {r.escalates_to ?? '—'}
                                </td>
                            )}
                        </tr>
                    ))}
                </tbody>
            </table>
        </Panel>
    );
}

function ZoneMeter({ at, config }: { at: number; config: FatigueConfig }) {
    return (
        <span className="mr-3 inline-block align-middle">
            <FatigueMeter fatigue={at} config={config} size="md" />
        </span>
    );
}

function Injuries({ injuries, fatigue }: Pick<Props, 'injuries' | 'fatigue'>) {
    const percent = (n: number) => `${Math.round(n * 100)}%`;
    const meterConfig = {
        bar_size: fatigue.bar_size,
        safe_max: fatigue.safe_max,
        serious_at: fatigue.serious_at,
        max: fatigue.max,
    };

    return (
        <div className="space-y-6">
            <Panel title="Fatigue zones">
                <ul className="space-y-3 text-sm text-ink">
                    <li>
                        Fatigue runs from 0% to {fatigue.max}%, shown as bars of{' '}
                        {fatigue.bar_size}%. Each match type adds its fatigue
                        cost. At the end of every week, everyone recovers{' '}
                        {pluralize(fatigue.rest_recovery_bars, 'bar')}, whether
                        they wrestled or not, and never drops below 0%. A
                        successful Inactive Superstar promo adds 2 more for its
                        target; its picker shows the superstar’s fatigue.
                    </li>
                    <li>
                        Injuries are decided by the fatigue a superstar ends a
                        match (or a tiring promo) on: fatigue going in plus the
                        match’s cost, before it’s capped at {fatigue.max}%.
                    </li>
                    <li>
                        <ZoneMeter config={meterConfig} at={fatigue.safe_max} />
                        <span className="font-semibold text-gm-orange">
                            Ends at 0–{fatigue.safe_max}%
                        </span>
                        : no injury.
                    </li>
                    <li>
                        <ZoneMeter config={meterConfig} at={fatigue.max} />
                        <span className="font-semibold text-zone-minor">
                            Ends at {fatigue.safe_max + fatigue.bar_size}–
                            {fatigue.max}%
                        </span>
                        : always an injury, {percent(1 - fatigue.serious_share)}{' '}
                        minor and {percent(fatigue.serious_share)} serious.
                    </li>
                    <li>
                        <ZoneMeter config={meterConfig} at={fatigue.max} />
                        <span className="font-semibold text-zone-serious">
                            Would end over {fatigue.max}%
                        </span>{' '}
                        (e.g. {fatigue.safe_max}% going into a 4-bar match):
                        always a serious injury. The results show all bars full
                        with the real total, like “110% Injury”.
                    </li>
                    <li>
                        On the results, a seriously injured superstar shows the
                        injury instead of their after-recovery fatigue, e.g.
                        “Serious Injury: Torn ACL!”. A minor injury still
                        recovers as usual, with “Minor Injury: …!” beside it.
                    </li>
                    <li>
                        A minor-injured superstar who competes has a{' '}
                        {percent(fatigue.escalation_chance)} chance of the
                        injury becoming serious. Seriously injured superstars
                        can’t compete or manage.
                    </li>
                </ul>
            </Panel>
            <div className="grid gap-6 lg:grid-cols-2">
                <InjuryTable
                    title={`Minor injuries · ${injuries.minor.length}`}
                    rows={injuries.minor}
                    param="minor_sort"
                />
                <InjuryTable
                    title={`Serious injuries · ${injuries.serious.length}`}
                    rows={injuries.serious}
                    param="serious_sort"
                />
            </div>
        </div>
    );
}

/**
 * How a simulated match picks its winner (house rule, 2026-11-21): equal
 * shares plus percentage points, shown on every outcome card.
 */
function WinningOddsDocs({ odds }: { odds?: Props['winning_odds'] }) {
    if (!odds) {
        return null;
    }

    const streaks = Object.entries(odds.streaks)
        .map(([wins, points]) => `${wins}+ wins in a row +${points}%`)
        .join(', ');

    return (
        <Panel title="Winning odds">
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink-dim marker:text-ink-faint">
                <li>
                    Every side starts with an equal share: 50% each in a one on
                    one, a third each in a Triple Threat.
                </li>
                <li>
                    Each modifier is percentage points. A side’s own points add
                    to its share and come off the other sides, split evenly, so
                    a specialist in a one on one has 60% to 40%, and two
                    specialists cancel out at 50% each.
                </li>
                <li>
                    The match is a competitor’s specialty: +{odds.specialty}%
                    for the side, once.
                </li>
                <li>The side’s best win streak: {streaks}.</li>
                <li>
                    An Interview Space that aired for a competitor earlier that
                    week: +{odds.interview_space}% if it succeeded, −
                    {odds.interview_space}% if it failed. Nothing if they don’t
                    compete that week.
                </li>
                <li>
                    Each competitor with a minor injury: {odds.minor_injury}%.
                </li>
                <li>
                    A side with a manager in its corner (a w/ Manager match): +
                    {odds.manager}%. When both sides have one, they cancel out.
                </li>
                <li>
                    Two or more members of an active faction (a tag team or a
                    stable) teaming on one side: +{odds.faction}%, once per
                    side. Members on opposite sides don’t count.
                </li>
                <li>
                    Weight class, only when one side clearly outweighs the rest:
                    every side is a single class, one side alone is the
                    heaviest, and the other sides are either all the same class
                    or all different classes. Only that heaviest side gets +
                    {odds.weight_class_step}% for every class it is above the
                    lightest side (Featherweight, Cruiserweight, Light
                    Heavyweight, Heavyweight, Super Heavyweight, Ultra
                    Heavyweight). A Heavyweight against three Cruiserweights is
                    +{odds.weight_class_step * 2}%; against two Cruiserweights
                    and a Light Heavyweight, or with two Super Heavyweights at
                    the top, nobody gets it. An Ultra Heavyweight against a
                    Featherweight is +{odds.weight_class_step * 5}%.
                </li>
                <li>No side drops below {odds.min_chance}%.</li>
                <li>
                    Every outcome card and Book to Win card shows each side’s
                    chance as a bar; Why these odds? opens the breakdown. Book
                    to Win ignores the odds.
                </li>
            </ul>
        </Panel>
    );
}

function Specialties({ specialists }: Pick<Props, 'specialists'>) {
    return (
        <Panel title="Match specialties" bodyClassName="p-0">
            <p className="border-b border-white/6 px-4 py-3 text-sm text-ink-dim">
                A specialist’s side gets a winning odds bonus in every variant
                of their specialty’s match type (see Winning odds). If both
                sides have the specialty, the bonuses cancel out. Money in the
                Bank counts as a Ladder match.
            </p>
            <table className="gm-table">
                <thead>
                    <tr>
                        <th>Superstar</th>
                        <th>Specialties</th>
                    </tr>
                </thead>
                <tbody>
                    {specialists.map((w) => (
                        <tr key={w.name}>
                            <td className="font-semibold">
                                <WrestlerName wrestler={w} />
                            </td>
                            <td>
                                <div className="flex flex-wrap gap-1">
                                    {w.specialties.map((s) => (
                                        <SpecialtyBadge key={s} family={s} />
                                    ))}
                                </div>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </Panel>
    );
}

function Stipulations({
    stipulations,
    rematch,
}: Pick<Props, 'stipulations'> & { rematch?: Props['rematch_clause'] }) {
    return (
        <div className="space-y-6">
            <p className="max-w-3xl text-sm text-ink-dim">
                A stipulation is an optional clause on a match. Max one per
                match, and none in a Gauntlet. A contender who wins by DQ or
                count-out counts as losing to the champion(s).
            </p>
            <div className="grid gap-6 lg:grid-cols-3">
                {stipulations.map((s) => (
                    <Panel key={s.value} title={s.label}>
                        <ul className="list-disc space-y-2 pl-4 text-sm text-ink">
                            {stipulationRules[s.value].map((rule) => (
                                <li key={rule}>{rule}</li>
                            ))}
                        </ul>
                    </Panel>
                ))}
            </div>
            {rematch && (
                <Panel title="Rematch Clause (Active Effect)">
                    <ul className="list-disc space-y-2 pl-4 text-sm text-ink">
                        <li>
                            Not a stipulation: it shows under Active Effects and
                            never stops a card from airing.
                        </li>
                        <li>
                            When a title changes hands in a match (a Winner
                            Takes All and a Money in the Bank cash-in too), the
                            former champion(s) are owed a rematch against the
                            new champion(s) within{' '}
                            {pluralize(rematch.weeks, 'week')}. A title awarded
                            while vacant gives none.
                        </li>
                        <li>
                            Any title match for that title with the former
                            champion(s) on one side and the new champion(s) on
                            the other settles it, whoever wins: 1 vs 1 for a
                            singles title, 2 vs 2 for a tag title, managers
                            allowed. A Triple Threat doesn’t count.
                        </li>
                        <li>
                            It ends early if a former champion leaves the brand,
                            anyone in it is seriously injured, or the title
                            changes hands again or is vacated. A waiting #1
                            contender still comes first.
                        </li>
                        <li>
                            The rival GM books its rematches on its own: on each
                            of the{' '}
                            {pluralize(rematch.rival_chances.length, 'week')}{' '}
                            after, it rolls{' '}
                            {rematch.rival_chances
                                .map((c) => `${c}%`)
                                .join(', ')}{' '}
                            in turn, if everyone can be booked.
                        </li>
                    </ul>
                </Panel>
            )}
        </div>
    );
}

function promoAmount(p: Promo): string {
    if (p.variable_amount) {
        return '+ variable';
    }

    if (p.amount === 0) {
        return '$0';
    }

    return `${p.amount > 0 ? '+' : '−'}${formatMoney(Math.abs(p.amount))}`;
}

function Promos({ promos }: Pick<Props, 'promos'>) {
    return (
        <div className="space-y-6">
            <div className="grid items-start gap-6 md:grid-cols-2">
                <Panel title="How promos work">
                    <ul className="list-disc space-y-2 pl-4 text-sm text-ink">
                        <li>
                            Weekly shows have {promos.slots} promo slots. PPVs
                            have none.
                        </li>
                        <li>
                            Each promo rolls against its success probability.
                            The cost is paid whether it works or not. Every
                            promo succeeds except Interview Space, Interference,
                            Slander, Call-out and Merchandise Sponsorship.
                        </li>
                        <li>
                            Advertising always pays a flat{' '}
                            {formatMoney(promos.advertising ?? 200000)} the week
                            it airs.
                        </li>
                        <li data-testid="merchandise-tiers">
                            Merchandise Sponsorship is a free gamble. When it
                            airs it draws a success chance (
                            {promos.merchandise_chances
                                .map((c) => `${Math.round(c * 100)}%`)
                                .join(', ')}
                            ) and, separately, a payout (
                            {promos.merchandise_payouts
                                .map((a) => formatMoney(a))
                                .join(', ')}
                            ), each with equal odds. A success pays the payout;
                            a failure pays nothing.
                        </li>
                        {promos.interference_payout && (
                            <li>
                                On top of its cost, a successful Interference
                                earns{' '}
                                {formatMoney(
                                    promos.interference_payout.success,
                                )}
                                ; a failed or backfired one costs{' '}
                                {formatMoney(
                                    Math.abs(
                                        promos.interference_payout.failure,
                                    ),
                                )}{' '}
                                more.
                            </li>
                        )}
                        <li>
                            Call-out: pick a rivalry, the rival who does the
                            talking, and whether they play it as a face or a
                            heel. A success adds {promos.call_out_heat ?? 10}{' '}
                            heat and keeps the week from going quiet. The
                            superstar emails you how it went.
                        </li>
                        <li>
                            Two rival Divas in a Diva Bikini Contest keep their
                            rivalry going, like Continue Rivalry.
                        </li>
                        <li>
                            A failed Interview Space for someone not booked on
                            the card gets crashed: a random healthy male
                            superstar from the same brand decks them. If neither
                            is in a rivalry yet, that starts one.
                        </li>
                        <li>
                            Promos nobody on your roster can do are greyed out
                            on the card screen.
                        </li>
                        <li>
                            A superstar can be in only one of each promo per
                            card: with two Interview Spaces or two Diva Bikini
                            Contests, anyone already in the other one is greyed
                            out (“In Promo 1”). Different promos are fine.
                        </li>
                        <li>
                            Continue Rivalry picks one of your brand’s rivalries
                            from a single list, like “Jeff Hardy vs. Rob Van
                            Dam”. It always succeeds, and both rivals take 1
                            fatigue bar, but it never injures them. Rivalries
                            are always one on one and named alphabetically, here
                            and on the Rivalry page.
                        </li>
                        <li>
                            Speed-up Injury Process sends an injured superstar
                            (minor or serious) for extra treatment. It works 80%
                            of the time: a minor injury heals outright, a
                            serious one is 5 weeks shorter. If it fails, the
                            injury is still 2 weeks shorter. It never cuts past
                            next week, and titles already vacated stay vacated.
                        </li>
                        {promos.rivalry_heat && (
                            <li data-testid="rivalry-heat">
                                Rivalries also start when the same two
                                superstars meet{' '}
                                {pluralize(
                                    promos.rivalry_heat.auto_create_meetings,
                                    'time',
                                )}{' '}
                                within{' '}
                                {pluralize(
                                    promos.rivalry_heat
                                        .auto_create_window_weeks,
                                    'week',
                                )}{' '}
                                in matches where every side is one superstar.
                                Heat runs 0 to {promos.rivalry_heat.max_heat}{' '}
                                and is settled once a week, after the shows:
                                <ul className="mt-1.5 list-[circle] space-y-1 pl-5">
                                    <li>
                                        A new rivalry starts at{' '}
                                        {promos.rivalry_heat.start_heat}; the
                                        week it starts doesn’t change it.
                                    </li>
                                    <li>
                                        A week the rivals share a match adds{' '}
                                        {promos.rivalry_heat.heat_per_meeting},
                                        and a PPV they share a match at adds{' '}
                                        {
                                            promos.rivalry_heat
                                                .heat_per_ppv_meeting
                                        }
                                        . Opponents or partners, winning or
                                        losing: being in the same match counts.
                                        So does a rival who manages either side
                                        of a match the other is in, or is its
                                        Special Referee.
                                    </li>
                                    <li>
                                        A week without one, but with a Continue
                                        Rivalry promo for it, holds the heat: no
                                        more, no less.
                                    </li>
                                    <li>
                                        Any other week loses{' '}
                                        {promos.rivalry_heat.idle_decay}. At 0
                                        or below the rivalry is over.
                                    </li>
                                    <li>
                                        At{' '}
                                        {
                                            promos.rivalry_heat
                                                .heating_up_threshold
                                        }{' '}
                                        it’s heating up. A rivalry that reaches{' '}
                                        {promos.rivalry_heat.max_heat} has
                                        peaked: it ends the following week, with
                                        a headline.
                                    </li>
                                    <li>
                                        A rival who runs in and costs the other
                                        the match (a Rival Interference finish)
                                        adds{' '}
                                        {promos.rivalry_heat
                                            .heat_per_interference ?? 10}
                                        .
                                    </li>
                                    <li>
                                        On the Rivalries page the heat bar is
                                        yellow while it builds, orange from{' '}
                                        {promos.rivalry_heat.heat_colors?.[0] ??
                                            50}{' '}
                                        and red from{' '}
                                        {promos.rivalry_heat.heat_colors?.[1] ??
                                            80}
                                        . Each rivalry’s row opens to list every
                                        match the rivals were in together, with
                                        its week (and PPV) and result.
                                    </li>
                                </ul>
                                The Rivalry page lists all of this.
                            </li>
                        )}
                        <li>
                            Save promo greys out once the promo is saved, and
                            lights up again when you change something, with
                            Unsaved changes beside it. Discard puts the promo
                            back to what’s saved.
                        </li>
                        <li>
                            Interference and Slander always make the neutral
                            news headline, success or fail, unless it’s a PPV
                            week: then the PPV’s main event takes it.
                        </li>
                        <li>
                            Don’t overuse them: each one backfires automatically
                            on its {`${promos.overuse.max_uses + 1}th`} use
                            within{' '}
                            {pluralize(promos.overuse.window_weeks, 'week')}{' '}
                            (that week and the {promos.overuse.window_weeks - 1}{' '}
                            before it). The first {promos.overuse.max_uses} roll
                            their normal chance. Every use counts, two on one
                            card included, and each promo keeps its own count:
                            Slanders don’t add to Interferences.
                        </li>
                    </ul>
                </Panel>
                <Panel title="When promos air">
                    <ul className="list-disc space-y-2 pl-4 text-sm text-ink">
                        <li>
                            Each promo airs before a match you pick: Before
                            match 1 through Before main event. The default is
                            Before main event.
                        </li>
                        <li>
                            Two promos can’t air back to back: each spot holds
                            one promo. Once a promo is saved in a spot, the
                            other promo slot shows that spot crossed out, and a
                            new promo defaults to the latest spot still free.
                        </li>
                        <li>
                            Promos with a fatigue cost tire every superstar in
                            them right there, success or fail, so that fatigue
                            counts going into their later matches: Interference
                            and Start a Rivalry 2 bars, Diva Bikini Contest 2
                            bars (both Divas), Continue Rivalry 1 bar (both
                            rivals).
                        </li>
                        <li>
                            Promo fatigue rolls injuries like a match, on the
                            fatigue it leaves them on: 80–100% is always an
                            injury, over 100% always a serious one. Continue
                            Rivalry is the exception: it tires the rivals but
                            never injures them.
                        </li>
                        <li>
                            A Title Match Hype whose title match is gone by air
                            time fizzles. Its cost is still paid.
                        </li>
                    </ul>
                </Panel>
            </div>
            <Panel title="Promo list" bodyClassName="p-0 overflow-x-auto">
                <table className="gm-table text-sm">
                    <thead>
                        <tr>
                            <th>Promo</th>
                            <th>Cost / profit</th>
                            <th>Success probability</th>
                            <th>Fatigue</th>
                            <th>Needs</th>
                            <th>Effect</th>
                        </tr>
                    </thead>
                    <tbody>
                        {promos.types.map((p) => (
                            <tr key={p.key} data-testid={`promo-${p.key}`}>
                                <td className="font-semibold whitespace-nowrap">
                                    {p.name}
                                </td>
                                <td
                                    className={cn(
                                        'gm-num whitespace-nowrap',
                                        (p.amount > 0 || p.variable_amount) &&
                                            'text-zone-safe',
                                    )}
                                >
                                    {promoAmount(p)}
                                </td>
                                <td className="gm-num">{successLabel(p)}</td>
                                <td>
                                    {p.recovery_bars > 0 ? (
                                        <FatigueCost
                                            bars={p.recovery_bars}
                                            recovers
                                        />
                                    ) : p.fatigue_bars > 0 ? (
                                        <FatigueCost bars={p.fatigue_bars} />
                                    ) : (
                                        <span className="text-ink-faint">
                                            None
                                        </span>
                                    )}
                                </td>
                                <td className="text-ink-dim">
                                    {p.requirement}
                                </td>
                                <td className="text-ink-dim">{p.effect}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </Panel>
        </div>
    );
}

const cardLabel: Record<NewsEvent['card'], string> = {
    brand: 'Raw / Smackdown',
    wwe: 'WWE',
    either: 'Raw / Smackdown or WWE',
};

type NewsSortKey = 'event' | 'priority';

const NEWS_SORT_KEYS: readonly NewsSortKey[] = ['event', 'priority'];

/** Biggest news first (house rule, 2026-11-21). */
const NEWS_DEFAULT_SORT = {
    key: 'priority',
    dir: 'desc',
} as const;

const NEWS_CARDS = ['all', 'brand', 'wwe', 'either'] as const;

type NewsCardFilter = (typeof NEWS_CARDS)[number];

/**
 * The News events, by priority or name, filtered by category and card
 * (house rule, 2026-11-21). Ties sort by name.
 */
export function sortNewsEvents(
    events: NewsEvent[],
    sort: { key: NewsSortKey; dir: 'asc' | 'desc' } | null,
): NewsEvent[] {
    const by = sort ?? NEWS_DEFAULT_SORT;
    const flip = by.dir === 'asc' ? 1 : -1;
    const byName = (a: NewsEvent, b: NewsEvent) =>
        a.label.localeCompare(b.label);

    return [...events].sort((a, b) =>
        by.key === 'priority'
            ? (a.priority - b.priority) * flip || byName(a, b)
            : byName(a, b) * flip,
    );
}

function NewsEventsTable({
    events,
    groups,
}: {
    events: NewsEvent[];
    groups: string[];
}) {
    const [sort, setSort] = useSortUrl<NewsSortKey>(
        NEWS_SORT_KEYS,
        'news_sort',
        NEWS_DEFAULT_SORT,
    );
    const [group, setGroup] = useUrlParam('news_category', 'all');
    const [card, setCard] = useUrlParam('news_card', 'all');
    const cardFilter = (NEWS_CARDS as readonly string[]).includes(card)
        ? (card as NewsCardFilter)
        : 'all';
    const inGroup = events.filter((e) => group === 'all' || e.group === group);
    const shown = sortNewsEvents(
        inGroup.filter((e) => cardFilter === 'all' || e.card === cardFilter),
        sort,
    );
    const header = (key: NewsSortKey, label: string, right = false) => (
        <th
            aria-sort={ariaSort(sort, key)}
            className={cn(right && 'text-right')}
        >
            <SortHeader
                label={label}
                right={right}
                active={sort?.key === key ? sort.dir : null}
                onClick={() =>
                    // Priority opens on the biggest news first.
                    setSort((s) =>
                        s?.key !== key && key === 'priority'
                            ? {
                                  key,
                                  dir: 'desc',
                              }
                            : nextSort(s, key),
                    )
                }
            />
        </th>
    );

    return (
        <Panel title="News events" bodyClassName="p-0 overflow-x-auto">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-white/6 px-4 py-3">
                <label className="flex items-center gap-2">
                    <span className="gm-label">Category</span>
                    <select
                        className="gm-input py-1 text-sm"
                        value={groups.includes(group) ? group : 'all'}
                        onChange={(e) => setGroup(e.target.value)}
                    >
                        <option value="all">
                            All categories ({events.length})
                        </option>
                        {groups.map((g) => (
                            <option key={g} value={g}>
                                {g} (
                                {events.filter((e) => e.group === g).length})
                            </option>
                        ))}
                    </select>
                </label>
                <FilterGroup
                    label="Card"
                    options={NEWS_CARDS.map((c) => ({
                        value: c,
                        label: `${c === 'all' ? 'Any card' : cardLabel[c]} (${
                            c === 'all'
                                ? inGroup.length
                                : inGroup.filter((e) => e.card === c).length
                        })`,
                    }))}
                    value={cardFilter}
                    onChange={setCard}
                />
            </div>
            <p className="px-4 pt-3 text-sm text-ink-dim">
                Priority is the weight an event carries when the week’s
                headlines and stories are drawn, and which news wins when two
                cover the same match. Higher is bigger news.
            </p>
            <table className="gm-table text-sm" aria-label="News events">
                <thead>
                    <tr>
                        {header('event', 'Event')}
                        <th>Category</th>
                        <th>Card</th>
                        {header('priority', 'Priority', true)}
                        <th>Plays as</th>
                        <th>Headline and summary</th>
                    </tr>
                </thead>
                <tbody>
                    {shown.length === 0 && (
                        <tr>
                            <td
                                colSpan={6}
                                className="text-center text-ink-dim"
                            >
                                No news events match these filters.
                            </td>
                        </tr>
                    )}
                    {shown.map((e) => (
                        <tr
                            key={e.type}
                            data-testid={`news-event-${e.type}`}
                            className={cn(!e.active && 'opacity-60')}
                        >
                            <td className="font-semibold whitespace-nowrap">
                                {e.label}
                                {!e.active && (
                                    <div className="mt-1">
                                        <Badge>Not in play yet</Badge>
                                    </div>
                                )}
                            </td>
                            <td className="whitespace-nowrap text-ink-dim">
                                {e.group}
                            </td>
                            <td className="whitespace-nowrap text-ink-dim">
                                {cardLabel[e.card]}
                            </td>
                            <td
                                className="min-w-24 text-right"
                                data-testid={`news-priority-${e.type}`}
                            >
                                <span className="gm-num text-ink">
                                    {e.priority}
                                </span>
                                {e.priority_note && (
                                    <div className="mt-1 text-left text-xs text-ink-faint">
                                        {e.priority_note}
                                    </div>
                                )}
                            </td>
                            <td className="min-w-48 text-ink-dim">{e.tier}</td>
                            <td className="min-w-80">
                                <div className="text-ink">
                                    <Template text={e.headline} />
                                </div>
                                <div className="mt-1 whitespace-pre-line text-ink-dim">
                                    <Template text={e.summary} />
                                </div>
                                {(e.summary_variants ?? []).length > 0 && (
                                    <details
                                        className="mt-2"
                                        data-testid={`news-variants-${e.type}`}
                                    >
                                        <summary className="cursor-pointer text-xs text-ink-faint hover:text-ink">
                                            {e.summary_variants!.length} other
                                            summaries
                                        </summary>
                                        <ul className="mt-2 space-y-2">
                                            {e.summary_variants!.map((v) => (
                                                <li key={v.variant}>
                                                    <div className="gm-label">
                                                        {v.variant}
                                                    </div>
                                                    <div className="whitespace-pre-line text-ink-dim">
                                                        <Template
                                                            text={v.summary}
                                                        />
                                                    </div>
                                                </li>
                                            ))}
                                        </ul>
                                    </details>
                                )}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </Panel>
    );
}

/** Counts read as N and M ("N-match winning streak"); the rest as words. */
function placeholderLabel(name: string): string {
    return name.length === 1 ? name.toUpperCase() : name.replaceAll('_', ' ');
}

/** A news template with its `{placeholders}` picked out. */
function Template({ text }: { text: string }) {
    return (
        <>
            {text.split(/(\{\w+\})/).map((part, i) =>
                /^\{\w+\}$/.test(part) ? (
                    <span
                        key={i}
                        data-testid="template-placeholder"
                        className="font-semibold text-gold-hot"
                    >
                        {placeholderLabel(part.slice(1, -1))}
                    </span>
                ) : (
                    part
                ),
            )}
        </>
    );
}

/**
 * Every situation of a story catalog with all its versions, one collapsible
 * group each.
 */
function StoryCatalogPanel({
    title,
    intro,
    groups,
    testIdPrefix,
}: {
    title: string;
    intro: React.ReactNode;
    groups: StoryGroup[];
    testIdPrefix: string;
}) {
    return (
        <Panel title={title} bodyClassName="p-0">
            <div className="space-y-2 border-b border-white/6 px-4 py-3 text-sm text-ink-dim">
                {intro}
            </div>
            <div className="divide-y divide-white/6">
                {groups.map((group) => (
                    <details
                        key={group.key}
                        data-testid={`${testIdPrefix}-${group.key}`}
                        className="group px-4 py-3"
                    >
                        <summary className="cursor-pointer font-semibold text-ink">
                            {group.name}
                            <span className="ml-2 text-sm font-normal text-ink-dim">
                                {group.situations.length} situations
                            </span>
                        </summary>
                        <div className="mt-3 space-y-4">
                            {group.situations.map((s) => (
                                <div key={s.situation}>
                                    <div className="gm-label mb-1">
                                        {s.label} ({s.variants.length})
                                    </div>
                                    <ul className="space-y-2 text-sm">
                                        {s.variants.map((v, i) => (
                                            <li key={i}>
                                                {v.headline && (
                                                    <div className="text-ink">
                                                        <Template
                                                            text={v.headline}
                                                        />
                                                    </div>
                                                )}
                                                {v.summary && (
                                                    <div className="whitespace-pre-line text-ink-dim">
                                                        <Template
                                                            text={v.summary}
                                                        />
                                                    </div>
                                                )}
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            ))}
                        </div>
                    </details>
                ))}
            </div>
        </Panel>
    );
}

function PromoStoriesPanel({ promoStories }: { promoStories: StoryGroup[] }) {
    return (
        <StoryCatalogPanel
            title="Promo stories"
            testIdPrefix="promo-stories"
            groups={promoStories}
            intro={
                <>
                    <p>
                        Every promo writes its own story once the show has
                        aired, based on what happened around it: how the
                        superstar’s match went, how the hyped main event or
                        title match ended, or the superstar’s form.
                    </p>
                    <p>
                        Each situation has at least 4 versions, and one is
                        picked with equal odds. Extras join the pool when they
                        fit (a streak, a long wait for a title shot, holding a
                        title).
                    </p>
                </>
            }
        />
    );
}

function QuietWeekStoriesPanel({
    quietStories,
}: {
    quietStories: StoryGroup[];
}) {
    return (
        <StoryCatalogPanel
            title="Quiet-week stories"
            testIdPrefix="quiet-stories"
            groups={quietStories}
            intro={
                <>
                    <p>
                        The News page is never empty. When a week airs, any card
                        its news left empty gets a quiet-week story, written
                        then, so an old week still shows that week’s champions,
                        budget and injuries.
                    </p>
                    <ul className="list-disc space-y-1 pl-4">
                        <li>
                            WWE headline: tickets on sale for whatever airs
                            next, the PPV by name or, with no PPV next, both
                            weekly shows (Raw and Smackdown), each with its
                            date.
                        </li>
                        <li>
                            Brand headline: the brand’s top champion (world,
                            then second tier, tag, special) spent the week with
                            the fans in a city, or with no champions the roster
                            hung out at WWE HQ. Then a line on the budget, a
                            warning at $500,000 or less.
                        </li>
                        <li>
                            Brand stories: a random superstar’s last match, then
                            the locker room (Unsatisfied or Upset superstars,
                            else contracts about to run out) or, with nothing to
                            report there, the injury report for the last 6
                            months, with booking advice if anyone got hurt.
                        </li>
                        <li>
                            Season 1, week 1 never starts on filler: Vince
                            McMahon’s Welcome to Smackdown vs Raw is the WWE
                            headline.
                        </li>
                    </ul>
                    <p>
                        Quiet-week stories rank lowest and never take a slot
                        from real news. One version is picked with equal odds.
                    </p>
                </>
            }
        />
    );
}

function NewsAndEmail({
    news,
    emails,
    promoStories,
    quietStories,
}: Pick<Props, 'news' | 'emails'> & {
    promoStories: StoryGroup[];
    quietStories: StoryGroup[];
}) {
    return (
        <div className="space-y-6">
            <div className="grid items-start gap-6 md:grid-cols-2">
                <Panel title="How the news works">
                    <ul className="list-disc space-y-2 pl-4 text-sm text-ink">
                        <li>
                            The News page is a weekly report: what happened,
                            why, and what’s coming next.
                        </li>
                        <li>
                            Everything newsworthy in a week goes into one pool:
                            match results, titles, stipulations, promos,
                            rivalries, signings, contracts, injuries and
                            upcoming PPVs.
                        </li>
                        <li>
                            Headlines and stories are drawn from the pool at
                            random. Bigger news is more likely to be picked, and
                            a week always lays out the same way.
                        </li>
                        <li>
                            A plain match result gives way to bigger news from
                            the same match, like a title change or a snapped
                            streak.
                        </li>
                        <li>
                            Match results rank by size, in this order: a PPV
                            match, then a title match, then the main event, then
                            a gimmick match (anything but a plain singles, tag,
                            6-man tag or handicap match; Table tag matches count
                            as gimmicks). A win by DQ or count-out ranks a
                            little lower.
                        </li>
                    </ul>
                </Panel>
                <Panel title="The page">
                    <ul className="list-disc space-y-2 pl-4 text-sm text-ink">
                        <li>
                            Three headlines: Raw, WWE and Smackdown. Each
                            brand’s card only shows that brand’s news. The WWE
                            card shows cross-brand news, PPV news included.
                        </li>
                        <li>
                            Headlines are short, six words at most (“New record
                            for the Cruiserweight title!”). The summary under
                            each one tells the full story. Story cards start
                            with the summary hidden: open one with its arrow.
                        </li>
                        <li>
                            The WWE headline, in order: in a PPV week, the PPV’s
                            main event (who won, any title on the line, and the
                            gimmick, e.g. “Backlash: John Cena wins the gold!”),
                            or the Royal Rumble winner. The week before a PPV,
                            the PPV itself (“Backlash is 1 week away”). Then a
                            Slander or Interference result. Then other
                            cross-brand news (trades, defections, the
                            WrestleMania season draft…). The week’s biggest
                            crowd (see Fan attendance) is the last resort, when
                            there’s nothing else. Last, tickets on sale for
                            whatever airs next.
                        </li>
                        <li>
                            {news.stories_per_brand} stories per brand under the
                            headlines. A title change always takes its brand’s
                            headline. A plain match result is the last thing a
                            card shows: a brand with no headline-sized news gets
                            another of its stories as the headline, and only
                            with nothing else does its biggest match lead (by
                            the order above). Match results only fill the story
                            cards other news leaves empty.
                        </li>
                        <li>
                            Every card shows its headline and a short summary of
                            why it happened. Click a story to read all of it.
                        </li>
                        <li>
                            Raw and Smackdown each have a ticker of match
                            results only: a line for every match on the brand’s
                            weekly show (in a week the brand is on a PPV, its
                            weekly show from the week before, since the PPV
                            fills the headlines and stories). Older and Newer
                            (or ← / →) step through every week played, quiet
                            weeks included.
                        </li>
                        <li>
                            Only weeks that have fully aired are listed. News
                            from the week you’re booking or airing (a signing, a
                            trade) shows up once that whole week is over.
                        </li>
                    </ul>
                </Panel>
            </div>

            {news.stories && news.stories.length > 0 && (
                <Panel
                    title="Conditional stories"
                    bodyClassName="p-0 overflow-x-auto"
                >
                    <p className="px-4 pt-3 text-sm text-ink-dim">
                        Things that happen in a simulated match because of who’s
                        in it (never on Book to Win). Hornswoggle, Undertaker
                        and Kane must be on that brand, not seriously injured or
                        sitting out, and not in the match. The stories that
                        decide a result never end it by DQ (the referee was down
                        or distracted) and stay out of the Royal Rumble,
                        Elimination Chamber, Steel Cage and Hell in a Cell. The
                        story is added to the match’s news, and a pop-up
                        explains it on the live results screen. When a decision
                        brings several (Simulate all, say), they share one
                        pop-up, “Story 1 of 3”: Got it moves to the next one,
                        Previous and Next step back over the stories already
                        shown, and Got it on the last closes it before the
                        week’s fatigue report opens.
                    </p>
                    <table
                        className="gm-table text-sm"
                        aria-label="Conditional stories"
                    >
                        <thead>
                            <tr>
                                <th>Story</th>
                                <th>Who</th>
                                <th>When</th>
                                <th>Chances</th>
                                <th>Cooldown</th>
                                <th>Result</th>
                            </tr>
                        </thead>
                        <tbody>
                            {news.stories.map((s) => (
                                <tr key={s.story}>
                                    <td className="font-semibold whitespace-nowrap">
                                        {s.story}
                                    </td>
                                    <td>{s.who}</td>
                                    <td>{s.when}</td>
                                    <td>{s.chances}</td>
                                    <td>{s.cooldown}</td>
                                    <td className="whitespace-nowrap">
                                        {s.changes_result
                                            ? 'Can change it'
                                            : 'Story only'}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </Panel>
            )}

            <NewsEventsTable events={news.events} groups={news.groups} />

            <PromoStoriesPanel promoStories={promoStories} />

            <QuietWeekStoriesPanel quietStories={quietStories} />

            <Panel title="Emails" bodyClassName="p-0 overflow-x-auto">
                <p className="border-b border-white/6 px-4 py-3 text-sm text-ink-dim">
                    Your inbox holds private notices for your brand only. Most
                    come from your announcer; the rest come from the rival GM,
                    Vince McMahon, the Trainer or the superstars themselves.
                </p>
                <table className="gm-table text-sm">
                    <thead>
                        <tr>
                            <th>Email</th>
                            <th>From</th>
                            <th>When</th>
                        </tr>
                    </thead>
                    <tbody>
                        {emails.map((m) => (
                            <tr key={m.email} data-testid="email-row">
                                <td className="font-semibold whitespace-nowrap">
                                    {m.email}
                                </td>
                                <td className="whitespace-nowrap text-ink-dim">
                                    {m.from}
                                </td>
                                <td className="text-ink-dim">
                                    {m.when}
                                    {(m.bodies ?? []).length > 0 && (
                                        <details
                                            className="mt-2"
                                            data-testid="email-bodies"
                                        >
                                            <summary className="cursor-pointer text-xs text-ink-faint hover:text-ink">
                                                Read the emails (
                                                {m.bodies!.reduce(
                                                    (n, b) =>
                                                        n + b.texts.length,
                                                    0,
                                                )}{' '}
                                                versions)
                                            </summary>
                                            <div className="mt-2 space-y-3">
                                                {m.bodies!.map((b) => (
                                                    <div key={b.label}>
                                                        <div className="gm-label mb-1">
                                                            {b.label} (
                                                            {b.texts.length})
                                                        </div>
                                                        <ul className="space-y-2">
                                                            {b.texts.map(
                                                                (t, i) => (
                                                                    <li
                                                                        key={i}
                                                                        className="border-l-2 border-white/10 pl-3 whitespace-pre-line"
                                                                    >
                                                                        <Template
                                                                            text={
                                                                                t
                                                                            }
                                                                        />
                                                                    </li>
                                                                ),
                                                            )}
                                                        </ul>
                                                    </div>
                                                ))}
                                            </div>
                                        </details>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </Panel>
        </div>
    );
}

const scopeLabel: Record<string, string> = {
    raw: 'Raw',
    smackdown: 'Smackdown',
    shared: 'Raw & Smackdown',
};

const pct = (n: number) => `${Math.round(n * 100)}%`;
const monthsLabel = (weeks: number) =>
    ContractLengthLabels[weeks as ContractLength] ?? pluralize(weeks, 'week');

function MoraleDocs({ morale }: Pick<Props, 'morale'>) {
    const t = morale.thresholds;
    const complaints: Array<{
        key: keyof typeof t;
        name: string;
        counts: string;
        clears: string;
    }> = [
        {
            key: 'losing_streak',
            name: 'Losing streak',
            counts: 'losses in a row',
            clears: 'A win.',
        },
        {
            key: 'contract_extension',
            name: 'Contract demand',
            counts: 'wins in a row',
            clears: 'Renegotiating their contract.',
        },
        {
            key: 'title_match',
            name: 'No title match',
            counts: 'weeks without a title match',
            clears: `A title match, a Winner Takes All or a #1 Contender’s Match, win or lose. Only counts with a title on their brand they can hold${morale.champions_exempt ? '; champions never ask' : ''}.`,
        },
        {
            key: 'inactivity',
            name: 'Unused',
            counts: 'weeks not booked',
            clears: 'Being booked in a match (managing counts), or in an Interference or Diva Bikini Contest promo.',
        },
    ];

    return (
        <div className="space-y-6">
            <div className="grid items-start gap-6 md:grid-cols-2">
                <Panel title="How morale works">
                    <ul
                        data-testid="morale-rules"
                        className="list-disc space-y-2 pl-4 text-sm text-ink"
                    >
                        <li>
                            Every superstar is Happy, Content, Unsatisfied or
                            Upset. Their morale is the worst of four complaints,
                            each with its own clock.
                        </li>
                        <li>
                            Clocks tick once a week, after the shows. Weeks
                            spent seriously injured or sitting out (a blocked
                            defection, Buried Alive) don’t count.
                        </li>
                        <li>
                            When a complaint reaches Unsatisfied or Upset, the
                            superstar emails you. Content doesn’t.
                        </li>
                        <li>
                            Turning Upset also makes a story on the brand’s news
                            card. A contract demand and a title demand do too.
                        </li>
                        <li>
                            New signings and defectors start Happy, with fresh
                            clocks. A traded superstar keeps their morale.
                        </li>
                    </ul>
                </Panel>
                <Panel title="Defection">
                    <ul
                        data-testid="defection-rules"
                        className="list-disc space-y-2 pl-4 text-sm text-ink"
                    >
                        <li>
                            Every week, an Unsatisfied superstar has a{' '}
                            {morale.defection_unsatisfied_percent}% chance and
                            an Upset one a {morale.defection_upset_percent}%
                            chance to try to jump to the other brand.
                        </li>
                        <li>
                            With room on the other roster they move, keeping
                            their contract: their titles are vacated, a Money in
                            the Bank briefcase is voided and a #1 contendership
                            ends.
                        </li>
                        <li>
                            With the other roster full they’re blocked and sit
                            out{' '}
                            {pluralize(morale.blocked_sit_out_weeks, 'week')}.
                        </li>
                    </ul>
                </Panel>
            </div>
            <Panel title="Complaints" bodyClassName="p-0 overflow-x-auto">
                <table
                    className="gm-table text-sm"
                    data-testid="morale-thresholds"
                >
                    <thead>
                        <tr>
                            <th>Complaint</th>
                            <th>Counts</th>
                            <th className="text-right">Content</th>
                            <th className="text-right">Unsatisfied</th>
                            <th className="text-right">Upset</th>
                            <th>Clears with</th>
                        </tr>
                    </thead>
                    <tbody>
                        {complaints.map((c) => (
                            <tr key={c.key}>
                                <td className="font-semibold">{c.name}</td>
                                <td className="text-ink-dim">{c.counts}</td>
                                {t[c.key].map((n, i) => (
                                    <td key={i} className="gm-num text-right">
                                        {n}
                                    </td>
                                ))}
                                <td className="text-ink-dim">{c.clears}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </Panel>
        </div>
    );
}

function RivalGmPanel({ rival }: Pick<Props, 'rival'>) {
    const b = rival.booking;
    const t = rival.titles;
    const r = rival.rivalries;
    const roster = rival.roster;
    const gaps = Object.entries(rival.promos.slander_gap_weeks)
        .map(
            ([weeks, chance]) =>
                `${pluralize(Number(weeks), 'week')} ${pct(chance)}`,
        )
        .join(', ');
    const hype = rival.promos.title_hype_weights;

    return (
        <Panel title="Rival GM">
            <p className="mb-3 text-sm text-ink-dim">
                The brand you don’t run books with a plan. Simulate to here
                still books your own cards with plain Preset rules.
            </p>
            <ul className="list-disc space-y-2 pl-4 text-sm text-ink">
                <li>
                    <strong>Matches:</strong> each match is careful (
                    {pct(b.careful_chance)}: nobody ends it above{' '}
                    {b.careful_max_fatigue}%) or aggressive (
                    {pct(1 - b.careful_chance)}: heavy gimmicks of{' '}
                    {b.aggressive_min_bars}+ bars first, up to{' '}
                    {b.aggressive_max_fatigue}%, so injuries can happen). A slot
                    it can’t fill within those rules stays empty.
                </li>
                <li>
                    <strong>Divas:</strong> at least {b.min_diva_matches}{' '}
                    all-Diva match per card when it has 2 or more bookable
                    Divas, on a random slot (match 5 or the main event when it’s
                    for the Women’s title). Managers are the same gender as the
                    competitors. {pct(b.intergender_chance)} of matches go
                    intergender, in one of 7 shapes only: Diva managers for male
                    competitors (1 vs 1 or 2 vs 2, one or both sides managed),
                    mixed teams of one man and one Diva (2 vs 2 and 2 vs 2 vs
                    2), or 3 vs 3 with the same number of Divas on each team.
                </li>
                <li>
                    <strong>Titles:</strong> the main event goes for a title
                    match first ({pct(t.main_event_chance.weekly)} on a weekly
                    show, {pct(t.main_event_chance.ppv)} on a PPV), trying
                    world, second tier, tag, then special. Other slots try{' '}
                    {pct(t.other_slot_chance)}. A careful slot passes over a
                    worn-out champion. A non-title match with a champion in it
                    can become Champion vs. Contender (
                    {pct(t.champion_vs_contender_chance)}).
                </li>
                <li data-testid="rival-interbrand-title">
                    <strong>Interbrand PPVs:</strong> on SummerSlam, the Royal
                    Rumble, Survivor Series and WrestleMania it always books at
                    least one title match in its own slots. If none of its
                    matches has a title on the line yet, it books one: its world
                    title {pct(t.interbrand_world_chance)} of the time,
                    otherwise one of its other titles at random.
                </li>
                <li data-testid="rival-new-stipulations">
                    <strong>Contenders and Winner Takes All:</strong> a
                    non-title match that fits one of its titles (nobody in it
                    holds the title, and no title shot is waiting) can become a
                    #1 Contender’s Match for it (
                    {pct(t.number_one_contender_chance)}), its all-Diva match
                    included. Once per card, with two or more of its singles
                    champions free, it can book a Winner Takes All between two
                    of them ({pct(t.winner_takes_all_chance.weekly)} on a weekly
                    show, {pct(t.winner_takes_all_chance.ppv)} on a PPV), or
                    three ({pct(t.winner_takes_all_triple_chance)} of the time),
                    never as the main event. An earned #1 contendership is
                    booked against exactly those contenders.
                </li>
                <li>
                    <strong>When it books:</strong> in a PPV week it books its
                    weekly show only after the PPV has aired, like you. It books
                    its half of SummerSlam as soon as that week opens.
                </li>
                <li>
                    <strong>Promos:</strong> at or below{' '}
                    {formatMoney(rival.low_cash)}, or when it’s saving for
                    renewals due in the next{' '}
                    {pluralize(
                        roster.save_ahead_weeks + roster.renew_at_weeks_left,
                        'week',
                    )}
                    , Advertising and Merchandise come first. Otherwise: PPV
                    Hype 1 or 2 weeks before its own brand PPVs, Interference
                    every{' '}
                    {pluralize(rival.promos.interference_every_weeks, 'week')},
                    Slander after a rolled gap ({gaps}), Start a Rivalry when it
                    needs one, one situational promo (Title Match Hype for a
                    title on the card, weighted world {hype.world} / second tier{' '}
                    {hype.second} / other {hype.other}, New Superstar, Comeback
                    Reminder, Inactive Superstar, Continue Rivalry, Main Event
                    Hype, Interview Space, Diva Bikini Contest, or Speed-up
                    Injury Process for its injured champions first, then its
                    most valuable injured superstar), and money promos fill the
                    rest. When it slanders you, your announcer emails you.
                </li>
                <li>
                    <strong>Rivalries:</strong> at most {r.max_per_brand} on its
                    brand, starting the season with none. It starts one a week
                    with a Start a Rivalry promo, waiting{' '}
                    {pluralize(r.refill_wait_weeks, 'week')}
                    after one ends. It keeps them going: each rivalry has a{' '}
                    {pct(r.rivalry_match_chance)} chance of a 1 vs 1 on a card,
                    and one it can’t pair on its weekly show gets a Continue
                    Rivalry promo. Rivals are always the same gender.
                </li>
                {r.blowoff_min_heat !== undefined && (
                    <li data-testid="rival-blowoffs">
                        <strong>Blow-offs:</strong> a rivalry at{' '}
                        {r.blowoff_min_heat}+ heat with{' '}
                        {pluralize(
                            r.blowoff_min_matches ?? 4,
                            'match',
                            'matches',
                        )}{' '}
                        or more together ends at its next PPV it can book (its
                        own, or its slots on a shared PPV). A roll books the
                        rivals 1 vs 1 on that PPV{' '}
                        {pct(r.blowoff_ppv_chance ?? 0.6)} of the time, else on
                        its next weekly show after it. The rivalry ends once
                        that match airs, with a headline.
                    </li>
                )}
                <li data-testid="rival-renewals">
                    <strong>Contracts:</strong> on a contract’s last week it
                    judges the superstar on how they did during it, like a human
                    GM. The first rule that fits decides, and a re-sign is for{' '}
                    {roster.renewal.lengths
                        .map((weeks) => monthsLabel(weeks))
                        .join(' or ')}{' '}
                    (even odds):
                    <ol className="mt-1 list-decimal space-y-1 pl-5">
                        <li>A champion is always re-signed.</li>
                        <li>
                            Lost more than {pct(roster.renewal.losing_share)} of
                            their matches: let go{' '}
                            {pct(roster.renewal.losing_expire)} of the time.
                        </li>
                        <li>
                            Won enough titles for the contract’s length (1
                            month: {roster.renewal.title_wins['5']}, 3 months:{' '}
                            {roster.renewal.title_wins['12']}, 6 or 9 months:{' '}
                            {roster.renewal.title_wins['24']}, 12 months:{' '}
                            {roster.renewal.title_wins['52']}): re-signed{' '}
                            {pct(roster.renewal.title_wins_keep)} of the time.
                        </li>
                        <li>
                            Unhappy (a morale complaint) more than{' '}
                            {pct(roster.renewal.complaint_share)} of the
                            contract: let go{' '}
                            {pct(roster.renewal.complaint_expire)} of the time.
                        </li>
                        <li>
                            Booked in a match or promo in{' '}
                            {pct(roster.renewal.busy_share)} or more of its
                            weeks (weeks out with a serious injury don’t count):
                            re-signed {pct(roster.renewal.busy_keep)} of the
                            time.
                        </li>
                        <li>
                            Booked in {pct(roster.renewal.idle_share)} or fewer:
                            let go {pct(roster.renewal.idle_expire)} of the
                            time.
                        </li>
                        <li>
                            Anyone else: re-signed{' '}
                            {pct(roster.renewal.default_keep)} of the time.
                        </li>
                    </ol>
                    Champions go first; short of money it takes a shorter deal.
                    It signs free agents for {monthsLabel(roster.renew_length)}{' '}
                    up to {roster.target_size} while keeping{' '}
                    {formatMoney(roster.cash_reserve)} in the bank. It never
                    holds more than{' '}
                    {pluralize(roster.max_divas?.raw ?? 9, 'Diva')} running Raw
                    or {pluralize(roster.max_divas?.smackdown ?? 6, 'Diva')}{' '}
                    running Smackdown, in the draft or Free Agency.
                </li>
                <li>
                    <strong>Trades:</strong> every superstar is worth{' '}
                    {rival.trades.base_value}, plus {rival.trades.legend_value}{' '}
                    for a Legend, {rival.trades.focus_value} for its division,{' '}
                    {rival.trades.specialty_value} for a match specialist,{' '}
                    {rival.trades.win_streak_value} for every{' '}
                    {pluralize(rival.trades.win_streak_step, 'win')} in a row
                    and {rival.trades.tag_partner_value} for someone whose tag
                    team partner is on its roster,{' '}
                    {rival.trades.full_tag_team_value} for a whole tag team and{' '}
                    {rival.trades.full_stable_value} for a whole stable traded
                    together; {rival.trades.minor_injury_value} for a minor
                    injury and {rival.trades.loss_streak_value} for a losing
                    streak of {rival.trades.loss_streak_from}+. Title history
                    counts too: reigns with their own brand’s world title are
                    worth{' '}
                    {Object.entries(rival.trades.world_reign_bands)
                        .map(([from, value]) => `${value} from ${from}`)
                        .join(', ')}
                    , and holding the same other title{' '}
                    {rival.trades.repeat_title_reigns}+ times{' '}
                    {rival.trades.repeat_title_value}. It takes a fair offer (it
                    gets at least the points it gives, and every title stays
                    fillable) {pct(rival.trades.fair_accept)} of the time with
                    even points, more when it comes out ahead (
                    {Object.entries(rival.trades.fair_ahead_accept)
                        .map(([from, value]) => `${pct(value)} at +${from}`)
                        .join(', ')}
                    ), anything else {pct(rival.trades.unfair_accept)}. The
                    Trade page shows the chance and the points as you build an
                    offer.
                </li>
                {rival.trades.offers && (
                    <li data-testid="rival-trade-offers">
                        <strong>Trade offers:</strong> every{' '}
                        {pluralize(rival.trades.offers.every_weeks, 'week')} of
                        the season it emails you an offer of its own: 1 to 5 of
                        the superstars it values most on your roster (how many
                        varies from offer to offer), for some of its own least
                        valuable ones, sized so it comes out{' '}
                        {rival.trades.offers.ahead.join(' or ')} of its points
                        ahead. Accept or Decline it on the email within{' '}
                        {pluralize(rival.trades.offers.answer_weeks, 'week')};
                        after that it expires.
                    </li>
                )}
                <li>
                    <strong>Money in the Bank:</strong> it cashes in when its
                    world champion goes in at{' '}
                    {rival.mitb.cash_in_champion_fatigue}%+ fatigue, or the
                    briefcase has{' '}
                    {pluralize(rival.mitb.cash_in_weeks_left, 'week')} or fewer
                    left.
                </li>
            </ul>
        </Panel>
    );
}

/** How the money works (house rule, 2026-11-15). */
function FinancesDocs({
    finances,
}: {
    finances: NonNullable<Props['finances']>;
}) {
    const tiers = [
        ['superstar', 'Male superstars'],
        ['diva', 'Divas'],
        ['legend', 'Legends'],
    ] as const;
    const lengths = Object.entries(finances.months);

    return (
        <div className="mt-6 grid items-start gap-6 md:grid-cols-2">
            <Panel
                title="Finances: contracts"
                bodyClassName="p-0 overflow-x-auto"
            >
                <p
                    className="px-4 pt-3 text-sm text-ink-dim"
                    data-testid="contracts-paid-up-front"
                >
                    A contract costs the superstar’s monthly salary times its
                    months, and it’s paid in full the moment it’s signed:
                    drafting, Free Agency, renewing or re-signing. Your budget
                    drops right away, and the Financials report lists it under
                    Superstar Contracts. There are no weekly salaries. Releasing
                    someone early gives back the weeks left on their contract,
                    and so does re-signing them (the new contract is then paid
                    in full).
                </p>
                <table className="gm-table mt-2" data-testid="salary-table">
                    <thead>
                        <tr>
                            <th>Salary</th>
                            {lengths.map(([weeks, months]) => (
                                <th key={weeks} className="text-right">
                                    {pluralize(months, 'month')}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {tiers.map(([key, label]) => (
                            <tr key={key}>
                                <td>{label}</td>
                                {lengths.map(([weeks, months]) => (
                                    <td
                                        key={weeks}
                                        className="gm-num text-right"
                                    >
                                        {formatMoney(
                                            (finances.salaries[key] ?? 0) *
                                                months,
                                        )}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </Panel>
            <Panel title="Finances: each week">
                <ul className="list-disc space-y-2 pl-4 text-sm text-ink">
                    <li>
                        Income: each night’s gate (crowd × ticket price:{' '}
                        {formatMoney(finances.ticket_prices.weekly ?? 0)} a
                        weekly show,{' '}
                        {formatMoney(finances.ticket_prices.brand_ppv ?? 0)} a
                        brand PPV,{' '}
                        {formatMoney(finances.ticket_prices.shared_ppv ?? 0)} a
                        shared PPV), a shared night’s split between the brands.
                    </li>
                    <li>
                        The brand that drew the bigger crowd that week earns a{' '}
                        {formatMoney(finances.attendance_bonus)} Fan attendance
                        bonus. A tie pays nobody.
                    </li>
                    <li data-testid="television-docs">
                        Television revenue: every weekly show earns{' '}
                        {formatMoney(finances.television.base)} plus{' '}
                        {formatMoney(finances.television.per_point)} for each
                        point of its draw score (see Fan attendance), so a
                        better card pays more. PPVs earn none.
                    </li>
                    <li data-testid="production-docs">
                        Production costs, for each brand on the night:
                        <ul className="mt-1 list-disc space-y-1 pl-4">
                            {(
                                [
                                    ['arena', 'Arena Costs'],
                                    ['crew', 'Crew'],
                                    ['miscellaneous', 'Miscellaneous'],
                                ] as const
                            ).map(([part, label]) => (
                                <li key={part}>
                                    {label}:{' '}
                                    {formatMoney(
                                        finances.show_cost.weekly[part],
                                    )}{' '}
                                    a weekly show,{' '}
                                    {formatMoney(finances.show_cost.ppv[part])}{' '}
                                    a PPV night
                                </li>
                            ))}
                        </ul>
                    </li>
                    <li>
                        Every match’s price and every promo’s cost (Advertising
                        and Merchandise Sponsorship pay you instead). They reach
                        your budget once the night is over and its news is in,
                        not while the results are being decided.
                    </li>
                    <li>
                        Medical rehab: {formatMoney(finances.medical.minor)} a
                        week for each superstar with a minor injury,{' '}
                        {formatMoney(finances.medical.serious)} for a serious
                        one.
                    </li>
                    <li>
                        The Financials page shows any week of either brand.
                        Statement is the whole week as an income statement, from
                        its beginning balance to its net profit or loss. By
                        night splits the same money between the PPV night, the
                        weekly show and the week-wide lines.
                    </li>
                </ul>
            </Panel>
        </div>
    );
}

function RostersDocs({ rosters, rival }: Pick<Props, 'rosters' | 'rival'>) {
    return (
        <div className="space-y-6">
            <p className="max-w-3xl text-sm text-ink-dim">
                A new game picks how both rosters are built. Either way each
                brand starts with a {formatMoney(rosters.starting_budget)}{' '}
                budget, granted once, and can hold up to{' '}
                {pluralize(rosters.cap, 'superstar')}
                (Superstars, Divas and Legends all count). Contracts, show
                income and running costs are under Finances below.
            </p>
            <div className="grid items-start gap-6 md:grid-cols-2">
                <Panel title="Manual draft pick">
                    <ul className="list-disc space-y-2 pl-4 text-sm text-ink">
                        <li>
                            You and the rival GM alternate picks from the whole
                            pool. Who picks first is random.
                        </li>
                        <li data-testid="setup-steps-docs">
                            Setting up a career takes two steps, shown at the
                            top of both pages: 1 Draft your roster, then 2 Crown
                            your champions. The menu bar is hidden on both until
                            the season starts.
                        </li>
                        <li>
                            Up to {pluralize(rosters.cap, 'pick')} each. You can
                            stop early and fill spots from Free Agency later.
                        </li>
                        <li>
                            {rosters.legends_draftable
                                ? 'Legends can be drafted.'
                                : 'Legends can’t be drafted. They wait in Free Agency.'}
                        </li>
                        <li>
                            Pick each superstar’s contract length (1, 3, 6, 9 or
                            12 months) on their row. Each pick’s contract is
                            paid in full from your budget as you make it, so a
                            pick needs its whole value in what’s left.
                        </li>
                        <li>
                            The rival GM rolls 1–{rosters.ai_roll_max} on every
                            pick. On {rosters.ai_focus_from}+ it goes after its
                            brand’s division (Raw:{' '}
                            <span className="gm-name-diva font-semibold">
                                Divas
                            </span>
                            ; Smackdown:{' '}
                            <span className="gm-name-cruiser font-semibold">
                                Cruiserweights and Light Heavyweights
                            </span>
                            ), otherwise anyone affordable. It stops chasing its
                            division after {rival.max_focus_picks} of them, and
                            its last picks fill any title nobody on its roster
                            can hold.
                        </li>
                        <li data-testid="draft-teammates">
                            Once it has drafted a member of a tag team or
                            stable, each pick first has a{' '}
                            {rival.teammate_chance}% chance to go for one of
                            their teammates you haven’t claimed (Jeff Hardy,
                            then Matt Hardy or Lita). With none left it takes
                            anyone affordable. Otherwise it makes the division
                            roll above. Its first pick has no teammate roll.
                        </li>
                        {rival.draft_lengths && rival.draft_reserve && (
                            <li data-testid="draft-budget">
                                It signs each pick for{' '}
                                {rival.draft_lengths
                                    .map((weeks) => monthsLabel(weeks))
                                    .join(', ')}{' '}
                                at random, and drops to a shorter deal when the
                                longer one would leave too little for the rest
                                of its picks. It keeps{' '}
                                {formatMoney(rival.draft_reserve[0])} to{' '}
                                {formatMoney(rival.draft_reserve[1])} of its
                                budget back for booking matches.
                            </li>
                        )}
                    </ul>
                </Panel>
                <Panel title="Use WWE roster">
                    <ul className="list-disc space-y-2 pl-4 text-sm text-ink">
                        <li>
                            No draft. Each brand signs its real WWE roster from
                            November 14, 2005, when Smackdown vs Raw 2006 came
                            out, trimmed to {rosters.cap} each.
                        </li>
                        <li>
                            Everyone signs a 6-month contract (
                            {pluralize(
                                rosters.wwe_contract_weeks ?? 24,
                                'week',
                            )}
                            ), paid in full from the budget in week 1.
                        </li>
                        <li>
                            Everyone else, Legends included, starts in Free
                            Agency.
                        </li>
                        <li>
                            The game goes straight to crowning your champions.
                        </li>
                    </ul>
                </Panel>
            </div>

            <div className="grid items-start gap-6 md:grid-cols-2">
                {(['raw', 'smackdown'] as const).map((brand) => (
                    <Panel
                        key={brand}
                        title={`WWE roster: ${brandName(brand)} (${rosters.wwe[brand].length})`}
                        bodyClassName="p-0"
                    >
                        <ul className="grid grid-cols-2 gap-x-4 gap-y-1 px-4 py-3 text-sm">
                            {rosters.wwe[brand].map((w) => (
                                <li key={w.name}>
                                    <WrestlerName wrestler={w} />
                                </li>
                            ))}
                        </ul>
                    </Panel>
                ))}
            </div>
        </div>
    );
}

type AttendanceKind = 'weekly' | 'brand_ppv' | 'shared_ppv';

const kindLabel: Record<AttendanceKind, string> = {
    weekly: 'Weekly show',
    brand_ppv: 'Brand-only PPV',
    shared_ppv:
        'Shared PPV (Royal Rumble, SummerSlam, Survivor Series, WrestleMania)',
};

/** Fan attendance (house rule, 2026-11-01): the draw score, crowds, gate. */
function AttendanceDocs({ attendance }: Pick<Props, 'attendance'>) {
    const p = attendance.points;
    const slot = (s: typeof p.main_event, label: string) =>
        `${label}: a world title on the line ${s.world_title} or another title ${s.other_title}, a gimmick match ${s.gimmick}, two rivals facing each other ${s.rivals} (up to ${s.world_title + s.gimmick + s.rivals}).`;
    const tiers = (t: Record<string, number>, unit: string) =>
        Object.entries(t)
            .map(([from, points]) => `${from}+ ${unit}: ${points}`)
            .join(', ');
    const factors: Array<[string, string]> = [
        [
            'Full card',
            `Match 1 booked ${p.full_card.match_one}, the Main Event booked ${p.full_card.main_event}, every match slot booked ${p.full_card.every_slot}.`,
        ],
        ['Main Event', slot(p.main_event, 'The last match')],
        ['Match 1', slot(p.match_one, 'The first match')],
        [
            'Hot rivalries',
            `${p.hot_rivalry} for each rivalry at ${attendance.hot_heat}+ heat whose rivals meet on the card (up to ${p.hot_rivalry_max}).`,
        ],
        [
            'Legends',
            `Legends booked in any role (competing, managing, refereeing): ${tiers(p.legends, 'Legends')}.`,
        ],
        [
            'Promos',
            `Each promo scores on its own. Interference or Slander: ${p.rival_promos.success} for a success, ${p.rival_promos.backfire} for a backfire, 0 for a plain failure. A promo that can fail (Advertising, Interview Space, Merchandise Sponsorship): ${p.other_promos.success} for a success, ${p.other_promos.failure} for a failure. Promos that always succeed score 0, and PPVs have no promos.`,
        ],
        [
            'Win streak',
            `The best win streak going into the week among those competing: ${tiers(p.win_streak, 'wins')}.`,
        ],
        [
            'Repeated matches',
            `A deduction, weekly shows only: ${-p.repeat_slot} for each match slot booked in the same match category (any variant) as that slot on the brand’s weekly show the week before, up to ${-p.repeat_max}. The Air week confirmation lists them first.`,
        ],
        [
            'Luck',
            `Up to ${pluralize(attendance.noise, 'point')} either way, at random.`,
        ],
    ];

    return (
        <div className="space-y-6">
            <p className="max-w-3xl text-sm text-ink-dim">
                House rule: every show draws a crowd once it airs. A PPV night
                draws one crowd for all its cards. The rival’s shows draw crowds
                too. Attendance doesn’t use Popularity, which is its own system
                and still to come.
            </p>
            <div className="grid items-start gap-6 md:grid-cols-2">
                <Panel title="How a crowd is drawn">
                    <ul className="list-disc space-y-2 pl-4 text-sm text-ink">
                        <li>
                            What’s on the card adds up to a draw score from 0 to
                            100 (the factors are listed below).
                        </li>
                        <li>
                            The score sets where the crowd lands in its range:
                            the bottom of the range at 0, the top at 100.
                        </li>
                        <li>
                            Win streaks and rivalry heat count as they stood
                            going into the week.
                        </li>
                        <li>
                            Example: a full weekly card with a world title
                            Ladder match between 65-heat rivals as the main
                            event, a tag title Match 1, one Legend, a successful
                            Interference and a 6-win streak scores 67, about
                            15,050 fans.
                        </li>
                    </ul>
                </Panel>
                <Panel
                    title="Crowds and gate"
                    bodyClassName="p-0 overflow-x-auto"
                >
                    <table
                        className="gm-table text-sm"
                        data-testid="attendance-ranges"
                    >
                        <thead>
                            <tr>
                                <th>Show</th>
                                <th className="text-right">Crowd</th>
                                <th className="text-right">Ticket</th>
                            </tr>
                        </thead>
                        <tbody>
                            {(Object.keys(kindLabel) as AttendanceKind[]).map(
                                (kind) => (
                                    <tr key={kind}>
                                        <td>{kindLabel[kind]}</td>
                                        <td className="gm-num text-right whitespace-nowrap">
                                            {attendance.ranges[
                                                kind
                                            ][0].toLocaleString('en-US')}
                                            –
                                            {attendance.ranges[
                                                kind
                                            ][1].toLocaleString('en-US')}
                                        </td>
                                        <td className="gm-num text-right">
                                            {formatMoney(
                                                attendance.ticket_prices[kind],
                                            )}
                                        </td>
                                    </tr>
                                ),
                            )}
                        </tbody>
                    </table>
                    <p className="px-4 py-3 text-sm text-ink-dim">
                        The gate is the crowd times the ticket price.{' '}
                        {attendance.drives_income
                            ? 'Each night’s gate is your show income, a PPV night’s split between the brands on it. The brand that drew more fans that week also earns a bonus (see Finances).'
                            : 'For now it’s shown, not paid.'}
                    </p>
                </Panel>
            </div>

            <Panel title="Draw score" bodyClassName="p-0 overflow-x-auto">
                <table
                    className="gm-table text-sm"
                    data-testid="attendance-factors"
                >
                    <thead>
                        <tr>
                            <th>Factor</th>
                            <th>Points</th>
                        </tr>
                    </thead>
                    <tbody>
                        {factors.map(([name, text]) => (
                            <tr key={name}>
                                <td className="font-semibold whitespace-nowrap">
                                    {name}
                                </td>
                                <td className="text-ink-dim">{text}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </Panel>

            <div className="grid items-start gap-6 md:grid-cols-2">
                <Panel title="Where you see it">
                    <ul className="list-disc space-y-2 pl-4 text-sm text-ink">
                        <li>
                            Results: “Attendance · Gate” in gold beside each
                            show’s name. Click or tap it for the draw score’s
                            factors.
                        </li>
                        <li>
                            News: the week’s biggest crowd is the WWE headline
                            only when there’s no other cross-brand news, and a
                            PPV main event’s summary says how many fans were in
                            the building.
                        </li>
                        <li>
                            An unbooked Interview Space can quote the crowd.
                        </li>
                        <li>
                            Reports: a Fan attendance chart of the season, both
                            brands, each line running through its PPV nights,
                            with every night in a table too.
                        </li>
                    </ul>
                </Panel>
                <Panel title="Shared PPV cards">
                    <ul
                        data-testid="shared-ppv-cards"
                        className="list-disc space-y-2 pl-4 text-sm text-ink"
                    >
                        <li>
                            SummerSlam, the Royal Rumble and Survivor Series are
                            each one 7-match card both brands book, like
                            WrestleMania. The brand whose weekly shows drew more
                            fans this season, up to that PPV’s week, gets the
                            better slots.
                        </li>
                        <li>
                            SummerSlam: that brand gets the main event: it books
                            Match 1, Match 3, Match 5 and the main event. The
                            other brand books Matches 2, 4 and 6.
                        </li>
                        <li>
                            Royal Rumble: that brand books Matches 1, 2 and 6,
                            the other brand 3, 4 and 5. The 30-man Royal Rumble
                            is always the main event.
                        </li>
                        <li>
                            Survivor Series: that brand books Matches 4, 5 and
                            6, the other brand 1, 2 and 3. The Traditional 5 vs
                            5 Elimination is always the main event.
                        </li>
                        <li>
                            A tie goes to the higher total draw score, then a
                            coin flip. Vince’s reminder 2 weeks out says who’s
                            ahead.
                        </li>
                        <li>
                            The rival books its matches as soon as SummerSlam
                            week opens, so you book yours around them.
                        </li>
                    </ul>
                </Panel>
            </div>
        </div>
    );
}

function ScheduleDocs({ calendar }: Pick<Props, 'calendar'>) {
    const days = calendar.weekly_show_days;

    return (
        <div className="space-y-6">
            <div className="grid items-start gap-6 md:grid-cols-2">
                <Panel title="The season">
                    <ul className="list-disc space-y-2 pl-4 text-sm text-ink">
                        <li>
                            A season is{' '}
                            {pluralize(calendar.weeks_per_season, 'week')}, from{' '}
                            {calendar.season_start} to WrestleMania on{' '}
                            {calendar.season_end}. Every season repeats the same
                            calendar.
                        </li>
                        <li>
                            Weeks start on Sunday. PPVs air on the Sunday, then
                            Raw on {days.raw} and Smackdown on {days.smackdown}.
                        </li>
                        <li>
                            The Schedule shows both brands on a month calendar.
                            Click any show that has aired, yours or the rival’s,
                            to see its results.
                        </li>
                        <li data-testid="save-checkpoints">
                            <strong>Saving:</strong> Save career (top right)
                            works like a save slot. It keeps the career exactly
                            as it is now. Loading the career from Saved careers
                            takes you back to that save, and anything you did
                            after it is lost, so save before you stop playing.
                            Each save replaces the last one. The GM Mode logo at
                            the top left takes you to the save list; with
                            progress that isn’t saved yet, it asks first.
                        </li>
                    </ul>
                </Panel>
                <Panel title="Booking a week">
                    <ul className="list-disc space-y-2 pl-4 text-sm text-ink">
                        <li>
                            Cards are booked in date order: your PPV card first,
                            then the interbrand card (Royal Rumble or Survivor
                            Series entrants, SummerSlam or WrestleMania), then
                            your weekly show. Divas can’t enter the Royal Rumble
                            or a Survivor Series team.
                        </li>
                        <li>
                            “Continue to …” locks a card and opens the next one
                            of the same night. Unlock it to make changes until
                            it airs.
                        </li>
                        <li data-testid="reorder-matches">
                            Drag a match by its grip (or use its up and down
                            arrows, or Space and the arrow keys) to move it on
                            the card. The last match is the Main Event, and
                            promos keep their spot. Fixed matches don’t move,
                            and nothing moves while a match or promo has unsaved
                            changes.
                        </li>
                        <li data-testid="ppv-night-first">
                            A PPV week airs in two steps. The PPV night’s last
                            card has Air (“Air Backlash”): it airs only the PPV.
                            Then the News opens with the PPV night’s news, and
                            its Continue opens your weekly show, so you book it
                            knowing who won (a title shot earned at the PPV is
                            due on it).
                        </li>
                        <li>
                            Air week on your weekly show airs the weekly shows
                            and finishes the week (see Live results below). In a
                            week without a PPV it’s the only step. While a night
                            airs the button reads Resume results.
                        </li>
                        <li data-testid="wrestlemania-week">
                            WrestleMania week has no weekly shows. WrestleMania
                            ends the season: after its main event come the
                            WrestleMania season draft, then the News, then the
                            Schedule welcomes you to the new season.
                        </li>
                        <li>Both buttons ask you to confirm first.</li>
                    </ul>
                </Panel>
            </div>

            <Panel title="Simulate to a date">
                <ul className="list-disc space-y-2 pl-4 text-sm text-ink">
                    <li>
                        Click one of your own later show nights on the Schedule
                        (your weekly show, your brand’s PPVs or a shared PPV) to
                        simulate up to that week. The rival’s shows can’t be
                        picked.
                    </li>
                    <li>
                        The computer books your cards for every week in between
                        with Preset matches, random promos and random Royal
                        Rumble entrants (not the rival GM’s strategy).
                    </li>
                    <li>
                        Those weeks air for real: results, fatigue, injuries,
                        title changes and history, contracts, morale, news and
                        email all happen as if you had booked them.
                    </li>
                    <li>
                        Simulation stops at WrestleMania, and the week you
                        picked is left for you to book. It can’t be undone.
                    </li>
                </ul>
            </Panel>

            <Panel title="WrestleMania card">
                <ul
                    data-testid="wrestlemania-card"
                    className="list-disc space-y-2 pl-4 text-sm text-ink"
                >
                    <li>
                        One card of 8 matches. The brand whose superstar won the
                        Royal Rumble books Matches 1 and 3, the other brand
                        Matches 2 and 4.
                    </li>
                    <li>
                        Matches 5 to 7 are the interbrand series: a 1 on 1, a
                        tag match and Money in the Bank. Each brand picks its
                        own superstars for them, and the card can’t air until
                        yours are picked.
                    </li>
                    <li>
                        Match 8 is the main event: the Royal Rumble winner
                        against their brand’s world champion, for the title. The
                        brand that has it picks the match type (any one on one
                        the title can be on the line in). The rival picks one
                        that keeps both out of injury range.
                    </li>
                    <li>
                        Every match’s ribbon shows whose it is: red for Raw,
                        blue for Smackdown, gold when both brands share it.
                    </li>
                    <li>
                        On the results, the series matches and Survivor Series’
                        5 vs 5 show each superstar’s brand after their name,
                        like “Val Venis (Raw) vs Road Warrior Animal
                        (Smackdown)”.
                    </li>
                </ul>
            </Panel>

            <Panel title="WrestleMania season draft">
                <ul
                    data-testid="redraft-rules"
                    className="list-disc space-y-2 pl-4 text-sm text-ink"
                >
                    <li>
                        Right after WrestleMania’s main event the WrestleMania
                        season draft page opens (WrestleMania week has no weekly
                        shows). Each brand drafts{' '}
                        {pluralize(calendar.redraft_picks, 'superstar')} from
                        the other, one pick at a time, taking turns. Every pick
                        is a swap, so the roster cap doesn’t apply.
                    </li>
                    <li>
                        Each random pick spins a reel through the superstars the
                        picking brand could take, stops on the one drawn, then
                        moves them across. Skip animation skips it. A
                        superstar’s profile lists every WrestleMania season
                        draft that moved them: from, to, the season and that
                        brand’s pick (“3/10”).
                    </li>
                    <li>
                        Picks are random from the other brand’s non-champions.
                        Every champion, singles or tag, is exempt. Injured
                        superstars, minor or serious, can still be drafted.
                        Contracts move with the superstar, and a drafted Money
                        in the Bank holder loses the briefcase.
                    </li>
                    <li>
                        <strong>Immunity tag:</strong> the brand whose weekly
                        shows drew more fans this season before WrestleMania (a
                        tie goes to the higher draw score, then a coin flip).
                        First, it protects three of its own non-champions (you
                        confirm them), who can’t be picked.
                    </li>
                    <li>
                        <strong>Manual draft pick:</strong> the brand that won
                        the WrestleMania interbrand series (2 of its 3 matches).
                        Second, it chooses two of the other brand’s
                        non-champions (you confirm them). That brand picks
                        first, and its first two picks are the superstars it
                        chose; every other pick is random.
                    </li>
                    <li>
                        The page opens with these rules in a Post-WrestleMania
                        Season draft window; the button under the title opens it
                        again.
                    </li>
                    <li>
                        The rival GM uses its tags on its most valuable
                        superstars: a reel in its colour shows who it protected
                        or took, then the list highlights them. Each brand’s
                        card at the top of the page names who it protected and
                        who it took. Continue opens WrestleMania week’s news:
                        the WrestleMania season draft is the WWE headline, and
                        each brand’s card leads with its last WrestleMania
                        match. The News’s Continue opens the Schedule and the
                        new season.
                    </li>
                </ul>
            </Panel>

            <Panel title="Pay-per-views" bodyClassName="p-0 overflow-x-auto">
                <table className="gm-table text-sm">
                    <thead>
                        <tr>
                            <th>Week</th>
                            <th>PPV</th>
                            <th>Date</th>
                            <th>Brand</th>
                        </tr>
                    </thead>
                    <tbody>
                        {calendar.ppvs.map((p) => (
                            <tr key={p.key} data-testid={`ppv-${p.key}`}>
                                <td className="gm-num text-ink-dim">
                                    {p.season_week}
                                </td>
                                <td className="font-semibold">
                                    <span className="flex items-center gap-2">
                                        {/* The logos fit 384×133 but differ in
                                            shape, so each sits centred in the
                                            same box and the names line up. */}
                                        <span className="inline-flex h-7 w-20 shrink-0 items-center justify-center">
                                            <PpvBug
                                                ppv={p.key as PpvKey}
                                                className="h-auto max-h-full w-auto max-w-full"
                                            />
                                        </span>
                                        {p.name}
                                    </span>
                                </td>
                                <td className="whitespace-nowrap text-ink-dim">
                                    {p.date}
                                </td>
                                <td className="text-ink-dim">
                                    {scopeLabel[p.brand_scope] ?? p.brand_scope}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </Panel>
        </div>
    );
}

type SeededFaction = {
    name: string;
    type: 'tag_team' | 'stable';
    formed: string;
    disbanded: string | null;
    members: Array<{
        name: string;
        roster_type: RosterType;
        weight_class: WeightClass;
    }>;
};

/** Factions (house rule): naming, forming, disbanding and the seeded list. */
function FactionsDocs({ factions }: Pick<Props, 'factions'>) {
    return (
        <div className="space-y-6">
            <div className="grid items-start gap-6 md:grid-cols-2">
                <Panel title="How factions work">
                    <ul className="list-disc space-y-2 pl-4 text-sm text-ink">
                        <li>
                            A faction is a tag team or a stable of{' '}
                            {factions.min_members} to{' '}
                            {pluralize(factions.max_members, 'member')}. Every
                            real-life faction below is active in every career
                            from week 1. Their real dates are for reference
                            only.
                        </li>
                        <li>
                            When 2 or more members of a faction team up on one
                            side, they’re billed as the faction everywhere:
                            results, outcome cards, news, title histories and
                            reports. The rest of the side keeps their own names,
                            e.g. “Evolution & Kane”.
                        </li>
                        <li>
                            When a side fits more than one faction, the one
                            covering the most of the side wins, then the
                            smallest, then a tag team over a stable. Matt Hardy
                            & Jeff Hardy are Team Xtreme; Danny & Doug Basham
                            are Basham Brothers, not The Cabinet.
                        </li>
                        <li>
                            Booking stays individual: the card screen and its
                            pickers always list each superstar by name.
                        </li>
                        <li>
                            The Factions page opens on the factions created in
                            your career, by either brand; All adds the real-life
                            ones, and Status narrows it to active or disbanded.
                            Each shows its members, dates, record (matches where
                            2 or more members teamed) and the titles they won
                            together.
                        </li>
                        <li>
                            Factions don’t change match odds yet. Benefits are
                            planned for later.
                        </li>
                    </ul>
                </Panel>
                <Panel title="Forming and disbanding">
                    <ul className="list-disc space-y-2 pl-4 text-sm text-ink">
                        <li>
                            2 or {factions.formation_max_size} male superstars
                            who win{' '}
                            {pluralize(
                                factions.formation_wins,
                                'match',
                                'matches',
                            )}{' '}
                            together, as the whole winning side, can become a
                            new faction. Divas can’t form one this way, though
                            some real-life factions include a Diva.
                        </li>
                        <li>
                            Your teams: after win number{' '}
                            {factions.formation_wins} a pop-up asks for a name
                            and a type (tag team or stable), then asks you to
                            confirm. Not now asks again after their next win
                            together.
                        </li>
                        <li>
                            The rival GM’s teams form on their own, with a name
                            of its choosing.
                        </li>
                        <li>
                            A new faction is dated from the show where it
                            formed, and its record counts the wins that formed
                            it.
                        </li>
                        <li>
                            Disband any active faction from the Factions page.
                            From that week on they go by their own names; past
                            results keep the faction name. It can’t be undone.
                        </li>
                        <li>
                            News: a faction forming (headline), a new member
                            (story, once factions can grow), winning a tag title
                            (headline in place of the title change), losing one
                            (story), winning on an interbrand card (WWE card)
                            and disbanding (story).
                        </li>
                    </ul>
                </Panel>
            </div>

            <Panel
                title={`Real-life factions (${factions.seeded.length})`}
                bodyClassName="p-0"
            >
                <div className="gm-scroll overflow-x-auto">
                    <table className="gm-table" data-testid="seeded-factions">
                        <thead>
                            <tr>
                                <th>Faction</th>
                                <th>Type</th>
                                <th>Members</th>
                                <th>Formed</th>
                                <th>Disbanded</th>
                            </tr>
                        </thead>
                        <tbody>
                            {factions.seeded.map((f) => (
                                <tr key={f.name}>
                                    <td className="font-semibold whitespace-nowrap">
                                        {f.name}
                                    </td>
                                    <td className="whitespace-nowrap text-ink-dim">
                                        {f.type === 'tag_team'
                                            ? 'Tag team'
                                            : 'Stable'}
                                    </td>
                                    <td>
                                        {f.members.map((m, i) => (
                                            <span key={m.name}>
                                                {i > 0 && ', '}
                                                <WrestlerName wrestler={m} />
                                            </span>
                                        ))}
                                    </td>
                                    <td className="whitespace-nowrap text-ink-dim">
                                        {f.formed}
                                    </td>
                                    <td className="whitespace-nowrap text-ink-dim">
                                        {f.disbanded ?? '—'}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Panel>
        </div>
    );
}

/** The card's Active Effects box (house rules 2026-10-31 and 2026-11-11). */
const activeEffects: { name: string; text: string }[] = [
    {
        name: 'Required title match',
        text: 'A contender who won a Champion vs. Contender match is owed the title match on the next show or PPV. This is the one effect that stops a card from airing until it’s booked; the card opens with a reminder to book it. See Stipulations.',
    },
    {
        name: '#1 contender',
        text: 'A #1 Contender’s Match winner waits for their shot. Until it’s used, the title can only be defended against them. It goes when they get the match, leave the brand or are seriously injured. See Stipulations.',
    },
    {
        name: 'Last Chance',
        text: 'A Last Chance loser can’t challenge that champion again until the title changes hands. See Stipulations.',
    },
    {
        name: 'Rematch Clause',
        text: 'A former champion is owed a rematch with the new champion, with the weeks left or “booked on this card”. It never blocks the card. See Stipulations.',
    },
    {
        name: 'Money in the Bank',
        text: 'Who holds the briefcase, until it’s cashed in, expires or the holder leaves the brand. See Match types.',
    },
    {
        name: 'Qualifying Matches',
        text: 'During a run of Qualifying Matches, how many of your Survivor Series team or Money in the Bank spots are won so far, and by whom. See Qualifying Matches below.',
    },
    {
        name: 'Buried Alive',
        text: 'A Buried Alive loser sitting out, with the weeks left. They can’t be booked as anything until they’re back.',
    },
    {
        name: 'Sitting out',
        text: 'A superstar sitting out after a blocked defection (they tried to leave for the other brand, which had a full roster), with the weeks left. They can’t be booked as anything until they’re back.',
    },
    {
        name: 'Rivalry',
        text: 'Every active rivalry on your brand and its heat, e.g. “Edge vs. John Cena · Heat 40”, hottest first. Heat rises when the rivals meet or run a Continue Rivalry promo and falls in a week with neither. See Promos.',
    },
];

function ActiveEffectsDocs() {
    return (
        <Panel title="Active Effects">
            <p className="text-sm text-ink">
                The box above the match cards lists everything in play on your
                brand that could shape this card. It’s gold while something is
                listed and grey with “No active effects at the moment”
                otherwise. Apart from a required title match, nothing in it
                stops the card from airing: it’s a reminder, not a rule.
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-4 text-sm text-ink">
                {activeEffects.map((effect) => (
                    <li key={effect.name}>
                        <span className="font-semibold text-gold">
                            {effect.name}:
                        </span>{' '}
                        {effect.text}
                    </li>
                ))}
            </ul>
        </Panel>
    );
}

function QualifyingMatchesDocs() {
    return (
        <Panel title="Qualifying Matches">
            <p className="text-sm text-ink">
                Two PPV matches are earned on the weekly shows before them, as
                WWE did. In those weeks, one match on both brands’ weekly shows
                is a fixed{' '}
                <span className="font-semibold">Qualifying Match</span>, and
                which match moves each week so fans don’t see the same match in
                the same slot (Survivor Series: Matches 1, 2, 3 and 4, then the
                main event; Money in the Bank: Match 1, Match 3, then the main
                event). Its match type is locked, it can’t be cleared or moved,
                no title can be on the line, and the card can’t air until its 3
                superstars are picked. Randomize fills them with men only (never
                Divas) the match leaves at 70% fatigue or less. It’s a special
                stipulation, pre-booked for these two PPVs: the slot shows
                “Qualifying Match · Survivor Series” (or “· Money in the Bank”)
                in place of the stipulation picker, and it can’t be put on any
                other match. No other week has one.
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-4 text-sm text-ink">
                <li>
                    <span className="font-semibold text-gold">
                        Survivor Series:
                    </span>{' '}
                    the 5 weeks before it (the first ones are Raw on Oct 24 and
                    Smackdown on Oct 28, 2005), each a Ladder Triple Threat.
                    Each winner takes one of the brand’s 5 spots in the
                    Traditional 5 vs 5.
                </li>
                <li>
                    <span className="font-semibold text-gold">
                        Money in the Bank ladder:
                    </span>{' '}
                    the 3 weeks before WrestleMania, each a Normal Triple
                    Threat. Each winner takes one of the brand’s 3 spots on the
                    ladder. Champions can’t enter.
                </li>
                <li>
                    Any win qualifies, a DQ or count-out included. No Divas. A
                    winner can’t enter another qualifier for the same PPV; the
                    losers can try again the next week.
                </li>
                <li>
                    A winner is locked onto the PPV card. Only a serious injury
                    or leaving the brand gives the spot up; you then pick the
                    replacement by hand on the PPV card (the rival GM picks its
                    own). Spots nobody qualified for are picked there too.
                </li>
                <li>
                    The rival GM picks entrants who won’t get hurt, and keeps
                    its winners healthy until the PPV: only Normal Matches or
                    Tag Team matches that leave them at 70% fatigue or less,
                    Continue Rivalry for a winner in a rivalry, and Inactive
                    Superstar to rest a tired one.
                </li>
                <li>
                    Vince McMahon’s reminder comes 6 weeks before Survivor
                    Series and 4 weeks before WrestleMania, the week before the
                    qualifiers begin.
                </li>
            </ul>
        </Panel>
    );
}

function ResultsDocs() {
    return (
        <div className="space-y-6">
            <div className="grid items-start gap-6 md:grid-cols-2">
                <Panel title="Live results">
                    <ul className="list-disc space-y-2 pl-4 text-sm text-ink">
                        <li>
                            Air week (or Air on a PPV) opens the results with
                            your matches still to be decided. Shows air in
                            order: PPVs, then the interbrand card, then the
                            weekly shows. The PPV night and the weekly shows are
                            separate steps.
                        </li>
                        <li>
                            The rival GM’s own shows always simulate on their
                            own when their turn comes. Your shows and the
                            interbrand cards wait for you.
                        </li>
                        <li>
                            Matches are decided one at a time, in card order.
                            The next one is marked Pending Result: its card
                            lists each side with Book to Win, plus Simulate
                            match. Later matches wait their turn.
                        </li>
                        <li>
                            Simulate all, beside Continue, decides every match
                            left. Promos air just before the match they were
                            placed in front of.
                        </li>
                        <li>
                            After the last match of a PPV night you booked,
                            Continue opens the News with that night’s news; its
                            Continue opens your weekly show to book. The rival’s
                            own PPV airs with the weekly shows. After the weekly
                            shows’ last match the rest of the week runs
                            (recovery, contracts, morale, news, email).
                        </li>
                        <li>
                            Then the week wraps up in order: Continue to
                            Financials shows that week’s books, Continue to News
                            the whole week’s news, and Continue the inbox, where
                            the week’s new emails pop in. Return to schedule
                            ends the week. The header and menu stay hidden from
                            Air week until you’re back on the Schedule, so you
                            stay on the week that just aired.
                        </li>
                        <li>
                            Signings, releases and trades wait until the week’s
                            results are in. Simulate to a date finishes a
                            half-aired week as it stands.
                        </li>
                    </ul>
                </Panel>
            </div>

            <div className="grid items-start gap-6 md:grid-cols-2">
                <Panel title="The results screen">
                    <ul className="list-disc space-y-2 pl-4 text-sm text-ink">
                        <li>
                            Every result is listed in air order. The outcome
                            card beside the list always shows one match, with
                            arrows to step through; clicking a match shows its
                            card.
                        </li>
                        <li>
                            Every match card shows each side’s winning odds as a
                            bar (see Winning odds on the Match types tab), and
                            Why these odds? lists what made them.
                        </li>
                        <li>
                            Reports lists every result. Its Records book tab
                            keeps the PPVs only, both brands: who has the most
                            PPV main events, Match 1 openers, wins and losses,
                            Royal Rumble eliminations, and every Royal Rumble,
                            Survivor Series, interbrand series and Money in the
                            Bank winner.
                        </li>
                        <li>
                            While the week airs, the card opens on the match to
                            decide. Once it’s decided, its result stays up for 5
                            seconds, then the card moves on to the next match to
                            decide (picking a match yourself cancels that).
                        </li>
                        <li>
                            Promos sit before the match they aired in front of:
                            Promo 1, Promo 2…, the promo and its wrestlers, with
                            the result on the right.{' '}
                            <span className="font-bold text-zone-safe">
                                Succeeded
                            </span>{' '}
                            is green;{' '}
                            <span className="font-bold text-zone-serious">
                                Failed
                            </span>
                            , Fizzled and Backfired are red.
                        </li>
                        <li>
                            In a title match the champion going in is tagged
                            <span className="ml-1 text-sm text-gold">(C)</span>.
                            In a Captain Fall match each team’s captain is
                            tagged
                            <span className="ml-1 text-sm text-gold">
                                (Cpt)
                            </span>
                            .
                        </li>
                        <li>
                            A Gauntlet’s outcome card lists every bout under the
                            result.
                        </li>
                        <li>
                            The week’s fatigue (going in, after the show, after
                            recovery) appears and plays once every match is
                            decided.
                        </li>
                    </ul>
                </Panel>
                <Panel title="Title History">
                    <ul className="list-disc space-y-2 pl-4 text-sm text-ink">
                        <li>
                            Every title keeps its full lineage across seasons,
                            vacancies included, plus records.
                        </li>
                        <li>
                            Won is the season and week, with the PPV’s name
                            under it when the title changed hands at one.
                        </li>
                        <li>
                            Reign counts the holder’s own reigns with that title
                            (a third reign shows 3).
                        </li>
                        <li>
                            How is Awarded, or the match the title was won in. A
                            vacant row says why the title was vacated.
                        </li>
                        <li>
                            Under each reign, every match it was defended in, a
                            DQ or count-out loss included, newest first, then
                            the match the title was won in (marked Won). Click
                            one to open that match’s results.
                        </li>
                    </ul>
                </Panel>
            </div>
        </div>
    );
}

export default function Docs() {
    const props = usePage<Props & { game?: GameShell }>().props;
    // The open tab lives in the URL (`?tab=`, UI audit 2026-11-20), so a
    // refresh, Back or a shared link opens the same section.
    const [tabParam, setTabParam] = useUrlParam('tab', 'matches');
    const tab: TabKey = tabs.some((t) => t.key === tabParam)
        ? (tabParam as TabKey)
        : 'matches';
    const setTab = (next: TabKey) => setTabParam(next);
    const [direction, setDirection] = useState<'left' | 'right'>('right');
    const tabRefs = useRef(new Map<TabKey, HTMLButtonElement>());
    const [indicator, setIndicator] = useState({
        left: 0,
        top: 0,
        width: 0,
    });

    // Slide the active-tab underline under the selected tab, and keep it
    // there when the tabs reflow (window resize, wrapping on phones).
    useLayoutEffect(() => {
        const measure = () => {
            const el = tabRefs.current.get(tab);

            if (el) {
                setIndicator({
                    left: el.offsetLeft,
                    top: el.offsetTop + el.offsetHeight - 2,
                    width: el.offsetWidth,
                });
            }
        };

        measure();
        window.addEventListener('resize', measure);

        return () => window.removeEventListener('resize', measure);
    }, [tab]);

    const selectTab = (next: TabKey, focus = false) => {
        const order = tabs.map((t) => t.key);
        setDirection(
            order.indexOf(next) < order.indexOf(tab) ? 'left' : 'right',
        );
        setTab(next);
        const el = tabRefs.current.get(next);

        if (focus) {
            el?.focus();
        }

        // On a phone the tabs scroll sideways: keep the chosen one in view.
        el?.scrollIntoView?.({
            block: 'nearest',
            inline: 'nearest',
        });
    };
    // The ARIA tabs pattern: one Tab stop, the arrow keys (and Home / End)
    // move between tabs.
    const onTabKey = (e: React.KeyboardEvent<HTMLButtonElement>) => {
        const order = tabs.map((t) => t.key);
        const at = order.indexOf(tab);
        const next =
            e.key === 'ArrowRight'
                ? order[(at + 1) % order.length]
                : e.key === 'ArrowLeft'
                  ? order[(at - 1 + order.length) % order.length]
                  : e.key === 'Home'
                    ? order[0]
                    : e.key === 'End'
                      ? order[order.length - 1]
                      : null;

        if (next) {
            e.preventDefault();
            selectTab(next, true);
        }
    };
    // Inside a career the GM header and nav are on screen; from the save
    // list there's no career, so offer the way back instead.
    const inCareer = props.game !== undefined;

    return (
        <>
            <Head title="Documentation" />
            <PageTitle kicker="Reference" title="Documentation">
                {!inCareer && (
                    <Link
                        href={gm.saves.index.url()}
                        className="gm-btn gm-btn-ghost gm-btn-sm"
                    >
                        GM Mode home
                    </Link>
                )}
            </PageTitle>

            <div
                role="tablist"
                aria-label="Documentation sections"
                className="gm-scroll relative mb-6 flex gap-1 overflow-x-auto border-b border-white/8 md:flex-wrap md:overflow-visible"
            >
                {tabs.map((t) => (
                    <button
                        key={t.key}
                        ref={(el) => {
                            if (el) {
                                tabRefs.current.set(t.key, el);
                            }
                        }}
                        type="button"
                        role="tab"
                        id={`docs-tab-${t.key}`}
                        aria-controls="docs-panel"
                        aria-selected={tab === t.key}
                        tabIndex={tab === t.key ? 0 : -1}
                        data-active={tab === t.key || undefined}
                        onClick={() => selectTab(t.key)}
                        onKeyDown={onTabKey}
                        className={cn(
                            'relative shrink-0 px-3 py-2.5 font-condensed text-sm font-semibold tracking-[0.12em] whitespace-nowrap uppercase transition-colors',
                            tab === t.key
                                ? 'text-white'
                                : 'text-ink-dim hover:text-ink',
                        )}
                    >
                        {t.label}
                    </button>
                ))}
                {/* Moves with transform, not left / width (UI audit,
                    2026-11-20): a 1px bar scaled to the tab's width. */}
                <span
                    aria-hidden
                    data-testid="tab-indicator"
                    className="absolute top-0 left-0 h-0.5 w-px origin-left bg-brand shadow-[0_0_10px_var(--gm-brand)] transition-transform duration-300 ease-out motion-reduce:transition-none"
                    style={{
                        transform: `translate(${indicator.left}px, ${indicator.top}px) scaleX(${indicator.width})`,
                    }}
                />
            </div>

            <div
                role="tabpanel"
                id="docs-panel"
                aria-labelledby={`docs-tab-${tab}`}
                tabIndex={0}
                key={tab}
                className={
                    direction === 'right'
                        ? 'animate-gm-slide-from-right'
                        : 'animate-gm-slide-from-left'
                }
            >
                {tab === 'matches' && (
                    <MatchTypes
                        families={props.match_types}
                        buriedWeeks={props.results.buried_alive_weeks}
                        rumbleEntrants={props.results.rumble_entrants_per_brand}
                        specialists={props.specialists}
                        winningOdds={props.winning_odds}
                    />
                )}
                {tab === 'morale' && <MoraleDocs morale={props.morale} />}
                {tab === 'injuries' && (
                    <Injuries
                        injuries={props.injuries}
                        fatigue={props.fatigue}
                    />
                )}
                {tab === 'stipulations' && (
                    <Stipulations
                        stipulations={props.stipulations}
                        rematch={props.rematch_clause}
                    />
                )}
                {tab === 'promos' && <Promos promos={props.promos} />}
                {tab === 'news' && (
                    <NewsAndEmail
                        news={props.news}
                        emails={props.emails}
                        promoStories={props.promo_stories}
                        quietStories={props.quiet_stories}
                    />
                )}
                {tab === 'schedule' && (
                    <div className="space-y-6">
                        <ScheduleDocs calendar={props.calendar} />
                        <ActiveEffectsDocs />
                        <QualifyingMatchesDocs />
                        <ResultsDocs />
                    </div>
                )}
                {tab === 'rosters' && (
                    <>
                        <RostersDocs
                            rosters={props.rosters}
                            rival={props.rival}
                        />
                        {props.finances && (
                            <FinancesDocs finances={props.finances} />
                        )}
                    </>
                )}
                {tab === 'attendance' && (
                    <AttendanceDocs attendance={props.attendance} />
                )}
                {tab === 'rival' && <RivalGmPanel rival={props.rival} />}
                {tab === 'factions' && (
                    <FactionsDocs factions={props.factions} />
                )}
            </div>
        </>
    );
}
