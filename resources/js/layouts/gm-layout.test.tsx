import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import GmLayout from '@/layouts/gm-layout';

const game = {
    id: 1,
    name: 'Test',
    last_saved: {
        season: 1,
        season_week: 3,
        saved_at: null,
    },
    player_brand: 'raw',
    rival_brand: 'smackdown',
    stage: 'in_season',
    season: 1,
    week: 2,
    season_week: 2,
    airing: false,
    current_card_url: '/gm/saves/1/shows/3',
    month: 'April',
    date: 'Mon Apr 11',
    budget: 11_560_000,
    rival_budget: 10_000_000,
    roster_count: 30,
    rival_roster_count: 30,
    roster_cap: 30,
    last_attendance: {
        crowd: 15050,
        show: 'Monday Night Raw',
        week: 1,
    },
    unread_emails: 2,
    next_ppv: {
        name: 'Backlash',
        week: 4,
        weeks_away: 2,
    },
    fatigue_config: {
        bar_size: 10,
        safe_max: 70,
        serious_at: 100,
        max: 100,
    },
    deficit: {
        weeks: 0,
        limit: 8,
        choice: null,
        blocked: false,
    },
    faction_prompt: null,
};

const post = vi.hoisted(() => vi.fn());
const visit = vi.hoisted(() => vi.fn());

const pageState = vi.hoisted(() => ({
    component: 'gm/factions',
    extra: {} as Record<string, unknown>,
}));

