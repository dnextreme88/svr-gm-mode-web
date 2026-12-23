<?php

namespace App\Services\Week;

use App\Enums\MatchFamily;
use App\Enums\SaveStage;
use App\Enums\ShowStatus;
use App\Enums\ShowType;
use App\Exceptions\GameRuleException;
use App\Models\MatchSlot;
use App\Models\NewsEvent;
use App\Models\Save;
use App\Models\Show;
use App\Models\WeekAiring;
use App\Models\WeekResolution;
use App\Services\Ai\AiGm;
use App\Services\Calendar\CalendarService;
use App\Services\Finance\LedgerService;
use App\Services\Matches\ShowResolver;
use App\Services\Titles\MitbService;
use App\Services\Week\Steps\AirShows;
use Illuminate\Support\Facades\DB;

/**
 * Resolves a week (§2): runs every step in one DB transaction and records a
 * WeekResolution so the same week can never resolve twice.
 *
 * Live results (house rule): `begin()` airs the week up to the player's
 * first match and stops. The player then decides each of their matches in
 * air order (`decide()`: simulate or Book to Win), or `simulateAll()`. The
 * rival GM's shows air on their own as soon as they come up. After the last
 * match the rest of the week runs. Between requests the week's state lives
 * in a `WeekAiring`.
 */
class WeekResolver
{
    /**
     * Step order (see docs/20261018-gm-mode-build.md, Architecture).
     *
     * @var list<class-string<WeekStep>>
     */
    public const STEPS = [
        Steps\PrepareShows::class,
        AirShows::class,
        // House rule (2026-11-17): the shows' match and promo money, now that they're over.
        Steps\SettleShowMoney::class,
        // House rule (2026-11-01): the week's biggest crowd makes the news.
        Steps\AttendanceNews::class,
        // Right after the shows: teams that just won their 3rd match together.
        Steps\FactionFormation::class,
        Steps\RecoverFatigue::class,
        Steps\InjuryReturns::class,
        Steps\TickContracts::class,
        // House rule (2026-11-15): rehab for everyone still injured.
        Steps\PayMedicalCosts::class,
        Steps\UpdateMorale::class,
        // After defections, so the rival GM can refill what it just lost.
        Steps\RivalRosterUpkeep::class,
        Steps\ApplyPendingMoves::class,
        // House rule (2026-11-21): once the rosters are settled for the week.
        Steps\RivalTradeOffer::class,
        Steps\TitleUpkeep::class,
        // House rule: the rival awards or forfeits its vacated titles' #1 contenderships.
        Steps\SettleTitleVacancies::class,
        // The week's gate counts before the deficit check (house rule, 2026-11-15).
        Steps\PayShowIncome::class,
        Steps\TrackDeficit::class,
        Steps\SendContractEmails::class,
        Steps\SendReminders::class,
        Steps\PpvBuzz::class,
        Steps\WrestleManiaWrapUp::class,
        // Last before the week ends: fills whatever the week's news left empty.
        Steps\QuietWeekNews::class,
        Steps\AdvanceWeek::class,
    ];

    /**
     * @var list<class-string<WeekGuard>>
     */
    public const GUARDS = [
        Guards\DeficitChoiceGuard::class,
        Guards\TitleShotGuard::class,
        Guards\TitleVacancyGuard::class,
        Guards\PpvEntrantsGuard::class,
    ];

    /**
     * House rule (2026-11-01): a PPV week airs in two steps. The PPV night
     * airs first (`ppv`) and the week waits (`ppv_done`) while the player
     * books the weekly show with the PPV's results in hand; then the weekly
     * shows air (`weekly`) and the week finishes. A week without a PPV goes
     * straight to `weekly`.
     */
    public const PHASE_PPV = 'ppv';

    public const PHASE_PPV_DONE = 'ppv_done';

    public const PHASE_WEEKLY = 'weekly';

    /**
     * @param  list<WeekStep>|null  $steps  override the step list (tests)
     */
    public function __construct(
        private CalendarService $calendar,
        private ?array $steps = null,
    ) {}

    /**
     * Resolve the save's current week.
     */
    public function resolve(Save $save): WeekResolution
    {
        return $this->resolveWeek($save, $save->current_week);
    }

