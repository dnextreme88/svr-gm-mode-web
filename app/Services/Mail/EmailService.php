<?php

namespace App\Services\Mail;

use App\Enums\Brand;
use App\Enums\ContractStatus;
use App\Enums\EmailTemplate;
use App\Enums\MatchFamily;
use App\Enums\PpvKey;
use App\Enums\PromoAlignment;
use App\Models\Contract;
use App\Models\Email;
use App\Models\PendingRosterMove;
use App\Models\PpvEvent;
use App\Models\Save;
use App\Models\SaveWrestler;
use App\Models\Trade;
use App\Models\TradeItem;
use App\Services\Attendance\SummerSlamMainEvent;
use App\Services\Calendar\CalendarService;
use App\Services\Titles\TitleService;

/**
 * Private GM emails (§2, §3). Most come from JR (Raw) or Tazz (SmackDown);
 * others come from the rival GM, Vince McMahon, the Trainer or the superstar
 * themselves.
 */
class EmailService
{
    public function __construct(
        private CalendarService $calendar,
        private TitleService $titles,
        private SummerSlamMainEvent $summerSlam,
    ) {}

    /**
     * JR for Raw, Tazz for SmackDown.
     */
    public function sender(Brand $brand): string
    {
        return (string) config('gm.email_senders.'.$brand->value);
    }

