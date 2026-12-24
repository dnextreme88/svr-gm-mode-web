import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import Financials from '@/pages/gm/financials';

const { router } = vi.hoisted(() => ({
    router: {
        post: vi.fn(),
        get: vi.fn(),
    },
}));

const match = (name: string, cost: number) => ({
    category: 'match_cost',
    group: 'match_cost',
    label: 'Match Costs',
    memo: `${name} (Backlash)`,
    amount: -cost,
});

const entry = (memo: string, amount: number) => ({
    memo,
    amount,
});

const line = (
    key: string,
    label: string,
    entries: Array<ReturnType<typeof entry>> = [],
) => ({
    key,
    label,
    entries,
    amount: entries.reduce((sum, e) => sum + e.amount, 0),
});

const props = {
    game: {
        id: 1,
        week: 6,
        budget: 14_470_000,
        player_brand: 'smackdown',
        deficit: {
            blocked: false,
            weeks: 0,
        },
    },
    brand: 'smackdown',
    balance: 14_470_000,
    statement: {
        week: 4,
        season: 1,
        season_week: 4,
        title: 'Backlash + Friday Night Smackdown',
        groups: [
            {
                key: '4:ppv',
                name: 'Backlash',
                ppv: true,
                crowd: 24310,
                total: 1_045_500,
                lines: [
                    {
                        category: 'show_income',
                        group: 'show_income',
                        label: 'Live Attendance',
                        memo: 'Gate: Backlash (24,310 fans)',
                        amount: 1_215_500,
                    },
                    {
                        category: 'show_production',
                        group: 'show_production',
                        label: 'Show production',
                        memo: 'Production: Backlash',
                        amount: -100_000,
                    },
                    match('Ladder', 30_000),
                    match('Hardcore', 40_000),
                ],
            },
            {
                key: '4:smackdown',
                name: 'Friday Night Smackdown',
                ppv: false,
                crowd: 12000,
                total: 150_000,
                lines: [
                    {
                        category: 'promo_income',
                        group: 'promos',
                        label: 'Promos',
                        memo: 'Advertising payout',
                        amount: 200_000,
                    },
                    {
                        category: 'promo_cost',
                        group: 'promos',
                        label: 'Promos',
                        memo: 'Slander Promotion promo',
                        amount: -50_000,
                    },
                ],
            },
            {
                key: 'week',
                name: 'Week-wide',
                ppv: false,
                crowd: null,
                total: -500_000,
                lines: [
                    {
                        category: 'contract_upkeep',
                        group: 'contract_upkeep',
                        label: 'Superstar salaries',
                        memo: 'Salaries (30 superstars)',
                        amount: -480_000,
                    },
                    {
                        category: 'medical_rehab',
                        group: 'medical_rehab',
                        label: 'Medical Rehab',
                        memo: 'Medical rehab (2 minor, 1 serious injuries)',
                        amount: -20_000,
                    },
                ],
            },
        ],
        from: 'April 24',
        to: 'April 30',
        sections: [
            {
                key: 'income',
                label: 'Income',
                lines: [
                    line('television', 'Television Revenue'),
                    line('attendance', 'Live Attendance', [
                        entry('Gate: Backlash (24,310 fans)', 1_215_500),
                    ]),
                    line('advertising', 'Advertising Income', [
                        entry('Advertising payout', 200_000),
                    ]),
                ],
            },
            {
                key: 'show_cost',
                label: 'Show Cost',
                lines: [
                    line('matches', 'Match Costs', [
                        entry('Ladder (Backlash)', -30_000),
                        entry('Hardcore (Backlash)', -40_000),
                    ]),
                    line('promos', 'Promo Costs', [
                        entry('Slander Promotion promo', -50_000),
                    ]),
                ],
            },
            {
                key: 'production',
                label: 'Production Costs',
                lines: [
                    line('arena', 'Arena Costs', [
                        entry('Arena Costs: Backlash', -36_000),
                    ]),
                ],
            },
        ],
        beginning_balance: 13_774_500,
        ending_balance: 14_470_000,
        starting_budget: 0,
        income: 1_415_500,
        expenses: -720_000,
        net: 695_500,
    },
    history: [3, 4, 5].map((w) => ({
        week_number: w,
        season: 1,
        season_week: w,
        ppv: w === 4 ? 'Backlash' : null,
        income: 500_000,
        expenses: -400_000,
        net: w === 4 ? 695_500 : 100_000,
        balance: 14_000_000 + w,
    })),
    deficit_choices: [],
};

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    Link: ({
        children,
        preserveScroll: _p,
        ...rest
    }: {
        children: ReactNode;
        href: string;
        preserveScroll?: boolean;
    }) => <a {...rest}>{children}</a>,
    router,
    usePage: () => ({ props }),
}));

