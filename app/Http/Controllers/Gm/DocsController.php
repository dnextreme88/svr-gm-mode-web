<?php

namespace App\Http\Controllers\Gm;

use App\Enums\Brand;
use App\Enums\ConditionalStory;
use App\Enums\InjurySeverity;
use App\Enums\PromoTypeKey;
use App\Enums\Stipulation;
use App\Http\Controllers\Controller;
use App\Models\Faction;
use App\Models\InjuryType;
use App\Models\MatchType;
use App\Models\PpvEvent;
use App\Models\PromoType;
use App\Models\Save;
use App\Models\Wrestler;
use App\Services\Calendar\CalendarService;
use App\Services\Mail\EmailTexts;
use App\Services\News\FallbackStories;
use App\Services\News\NewsCatalog;
use App\Services\News\PromoStories;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Reference pages built from the catalog: match types (§10), fatigue and
 * injuries (§6), specialties (§21), stipulations (§22), promos, news and email, and the season calendar. Nothing here is
 * per-save: it's served both inside a career (with the GM header and nav)
 * and from the save list, without one.
 */
class DocsController extends Controller
{
    /**
     * `$save` is only bound on the in-career route, so the GM header is shared.
     */
    public function __invoke(NewsCatalog $catalog, CalendarService $calendar, ?Save $save = null): Response
    {
        $matchTypes = MatchType::with('ppvExclusive')
            ->orderBy('sort_order')
            ->get()
            ->groupBy(fn (MatchType $type): string => $type->family->value)
            ->map(fn ($types, string $family): array => [
                'family' => $family,
                'label' => $types->first()->family->label(),
                'variants' => $types->map(fn (MatchType $type): array => [
                    'id' => $type->id,
                    'variant' => $type->variant,
                    'sides' => $type->sides,
                    'competitors' => $type->competitorCount(),
                    'managers' => count($type->manager_sides),
                    'fatigue_bars' => $type->fatigue_cost_bars,
                    'cost' => $type->cost,
                    'dq' => $type->dq_enabled,
                    'countout' => $type->countout_enabled,
                    'rope_breaks' => $type->rope_breaks,
                    'ring_out' => $type->ring_out,
                    'captain_fall' => $type->captain_fall,
                    'timed' => $type->timed,
                    'titles_allowed' => $type->titles_allowed,
                    'divas_only' => $type->divas_only,
                    'divas_allowed' => $type->divas_allowed,
                    'elimination' => $type->is_elimination,
                    'ppv_only' => $type->ppv_only,
                    'ppv_exclusive' => $type->ppvExclusive?->name,
                    'brand' => $type->brand_restriction?->value,
                    'gm_bookable' => $type->gm_bookable,
                    'special_referee' => $type->hasSpecialReferee(),
                    'win_condition' => $type->win_condition,
                ])->values(),
            ])
            ->values();

        $injuries = InjuryType::with('escalatesTo')
            ->orderBy('min_weeks')
            ->orderBy('label')
            ->get()
            ->map(fn (InjuryType $type): array => [
                'label' => $type->label,
                'severity' => $type->severity->value,
                'min_weeks' => $type->min_weeks,
                'max_weeks' => $type->max_weeks,
                'escalates_to' => $type->escalatesTo?->label,
            ]);

        $specialists = Wrestler::with('specialties')
            ->whereHas('specialties')
            ->orderBy('name')
            ->get()
            ->map(fn (Wrestler $wrestler): array => [
                'name' => $wrestler->name,
                'roster_type' => $wrestler->roster_type->value,
                'weight_class' => $wrestler->weight_class->value,
                'specialties' => $wrestler->specialtyFamilies(),
            ]);

        return Inertia::render('gm/docs', [
            'match_types' => $matchTypes,
            'injuries' => [
                'minor' => $injuries->where('severity', InjurySeverity::Minor->value)->values(),
                'serious' => $injuries->where('severity', InjurySeverity::Serious->value)->values(),
            ],
            'fatigue' => [
                'bar_size' => (int) config('gm.fatigue.bar_size'),
                'max' => (int) config('gm.fatigue.max'),
                'safe_max' => (int) config('gm.fatigue.safe_max'),
                'serious_at' => (int) config('gm.fatigue.serious_at'),
                'rest_recovery_bars' => (int) config('gm.fatigue.rest_recovery_bars'),
                'serious_share' => (float) config('gm.injuries.serious_share'),
                'escalation_chance' => (float) config('gm.injuries.escalation_chance'),
            ],
            'specialists' => $specialists,
            // Fan attendance (house rule, 2026-11-01): the draw score, crowds and gate.
            'attendance' => (array) config('gm.attendance'),
            // House rule (2026-11-15): salaries, running costs and income.
            'finances' => [
                // A month's salary per roster type, from the catalog.
                'salaries' => Wrestler::query()->get()->groupBy(fn (Wrestler $w): string => $w->roster_type->value)
                    ->map(fn ($group): int => (int) $group->max('monthly_salary'))->all(),
                'months' => array_map('intval', (array) config('gm.contracts.months')),
                'show_cost' => (array) config('gm.finances.show_cost'),
                'television' => array_map('intval', (array) config('gm.finances.television')),
                'medical' => array_map('intval', (array) config('gm.finances.medical')),
                'attendance_bonus' => (int) config('gm.finances.attendance_bonus'),
                'ticket_prices' => array_map('intval', (array) config('gm.attendance.ticket_prices')),
            ],
            // House rule (2026-11-21): the winning odds' modifiers.
            'winning_odds' => (array) config('gm.outcomes.winning_odds'),
            'rosters' => [
                'cap' => (int) config('gm.roster_cap'),
                'starting_budget' => (int) config('gm.starting_budget'),
                'contract_weeks' => (int) config('gm.contracts.draft_default_length'),
                'wwe_contract_weeks' => (int) config('gm.contracts.wwe_roster_length'),
                'legends_draftable' => (bool) config('gm.draft.legends_draftable'),
                'ai_roll_max' => (int) config('gm.draft.ai_roll_max'),
                'ai_focus_from' => (int) config('gm.draft.ai_focus_from'),
                'wwe' => collect(Brand::cases())->mapWithKeys(fn (Brand $brand): array => [
                    $brand->value => Wrestler::where('placeholder_brand', $brand)
                        ->orderBy('name')
                        ->get()
                        ->map(fn (Wrestler $wrestler): array => [
                            'name' => $wrestler->name,
                            'roster_type' => $wrestler->roster_type->value,
                            'weight_class' => $wrestler->weight_class->value,
                        ]),
                ]),
            ],
            // Morale (§15) and defection (§8), from config.
            'morale' => [
                'thresholds' => [
                    'losing_streak' => array_map('intval', (array) config('gm.morale.losing_streak')),
                    'contract_extension' => array_map('intval', (array) config('gm.morale.contract_extension')),
                    'title_match' => array_map('intval', (array) config('gm.morale.title_match')),
                    'inactivity' => array_map('intval', (array) config('gm.morale.inactivity')),
                ],
                'champions_exempt' => (bool) config('gm.morale.champions_exempt_from_title_demand'),
                'defection_unsatisfied_percent' => (int) round((float) config('gm.defection.chance.unsatisfied') * 100),
                'defection_upset_percent' => (int) round((float) config('gm.defection.chance.upset') * 100),
                'blocked_sit_out_weeks' => (int) config('gm.defection.blocked_sit_out_weeks'),
            ],
            'rival' => [
                'booking' => (array) config('gm.ai.booking'),
                'titles' => (array) config('gm.ai.titles'),
                'promos' => [
                    'interference_every_weeks' => (int) config('gm.ai.promos.interference_every_weeks'),
                    'slander_gap_weeks' => (array) config('gm.ai.promos.slander_gap_weeks'),
                    'title_hype_weights' => (array) config('gm.ai.promos.title_hype_weights'),
                ],
                'rivalries' => (array) config('gm.ai.rivalries'),
                'roster' => (array) config('gm.ai.roster'),
                'trades' => (array) config('gm.ai.trades'),
                'mitb' => (array) config('gm.ai.mitb'),
                'max_focus_picks' => (int) config('gm.ai.draft.max_focus_picks'),
                'teammate_chance' => (int) config('gm.ai.draft.teammate_chance'),
                // House rule (2026-11-21): its draft contracts and the money it keeps back.
                'draft_lengths' => array_map('intval', (array) config('gm.ai.draft.lengths')),
                'draft_reserve' => [(int) config('gm.ai.draft.reserve_min'), (int) config('gm.ai.draft.reserve_max')],
                'low_cash' => (int) config('gm.emails.low_cash_threshold'),
            ],
            'promos' => [
                'slots' => (int) config('gm.card.weekly_promo_slots'),
                'merchandise_chances' => array_values(array_map('floatval', (array) config('gm.promos.merchandise_chances'))),
                'merchandise_payouts' => array_values(array_map('intval', (array) config('gm.promos.merchandise_payouts'))),
                'advertising' => (int) config('gm.promos.amounts.advertising'),
                'interference_payout' => array_map('intval', (array) config('gm.promos.interference_payout')),
                'call_out_heat' => (int) config('gm.rivalries.heat_per_call_out'),
                // Slander and Interference backfire when overused (house rule).
                'overuse' => [
                    'window_weeks' => (int) config('gm.promos.overuse.window_weeks'),
                    'max_uses' => (int) config('gm.promos.overuse.max_uses'),
                ],
                // Rivalry heat (RivalryService), explained beside the rivalry promos.
                'rivalry_heat' => (array) config('gm.rivalries'),
                'types' => PromoType::orderBy('name')->get()->map(fn (PromoType $t): array => [
                    'key' => $t->key->value,
                    'name' => $t->name,
                    'amount' => $t->base_amount,
                    'variable_amount' => $t->variable_amount,
                    'success_rate' => $t->successRate(),
                    'success_range' => $t->successRange(),
                    'fatigue_bars' => $t->fatigue_bars,
                    'recovery_bars' => (int) config('gm.promos.recovery_bars.'.$t->key->value, 0),
                    'targets_rival' => $t->targets_rival,
                    'requirement' => $t->requirement,
                    'effect' => $t->effect,
                ])->values(),
            ],
            'stipulations' => array_map(fn (Stipulation $s): array => [
                'value' => $s->value,
                'label' => $s->label(),
            ], Stipulation::cases()),
            'quiet_stories' => FallbackStories::catalog(),
            'promo_stories' => collect(PromoStories::catalog())->map(fn (array $situations, string $key): array => [
                'key' => $key,
                'name' => PromoTypeKey::from($key)->label(),
                'situations' => $situations,
            ])->sortBy('name')->values(),
            'news' => [
                'stories_per_brand' => (int) config('gm.news.stories_per_brand'),
                'groups' => NewsCatalog::GROUPS,
                'events' => $catalog->entries(),
                // House rule (2026-11-07): conditional match stories.
                'stories' => $this->conditionalStories(),
            ],
            // House rule (2026-11-07): the Rematch Clause Active Effect.
            'rematch_clause' => [
                'weeks' => (int) config('gm.titles.rematch_clause_weeks'),
                'rival_chances' => array_map(fn ($c): int => (int) round((float) $c * 100), (array) config('gm.ai.titles.rematch_clause_chances')),
            ],
            'emails' => $this->emails(),
            'results' => [
                'buried_alive_weeks' => (int) config('gm.buried_alive.sit_out_weeks'),
                'rumble_entrants_per_brand' => (int) config('gm.ppv.royal_rumble_entrants_per_brand'),
            ],
            // Factions (house rule): the rules, and the seeded real-life ones
            // only. Factions formed in a career aren't listed here.
            'factions' => [
                'min_members' => (int) config('gm.factions.min_members'),
                'max_members' => (int) config('gm.factions.max_members'),
                'formation_wins' => (int) config('gm.factions.formation_wins'),
                'formation_max_size' => (int) config('gm.factions.formation_max_size'),
                'seeded' => Faction::with('members')->orderBy('faction_name')->get()->map(fn (Faction $f): array => [
                    'name' => $f->faction_name,
                    'type' => $f->faction_type->value,
                    'formed' => $f->date_formed->format('M j, Y'),
                    'disbanded' => $f->date_disbanded?->format('M j, Y'),
                    'members' => $f->members->map(fn (Wrestler $w): array => [
                        'name' => $w->name,
                        'roster_type' => $w->roster_type->value,
                        'weight_class' => $w->weight_class->value,
                    ])->values(),
                ])->values(),
            ],
            'calendar' => [
                'weekly_show_days' => (array) config('gm.calendar.weekly_show_days'),
                'redraft_picks' => (int) config('gm.ppv.redraft_picks_per_brand'),
                'weeks_per_season' => $calendar->weeksPerSeason(),
                'season_start' => $calendar->date(1)->format('D M j, Y'),
                'season_end' => $calendar->date($calendar->weeksPerSeason())->format('D M j, Y'),
                'ppvs' => PpvEvent::orderBy('season_week')->get()->map(fn (PpvEvent $ppv): array => [
                    'key' => $ppv->key->value,
                    'name' => $ppv->name,
                    'season_week' => $ppv->season_week,
                    'date' => $calendar->date($ppv->season_week)->format('D M j, Y'),
                    'brand_scope' => $ppv->brand_scope->value,
                ])->values(),
            ],
        ]);
    }

