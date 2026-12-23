import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
    ORIGINAL_FEATURES,
    PREMIUM_PLAN,
    basicPlan,
    webAppFeatures,
} from '@/components/landing/catalog';
import { sampleOdds, scramble } from '@/components/landing/sections';
import Features from '@/pages/features';
import Landing from '@/pages/landing';
import Pricing from '@/pages/pricing';

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    Link: ({
        href,
        children,
        ...rest
    }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
}));

const props = {
    stats: {
        match_types: 107,
        ppvs: 15,
        promos: 15,
        weeks: 52,
        roster_cap: 30,
        budget: 12_000_000,
        redraft_picks: 10,
        buried_alive_weeks: 4,
        trade_max: 5,
        shared_ppv_matches: 7,
        wrestlemania_matches: 8,
        rematch_weeks: 4,
        superstars: 215,
        news_kinds: 74,
        email_kinds: 28,
    },
    fatigue_config: {
        bar_size: 10,
        safe_max: 70,
        serious_at: 80,
        max: 100,
    },
};

describe('landing page', () => {
    it('sends every Start your career button to the game', () => {
        render(<Landing {...props} />);

        const starts = screen.getAllByRole('link', {
            name: 'Start your career',
        });

        expect(starts.length).toBeGreaterThanOrEqual(2);
        starts.forEach((link) => expect(link).toHaveAttribute('href', '/gm'));
    });

    it('has the nav, the headline and the numbers from the server', () => {
        render(<Landing {...props} />);

        const nav = screen.getByRole('navigation', { name: 'Main' });
        expect(
            within(nav).getByRole('link', { name: 'Features' }),
        ).toHaveAttribute('href', '/features');
        expect(
            within(nav).getByRole('link', { name: 'Pricing' }),
        ).toHaveAttribute('href', '/pricing');
        expect(
            screen.getByRole('heading', {
                level: 1,
                name: /Run your brand/,
            }),
        ).toBeInTheDocument();
        expect(screen.getAllByText('107').length).toBeGreaterThan(0);
        expect(screen.getByText(/30 roster spots/)).toBeInTheDocument();
    });

    it('carries the fan-made disclaimer and only the brand logos', () => {
        const { container } = render(<Landing {...props} />);

        expect(
            screen.getByText(/fan-made GM mode web version/),
        ).toHaveTextContent('Not affiliated with or endorsed by WWE');
        expect(container.querySelectorAll('img')).toHaveLength(2);
    });

    it('scrambles all but the settled letters and the spaces', () => {
        expect(scramble('By the', 2, () => 0)).toBe('By !!!');
        expect(scramble('By the', 6, () => 0)).toBe('By the');
    });

    it('rolls sample odds the game way, within 5-95%', () => {
        const rolls = [0.99, 0.99, 0, 0.99, 0, 0, 0.99, 0];
        const odds = sampleOdds(() => rolls.shift() ?? 0);

        // Champion: specialist +10, 10+ streak +10, minor injury -10.
        // Challenger: Interview Space failed -5.
        expect(odds.map((o) => o.points)).toEqual([10, -5]);
        expect(odds.map((o) => o.chance)).toEqual([65, 35]);

        for (let i = 0; i < 50; i++) {
            const [a, b] = sampleOdds(() => ((i * 7919) % 100) / 100);

            expect(a.chance + b.chance).toBe(100);
            expect(a.chance).toBeGreaterThanOrEqual(5);
            expect(a.chance).toBeLessThanOrEqual(95);
        }
    });
});