    /**
     * Idempotent per (save, week): a week that already resolved returns its
     * existing record without running anything again. A week that is airing
     * live is finished by simulating the rest of it.
     */
    public function resolveWeek(Save $save, int $week): WeekResolution
    {
        $existing = WeekResolution::where('save_id', $save->id)->where('week_number', $week)->first();

        if ($existing !== null) {
            return $existing;
        }

        if ($this->airing($save, $week) !== null) {
            $this->simulateAll($save, wholeWeek: true);

            return WeekResolution::where('save_id', $save->id)->where('week_number', $week)->firstOrFail();
        }

        foreach (self::GUARDS as $guard) {
            app($guard)->check($save, $week);
        }

        return DB::transaction(function () use ($save, $week): WeekResolution {
            $locked = $this->lock($save, $week);

            $existing = WeekResolution::where('save_id', $locked->id)->where('week_number', $week)->first();

            if ($existing !== null) {
                return $existing;
            }

            $resolution = WeekResolution::create([
                'save_id' => $locked->id,
                'week_number' => $week,
                'season' => $this->calendar->seasonOf($week),
            ]);

            $context = new WeekContext($locked, $week, $this->calendar->seasonOf($week));

            foreach ($this->steps() as $step) {
                $step->handle($context);
            }

            $resolution->update(['summary' => $context->data['summary'] ?? []]);
            $save->refresh();

            return $resolution;
        });
    }

    /**
     * The week airing live and not finished yet, if any.
     */
    public function airing(Save $save, ?int $week = null): ?WeekAiring
    {
        return WeekAiring::where('save_id', $save->id)
            ->where('week_number', $week ?? $save->current_week)
            ->whereNull('completed_at')
            ->first();
    }

    /**
     * The PPV night has aired and the week waits for the weekly show.
     */
    public function awaitingWeekly(Save $save): bool
    {
        return ($this->airing($save)?->context['phase'] ?? null) === self::PHASE_PPV_DONE;
    }

    /**
     * Roster moves wait until the week's results are in.
     */
    public function assertNotAiring(Save $save): void
    {
        if ($this->airing($save) !== null) {
            throw new GameRuleException("Finish this week's shows first.");
        }
    }

    /**
     * Start airing the current week live: book the AI's cards, air the
     * rival's shows that come before the player's first match, and wait
     * there. In a PPV week only the PPV night airs (see `PHASE_PPV`). Does
     * nothing if the week already started or resolved.
     */
    public function begin(Save $save): void
    {
        $week = $save->current_week;

        if ($this->started($save, $week)) {
            return;
        }

        // A PPV night of its own only when the player has a card on it (house
        // rule, 2026-11-12): the rival's brand-only PPV airs with the weekly
        // shows, simulated, so the player goes straight to their weekly show.
        $ppvNight = Show::where('save_id', $save->id)
            ->where('week_number', $week)
            ->where('show_type', ShowType::Ppv)
            ->where(fn ($q) => $q->where('brand', $save->player_brand)->orWhereNull('brand'))
            ->exists();

        foreach (self::GUARDS as $guard) {
            // Earned title shots can go on the weekly show, booked after the PPV.
            if (! ($ppvNight && $guard === Guards\TitleShotGuard::class)) {
                app($guard)->check($save, $week);
            }
        }

        DB::transaction(function () use ($save, $week, $ppvNight): void {
            $locked = $this->lock($save, $week);

            if ($this->started($locked, $week)) {
                return;
            }

            $airing = WeekAiring::create(['save_id' => $locked->id, 'week_number' => $week, 'context' => [], 'rng_states' => []]);
            $context = new WeekContext($locked, $week, $this->calendar->seasonOf($week));
            $context->data['phase'] = $ppvNight ? self::PHASE_PPV : self::PHASE_WEEKLY;
            // House rule (2026-11-16): the News opens after the PPV night,
            // with only what happened from here on (not a signing made
            // earlier in the week).
            $context->data['news_after_id'] = (int) NewsEvent::where('save_id', $locked->id)->max('id');

            foreach ($this->opening() as $step) {
                app($step)->handle($context);
            }

            $this->airShows()->start($context);
            Show::where('save_id', $locked->id)
                ->where('week_number', $week)
                ->where('status', '!=', ShowStatus::Aired)
                ->when($ppvNight, fn ($q) => $q->where('show_type', ShowType::Ppv))
                ->update(['status' => ShowStatus::Airing]);

            $this->proceed($airing, $context);
        });

        $save->refresh();
    }