    /**
     * Conditional match stories (house rule, 2026-11-07): who, when, the
     * chances and cooldown, and whether it changes the result. Numbers come
     * from `gm.stories`.
     *
     * @return list<array{story: string, who: string, when: string, chances: string, cooldown: string, changes_result: bool}>
     */
    private function conditionalStories(): array
    {
        $pct = fn (string $key): string => round((float) config("gm.stories.{$key}") * 100).'%';
        $heat = (int) config('gm.stories.lights_out.min_heat');
        $rivalryWhen = "In the rival's simulated match when the rivalry is at {$heat}+ heat, a Continue Rivalry promo for it is booked on any of the brand's cards this week, and the two don't wrestle each other this week.";

        return [
            [
                'story' => ConditionalStory::HornswoggleShillelagh->label(),
                'who' => 'Finlay, helped by Hornswoggle',
                'when' => 'Finlay wins a simulated match decisively.',
                'chances' => "{$pct('shillelagh.chance')} that Hornswoggle slipped him his shillelagh.",
                'cooldown' => (int) config('gm.stories.shillelagh.lockout_weeks').' weeks after it happens.',
                'changes_result' => false,
            ],
            [
                'story' => ConditionalStory::UndertakerLightsOut->label(),
                'who' => "Undertaker's rival",
                'when' => $rivalryWhen,
                'chances' => "The lights go out for about 10 seconds, then a Chokeslam or Tombstone Piledriver. The rival loses {$pct('lights_out.win_chance')} of the time, else wins anyway.",
                'cooldown' => 'Once it works, never again in that rivalry. If the rival wins, it tries again in their next eligible match.',
                'changes_result' => true,
            ],
            [
                'story' => ConditionalStory::KanePyro->label(),
                'who' => "Kane's rival",
                'when' => $rivalryWhen,
                'chances' => "Pyro from the ramp or the ring turnbuckles. The rival loses {$pct('pyro.win_chance')} of the time, else wins anyway.",
                'cooldown' => 'Once it works, never again in that rivalry. If the rival wins, it tries again in their next eligible match.',
                'changes_result' => true,
            ],
            [
                'story' => ConditionalStory::DudleyTables->label(),
                'who' => '2 or 3 of Bubba Ray, D-Von and Spike Dudley teaming, while the Dudley Boyz are together',
                'when' => 'Every simulated match they team in.',
                'chances' => "The table spot lands {$pct('tables.land_chance')} of the time. Then they win {$pct('tables.win_chance')}, or always in a Tables match.",
                'cooldown' => (int) config('gm.stories.tables.cooldown_weeks').' weeks after a spot that lands. A miss tries again next match.',
                'changes_result' => true,
            ],
            [
                'story' => ConditionalStory::HardyLadder->label(),
                'who' => 'Jeff and Matt Hardy teaming, while Team Xtreme are together (Lita optional, competing or managing)',
                'when' => 'Every simulated match they team in.',
                'chances' => "Jeff's Swanton Bomb or Matt's Leg Drop off a ladder lands {$pct('ladder.land_chance')} of the time. Then they win {$pct('ladder.win_chance')}, or always in a Ladder match.",
                'cooldown' => (int) config('gm.stories.ladder.cooldown_weeks').' weeks after a spot that lands. A miss tries again next match.',
                'changes_result' => true,
            ],
        ];
    }

