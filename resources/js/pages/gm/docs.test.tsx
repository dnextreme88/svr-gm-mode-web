import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import Docs from '@/pages/gm/docs';

const variant = (overrides: Record<string, unknown>) => ({
    id: 1,
    variant: 'No Manager',
    sides: [1, 1],
    competitors: 2,
    managers: 0,
    fatigue_bars: 1,
    cost: 0,
    dq: true,
    countout: true,
    rope_breaks: true,
    ring_out: true,
    captain_fall: false,
    timed: false,
    titles_allowed: true,
    divas_only: false,
    divas_allowed: true,
    elimination: false,
    ppv_only: false,
    ppv_exclusive: null,
    brand: null,
    gm_bookable: true,
    special_referee: false,
    win_condition: null,
    ...overrides,
});

const props = {
    match_types: [
        {
            family: 'single',
            label: 'Normal Matches',
            variants: [
                variant({}),
                variant({
                    id: 2,
                    variant: 'Normal Triple Threat',
                    sides: [1, 1, 1],
                    dq: false,
                    countout: false,
                }),
            ],
        },
        {
            family: 'six_man_tag',
            label: '6-Man Tag',
            variants: [
                variant({
                    id: 3,
                    variant: 'Captain Fall Tornado 6-Man Tag Elimination',
                    sides: [3, 3],
                    captain_fall: true,
                    titles_allowed: false,
                    elimination: true,
                }),
            ],
        },
        {
            family: 'table',
            label: 'Table',
            variants: [
                variant({
                    id: 4,
                    variant: 'Single',
                    dq: false,
                    countout: false,
                    rope_breaks: false,
                    win_condition: 'Put through a table',
                }),
            ],
        },
    ],
    injuries: {
        minor: [],
        serious: [],
    },
    fatigue: {
        bar_size: 10,
        max: 100,
        safe_max: 70,
        serious_at: 100,
        rest_recovery_bars: 3,
        serious_share: 0.2,
        escalation_chance: 0.2,
    },
    specialists: [],
    quiet_stories: [
        {
            key: 'tickets',
            name: 'WWE headline: tickets on sale',
            situations: [
                {
                    situation: 'tickets.ppv',
                    label: 'A PPV airs next (named)',
                    extra: false,
                    variants: [
                        {
                            headline: 'Tickets on sale now for {event}!',
                            summary: '{event} is next on {date}.',
                        },
                    ],
                },
            ],
        },
        {
            key: 'spotlight',
            name: 'Brand headline: a champion on tour, or WWE HQ',
            situations: [
                {
                    situation: 'budget.good',
                    label: 'Budget line, above the $500,000 low-cash mark',
                    extra: false,
                    variants: [
                        {
                            headline: '',
                            summary: 'The {brand} books look healthy.',
                        },
                    ],
                },
            ],
        },
    ],
    promo_stories: [
        {
            key: 'interview_space',
            name: 'Interview Space',
            situations: [
                {
                    situation: 'success_won',
                    label: 'Success, then won their match',
                    extra: false,
                    variants: [
                        {
                            headline: '{wrestler} talks the talk',
                            summary: '{wrestler} beat {opponent} {how}.',
                        },
                    ],
                },
            ],
        },
    ],
    finances: {
        salaries: {
            superstar: 20000,
            diva: 12000,
            legend: 45000,
        },
        months: {
            5: 1,
            12: 3,
            24: 6,
            36: 9,
            52: 12,
        },
        show_cost: {
            weekly: {
                arena: 18000,
                crew: 20000,
                miscellaneous: 12000,
            },
            ppv: {
                arena: 36000,
                crew: 40000,
                miscellaneous: 24000,
            },
        },
        television: {
            base: 50000,
            per_point: 1500,
        },
        medical: {
            minor: 5000,
            serious: 10000,
        },
        attendance_bonus: 100000,
        ticket_prices: {
            weekly: 30,
            brand_ppv: 50,
            shared_ppv: 75,
        },
    },
    rosters: {
        cap: 30,
        starting_budget: 15000000,
        wwe_contract_weeks: 24,
        contract_weeks: 52,
        legends_draftable: false,
        ai_roll_max: 100,
        ai_focus_from: 60,
        wwe: {
            raw: [
                {
                    name: 'John Cena',
                    roster_type: 'superstar',
                    weight_class: 'heavyweight',
                },
                {
                    name: 'Trish Stratus',
                    roster_type: 'diva',
                    weight_class: 'featherweight',
                },
            ],
            smackdown: [
                {
                    name: 'Rey Mysterio',
                    roster_type: 'superstar',
                    weight_class: 'cruiserweight',
                },
            ],
        },
    },
    morale: {
        thresholds: {
            losing_streak: [3, 5, 7],
            contract_extension: [10, 15, 18],
            title_match: [4, 8, 12],
            inactivity: [2, 4, 8],
        },
        champions_exempt: true,
        defection_unsatisfied_percent: 10,
        defection_upset_percent: 25,
        blocked_sit_out_weeks: 2,
    },
    rival: {
        booking: {
            intergender_chance: 0.05,
            min_diva_matches: 1,
            careful_chance: 0.85,
            careful_max_fatigue: 70,
            aggressive_max_fatigue: 110,
            aggressive_min_bars: 3,
        },
        titles: {
            main_event_chance: {
                weekly: 0.6,
                ppv: 0.9,
            },
            other_slot_chance: 0.35,
            interbrand_world_chance: 0.8,
            champion_vs_contender_chance: 0.1,
            number_one_contender_chance: 0.1,
            winner_takes_all_chance: {
                weekly: 0.08,
                ppv: 0.2,
            },
            winner_takes_all_triple_chance: 0.5,
        },
        promos: {
            interference_every_weeks: 4,
            slander_gap_weeks: {
                3: 0.1,
                5: 0.3,
                6: 0.6,
            },
            title_hype_weights: {
                world: 60,
                second: 30,
                other: 10,
            },
        },
        rivalries: {
            max_per_brand: 7,
            refill_wait_weeks: 2,
            rivalry_match_chance: 0.5,
        },
        roster: {
            renew_at_weeks_left: 4,
            renew_length: 52,
            target_size: 28,
            cash_reserve: 500000,
            save_ahead_weeks: 30,
            renewal: {
                decide_at_weeks_left: 1,
                lengths: [24, 12],
                losing_share: 0.5,
                title_wins: {
                    5: 1,
                    12: 2,
                    24: 3,
                    36: 3,
                    52: 4,
                },
                title_wins_keep: 0.8,
                complaint_share: 0.5,
                complaint_expire: 0.8,
                busy_share: 0.8,
                busy_keep: 0.8,
                idle_share: 1 / 3,
                idle_expire: 0.8,
                default_keep: 0.8,
            },
        },
        trades: {
            base_value: 1,
            legend_value: 2,
            focus_value: 1,
            specialty_value: 1,
            minor_injury_value: -1,
            win_streak_step: 5,
            win_streak_value: 1,
            loss_streak_from: 7,
            loss_streak_value: -1,
            tag_partner_value: 1,
            full_tag_team_value: 1,
            full_stable_value: 2,
            world_reign_bands: {
                1: 1,
                5: 2,
                8: 3,
            },
            repeat_title_reigns: 2,
            repeat_title_value: 1,
            fair_accept: 0.75,
            fair_ahead_accept: {
                1: 0.9,
                2: 1,
            },
            unfair_accept: 0.25,
        },
        mitb: {
            cash_in_champion_fatigue: 60,
            cash_in_weeks_left: 4,
        },
        max_focus_picks: 12,
        teammate_chance: 25,
        low_cash: 500000,
    },
    stipulations: [],
    promos: {
        slots: 2,
        overuse: {
            window_weeks: 5,
            max_uses: 3,
        },
        merchandise_chances: [0.8, 0.7, 0.5, 0.25],
        merchandise_payouts: [10000, 25000, 50000, 100000],
        advertising: 200000,
        interference_payout: {
            success: 100000,
            failure: -25000,
        },
        call_out_heat: 10,
        types: [
            {
                key: 'advertising',
                name: 'Advertising',
                amount: 150000,
                variable_amount: false,
                success_rate: 1,
                fatigue_bars: 0,
                recovery_bars: 0,
                targets_rival: false,
                requirement: 'Nothing.',
                effect: 'Guaranteed flat payout next week.',
            },
            {
                key: 'interference_promotion',
                name: 'Interference Promotion',
                amount: -50000,
                variable_amount: false,
                success_rate: 0.5,
                fatigue_bars: 2,
                recovery_bars: 0,
                targets_rival: true,
                requirement:
                    "A non-Diva superstar who isn't seriously injured.",
                effect: 'Sabotages the rival show.',
            },
            {
                key: 'inactive_superstar',
                name: 'Inactive Superstar',
                amount: -2000,
                variable_amount: false,
                success_rate: 0.9,
                fatigue_bars: 0,
                recovery_bars: 2,
                targets_rival: false,
                requirement:
                    "A superstar who isn't booked anywhere on this card.",
                effect: "Rests a superstar who isn't being used.",
            },
        ],
    },
    attendance: {
        ranges: {
            weekly: [5000, 20000],
            brand_ppv: [10000, 30000],
            shared_ppv: [20000, 50000],
        },
        points: {
            full_card: {
                match_one: 3,
                main_event: 3,
                every_slot: 4,
            },
            main_event: {
                world_title: 10,
                other_title: 6,
                gimmick: 5,
                rivals: 5,
            },
            match_one: {
                world_title: 7,
                other_title: 4,
                gimmick: 4,
                rivals: 4,
            },
            hot_rivalry: 10,
            hot_rivalry_max: 20,
            legends: {
                1: 8,
                2: 15,
            },
            rival_promos: {
                success: 10,
                backfire: -10,
            },
            other_promos: {
                success: 6,
                failure: -2,
            },
            win_streak: {
                5: 5,
                10: 10,
            },
            repeat_slot: 2,
            repeat_max: 12,
        },
        hot_heat: 60,
        noise: 5,
        ticket_prices: {
            weekly: 30,
            brand_ppv: 50,
            shared_ppv: 75,
        },
        drives_income: false,
    },
    rematch_clause: {
        weeks: 4,
        rival_chances: [25, 50, 75, 85],
    },
    news: {
        stories_per_brand: 2,
        stories: [
            {
                story: "Undertaker's lights-out",
                who: "Undertaker's rival",
                when: "In the rival's simulated match when the rivalry is at 60+ heat.",
                chances: 'The rival loses 80% of the time, else wins anyway.',
                cooldown: 'Once it works, never again in that rivalry.',
                changes_result: true,
            },
            {
                story: "Hornswoggle's shillelagh",
                who: 'Finlay, helped by Hornswoggle',
                when: 'Finlay wins a simulated match decisively.',
                chances: '50% that Hornswoggle slipped him his shillelagh.',
                cooldown: '8 weeks after it happens.',
                changes_result: false,
            },
        ],
        groups: ['Matches', 'Titles', 'Brand battle'],
        events: [
            {
                type: 'title_change',
                label: 'Title Change',
                group: 'Titles',
                card: 'brand',
                tier: 'Headline',
                active: true,
                priority: 100,
                priority_note: null,
                headline: 'New owner of the {title} was crowned!',
                summary: '{winner} beat {loser}.',
            },
            {
                type: 'match_result',
                label: 'Match Result',
                group: 'Matches',
                card: 'either',
                tier: 'Story, ranked PPV → title → main event → gimmick (DQ and count-out wins lower). The biggest match leads a brand with no headline',
                active: true,
                priority: 12,
                priority_note:
                    '12 for an undercard match, 28 for the main event',
                headline: '{winner} defeats {loser} at {show}.',
                summary: '{match}: {winner} got the win over {loser}.',
                summary_variants: [
                    {
                        variant: 'Legacy',
                        summary: '{winner} beat {loser} at {show}.',
                    },
                ],
            },
            {
                type: 'ratings_war',
                label: 'Ratings War',
                group: 'Brand battle',
                card: 'brand',
                tier: 'Story',
                active: false,
                priority: 0,
                priority_note: null,
                headline: '{brand} wins the ratings war this week.',
                summary: '{brand} drew the bigger audience this week.',
            },
        ],
    },
    results: {
        buried_alive_weeks: 4,
        rumble_entrants_per_brand: 15,
    },
    calendar: {
        weekly_show_days: {
            raw: 'Monday',
            smackdown: 'Friday',
        },
        redraft_picks: 5,
        weeks_per_season: 52,
        season_start: 'Sun Apr 3, 2005',
        season_end: 'Sun Mar 26, 2006',
        ppvs: [
            {
                key: 'backlash',
                name: 'Backlash',
                season_week: 4,
                date: 'Sun Apr 24, 2005',
                brand_scope: 'raw',
            },
            {
                key: 'summerslam',
                name: 'SummerSlam',
                season_week: 21,
                date: 'Sun Aug 21, 2005',
                brand_scope: 'shared',
            },
        ],
    },
    emails: [
        {
            email: 'PPV reminder',
            from: 'Vince McMahon',
            when: '2 weeks before each shared PPV.',
        },
        {
            email: 'Injury report',
            from: 'Trainer',
            when: 'Every injury or escalation.',
            bodies: [
                {
                    label: 'A new injury',
                    texts: [
                        '{name} suffered a {injury}.\n\nThey should heal in {weeks}.',
                    ],
                },
            ],
        },
    ],
};

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    Link: ({ children, href }: { children: ReactNode; href: string }) => (
        <a href={href}>{children}</a>
    ),
    usePage: () => ({
        props,
        url: '/gm/docs',
    }),
}));