    /**
     * After the PPV night: air the weekly shows the player has now booked,
     * then finish the week.
     */
    public function continueWeek(Save $save): void
    {
        DB::transaction(function () use ($save): void {
            [$airing, $context] = $this->resume($save);

            if (($context->data['phase'] ?? null) !== self::PHASE_PPV_DONE) {
                throw new GameRuleException('The PPV is still airing.');
            }

            $this->startWeekly($airing, $context, guards: true);
        });

        $save->refresh();
    }

    /**
     * The rival books its weekly show now, with the PPV's results in hand,
     * and the weekly shows start airing.
     */
    private function startWeekly(WeekAiring $airing, WeekContext $context, bool $guards): void
    {
        if ($guards) {
            foreach (self::GUARDS as $guard) {
                app($guard)->check($context->save, $context->week);
            }
        }

        $weekly = Show::where('save_id', $context->save->id)
            ->where('week_number', $context->week)
            ->where('show_type', ShowType::Weekly)
            ->where('status', '!=', ShowStatus::Aired)
            ->get();

        foreach ($weekly as $show) {
            if ($show->brand === $context->save->rivalBrand()) {
                app(AiGm::class)->bookShow($show);
            }

            $show->update(['status' => ShowStatus::Airing]);
        }

        $context->data['phase'] = self::PHASE_WEEKLY;
        $this->proceed($airing, $context);
    }

    /**
     * Air the player's next match: simulated, or won by `$bookedSide` (Book
     * to Win). `$slotId` must be the match that is up next. A Gauntlet
     * takes `$bookedBouts` instead: the side booked to win each bout, in
     * order, with null (and only nulls after it) to simulate the rest.
     *
     * @param  list<int|null>  $bookedBouts
     */
    public function decide(Save $save, int $slotId, ?int $bookedSide = null, array $bookedBouts = []): void
    {
        DB::transaction(function () use ($save, $slotId, $bookedSide, $bookedBouts): void {
            [$airing, $context] = $this->resume($save);
            $show = $this->airShows()->current($context);
            $next = $show === null ? null : $this->shows()->nextMatch($show);

            if (isset($context->data['cash_in_offer'])) {
                throw new GameRuleException('Answer the Money in the Bank cash-in first.');
            }

            if ($show === null || $next === null || $next->id !== $slotId) {
                throw new GameRuleException('That match is not up next.');
            }

            if ($bookedSide !== null && ! array_key_exists($bookedSide, $next->sides())) {
                throw new GameRuleException('Pick one of the sides in this match.');
            }

            if ($bookedBouts !== []) {
                $this->assertGauntletPicks($next, $bookedBouts);
            }

            $aired = $this->shows()->airNext($show, $context, $bookedSide, $bookedBouts);

            // House rule: after a world title match the player's briefcase
            // holder may cash in; the week waits for the answer.
            if ($aired !== null && $this->mitb()->afterOption($context->save, $aired->refresh(), $context->week) !== null) {
                $context->data['cash_in_offer'] = $aired->id;
            }

            $this->proceed($airing, $context);
        });

        $save->refresh();
    }

    /**
     * Cash in the player's briefcase during the match that is up next: the
     * holder joins it (house rule).
     */
    public function cashInDuring(Save $save, int $slotId): void
    {
        DB::transaction(function () use ($save, $slotId): void {
            [, $context] = $this->resume($save);
            $show = $this->airShows()->current($context);
            $next = $show === null ? null : $this->shows()->nextMatch($show);

            if ($next === null || $next->id !== $slotId) {
                throw new GameRuleException('That match is not up next.');
            }

            $this->mitb()->cashInDuring($context->save, $next, $context->week);
        });

        $save->refresh();
    }