    /**
     * Every GM email: who sends it and when, with the thresholds from config,
     * and every body it can have (`EmailTexts`, house rule 2026-11-11).
     *
     * @return list<array{email: string, from: string, when: string, bodies: list<array{label: string, texts: list<string>}>}>
     */
    private function emails(): array
    {
        $senders = (array) config('gm.email_senders');
        $jrTazz = "{$senders['raw']} (Raw) / {$senders['smackdown']} (Smackdown)";
        $rivalGm = 'The rival GM';
        $vince = (string) $senders['vince'];
        $trainer = (string) $senders['trainer'];
        $superstar = 'The superstar';
        $emails = (array) config('gm.emails');
        $lowCash = '$'.number_format((int) $emails['low_cash_threshold']);
        $slotWeeks = (int) $emails['slot_tip_weeks'];
        $slotFirst = (int) $emails['slot_tip_offset'];

        $rows = [
            ['Welcome', $jrTazz, 'At the start of every season: after the titles are awarded in season 1, and after the WrestleMania season draft later on.', ['welcome.first' => 'First season', 'welcome.next' => 'Later seasons']],
            ['Superstar specialties', $jrTazz, "Every {$emails['specialty_tip_every_weeks']} weeks (season weeks 1 and 27). Explains specialties and sometimes names one of your specialists.", ['specialty_tip' => 'The tip', 'specialty_tip.mention' => 'Naming one of your specialists (sometimes added)']],
            ['Varied matches', $jrTazz, "Every {$emails['variety_tip_weeks']} weeks: why the fans want a different kind of match in each slot from one week to the next. When this week's card repeated last week's, it says how many slots did.", ['booking.variety' => 'The tip', 'booking.variety.repeats' => 'This week had repeats (added)']],
            ['Match 1 and the Main Event', $jrTazz, "Every {$slotWeeks} weeks from season week {$slotFirst}: why the opener and the main event draw the crowd, and what to put there.", ['booking.slots' => 'The tip']],
            ['Interference reminder', $jrTazz, "Every {$emails['interference_reminder_weeks']} weeks without an Interference promo. Running the promo restarts the clock.", ['interference_reminder' => 'The reminder']],
            ['Slander reminder', $jrTazz, "Every {$emails['slander_reminder_weeks']} weeks without a Slander promo, with a warning that a 4th Slander within 5 weeks backfires. Running the promo restarts the clock.", ['slander_reminder' => 'The reminder']],
            ['Trade reminder', $jrTazz, "Every {$emails['trade_reminder_weeks']} weeks without a trade offer to the rival GM. Proposing a trade, accepted or not, restarts the clock.", ['trade_reminder' => 'The reminder']],
            ['Free agent reminder', $jrTazz, "Every {$emails['free_agent_reminder_weeks']} weeks without a Free Agency signing: look for superstars with match specialties and for Legends, naming one of each who is free right now. Signing anyone from Free Agency restarts the clock.", ['free_agent_reminder' => 'The reminder', 'free_agent_reminder.names' => 'Who is free right now (added)']],
            ['Low on cash', $jrTazz, "When the budget is {$lowCash} or less, at most once every {$emails['low_cash_every_weeks']} weeks while it stays low.", ['low_cash' => 'The warning']],
            ['Expiring contracts', $jrTazz, 'Every week, listing everyone with '.(int) config('gm.contracts.expiring_threshold_weeks').' or fewer weeks left, with Renegotiate and Release buttons.', []],
            ['Contract expired', $jrTazz, 'The week a contract runs out and the superstar leaves for Free Agency.', ['contract_expired' => 'Above the list of names']],
            ['Deficit', $jrTazz, 'After '.(int) config('gm.finances.deficit_weeks_limit').' straight weeks in the red. You must pick a way to recover before the next week airs.', ['deficit' => 'The warning']],
            ['Defection attempt', $jrTazz, 'When an Unsatisfied or Upset superstar tries to jump to the other brand.', ['defection' => 'The warning']],
            ['Trade answer', $rivalGm, 'Right after every trade offer: accepted or declined, with each superstar on its own line.', ['trade.accepted' => 'Accepted', 'trade.declined' => 'Declined']],
            ['Trade offer', $rivalGm, 'Every '.(int) config('gm.ai.trades.offers.every_weeks').' season weeks, when a fair offer fits: the rival asks for 1 to 5 of your superstars and offers some of its own, coming out 1 or 2 of its trade points ahead. Accept or Decline on the email; it expires after '.(int) config('gm.ai.trades.offers.answer_weeks').' weeks.', ['trade.offer' => 'The offer']],
            ['Slander reaction', $rivalGm, 'After your Slander promo airs. Furious and out for revenge if it worked, laughing at you if it didn’t.', ['slander.success' => 'It worked', 'slander.failure' => 'It failed']],
            ['Interference reaction', $rivalGm, 'After your Interference promo airs on their show. Furious about the damage and the bill, and vowing revenge, if it worked; gloating if it was foiled.', ['interference.success' => 'It worked', 'interference.failure' => 'It was foiled']],
            ['Before a shared PPV', $rivalGm, "{$emails['rival_ppv_weeks_before']} week before SummerSlam, Survivor Series, Royal Rumble and WrestleMania. Polite or arrogant, at even odds; before SummerSlam it talks about who is ahead in the crowd race.", [
                'rival_ppv.summerslam.ahead' => 'SummerSlam, the rival ahead (polite, arrogant)',
                'rival_ppv.summerslam.behind' => 'SummerSlam, the rival behind (polite, arrogant)',
                'rival_ppv.summerslam.even' => 'SummerSlam, dead even (polite, arrogant)',
                'rival_ppv.survivor_series' => 'Survivor Series (polite, arrogant)',
                'rival_ppv.royal_rumble' => 'Royal Rumble (polite, arrogant)',
                'rival_ppv.wrestlemania' => 'WrestleMania (polite, arrogant)',
            ]],
            ['Rival Slander', $jrTazz, 'After the rival GM’s Slander promo airs against your show: a warning if it landed, relief if it fell flat.', ['rival_slander.success' => 'It landed', 'rival_slander.failure' => 'It fell flat']],
            ['PPV reminder', $vince, "{$emails['ppv_reminder_weeks_before']} weeks before SummerSlam and the Royal Rumble, {$emails['ppv_reminder_weeks_overrides']['survivor_series']} weeks before Survivor Series and {$emails['ppv_reminder_weeks_overrides']['wrestlemania']} weeks before WrestleMania, at the end of the week before their Qualifying Matches begin.", ['ppv_reminder.summerslam' => 'SummerSlam', 'ppv_reminder.survivor_series' => 'Survivor Series', 'ppv_reminder.royal_rumble' => 'Royal Rumble', 'ppv_reminder.wrestlemania' => 'WrestleMania']],
            ['WrestleMania season draft reminder', $vince, 'Right after WrestleMania, explaining the WrestleMania season draft rules.', ['draft_reminder' => 'The rules']],
            ['Injury report', $trainer, 'Every injury or escalation: who, what, how serious and how many weeks out.', ['injury.fresh' => 'A new injury', 'injury.escalated' => 'A minor injury got worse', 'injury.serious' => 'Then, if serious', 'injury.minor' => 'Then, if minor']],
            ['Cleared to return', $trainer, 'The week a serious injury heals: the superstar can be booked again from next week.', ['injury.cleared' => 'The news']],
            ['Morale complaint', $superstar, 'When one of their complaints reaches Unsatisfied or Upset (losing streak, contract demand, no title match, not being used).', ['morale.losing_streak' => 'Losing streak', 'morale.contract_extension' => 'Contract demand', 'morale.title_match' => 'No title match', 'morale.inactivity' => 'Not being used', 'morale.unsatisfied' => 'Then, if Unsatisfied', 'morale.upset' => 'Then, if Upset']],
            ['Contract reminder', $superstar, "{$emails['contract_reminder_weeks']} weeks before their contract runs out.", ['contract_reminder' => 'The reminder']],
            ['Return notice', $superstar, "{$emails['injury_return_notice_weeks']} weeks before a serious injury heals.", ['injury_returning' => 'The notice']],
            ['Call-out (face)', $superstar, 'After the superstar calls out their rival as a face. Sent by that superstar.', ['call_out.face.success' => 'It worked', 'call_out.face.failure' => 'It fell flat']],
            ['Call-out (heel)', $superstar, 'After the superstar calls out their rival as a heel. Sent by that superstar.', ['call_out.heel.success' => 'It worked', 'call_out.heel.failure' => 'It fell flat']],
        ];

        return array_values(array_map(fn (array $row): array => [
            'email' => $row[0],
            'from' => $row[1],
            'when' => $row[2],
            'bodies' => array_map(
                fn (string $key, string $label): array => ['label' => $label, 'texts' => EmailTexts::variants($key)],
                array_keys($row[3]),
                array_values($row[3]),
            ),
        ], $rows));
    }
}
