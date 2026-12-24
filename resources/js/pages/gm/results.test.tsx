import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Results, { NEXT_MATCH_DELAY_MS } from '@/pages/gm/results';
import type { MatchOutcome, PendingMatch, ResultPromo } from '@/types/gm';

function outcome(
    position: number,
    winners: string[],
    losers: string[],
    overrides: Partial<MatchOutcome> = {},
): MatchOutcome {
    return {
        id: position,
        position,
        match_type: 'Normal Matches — No Manager',
        winners,
        winners_label: winners.join(' & '),
        losers,
        loser_sides: losers.map((side) => side.split(' & ')),
        booked: false,
        champions: [],
        captains: [],
        managers: [],
        method: 'pinfall',
        method_label: 'Pinfall',
        finish_event: null,
        finish_label: null,
        summary: `${winners.join(' & ')} wins.`,
        title: null,
        title_banner: null,
        stipulation: null,
        stipulation_outcome: null,
        rating: null,
        fan_delta: null,
        ...overrides,
    };
}

const props = {
    game: {
        id: 1,
        fatigue_config: {
            bar_size: 10,
            safe_max: 70,
            serious_at: 100,
            max: 100,
        },
    },
    week_number: 1,
    new_emails: 0,
    shows: [
        {
            id: 7,
            name: 'Monday Night Raw',
            show_type: 'weekly',
            brand: 'raw',
            status: 'aired',
            week_number: 1,
            ppv_event_id: null,
            match_slot_count: 6,
            promo_slot_count: 2,
            outcomes: [
                outcome(
                    1,
                    ['Chris Masters', 'Kurt Angle'],
                    ['Big Show & Danny Basham'],
                    {
                        method_label: 'Count-out',
                        title: 'World Tag Team Championship',
                        champions: ['Big Show', 'Danny Basham'],
                    },
                ),
                outcome(2, ['Kane'], ['Carlito']),
            ],
            fatigue: [
                {
                    id: 11,
                    name: 'Zack Ryder',
                    roster_type: 'superstar',
                    weight_class: 'heavyweight',
                    start: 0,
                    after_shows: 10,
                    end: 0,
                    recovered_bars: 2,
                    rested: false,
                },
                {
                    id: 10,
                    name: 'Kane',
                    roster_type: 'superstar',
                    weight_class: 'ultra_heavyweight',
                    start: 20,
                    after_shows: 60,
                    end: 40,
                    recovered_bars: 2,
                    rested: false,
                },
            ],
        },
    ],
};

function pending(
    position: number,
    sides: string[][],
    overrides: Partial<PendingMatch> = {},
): PendingMatch {
    return {
        id: 100 + position,
        pending: true,
        is_next: false,
        position,
        match_type: 'Normal Matches — No Manager',
        win_condition: null,
        sides: sides.map((names, side) => ({
            side,
            members: names.map((name, i) => ({
                id: side * 10 + i + 1,
                name,
                roster_type: 'superstar',
                weight_class: 'heavyweight',
            })),
        })),
        managers: [],
        referee: null,
        title: null,
        stipulation: null,
        champions: [],
        captains: [],
        ...overrides,
    };
}

function promo(
    position: number,
    beforePosition: number,
    status: ResultPromo['status'],
): ResultPromo {
    return {
        position,
        before_position: beforePosition,
        type: 'Interview Space',
        status,
        targets: [
            {
                id: 20,
                name: 'Rob Van Dam',
                roster_type: 'superstar',
                weight_class: 'heavyweight',
            },
        ],
    };
}

const page: { props: Record<string, unknown> } = { props };
const post = vi.fn();
const visit = vi.fn();
const reload = vi.fn();
const requestJson = vi.hoisted(() => vi.fn(async () => ({})));

vi.mock('@/lib/http', () => ({ requestJson }));

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    router: {
        post: (...args: unknown[]) => post(...args),
        visit: (...args: unknown[]) => visit(...args),
        reload: (...args: unknown[]) => reload(...args),
    },
    Link: ({
        children,
        href,
        className,
        onStart,
        onFinish: _onFinish,
        ...rest
    }: {
        children: ReactNode;
        href: string;
        className?: string;
        onStart?: () => void;
        onFinish?: () => void;
    }) => (
        <a
            href={href}
            className={className}
            onClick={(e) => {
                e.preventDefault();
                visit(href, { onStart });
            }}
            {...rest}
        >
            {children}
        </a>
    ),
    usePage: () => ({ props: page.props }),
}));

