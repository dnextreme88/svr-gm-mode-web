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
            'fatigue_config' => [
                'bar_size' => (int) config('gm.fatigue.bar_size'),
                'safe_max' => (int) config('gm.fatigue.safe_max'),
                'serious_at' => (int) config('gm.fatigue.serious_at'),
                'max' => (int) config('gm.fatigue.max'),
            ],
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
