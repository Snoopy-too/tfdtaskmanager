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

$componentCapabilities = [
    'Composition and layout for rulebooks, walkthroughs, or player info sheets',
    'Sturdy single-fold or quad-fold game boards and player boards (2–3 mm thickness)',
    'Circular chits or tokens (2 mm thickness)',
    '3D printing (PLA, TPU)',
    'Epoxy resin casting',
    'Laser cutting (up to 0.5 mm thickness)',
    'Screen printing',
    'Limited woodwork',
];

$secondaryPillars = [
    [
        'slug' => 'prototyping',
        'title' => 'Full Tabletop Prototypes',
        'lead' => 'We develop and package full tabletop prototypes.',
        'icon' => 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4',
        'points' => [
            'Playtest your game with the physical components you imagined.',
            'Demonstrate your game concept to a publisher.',
            'Promote your game idea on crowdfunding platforms.',
        ],
    ],
    [
        'slug' => 'online_playtest',
        'title' => 'Online Multiplayer Versions',
        'lead' => 'We engineer and serve fully functional online multiplayer versions of tabletop games.',
        'icon' => 'M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9',
        'points' => [
            'Check concepts and functionality.',
            'Balance game mechanics and difficulty.',
            'Playtest rigorously with other humans and/or bots.',
        ],
    ],
];

$notOffered = [
    'We do not publish your game.',
    'We do not promote your game.',
    'We do not distribute your game.',
    'We do not manufacture large runs of anything.',
    'We do not develop video games or other dedicated apps.',
];

$faqs = [
    [
        'q' => 'Do I keep 100% ownership of my game?',
        'a' => 'Yes. You keep 100% of your intellectual property, and your materials stay strictly confidential.',
    ],
    [
        'q' => 'Can I start with just rough notes or sketches?',
        'a' => 'Yes. Many projects start from a doc, spreadsheet, or sketches—we help turn them into something playable.',
    ],
    [
        'q' => 'Can I request just one component or service?',
        'a' => 'Yes. Hire us for individual pieces (like boards, tokens, or rulebook layout), a full prototype, or an online playtest build.',
    ],
    [
        'q' => 'Do you handle mass manufacturing?',
        'a' => 'No—we focus on prototypes, small-batch physical components, and online playtesting, not large production runs.',
    ],
];
?>
<!DOCTYPE html>
<html lang="en" class="scroll-smooth">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Board Game Prototyping &amp; Component Services — The Flying Dutchmen Games</title>
    <meta name="description" content="Custom board game components, full tabletop prototypes, and online multiplayer tabletop builds—crafted by active board game creators at The Flying Dutchmen Games.">
    <meta name="csrf-token" content="<?php echo SecurityHelper::escape($csrfToken); ?>">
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
        body { font-family: 'Plus Jakarta Sans', sans-serif; }
    </style>
