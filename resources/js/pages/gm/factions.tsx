import { Head, Link, router, usePage } from '@inertiajs/react';
import { Fragment, useState } from 'react';
import { ConfirmDialog } from '@/components/gm/confirm-dialog';
import { FilterGroup } from '@/components/gm/filter-group';
import { EmptyState, PageTitle, Panel } from '@/components/gm/panel';
import { WrestlerName } from '@/components/gm/wrestler-name';
import {
    brandName,
    pluralize,
    readPreference,
    writePreference,
} from '@/lib/gm';
import { useUrlParam } from '@/lib/use-url-param';
import { cn } from '@/lib/utils';
import gm from '@/routes/gm';
import type {
    Brand,
    FactionOrigin,
    FactionType,
    RosterType,
    WeightClass,
} from '@/types/enums';
import type { GamePageProps } from '@/types/gm';

export type FactionRow = {
    id: number;
    name: string;
    type: FactionType;
    origin: FactionOrigin;
    active: boolean;
    members: Array<{
        id: number;
        name: string;
        roster_type: RosterType;
        weight_class: WeightClass;
        brand: Brand | null;
    }>;
    /** Real-life date for a seeded faction, the in-game show date for a custom one. */
    formed: string | null;
    formed_week: string | null;
    real_disbanded: string | null;
    disbanded: string | null;
    disbanded_week: string | null;
    wins: number;
    losses: number;
    titles: Array<{ id: number; title: string; won: string; current: boolean }>;
};

type Props = GamePageProps & {
    factions: FactionRow[];
    max_members: number;
    formation_wins: number;
};

/** Created: the factions formed in this career, by either brand. */
type OriginFilter = 'created' | 'all';
type StatusFilter = 'all' | 'active' | 'disbanded';

const ORIGINS = ['created', 'all'] as const;
const STATUSES = ['all', 'active', 'disbanded'] as const;
const STATUS_LABELS: Record<StatusFilter, string> = {
    all: 'Any status',
    active: 'Active',
    disbanded: 'Disbanded',
};

const SECTIONS: Array<{ type: FactionType; title: string }> = [
    {
        type: 'tag_team',
        title: 'Tag teams',
    },
    {
        type: 'stable',
        title: 'Stables',
    },
];

/**
 * Factions (house rule): every tag team and stable in the save, with their
 * record as a team and the titles they won together.
 */
