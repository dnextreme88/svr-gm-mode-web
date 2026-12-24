import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LOADING_OVERLAY_DELAY_MS } from '@/components/gm/loading-overlay';
import Draft from '@/pages/gm/draft';

const post = vi.fn();
const visit = vi.fn();

const pick = (
    n: number,
    brand: 'raw' | 'smackdown',
    name: string,
    rosterType: 'superstar' | 'diva',
    weightClass: string,
) => ({
    pick_number: n,
    brand,
    save_wrestler_id: n,
    name,
    roster_type: rosterType,
    weight_class: weightClass,
    pick_type: 'manual',
});

const props = {
    game: {
        id: 3,
        player_brand: 'raw',
        budget: 9_500_000,
    },
    pool: [],
    picks: [
        pick(1, 'raw', 'John Cena', 'superstar', 'heavyweight'),
        pick(2, 'smackdown', 'Batista', 'superstar', 'heavyweight'),
        pick(3, 'raw', 'Trish Stratus', 'diva', 'featherweight'),
        pick(4, 'smackdown', 'Rey Mysterio', 'superstar', 'cruiserweight'),
        pick(5, 'raw', 'Chris Jericho', 'superstar', 'light_heavyweight'),
    ],
    next_brand: 'raw',
    max_picks: 30,
    picks_made: {
        raw: 3,
        smackdown: 2,
    },
    draft_order: ['raw', 'smackdown'],
    contract_length: 52,
    player_done: false,
};

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    router: {
        post: (...args: unknown[]) => post(...args),
        visit: (...args: unknown[]) => visit(...args),
    },
    usePage: () => ({ props: page.props }),
}));

// The rival's animated picks wait on this; a test that needs them sets it.
vi.mock('@/lib/http', () => ({
    requestJson: () => new Promise(() => {}),
}));

const page: { props: Record<string, unknown> } = { props };

afterEach(() => {
    post.mockReset();
    visit.mockReset();
    page.props = props;
});

describe('Stop drafting (house rule, 2026-11-07)', () => {
    it('reviews your picks before you stop', async () => {
        const user = userEvent.setup();
        render(<Draft />);

        await user.click(screen.getByRole('button', { name: 'Stop drafting' }));

        const summary = screen.getByTestId('stop-draft-summary');
        expect(summary).toHaveTextContent('3 of 30');
        expect(summary).toHaveTextContent('Divas1');
        expect(summary).toHaveTextContent('Cruiser / LHW1');
        expect(summary).toHaveTextContent('$9,500,000');
        expect(
            within(
                screen.getByRole('list', { name: 'Your picks' }),
            ).getAllByRole('listitem'),
        ).toHaveLength(3);
        expect(summary).not.toHaveTextContent('Batista');
        expect(summary).toHaveTextContent('then you crown your champions');
        // Keep drafting is the safe default.
        expect(
            screen.getByRole('button', { name: 'Keep drafting' }),
        ).toHaveFocus();
    });

    it('keeps drafting, or stops and moves on to the champions', async () => {
        const user = userEvent.setup();
        render(<Draft />);

        await user.click(screen.getByRole('button', { name: 'Stop drafting' }));
        await user.click(screen.getByRole('button', { name: 'Keep drafting' }));
        expect(screen.queryByTestId('stop-draft-summary')).toBeNull();
        expect(post).not.toHaveBeenCalled();

        await user.click(screen.getByRole('button', { name: 'Stop drafting' }));
        await user.click(
            screen.getByRole('button', { name: 'Stop and crown champions' }),
        );
        expect(post).toHaveBeenCalledWith('/gm/saves/3/draft/finish');
    });
});

describe('End of the draft', () => {
    it('says the draft picks are finished, then opens the champions', () => {
        vi.useFakeTimers();
        page.props = {
            ...props,
            player_done: true,
            concluded: true,
        };
        render(<Draft />);

        expect(screen.getByTestId('draft-concluded')).toHaveTextContent(
            "Draft picks are finished. You may now assign your brand's champions.",
        );
        expect(visit).not.toHaveBeenCalled();

        act(() => {
            vi.advanceTimersByTime(LOADING_OVERLAY_DELAY_MS);
        });
        expect(visit).toHaveBeenCalledWith('/gm/saves/3');
        vi.useRealTimers();
    });

    it('has no overlay while the draft is on', () => {
        render(<Draft />);

        expect(screen.queryByTestId('draft-concluded')).toBeNull();
    });
});