const terms = (panel: HTMLElement) =>
    within(panel)
        .getAllByRole('term')
        .map((t) => t.textContent);

const rowBadges = (name: string) => {
    const row = screen.getByRole('row', { name: new RegExp(`^${name}`) });
    const cells = within(row).getAllByRole('cell');

    return {
        rules: [...cells[4].querySelectorAll('span')].map((s) => s.textContent),
        wins: [...cells[5].querySelectorAll('span')].map((s) => s.textContent),
    };
};

describe('Docs page', () => {
    it('lists match rules and win conditions alphabetically, side by side', () => {
        render(<Docs />);

        const rules = screen
            .getByRole('heading', { name: 'Match rules' })
            .closest('section') as HTMLElement;
        const wins = screen
            .getByRole('heading', { name: 'Win conditions' })
            .closest('section') as HTMLElement;

        expect(terms(rules)).toEqual([
            'DQ',
            'Elimination',
            'Ring out',
            'Rope breaks',
            'Special referee',
            'Timed',
            'Titles',
        ]);
        expect(terms(wins)).toContain('Count-out');
        expect(terms(wins)).toEqual(
            [...terms(wins)].sort((a, b) => (a ?? '').localeCompare(b ?? '')),
        );
        expect(rules.parentElement).toBe(wins.parentElement);
    });

    it('shows only the rules that apply, sorted, with count-out as a win condition', () => {
        render(<Docs />);

        expect(rowBadges('No Manager')).toEqual({
            rules: ['DQ', 'Ring out', 'Rope breaks', 'Titles'],
            wins: ['Count-out', 'Pinfall', 'Submission'],
        });
        expect(rowBadges('Normal Triple Threat')).toEqual({
            rules: ['Ring out', 'Rope breaks', 'Titles'],
            wins: ['Pinfall', 'Submission'],
        });
        expect(rowBadges('Captain Fall').wins).toEqual(['Captain fall']);
        expect(rowBadges('Single').wins).toEqual(['Table']);
    });

    it('marks the active tab and slides the panel in from the side moved towards', async () => {
        const user = userEvent.setup();
        render(<Docs />);

        const tab = (name: string) => screen.getByRole('tab', { name });

        expect(tab('Match types')).toHaveAttribute('aria-selected', 'true');
        expect(screen.getByTestId('tab-indicator')).toBeInTheDocument();

        await user.click(tab('Stipulations'));
        expect(tab('Stipulations')).toHaveAttribute('data-active', 'true');
        expect(tab('Match types')).not.toHaveAttribute('data-active');
        expect(screen.getByRole('tabpanel')).toHaveClass(
            'animate-gm-slide-from-right',
        );

        await user.click(tab('Fatigue & injuries'));
        expect(screen.getByRole('tabpanel')).toHaveClass(
            'animate-gm-slide-from-left',
        );
    });

    it('moves between tabs with the arrow keys and keeps the tab in the URL (UI audit, 2026-11-20)', async () => {
        const user = userEvent.setup();
        render(<Docs />);

        const first = screen.getByRole('tab', { name: 'Match types' });
        first.focus();
        await user.keyboard('{ArrowRight}');

        const second = screen.getByRole('tab', { name: 'Fatigue & injuries' });
        expect(second).toHaveFocus();
        expect(second).toHaveAttribute('aria-selected', 'true');
        expect(first).toHaveAttribute('tabindex', '-1');
        expect(window.location.search).toBe('?tab=injuries');
        expect(screen.getByRole('tabpanel')).toHaveAccessibleName(
            'Fatigue & injuries',
        );
    });

    it('opens on the tab in the URL', () => {
        window.history.replaceState(null, '', '/?tab=morale');
        render(<Docs />);

        expect(screen.getByRole('tab', { name: 'Morale' })).toHaveAttribute(
            'aria-selected',
            'true',
        );
    });

    it('documents every promo with its cost, success probability, fatigue and needs', async () => {
        const user = userEvent.setup();
        render(<Docs />);

        await user.click(screen.getByRole('tab', { name: 'Promos' }));

        expect(
            screen.getByRole('heading', { name: 'When promos air' }),
        ).toBeInTheDocument();
        const interference = screen.getByTestId('promo-interference_promotion');
        expect(interference).toHaveTextContent('Interference Promotion');
        expect(interference).toHaveTextContent('50%');
        expect(interference).toHaveTextContent('A non-Diva superstar');
        expect(
            interference.querySelectorAll('[data-state="filled"]'),
        ).toHaveLength(2);
        expect(screen.getByTestId('promo-advertising')).toHaveTextContent(
            '+$150,000',
        );
        expect(
            screen.getByText(
                /backfires automatically on its 4th use within 5 weeks/,
            ),
        ).toBeInTheDocument();
    });

    it('lists the conditional stories with their chances and cooldowns (house rule, 2026-11-07)', async () => {
        const user = userEvent.setup();
        render(<Docs />);

        await user.click(screen.getByRole('tab', { name: 'News & email' }));

        const table = screen.getByRole('table', {
            name: 'Conditional stories',
        });
        expect(table).toHaveTextContent("Undertaker's lights-out");
        expect(table).toHaveTextContent('The rival loses 80% of the time');
        expect(table).toHaveTextContent('Can change it');
        expect(table).toHaveTextContent('Story only');
        expect(screen.getByText(/never on Book to Win/)).toBeInTheDocument();
    });

    it('explains the Rematch Clause with the stipulations', async () => {
        const user = userEvent.setup();
        render(<Docs />);

        await user.click(screen.getByRole('tab', { name: 'Stipulations' }));

        expect(
            screen.getByRole('heading', {
                name: 'Rematch Clause (Active Effect)',
            }),
        ).toBeInTheDocument();
        expect(screen.getByText(/within 4 weeks/)).toBeInTheDocument();
        expect(screen.getByText(/25%, 50%, 75%, 85%/)).toBeInTheDocument();
    });

    it('sorts the news events by priority or name and filters them by category and card (house rule, 2026-11-21)', async () => {
        const user = userEvent.setup();
        window.history.replaceState(null, '', '/?tab=news');
        render(<Docs />);

        const order = () =>
            screen
                .getAllByTestId(/^news-event-/)
                .map((row) => row.dataset.testid);

        // Biggest news first, with each event's priority and how it varies.
        expect(order()).toEqual([
            'news-event-title_change',
            'news-event-match_result',
            'news-event-ratings_war',
        ]);
        expect(
            screen.getByTestId('news-priority-match_result'),
        ).toHaveTextContent(
            '1212 for an undercard match, 28 for the main event',
        );

        await user.click(screen.getByRole('button', { name: 'Priority' }));
        expect(order()[0]).toBe('news-event-ratings_war');

        await user.click(screen.getByRole('button', { name: 'Event' }));
        expect(order()).toEqual([
            'news-event-match_result',
            'news-event-ratings_war',
            'news-event-title_change',
        ]);

        await user.selectOptions(
            screen.getByRole('combobox', { name: /Category/ }),
            'Titles',
        );
        expect(order()).toEqual(['news-event-title_change']);

        await user.click(screen.getByRole('radio', { name: 'WWE (0)' }));
        expect(
            screen.getByText('No news events match these filters.'),
        ).toBeInTheDocument();
        expect(window.location.search).toContain('news_category=Titles');
        expect(window.location.search).toContain('news_card=wwe');

        window.history.replaceState(null, '', '/');
    });

    it('lists every news event with its category, card, tier and templates, then the emails', async () => {
        const user = userEvent.setup();
        render(<Docs />);

        await user.click(screen.getByRole('tab', { name: 'News & email' }));

        expect(
            screen.getByRole('heading', { name: 'How the news works' }),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                /a PPV\s+match, then a title match, then the main event/,
            ),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                /only with nothing else does its biggest match lead/,
            ),
        ).toBeInTheDocument();
        expect(
            within(screen.getByTestId('news-event-ratings_war')).getByText(
                'Brand battle',
            ),
        ).toBeInTheDocument();

        const result = screen.getByTestId('news-event-match_result');
        expect(result).toHaveTextContent('Raw / Smackdown or WWE');
        expect(result).toHaveTextContent(
            'ranked PPV → title → main event → gimmick',
        );
        expect(result).toHaveTextContent('winner defeats loser at show.');
        expect(
            within(result)
                .getAllByTestId('template-placeholder')
                .map((p) => p.textContent),
        ).toEqual([
            'winner',
            'loser',
            'show',
            'match',
            'winner',
            'loser',
            'winner',
            'loser',
            'show',
        ]);

        const ratings = screen.getByTestId('news-event-ratings_war');
        expect(ratings).toHaveTextContent('Not in play yet');
        expect(ratings).toHaveClass('opacity-60');

        const emails = screen.getAllByTestId('email-row');
        expect(emails).toHaveLength(2);
        expect(emails[0]).toHaveTextContent('PPV reminder');
        expect(emails[0]).toHaveTextContent('Vince McMahon');

        // House rule (2026-11-11): every body an email can have, and every
        // other way a news summary can read.
        expect(within(emails[0]).queryByTestId('email-bodies')).toBeNull();
        const bodies = within(emails[1]).getByTestId('email-bodies');
        expect(bodies).toHaveTextContent('Read the emails (1 versions)');
        expect(bodies).toHaveTextContent('A new injury (1)');
        expect(
            within(bodies)
                .getAllByTestId('template-placeholder')
                .map((p) => p.textContent),
        ).toEqual(['name', 'injury', 'weeks']);
        expect(
            screen.getByTestId('news-variants-match_result'),
        ).toHaveTextContent(
            '1 other summariesLegacywinner beat loser at show.',
        );
    });

    it('explains Sunday-start weeks, booking order, simulation and lists the PPVs', async () => {
        const user = userEvent.setup();
        render(<Docs />);

        await user.click(
            screen.getByRole('tab', { name: 'Booking and Scheduling' }),
        );

        expect(
            screen.getByText(/Raw on Monday and Smackdown on Friday/),
        ).toBeInTheDocument();
        expect(
            screen.getByRole('heading', { name: 'Booking a week' }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole('heading', { name: 'Simulate to a date' }),
        ).toBeInTheDocument();
        expect(
            screen.getByText(/The rival's shows can't be/),
        ).toBeInTheDocument();
        expect(screen.getByTestId('ppv-backlash')).toHaveTextContent(
            'Sun Apr 24, 2005',
        );
        expect(screen.getByTestId('ppv-summerslam')).toHaveTextContent(
            'Raw & Smackdown',
        );
    });

    it('explains the Active Effects box under Booking and Scheduling', async () => {
        const user = userEvent.setup();
        render(<Docs />);

        await user.click(
            screen.getByRole('tab', { name: 'Booking and Scheduling' }),
        );

        expect(
            screen.getByRole('heading', { name: 'Active Effects' }),
        ).toBeInTheDocument();
        for (const effect of [
            'Required title match:',
            '#1 contender:',
            'Last Chance:',
            'Rematch Clause:',
            'Money in the Bank:',
            'Buried Alive:',
            'Rivalry:',
            'Qualifying Matches:',
        ]) {
            expect(screen.getByText(effect)).toBeInTheDocument();
        }
        // House rule (2026-11-17): the Qualifying Matches panel.
        expect(
            screen.getByRole('heading', { name: 'Qualifying Matches' }),
        ).toBeInTheDocument();
        expect(screen.getByText('Survivor Series:')).toBeInTheDocument();
        expect(
            screen.getByText('Money in the Bank ladder:'),
        ).toBeInTheDocument();
        expect(
            screen.getByText(/nothing in it stops the card from airing/),
        ).toBeInTheDocument();
    });

    it('explains live results, the results screen and Title History under Booking and Scheduling', async () => {
        const user = userEvent.setup();
        render(<Docs />);

        expect(
            screen.queryByRole('tab', { name: 'Results & titles' }),
        ).toBeNull();
        await user.click(
            screen.getByRole('tab', { name: 'Booking and Scheduling' }),
        );

        for (const heading of [
            'Booking a week',
            'Live results',
            'The results screen',
            'Title History',
        ]) {
            expect(
                screen.getByRole('heading', { name: heading }),
            ).toBeInTheDocument();
        }
        expect(
            screen.queryByRole('heading', { name: 'Book to Win' }),
        ).toBeNull();
        expect(screen.getByText('(C)').className).toContain('text-gold');
        expect(screen.getByText('(Cpt)').className).toContain('text-gold');
        expect(screen.getByText(/marked Pending Result/)).toBeInTheDocument();
    });

    it('explains the Royal Rumble, Buried Alive and the Gauntlet, with specialties before the match tables', () => {
        render(<Docs />);

        expect(screen.queryByRole('tab', { name: 'Specialties' })).toBeNull();
        expect(
            screen.queryByRole('heading', { name: 'How finishes read' }),
        ).toBeNull();
        expect(screen.getByTestId('royal-rumble-rules')).toHaveTextContent(
            '15 entrants from Raw and 15 from Smackdown',
        );
        expect(screen.getByTestId('royal-rumble-rules')).toHaveTextContent(
            'world champion, for the world title',
        );
        expect(screen.getByTestId('buried-alive-rules')).toHaveTextContent(
            "can't be booked as anything",
        );
        expect(screen.getByTestId('buried-alive-rules')).toHaveTextContent(
            'Their contract pauses',
        );
        const headings = screen
            .getAllByRole('heading')
            .map((h) => h.textContent ?? '');
        expect(
            headings.findIndex((h) => h.startsWith('Match specialties')),
        ).toBeLessThan(headings.findIndex((h) => h.startsWith('Normal')));

        expect(screen.getByTestId('gauntlet-rules')).toHaveTextContent(
            'Four, five or six entrants in one match slot',
        );
        expect(screen.getByTestId('gauntlet-rules')).toHaveTextContent(
            "No titles, and the only stipulation is a #1 Contender's Match",
        );
        expect(screen.getByTestId('buried-weeks')).toHaveTextContent('4');
        expect(screen.getByTestId('gauntlet-rules')).toHaveTextContent(
            'from 1st Participant up',
        );
    });

    it('explains managers: required, their record, and "w/" on results', () => {
        render(<Docs />);

        const rules = screen.getByTestId('manager-rules');
        expect(rules).toHaveTextContent('Every manager slot must be filled');
        expect(rules).toHaveTextContent(
            'A manager wins or loses with their side',
        );
        expect(rules).toHaveTextContent('Snitsky w/ Eugene');
    });

    it('lists every salary tier by contract length (house rule, 2026-11-15)', async () => {
        const user = userEvent.setup();
        render(<Docs />);

        await user.click(screen.getByRole('tab', { name: 'Rosters & draft' }));

        const table = screen.getByTestId('salary-table');
        expect(table).toHaveTextContent('Male superstars');
        // A male superstar's 9 months.
        expect(table).toHaveTextContent('$180,000');
        expect(table).toHaveTextContent('$540,000');
    });

    it('explains the rival drafting teammates, from config', async () => {
        const user = userEvent.setup();
        render(<Docs />);

        await user.click(screen.getByRole('tab', { name: 'Rosters & draft' }));

        expect(screen.getByTestId('draft-teammates')).toHaveTextContent(
            '25% chance',
        );
    });

    it('explains the three ways to cash in Money in the Bank', () => {
        render(<Docs />);

        const rules = screen.getByTestId('mitb-rules');
        expect(rules).toHaveTextContent('Before the show');
        expect(rules).toHaveTextContent('During a world title match');
        expect(rules).toHaveTextContent('After a world title match');
        expect(rules).toHaveTextContent(
            'a singles match becomes a Triple Threat',
        );
    });

    it('explains morale, its thresholds and defection, from config', async () => {
        const user = userEvent.setup();
        render(<Docs />);

        await user.click(screen.getByRole('tab', { name: 'Morale' }));

        const rows = within(screen.getByTestId('morale-thresholds'))
            .getAllByRole('row')
            .slice(1)
            .map((r) => r.textContent ?? '');
        expect(rows[0]).toContain('Losing streak');
        expect(rows[0]).toContain('357');
        expect(rows[3]).toContain('Unused');
        expect(screen.getByTestId('defection-rules')).toHaveTextContent(
            '10% chance and an Upset one a 25% chance',
        );
        expect(screen.getByTestId('defection-rules')).toHaveTextContent(
            'sit out 2 weeks',
        );
    });

    it('lists the Merchandise Sponsorship deals with their odds', async () => {
        const user = userEvent.setup();
        render(<Docs />);

        await user.click(screen.getByRole('tab', { name: 'Promos' }));

        const tiers = screen.getByTestId('merchandise-tiers');
        expect(tiers).toHaveTextContent('80%, 70%, 50%, 25%');
        expect(tiers).toHaveTextContent('$10,000');
        expect(tiers).toHaveTextContent('$100,000');
    });

    it("draws Inactive Superstar's recovery as green bars", async () => {
        const user = userEvent.setup();
        render(<Docs />);

        await user.click(screen.getByRole('tab', { name: 'Promos' }));

        const bars = within(
            screen.getByTestId('promo-inactive_superstar'),
        ).getByRole('img', { name: 'Recovers 2 fatigue bars' });
        const filled = bars.querySelectorAll('[data-state="filled"]');
        expect(filled).toHaveLength(2);
        expect(filled[0].className).toContain('bg-zone-safe');
        expect(
            within(
                screen.getByTestId('promo-interference_promotion'),
            ).getByRole('img', { name: 'Adds 2 fatigue bars' }),
        ).toBeInTheDocument();
    });

    it('explains both ways to build the rosters and lists the WWE rosters', async () => {
        const user = userEvent.setup();
        render(<Docs />);

        await user.click(screen.getByRole('tab', { name: 'Rosters & draft' }));

        expect(screen.getByText('Manual draft pick')).toBeInTheDocument();
        expect(screen.getByText('Use WWE roster')).toBeInTheDocument();
        expect(
            screen.getByText(/Legends can't be drafted/),
        ).toBeInTheDocument();
        expect(screen.getByText('WWE roster: Raw (2)')).toBeInTheDocument();
        expect(
            screen.getByText('WWE roster: Smackdown (1)'),
        ).toBeInTheDocument();
        expect(screen.getByText('Trish Stratus')).toHaveAttribute(
            'data-tone',
            'diva',
        );
        expect(screen.getByText('Rey Mysterio')).toHaveAttribute(
            'data-tone',
            'cruiser',
        );
    });

    it('explains fan attendance: the draw score, crowds, gate and SummerSlam', async () => {
        const user = userEvent.setup();
        render(<Docs />);

        await user.click(screen.getByRole('tab', { name: 'Fan attendance' }));

        const ranges = screen.getByTestId('attendance-ranges');
        expect(ranges).toHaveTextContent('Weekly show5,000–20,000$30');
        expect(ranges).toHaveTextContent('Brand-only PPV10,000–30,000$50');
        expect(ranges).toHaveTextContent('20,000–50,000$75');
        expect(
            screen.getByText(/For now it's shown, not paid/),
        ).toBeInTheDocument();

        const factors = screen.getByTestId('attendance-factors');
        expect(factors).toHaveTextContent(
            'Match 1 booked 3, the Main Event booked 3, every match slot booked 4.',
        );
        expect(factors).toHaveTextContent(
            'a world title on the line 10 or another title 6',
        );
        expect(factors).toHaveTextContent(
            '10 for each rivalry at 60+ heat whose rivals meet on the card (up to 20)',
        );
        expect(factors).toHaveTextContent('1+ Legends: 8, 2+ Legends: 15');
        expect(factors).toHaveTextContent('5+ wins: 5, 10+ wins: 10');
        expect(factors).toHaveTextContent(
            'Interference or Slander: 10 for a success, -10 for a backfire',
        );
        expect(factors).toHaveTextContent('6 for a success, -2 for a failure');
        expect(factors).toHaveTextContent('Repeated matches');
        expect(factors).toHaveTextContent('-2 for each match slot');
        expect(factors).toHaveTextContent('up to -12');

        expect(
            screen.getByRole('heading', { name: 'Shared PPV cards' }),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                /it books Match 1, Match 3, Match 5 and the main event/,
            ),
        ).toBeInTheDocument();
    });

    it('explains that a PPV airs before the weekly show is booked', async () => {
        const user = userEvent.setup();
        render(<Docs />);

        await user.click(
            screen.getByRole('tab', { name: 'Booking and Scheduling' }),
        );

        expect(screen.getByTestId('ppv-night-first')).toHaveTextContent(
            'A PPV week airs in two steps.',
        );
        expect(screen.getByTestId('ppv-night-first')).toHaveTextContent(
            "Then the News opens with the PPV night's news",
        );
        expect(
            screen.getByText(/Continue opens the News with that night's news/),
        ).toBeInTheDocument();
        expect(screen.getByTestId('wrestlemania-week')).toHaveTextContent(
            'WrestleMania week has no weekly shows.',
        );
    });

    it('explains the WrestleMania season draft and who earns each tag', async () => {
        const user = userEvent.setup();
        render(<Docs />);

        await user.click(
            screen.getByRole('tab', { name: 'Booking and Scheduling' }),
        );

        const rules = screen.getByTestId('redraft-rules');
        expect(rules).toHaveTextContent('drafts 5 superstars from the other');
        expect(rules).toHaveTextContent(
            'Every champion, singles or tag, is exempt.',
        );
        expect(rules).toHaveTextContent(
            'Injured superstars, minor or serious, can still be drafted.',
        );
        expect(rules).toHaveTextContent(
            'Immunity tag: the brand whose weekly shows drew more fans',
        );
        expect(rules).toHaveTextContent(
            'Manual draft pick: the brand that won the WrestleMania interbrand series',
        );
    });

    it("explains the rival's #1 Contender's Match and Winner Takes All", async () => {
        const user = userEvent.setup();
        render(<Docs />);

        await user.click(screen.getByRole('tab', { name: 'Rival GM' }));

        const rule = screen.getByTestId('rival-new-stipulations');
        expect(rule).toHaveTextContent("#1 Contender's Match for it (10%)");
        expect(rule).toHaveTextContent('8% on a weekly show, 20% on a PPV');
        expect(rule).toHaveTextContent('three (50% of the time)');
    });

    it('explains how the rival GM books, promotes, signs and trades', async () => {
        const user = userEvent.setup();
        render(<Docs />);

        await user.click(screen.getByRole('tab', { name: 'Rival GM' }));

        expect(screen.getByRole('tab', { name: 'Rival GM' })).toHaveAttribute(
            'aria-selected',
            'true',
        );
        expect(
            screen.getByText(/nobody ends it above 70%/),
        ).toBeInTheDocument();
        expect(screen.getByText(/in one of 7 shapes only/)).toBeInTheDocument();
        expect(
            screen.getByText(/3 weeks 10%, 5 weeks 30%, 6 weeks 60%/),
        ).toBeInTheDocument();
        expect(screen.getByText(/at most 7 on its/)).toBeInTheDocument();

        // Its draft rules stay with the draft.
        await user.click(screen.getByRole('tab', { name: 'Rosters & draft' }));

        expect(
            screen.getByText(/stops chasing its division after 12/),
        ).toBeInTheDocument();
        expect(screen.queryByText(/nobody ends it above 70%/)).toBeNull();
    });

    it("lists every promo's story situations and their variants", async () => {
        const user = userEvent.setup();
        render(<Docs />);

        await user.click(screen.getByRole('tab', { name: 'News & email' }));

        const promo = screen.getByTestId('promo-stories-interview_space');
        expect(promo).toHaveTextContent('Interview Space');
        expect(promo).toHaveTextContent('Success, then won their match (1)');
        expect(promo).toHaveTextContent('talks the talk');
    });

    it('explains quiet weeks and lists every quiet-week story', async () => {
        const user = userEvent.setup();
        render(<Docs />);

        await user.click(screen.getByRole('tab', { name: 'News & email' }));

        expect(
            screen.getByText(/The News page is never empty/),
        ).toBeInTheDocument();
        const tickets = screen.getByTestId('quiet-stories-tickets');
        expect(tickets).toHaveTextContent('WWE headline: tickets on sale');
        expect(tickets).toHaveTextContent('A PPV airs next (named) (1)');
        expect(tickets).toHaveTextContent('Tickets on sale now for');
        // A budget line has no headline of its own, only the sentence.
        expect(screen.getByTestId('quiet-stories-spotlight')).toHaveTextContent(
            'books look healthy',
        );
    });
});

describe('Injury tables sorting (2026-11-20)', () => {
    const injury = (label: string, min: number, max: number) => ({
        label,
        min_weeks: min,
        max_weeks: max,
        escalates_to: null,
    });

    it('sorts by duration by default, and by Injury or Duration on click', async () => {
        const user = userEvent.setup();
        const before = props.injuries;
        props.injuries = {
            minor: [
                injury('Sprained Wrist', 3, 5),
                injury('Bruised Ribs', 1, 3),
                injury('Twisted Ankle', 2, 4),
            ],
            serious: [],
        } as typeof props.injuries;

        try {
            window.history.replaceState(null, '', '/?tab=injuries');
            render(<Docs />);

            const table = () =>
                screen
                    .getAllByRole('table')
                    .find((t) => within(t).queryByText('Bruised Ribs'))!;
            const names = () =>
                within(table())
                    .getAllByRole('row')
                    .slice(1)
                    .map((r) => r.querySelector('td')?.textContent);
            const header = (name: string) =>
                within(table()).getByRole('button', { name });

            expect(names()).toEqual([
                'Bruised Ribs',
                'Twisted Ankle',
                'Sprained Wrist',
            ]);
            expect(header('Duration').closest('th')).toHaveAttribute(
                'aria-sort',
                'ascending',
            );

            await user.click(header('Duration'));
            expect(names()).toEqual([
                'Sprained Wrist',
                'Twisted Ankle',
                'Bruised Ribs',
            ]);

            await user.click(header('Injury'));
            expect(names()).toEqual([
                'Bruised Ribs',
                'Sprained Wrist',
                'Twisted Ankle',
            ]);
            expect(window.location.search).toContain('minor_sort=injury');
        } finally {
            props.injuries = before;
        }
    });
});

describe('Career setup and leaving (2026-11-21)', () => {
    it('explains the two setup steps and the logo asking before leaving', async () => {
        const user = userEvent.setup();
        render(<Docs />);

        await user.click(screen.getByRole('tab', { name: 'Rosters & draft' }));
        expect(screen.getByTestId('setup-steps-docs')).toHaveTextContent(
            '1 Draft your roster, then 2 Crown your champions',
        );

        await user.click(
            screen.getByRole('tab', { name: 'Booking and Scheduling' }),
        );
        expect(screen.getByTestId('save-checkpoints')).toHaveTextContent(
            "with progress that isn't saved yet, it asks first",
        );
    });
});