export default function Factions() {
    const { factions, formation_wins, game } = usePage<Props>().props;
    const createdCount = factions.filter((f) => f.origin !== 'seeded').length;
    // Opens on this career's factions, or on all of them while there are
    // none yet; the last choice is remembered.
    // The URL wins (UI audit, 2026-11-20: a refresh or Back keeps the view);
    // without one, the remembered choice.
    const [originParam, setOriginParam] = useUrlParam(
        'origin',
        readPreference(
            'gm.factions.origin',
            createdCount > 0 ? 'created' : 'all',
            ORIGINS,
        ),
    );
    const [statusParam, setStatusParam] = useUrlParam(
        'status',
        readPreference('gm.factions.status', 'all', STATUSES),
    );
    const origin: OriginFilter = (ORIGINS as readonly string[]).includes(
        originParam,
    )
        ? (originParam as OriginFilter)
        : 'all';
    const status: StatusFilter = (STATUSES as readonly string[]).includes(
        statusParam,
    )
        ? (statusParam as StatusFilter)
        : 'all';
    const setOrigin = (value: OriginFilter) => {
        setOriginParam(value);
        writePreference('gm.factions.origin', value);
    };
    const setStatus = (value: StatusFilter) => {
        setStatusParam(value);
        writePreference('gm.factions.status', value);
    };
    const [search, setSearch] = useUrlParam('q', '');
    const [disbanding, setDisbanding] = useState<FactionRow | null>(null);
    const [disbandBusy, setDisbandBusy] = useState(false);
    const byOrigin = factions.filter(
        (f) => origin === 'all' || f.origin !== 'seeded',
    );
    const byStatus = byOrigin.filter(
        (f) => status === 'all' || f.active === (status === 'active'),
    );
    const query = search.trim().toLowerCase();
    const shown = byStatus.filter(
        (f) =>
            query === '' ||
            f.members.some((m) => m.name.toLowerCase().includes(query)),
    );
    const counts: Record<StatusFilter, number> = {
        all: byOrigin.length,
        active: byOrigin.filter((f) => f.active).length,
        disbanded: byOrigin.filter((f) => !f.active).length,
    };

    return (
        <>
            <Head title="Factions" />
            <PageTitle kicker="Tag teams & stables" title="Factions">
                <FilterGroup
                    label="Show"
                    options={[
                        {
                            value: 'created',
                            label: `Created this career (${createdCount})`,
                        },
                        {
                            value: 'all',
                            label: `All factions (${factions.length})`,
                        },
                    ]}
                    value={origin}
                    onChange={setOrigin}
                />
                <FilterGroup
                    label="Status"
                    options={STATUSES.map((v) => ({
                        value: v,
                        label: `${STATUS_LABELS[v]} (${counts[v]})`,
                    }))}
                    value={status}
                    onChange={setStatus}
                />
            </PageTitle>

            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <p className="max-w-2xl text-sm text-ink-dim">
                    Two or more members teaming up are billed as their faction.
                    Two or three male superstars who win{' '}
                    {pluralize(formation_wins, 'match', 'matches')}
                    together can form a new one. Real-life factions start the
                    game together, whatever their real dates.
                </p>
                <input
                    type="search"
                    name="search_members"
                    autoComplete="off"
                    spellCheck={false}
                    className="gm-input w-full py-1 text-sm sm:ml-auto sm:w-56 sm:shrink-0"
                    placeholder="Search superstars…"
                    aria-label="Search superstars"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
            </div>

            {shown.length === 0 ? (
                <EmptyState>
                    {byOrigin.length === 0
                        ? `No faction has been created in this career yet. Two or three male superstars who win ${pluralize(formation_wins, 'match', 'matches')} together can become one, on either brand.`
                        : byStatus.length > 0
                          ? `No faction has a member matching "${search.trim()}".`
                          : status === 'disbanded'
                            ? 'No faction has disbanded in this career.'
                            : 'No active factions.'}
                </EmptyState>
            ) : (
                <div className="space-y-6">
                    {SECTIONS.map(({ type, title }) => {
                        const rows = shown.filter((f) => f.type === type);

                        if (rows.length === 0) {
                            return null;
                        }

                        return (
                            <Panel
                                key={type}
                                title={`${title} (${rows.length})`}
                                bodyClassName="p-0"
                            >
                                <div className="gm-scroll overflow-x-auto">
                                    <table className="gm-table">
                                        <thead>
                                            <tr>
                                                <th>Faction</th>
                                                <th>Members</th>
                                                <th>In game</th>
                                                <th>Real life</th>
                                                <th className="text-right">
                                                    Record
                                                </th>
                                                <th>Titles</th>
                                                {rows.some((f) => f.active) && (
                                                    <th>
                                                        <span className="sr-only">
                                                            Actions
                                                        </span>
                                                    </th>
                                                )}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {rows.map((f) => (
                                                <FactionTableRow
                                                    key={f.id}
                                                    saveId={game.id}
                                                    faction={f}
                                                    actions={rows.some(
                                                        (r) => r.active,
                                                    )}
                                                    onDisband={setDisbanding}
                                                />
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </Panel>
                        );
                    })}
                </div>
            )}

            <ConfirmDialog
                open={disbanding !== null}
                danger
                title={`Disband ${disbanding?.name ?? ''}?`}
                message="From this week on they're billed by their own names again. Their record and titles stay on this page. This can't be undone."
                confirmLabel="Disband"
                busy={disbandBusy}
                busyText="Disbanding…"
                onCancel={() => setDisbanding(null)}
                onConfirm={() => {
                    if (disbanding) {
                        router.post(
                            gm.factions.disband.url({
                                save: game.id,
                                saveFaction: disbanding.id,
                            }),
                            {},
                            {
                                preserveScroll: true,
                                onStart: () => setDisbandBusy(true),
                                onFinish: () => (
                                    setDisbandBusy(false),
                                    setDisbanding(null)
                                ),
                            },
                        );
                    }
                }}
            />
        </>
    );
}

function FactionTableRow({
    saveId,
    faction: f,
    actions,
    onDisband,
}: {
    saveId: number;
    faction: FactionRow;
    /** Whether the table has a Disband column. */
    actions: boolean;
    onDisband: (f: FactionRow) => void;
}) {
    const seeded = f.origin === 'seeded';

    return (
        <tr data-testid={`faction-${f.id}`} className="group">
            <td className="font-semibold whitespace-nowrap">
                <Link
                    href={gm.factions.show.url({
                        save: saveId,
                        saveFaction: f.id,
                    })}
                    className="hover:text-gold-hot hover:underline focus-visible:text-gold-hot"
                >
                    {f.name}
                </Link>
                {!seeded && (
                    <span className="gm-label ml-2 text-gold">
                        {f.origin === 'player' ? 'Yours' : 'Rival'}
                    </span>
                )}
            </td>
            <td>
                {f.members.map((m, i) => (
                    <Fragment key={m.id}>
                        {i > 0 && ', '}
                        <span className="whitespace-nowrap">
                            <WrestlerName wrestler={m} />
                            <span className="ml-1 text-xs text-ink-faint">
                                {m.brand ? brandName(m.brand) : 'FA'}
                            </span>
                        </span>
                    </Fragment>
                ))}
            </td>
            <td className="whitespace-nowrap text-ink-dim">
                {/* In this career: real-life factions start at week 1. */}
                {seeded ? 'Week 1' : (f.formed ?? '—')}
                {f.disbanded ? ` – ${f.disbanded}` : ' – now'}
                {(f.formed_week || f.disbanded_week) && (
                    <div className="text-xs text-ink-faint">
                        {[f.formed_week, f.disbanded_week]
                            .filter(Boolean)
                            .join(' – ')}
                    </div>
                )}
            </td>
            <td className="whitespace-nowrap text-ink-dim">
                {seeded
                    ? `${f.formed ?? '?'} – ${f.real_disbanded ?? 'present'}`
                    : '—'}
            </td>
            <td className="gm-num text-right whitespace-nowrap">
                {f.wins}–{f.losses}
            </td>
            <td className="text-sm">
                {f.titles.length === 0 ? (
                    <span className="text-ink-faint">—</span>
                ) : (
                    f.titles.map((t) => (
                        <div
                            key={t.id}
                            className={cn(t.current && 'text-gold-hot')}
                        >
                            {t.title}
                            <span className="ml-1 text-xs text-ink-faint">
                                {t.current ? 'champions' : t.won}
                            </span>
                        </div>
                    ))
                )}
            </td>
            {actions && (
                <td className="text-right">
                    {f.active && (
                        // Shown on row hover or focus where there's a mouse,
                        // so 40 red buttons don't shout over the table.
                        <button
                            type="button"
                            className="gm-btn gm-btn-danger gm-btn-sm group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:hover)]:opacity-0"
                            aria-label={`Disband ${f.name}`}
                            onClick={() => onDisband(f)}
                        >
                            Disband
                        </button>
                    )}
                </td>
            )}
        </tr>
    );
}