describe('features and pricing pages', () => {
    it('shows the main features from each version, then links on', () => {
        render(<Landing {...props} />);

        const list = screen.getByRole('region', { name: 'Features List' });
        const [original, webApp] = within(list)
            .getAllByRole('list')
            .filter((ul) => ul.getAttribute('aria-label') !== 'Key');
        // Exactly the items the catalog marks `main`.
        expect(within(original).getAllByRole('listitem')).toHaveLength(
            ORIGINAL_FEATURES.filter((f) => f.main).length,
        );
        expect(within(webApp).getAllByRole('listitem')).toHaveLength(
            webAppFeatures(props.stats)
                .flatMap(([, items]) => items)
                .filter((f) => f.main).length,
        );

        // Each column A to Z.
        const main = webAppFeatures(props.stats)
            .flatMap(([, items]) => items)
            .filter((f) => f.main)
            .map((f) => f.text)
            .sort((a, b) => a.localeCompare(b));
        within(webApp)
            .getAllByRole('listitem')
            .forEach((li, i) => expect(li).toHaveTextContent(main[i]));
        expect(
            within(list).getByRole('link', { name: 'See every feature' }),
        ).toHaveAttribute('href', '/features');
        expect(
            within(screen.getByRole('region', { name: 'Pricing' })).getByRole(
                'link',
                { name: 'See pricing' },
            ),
        ).toHaveAttribute('href', '/pricing');
    });

    it('lists every feature A to Z', () => {
        render(<Features stats={props.stats} />);

        const lists = [
            screen.getByRole('region', {
                name: 'Original SVR 2006 GM Mode',
            }),
            ...within(
                screen.getByRole('region', {
                    name: 'SVR GM Mode web app',
                }),
            )
                .getAllByRole('heading', {
                    level: 3,
                })
                .map((heading) => heading.parentElement!),
        ].map((list) =>
            within(list)
                .getAllByRole('listitem')
                .map((item) =>
                    item.textContent!.replace(
                        /^(Changed|New|Not built yet): /,
                        '',
                    ),
                ),
        );

        for (const items of lists) {
            expect(items).toEqual(
                [...items].sort((a, b) =>
                    a.localeCompare(b, 'en', {
                        numeric: true,
                    }),
                ),
            );
        }
    });

    it('marks each web app feature as changed or new', () => {
        render(<Features stats={props.stats} />);

        const webApp = screen.getByRole('region', {
            name: 'SVR GM Mode web app',
        });
        expect(
            within(webApp).getByText(/30-superstar rosters/),
        ).toHaveTextContent(/^Changed:/);
        expect(
            within(webApp).getByText(/Tag teams can be formed/),
        ).toHaveTextContent(/^New:/);
        expect(
            within(webApp).getByText(/Ratings on a per-match basis/),
        ).toHaveTextContent(/^Not built yet:/);
        expect(
            within(
                screen.getByRole('region', {
                    name: 'Original SVR 2006 GM Mode',
                }),
            ).getByText(/draft 20 superstars/),
        ).toBeInTheDocument();
    });

    it('lists every feature group with the server numbers', () => {
        render(<Features stats={props.stats} />);

        expect(
            screen.getByRole('heading', {
                level: 1,
                name: /Main Features/,
            }),
        ).toBeInTheDocument();
        expect(screen.getByText(/107 match types/)).toBeInTheDocument();
        // The header and the footer both mark the page you're on.
        expect(
            screen.getAllByRole('link', {
                name: 'Features',
                current: 'page',
            }),
        ).toHaveLength(2);
    });

    it('offers Basic now and keeps Premium off sale', () => {
        render(<Pricing stats={props.stats} />);

        expect(
            screen.getByRole('heading', { name: 'Basic' }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole('heading', { name: 'Premium' }),
        ).toBeInTheDocument();
        expect(screen.getByText('Coming soon')).toBeInTheDocument();
        expect(screen.getByText('Not available yet')).toBeInTheDocument();
        expect(screen.queryByText(/\$\d/)).toBeNull();
    });

    it('lists each plan A to Z', () => {
        render(<Pricing stats={props.stats} />);

        const lists = ['Basic', 'Premium'].map((name) =>
            within(
                screen.getByRole('heading', { name }).closest('article')!,
            ).getByRole('list'),
        );
        const texts = lists.map((list) =>
            within(list)
                .getAllByRole('listitem')
                .map((li) => li.textContent ?? ''),
        );
        const sorted = (items: string[]) =>
            [...items].sort((a, b) => a.localeCompare(b));

        expect(texts).toEqual([
            sorted(basicPlan(props.stats)),
            sorted(PREMIUM_PLAN),
        ]);
    });
});
