<?php
declare(strict_types=1);

use App\Infrastructure\Security\SecurityHelper;

/** @var bool $isAdminPreview */
/** @var string $csrfToken */
/** @var string $formAction */
/** @var string $homeUrl */
/** @var string $lobbyUrl */
/** @var string $inquiryError */
/** @var string $inquirySuccess */
/** @var array{name:string,email:string,project_title:string,services:string[],stage:string,details:string} $formData */
/** @var array<string, string> $allowedServices */
/** @var array<string, string> $allowedStages */

$themeCssVersion = file_exists(__DIR__ . '/../public/css/tasks-theme.css') ? (string)filemtime(__DIR__ . '/../public/css/tasks-theme.css') : '1';
?>
<!DOCTYPE html>
<html lang="en" class="scroll-smooth">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Board &amp; Card Game Creation Services — The Flying Dutchmen Games</title>
    <meta name="description" content="The Flying Dutchmen Games partners with aspiring board game and card game creators for tabletop prototyping, rulebook &amp; manual writing, game &amp; graphic design, and custom 3D printing.">
    <meta name="csrf-token" content="<?php echo SecurityHelper::escape($csrfToken); ?>">
    <!-- Early Universal Theme Initializer to prevent theme flash -->
    <script>
    (function() {
        try {
            var cookieMatch = document.cookie.match(/(?:^|;\s*)tfd_theme=([^;]+)/);
            var pref = cookieMatch ? decodeURIComponent(cookieMatch[1]) : (localStorage.getItem('tfd-theme-preference') || localStorage.getItem('tfd-theme') || 'auto');
            var theme = pref;
            if (pref === 'auto' || !pref) {
                theme = (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) ? 'light' : 'arcade';
            }
            if (theme === 'dark') theme = 'arcade';
            document.documentElement.setAttribute('data-theme', theme);
        } catch(e) {}
    })();
    </script>
    <script src="https://cdn.tailwindcss.com"></script>
    <script>
        tailwind.config = {
            theme: {
                extend: {
                    colors: {
                        darkbg: '#090d16',
                        cardbg: '#131b2e',
                    }
                }
            }
        }
    </script>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="https://theflyingdutchmen.games/stylesheets/tfd-nav.css">
    <link rel="stylesheet" href="css/tasks-theme.css?v=<?php echo SecurityHelper::escape($themeCssVersion); ?>">
    <style>
        body {
            font-family: 'Plus Jakarta Sans', sans-serif;
        }
    </style>