</head>
<body class="bg-slate-950 text-slate-100 min-h-screen flex flex-col">

    <!-- Universal TFD Top Navigation Bar -->
    <header id="tfd-navbar" class="tfd-navbar" data-active="tasks" data-admin="<?php echo $isAdminPreview ? 'true' : 'false'; ?>"></header>

    <?php if ($isAdminPreview): ?>
        <div class="bg-indigo-600/15 border-b border-indigo-500/30 px-4 py-2 text-xs">
            <div class="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2 text-slate-200 font-medium">
                    <span class="status-pill status-pill--public">Admin Preview</span>
                    <span>Public services page shown to non-admin visitors.</span>
                </div>
                <div class="flex items-center gap-3">
                    <a href="inquiries.php" class="text-indigo-400 hover:underline font-semibold">View Inquiries</a>
                    <a href="index.php" class="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white-force font-semibold transition">
                        Task Manager &rarr;
                    </a>
                </div>
            </div>
        </div>
    <?php endif; ?>

    <main class="flex-grow w-full">
        <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-12 sm:space-y-14">

            <!-- HERO -->
            <section id="overview" class="sales-hero-panel p-6 sm:p-10 scroll-mt-8">
                <div class="max-w-2xl space-y-5">
                    <h1 class="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight text-slate-100 text-center">
                        From a cool concept on paper to a game that
                        <span class="bg-gradient-to-r from-indigo-400 to-violet-400 bg-clip-text text-transparent">plays smoothly on the table.</span>
                    </h1>

                    <p class="text-sm sm:text-base text-slate-300 leading-relaxed">
                        Built by active board game creators who know what it takes to get a game playtested and table-ready. We craft custom components, package full tabletop prototypes, and build online multiplayer versions—and you keep 100% of your intellectual property.
                    </p>

                    <div class="flex flex-wrap items-center gap-3 pt-1">
                        <a href="#quote-form" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 text-white-force shadow-md transition">
                            <span>Request a Quote</span>
                            <span aria-hidden="true">&rarr;</span>
                        </a>
                        <a href="#services" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition">
                            <span>What We Do</span>
                        </a>
                    </div>
                </div>
            </section>

            <!-- WHAT WE DO -->
            <section id="services" class="space-y-5 scroll-mt-8">
                <div>
                    <h2 class="text-2xl font-extrabold tracking-tight text-slate-100">What We Do</h2>
                    <p class="text-sm text-slate-400 mt-1">Select any service below to pre-fill the quote form.</p>
                </div>

                <!-- Pillar 1: Custom Components (Featured Full-Width Card) -->
                <div class="sales-surface sales-service-card p-6 sm:p-7 space-y-5">
                    <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div class="flex items-start gap-3.5">
                            <span class="sales-icon-badge !w-10 !h-10 !rounded-xl flex-shrink-0 mt-0.5">
                                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"/>
                                </svg>
                            </span>
                            <div>
                                <h3 class="text-lg font-bold text-slate-100">Custom Board Game Components</h3>
                                <p class="text-sm text-slate-400 mt-0.5">We design and create custom board game components using a range of materials and techniques.</p>
                            </div>
                        </div>
                        <button type="button" data-select-services="components"
                            class="text-xs font-semibold text-indigo-400 hover:underline whitespace-nowrap self-start sm:mt-1">
                            Select for quote &rarr;
                        </button>
                    </div>

                    <ul class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 pt-4 border-t border-slate-800/80 text-sm text-slate-300">
                        <?php foreach ($componentCapabilities as $item): ?>
                            <li class="flex items-start gap-2.5">
                                <svg class="w-4 h-4 text-indigo-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M5 13l4 4L19 7"/>
                                </svg>
                                <span><?php echo SecurityHelper::escape($item); ?></span>
                            </li>
                        <?php endforeach; ?>
                    </ul>
                </div>

                <!-- Pillars 2 & 3: Prototypes + Online Multiplayer -->
                <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <?php foreach ($secondaryPillars as $pillar): ?>
                        <div class="sales-surface sales-service-card p-6 flex flex-col justify-between gap-5">
                            <div class="space-y-4">
                                <div class="flex items-start gap-3">
                                    <span class="sales-icon-badge !w-10 !h-10 !rounded-xl flex-shrink-0 mt-0.5">
                                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="<?php echo $pillar['icon']; ?>"/>
                                        </svg>
                                    </span>
                                    <div>
                                        <h3 class="text-base font-bold text-slate-100"><?php echo SecurityHelper::escape($pillar['title']); ?></h3>
                                        <p class="text-sm text-slate-400 mt-1 leading-relaxed"><?php echo SecurityHelper::escape($pillar['lead']); ?></p>
                                    </div>
                                </div>

                                <ul class="space-y-2 pt-3 border-t border-slate-800/80 text-sm text-slate-300">
                                    <?php foreach ($pillar['points'] as $point): ?>
                                        <li class="flex items-start gap-2.5">
                                            <svg class="w-4 h-4 text-indigo-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M5 13l4 4L19 7"/>
                                            </svg>
                                            <span><?php echo SecurityHelper::escape($point); ?></span>
                                        </li>
                                    <?php endforeach; ?>
                                </ul>
                            </div>

                            <div>
                                <button type="button" data-select-services="<?php echo SecurityHelper::escape($pillar['slug']); ?>"
                                    class="text-xs font-semibold text-indigo-400 hover:underline">
                                    Select for quote &rarr;
                                </button>
                            </div>
                        </div>
                    <?php endforeach; ?>
                </div>
            </section>

            <!-- WHAT WE DO NOT DO -->
            <section aria-labelledby="not-offered-heading">
                <div class="sales-surface-muted p-6 sm:p-7 space-y-4">
                    <div>
                        <h2 id="not-offered-heading" class="text-lg font-extrabold tracking-tight text-slate-100">What We Do Not Do</h2>
                        <p class="text-xs sm:text-sm text-slate-400 mt-0.5">So we're on the same page from day one:</p>
                    </div>

                    <ul class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-sm text-slate-400">
                        <?php foreach ($notOffered as $line): ?>
                            <li class="flex items-start gap-2.5">
                                <svg class="w-4 h-4 text-rose-400/80 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M6 18L18 6M6 6l12 12"/>
                                </svg>
                                <span><?php echo SecurityHelper::escape($line); ?></span>
                            </li>
                        <?php endforeach; ?>
                    </ul>
                </div>
            </section>

            <!-- QUOTE FORM -->
            <section id="quote-form" class="scroll-mt-8">
                <div class="sales-surface p-6 sm:p-8 space-y-6">
                    <div>
                        <h2 class="text-2xl font-extrabold tracking-tight text-slate-100">Request a Quote</h2>
                        <p class="text-sm text-slate-400 mt-1">Tell us about your game and what you need. We'll follow up by email with next steps—no obligation.</p>
                    </div>

                    <?php if ($inquirySuccess !== ''): ?>
                        <div class="p-4 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 rounded-xl text-sm" role="status">
                            <div class="font-bold text-slate-100">Inquiry Sent</div>
                            <p class="mt-0.5 text-xs sm:text-sm"><?php echo SecurityHelper::escape($inquirySuccess); ?></p>
                        </div>
                    <?php endif; ?>

                    <?php if ($inquiryError !== ''): ?>
                        <div class="p-4 bg-rose-500/10 border border-rose-500/30 text-rose-300 rounded-xl text-sm" role="alert">
                            <?php echo SecurityHelper::escape($inquiryError); ?>
                        </div>
                    <?php endif; ?>

                    <form action="<?php echo SecurityHelper::escape($formAction); ?>#quote-form" method="POST" class="space-y-5" novalidate>
                        <input type="hidden" name="csrf_token" value="<?php echo SecurityHelper::escape($csrfToken); ?>">
                        <input type="hidden" name="action" value="submit_service_inquiry">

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
                                <label for="inquiry_email" class="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">Email *</label>
                                <input type="email" id="inquiry_email" name="email" required maxlength="191"
                                    value="<?php echo SecurityHelper::escape($formData['email']); ?>"
                                    placeholder="alex@example.com"
                                    class="w-full rounded-lg px-3.5 py-2.5 text-sm transition">
                            </div>
                        </div>

                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label for="inquiry_project_title" class="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">Game Name (Optional)</label>
                                <input type="text" id="inquiry_project_title" name="project_title" maxlength="150"
                                    value="<?php echo SecurityHelper::escape($formData['project_title']); ?>"
                                    placeholder="e.g., Harbor Trade"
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
                            <label for="inquiry_details" class="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">Project Details *</label>
                            <textarea id="inquiry_details" name="details" rows="4" required maxlength="4000"
                                placeholder="Game type, rough component count, timeline, and what you need help with..."
                                class="w-full rounded-lg px-3.5 py-2.5 text-sm transition"><?php echo SecurityHelper::escape($formData['details']); ?></textarea>
                        </div>

                        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
                            <p class="text-xs text-slate-500">Your game concepts stay strictly confidential.</p>
                            <button type="submit"
                                class="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 text-white-force shadow-md transition whitespace-nowrap">
                                <span>Send Inquiry</span>
                                <span aria-hidden="true">&rarr;</span>
                            </button>
                        </div>
                    </form>
                </div>
            </section>

            <!-- YOU MAY ASK -->
            <section id="faq" class="space-y-4 scroll-mt-8">
                <h2 class="text-2xl font-extrabold tracking-tight text-slate-100">You may ask...</h2>

                <dl class="sales-surface p-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <?php foreach ($faqs as $faq): ?>
                        <div class="space-y-1.5">
                            <dt class="font-semibold text-sm text-slate-100"><?php echo SecurityHelper::escape($faq['q']); ?></dt>
                            <dd class="text-sm text-slate-400 leading-relaxed"><?php echo SecurityHelper::escape($faq['a']); ?></dd>
                        </div>
                    <?php endforeach; ?>
                </dl>
            </section>

        </div>
    </main>

    <!-- Footer -->
    <footer class="bg-slate-900 border-t border-slate-800 py-6 mt-10">
        <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm text-slate-500">
            <p>&copy; <?php echo date('Y'); ?> The Flying Dutchmen Games</p>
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
        document.querySelectorAll('[data-select-services]').forEach(function(trigger) {
            trigger.addEventListener('click', function() {
                var slugs = (trigger.getAttribute('data-select-services') || '').split(',').map(function(s) { return s.trim(); }).filter(Boolean);
                slugs.forEach(function(slug) {
                    var cb = document.querySelector('input[data-service-checkbox="' + slug + '"]');
                    if (cb) cb.checked = true;
                });
                var formSection = document.getElementById('quote-form');
                if (formSection) formSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
                var nameInput = document.getElementById('inquiry_name');
                if (nameInput && !nameInput.value) {
                    setTimeout(function() { nameInput.focus({ preventScroll: true }); }, 400);
                }
            });
        });
    })();
    </script>

    <script src="https://theflyingdutchmen.games/javascripts/tfd-navbar.js"></script>
</body>
</html>