afterEach(() => {
    vi.useRealTimers();
    page.props = props;
    post.mockReset();
});

describe('Results page', () => {
    it('continues to the week’s Financials from the week just aired, and says so (2026-11-17)', async () => {
        const user = userEvent.setup();
        page.props = {
            ...props,
            airing: false,
            wrapping_up: true,
        };
        visit.mockImplementation(
            (_url: string, options: { onStart?: () => void }) =>
                options.onStart?.(),
        );

        render(<Results />);
        await user.click(
            screen.getByRole('link', { name: 'Continue to Financials' }),
        );

        expect(visit).toHaveBeenCalledWith(
            expect.stringMatching(/\/financials\?wrap=1$/),
            expect.anything(),
        );
        const link = screen.getByRole('link', {
            name: /Continuing to Financials…/,
        });
        expect(link).toHaveAttribute('aria-disabled', 'true');
        expect(link).toHaveAttribute('aria-busy', 'true');
    });

    it('keeps a plain Continue link on a past week', () => {
        page.props = {
            ...props,
            airing: false,
            wrapping_up: false,
        };

        render(<Results />);

        expect(screen.getByRole('link', { name: 'Continue' })).toBeVisible();
    });

    it('lists every result with a chevron and no Enter-to-continue prompt', () => {
        render(<Results />);

        expect(
            screen.getByRole('heading', { name: 'Monday Night Raw' }).className,
        ).toContain('text-2xl');
        // The list's title chip (the outcome card's heading names it too).
        const chip = screen
            .getAllByText('World Tag Team Championship')
            .find((el) => !screen.getByTestId('result-detail').contains(el));
        expect(chip?.className).toContain('text-gold-hot');
        expect(screen.queryByText(/press enter/i)).toBeNull();
        // The card always shows a match: the first one here.
        expect(
            within(screen.getByTestId('result-detail')).getByText('1 / 2'),
        ).toBeInTheDocument();
    });

    it('shows a stipulation below the match only when it has one', () => {
        page.props = {
            ...props,
            shows: [
                {
                    ...props.shows[0],
                    outcomes: [
                        outcome(
                            1,
                            ['Booker T & JBL'],
                            ['Randy Orton & Chavo Guerrero'],
                            {
                                stipulation: 'loser_leaves_show',
                                stipulation_outcome:
                                    'Randy Orton & Chavo Guerrero leaves Smackdown',
                            },
                        ),
                        outcome(2, ['Kane'], ['Carlito']),
                        pending(3, [['Edge'], ['John Cena']], {
                            stipulation: 'last_chance',
                        }),
                    ],
                },
            ],
        };
        render(<Results />);

        const decided = screen.getByTestId('stipulation-7-1');
        expect(decided).toHaveTextContent(
            'Loser Leaves ShowRandy Orton & Chavo Guerrero leaves Smackdown',
        );
        expect(
            within(screen.getByTestId('result-7-1')).queryByText(/^·/),
        ).toBeNull();

        expect(screen.queryByTestId('stipulation-7-2')).toBeNull();

        expect(screen.getByTestId('stipulation-7-3')).toHaveTextContent(
            /^Last Chance Match$/,
        );
    });

    it('opens a result’s card from its chevron and steps through with the arrows', async () => {
        const user = userEvent.setup();
        render(<Results />);

        await user.click(
            screen.getByRole('button', {
                name: /^Show details for Monday Night Raw match 1:/,
            }),
        );

        const detail = screen.getByTestId('result-detail');
        expect(within(detail).getByText('1 / 2').className).toContain(
            'text-lg',
        );
        expect(
            within(detail).getByRole('heading', {
                name: 'Chris Masters & Kurt Angle',
            }),
        ).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Next result' }));
        expect(within(detail).getByText('2 / 2')).toBeInTheDocument();
        expect(
            within(detail).getByRole('heading', { name: 'Kane' }),
        ).toBeInTheDocument();

        // Wraps around both ways.
        await user.click(screen.getByRole('button', { name: 'Next result' }));
        expect(within(detail).getByText('1 / 2')).toBeInTheDocument();
        await user.click(
            screen.getByRole('button', { name: 'Previous result' }),
        );
        expect(within(detail).getByText('2 / 2')).toBeInTheDocument();
    });

    it('steps with the arrow keys, and picking the open match again keeps it', async () => {
        const user = userEvent.setup();
        render(<Results />);

        await user.click(
            screen.getByRole('button', {
                name: /^Show details for Monday Night Raw match 1:/,
            }),
        );
        await user.keyboard('{ArrowRight}');
        expect(screen.getByText('2 / 2')).toBeInTheDocument();

        const row = screen.getByRole('button', {
            name: /^Show details for Monday Night Raw match 2:/,
        });
        expect(row).toHaveAttribute('aria-current', 'true');

        // No toggle: the card stays on match 2.
        await user.click(row);
        expect(
            within(screen.getByTestId('result-detail')).getByText('2 / 2'),
        ).toBeInTheDocument();
    });

    it('moves on to the next match 5 seconds after one is decided', async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        const user = userEvent.setup({
            advanceTimers: vi.advanceTimersByTime,
        });
        const live = (
            first: MatchOutcome | PendingMatch,
            nextIsNext: boolean,
        ) => ({
            ...props,
            airing: true,
            shows: [
                {
                    ...props.shows[0],
                    outcomes: [
                        first,
                        pending(2, [['Edge'], ['John Cena']], {
                            is_next: nextIsNext,
                        }),
                    ],
                },
            ],
        });

        page.props = live(
            pending(1, [['Kane'], ['Carlito']], { is_next: true }),
            false,
        );
        const { rerender } = render(<Results />);
        const detail = () => screen.getByTestId('result-detail');

        // On air, the card opens on the match to decide.
        expect(within(detail()).getByText(/Kane/)).toBeInTheDocument();
        await user.click(
            within(detail()).getByRole('button', { name: 'Simulate match' }),
        );
        expect(post).toHaveBeenCalledTimes(1);

        // The result comes back: it stays up first…
        page.props = live(outcome(1, ['Kane'], ['Carlito'], { id: 101 }), true);
        rerender(<Results />);
        act(() => {
            post.mock.calls[0][2].onFinish();
        });
        expect(
            within(detail()).getByRole('heading', { name: 'Kane' }),
        ).toBeInTheDocument();

        act(() => {
            vi.advanceTimersByTime(NEXT_MATCH_DELAY_MS - 100);
        });
        expect(
            within(detail()).getByRole('heading', { name: 'Kane' }),
        ).toBeInTheDocument();

        // …then the next match to decide takes its place.
        act(() => {
            vi.advanceTimersByTime(200);
        });
        expect(
            within(detail()).getByRole('button', { name: 'Simulate match' }),
        ).toBeInTheDocument();
        expect(within(detail()).getByText(/John Cena/)).toBeInTheDocument();
    });

    it('continues to the News page', () => {
        render(<Results />);

        expect(screen.getByRole('link', { name: 'Continue' })).toHaveAttribute(
            'href',
            expect.stringContaining('/news'),
        );
    });

    it('shows a PPV night’s fatigue in two stages, before anyone recovers', () => {
        vi.useFakeTimers();
        page.props = {
            ...props,
            shows: [
                {
                    ...props.shows[0],
                    fatigue: props.shows[0].fatigue.map((w) => ({
                        ...w,
                        end: null,
                        recovered_bars: 0,
                    })),
                },
            ],
        };
        render(<Results />);

        const stages = screen.getByRole('list', { name: 'Fatigue stage' });
        expect(within(stages).getAllByRole('listitem')).toHaveLength(2);
        expect(stages).not.toHaveTextContent('After recovery');
        expect(screen.getByTestId('recovery-pending')).toHaveTextContent(
            'Everyone recovers at the end of the week',
        );
        expect(screen.getByTestId('fatigue-10')).not.toHaveTextContent(
            'Recovered',
        );
        expect(
            screen.queryByText('Nobody wrestled or cut a promo on this show.'),
        ).toBeNull();
    });

    it('shows a serious injury instead of recovery, and a minor one beside it', () => {
        vi.useFakeTimers();
        page.props = {
            ...props,
            shows: [
                {
                    ...props.shows[0],
                    fatigue: [
                        {
                            ...props.shows[0].fatigue[1],
                            start: 80,
                            after_shows: 110,
                            end: 90,
                            injury: {
                                severity: 'serious',
                                label: 'Torn ACL',
                            },
                        },
                        {
                            ...props.shows[0].fatigue[0],
                            start: 60,
                            after_shows: 80,
                            end: 60,
                            injury: {
                                severity: 'minor',
                                label: 'Sprained Wrist',
                            },
                        },
                    ],
                },
            ],
        };
        render(<Results />);

        const kane = screen.getByTestId('fatigue-10');
        const ryder = screen.getByTestId('fatigue-11');

        // After the show: all bars full and a red 110% Injury.
        act(() => {
            vi.advanceTimersByTime(1100);
        });
        expect(within(kane).getByRole('meter')).toHaveAttribute(
            'aria-valuenow',
            '110',
        );
        expect(kane).toHaveTextContent('110%Injury');
        expect(
            within(kane)
                .getByRole('meter')
                .querySelectorAll('[data-state="filled"]'),
        ).toHaveLength(10);

        act(() => {
            vi.advanceTimersByTime(1100);
        });
        expect(within(kane).queryByRole('meter')).toBeNull();
        expect(within(kane).getByTestId('injury-10')).toHaveTextContent(
            'Serious Injury: Torn ACL!',
        );
        expect(kane).toHaveTextContent('80% → 110% → Injured');

        // A minor injury still recovers, with the injury beside it.
        expect(within(ryder).getByRole('meter')).toHaveAttribute(
            'aria-valuenow',
            '60',
        );
        expect(within(ryder).getByTestId('injury-11')).toHaveTextContent(
            'Minor Injury: Sprained Wrist!',
        );
        expect(ryder).toHaveTextContent('60% → 80% → 60%');
    });

    it('animates each wrestler’s fatigue: going in, after the show, after recovery', () => {
        vi.useFakeTimers();
        render(<Results />);

        const kane = screen.getByTestId('fatigue-10');
        const meter = () => within(kane).getByRole('meter');
        expect(meter()).toHaveAttribute('aria-valuenow', '20');

        act(() => {
            vi.advanceTimersByTime(1100);
        });
        expect(meter()).toHaveAttribute('aria-valuenow', '60');

        act(() => {
            vi.advanceTimersByTime(1100);
        });
        expect(meter()).toHaveAttribute('aria-valuenow', '40');
        expect(kane).toHaveTextContent('−2 bars');
    });

    it('labels each result M1, M2… and the main event', () => {
        render(<Results />);

        expect(screen.getByTestId('match-label-7-1')).toHaveTextContent('M1');
        expect(screen.getByTestId('match-label-7-2')).toHaveTextContent('M2');
    });

    it('labels the last slot on the card as the main event', () => {
        props.shows[0].outcomes[1].position = 6;
        render(<Results />);
        props.shows[0].outcomes[1].position = 2;

        expect(screen.getByTestId('match-label-7-6')).toHaveTextContent(
            'Main Event',
        );
    });

    it('makes the whole row the hover target, filled with the brand colour', () => {
        render(<Results />);

        const row = screen.getByRole('button', {
            name: /^Show details for Monday Night Raw match 1:/,
        });
        // The row button holds the participants, the method and the chevron.
        expect(row.className).toContain('hover:bg-brand');
        expect(row.className).toContain('w-full');
        expect(row).toHaveTextContent('Chris Masters & Kurt Angle');
        expect(row).toHaveTextContent('Count-out');
        expect(
            within(row).getByTestId('result-chevron').getAttribute('class'),
        ).toContain('size-6');
    });

    it('draws M1, M2… in the win condition’s grey, not as a red chip', () => {
        render(<Results />);

        const label = screen.getByTestId('match-label-7-1');
        expect(label.className).toContain('gm-label');
        expect(label.className).toContain('text-ink-dim');
        expect(label.className).not.toContain('bg-brand');
    });

    it('lists fatigue alphabetically and shows a replay icon', () => {
        render(<Results />);

        const names = screen
            .getAllByTestId(/^fatigue-\d+$/)
            .map((row) => row.querySelector('span')?.textContent);
        expect(names).toEqual(['Kane', 'Zack Ryder']);
        expect(
            screen.getByRole('button', { name: 'Replay' }).querySelector('svg'),
        ).not.toBeNull();
    });

    it('tags the champions going into a title match with (C)', () => {
        page.props = {
            ...props,
            shows: [
                {
                    ...props.shows[0],
                    outcomes: [
                        outcome(1, ['John Cena'], ['Edge'], {
                            title: 'WWE Championship',
                            champions: ['Edge'],
                        }),
                    ],
                },
            ],
        };
        render(<Results />);

        const row = screen.getByTestId('result-7-1');
        expect(row).toHaveTextContent('John Cenadef.Edge(C)(champion)');
        const tag = within(row).getByText('(C)').parentElement!;
        expect(tag.className).toContain('text-gold');
        expect(tag.className).toContain('text-sm');
    });

    it('tags each team captain in a Captain Fall match with (Cpt)', () => {
        page.props = {
            ...props,
            shows: [
                {
                    ...props.shows[0],
                    outcomes: [
                        outcome(
                            1,
                            ['Tommy Dreamer', 'Kane', 'Kurt Angle'],
                            ['Christian & Rhino & Spike Dudley'],
                            { captains: ['Tommy Dreamer', 'Christian'] },
                        ),
                    ],
                },
            ],
        };
        render(<Results />);

        const row = screen.getByTestId('result-7-1');
        expect(row).toHaveTextContent(
            'Tommy Dreamer(Cpt)(captain) & Kane & Kurt Angledef.Christian(Cpt)(captain) & Rhino & Spike Dudley',
        );
        for (const tag of within(row).getAllByText('(Cpt)')) {
            expect(tag.parentElement!.className).toContain('text-gold');
        }
    });

    it('lists promos where they aired, with their result', () => {
        page.props = {
            ...props,
            shows: [
                {
                    ...props.shows[0],
                    promos: [promo(1, 2, 'succeeded'), promo(2, 6, 'failed')],
                },
            ],
        };
        render(<Results />);

        const rows = screen
            .getAllByTestId(/^(result|promo)-7-\d+$/)
            .map((r) => r.dataset.testid);
        expect(rows).toEqual([
            'result-7-1',
            'promo-7-1',
            'result-7-2',
            'promo-7-2',
        ]);

        const first = screen.getByTestId('promo-7-1');
        expect(first).toHaveTextContent('Promo 1');
        expect(first).toHaveTextContent('Interview Space');
        expect(first).toHaveTextContent('Rob Van Dam');
        expect(within(first).getByText('Succeeded').className).toContain(
            'text-zone-safe',
        );
        expect(
            within(screen.getByTestId('promo-7-2')).getByText('Failed')
                .className,
        ).toContain('text-zone-serious');
    });

    describe('while the week airs live', () => {
        const live = () => ({
            ...props,
            airing: true,
            shows: [
                {
                    ...props.shows[0],
                    status: 'airing',
                    fatigue: [],
                    outcomes: [
                        outcome(1, ['Kane'], ['Carlito']),
                        pending(2, [['Edge'], ['John Cena']], {
                            is_next: true,
                            title: 'WWE Championship',
                            champions: ['Edge'],
                        }),
                        pending(3, [['Batista'], ['JBL']]),
                    ],
                },
            ],
        });

        it('opens the next match with Book to Win for each side', async () => {
            page.props = live();
            const user = userEvent.setup();
            render(<Results />);

            expect(
                within(screen.getByTestId('result-7-2')).getByText(
                    'Pending Result',
                ),
            ).toBeInTheDocument();
            expect(screen.getByTestId('result-7-2')).toHaveTextContent(
                'Edge(C)(champion)vsJohn Cena',
            );
            expect(screen.getByTestId('result-7-3')).toHaveTextContent(
                'Waiting',
            );

            // The next match opens by itself.
            const detail = screen.getByTestId('result-detail');
            expect(
                within(detail).getByText(/always ends with a decisive/),
            ).toBeInTheDocument();

            const cena = within(detail).getByTestId('book-side-1');
            await user.click(
                within(cena).getByRole('button', { name: 'Book to Win' }),
            );

            expect(post).toHaveBeenCalledWith(
                expect.stringContaining('/results/1/decide'),
                {
                    slot_id: 102,
                    winner_side: 1,
                },
                expect.anything(),
            );
        });

        it('simulates one match or all of them', async () => {
            page.props = live();
            const user = userEvent.setup();
            render(<Results />);

            await user.click(
                screen.getByRole('button', { name: 'Simulate match' }),
            );
            expect(post).toHaveBeenLastCalledWith(
                expect.stringContaining('/results/1/decide'),
                {
                    slot_id: 102,
                    winner_side: null,
                },
                expect.anything(),
            );
            // Let the request finish before the next click.
            post.mock.calls[0][2].onFinish();

            await user.click(
                screen.getByRole('button', { name: 'Simulate all' }),
            );
            expect(post).toHaveBeenLastCalledWith(
                expect.stringContaining('/results/1/simulate-all'),
                {},
                expect.anything(),
            );
        });

        it('can’t open a match still waiting its turn', async () => {
            page.props = live();
            const user = userEvent.setup();
            render(<Results />);

            // Greyed out and disabled, so it can't be clicked or tabbed to.
            const row = screen.getByRole('button', {
                name: /^Monday Night Raw match 3 is waiting for the matches before it/,
            });
            expect(row).toBeDisabled();
            expect(row).toHaveClass('opacity-60', 'cursor-not-allowed');
            await user.click(row);
            expect(
                within(screen.getByTestId('result-detail')).queryByText(
                    'Decide the matches before this one first.',
                ),
            ).toBeNull();

            // The arrows step over it too.
            const position = () => screen.getByText(/^\d+ \/ \d+$/).textContent;
            const before = position();
            await user.click(
                screen.getByRole('button', { name: 'Next result' }),
            );
            await user.click(
                screen.getByRole('button', { name: 'Previous result' }),
            );
            expect(position()).toBe(before);
            expect(
                within(screen.getByTestId('result-detail')).queryByText(
                    'Decide the matches before this one first.',
                ),
            ).toBeNull();
        });

        it('greys out a promo until it airs', () => {
            const show = live().shows[0];
            page.props = {
                ...live(),
                shows: [
                    {
                        ...show,
                        // One aired before match 2, one waits before match 3.
                        promos: [promo(1, 2, 'succeeded'), promo(2, 3, null)],
                    },
                ],
            };
            render(<Results />);

            const waiting = screen.getByTestId(`promo-${show.id}-2`);
            expect(waiting).toHaveClass('opacity-60');
            expect(waiting).toHaveTextContent('Waiting');
            expect(screen.getByTestId(`promo-${show.id}-1`)).not.toHaveClass(
                'opacity-60',
            );
        });

        it('shows Simulating… on Simulate all until the results are in', async () => {
            page.props = live();
            const user = userEvent.setup();
            render(<Results />);

            await user.click(
                screen.getByRole('button', { name: 'Simulate all' }),
            );
            const button = screen.getByRole('button', { name: 'Simulating…' });
            expect(button).toBeDisabled();
            expect(button).toHaveAttribute('aria-busy', 'true');

            act(() => {
                post.mock.calls[0][2].onFinish();
            });
            expect(
                screen.getByRole('button', { name: 'Simulate all' }),
            ).not.toHaveAttribute('aria-busy');
        });

        it('explains the held Continue on the button itself', () => {
            page.props = live();
            render(<Results />);

            // On screen, not only in a tooltip (2026-11-21: on the button).
            const button = screen.getByRole('button', {
                name: 'Resolve all matches to continue',
            });
            expect(button).toBeDisabled();
            // The old line of text beside the button is gone.
            expect(
                screen.queryByText('Decide every match to continue'),
            ).toBeNull();
            // Simulate all sits beside it, in the same row.
            expect(button.parentElement).toContainElement(
                screen.getByRole('button', { name: 'Simulate all' }),
            );
        });

        it('holds Continue and the fatigue card until every match is in', () => {
            page.props = live();
            render(<Results />);

            expect(screen.getByTestId('continue-held')).toBeDisabled();
            expect(screen.getByTestId('fatigue-pending')).toBeInTheDocument();
            expect(screen.queryByTestId(/^fatigue-\d+$/)).toBeNull();
        });

        it('opens the fatigue in a modal once the last match is in, then fills the card', async () => {
            page.props = live();
            const user = userEvent.setup();
            const { rerender } = render(<Results />);
            expect(screen.queryByRole('dialog')).toBeNull();

            // The last match is decided: the week is no longer airing.
            page.props = { ...props, airing: false };
            rerender(<Results />);

            const dialog = screen.getByRole('dialog', {
                name: 'Fatigue this week',
            });
            expect(
                within(dialog).getByTestId('fatigue-10'),
            ).toBeInTheDocument();
            expect(
                within(dialog).getByRole('button', { name: /Replay/ }),
            ).toBeInTheDocument();
            // The card waits until the modal is closed.
            expect(screen.getByTestId('fatigue-pending')).toHaveTextContent(
                'once you close the fatigue report',
            );

            await user.click(
                within(dialog).getByRole('button', { name: 'Got it' }),
            );

            expect(screen.queryByRole('dialog')).toBeNull();
            expect(screen.queryByTestId('fatigue-pending')).toBeNull();
            expect(screen.getByTestId('fatigue-10')).toBeInTheDocument();
        });

        it('shows the fatigue card without a modal on results that already aired', () => {
            page.props = props;
            render(<Results />);

            expect(screen.queryByRole('dialog')).toBeNull();
            expect(screen.getByTestId('fatigue-10')).toBeInTheDocument();
        });
    });

    it('marks a title match for an empty title as vacant', () => {
        page.props = {
            ...props,
            shows: [
                {
                    ...props.shows[0],
                    outcomes: [
                        outcome(1, ['Kane'], ['Carlito'], {
                            title: 'United States Championship',
                            champions: [],
                        }),
                    ],
                },
            ],
        };
        render(<Results />);

        expect(
            within(screen.getByTestId('result-7-1')).getByText(
                'United States Championship (vacant)',
            ),
        ).toBeInTheDocument();
    });

    it('numbers promos in the order they air', () => {
        page.props = {
            ...props,
            shows: [
                {
                    ...props.shows[0],
                    promos: [promo(1, 2, 'succeeded'), promo(2, 1, 'failed')],
                },
            ],
        };
        render(<Results />);

        expect(screen.getByTestId('promo-7-2')).toHaveTextContent('Promo 1');
        expect(screen.getByTestId('promo-7-1')).toHaveTextContent('Promo 2');
    });

    it('shows the title a Title Match Hype promo hyped', () => {
        page.props = {
            ...props,
            shows: [
                {
                    ...props.shows[0],
                    promos: [
                        {
                            ...promo(1, 2, 'succeeded'),
                            type: 'Title Match Hype',
                            targets: [],
                            title: 'WWE Championship',
                        },
                    ],
                },
            ],
        };
        render(<Results />);

        expect(screen.getByTestId('promo-title-7-1')).toHaveTextContent(
            'WWE Championship',
        );
    });
});