describe('Financials', () => {
    it('opens on the income statement (house rule, 2026-12-24)', () => {
        render(<Financials />);

        const statement = screen.getByTestId('income-statement');
        expect(statement).toHaveTextContent('for the week of April 24');
        expect(statement).toHaveTextContent('Beginning Balance$13,774,500');
        expect(statement).toHaveTextContent(
            'End of Week Balance (April 30)$14,470,000',
        );
        expect(statement).toHaveTextContent('Total Income+$1,415,500');
        expect(statement).toHaveTextContent('Total Expenses−$720,000');
        expect(statement).toHaveTextContent('Net Profit+$695,500');
        // A line with nothing on it still shows.
        expect(
            screen.getByText('Television Revenue').closest('li'),
        ).toHaveTextContent('Television Revenue$0');
        expect(screen.queryByTestId('night-4:ppv')).toBeNull();
    });

    it('opens a statement line to its entries', async () => {
        const user = userEvent.setup();
        render(<Financials />);

        const toggle = screen.getByRole('button', { name: /Match Costs/ });
        expect(toggle).toHaveTextContent('−$70,000');
        await user.click(toggle);
        expect(toggle).toHaveAttribute('aria-expanded', 'true');
        expect(screen.getByTestId('statement-matches')).toHaveTextContent(
            'Ladder (Backlash)',
        );
    });

    it('calls the balance of a week still being played “so far”', () => {
        props.game.week = 4;

        try {
            render(<Financials />);

            expect(screen.getByTestId('income-statement')).toHaveTextContent(
                'Balance so far',
            );
        } finally {
            props.game.week = 6;
        }
    });

    it('groups the week by night, then week-wide lines', async () => {
        const user = userEvent.setup();
        render(<Financials />);
        await user.click(screen.getByRole('button', { name: 'By night' }));

        const ppv = screen.getByTestId('night-4:ppv');
        expect(ppv).toHaveTextContent('Backlash');
        expect(ppv).toHaveTextContent('24,310 fans');
        expect(ppv).toHaveTextContent('+$1,045,500');
        expect(screen.getByTestId('night-week')).toHaveTextContent(
            'Superstar salaries',
        );
        expect(
            screen.getByText('Backlash + Friday Night Smackdown'),
        ).toBeInTheDocument();
    });

    it('adds a night’s promos into one line that opens to show each', async () => {
        const user = userEvent.setup();
        render(<Financials />);
        await user.click(screen.getByRole('button', { name: 'By night' }));

        const promos = screen.getByTestId('statement-promos');
        const toggle = within(promos).getByRole('button', { name: /Promos/ });
        expect(toggle).toHaveTextContent('+$150,000');
        expect(toggle).toHaveAttribute('aria-expanded', 'false');

        await user.click(toggle);
        expect(toggle).toHaveAttribute('aria-expanded', 'true');
        expect(promos).toHaveTextContent('Advertising payout');
    });

    it('keeps the week when switching brand, and steps between weeks', () => {
        render(<Financials />);

        const brands = screen.getByRole('group', { name: 'Brand' });
        const rival = within(brands).getByRole('link', { name: /Raw/ });
        expect(rival.getAttribute('href')).toContain('brand=raw');
        expect(rival.getAttribute('href')).toContain('week=4');

        expect(
            screen
                .getByRole('link', { name: 'Previous week' })
                .getAttribute('href'),
        ).toContain('week=3');
        expect(
            screen
                .getByRole('link', { name: 'Next week' })
                .getAttribute('href'),
        ).toContain('week=5');
    });

    it('hides a week button with nowhere to go (house rule, 2026-11-20)', () => {
        const week = props.statement.week;
        props.statement.week = 5;

        try {
            render(<Financials />);

            const nav = screen.getByRole('navigation', { name: 'Week' });
            expect(
                within(nav).getByRole('link', { name: 'Previous week' }),
            ).toBeInTheDocument();
            expect(
                within(nav).queryByRole('link', { name: 'Next week' }),
            ).toBeNull();
        } finally {
            props.statement.week = week;
        }
    });

    it('opens a week from the season trend', async () => {
        const user = userEvent.setup();
        render(<Financials />);

        await user.click(screen.getByRole('button', { name: /Week 5: net/ }));
        expect(router.get).toHaveBeenCalledWith(
            expect.stringContaining('week=5'),
            {},
            expect.anything(),
        );
    });
});

describe('Financials after an aired week (house rule, 2026-11-17)', () => {
    it('offers Back to Schedule on any week opened from the menu', () => {
        render(<Financials />);

        expect(
            screen.getByRole('link', { name: 'Back to Schedule' }),
        ).toHaveAttribute('href', '/gm/saves/1/schedule');
        expect(
            screen.queryByRole('link', { name: 'Continue to News' }),
        ).toBeNull();
    });

    it('continues to the News on the week just aired', () => {
        Object.assign(props, { wrap_up: true });

        try {
            render(<Financials />);

            expect(
                screen.getByRole('link', { name: 'Continue to News' }),
            ).toHaveAttribute('href', '/gm/saves/1/news?wrap=1');
            // House rule (2026-11-20): no week buttons while it wraps up.
            const nav = screen.getByRole('navigation', { name: 'Week' });
            expect(within(nav).queryAllByRole('link')).toHaveLength(0);
            // Fix (2026-11-21): the rival's books stay in wrap-up mode.
            const brands = screen.getByRole('group', { name: 'Brand' });
            expect(
                within(brands).getByRole('link', { name: /Raw/ }),
            ).toHaveAttribute('href', expect.stringContaining('wrap=1'));
        } finally {
            Object.assign(props, { wrap_up: false });
        }
    });
});