describe('brand cards (house rule, 2026-11-12)', () => {
    it('shows one card per brand, Raw first, with picks, budget and the turn line', () => {
        page.props = {
            ...props,
            budgets: {
                raw: 9_500_000,
                smackdown: 11_250_000,
            },
        };
        render(<Draft />);

        const raw = screen.getByTestId('brand-card-raw');
        const smackdown = screen.getByTestId('brand-card-smackdown');
        expect(
            raw.compareDocumentPosition(smackdown) &
                Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        expect(raw).toHaveTextContent('3 / 30');
        expect(raw).toHaveTextContent('$9,500,000');
        expect(smackdown).toHaveTextContent('2 / 30');
        expect(smackdown).toHaveTextContent('$11,250,000');

        // Only the brand on the clock shows the turn line.
        expect(within(raw).getByTestId('on-the-clock')).toHaveTextContent(
            'Your pick',
        );
        expect(within(smackdown).queryByTestId('on-the-clock')).toBeNull();
        expect(screen.queryByText('On the clock')).toBeNull();

        // The pick order sits under the headline.
        expect(screen.getByTestId('draft-order')).toHaveTextContent(
            'Pick 6 · Order: Raw → Smackdown',
        );
    });
});

describe('Random pick (house rule, 2026-11-12)', () => {
    it('drafts a random superstar on your turn, rolling until it lands', async () => {
        const user = userEvent.setup();
        render(<Draft />);

        await user.click(screen.getByRole('button', { name: /Random/ }));

        expect(post).toHaveBeenCalledWith(
            expect.stringContaining('/draft/random'),
            { length: 52 },
            expect.objectContaining({ preserveScroll: true }),
        );
        const button = screen.getByRole('button', { name: /Drafting…/ });
        expect(button).toBeDisabled();
        expect(button).toHaveAttribute('aria-busy', 'true');

        act(() => {
            (post.mock.calls[0][2] as { onFinish: () => void }).onFinish();
        });
        expect(screen.getByRole('button', { name: /Random/ })).toBeEnabled();
    });

    it("can't roll on the rival's turn", () => {
        page.props = { ...props, next_brand: 'smackdown' };
        render(<Draft />);

        expect(screen.getByRole('button', { name: /Random/ })).toBeDisabled();
    });
});

describe('Contract length (house rule, 2026-11-15)', () => {
    const quotes = [5, 12, 24, 36, 52].map((weeks, i) => ({
        length_weeks: weeks,
        label: ['1 month', '3 months', '6 months', '9 months', '12 months'][i],
        weekly: Math.round((20_000 * [1, 3, 6, 9, 12][i]) / weeks),
        total: 20_000 * [1, 3, 6, 9, 12][i],
    }));
    const edge = {
        id: 77,
        name: 'Edge',
        slug: 'edge',
        roster_type: 'superstar',
        weight_class: 'heavyweight',
        specialties: [],
        quotes,
    };

    it('signs each pick for the length chosen on its row', async () => {
        const user = userEvent.setup();
        page.props = {
            ...props,
            pool: [edge],
            contract_lengths: quotes.map((q) => ({
                weeks: q.length_weeks,
                label: q.label,
            })),
        };
        render(<Draft />);

        const row = screen.getByRole('row', { name: /Edge/ });
        expect(row).toHaveTextContent('$240,000');

        await user.selectOptions(
            within(row).getByLabelText('Contract length for Edge'),
            '24',
        );
        expect(row).toHaveTextContent('$120,000');

        await user.click(
            within(row).getByRole('button', { name: 'Draft Edge' }),
        );
        expect(post).toHaveBeenCalledWith(
            expect.stringContaining('/draft/pick'),
            {
                save_wrestler_id: 77,
                length: 24,
            },
            expect.anything(),
        );
    });
});

describe('Skip animation toggle (UI audit, 2026-11-20)', () => {
    it('keeps one name and says its state through aria-pressed', async () => {
        const user = userEvent.setup();
        render(<Draft />);

        const toggle = screen.getByRole('button', { name: 'Skip animation' });
        const pressed = toggle.getAttribute('aria-pressed');
        await user.click(toggle);

        expect(
            screen.getByRole('button', { name: 'Skip animation' }),
        ).toHaveAttribute(
            'aria-pressed',
            pressed === 'true' ? 'false' : 'true',
        );
    });
});
