/**
 * Setup Mode Component Drawer & Object Inspector (spec §4.1, §5.1).
 * Features dual-tab access for the Prototyping Kit and Project Asset Importer.
 */
(function () {
    'use strict';

    const { escapeHtml, SEAT_COLORS } = window.SandboxSchema;

    function renderComponentDrawer(drawerEl, inspectorEl, store, bootstrap) {
        const state = store.getState();
        const ui = store.getUI();
        const assets = (bootstrap.projectAssets && bootstrap.projectAssets.importedAssets) || { boards: [], cardBatches: [], tokens: [] };
        const kit = bootstrap.prototypingKit || {};

        if (!ui.drawerTab) {
            ui.drawerTab = (assets.boards.length > 0 || assets.cardBatches.length > 0) ? 'PROJECT' : 'PROTO';
        }

        if (state.mode === 'PLAY') {
            drawerEl.classList.add('hidden');
        } else {
            drawerEl.classList.remove('hidden');
            const renderKey = `${ui.drawerTab}|${(state.seats || []).length}`;
            const existingBody = drawerEl.querySelector('#sbx-drawer-body');
            if (drawerEl.dataset.renderKey !== renderKey || !existingBody) {
                const sameTab = drawerEl.dataset.lastTab === ui.drawerTab;
                const savedScroll = (sameTab && existingBody) ? existingBody.scrollTop : 0;
                drawerEl.dataset.renderKey = renderKey;
                drawerEl.dataset.lastTab = ui.drawerTab;

                drawerEl.innerHTML = `
                    <!-- Dual Tab Header -->
                    <div class="p-2 border-b border-slate-800 flex items-center gap-1 bg-slate-900">
                        <button type="button" id="sbx-tab-proto" class="flex-1 py-1.5 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition ${ui.drawerTab === 'PROTO' ? 'bg-sky-600 text-white shadow' : 'bg-slate-950 text-slate-400 hover:text-white'}">
                            <span>🧰</span><span>Proto Kit</span>
                        </button>
                        <button type="button" id="sbx-tab-project" class="flex-1 py-1.5 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition ${ui.drawerTab === 'PROJECT' ? 'bg-sky-600 text-white shadow' : 'bg-slate-950 text-slate-400 hover:text-white'}">
                            <span>📁</span><span>Project</span>
                        </button>
                    </div>
                    <!-- Scrollable Drawer Body -->
                    <div id="sbx-drawer-body" class="flex-1 overflow-y-auto p-3 space-y-4 text-xs"></div>
                `;

                drawerEl.querySelector('#sbx-tab-proto').onclick = () => { ui.drawerTab = 'PROTO'; store.notify(true); };
                drawerEl.querySelector('#sbx-tab-project').onclick = () => { ui.drawerTab = 'PROJECT'; store.notify(true); };

                const bodyEl = drawerEl.querySelector('#sbx-drawer-body');
                if (ui.drawerTab === 'PROTO') {
                    renderPrototypingTab(bodyEl, store, kit, state);
                } else {
                    renderProjectTab(bodyEl, store, assets, state);
                }
                if (savedScroll > 0) {
                    bodyEl.scrollTop = savedScroll;
                }
            }
        }

        // --- Object Inspector Panel ---
        if (window.SandboxObjectInspector) {
            const prevInspScroll = inspectorEl.scrollTop;
            window.SandboxObjectInspector.renderInspector(inspectorEl, store, state, ui);
            inspectorEl.scrollTop = prevInspScroll;
        }
    }

    function renderUtilityZonesAndTools(container, store, state) {
        const seatCount = (state && Array.isArray(state.seats)) ? state.seats.length : 4;
        const zoneTemplates = [
            { type: 'PLAYER_AREA', name: 'P1 Play Area', slots: 3, width: 460, height: 220, ownerSeat: 1, splayDirection: 'NONE', autoReplenish: false },
            { type: 'GROUP_AREA', name: 'Group / Shared Play Area', slots: 4, width: 620, height: 220, ownerSeat: null, splayDirection: 'NONE', autoReplenish: false },
            { type: 'DISCARD', name: 'Discard Tray', slots: 1, width: 170, height: 220, ownerSeat: null, autoReplenish: false },
            { type: 'MARKET_RIVER', name: '4-Slot Market River', slots: 4, width: 620, height: 220, ownerSeat: null, autoReplenish: true, autoSlide: true },
            { type: 'SPLAY_ZONE', name: 'Splay / Cascade Stack', slots: 1, width: 180, height: 340, ownerSeat: null, splayDirection: 'DOWN', splayOffset: 36, autoReplenish: false },
            { type: 'SECRET_REVEAL', name: 'Secret Reveal Zone', slots: Math.max(2, seatCount), width: 520, height: 220, ownerSeat: null, faceDownByDefault: true, autoReplenish: false },
            { type: 'PRIVATE_SHIELD', name: 'P1 Private Shield', slots: 3, width: 420, height: 200, ownerSeat: 1, autoReplenish: false },
            { type: 'SNAP_ZONE', name: '3-Slot Tableau Zone', slots: 3, width: 460, height: 220, ownerSeat: null, autoReplenish: false }
        ];

        zoneTemplates.forEach((z) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.draggable = true;
            btn.className = 'w-full text-left px-2.5 py-1.5 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 flex items-center justify-between cursor-grab';
            btn.innerHTML = `<span class="font-semibold text-indigo-300 truncate">${escapeHtml(z.name)}</span><span class="text-[10px] text-slate-400 flex-shrink-0">+ Zone</span>`;
            btn.addEventListener('dragstart', (e) => {
                e.dataTransfer.setData('application/x-sandbox-item', JSON.stringify({
                    dragKind: 'ASSET_SPAWN',
                    spawnType: 'ZONE',
                    spec: z
                }));
            });
            btn.onclick = () => store.spawnZone(z);
            container.appendChild(btn);
        });

        // Finite Draw Bag + Table Text Label
        const extras = [
            { label: '🎒 Finite Draw Bag', tag: '+ Bag', spec: { type: 'BAG', name: 'Draw Bag', itemIds: [], autoShuffleOnReset: true, width: 72, height: 72, x: -120, y: 80 } },
            { label: '🏷 Table Text Label', tag: '+ Label', spec: { type: 'LABEL', text: 'Area Label', name: 'Area Label', fontSize: 16, color: '#E2E8F0', width: 200, height: 42, x: 0, y: -180 } }
        ];
        extras.forEach((ex) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.draggable = true;
            btn.className = 'w-full text-left px-2.5 py-1.5 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 flex items-center justify-between cursor-grab';
            btn.innerHTML = `<span class="font-semibold text-amber-300">${escapeHtml(ex.label)}</span><span class="text-[10px] text-slate-400">${escapeHtml(ex.tag)}</span>`;
            btn.addEventListener('dragstart', (e) => {
                e.dataTransfer.setData('application/x-sandbox-item', JSON.stringify({
                    dragKind: 'ASSET_SPAWN',
                    spawnType: 'OBJECT',
                    spec: ex.spec
                }));
            });
            btn.onclick = () => store.spawnObject(ex.spec);
            container.appendChild(btn);
        });
    }

    function renderProtoGrid(container, items, store, defaultSize = 48) {
        (items || []).forEach((item) => {
            const card = document.createElement('div');
            card.draggable = true;
            card.className = 'group relative p-1.5 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 flex flex-col items-center justify-center transition shadow-sm cursor-grab';
            card.innerHTML = `
                <img src="${escapeHtml(item.imageUrl)}" class="w-8 h-8 object-contain pointer-events-none mb-1 group-hover:scale-110 transition-transform" alt="${escapeHtml(item.name)}">
                <span class="text-[9px] font-semibold text-slate-300 truncate max-w-full leading-tight text-center">${escapeHtml(item.name.replace(/^(Red|Blue|Green|Yellow|Purple|Orange|Black|White)\s+/i, ''))}</span>
                <div class="mt-1 flex items-center gap-1 w-full opacity-70 group-hover:opacity-100 transition">
                    <button type="button" data-act="token" class="flex-1 py-0.5 rounded bg-sky-600/30 hover:bg-sky-600 text-[8px] font-bold text-sky-200 text-center" title="Spawn 1 Token">+1</button>
                    <button type="button" data-act="bag" class="flex-1 py-0.5 rounded bg-emerald-600/30 hover:bg-emerald-600 text-[8px] font-bold text-emerald-200 text-center" title="Spawn Supply Bag">Bag</button>
                </div>
            `;
            card.addEventListener('dragstart', (e) => {
                e.dataTransfer.setData('application/x-sandbox-item', JSON.stringify({
                    dragKind: 'ASSET_SPAWN',
                    spawnType: 'OBJECT',
                    spec: {
                        type: 'TOKEN', name: item.name, color: item.color || '#3B82F6',
                        imageUrl: item.imageUrl, width: defaultSize, height: defaultSize
                    }
                }));
            });
            card.querySelector('[data-act="token"]').onclick = (e) => {
                e.stopPropagation();
                store.spawnObject({
                    type: 'TOKEN', name: item.name, color: item.color || '#3B82F6',
                    imageUrl: item.imageUrl, width: defaultSize, height: defaultSize, x: 0, y: 0
                });
            };
            card.querySelector('[data-act="bag"]').onclick = (e) => {
                e.stopPropagation();
                store.spawnObject({
                    type: 'SPAWNER', name: `${item.name} Supply`, color: item.color || '#3B82F6',
                    imageUrl: item.imageUrl, infinite: true, width: 64, height: 64, x: -180, y: 40
                });
            };
            card.onclick = () => {
                store.spawnObject({
                    type: 'TOKEN', name: item.name, color: item.color || '#3B82F6',
                    imageUrl: item.imageUrl, width: defaultSize, height: defaultSize, x: 0, y: 0
                });
            };
            container.appendChild(card);
        });
    }

    function renderPrototypingTab(bodyEl, store, kit, state) {
        bodyEl.innerHTML = `
            <!-- Wooden Cubes -->
            <div class="space-y-1.5">
                <div class="font-bold text-slate-300 flex items-center justify-between">
                    <span>🧊 Wooden Cubes</span><span class="text-[10px] text-slate-500">8 Colors</span>
                </div>
                <div class="grid grid-cols-4 gap-1" id="proto-cubes"></div>
            </div>

            <!-- Worker Meeples -->
            <div class="space-y-1.5">
                <div class="font-bold text-slate-300 flex items-center justify-between">
                    <span>♟ Worker Meeples</span><span class="text-[10px] text-slate-500">8 Colors</span>
                </div>
                <div class="grid grid-cols-4 gap-1" id="proto-meeples"></div>
            </div>

            <!-- Action Discs -->
            <div class="space-y-1.5">
                <div class="font-bold text-slate-300 flex items-center justify-between">
                    <span>🔘 Action Discs</span><span class="text-[10px] text-slate-500">6 Colors</span>
                </div>
                <div class="grid grid-cols-3 gap-1" id="proto-discs"></div>
            </div>

            <!-- Poker Chips / Money -->
            <div class="space-y-1.5">
                <div class="font-bold text-slate-300 flex items-center justify-between">
                    <span>🪙 Poker Chips / Coins</span><span class="text-[10px] text-slate-500">6 Values</span>
                </div>
                <div class="grid grid-cols-3 gap-1" id="proto-coins"></div>
            </div>

            <!-- Trackers & Markers -->
            <div class="space-y-1.5">
                <div class="font-bold text-slate-300 flex items-center justify-between">
                    <span>⭐ Trackers & Markers</span><span class="text-[10px] text-slate-500">5 Types</span>
                </div>
                <div class="grid grid-cols-3 gap-1" id="proto-trackers"></div>
            </div>

            <!-- Generic Resources -->
            <div class="space-y-1.5">
                <div class="font-bold text-slate-300 flex items-center justify-between">
                    <span>🪵 Generic Resources</span><span class="text-[10px] text-slate-500">Wood/Stone/etc</span>
                </div>
                <div class="grid grid-cols-3 gap-1" id="proto-resources"></div>
            </div>

            <!-- Blank Cards & Boards -->
            <div class="space-y-1.5">
                <div class="font-bold text-slate-300 flex items-center justify-between">
                    <span>🃏 Blank Decks & Boards</span><span class="text-[10px] text-slate-500">Quick Test</span>
                </div>
                <div class="space-y-1" id="proto-blank-decks"></div>
                <div class="space-y-1 mt-1" id="proto-blank-boards"></div>
            </div>

            <!-- 2D Dice Rollers -->
            <div class="space-y-1.5">
                <div class="font-bold text-slate-300">🎲 Instant Dice Rollers</div>
                <div class="grid grid-cols-3 gap-1" id="proto-dice"></div>
            </div>

            <!-- Utility Zones & Bags -->
            <div class="space-y-1.5">
                <div class="font-bold text-slate-300 flex items-center justify-between">
                    <span>📥 Play Areas & Zones</span><span class="text-[10px] text-slate-500">Tier 2</span>
                </div>
                <div class="space-y-1" id="proto-zones"></div>
            </div>
        `;

        renderProtoGrid(bodyEl.querySelector('#proto-cubes'), kit.cubes, store, 44);
        renderProtoGrid(bodyEl.querySelector('#proto-meeples'), kit.meeples, store, 52);
        renderProtoGrid(bodyEl.querySelector('#proto-discs'), kit.discs, store, 46);
        renderProtoGrid(bodyEl.querySelector('#proto-coins'), kit.coins, store, 48);
        renderProtoGrid(bodyEl.querySelector('#proto-trackers'), kit.trackers, store, 48);
        renderProtoGrid(bodyEl.querySelector('#proto-resources'), kit.resources, store, 48);

        // Blank Decks
        const blankDecksBox = bodyEl.querySelector('#proto-blank-decks');
        (kit.blankDecks || []).forEach((bd) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'w-full text-left px-2.5 py-1.5 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 flex items-center justify-between text-slate-200 transition';
            btn.innerHTML = `<span class="truncate font-semibold">${escapeHtml(bd.name)}</span><span class="text-[10px] text-indigo-400 font-bold">+ Deck</span>`;
            btn.onclick = () => {
                const cards = [];
                for (let i = 1; i <= (bd.count || 20); i++) {
                    cards.push({ cardAssetId: `c_blank_${i}`, name: `Card #${i}`, frontImageUrl: null, metadata: { copy: i } });
                }
                store.spawnCardBatchAsDeck({ name: bd.name, width: bd.width, height: bd.height, cards }, 80, 40);
            };
            blankDecksBox.appendChild(btn);
        });

        // Blank Boards
        const blankBoardsBox = bodyEl.querySelector('#proto-blank-boards');
        (kit.blankBoards || []).forEach((bb) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'w-full text-left px-2.5 py-1.5 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 flex items-center justify-between text-slate-200 transition';
            btn.innerHTML = `<span class="truncate font-semibold">${escapeHtml(bb.name)}</span><span class="text-[10px] text-sky-400 font-bold">+ Board</span>`;
            btn.onclick = () => store.spawnObject({
                type: 'BOARD', name: bb.name, imageUrl: null, width: bb.width, height: bb.height, x: -200, y: -120, isLocked: false
            });
            blankBoardsBox.appendChild(btn);
        });

        // Dice
        const diceBox = bodyEl.querySelector('#proto-dice');
        [4, 6, 8, 10, 12, 20].forEach((faces) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-amber-300 font-bold text-[11px]';
            btn.textContent = `d${faces}`;
            btn.onclick = () => store.spawnObject({ type: 'DIE', name: `d${faces}`, faces, value: faces, x: 0 + faces * 4, y: -120, width: 56, height: 56 });
            diceBox.appendChild(btn);
        });

        renderUtilityZonesAndTools(bodyEl.querySelector('#proto-zones'), store, state);
    }

    function renderProjectTab(bodyEl, store, assets, state) {
        bodyEl.innerHTML = `
            <!-- 1. Boards & Mats -->
            <div class="space-y-1.5">
                <div class="font-bold text-slate-300 flex items-center justify-between">
                    <span>🗺 Boards & Mats</span><span class="text-[10px] text-slate-500">Tier 1</span>
                </div>
                <div class="space-y-1" id="sbx-drawer-boards"></div>
            </div>

            <!-- 2. Card Batches / Decks -->
            <div class="space-y-1.5">
                <div class="font-bold text-slate-300 flex items-center justify-between">
                    <span>🃏 Card Decks</span><span class="text-[10px] text-slate-500">Tier 3</span>
                </div>
                <div class="space-y-1" id="sbx-drawer-decks"></div>
            </div>

            <!-- 3. Tokens, Infinite Spawners & Meeples -->
            <div class="space-y-1.5">
                <div class="font-bold text-slate-300 flex items-center justify-between">
                    <span>♟ Custom Tokens</span><span class="text-[10px] text-slate-500">Tier 4</span>
                </div>
                <div class="grid grid-cols-3 gap-1" id="sbx-drawer-meeples"></div>
                <div class="space-y-1 mt-1" id="sbx-drawer-tokens"></div>
            </div>

            <!-- 4. Utility Zones -->
            <div class="space-y-1.5">
                <div class="font-bold text-slate-300 flex items-center justify-between">
                    <span>📥 Utility Zones</span><span class="text-[10px] text-slate-500">Tier 2</span>
                </div>
                <div class="space-y-1" id="sbx-drawer-zones"></div>
            </div>

            <!-- 5. Seating & Player Count -->
            <div class="space-y-2 pt-2 border-t border-slate-800">
                <div class="font-bold text-slate-300">👥 Seating (${state.seats.length} Seats)</div>
                <div class="flex items-center gap-1">
                    ${[1, 2, 3, 4, 5, 6].map((n) => `
                        <button type="button" data-seat-cnt="${n}" class="flex-1 py-1 rounded-lg border text-[11px] font-bold ${state.seats.length === n ? 'bg-sky-600 border-sky-400 text-white' : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'}">${n}P</button>
                    `).join('')}
                </div>
            </div>
        `;

        // Boards
        const boardsBox = bodyEl.querySelector('#sbx-drawer-boards');
        (assets.boards || []).forEach((b) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.draggable = true;
            btn.className = 'w-full text-left px-2.5 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 flex items-center justify-between transition cursor-grab';
            btn.innerHTML = `<span class="truncate font-semibold text-slate-200">${escapeHtml(b.name)}</span><span class="text-[10px] text-sky-400">+ Spawn</span>`;
            const spec = {
                type: 'BOARD', assetId: b.assetId, templateId: b.templateId || null,
                canvasJson: b.canvasJson || null, canvasWidth: b.canvasWidth || b.width || 800,
                canvasHeight: b.canvasHeight || b.height || 600, name: b.name,
                imageUrl: b.imageUrl || null, width: b.width || 800, height: b.height || 600,
                x: -200, y: -120, isLocked: false
            };
            btn.addEventListener('dragstart', (e) => {
                e.dataTransfer.setData('application/x-sandbox-item', JSON.stringify({
                    dragKind: 'ASSET_SPAWN',
                    spawnType: 'OBJECT',
                    spec
                }));
            });
            btn.onclick = () => store.spawnObject(spec);
            boardsBox.appendChild(btn);
        });

        // Card Batches
        const decksBox = bodyEl.querySelector('#sbx-drawer-decks');
        (assets.cardBatches || []).forEach((cb) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.draggable = true;
            btn.className = 'w-full text-left px-2.5 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 flex items-center justify-between transition cursor-grab';
            btn.innerHTML = `<span class="truncate font-semibold text-slate-200">${escapeHtml(cb.name)}</span><span class="text-[10px] text-indigo-400">${(cb.cards || []).length} cards</span>`;
            btn.addEventListener('dragstart', (e) => {
                e.dataTransfer.setData('application/x-sandbox-item', JSON.stringify({
                    dragKind: 'ASSET_SPAWN',
                    spawnType: 'CARD_BATCH',
                    batch: cb
                }));
            });
            btn.onclick = () => store.spawnCardBatchAsDeck(cb, 80, 40);
            decksBox.appendChild(btn);
        });

        // Meeples
        const meeplesBox = bodyEl.querySelector('#sbx-drawer-meeples');
        SEAT_COLORS.forEach((col, idx) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.draggable = true;
            btn.className = 'px-2 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 flex items-center gap-1.5 text-[10px] font-bold text-slate-200 cursor-grab';
            btn.innerHTML = `<span class="w-3 h-3 rounded-full flex-shrink-0" style="background:${col}"></span><span>Bag P${idx + 1}</span>`;
            const spec = { type: 'SPAWNER', name: `P${idx + 1} Supply`, color: col, infinite: true, x: -260, y: -80 + idx * 72, width: 64, height: 64 };
            btn.addEventListener('dragstart', (e) => {
                e.dataTransfer.setData('application/x-sandbox-item', JSON.stringify({
                    dragKind: 'ASSET_SPAWN',
                    spawnType: 'OBJECT',
                    spec
                }));
            });
            btn.onclick = () => store.spawnObject(spec);
            meeplesBox.appendChild(btn);
        });

        // Tokens
        const tokensBox = bodyEl.querySelector('#sbx-drawer-tokens');
        (assets.tokens || []).slice(0, 12).forEach((t) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.draggable = true;
            btn.className = 'w-full text-left px-2.5 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 flex items-center justify-between text-[11px] cursor-grab';
            btn.innerHTML = `<span class="truncate text-slate-300">${escapeHtml(t.name)}</span><span class="text-[10px] text-emerald-400">+ Bag</span>`;
            const spec = { type: 'SPAWNER', assetId: t.assetId, name: `${t.name} Supply`, imageUrl: t.imageUrl || null, color: '#10B981', infinite: true, x: -180, y: 40, width: 64, height: 64 };
            btn.addEventListener('dragstart', (e) => {
                e.dataTransfer.setData('application/x-sandbox-item', JSON.stringify({
                    dragKind: 'ASSET_SPAWN',
                    spawnType: 'OBJECT',
                    spec
                }));
            });
            btn.onclick = () => store.spawnObject(spec);
            tokensBox.appendChild(btn);
        });

        // Utility Zones & Table Tools
        renderUtilityZonesAndTools(bodyEl.querySelector('#sbx-drawer-zones'), store, state);

        bodyEl.querySelectorAll('button[data-seat-cnt]').forEach((b) => {
            b.onclick = () => store.setSeatCount(Number(b.getAttribute('data-seat-cnt')));
        });
    }

    window.SandboxComponentDrawer = { renderComponentDrawer };
})();