    /**
     * Answer the cash-in offered after a world title match: cash in (a new
     * title match follows it) or let it go, then carry on airing.
     */
    public function answerCashIn(Save $save, bool $cashIn): void
    {
        DB::transaction(function () use ($save, $cashIn): void {
            [$airing, $context] = $this->resume($save);
            $slotId = $context->data['cash_in_offer'] ?? null;

            if ($slotId === null) {
                throw new GameRuleException('There’s no cash-in to answer.');
            }

            unset($context->data['cash_in_offer']);

            if ($cashIn) {
                $this->mitb()->cashInAfter($context->save, MatchSlot::findOrFail((int) $slotId), $context->week);
            }

            $this->proceed($airing, $context);
        });

        $save->refresh();
    }

    /**
     * The world title match a cash-in is being offered after, if any.
     */
    public function cashInOffer(Save $save): ?MatchSlot
    {
        $id = $this->airing($save)?->context['cash_in_offer'] ?? null;

        return $id === null ? null : MatchSlot::find((int) $id);
    }

    /**
     * Gauntlet picks follow the chain: bout 1 is entrants 1 and 2, and each
     * booked winner meets the next entrant. Once a bout is simulated the
     * next pairing isn't known, so the rest must be simulated too.
     *
     * @param  list<int|null>  $picks
     */
    private function assertGauntletPicks(MatchSlot $slot, array $picks): void
    {
        $order = array_keys($slot->sides());

        if ($slot->matchType?->family !== MatchFamily::Gauntlet || count($picks) > count($order) - 1) {
            throw new GameRuleException('Bout picks are only for a Gauntlet, one per bout.');
        }

        $holder = $order[0];

        foreach ($picks as $round => $pick) {
            if ($pick === null) {
                if (array_filter(array_slice($picks, $round), fn (?int $p): bool => $p !== null) !== []) {
                    throw new GameRuleException('After a simulated bout, the rest of the Gauntlet is simulated too.');
                }

                return;
            }

            if (! in_array($pick, [$holder, $order[$round + 1]], true)) {
                throw new GameRuleException('Bout '.($round + 1).': pick one of the two superstars in it.');
            }

            $holder = $pick;
        }
    }

    /**
     * A slot an interbrand card gives the rival GM: it simulates on its own.
     */
    private function isRivalSlot(MatchSlot $slot, Save $save): bool
    {
        return $slot->owner_brand !== null && $slot->owner_brand !== $save->player_brand;
    }

    /**
     * Simulate every match left on what's airing: the PPV night, or the
     * weekly shows and the rest of the week. `$wholeWeek` carries on past
     * the PPV night as booked (Simulate to here).
     */
    public function simulateAll(Save $save, bool $wholeWeek = false): void
    {
        DB::transaction(function () use ($save, $wholeWeek): void {
            [$airing, $context] = $this->resume($save);
            // Simulating the rest passes on a cash-in still on offer.
            unset($context->data['cash_in_offer']);

            do {
                if ($wholeWeek && ($context->data['phase'] ?? null) === self::PHASE_PPV_DONE) {
                    $this->startWeekly($airing, $context, guards: false);
                }

                while (! $airing->isComplete() && ($show = $this->airShows()->current($context)) !== null) {
                    $this->shows()->airNext($show, $context);
                    $this->proceed($airing, $context);
                }
            } while ($wholeWeek && ! $airing->isComplete() && ($context->data['phase'] ?? null) === self::PHASE_PPV_DONE);
        });

        $save->refresh();
    }

