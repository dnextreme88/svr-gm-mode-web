# Financials: the Original's Income Statement

**Executed:** 2026-12-24

## Why

The original SvR 2006 GM Mode shows each week as an income statement with fixed lines. Our Financials page recorded nearly the same money but grouped it by night, had no television revenue, and charged production as one amount.

## Rules

- **Television revenue:** each weekly show pays its brand $50,000 plus $1,500 per point of its draw score (`gm.finances.television`, assumption). PPVs earn none.
- **Production costs:** the same $50,000 a weekly show and $100,000 a PPV night, now in three lines.

    |               | Weekly show | PPV night |
    | ------------- | ----------- | --------- |
    | Arena Costs   | $18,000     | $36,000   |
    | Crew          | $20,000     | $40,000   |
    | Miscellaneous | $12,000     | $24,000   |

- **Merchandise Sponsorships Income** is what the week's successful Merchandise Sponsorship promos paid. There are no merchandise sales per fan.
- **Medical Rehab** stands in for the original's Trainers line and is unchanged.
- An Interference success is income. Its damage bill is a promo cost.

## The page

- **Statement** (default) and **By night** buttons switch between the original's layout and the per-night grouping. Both add up to the same net.
- The income and cost bars moved to a **Where the money went** panel above the season trend, and follow the statement's lines.

## Changes

- `config/gm.php`: `finances.television`; `finances.show_cost` split into parts.
- `LedgerCategory`: `TelevisionRevenue`, `ArenaCost`, `CrewCost`, `MiscellaneousCost`. `ShowProduction` stays for careers from before this, on its own statement line.
- `PayShowIncome` posts the TV money; `ShowResolver::chargeProduction` posts the three lines; `AttendanceNights` carries each night's draw score.
- `FinancialReport::forWeek`: `sections`, `from`, `to`, `beginning_balance` and `ending_balance`; `totals` is gone.
- `CLAUDE.md`, `/gm/docs` (Finances: each week) and the guided tour updated.

## Balance

Measured on the three demo careers (`composer demo`, season 1, both brands):

|                      | Before        | After            |
| -------------------- | ------------- | ---------------- |
| Season net per brand | −$8M to −$11M | −$4.3M to −$5.4M |
| TV revenue           | none          | $4.9M to $5.4M   |

The runs aren't identical (more money changes who gets signed), so read the difference as approximate. Nothing else was retuned.