vi.mock('@inertiajs/react', () => ({
    router: {
        on: () => () => {},
        post: (...args: unknown[]) => post(...args),
        visit: (...args: unknown[]) => visit(...args),
    },
    usePage: () => ({
        props: { game, ...pageState.extra },
        url: '/gm/saves/1/factions',
        component: pageState.component,
    }),
    Link: ({
        children,
        href,
        ...rest
    }: {
        children: ReactNode;
        href: string;
    }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
}));

/**
 * jsdom has no layout: fake how wide the menu links are and how much room
 * the bar has, and fire the ResizeObserver callback by hand.
 */
let needed = 0;
let room = 0;
const observers: Array<() => void> = [];

beforeEach(() => {
    observers.length = 0;
    vi.stubGlobal(
        'ResizeObserver',
        class {
            constructor(private cb: () => void) {
                observers.push(cb);
            }

            observe() {}

            disconnect() {}
        },
    );
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(
        () => needed,
    );
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(
        () => room,
    );
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

function renderAt(linksWidth: number, barWidth: number) {
    needed = linksWidth;
    room = barWidth;

    return render(
        <GmLayout>
            <p>Page</p>
        </GmLayout>,
    );
}

describe('GM menu bar', () => {
    it('shows every link when they fit', () => {
        renderAt(1100, 1400);
        const nav = screen.getByRole('navigation', { name: 'GM menus' });

        expect(
            within(nav).getByRole('link', { name: 'Schedule' }),
        ).toBeInTheDocument();
        expect(
            within(nav).queryByRole('button', { name: 'Menu' }),
        ).not.toBeInTheDocument();
    });

    it("folds into a Menu button naming the current page when they don't fit", async () => {
        const user = userEvent.setup();
        renderAt(1230, 900);
        const nav = screen.getByRole('navigation', { name: 'GM menus' });
        const button = within(nav).getByRole('button', { name: 'Menu' });

        expect(button).toHaveTextContent('Menu· Factions2');
        expect(within(nav).queryAllByRole('link')).toHaveLength(0);

        await user.click(button);

        const menu = screen.getByRole('group', { name: 'All GM menus' });
        const items = within(menu).getAllByRole('link');
        expect(items.map((i) => i.textContent)).toContain('Free Agency');
        expect(
            within(menu).getByRole('link', { name: 'Factions' }).className,
        ).toContain('border-brand');
        expect(
            within(menu).getByRole('link', { name: /Email/ }),
        ).toHaveAttribute('href', expect.stringContaining('/email'));
    });

    it('switches back when the bar grows', () => {
        renderAt(1230, 900);
        expect(
            screen.getByRole('button', { name: 'Menu' }),
        ).toBeInTheDocument();

        room = 1400;
        act(() => observers.forEach((cb) => cb()));

        expect(
            screen.queryByRole('button', { name: 'Menu' }),
        ).not.toBeInTheDocument();
    });
});

describe('GM menu bar re-checks', () => {
    it('unfolds on a window resize even without the observer', () => {
        renderAt(1230, 900);
        expect(
            screen.getByRole('button', { name: 'Menu' }),
        ).toBeInTheDocument();

        room = 1470;
        act(() => {
            window.dispatchEvent(new Event('resize'));
        });

        expect(
            screen.queryByRole('button', { name: 'Menu' }),
        ).not.toBeInTheDocument();
    });

    it('measures again once the webfont has loaded', async () => {
        let loaded: () => void = () => {};
        const ready = new Promise<void>((resolve) => {
            loaded = resolve;
        });
        Object.defineProperty(document, 'fonts', {
            configurable: true,
            value: { ready },
        });

        // The fallback font is wider: the links don't fit at first.
        renderAt(1500, 1400);
        expect(
            screen.getByRole('button', { name: 'Menu' }),
        ).toBeInTheDocument();

        needed = 1184;
        await act(async () => {
            loaded();
            await ready;
        });

        expect(
            screen.queryByRole('button', { name: 'Menu' }),
        ).not.toBeInTheDocument();
    });
});

describe('GM header', () => {
    it('is a size container for its responsive layout', () => {
        renderAt(1100, 1400);

        expect(screen.getByTestId('gm-header').className).toContain(
            '@container',
        );
        expect(screen.getByTestId('gm-header-stats').className).toContain(
            '@6xl:ml-auto',
        );
    });

    it('shows the latest crowd instead of the roster count', () => {
        renderAt(1100, 1400);

        const stats = screen.getByTestId('gm-header-stats');

        expect(stats).toHaveTextContent('Attendance15,050');
        expect(stats).not.toHaveTextContent('Roster');
    });
});

describe('On air (house rule, 2026-11-12)', () => {
    afterEach(() => {
        pageState.component = 'gm/factions';
        pageState.extra = {};
    });

    it('hides the header and menu bar while a night airs on the live results', () => {
        pageState.component = 'gm/results';
        pageState.extra = { airing: true };
        renderAt(1100, 1400);

        expect(screen.queryByTestId('gm-header')).toBeNull();
        expect(screen.queryByRole('navigation')).toBeNull();
    });

    it('hides them after a PPV night while the weekly show waits', () => {
        pageState.component = 'gm/results';
        pageState.extra = {
            airing: false,
            continue_to: {
                name: 'Monday Night Raw',
                url: '/card',
            },
        };
        renderAt(1100, 1400);

        expect(screen.queryByTestId('gm-header')).toBeNull();
    });

    it('keeps them hidden once the week is in, until the News opens', () => {
        pageState.component = 'gm/results';
        pageState.extra = {
            airing: false,
            continue_to: null,
            wrapping_up: true,
        };
        renderAt(1100, 1400);

        expect(screen.queryByTestId('gm-header')).toBeNull();
        expect(screen.queryByRole('navigation')).toBeNull();
    });

    it('hides them on the WrestleMania season draft, so nothing is clicked away mid-pick', () => {
        pageState.component = 'gm/redraft';
        renderAt(1100, 1400);

        expect(screen.queryByTestId('gm-header')).toBeNull();
        expect(screen.queryByRole('navigation')).toBeNull();
    });

    it('keeps them on the results of a past week', () => {
        pageState.component = 'gm/results';
        pageState.extra = {
            airing: false,
            continue_to: null,
        };
        renderAt(1100, 1400);

        expect(screen.getByTestId('gm-header')).toBeInTheDocument();
        expect(screen.getByRole('navigation')).toBeInTheDocument();
    });
});

describe('GM footer', () => {
    it('leaves a tall, quiet runway under the page with a sign-off', () => {
        renderAt(500, 800);

        const footer = screen.getByTestId('gm-footer');

        // Tall enough for a long dropdown near the bottom to land on.
        expect(footer.className).toContain('min-h-56');
        expect(footer).toHaveTextContent(
            'Smackdown vs Raw 2006 – a fan-made GM mode web version',
        );
        expect(within(footer).queryByRole('link')).toBeNull();
    });
});

describe('Save career (house rule, 2026-11-17)', () => {
    type Visit = {
        onStart: () => void;
        onSuccess: () => void;
        onError: () => void;
    };

    beforeEach(() => {
        pageState.component = 'gm/factions';
        pageState.extra = {};
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('says when the career was last saved', () => {
        renderAt(500, 800);

        expect(screen.getByTestId('last-saved')).toHaveTextContent(
            'Last saved: S1 · wk 3',
        );
    });

    it('shows Saving…, then Saved, then goes back to Save career', async () => {
        vi.useFakeTimers();
        let visit: Visit | undefined;
        post.mockImplementation((_url, _data, options) => {
            visit = options as unknown as Visit;
        });
        renderAt(500, 800);

        const button = screen.getByTestId('save-career');
        expect(button).toHaveTextContent('Save career');

        act(() => button.click());
        act(() => visit?.onStart());
        expect(button).toHaveTextContent('Saving…');
        expect(button).toBeDisabled();
        expect(button).toHaveAttribute('aria-busy', 'true');

        act(() => visit?.onSuccess());
        expect(button).toHaveTextContent('Saved');
        expect(button).toBeEnabled();
        expect(screen.getByTestId('floppy-check')).toBeInTheDocument();

        act(() => {
            vi.advanceTimersByTime(2000);
        });
        expect(button).toHaveTextContent('Save career');
    });

    it('goes back to Save career when saving fails', async () => {
        let visit: Visit | undefined;
        post.mockImplementation((_url, _data, options) => {
            visit = options as unknown as Visit;
        });
        renderAt(500, 800);

        const button = screen.getByTestId('save-career');
        act(() => button.click());
        act(() => visit?.onStart());
        act(() => visit?.onError());

        expect(button).toHaveTextContent('Save career');
        expect(button).toBeEnabled();
    });
});

describe('Career setup (2026-11-21)', () => {
    afterEach(() => {
        pageState.component = 'gm/factions';
        pageState.extra = {};
    });

    it('hides the menu bar on the initial draft, keeping the header', () => {
        pageState.component = 'gm/draft';
        renderAt(1100, 1400);

        expect(screen.getByTestId('gm-header')).toBeInTheDocument();
        expect(
            screen.queryByRole('navigation', { name: 'GM menus' }),
        ).toBeNull();
    });

    it('hides it while crowning the first champions, not for a vacant title later', () => {
        pageState.component = 'gm/titles/assign';
        pageState.extra = { initial: true };
        const { unmount } = renderAt(1100, 1400);
        expect(
            screen.queryByRole('navigation', { name: 'GM menus' }),
        ).toBeNull();
        unmount();

        pageState.extra = { initial: false };
        renderAt(1100, 1400);
        expect(
            screen.getByRole('navigation', { name: 'GM menus' }),
        ).toBeInTheDocument();
    });
});

describe('Leaving through the GM Mode logo (2026-11-21)', () => {
    afterEach(() => visit.mockReset());

    const stubUnsaved = (unsaved: boolean) =>
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => ({ json: async () => ({ unsaved }) })),
        );

    it("asks first when the career has progress that isn't saved", async () => {
        const user = userEvent.setup();
        stubUnsaved(true);
        renderAt(1100, 1400);

        await user.click(
            screen.getByRole('link', { name: 'GM Mode: all saves' }),
        );

        expect(
            await screen.findByRole('dialog', {
                name: 'Leave without saving?',
            }),
        ).toBeInTheDocument();
        expect(visit).not.toHaveBeenCalled();
        // A danger dialog: Stay is focused, so Enter doesn't leave.
        expect(screen.getByRole('button', { name: 'Stay' })).toHaveFocus();

        await user.click(
            screen.getByRole('button', { name: 'Leave without saving' }),
        );
        expect(visit).toHaveBeenCalledWith('/gm');
    });

    it('goes straight to the save list when everything is saved', async () => {
        const user = userEvent.setup();
        stubUnsaved(false);
        renderAt(1100, 1400);

        await user.click(
            screen.getByRole('link', { name: 'GM Mode: all saves' }),
        );

        await vi.waitFor(() => expect(visit).toHaveBeenCalledWith('/gm'));
        expect(screen.queryByRole('dialog')).toBeNull();
    });
});