    /**
     * The GM of the brand on the other side of `$brand`.
     */
    public function rivalGm(Brand $brand): string
    {
        return (string) config('gm.email_senders.rival_gm.'.$this->rival($brand)->value);
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function send(Save $save, Brand $brand, EmailTemplate $template, string $subject, array $payload = [], ?string $body = null, ?int $week = null, ?string $sender = null): Email
    {
        $week ??= $save->current_week;

        return Email::create([
            'save_id' => $save->id,
            'brand' => $brand,
            'season' => $this->calendar->seasonOf($week),
            'week_number' => $week,
            'template' => $template,
            'sender' => $sender ?? $this->sender($brand),
            'subject' => $subject,
            'body' => $body,
            'payload' => $payload,
        ]);
    }

    /**
     * An email written by the superstar themselves.
     *
     * @param  array<string, mixed>  $payload
     */
    public function fromSuperstar(SaveWrestler $wrestler, Brand $brand, EmailTemplate $template, string $subject, string $body, int $week, array $payload = []): Email
    {
        return $this->send($wrestler->game, $brand, $template, $subject, ['save_wrestler_id' => $wrestler->id, ...$payload], $body, $week, $wrestler->name());
    }

    /**
     * One variant of an email body (`EmailTexts`), drawn from the save's RNG.
     * `$who` keeps two emails of the same kind in one week from sharing a draw.
     *
     * @param  array<string, string|int>  $vars
     */
    public function text(Save $save, string $key, Brand $brand, int $week, array $vars = [], string $who = ''): string
    {
        return EmailTexts::pick($key, $save->rng("email.{$key}.{$brand->value}.{$who}", $week), $vars);
    }

    /**
     * "1 week" / "3 weeks".
     */
    public static function weeks(int $weeks): string
    {
        return $weeks === 1 ? '1 week' : "{$weeks} weeks";
    }

    /**
     * The weekly Expiring Contracts digest (§2): one email listing everyone
     * on the brand with 4 or fewer weeks left, sorted by weeks left.
     */
    public function expiringContracts(Save $save, Brand $brand, int $week): ?Email
    {
        $threshold = (int) config('gm.contracts.expiring_threshold_weeks');

        $contracts = Contract::with('saveWrestler.wrestler')
            ->where('save_id', $save->id)
            ->where('brand', $brand)
            ->where('status', ContractStatus::Active)
            ->where('weeks_remaining', '>', 0)
            ->where('weeks_remaining', '<=', $threshold)
            ->whereHas('saveWrestler', fn ($q) => $q->where('brand', $brand))
            ->get()
            ->sort(fn (Contract $a, Contract $b): int => [$a->weeks_remaining, $a->saveWrestler->name()] <=> [$b->weeks_remaining, $b->saveWrestler->name()])
            ->values();

        if ($contracts->isEmpty()) {
            return null;
        }

        $rows = $contracts->map(function (Contract $contract): array {
            $wrestler = $contract->saveWrestler;
            $titles = $this->titles->titlesHeldBy($wrestler);

            return [
                'save_wrestler_id' => $wrestler->id,
                'name' => $wrestler->name(),
                'weeks_left' => $contract->weeks_remaining,
                'weekly_cost' => $contract->weekly_cost,
                'morale' => $wrestler->morale->value,
                'champion' => $titles !== [],
                'titles' => $titles,
                'expires_this_week' => $contract->weeks_remaining === 1,
            ];
        })->all();

        $count = count($rows);

        return $this->send(
            $save,
            $brand,
            EmailTemplate::ExpiringContracts,
            "Contracts expiring soon — {$count} superstar(s)",
            ['rows' => $rows],
            week: $week,
        );
    }

    /**
     * Follow-up listing everyone whose contract hit 0 this week (§2).
     *
     * @param  list<SaveWrestler>  $expired
     * @param  array<int, list<string>>  $vacatedTitles  titles vacated, keyed by save_wrestler_id
     */
    public function contractExpired(Save $save, Brand $brand, int $week, array $expired, array $vacatedTitles = []): ?Email
    {
        if ($expired === []) {
            return null;
        }

        $count = count($expired);

        return $this->send(
            $save,
            $brand,
            EmailTemplate::ContractExpired,
            "Contract expired — {$count} superstar(s) left for Free Agency",
            [
                'rows' => array_map(fn (SaveWrestler $w): array => [
                    'save_wrestler_id' => $w->id,
                    'name' => $w->name(),
                    'vacated' => $vacatedTitles[$w->id] ?? [],
                ], $expired),
            ],
            $this->text($save, 'contract_expired', $brand, $week),
            $week,
        );
    }

    /**
     * JR/Tazz says hello at the start of every season.
     */
    public function welcome(Save $save, Brand $brand, int $week): Email
    {
        $season = $this->calendar->seasonOf($week);

        $body = $this->text($save, $season === 1 ? 'welcome.first' : 'welcome.next', $brand, $week, ['brand' => $brand->label(), 'season' => $season]);

        return $this->send($save, $brand, EmailTemplate::Welcome, $season === 1 ? "Welcome to {$brand->label()}" : "Season {$season} starts now", ['season' => $season], $body, $week);
    }

    /**
     * How specialties work, optionally pointing at one of your specialists.
     */
    public function specialtyTip(Save $save, Brand $brand, int $week): Email
    {
        $body = $this->text($save, 'specialty_tip', $brand, $week);

        $specialists = SaveWrestler::with('wrestler.specialties')
            ->where('save_id', $save->id)
            ->where('brand', $brand)
            ->orderBy('id')
            ->get()
            ->filter(fn (SaveWrestler $w): bool => $w->wrestler->specialties->isNotEmpty())
            ->values();

        $rng = $save->rng("email.specialty.{$brand->value}", $week);
        $mentioned = null;

        if ($specialists->isNotEmpty() && $rng->chance((float) config('gm.emails.specialty_mention_chance'))) {
            /** @var SaveWrestler $mentioned */
            $mentioned = $rng->pick($specialists->all());
            $families = implode(' and ', array_map(fn (MatchFamily $f): string => $f->label(), $mentioned->wrestler->specialtyFamilies()));
            $body .= "\n\n".$this->text($save, 'specialty_tip.mention', $brand, $week, ['name' => $mentioned->name(), 'families' => $families]);
        }

        return $this->send($save, $brand, EmailTemplate::SpecialtyTip, 'Superstar specialties', ['save_wrestler_id' => $mentioned?->id], $body, $week);
    }

    /**
     * A nudge after a long stretch without an Interference promo.
     */
    public function interferenceReminder(Save $save, Brand $brand, int $weeksUnused, int $week): Email
    {
        $rival = $this->rival($brand);

        return $this->send(
            $save,
            $brand,
            EmailTemplate::PromoReminder,
            'Time to crash the other show?',
            ['promo' => 'interference_promotion', 'weeks' => $weeksUnused],
            $this->text($save, 'interference_reminder', $brand, $week, ['rival' => $rival->label(), 'weeks' => self::weeks($weeksUnused)]),
            $week,
        );
    }

    /**
     * A nudge after a long stretch without a Slander promo.
     */
    public function slanderReminder(Save $save, Brand $brand, int $weeksUnused, int $week): Email
    {
        return $this->send(
            $save,
            $brand,
            EmailTemplate::PromoReminder,
            'Time to take a shot at the other show?',
            ['promo' => 'slander_promotion', 'weeks' => $weeksUnused],
            $this->text($save, 'slander_reminder', $brand, $week, ['rival' => $this->rival($brand)->label(), 'weeks' => self::weeks($weeksUnused)]),
            $week,
        );
    }

    /**
     * A nudge after a long stretch without a trade offer to the rival GM.
     */
    public function tradeReminder(Save $save, Brand $brand, int $weeksIdle, int $week): Email
    {
        return $this->send(
            $save,
            $brand,
            EmailTemplate::TradeReminder,
            'Thought about making a trade?',
            ['weeks' => $weeksIdle],
            $this->text($save, 'trade_reminder', $brand, $week, ['rival' => $this->rival($brand)->label(), 'weeks' => self::weeks($weeksIdle)]),
            $week,
        );
    }

    /**
     * A nudge to look for specialists and Legends in Free Agency, naming a
     * couple who are free right now.
     */
    public function freeAgentReminder(Save $save, Brand $brand, int $weeksIdle, int $week): Email
    {
        $pool = SaveWrestler::with('wrestler.specialties')
            ->where('save_id', $save->id)
            ->whereNull('brand')
            ->whereNotIn('id', PendingRosterMove::where('save_id', $save->id)->whereNull('applied_week')->select('save_wrestler_id'))
            ->where(fn ($q) => $q->whereNull('unsignable_until_week')->orWhere('unsignable_until_week', '<=', $week))
            ->orderBy('id')
            ->get();
        $rng = $save->rng("email.free_agent_reminder.{$brand->value}", $week);
        $specialists = $pool->filter(fn (SaveWrestler $w): bool => ! $w->wrestler->isLegend() && $w->wrestler->specialties->isNotEmpty())->values()->all();
        $legends = $pool->filter(fn (SaveWrestler $w): bool => $w->wrestler->isLegend())->values()->all();

        $body = $this->text($save, 'free_agent_reminder', $brand, $week, ['weeks' => self::weeks($weeksIdle)]);
        $names = [];

        if ($specialists !== []) {
            /** @var SaveWrestler $specialist */
            $specialist = $rng->pick($specialists);
            $families = implode(' and ', array_map(fn (MatchFamily $f): string => $f->label(), $specialist->wrestler->specialtyFamilies()));
            $names[] = "{$specialist->name()} (a {$families} specialist)";
        }

        if ($legends !== []) {
            /** @var SaveWrestler $legend */
            $legend = $rng->pick($legends);
            $names[] = "the Legend {$legend->name()}";
        }

        if ($names !== []) {
            $body .= "\n\n".$this->text($save, 'free_agent_reminder.names', $brand, $week, ['names' => implode(' and ', $names), 'are' => count($names) === 1 ? 'is' : 'are', 'rival' => $this->rival($brand)->label()]);
        }

        return $this->send($save, $brand, EmailTemplate::FreeAgentReminder, 'Anyone worth signing?', ['weeks' => $weeksIdle], $body, $week);
    }

    /**
     * The rival GM answers a trade offer.
     *
     * @param  list<string>  $out  the proposer's superstars on offer
     * @param  list<string>  $in  the superstars the proposer asked for
     */
    public function tradeAnswer(Save $save, Brand $proposer, bool $accepted, array $out, array $in, int $week): Email
    {
        $list = fn (array $names): string => $names === [] ? '(nobody)' : implode("\n", $names);
        $opening = $this->text($save, $accepted ? 'trade.accepted' : 'trade.declined', $proposer, $week);

        return $this->send(
            $save,
            $proposer,
            EmailTemplate::Trade,
            $accepted ? 'Trade accepted' : 'Trade declined',
            ['accepted' => $accepted, 'out' => $out, 'in' => $in],
            "{$opening}\n\n{$list($out)}\n\nfor\n\n{$list($in)}",
            $week,
            $this->rivalGm($proposer),
        );
    }

    /**
     * The rival GM offers the player a trade (house rule, 2026-11-21), with
     * Accept and Decline on the email until it expires.
     */
    public function rivalTradeOffer(Save $save, Trade $trade, int $week): Email
    {
        $player = $save->player_brand;
        $names = fn (string $direction): array => array_values($trade->items->where('direction', $direction)->map(fn (TradeItem $i): string => $i->saveWrestler->name())->all());
        $list = fn (array $names): string => $names === [] ? '(nobody)' : implode('
', $names);
        $weeks = max(1, (int) $trade->expires_week - $week + 1);
        $opening = $this->text($save, 'trade.offer', $player, $week, ['weeks' => $this->weeks($weeks)]);

        return $this->send(
            $save,
            $player,
            EmailTemplate::RivalTradeOffer,
            'A trade offer for you',
            ['trade_id' => $trade->id, 'gives' => $names('out'), 'gets' => $names('in')],
            "{$opening}

I give you:

{$list($names('out'))}

for

{$list($names('in'))}",
            $week,
            $this->rivalGm($player),
        );
    }

    /**
     * The rival GM reacts to a Slander promo aimed at their show.
     */
    public function slanderResult(Save $save, Brand $brand, bool $succeeded, int $week): Email
    {
        $rival = $this->rival($brand);

        $subject = $succeeded ? 'You just made an enemy' : 'Nice try';
        $body = $this->text($save, $succeeded ? 'slander.success' : 'slander.failure', $brand, $week, ['rival' => $rival->label()]);

        return $this->send($save, $brand, EmailTemplate::SlanderResult, $subject, ['succeeded' => $succeeded], $body, $week, $this->rivalGm($brand));
    }

    /**
     * The rival GM reacts to the player's Interference promo on their show:
     * gloating when it was foiled, furious about the bill when it worked.
     */
    public function interferenceResult(Save $save, Brand $brand, bool $succeeded, int $week): Email
    {
        $rival = $this->rival($brand)->label();
        $show = $brand->label();

        $subject = $succeeded ? 'You owe me, and I always collect' : "Is that the best you've got?";
        $body = $this->text($save, $succeeded ? 'interference.success' : 'interference.failure', $brand, $week, ['rival' => $rival, 'brand' => $show]);

        return $this->send($save, $brand, EmailTemplate::InterferenceResult, $subject, ['succeeded' => $succeeded], $body, $week, $this->rivalGm($brand));
    }

    /**
     * The Trainer clears a seriously injured superstar: they can be booked
     * again from next week.
     */
    public function injuryCleared(Save $save, Brand $brand, SaveWrestler $wrestler, string $injury, int $week): Email
    {
        $name = $wrestler->name();
        $body = $this->text($save, 'injury.cleared', $brand, $week, ['name' => $name, 'injury' => $injury], $name);

        return $this->send($save, $brand, EmailTemplate::InjuryCleared, "{$name} is cleared to return", ['save_wrestler_id' => $wrestler->id, 'label' => $injury], $body, $week, (string) config('gm.email_senders.trainer'));
    }

    /**
     * JR / Tazz warn the player that the rival GM ran a Slander promo
     * against their show (house rule).
     */
    public function rivalSlander(Save $save, Brand $target, Brand $slanderer, bool $succeeded, int $week): Email
    {
        $subject = $succeeded ? "{$slanderer->label()} ran a smear campaign against us" : "{$slanderer->label()} tried to smear us";
        $body = $this->text($save, $succeeded ? 'rival_slander.success' : 'rival_slander.failure', $target, $week, ['rival' => $slanderer->label(), 'brand' => $target->label()]);

        return $this->send($save, $target, EmailTemplate::RivalSlander, $subject, ['succeeded' => $succeeded, 'rival_brand' => $slanderer->value], $body, $week);
    }

    /**
     * Who's ahead for the SummerSlam main event so far (house rule, 2026-11-01).
     */
    private function summerSlamRace(Save $save, Brand $brand, int $week): string
    {
        $totals = $this->summerSlam->totals($save, $this->calendar->seasonOf($week), $week + 1);
        $rival = $this->rival($brand);
        $mine = $totals[$brand->value]['crowd'];
        $theirs = $totals[$rival->value]['crowd'];

        return match (true) {
            $mine > $theirs => 'Right now you\'re ahead: '.number_format($mine).' fans to '.number_format($theirs).'.',
            $mine < $theirs => "Right now {$rival->label()} is ahead: ".number_format($theirs).' fans to your '.number_format($mine).'.',
            default => "Right now it's dead even, at ".number_format($mine).' fans each.',
        };
    }

    /**
     * Vince's reminder ahead of a shared (Raw and SmackDown) pay-per-view.
     */
    public function ppvReminder(Save $save, Brand $brand, PpvEvent $ppv, int $weeksOut, int $week): ?Email
    {
        $key = self::sharedPpvKey($ppv);

        if ($key === null) {
            return null;
        }

        $body = $this->text($save, "ppv_reminder.{$key}", $brand, $week, [
            'weeks' => self::weeks($weeksOut),
            'race' => $ppv->key === PpvKey::Summerslam ? $this->summerSlamRace($save, $brand, $week) : '',
        ]);

        return $this->send($save, $brand, EmailTemplate::PpvReminder, "{$ppv->name} is coming", ['ppv_event_id' => $ppv->id, 'weeks' => $weeksOut], $body, $week, (string) config('gm.email_senders.vince'));
    }

    /**
     * Vince explains the WrestleMania season draft.
     */
    public function draftReminder(Save $save, Brand $brand, int $week): Email
    {
        $picks = (int) config('gm.ppv.redraft_picks_per_brand');

        return $this->send(
            $save,
            $brand,
            EmailTemplate::DraftReminder,
            'The WrestleMania season draft is open',
            [],
            $this->text($save, 'draft_reminder', $brand, $week, ['picks' => $picks]),
            $week,
            (string) config('gm.email_senders.vince'),
        );
    }

    /**
     * JR / Tazz's booking tips (house rule, 2026-11-11): varied match
     * categories (naming this week's repeats, if any), or why Match 1 and
     * the Main Event matter.
     */
    public function bookingTip(Save $save, Brand $brand, string $topic, int $week, int $repeats = 0): Email
    {
        $body = $this->text($save, "booking.{$topic}", $brand, $week, ['brand' => $brand->label(), 'rival' => $this->rival($brand)->label()]);

        if ($topic === 'variety' && $repeats > 0) {
            $body .= "\n\n".$this->text($save, 'booking.variety.repeats', $brand, $week, ['brand' => $brand->label(), 'slots' => $repeats === 1 ? '1 slot' : "{$repeats} slots"]);
        }

        $subject = $topic === 'variety' ? 'Keep the card fresh' : 'Open hot, close strong';

        return $this->send($save, $brand, EmailTemplate::BookingTip, $subject, ['topic' => $topic, 'repeats' => $repeats], $body, $week);
    }

    /**
     * The rival GM writes a week before a shared PPV (house rule,
     * 2026-11-11): polite or arrogant at even odds. Before SummerSlam it
     * talks about the crowd race, from its own side.
     */
    public function rivalPpvTaunt(Save $save, Brand $player, PpvEvent $ppv, int $week): ?Email
    {
        $key = self::sharedPpvKey($ppv);

        if ($key === null) {
            return null;
        }

        $rival = $this->rival($player);
        $vars = ['brand' => $player->label(), 'rival' => $rival->label()];

        if ($ppv->key === PpvKey::Summerslam) {
            $totals = $this->summerSlam->totals($save, $this->calendar->seasonOf($week), $week + 1);
            $ours = $totals[$rival->value]['crowd'];
            $yours = $totals[$player->value]['crowd'];
            $key .= match (true) {
                $ours > $yours => '.ahead',
                $ours < $yours => '.behind',
                default => '.even',
            };
            $vars += ['our_crowd' => number_format($ours), 'your_crowd' => number_format($yours)];
        }

        $polite = $save->rng("email.rival_ppv.{$key}", $week)->chance((float) config('gm.emails.rival_ppv_polite_chance'));
        [$politeText, $arrogantText] = EmailTexts::variants("rival_ppv.{$key}");
        $subject = match ($ppv->key) {
            PpvKey::Summerslam => 'See you at SummerSlam',
            PpvKey::SurvivorSeries => 'Only one team survives',
            PpvKey::RoyalRumble => 'Over the top rope',
            default => 'The grandest stage of them all',
        };

        return $this->send(
            $save,
            $player,
            EmailTemplate::RivalPpvTaunt,
            $subject,
            ['ppv_event_id' => $ppv->id, 'tone' => $polite ? 'polite' : 'arrogant', 'key' => $key],
            EmailTexts::fill($polite ? $politeText : $arrogantText, $vars),
            $week,
            $this->rivalGm($player),
        );
    }

    /**
     * The `EmailTexts` key part for a shared PPV, or null for a brand PPV.
     */
    public static function sharedPpvKey(PpvEvent $ppv): ?string
    {
        return match ($ppv->key) {
            PpvKey::Summerslam => 'summerslam',
            PpvKey::SurvivorSeries => 'survivor_series',
            PpvKey::RoyalRumble => 'royal_rumble',
            PpvKey::Wrestlemania => 'wrestlemania',
            default => null,
        };
    }

    /**
     * A superstar reminds the GM their contract is nearly up.
     */
    public function contractReminder(SaveWrestler $wrestler, Brand $brand, int $weeksLeft, int $week): Email
    {
        return $this->fromSuperstar(
            $wrestler,
            $brand,
            EmailTemplate::ContractReminder,
            'My contract is up in '.self::weeks($weeksLeft),
            $this->text($wrestler->game, 'contract_reminder', $brand, $week, ['brand' => $brand->label(), 'weeks' => self::weeks($weeksLeft)], $wrestler->name()),
            $week,
            ['weeks_left' => $weeksLeft],
        );
    }

    /**
     * A superstar writes after their Call-out promo (house rule, 2026-11-15),
     * as the face or heel they played. Only the player's inbox gets it.
     */
    public function callOut(Save $save, Brand $brand, SaveWrestler $wrestler, ?SaveWrestler $rival, ?PromoAlignment $alignment, bool $succeeded, int $week): ?Email
    {
        if (! $save->isHuman($brand)) {
            return null;
        }

        $alignment ??= PromoAlignment::Face;
        $template = $alignment === PromoAlignment::Face ? EmailTemplate::CallOutFace : EmailTemplate::CallOutHeel;
        $rivalName = $rival?->name() ?? 'my rival';

        return $this->fromSuperstar(
            $wrestler,
            $brand,
            $template,
            $succeeded ? "I called out {$rivalName}" : "About my call-out on {$rivalName}",
            $this->text($save, "call_out.{$alignment->value}.".($succeeded ? 'success' : 'failure'), $brand, $week, ['rival' => $rivalName, 'brand' => $brand->label()], $wrestler->name()),
            $week,
            ['alignment' => $alignment->value, 'succeeded' => $succeeded],
        );
    }

    /**
     * A seriously injured superstar says they're nearly ready to return.
     */
    public function injuryReturning(SaveWrestler $wrestler, Brand $brand, int $weeksLeft, int $week): Email
    {
        return $this->fromSuperstar(
            $wrestler,
            $brand,
            EmailTemplate::InjuryReturning,
            "I'll be back in ".self::weeks($weeksLeft),
            $this->text($wrestler->game, 'injury_returning', $brand, $week, ['weeks' => self::weeks($weeksLeft)], $wrestler->name()),
            $week,
            ['weeks_left' => $weeksLeft],
        );
    }

    /**
     * JR/Tazz warns the GM the budget is running low.
     */
    public function lowCash(Save $save, Brand $brand, int $budget, int $week): Email
    {
        $amount = '$'.number_format($budget);

        return $this->send(
            $save,
            $brand,
            EmailTemplate::LowCash,
            "We're running low on cash ({$amount})",
            ['budget' => $budget],
            $this->text($save, 'low_cash', $brand, $week, ['amount' => $amount, 'brand' => $brand->label()]),
            $week,
        );
    }

    private function rival(Brand $brand): Brand
    {
        return $brand === Brand::Raw ? Brand::Smackdown : Brand::Raw;
    }
}