describe('Conditional story pop-up (house rule, 2026-11-07)', () => {
    const story = (id: number, title: string, text: string) => ({
        id,
        story: 'hornswoggle_shillelagh',
        outcome: 'success' as const,
        match_slot_id: 2,
        show: 'Friday Night Smackdown',
        position: 3,
        championship: 'Cruiserweight Championship',
        result: 'Fit Finlay def. Psicosis · Pinfall',
        title,
        text,
        what_changed: 'Nothing about the result: Fit Finlay won on his own.',
        next_label: 'Next chance',
        next: 'Week 14.',
    });

    it('opens after a simulated match with the story and its facts', () => {
        page.props = {
            ...props,
            conditional_stories: [
                story(
                    5,
                    'Hornswoggle to the rescue!',
                    'Hornswoggle slid out from under the ring holding the shillelagh.',
                ),
            ],
        };
        render(<Results />);

        const modal = screen.getByTestId('story-modal');
        expect(
            screen.getByRole('heading', { name: 'Hornswoggle to the rescue!' }),
        ).toBeInTheDocument();
        expect(modal).toHaveTextContent(
            'Hornswoggle slid out from under the ring holding the shillelagh.',
        );
        expect(modal).toHaveTextContent('Fit Finlay def. Psicosis · Pinfall');
        expect(modal).toHaveTextContent('Week 14.');
        expect(modal).toHaveTextContent('Cruiserweight Championship');
        // One story: no counter.
        expect(modal).not.toHaveTextContent('1 of 1');
    });

    it('shows every story in one modal: Got it moves on, Previous and Next step back over the ones seen (2026-11-21)', async () => {
        const user = userEvent.setup();
        page.props = {
            ...props,
            conditional_stories: [
                story(5, 'Get the tables!', 'D-Von pulled a table.'),
                story(6, 'Hornswoggle to the rescue!', 'The shillelagh.'),
                story(7, 'Lights out!', 'The lights went out.'),
            ],
        };
        render(<Results />);

        const heading = () => screen.getByRole('heading', { level: 2 });
        const nav = (name: string) => screen.queryByRole('button', { name });

        // Story 1: nothing seen before it, so no Previous or Next.
        expect(screen.getByTestId('story-count')).toHaveTextContent('1 of 3');
        expect(heading()).toHaveTextContent('Get the tables!');
        expect(nav('Previous story')).toBeNull();
        expect(nav('Next story')).toBeNull();

        await user.click(screen.getByRole('button', { name: 'Got it' }));
        expect(requestJson).toHaveBeenCalledWith(
            'POST',
            '/gm/saves/1/results/1/stories/5/seen',
        );
        // No reload between stories, so nothing flashes in between.
        expect(reload).not.toHaveBeenCalled();
        expect(screen.getByTestId('story-count')).toHaveTextContent('2 of 3');
        expect(nav('Previous story')).toBeInTheDocument();
        expect(nav('Next story')).toBeNull();

        await user.click(screen.getByRole('button', { name: 'Got it' }));
        expect(heading()).toHaveTextContent('Lights out!');

        // Back to the 2nd: now both ways.
        await user.click(nav('Previous story')!);
        expect(heading()).toHaveTextContent('Hornswoggle to the rescue!');
        expect(nav('Previous story')).toBeInTheDocument();
        expect(nav('Next story')).toBeInTheDocument();

        await user.click(nav('Next story')!);
        expect(heading()).toHaveTextContent('Lights out!');

        // Got it on the last closes the modal and reloads the stories.
        await user.click(screen.getByRole('button', { name: 'Got it' }));
        expect(screen.queryByTestId('story-modal')).toBeNull();
        await vi.waitFor(() =>
            expect(reload).toHaveBeenCalledWith({
                only: ['conditional_stories'],
            }),
        );
    });

    it('shows nothing when no story played out', () => {
        render(<Results />);

        expect(screen.queryByTestId('story-modal')).toBeNull();
    });
});

