<?php

use App\Enums\Brand;
use App\Enums\LedgerCategory;
use App\Models\Contract;
use App\Models\LedgerEntry;
use App\Models\PromoType;
use App\Services\Finance\FinancialReport;
use App\Services\Promos\PromoService;
use App\Services\Week\WeekResolver;
use Tests\Support\Card;
use Tests\Support\GameBuilder;

/*
| Financials: the starting budget is the opening balance, not income.
*/

function ledger($save, LedgerCategory $category, int $amount, int $week = 1): void
{
    LedgerEntry::create([
        'save_id' => $save->id,
        'brand' => Brand::Raw,
        'season' => 1,
        'week_number' => $week,
        'category' => $category,
        'amount' => $amount,
        'memo' => $category->label(),
    ]);
}

function statementLine(array $week, string $key): ?array
{
    return collect($week['sections'])->flatMap(fn (array $s): array => $s['lines'])->firstWhere('key', $key);
}

describe('the income statement (house rule, 2026-12-24)', function () {
    it('shows every line of an empty week at $0', function () {
        $save = GameBuilder::inSeason(raw: ['Edge'], smackdown: ['Batista']);
        LedgerEntry::where('save_id', $save->id)->delete();

        $week = app(FinancialReport::class)->forWeek($save, Brand::Raw, 4);

        expect(collect($week['sections'])->mapWithKeys(fn (array $s): array => [$s['label'] => array_column($s['lines'], 'label')])->all())->toBe([
            'Income' => ['Television Revenue', 'Live Attendance', 'Advertising Income', 'Merchandise Sponsorships Income', 'Contract Termination'],
            'Show Cost' => ['Match Costs', 'Promo Costs'],
            'Production Costs' => ['Arena Costs', 'Crew', 'Miscellaneous'],
            'Staff' => ['Superstar Contracts', 'Medical Rehab'],
        ])
            ->and(collect($week['sections'])->flatMap(fn (array $s): array => $s['lines'])->sum('amount'))->toBe(0)
            ->and($week['from'])->toBe('April 24')
            ->and($week['to'])->toBe('April 30');
    });

    it('puts every category on a line, and carries the balance from week to week', function () {
        $save = GameBuilder::inSeason(raw: ['Edge'], smackdown: ['Batista']);
        LedgerEntry::where('save_id', $save->id)->delete();
        ledger($save, LedgerCategory::StartingBudget, 12_000_000);
        ledger($save, LedgerCategory::SigningFee, -500_000);

        foreach (LedgerCategory::cases() as $i => $category) {
            if ($category !== LedgerCategory::StartingBudget) {
                ledger($save, $category, ($i + 1) * 1_000, week: 2);
            }
        }

        $report = app(FinancialReport::class);
        [$one, $two] = [$report->forWeek($save, Brand::Raw, 1), $report->forWeek($save, Brand::Raw, 2)];

        expect($one['beginning_balance'])->toBe(12_000_000)
            ->and($one['ending_balance'])->toBe(11_500_000)
            ->and($two['beginning_balance'])->toBe(11_500_000)
            ->and($two['ending_balance'])->toBe($report->history($save, Brand::Raw)[1]['balance'])
            ->and(collect($two['sections'])->flatMap(fn (array $s): array => $s['lines'])->sum('amount'))->toBe($two['net'])
            // Production from before the split keeps its own line.
            ->and(statementLine($two, 'show_production')['entries'])->toHaveCount(1);
    });

    it('counts an Interference success as income and its damage bill as a promo cost', function () {
        $save = GameBuilder::inSeason(raw: ['Edge'], smackdown: ['Batista']);
        LedgerEntry::where('save_id', $save->id)->delete();
        ledger($save, LedgerCategory::InterferenceResult, 100_000);
        ledger($save, LedgerCategory::InterferenceResult, -25_000, week: 2);

        $report = app(FinancialReport::class);
        [$won, $lost] = [$report->forWeek($save, Brand::Raw, 1), $report->forWeek($save, Brand::Raw, 2)];

        expect(statementLine($won, 'interference')['amount'])->toBe(100_000)
            ->and(statementLine($won, 'promos')['amount'])->toBe(0)
            ->and(statementLine($lost, 'interference'))->toBeNull()
            ->and(statementLine($lost, 'promos')['amount'])->toBe(-25_000);
    });

    it('lists Merchandise Sponsorship payouts apart from Advertising', function () {
        GameBuilder::passiveRival();
        config(['gm.promos.merchandise_chances' => [1.0], 'gm.promos.merchandise_payouts' => [50_000]]);
        $save = GameBuilder::inSeason(raw: ['Edge'], smackdown: ['Batista']);
        $show = Card::show($save);
        app(PromoService::class)->book($show, 1, PromoType::where('key', 'advertising')->sole());
        app(PromoService::class)->book($show, 2, PromoType::where('key', 'merchandise_sponsorship')->sole());

        app(WeekResolver::class)->resolve($save->refresh());
        $week = app(FinancialReport::class)->forWeek($save, Brand::Raw, 1);

        expect(statementLine($week, 'advertising')['amount'])->toBe(200_000)
            ->and(statementLine($week, 'merchandise')['amount'])->toBe(50_000);
    });
});