    /**
     * Air whatever needs no decision (the rival's shows, a finished show's
     * last promos), stop at the next match the player decides, and finish
     * the week once everything has aired.
     */
    private function proceed(WeekAiring $airing, WeekContext $context): void
    {
        // A cash-in offered after a title match waits for the player.
        if (isset($context->data['cash_in_offer'])) {
            $airing->update(['context' => $context->data, 'rng_states' => $context->streamStates()]);

            return;
        }

        foreach ($this->airShows()->ordered($context) as $show) {
            if ($show->status === ShowStatus::Aired) {
                continue;
            }

            if (! $this->airShows()->isLive($show, $context->save)) {
                $this->shows()->air($show, $context);

                continue;
            }

            // On an interbrand card (house rule, 2026-11-12) the rival's own
            // slots simulate when their turn comes; the player decides theirs
            // and the shared ones (WrestleMania's series, the main events).
            while (($next = $this->shows()->nextMatch($show)) !== null && $this->isRivalSlot($next, $context->save)) {
                $this->shows()->airNext($show, $context);

                if (isset($context->data['cash_in_offer'])) {
                    $airing->update(['context' => $context->data, 'rng_states' => $context->streamStates()]);

                    return;
                }
            }

            if ($this->shows()->nextMatch($show) !== null) {
                $airing->update(['context' => $context->data, 'rng_states' => $context->streamStates()]);

                return;
            }

            $this->shows()->close($show, $context);
        }

        // The PPV night is over: wait for the player to book the weekly show.
        // WrestleMania week has none (house rule, 2026-11-16), so its night
        // closes the week straight into the WrestleMania season draft.
        if (($context->data['phase'] ?? null) === self::PHASE_PPV && $this->hasWeeklyShows($context)) {
            $context->data['phase'] = self::PHASE_PPV_DONE;
            // House rule (2026-11-17): the PPV night's news is in, so its match
            // and promo money reaches the budget now.
            app(LedgerService::class)->settle($context->save, $context->week);
            $airing->update(['context' => $context->data, 'rng_states' => $context->streamStates()]);

            return;
        }

        foreach ($this->closing() as $step) {
            app($step)->handle($context);
        }

        WeekResolution::create([
            'save_id' => $context->save->id,
            'week_number' => $context->week,
            'season' => $context->season,
            'summary' => $context->data['summary'] ?? [],
        ]);

        $airing->update(['context' => $context->data, 'rng_states' => $context->streamStates(), 'completed_at' => now()]);
    }

    private function hasWeeklyShows(WeekContext $context): bool
    {
        return Show::where('save_id', $context->save->id)
            ->where('week_number', $context->week)
            ->where('show_type', ShowType::Weekly)
            ->exists();
    }

    /**
     * @return array{0: WeekAiring, 1: WeekContext}
     */
    private function resume(Save $save): array
    {
        /** @var Save $locked */
        $locked = Save::whereKey($save->id)->lockForUpdate()->firstOrFail();
        $airing = $this->airing($locked) ?? throw new GameRuleException('This week is not airing.');

        $context = new WeekContext($locked, $airing->week_number, $this->calendar->seasonOf($airing->week_number));
        $context->data = $airing->context;
        $context->restoreStreams($airing->rng_states);

        return [$airing, $context];
    }

    private function started(Save $save, int $week): bool
    {
        return WeekResolution::where('save_id', $save->id)->where('week_number', $week)->exists()
            || WeekAiring::where('save_id', $save->id)->where('week_number', $week)->exists();
    }

    private function lock(Save $save, int $week): Save
    {
        /** @var Save $locked */
        $locked = Save::whereKey($save->id)->lockForUpdate()->firstOrFail();

        if ($locked->stage !== SaveStage::InSeason) {
            throw new GameRuleException('The season has not started yet.');
        }

        if ($week !== $locked->current_week) {
            throw new GameRuleException("Week {$week} is not the current week.");
        }

        return $locked;
    }

    /**
     * Steps that run before the shows air.
     *
     * @return list<class-string<WeekStep>>
     */
    private function opening(): array
    {
        return array_slice(self::STEPS, 0, (int) array_search(AirShows::class, self::STEPS, true));
    }

    /**
     * Steps that run after the shows air.
     *
     * @return list<class-string<WeekStep>>
     */
    private function closing(): array
    {
        return array_slice(self::STEPS, (int) array_search(AirShows::class, self::STEPS, true) + 1);
    }

    private function mitb(): MitbService
    {
        return app(MitbService::class);
    }

    private function airShows(): AirShows
    {
        return app(AirShows::class);
    }

    private function shows(): ShowResolver
    {
        return app(ShowResolver::class);
    }

    /**
     * @return list<WeekStep>
     */
    private function steps(): array
    {
        return $this->steps ?? array_map(fn (string $class): WeekStep => app($class), self::STEPS);
    }
}
