<?php

namespace App\Http\Controllers;

use App\Enums\EmailTemplate;
use App\Enums\NewsEventType;
use App\Models\MatchType;
use App\Models\PpvEvent;
use App\Models\PromoType;
use App\Models\Wrestler;
use App\Services\Ppv\PpvCardService;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The public marketing pages (2026-11-25): the landing page at `/`, the full
 * feature list and pricing. Their numbers come from the catalog and config,
 * so the copy can't drift from the game.
 */
class LandingController extends Controller
{
    public function home(): Response
    {
        return Inertia::render('landing', [
            'stats' => $this->stats(),
            'fatigue_config' => $this->fatigueConfig(),
        ]);
    }

    public function features(): Response
    {
        return Inertia::render('features', ['stats' => $this->stats()]);
    }

    public function pricing(): Response
    {
        return Inertia::render('pricing', ['stats' => $this->stats()]);
    }

    /** A plain-language summary of /gm/docs (2026-12-24), one section per docs tab. */
    public function howItPlays(): Response
    {
        return Inertia::render('how-it-plays', [
            'stats' => $this->stats(),
            'fatigue_config' => $this->fatigueConfig(),
            'rules' => $this->rules(),
        ]);
    }

    /**
     * @return array{bar_size: int, safe_max: int, serious_at: int, max: int}
     */
    private function fatigueConfig(): array
    {
        return [
            'bar_size' => (int) config('gm.fatigue.bar_size'),
            'safe_max' => (int) config('gm.fatigue.safe_max'),
            'serious_at' => (int) config('gm.fatigue.serious_at'),
            'max' => (int) config('gm.fatigue.max'),
        ];
    }

    /**
     * The numbers the How it plays page quotes.
     *
     * @return array{weekly_matches: int, weekly_promos: int, ppv_matches: int, recovery_bars: int, losing_streak: int, unused_weeks: int, title_wait_weeks: int, rivalry_meetings: int, rivalry_window_weeks: int, rival_rivalries: int, faction_min: int, faction_max: int, faction_wins: int, weekly_crowd: array{int, int}, shared_ppv_crowd: array{int, int}}
     */
    private function rules(): array
    {
        return [
            'weekly_matches' => (int) config('gm.card.weekly_match_slots'),
            'weekly_promos' => (int) config('gm.card.weekly_promo_slots'),
            'ppv_matches' => (int) config('gm.card.ppv_match_slots'),
            'recovery_bars' => (int) config('gm.fatigue.rest_recovery_bars'),
            'losing_streak' => (int) config('gm.morale.losing_streak.0'),
            'unused_weeks' => (int) config('gm.morale.inactivity.0'),
            'title_wait_weeks' => (int) config('gm.morale.title_match.0'),
            'rivalry_meetings' => (int) config('gm.rivalries.auto_create_meetings'),
            'rivalry_window_weeks' => (int) config('gm.rivalries.auto_create_window_weeks'),
            'rival_rivalries' => (int) config('gm.ai.rivalries.max_per_brand'),
            'faction_min' => (int) config('gm.factions.min_members'),
            'faction_max' => (int) config('gm.factions.max_members'),
            'faction_wins' => (int) config('gm.factions.formation_wins'),
            'weekly_crowd' => $this->range('gm.attendance.ranges.weekly'),
            'shared_ppv_crowd' => $this->range('gm.attendance.ranges.shared_ppv'),
        ];
    }

    /** @return array{int, int} */
    private function range(string $key): array
    {
        /** @var array{int, int} $range */
        $range = config($key);

        return [(int) $range[0], (int) $range[1]];
    }

    /**
     * @return array{match_types: int, ppvs: int, promos: int, weeks: int, roster_cap: int, budget: int, redraft_picks: int, buried_alive_weeks: int, trade_max: int, shared_ppv_matches: int, wrestlemania_matches: int, rematch_weeks: int, superstars: int, news_kinds: int, email_kinds: int}
     */
    private function stats(): array
    {
        return [
            'match_types' => MatchType::count(),
            'ppvs' => PpvEvent::count(),
            'promos' => PromoType::count(),
            'weeks' => (int) config('gm.calendar.weeks_per_season'),
            'roster_cap' => (int) config('gm.roster_cap'),
            'budget' => (int) config('gm.starting_budget'),
            'redraft_picks' => (int) config('gm.ppv.redraft_picks_per_brand'),
            'buried_alive_weeks' => (int) config('gm.buried_alive.sit_out_weeks'),
            'trade_max' => (int) config('gm.trades.max_per_side'),
            'shared_ppv_matches' => PpvCardService::SHARED_PPV_MATCHES,
            'wrestlemania_matches' => PpvCardService::WM_MATCHES,
            'rematch_weeks' => (int) config('gm.titles.rematch_clause_weeks'),
            'superstars' => Wrestler::count(),
            'news_kinds' => count(NewsEventType::cases()),
            'email_kinds' => count(EmailTemplate::cases()),
        ];
    }
}
