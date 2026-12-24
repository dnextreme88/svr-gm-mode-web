<?php

use App\Http\Controllers\LandingController;
use Illuminate\Support\Facades\Route;

// The public marketing pages (2026-11-25); the game itself lives under /gm.
Route::get('/', [LandingController::class, 'home'])->name('home');
Route::get('/features', [LandingController::class, 'features'])->name('features');
Route::get('/pricing', [LandingController::class, 'pricing'])->name('pricing');

require __DIR__.'/gm.php';