it('keeps the starting budget out of the week’s income, expenses and net', function () {
    $save = GameBuilder::inSeason(raw: ['Edge'], smackdown: ['Batista']);
    LedgerEntry::where('save_id', $save->id)->delete();
    ledger($save, LedgerCategory::StartingBudget, 15_000_000);
    ledger($save, LedgerCategory::SigningFee, -100_000);
    ledger($save, LedgerCategory::ShowIncome, 250_000);

    $week = app(FinancialReport::class)->forWeek($save, Brand::Raw, 1);

    expect($week['starting_budget'])->toBe(15_000_000)
        ->and($week['income'])->toBe(250_000)
        ->and($week['expenses'])->toBe(-100_000)
        ->and($week['net'])->toBe(150_000)
        ->and(collect($week['groups'])->flatMap(fn (array $g): array => $g['lines'])->pluck('category')->all())->toBe(['signing_fee', 'show_income']);
});

it('groups a week by night, then week-wide, and folds promos into one line (house rule, 2026-11-15)', function () {
    GameBuilder::passiveRival();
    $save = GameBuilder::inSeason(raw: ['Edge', 'Kane'], smackdown: ['Batista']);
    $show = Card::show($save);
    Card::book($save, $show, 1, Card::type('ladder', 'Single'), [['Edge'], ['Kane']]);
    app(PromoService::class)->book($show, 1, PromoType::where('key', 'advertising')->sole());

    app(WeekResolver::class)->resolve($save->refresh());

    $week = app(FinancialReport::class)->forWeek($save, Brand::Raw, 1);
    $night = collect($week['groups'])->firstWhere('name', $show->name);
    $weekWide = collect($week['groups'])->firstWhere('key', 'week');

    expect($week['title'])->toBe($show->name)
        ->and(collect($night['lines'])->pluck('group')->all())->toContain('match_cost', 'promos', 'production', 'television_revenue', 'show_income')
        ->and(collect($night['lines'])->firstWhere('group', 'promos')['label'])->toBe('Promos')
        // House rule (2026-11-17): no weekly salaries; contracts were paid when signed.
        ->and(collect($weekWide['lines'] ?? [])->pluck('category')->all())->not->toContain('contract_upkeep')
        ->and(statementLine($week, 'advertising')['amount'])->toBe(200_000)
        ->and(statementLine($week, 'television')['amount'])->toBeGreaterThanOrEqual(50_000)
        ->and(collect($night['lines'])->where('group', 'production')->sum('amount'))->toBe(-50_000)
        ->and($week['net'])->toBe(collect($week['groups'])->sum('total'));
});

it('still counts the starting budget in the running balance', function () {
    $save = GameBuilder::inSeason(raw: ['Edge'], smackdown: ['Batista']);
    LedgerEntry::where('save_id', $save->id)->delete();
    ledger($save, LedgerCategory::StartingBudget, 15_000_000);
    ledger($save, LedgerCategory::SigningFee, -100_000);
    ledger($save, LedgerCategory::ContractUpkeep, -8_000, week: 2);

    $history = app(FinancialReport::class)->history($save, Brand::Raw);

    expect($history[0]['income'])->toBe(0)
        ->and($history[0]['net'])->toBe(-100_000)
        ->and($history[0]['balance'])->toBe(14_900_000)
        ->and($history[1]['balance'])->toBe(14_892_000);
});

it('sums the weekly upkeep of the brand’s active contracts', function () {
    $save = GameBuilder::inSeason(raw: ['Edge', 'Kane'], smackdown: ['Batista']);

    $expected = (int) Contract::where('save_id', $save->id)->where('brand', Brand::Raw)->where('status', 'active')->sum('weekly_cost');

    expect(app(FinancialReport::class)->weeklyUpkeep($save, Brand::Raw))->toBe($expected)
        ->and($expected)->toBeGreaterThan(0);
});