describe('PPV week toggle (house rule, 2026-11-12)', () => {
    const ppvWeek = (airingWeekly: boolean) => ({
        ...props,
        airing: airingWeekly,
        shows: [
            {
                ...props.shows[0],
                id: 9,
                name: 'Backlash',
                show_type: 'ppv',
                outcomes: [outcome(1, ['Edge'], ['John Cena'], { id: 901 })],
            },
            {
                ...props.shows[0],
                outcomes: airingWeekly
                    ? [
                          pending(1, [['Kane'], ['Carlito']], {
                              is_next: true,
                          }),
                      ]
                    : props.shows[0].outcomes,
            },
        ],
    });

    it('shows the weekly show while it airs, and the PPV with the toggle', async () => {
        page.props = ppvWeek(true);
        const user = userEvent.setup();
        render(<Results />);

        const toggle = screen.getByRole('group', { name: 'Results to show' });
        expect(
            within(toggle).getByRole('button', { name: 'Monday Night Raw' }),
        ).toHaveAttribute('aria-pressed', 'true');
        expect(screen.queryByRole('heading', { name: 'Backlash' })).toBeNull();
        expect(screen.getByText('1 / 1')).toBeInTheDocument();

        expect(
            screen.getByRole('button', { name: 'Simulate all' }),
        ).toBeInTheDocument();

        await user.click(
            within(toggle).getByRole('button', { name: 'Backlash' }),
        );

        // The PPV night has aired: nothing left there to simulate.
        expect(
            screen.queryByRole('button', { name: 'Simulate all' }),
        ).toBeNull();
        expect(
            within(toggle).getByRole('button', { name: 'Backlash' }),
        ).toHaveAttribute('aria-pressed', 'true');
        expect(
            screen.getByRole('heading', { name: 'Backlash' }),
        ).toBeInTheDocument();
        expect(
            screen.queryByRole('heading', { name: 'Monday Night Raw' }),
        ).toBeNull();
    });

    it('has no toggle in a week without a PPV', () => {
        page.props = props;
        render(<Results />);

        expect(
            screen.queryByRole('group', { name: 'Results to show' }),
        ).toBeNull();
    });
});