</head>
<body class="bg-slate-950 text-slate-100 min-h-screen flex flex-col">

    <!-- Universal TFD Top Navigation Bar -->
    <header id="tfd-navbar" class="tfd-navbar" data-active="tasks" data-admin="<?php echo $isAdminPreview ? 'true' : 'false'; ?>"></header>

    <?php if ($isAdminPreview): ?>
        <div class="bg-indigo-600/15 border-b border-indigo-500/30 px-4 py-2 text-xs">
            <div class="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2 text-slate-200 font-medium">
                    <span class="status-pill status-pill--public">Admin Preview</span>
                    <span>You are viewing the public Studio Services page shown to non-admin visitors.</span>
                </div>
                <div class="flex items-center gap-3">
                    <a href="inquiries.php" class="text-indigo-400 hover:underline font-semibold">View Inquiries</a>
                    <a href="index.php" class="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white-force font-semibold transition">
                        Open Task Manager &rarr;
                    </a>
                </div>
            </div>
        </div>
    <?php endif; ?>

    <!-- Single-Row Sticky Sub-Header (Aligned with Task Manager UI) -->
    <div class="page-header-sticky">
        <div class="max-w-6xl mx-auto w-full flex items-center justify-between gap-4">
            <div class="header-title-group">
                <div class="w-8 h-8 rounded-lg bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center text-white-force shadow-sm flex-shrink-0">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"/>
                    </svg>
                </div>
                <div class="flex items-center gap-2.5 min-w-0">
                    <span class="font-bold text-sm sm:text-base tracking-tight text-slate-100 truncate">The Flying Dutchmen Studio</span>
                    <span class="hidden md:inline-flex status-pill status-pill--boardgame">Creator Services</span>
                </div>
            </div>

            <nav class="hidden md:flex items-center gap-1" aria-label="Services sections">
                <a href="#services" class="filter-tab">Services</a>
                <a href="#process" class="filter-tab">How It Works</a>
                <a href="#packages" class="filter-tab">Packages</a>
                <a href="#faq" class="filter-tab">FAQ</a>
            </nav>

            <div class="header-actions">
                <a href="#quote-form" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white-force shadow-sm transition">
                    <span>Request a Quote</span>
                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M13 7l5 5m0 0l-5 5m5-5H6"/>
                    </svg>
                </a>
            </div>
        </div>
    </div>

    <main class="flex-grow w-full">
        <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-14 sm:space-y-20">

            <!-- HERO SECTION -->
            <section class="sales-hero-panel p-6 sm:p-10 lg:p-12">
                <div class="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
                    <div class="lg:col-span-7 space-y-6">
                        <div class="inline-flex items-center gap-2 flex-wrap">
                            <span class="status-pill status-pill--boardgame">The Flying Dutchmen Games</span>
                            <span class="status-pill status-pill--done">Accepting New Creator Projects</span>
                        </div>

                        <h1 class="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.12] text-slate-100">
                            Turn Your Tabletop Idea Into a
                            <span class="bg-gradient-to-r from-indigo-400 to-violet-400 bg-clip-text text-transparent">Playable, Shelf-Ready Game</span>
                        </h1>

                        <p class="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                            We design and publish original board games at <strong class="text-slate-100 font-semibold">The Flying Dutchmen Games</strong>—and we open our studio pipeline to aspiring board game and card game creators. Whether you need a rapid playtest prototype, a crystal-clear rulebook, polished graphic layout, or custom 3D-printed pieces, our team helps you get to the table faster.
                        </p>

                        <div class="flex flex-wrap items-center gap-3 pt-1">
                            <a href="#quote-form" class="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 text-white-force shadow-md transition">
                                <span>Start Your Project</span>
                                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 8l4 4m0 0l-4 4m4-4H3"/>
                                </svg>
                            </a>
                            <a href="#services" class="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition">
                                <span>Explore Studio Services</span>
                            </a>
                        </div>

                        <div class="grid grid-cols-3 gap-4 pt-4 border-t border-slate-800/80 max-w-xl">
                            <div>
                                <div class="text-lg sm:text-xl font-extrabold text-slate-100">4 Core</div>
                                <div class="text-xs text-slate-400">Studio Disciplines</div>
                            </div>
                            <div>
                                <div class="text-lg sm:text-xl font-extrabold text-slate-100">100%</div>
                                <div class="text-xs text-slate-400">Creator IP Retained</div>
                            </div>
                            <div>
                                <div class="text-lg sm:text-xl font-extrabold text-slate-100">Print + 3D</div>
                                <div class="text-xs text-slate-400">Table-Ready Specs</div>
                            </div>
                        </div>
                    </div>

                    <!-- Right Column: Studio Capabilities Overview Panel (Task Manager Aesthetic) -->
                    <div class="lg:col-span-5">
                        <div class="sales-surface-muted p-5 space-y-3.5">
                            <div class="flex items-center justify-between pb-3 border-b border-slate-800/80">
                                <div>
                                    <div class="text-xs font-semibold uppercase tracking-wider text-indigo-400">Studio Production Stack</div>
                                    <div class="text-sm font-bold text-slate-100 mt-0.5">Pick one service or the full pipeline</div>
                                </div>
                                <span class="status-pill status-pill--public">Custom Scope</span>
                            </div>

                            <div class="space-y-2.5">
                                <button type="button" data-select-services="prototyping"
                                    class="w-full text-left sales-surface p-3.5 flex items-start gap-3 hover:border-indigo-500 transition group">
                                    <span class="sales-icon-badge !w-9 !h-9 !rounded-lg">
                                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"/>
                                        </svg>
                                    </span>
                                    <div class="min-w-0 flex-1">
                                        <div class="flex items-center justify-between gap-2">
                                            <span class="text-sm font-bold text-slate-100">Tabletop Prototyping</span>
                                            <span class="text-xs font-semibold text-indigo-400 group-hover:translate-x-0.5 transition-transform">Select &rarr;</span>
                                        </div>
                                        <p class="text-xs text-slate-400 mt-0.5">Playable decks, boards, tokens, box dielines &amp; digital sandboxes</p>
                                    </div>
                                </button>

                                <button type="button" data-select-services="rulebook"
                                    class="w-full text-left sales-surface p-3.5 flex items-start gap-3 hover:border-indigo-500 transition group">
                                    <span class="sales-icon-badge !w-9 !h-9 !rounded-lg">
                                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/>
                                        </svg>
                                    </span>
                                    <div class="min-w-0 flex-1">
                                        <div class="flex items-center justify-between gap-2">
                                            <span class="text-sm font-bold text-slate-100">Manual &amp; Rulebook Writing</span>
                                            <span class="text-xs font-semibold text-indigo-400 group-hover:translate-x-0.5 transition-transform">Select &rarr;</span>
                                        </div>
                                        <p class="text-xs text-slate-400 mt-0.5">Clear rulesets, setup visuals, glossaries &amp; player aid sheets</p>
                                    </div>
                                </button>

                                <button type="button" data-select-services="design"
                                    class="w-full text-left sales-surface p-3.5 flex items-start gap-3 hover:border-indigo-500 transition group">
                                    <span class="sales-icon-badge !w-9 !h-9 !rounded-lg">
                                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01"/>
                                        </svg>
                                    </span>
                                    <div class="min-w-0 flex-1">
                                        <div class="flex items-center justify-between gap-2">
                                            <span class="text-sm font-bold text-slate-100">Game &amp; Graphic Design</span>
                                            <span class="text-xs font-semibold text-indigo-400 group-hover:translate-x-0.5 transition-transform">Select &rarr;</span>
                                        </div>
                                        <p class="text-xs text-slate-400 mt-0.5">Mechanics balance, iconography, card frames &amp; print-ready PDFs</p>
                                    </div>
                                </button>

                                <button type="button" data-select-services="3d_printing"
                                    class="w-full text-left sales-surface p-3.5 flex items-start gap-3 hover:border-indigo-500 transition group">
                                    <span class="sales-icon-badge !w-9 !h-9 !rounded-lg">
                                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 10l-2 1m0 0l-2-1m2 1v2.5M20 7l-2 1m2-1l-2-1m2 1v2.5M14 4l-2-1-2 1M4 7l2-1M4 7l2 1M4 7v2.5M12 21l-2-1m2 1l2-1m-2 1v-2.5M6 18l-2-1v-2.5M18 18l2-1v-2.5"/>
                                        </svg>
                                    </span>
                                    <div class="min-w-0 flex-1">
                                        <div class="flex items-center justify-between gap-2">
                                            <span class="text-sm font-bold text-slate-100">3D Printing &amp; Components</span>
                                            <span class="text-xs font-semibold text-indigo-400 group-hover:translate-x-0.5 transition-transform">Select &rarr;</span>
                                        </div>
                                        <p class="text-xs text-slate-400 mt-0.5">Custom miniatures, player tokens, dice trays &amp; box inserts</p>
                                    </div>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <!-- CORE SERVICES SECTION -->
            <section id="services" class="space-y-6 scroll-mt-20">
                <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div class="space-y-2 max-w-2xl">
                        <span class="text-xs font-bold uppercase tracking-widest text-indigo-400">What We Do</span>
                        <h2 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-100">
                            End-to-End Tabletop Creation Services
                        </h2>
                        <p class="text-sm text-slate-400 leading-relaxed">
                            Built by active board game creators who know the difference between a cool concept on paper and a game that plays smoothly on the table.
                        </p>
                    </div>
                    <a href="#quote-form" class="text-xs font-semibold text-indigo-400 hover:underline whitespace-nowrap">
                        Need multiple services? Request a bundle &rarr;
                    </a>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <!-- Service 1: Prototyping -->
                    <article class="sales-service-card p-6 flex flex-col justify-between gap-6">
                        <div class="space-y-4">
                            <div class="flex items-start justify-between gap-3">
                                <div class="sales-icon-badge">
                                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"/>
                                    </svg>
                                </div>
                                <span class="status-pill status-pill--public">Fast Iteration</span>
                            </div>

                            <div>
                                <h3 class="text-lg font-bold text-slate-100">Tabletop Prototyping</h3>
                                <p class="text-sm text-slate-400 mt-1.5 leading-relaxed">
                                    Get your game out of spreadsheets and onto the table fast. We turn raw card lists, board sketches, and mechanics notes into clean, playable prototypes built for real playtesting and publisher pitches.
                                </p>
                            </div>

                            <ul class="space-y-2 text-xs sm:text-sm text-slate-300">
                                <li class="flex items-start gap-2">
                                    <svg class="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/></svg>
                                    <span>Data-driven card decks (Poker, Tarot, custom sizes) with cut-line print sheets</span>
                                </li>
                                <li class="flex items-start gap-2">
                                    <svg class="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/></svg>
                                    <span>Folding game boards, player mats, punchboard tokens, and unfolded box dielines</span>
                                </li>
                                <li class="flex items-start gap-2">
                                    <svg class="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/></svg>
                                    <span>Print-and-play PDFs and digital 2D playtest setups for rapid remote feedback</span>
                                </li>
                            </ul>
                        </div>

                        <div class="pt-4 border-t border-slate-800/80 flex items-center justify-between">
                            <span class="text-xs text-slate-500 font-medium">Ideal for: Concept &amp; Playtest stages</span>
                            <button type="button" data-select-services="prototyping"
                                class="text-xs font-semibold text-indigo-400 hover:underline inline-flex items-center gap-1">
                                <span>Inquire about Prototyping</span>
                                <span aria-hidden="true">&rarr;</span>
                            </button>
                        </div>
                    </article>

                    <!-- Service 2: Manual & Rulebook Writing -->
                    <article class="sales-service-card p-6 flex flex-col justify-between gap-6">
                        <div class="space-y-4">
                            <div class="flex items-start justify-between gap-3">
                                <div class="sales-icon-badge">
                                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/>
                                    </svg>
                                </div>
                                <span class="status-pill status-pill--done">Blind-Test Ready</span>
                            </div>

                            <div>
                                <h3 class="text-lg font-bold text-slate-100">Manual &amp; Rulebook Writing</h3>
                                <p class="text-sm text-slate-400 mt-1.5 leading-relaxed">
                                    A great game falls flat if players cannot learn it smoothly. We write, restructure, and edit clear, unambiguous manuals so new groups can open the box and start playing with confidence.
                                </p>
                            </div>

                            <ul class="space-y-2 text-xs sm:text-sm text-slate-300">
                                <li class="flex items-start gap-2">
                                    <svg class="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/></svg>
                                    <span>Logical rulebook architecture: overview, component list, setup, turn order &amp; scoring</span>
                                </li>
                                <li class="flex items-start gap-2">
                                    <svg class="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/></svg>
                                    <span>Edge-case auditing, consistent keyword glossaries &amp; annotated turn examples</span>
                                </li>
                                <li class="flex items-start gap-2">
                                    <svg class="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/></svg>
                                    <span>Quick-start player reference cards and print-ready rulebook booklet layout</span>
                                </li>
                            </ul>
                        </div>

                        <div class="pt-4 border-t border-slate-800/80 flex items-center justify-between">
                            <span class="text-xs text-slate-500 font-medium">Ideal for: Blind Playtests &amp; Crowdfunding</span>
                            <button type="button" data-select-services="rulebook"
                                class="text-xs font-semibold text-indigo-400 hover:underline inline-flex items-center gap-1">
                                <span>Inquire about Rulebooks</span>
                                <span aria-hidden="true">&rarr;</span>
                            </button>
                        </div>
                    </article>

                    <!-- Service 3: Game Design & Graphic Layout -->
                    <article class="sales-service-card p-6 flex flex-col justify-between gap-6">
                        <div class="space-y-4">
                            <div class="flex items-start justify-between gap-3">
                                <div class="sales-icon-badge">
                                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01"/>
                                    </svg>
                                </div>
                                <span class="status-pill status-pill--boardgame">Systems + Visuals</span>
                            </div>

                            <div>
                                <h3 class="text-lg font-bold text-slate-100">Game Design &amp; Graphic Layout</h3>
                                <p class="text-sm text-slate-400 mt-1.5 leading-relaxed">
                                    From sharpening core gameplay loops to crafting readable card frames and clean iconography, we bridge mechanical game design with crisp tabletop graphic production.
                                </p>
                            </div>

                            <ul class="space-y-2 text-xs sm:text-sm text-slate-300">
                                <li class="flex items-start gap-2">
                                    <svg class="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/></svg>
                                    <span>Mechanics consulting, economy tuning, pacing fixes, and structured playtest feedback</span>
                                </li>
                                <li class="flex items-start gap-2">
                                    <svg class="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/></svg>
                                    <span>Cohesive card templates, board typography, custom vector icons &amp; colorblind-aware UI</span>
                                </li>
                                <li class="flex items-start gap-2">
                                    <svg class="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/></svg>
                                    <span>Factory-ready 300 DPI files with proper bleed, trim, and safe-margin specifications</span>
                                </li>
                            </ul>
                        </div>

                        <div class="pt-4 border-t border-slate-800/80 flex items-center justify-between">
                            <span class="text-xs text-slate-500 font-medium">Ideal for: Polish &amp; Print Readiness</span>
                            <button type="button" data-select-services="design"
                                class="text-xs font-semibold text-indigo-400 hover:underline inline-flex items-center gap-1">
                                <span>Inquire about Design</span>
                                <span aria-hidden="true">&rarr;</span>
                            </button>
                        </div>
                    </article>

                    <!-- Service 4: 3D Printing & Custom Components -->
                    <article class="sales-service-card p-6 flex flex-col justify-between gap-6">
                        <div class="space-y-4">
                            <div class="flex items-start justify-between gap-3">
                                <div class="sales-icon-badge">
                                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 10l-2 1m0 0l-2-1m2 1v2.5M20 7l-2 1m2-1l-2-1m2 1v2.5M14 4l-2-1-2 1M4 7l2-1M4 7l2 1M4 7v2.5M12 21l-2-1m2 1l2-1m-2 1v-2.5M6 18l-2-1v-2.5M18 18l2-1v-2.5"/>
                                    </svg>
                                </div>
                                <span class="status-pill status-pill--progress">Physical Craft</span>
                            </div>

                            <div>
                                <h3 class="text-lg font-bold text-slate-100">3D Printing &amp; Custom Components</h3>
                                <p class="text-sm text-slate-400 mt-1.5 leading-relaxed">
                                    Give your prototype or deluxe edition unforgettable table presence. We produce crisp 3D-printed pieces, miniatures, and storage solutions tailored to your exact component dimensions.
                                </p>
                            </div>

                            <ul class="space-y-2 text-xs sm:text-sm text-slate-300">
                                <li class="flex items-start gap-2">
                                    <svg class="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/></svg>
                                    <span>Custom player tokens, standee bases, resource markers, and tabletop miniatures</span>
                                </li>
                                <li class="flex items-start gap-2">
                                    <svg class="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/></svg>
                                    <span>Bespoke box organizers, card caddies, and dice trays sized to fit your game box</span>
                                </li>
                                <li class="flex items-start gap-2">
                                    <svg class="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/></svg>
                                    <span>Small-batch runs for convention demos, Kickstarter photography, and review copies</span>
                                </li>
                            </ul>
                        </div>

                        <div class="pt-4 border-t border-slate-800/80 flex items-center justify-between">
                            <span class="text-xs text-slate-500 font-medium">Ideal for: Demos, Reviews &amp; Deluxe Kits</span>
                            <button type="button" data-select-services="3d_printing"
                                class="text-xs font-semibold text-indigo-400 hover:underline inline-flex items-center gap-1">
                                <span>Inquire about 3D Printing</span>
                                <span aria-hidden="true">&rarr;</span>
                            </button>
                        </div>
                    </article>
                </div>
            </section>

            <!-- STUDIO PROCESS SECTION -->
            <section id="process" class="space-y-6 scroll-mt-20">
                <div class="space-y-2 max-w-2xl">
                    <span class="text-xs font-bold uppercase tracking-widest text-indigo-400">How We Work</span>
                    <h2 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-100">
                        A Clear, Collaborative Studio Workflow
                    </h2>
                    <p class="text-sm text-slate-400">
                        No black boxes or surprise scope creep—we track milestones cleanly and keep you involved at every playtest checkpoint.
                    </p>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div class="sales-surface p-5 space-y-3">
                        <div class="flex items-center justify-between">
                            <span class="sales-step-num">01</span>
                            <span class="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Discovery</span>
                        </div>
                        <h3 class="text-base font-bold text-slate-100">Scope &amp; Vision</h3>
                        <p class="text-xs sm:text-sm text-slate-400 leading-relaxed">
                            Share your rules notes, sketches, or existing prototype. We define deliverables, timeline, and a tailored quote.
                        </p>
                    </div>

                    <div class="sales-surface p-5 space-y-3">
                        <div class="flex items-center justify-between">
                            <span class="sales-step-num">02</span>
                            <span class="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Build</span>
                        </div>
                        <h3 class="text-base font-bold text-slate-100">Prototype &amp; Systems</h3>
                        <p class="text-xs sm:text-sm text-slate-400 leading-relaxed">
                            We assemble playable components, refine mechanical flow, and prepare test decks or boards you can immediately put on the table.
                        </p>
                    </div>

                    <div class="sales-surface p-5 space-y-3">
                        <div class="flex items-center justify-between">
                            <span class="sales-step-num">03</span>
                            <span class="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Craft</span>
                        </div>
                        <h3 class="text-base font-bold text-slate-100">Design, Rules &amp; 3D</h3>
                        <p class="text-xs sm:text-sm text-slate-400 leading-relaxed">
                            We polish card &amp; board layouts, finalize rulebooks and reference sheets, and print custom 3D components to match.
                        </p>
                    </div>

                    <div class="sales-surface p-5 space-y-3">
                        <div class="flex items-center justify-between">
                            <span class="sales-step-num">04</span>
                            <span class="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Handoff</span>
                        </div>
                        <h3 class="text-base font-bold text-slate-100">Table-Ready Delivery</h3>
                        <p class="text-xs sm:text-sm text-slate-400 leading-relaxed">
                            You receive organized source files, print-ready PDFs, and physical prototypes or 3D pieces—with 100% ownership of your game.
                        </p>
                    </div>
                </div>
            </section>

            <!-- FLEXIBLE PACKAGES / ENGAGEMENT TIERS -->
            <section id="packages" class="space-y-6 scroll-mt-20">
                <div class="space-y-2 max-w-2xl">
                    <span class="text-xs font-bold uppercase tracking-widest text-indigo-400">Flexible Engagements</span>
                    <h2 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-100">
                        Choose the Level of Support Your Game Needs
                    </h2>
                    <p class="text-sm text-slate-400">
                        Every board game has a different component count and complexity. We quote every project transparently based on your exact scope.
                    </p>
                </div>

                <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
                    <!-- Tier 1 -->
                    <div class="sales-surface p-6 flex flex-col justify-between gap-6">
                        <div class="space-y-4">
                            <div class="flex items-center justify-between">
                                <span class="text-xs font-bold uppercase tracking-wider text-slate-400">Starter</span>
                                <span class="status-pill status-pill--todo">Concept &rarr; Table</span>
                            </div>
                            <div>
                                <h3 class="text-xl font-extrabold text-slate-100">Playtest Prototype Kit</h3>
                                <p class="text-xs sm:text-sm text-slate-400 mt-1.5">
                                    For creators who have mechanics in mind and need a clean, playable build to test with players.
                                </p>
                            </div>
                            <ul class="space-y-2 text-xs sm:text-sm text-slate-300 pt-2 border-t border-slate-800/80">
                                <li class="flex items-center gap-2"><span class="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>Playable card &amp; board template setup</li>
                                <li class="flex items-center gap-2"><span class="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>Print-and-play PDF sheets with cut guides</li>
                                <li class="flex items-center gap-2"><span class="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>Core rules outline &amp; quick-reference aid</li>
                                <li class="flex items-center gap-2"><span class="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>1 round of post-playtest revisions</li>
                            </ul>
                        </div>
                        <button type="button" data-select-services="prototyping,rulebook"
                            class="w-full py-2.5 px-4 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition">
                            Request Quote for Prototype Kit
                        </button>
                    </div>

                    <!-- Tier 2 (Featured) -->
                    <div class="sales-surface sales-package-featured p-6 flex flex-col justify-between gap-6">
                        <div class="space-y-4">
                            <div class="flex items-center justify-between">
                                <span class="text-xs font-bold uppercase tracking-wider text-indigo-400">Most Popular</span>
                                <span class="status-pill status-pill--public">Pitch &amp; Campaign Ready</span>
                            </div>
                            <div>
                                <h3 class="text-xl font-extrabold text-slate-100">Design &amp; Rulebook Polish</h3>
                                <p class="text-xs sm:text-sm text-slate-400 mt-1.5">
                                    For playtested games ready to level up their visual clarity, iconography, and professional manual.
                                </p>
                            </div>
                            <ul class="space-y-2 text-xs sm:text-sm text-slate-300 pt-2 border-t border-slate-800/80">
                                <li class="flex items-center gap-2"><span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>Full rulebook writing, editing &amp; layout</li>
                                <li class="flex items-center gap-2"><span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>Polished card, board &amp; box graphic templates</li>
                                <li class="flex items-center gap-2"><span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>Custom iconography &amp; player aid sheets</li>
                                <li class="flex items-center gap-2"><span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>300 DPI print-ready files with bleed/margins</li>
                            </ul>
                        </div>
                        <button type="button" data-select-services="rulebook,design"
                            class="w-full py-2.5 px-4 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white-force shadow-md transition">
                            Request Quote for Design &amp; Rulebook
                        </button>
                    </div>

                    <!-- Tier 3 -->
                    <div class="sales-surface p-6 flex flex-col justify-between gap-6">
                        <div class="space-y-4">
                            <div class="flex items-center justify-between">
                                <span class="text-xs font-bold uppercase tracking-wider text-slate-400">Full Studio</span>
                                <span class="status-pill status-pill--boardgame">End-to-End</span>
                            </div>
                            <div>
                                <h3 class="text-xl font-extrabold text-slate-100">Complete Production Partner</h3>
                                <p class="text-xs sm:text-sm text-slate-400 mt-1.5">
                                    Full collaboration across prototyping, design, manual writing, and custom 3D-printed components.
                                </p>
                            </div>
                            <ul class="space-y-2 text-xs sm:text-sm text-slate-300 pt-2 border-t border-slate-800/80">
                                <li class="flex items-center gap-2"><span class="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>Mechanics consulting &amp; iterative playtesting</li>
                                <li class="flex items-center gap-2"><span class="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>Complete graphic design, box dieline &amp; manual</li>
                                <li class="flex items-center gap-2"><span class="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>Custom 3D-printed pieces, tokens &amp; inserts</li>
                                <li class="flex items-center gap-2"><span class="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>Manufacturer-ready handoff package</li>
                            </ul>
                        </div>
                        <button type="button" data-select-services="prototyping,rulebook,design,3d_printing"
                            class="w-full py-2.5 px-4 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition">
                            Request Quote for Full Studio
                        </button>
                    </div>
                </div>
            </section>

            <!-- ABOUT THE FLYING DUTCHMEN GAMES STRIP -->
            <section class="sales-surface p-6 sm:p-8">
                <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                    <div class="lg:col-span-8 space-y-3">
                        <span class="status-pill status-pill--boardgame">Built by Active Game Creators</span>
                        <h2 class="text-xl sm:text-2xl font-extrabold text-slate-100">
                            Why Work With The Flying Dutchmen Games?
                        </h2>
                        <p class="text-sm text-slate-300 leading-relaxed">
                            We are tabletop makers first. Every day, we build our own board and card games using custom in-house prototyping tools, dataset-driven card engines, rulebook workflows, and live online playtesting in our community lobby. When you partner with us, you get practical production experience—not generic templates.
                        </p>
                    </div>
                    <div class="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-3">
                        <a href="<?php echo SecurityHelper::escape($lobbyUrl); ?>" class="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition">
                            <span>Explore Our Game Lobby</span>
                            <span aria-hidden="true">&rarr;</span>
                        </a>
                        <a href="<?php echo SecurityHelper::escape($homeUrl); ?>" class="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800 transition">
                            <span>Visit The Flying Dutchmen Home</span>
                        </a>
                    </div>
                </div>
            </section>

            <!-- PROJECT INQUIRY / QUOTE REQUEST FORM -->
            <section id="quote-form" class="scroll-mt-20">
                <div class="sales-surface p-6 sm:p-8 lg:p-10">
                    <div class="grid grid-cols-1 lg:grid-cols-12 gap-8">
                        <div class="lg:col-span-4 space-y-4">
                            <span class="text-xs font-bold uppercase tracking-widest text-indigo-400">Start a Conversation</span>
                            <h2 class="text-2xl font-extrabold text-slate-100">
                                Tell Us About Your Game
                            </h2>
                            <p class="text-sm text-slate-400 leading-relaxed">
                                Whether you have a rough idea on index cards or a nearly finished deck ready for 3D components and print prep, send us a quick overview and we will follow up with next steps.
                            </p>

                            <div class="sales-surface-muted p-4 space-y-2.5 text-xs text-slate-300">
                                <div class="font-bold text-slate-100 uppercase tracking-wider text-[11px]">What Happens Next</div>
                                <div class="flex items-start gap-2">
                                    <span class="text-indigo-400 font-bold">1.</span>
                                    <span>We review your game stage and requested services.</span>
                                </div>
                                <div class="flex items-start gap-2">
                                    <span class="text-indigo-400 font-bold">2.</span>
                                    <span>We email you to clarify scope or schedule a quick chat.</span>
                                </div>
                                <div class="flex items-start gap-2">
                                    <span class="text-indigo-400 font-bold">3.</span>
                                    <span>You get a clear milestone plan &amp; custom quote—no obligation.</span>
                                </div>
                            </div>
                        </div>

                        <div class="lg:col-span-8">
                            <?php if ($inquirySuccess !== ''): ?>
                                <div class="p-4 mb-5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 rounded-xl text-sm flex items-start gap-3" role="status">
                                    <svg class="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                                    </svg>
                                    <div>
                                        <div class="font-bold text-slate-100">Inquiry Sent!</div>
                                        <p class="mt-0.5 text-xs sm:text-sm"><?php echo SecurityHelper::escape($inquirySuccess); ?></p>
                                    </div>
                                </div>
                            <?php endif; ?>

                            <?php if ($inquiryError !== ''): ?>
                                <div class="p-4 mb-5 bg-rose-500/10 border border-rose-500/30 text-rose-300 rounded-xl text-sm flex items-start gap-3" role="alert">
                                    <svg class="w-5 h-5 text-rose-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
                                    </svg>
                                    <div><?php echo SecurityHelper::escape($inquiryError); ?></div>
                                </div>
                            <?php endif; ?>

                            <form action="<?php echo SecurityHelper::escape($formAction); ?>#quote-form" method="POST" class="space-y-5" novalidate>
                                <input type="hidden" name="csrf_token" value="<?php echo SecurityHelper::escape($csrfToken); ?>">
                                <input type="hidden" name="action" value="submit_service_inquiry">

                                <!-- Honeypot field for spam bots -->
                                <div class="sales-honeypot" aria-hidden="true">
                                    <label for="website_url">Website</label>
                                    <input type="text" id="website_url" name="website_url" tabindex="-1" autocomplete="off" value="">
                                </div>

                                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label for="inquiry_name" class="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">Your Name *</label>
                                        <input type="text" id="inquiry_name" name="name" required maxlength="100"
                                            value="<?php echo SecurityHelper::escape($formData['name']); ?>"
                                            placeholder="Alex Rivera"
                                            class="w-full rounded-lg px-3.5 py-2.5 text-sm transition">
                                    </div>
                                    <div>
                                        <label for="inquiry_email" class="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">Email Address *</label>
                                        <input type="email" id="inquiry_email" name="email" required maxlength="191"
                                            value="<?php echo SecurityHelper::escape($formData['email']); ?>"
                                            placeholder="alex@example.com"
                                            class="w-full rounded-lg px-3.5 py-2.5 text-sm transition">
                                    </div>
                                </div>

                                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label for="inquiry_project_title" class="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">Game / Project Name (Optional)</label>
                                        <input type="text" id="inquiry_project_title" name="project_title" maxlength="150"
                                            value="<?php echo SecurityHelper::escape($formData['project_title']); ?>"
                                            placeholder="e.g., Harbor Trade, Untitled Deckbuilder"
                                            class="w-full rounded-lg px-3.5 py-2.5 text-sm transition">
                                    </div>
                                    <div>
                                        <label for="inquiry_stage" class="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">Current Stage</label>
                                        <select id="inquiry_stage" name="stage" class="w-full rounded-lg px-3.5 py-2.5 text-sm cursor-pointer transition">
                                            <?php foreach ($allowedStages as $stageSlug => $stageLabel): ?>
                                                <option value="<?php echo SecurityHelper::escape($stageSlug); ?>" <?php echo $formData['stage'] === $stageSlug ? 'selected' : ''; ?>>
                                                    <?php echo SecurityHelper::escape($stageLabel); ?>
                                                </option>
                                            <?php endforeach; ?>
                                        </select>
                                    </div>
                                </div>

                                <fieldset>
                                    <legend class="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">Services Needed *</legend>
                                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                        <?php foreach ($allowedServices as $serviceSlug => $serviceLabel): ?>
                                            <?php $isChecked = in_array($serviceSlug, $formData['services'], true); ?>
                                            <label class="sales-service-option text-xs sm:text-sm font-medium">
                                                <input type="checkbox"
                                                    name="services[]"
                                                    value="<?php echo SecurityHelper::escape($serviceSlug); ?>"
                                                    data-service-checkbox="<?php echo SecurityHelper::escape($serviceSlug); ?>"
                                                    <?php echo $isChecked ? 'checked' : ''; ?>
                                                    class="rounded border-slate-600 text-indigo-600 focus:ring-indigo-500 w-4 h-4 flex-shrink-0">
                                                <span><?php echo SecurityHelper::escape($serviceLabel); ?></span>
                                            </label>
                                        <?php endforeach; ?>
                                    </div>
                                </fieldset>

                                <div>
                                    <label for="inquiry_details" class="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">Project Details &amp; Goals *</label>
                                    <textarea id="inquiry_details" name="details" rows="4" required maxlength="4000"
                                        placeholder="Tell us about your game type (board game, card game, tabletop hybrid), rough component count, target timeline, and what you need help with most..."
                                        class="w-full rounded-lg px-3.5 py-2.5 text-sm transition"><?php echo SecurityHelper::escape($formData['details']); ?></textarea>
                                </div>

                                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
                                    <p class="text-xs text-slate-500">
                                        Your game concepts stay strictly confidential. We never share creator materials.
                                    </p>
                                    <button type="submit"
                                        class="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 text-white-force shadow-md transition whitespace-nowrap">
                                        <span>Send Project Inquiry</span>
                                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 5l7 7m0 0l-7 7m7-7H3"/>
                                        </svg>
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            </section>

            <!-- FAQ SECTION -->
            <section id="faq" class="space-y-6 scroll-mt-20">
                <div class="space-y-2 max-w-2xl">
                    <span class="text-xs font-bold uppercase tracking-widest text-indigo-400">Questions</span>
                    <h2 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-100">
                        Frequently Asked Questions
                    </h2>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <details class="sales-faq-item p-5" open>
                        <summary class="flex items-center justify-between gap-3 font-bold text-sm text-slate-100">
                            <span>Do I keep 100% ownership of my game and IP?</span>
                            <svg class="sales-faq-chevron w-4 h-4 text-slate-400 transition-transform flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/></svg>
                        </summary>
                        <p class="text-xs sm:text-sm text-slate-400 mt-3 leading-relaxed">
                            Yes—always. Everything we produce for your project (rulebooks, layouts, prototypes, and 3D component files) belongs completely to you upon delivery.
                        </p>
                    </details>

                    <details class="sales-faq-item p-5">
                        <summary class="flex items-center justify-between gap-3 font-bold text-sm text-slate-100">
                            <span>I only have rough notes or sketches. Can you still help?</span>
                            <svg class="sales-faq-chevron w-4 h-4 text-slate-400 transition-transform flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/></svg>
                        </summary>
                        <p class="text-xs sm:text-sm text-slate-400 mt-3 leading-relaxed">
                            Absolutely. Many of our favorite projects start from a Google Doc, spreadsheet, or notebook sketches. We help structure your rules and build your first playable prototype step by step.
                        </p>
                    </details>

                    <details class="sales-faq-item p-5">
                        <summary class="flex items-center justify-between gap-3 font-bold text-sm text-slate-100">
                            <span>Can I hire you for just one service, like 3D printing or manual writing?</span>
                            <svg class="sales-faq-chevron w-4 h-4 text-slate-400 transition-transform flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/></svg>
                        </summary>
                        <p class="text-xs sm:text-sm text-slate-400 mt-3 leading-relaxed">
                            Yes. You can book a standalone rulebook edit, a custom batch of 3D-printed tokens or box inserts, graphic design prep, or combine multiple services into one coordinated pipeline.
                        </p>
                    </details>

                    <details class="sales-faq-item p-5">
                        <summary class="flex items-center justify-between gap-3 font-bold text-sm text-slate-100">
                            <span>What file formats do you deliver for print &amp; manufacturing?</span>
                            <svg class="sales-faq-chevron w-4 h-4 text-slate-400 transition-transform flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/></svg>
                        </summary>
                        <p class="text-xs sm:text-sm text-slate-400 mt-3 leading-relaxed">
                            We deliver clean 300 DPI print-ready PDFs with bleed and safe margins tailored to home print-and-play or commercial tabletop manufacturers, plus STL files or physical prints for 3D work.
                        </p>
                    </details>
                </div>
            </section>

        </div>
    </main>

    <!-- Footer -->
    <footer class="bg-slate-900 border-t border-slate-800 py-8 mt-12">
        <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm text-slate-500">
            <p>&copy; <?php echo date('Y'); ?> The Flying Dutchmen Games. Tabletop Design, Prototyping, Manuals &amp; 3D Printing.</p>
            <div class="flex items-center gap-4">
                <a href="<?php echo SecurityHelper::escape($homeUrl); ?>" class="hover:text-slate-300 transition">Home</a>
                <a href="<?php echo SecurityHelper::escape($lobbyUrl); ?>" class="hover:text-slate-300 transition">Game Lobby</a>
                <?php if ($isAdminPreview): ?>
                    <a href="index.php" class="text-indigo-400 hover:underline font-medium">Task Manager</a>
                <?php else: ?>
                    <a href="login.php" class="hover:text-slate-300 transition">Admin Sign In</a>
                <?php endif; ?>
            </div>
        </div>
    </footer>

    <script>
    (function() {
        'use strict';

        // Allow service cards and package CTAs to pre-select services and scroll smoothly to the quote form
        document.querySelectorAll('[data-select-services]').forEach(function(trigger) {
            trigger.addEventListener('click', function() {
                var raw = trigger.getAttribute('data-select-services') || '';
                var slugs = raw.split(',').map(function(s) { return s.trim(); }).filter(Boolean);
                slugs.forEach(function(slug) {
                    var cb = document.querySelector('input[data-service-checkbox="' + slug + '"]');
                    if (cb) {
                        cb.checked = true;
                    }
                });

                var formSection = document.getElementById('quote-form');
                if (formSection) {
                    formSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }

                var nameInput = document.getElementById('inquiry_name');
                if (nameInput && !nameInput.value) {
                    setTimeout(function() { nameInput.focus({ preventScroll: true }); }, 450);
                }
            });
        });
    })();
    </script>

    <!-- TFD Universal Navigation Script -->
    <script src="https://theflyingdutchmen.games/javascripts/tfd-navbar.js"></script>
</body>
</html>
