/**
 * Right-Hand Object, Zone & Multi-Select Inspector Panel.
 * Configures Zone splay/ownership, Board Hex/Cartesian grids & Snap Point generators,
 * Deck discard links, Card tuck offsets, Token stacks/backs, Draw Bags, and Labels.
 */
(function () {
    'use strict';

    const { escapeHtml, ZONE_TYPE_META } = window.SandboxSchema;

    function seatOptionsHtml(seats, currentVal, sharedLabel = 'Shared / Group') {
        const opts = [`<option value="" ${currentVal === null || currentVal === undefined ? 'selected' : ''}>${escapeHtml(sharedLabel)}</option>`];
        (seats || []).forEach((s) => {
            opts.push(`<option value="${s.seatIndex}" ${Number(currentVal) === Number(s.seatIndex) ? 'selected' : ''}>P${s.seatIndex}: ${escapeHtml(s.playerName)}</option>`);
        });
        return opts.join('');
    }

    function renderMultiSelectInspector(inspectorEl, store, ui) {
        inspectorEl.innerHTML = `
            <div class="flex items-center justify-between">
                <span class="text-[11px] font-extrabold uppercase tracking-wider text-sky-400">Multi-Select (${ui.selectedIds.length})</span>
                <button type="button" id="sbx-insp-dup" class="px-2 py-0.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-bold">Duplicate (Ctrl+D)</button>
            </div>
            <div class="grid grid-cols-3 gap-1 text-[10px]">
                <button type="button" data-align="LEFT" class="py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold">⫤ Align L</button>
                <button type="button" data-align="CENTER_X" class="py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold">⫦ Center H</button>
                <button type="button" data-align="TOP" class="py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold">⊤ Align Top</button>
                <button type="button" data-align="CENTER_Y" class="py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold">⊡ Center V</button>
                <button type="button" data-align="DISTRIBUTE_X" class="py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold">⇔ Dist H</button>
                <button type="button" data-align="DISTRIBUTE_Y" class="py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold">⇕ Dist V</button>
            </div>
            <div class="flex gap-1.5 pt-1">
                <button type="button" id="sbx-insp-flip-all" class="flex-1 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold">Flip (F)</button>
                <button type="button" id="sbx-insp-lock-all" class="flex-1 py-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 text-[10px] font-bold">Lock (L)</button>
            </div>
        `;
        inspectorEl.querySelector('#sbx-insp-dup').onclick = () => store.duplicateSelected();
        inspectorEl.querySelector('#sbx-insp-flip-all').onclick = () => store.flipCards(ui.selectedIds);
        inspectorEl.querySelector('#sbx-insp-lock-all').onclick = () => store.toggleLock(ui.selectedIds);
        inspectorEl.querySelectorAll('button[data-align]').forEach((b) => {
            b.onclick = () => store.alignSelected(b.getAttribute('data-align'));
        });
    }

    function renderZoneInspector(inspectorEl, store, state, zone) {
        const decks = Object.values(state.boardObjects || {}).filter((o) => o && o.type === 'DECK');
        const zoneTypes = Object.entries(ZONE_TYPE_META || {});

        inspectorEl.innerHTML = `
            <div class="flex items-center justify-between">
                <span class="text-[11px] font-extrabold uppercase tracking-wider text-indigo-400">Zone Inspector</span>
                <div class="flex items-center gap-1">
                    <button type="button" id="sbx-z-dup" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-sky-300 text-[10px] font-bold" title="Duplicate Zone">Dup</button>
                    <button type="button" id="sbx-z-del" class="px-1.5 py-0.5 rounded bg-rose-600/25 hover:bg-rose-600/40 text-rose-300 text-[10px] font-bold" title="Delete Zone">Del</button>
                </div>
            </div>
            <input type="text" id="sbx-z-name" value="${escapeHtml(zone.name || '')}" class="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-xs font-bold text-white">
            <div class="grid grid-cols-2 gap-1.5 text-[11px]">
                <select id="sbx-z-type" class="bg-slate-950 border border-slate-800 rounded-lg px-1.5 py-1 text-slate-200">
                    ${zoneTypes.map(([k, m]) => `<option value="${k}" ${zone.type === k ? 'selected' : ''}>${escapeHtml(m.label)}</option>`).join('')}
                </select>
                <select id="sbx-z-seat" class="bg-slate-950 border border-slate-800 rounded-lg px-1.5 py-1 text-slate-200">
                    ${seatOptionsHtml(state.seats, zone.ownerSeat)}
                </select>
            </div>
            <div class="grid grid-cols-3 gap-1 text-[11px]">
                <label class="bg-slate-950 border border-slate-800 rounded-lg px-1.5 py-1 flex items-center justify-between"><span class="text-slate-500">W</span><input type="number" id="sbx-z-w" value="${Math.round(zone.width || 200)}" class="w-12 bg-transparent text-right text-white font-mono"></label>
                <label class="bg-slate-950 border border-slate-800 rounded-lg px-1.5 py-1 flex items-center justify-between"><span class="text-slate-500">H</span><input type="number" id="sbx-z-h" value="${Math.round(zone.height || 200)}" class="w-12 bg-transparent text-right text-white font-mono"></label>
                <label class="bg-slate-950 border border-slate-800 rounded-lg px-1.5 py-1 flex items-center justify-between"><span class="text-slate-500">Slots</span><input type="number" id="sbx-z-slots" min="1" max="20" value="${Number(zone.slots) || 1}" class="w-8 bg-transparent text-right text-white font-mono"></label>
            </div>
            <div class="grid grid-cols-2 gap-1.5 text-[11px]">
                <select id="sbx-z-splay" class="bg-slate-950 border border-slate-800 rounded-lg px-1.5 py-1 text-slate-200" title="Card Splay / Cascade Direction">
                    ${['NONE', 'DOWN', 'UP', 'RIGHT', 'LEFT'].map((d) => `<option value="${d}" ${(zone.splayDirection || 'NONE') === d ? 'selected' : ''}>Splay: ${d}</option>`).join('')}
                </select>
                <label class="bg-slate-950 border border-slate-800 rounded-lg px-1.5 py-1 flex items-center justify-between"><span class="text-slate-500">Offset</span><input type="number" id="sbx-z-offset" min="8" max="250" value="${Math.round(zone.splayOffset || 36)}" class="w-12 bg-transparent text-right text-white font-mono"></label>
            </div>
            <select id="sbx-z-deck" class="w-full bg-slate-950 border border-slate-800 rounded-lg px-1.5 py-1 text-[11px] text-slate-200">
                <option value="">No Linked Source Deck</option>
                ${decks.map((d) => `<option value="${escapeHtml(d.id)}" ${zone.sourceDeckId === d.id ? 'selected' : ''}>Deck: ${escapeHtml(d.name)}</option>`).join('')}
            </select>
            <div class="grid grid-cols-2 gap-1 text-[10px] text-slate-300">
                <label class="flex items-center gap-1"><input type="checkbox" id="sbx-z-replenish" ${zone.autoReplenish ? 'checked' : ''}> Auto-Replenish</label>
                <label class="flex items-center gap-1"><input type="checkbox" id="sbx-z-slide" ${zone.autoSlide ? 'checked' : ''}> Auto-Slide</label>
                <label class="flex items-center gap-1"><input type="checkbox" id="sbx-z-fd" ${zone.faceDownByDefault ? 'checked' : ''}> Face-Down</label>
                <label class="flex items-center gap-1"><input type="checkbox" id="sbx-z-lock" ${zone.isLocked ? 'checked' : ''}> Lock Zone</label>
            </div>
        `;

        inspectorEl.querySelector('#sbx-z-name').onchange = (e) => { zone.name = e.target.value; store.notify(); };
        inspectorEl.querySelector('#sbx-z-type').onchange = (e) => { zone.type = e.target.value; store.notify(); };
        inspectorEl.querySelector('#sbx-z-seat').onchange = (e) => { zone.ownerSeat = e.target.value ? Number(e.target.value) : null; store.notify(); };
        inspectorEl.querySelector('#sbx-z-w').onchange = (e) => { zone.width = Math.max(40, Number(e.target.value) || 200); store.notify(); };
        inspectorEl.querySelector('#sbx-z-h').onchange = (e) => { zone.height = Math.max(40, Number(e.target.value) || 200); store.notify(); };
        inspectorEl.querySelector('#sbx-z-slots').onchange = (e) => { zone.slots = Math.min(20, Math.max(1, Number(e.target.value) || 1)); store.notify(); };
        inspectorEl.querySelector('#sbx-z-splay').onchange = (e) => { zone.splayDirection = e.target.value; store.notify(); };
        inspectorEl.querySelector('#sbx-z-offset').onchange = (e) => { zone.splayOffset = Math.min(250, Math.max(8, Number(e.target.value) || 36)); store.notify(); };
        inspectorEl.querySelector('#sbx-z-deck').onchange = (e) => { zone.sourceDeckId = e.target.value || null; store.replenishMarketRivers(); store.notify(); };
        inspectorEl.querySelector('#sbx-z-replenish').onchange = (e) => { zone.autoReplenish = Boolean(e.target.checked); store.replenishMarketRivers(); store.notify(); };
        inspectorEl.querySelector('#sbx-z-slide').onchange = (e) => { zone.autoSlide = Boolean(e.target.checked); store.replenishMarketRivers(); store.notify(); };
        inspectorEl.querySelector('#sbx-z-fd').onchange = (e) => { zone.faceDownByDefault = Boolean(e.target.checked); store.notify(); };
        inspectorEl.querySelector('#sbx-z-lock').onchange = (e) => { zone.isLocked = Boolean(e.target.checked); store.notify(); };
        inspectorEl.querySelector('#sbx-z-dup').onclick = () => store.duplicateSelected();
        inspectorEl.querySelector('#sbx-z-del').onclick = () => {
            store.pushHistory();
            state.zones = state.zones.filter((z) => z.id !== zone.id);
            store.setSelectedZone(null);
            store.notify();
        };
    }

    function renderInspector(inspectorEl, store, state, ui) {
        if (ui.selectedZoneId) {
            const zone = (state.zones || []).find((z) => z.id === ui.selectedZoneId);
            if (zone) {
                renderZoneInspector(inspectorEl, store, state, zone);
                return;
            }
        }
        if (ui.selectedIds.length >= 2) {
            renderMultiSelectInspector(inspectorEl, store, ui);
            return;
        }

        const selId = ui.selectedIds[0];
        const selObj = selId ? state.boardObjects[selId] : null;
        if (!selObj) {
            inspectorEl.innerHTML = `
                <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400">Inspector</div>
                <p class="text-[11px] text-slate-500">Click any board, zone, deck, card, token, or bag to configure snap grids, player areas, discard links, or splay offsets.</p>
            `;
            return;
        }

        const discardTargets = [
            ...(state.zones || []).filter((z) => z.type === 'DISCARD').map((z) => ({ id: z.id, label: `Zone: ${z.name}` })),
            ...Object.values(state.boardObjects || {}).filter((o) => o && o.type === 'DECK' && o.id !== selObj.id).map((d) => ({ id: d.id, label: `Deck: ${d.name}` }))
        ];

        inspectorEl.innerHTML = `
            <div class="flex items-center justify-between">
                <span class="text-[11px] font-extrabold uppercase tracking-wider text-sky-400">${escapeHtml(selObj.type)} Inspector</span>
                <div class="flex items-center gap-1">
                    ${selObj.type !== 'DECK' ? '<button type="button" id="sbx-insp-dup" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-sky-300 text-[10px] font-bold">Dup</button>' : ''}
                    <button type="button" id="sbx-insp-lock" class="px-2 py-0.5 rounded text-[10px] font-bold ${selObj.isLocked ? 'bg-amber-500/20 text-amber-300' : 'bg-slate-800 text-slate-300'}">
                        ${selObj.isLocked ? '🔒' : '🔓'}
                    </button>
                </div>
            </div>
            <div class="text-xs font-bold text-white truncate">${escapeHtml(selObj.name || selObj.text || selObj.id)}</div>
            <div class="grid grid-cols-2 gap-1.5 text-[11px]">
                <label class="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 flex items-center justify-between">
                    <span class="text-slate-400">W</span>
                    <input type="number" id="sbx-insp-w" value="${Math.round(selObj.width || 100)}" class="w-16 bg-transparent text-right text-white font-mono focus:outline-none">
                </label>
                <label class="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 flex items-center justify-between">
                    <span class="text-slate-400">H</span>
                    <input type="number" id="sbx-insp-h" value="${Math.round(selObj.height || 100)}" class="w-16 bg-transparent text-right text-white font-mono focus:outline-none">
                </label>
            </div>
            ${selObj.type === 'BOARD' ? `
                <div class="grid grid-cols-2 gap-1.5 text-[11px]">
                    <select id="sbx-insp-board-seat" class="bg-slate-950 border border-slate-800 rounded-lg px-1.5 py-1 text-slate-200">
                        ${seatOptionsHtml(state.seats, selObj.ownerSeat, 'Shared Board')}
                    </select>
                    <input type="text" id="sbx-insp-cam-label" value="${escapeHtml(selObj.cameraLabel || '')}" placeholder="Camera label..." class="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-slate-200">
                </div>
                <div class="grid grid-cols-2 gap-1.5 text-[11px]">
                    <select id="sbx-insp-grid-type" class="bg-slate-950 border border-slate-800 rounded-lg px-1.5 py-1 text-slate-200">
                        <option value="OFF" ${!(selObj.snapGrid && selObj.snapGrid.enabled) ? 'selected' : ''}>Grid: OFF</option>
                        <option value="CARTESIAN" ${selObj.snapGrid && selObj.snapGrid.enabled && (selObj.snapGrid.type || 'CARTESIAN') === 'CARTESIAN' ? 'selected' : ''}>Cartesian Grid</option>
                        <option value="HEX_POINTY" ${selObj.snapGrid && selObj.snapGrid.enabled && selObj.snapGrid.type === 'HEX_POINTY' ? 'selected' : ''}>Hex (Pointy)</option>
                        <option value="HEX_FLAT" ${selObj.snapGrid && selObj.snapGrid.enabled && selObj.snapGrid.type === 'HEX_FLAT' ? 'selected' : ''}>Hex (Flat)</option>
                    </select>
                    <input type="number" id="sbx-insp-grid-size" min="16" max="500" value="${Math.round((selObj.snapGrid && selObj.snapGrid.sizeX) || 80)}" title="Grid / Hex Radius (px)" class="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-right text-white font-mono">
                </div>
                <div class="flex flex-wrap gap-1">
                    <button type="button" id="sbx-insp-snaptool" class="flex-1 px-2 py-1 rounded-lg ${ui.snapPointToolBoardId === selObj.id ? 'bg-sky-600 text-white' : 'bg-slate-800 text-sky-300'} text-[10px] font-bold">
                        + Snap Pt (${(selObj.snapPoints || []).length})
                    </button>
                    <button type="button" id="sbx-insp-clear-sp" class="px-2 py-1 rounded-lg bg-slate-800 hover:bg-rose-600/30 text-rose-300 text-[10px] font-bold">Clear</button>
                </div>
                <div class="pt-1 border-t border-slate-800/80 grid grid-cols-4 gap-1 text-[10px]">
                    <input type="number" id="sbx-sp-cols" min="1" max="12" value="4" title="Columns" class="bg-slate-950 border border-slate-800 rounded px-1 py-0.5 text-center text-white font-mono">
                    <input type="number" id="sbx-sp-rows" min="1" max="12" value="2" title="Rows" class="bg-slate-950 border border-slate-800 rounded px-1 py-0.5 text-center text-white font-mono">
                    <button type="button" id="sbx-sp-gen" class="col-span-2 py-0.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-bold">Gen Grid Pts</button>
                </div>
            ` : ''}
            ${selObj.type === 'DECK' ? `
                <select id="sbx-insp-linked-discard" class="w-full bg-slate-950 border border-slate-800 rounded-lg px-1.5 py-1 text-[11px] text-slate-200">
                    <option value="">Discard Target: Auto / First Tray</option>
                    ${discardTargets.map((t) => `<option value="${escapeHtml(t.id)}" ${selObj.linkedDiscardId === t.id ? 'selected' : ''}>${escapeHtml(t.label)}</option>`).join('')}
                </select>
                <label class="flex items-center gap-2 text-[11px] text-slate-300">
                    <input type="checkbox" id="sbx-insp-autoshuffle" ${selObj.autoShuffleOnReset ? 'checked' : ''}>
                    <span>Auto-shuffle on Reset</span>
                </label>
                <div class="grid grid-cols-2 gap-1 text-[10px]">
                    <button type="button" id="sbx-insp-deal-all" class="py-1 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white font-bold">Deal All Seats...</button>
                    <button type="button" id="sbx-insp-recycle" class="py-1 rounded-lg bg-amber-600/80 hover:bg-amber-500 text-white font-bold">Recycle Discard</button>
                </div>
                <div class="pt-1 border-t border-slate-800/80 space-y-1">
                    <div class="flex items-center gap-1">
                        <input type="number" id="sbx-insp-split-cnt" min="1" max="${Math.max(1, (selObj.cardIds || []).length)}" value="${Math.min(30, Math.max(1, (selObj.cardIds || []).length))}" class="w-12 bg-slate-950 border border-slate-800 rounded-lg px-1.5 py-1 text-[11px] text-white font-mono">
                        <button type="button" id="sbx-insp-split-btn" class="flex-1 py-1 px-2 rounded-lg bg-indigo-600/80 hover:bg-indigo-500 text-white text-[10px] font-bold" ${(selObj.cardIds || []).length === 0 ? 'disabled' : ''}>✂️ Deal Top N</button>
                    </div>
                    <button type="button" id="sbx-insp-merge-btn" class="w-full py-1 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-indigo-300 text-[10px] font-bold">🔀 Merge Decks...</button>
                </div>
            ` : ''}
            ${selObj.type === 'CARD' ? `
                <label class="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 flex items-center justify-between text-[11px]">
                    <span class="text-slate-400">Tuck Offset (px)</span>
                    <input type="number" id="sbx-insp-tuck-offset" min="8" max="200" value="${Math.round(selObj.tuckOffset || 36)}" class="w-14 bg-transparent text-right text-white font-mono">
                </label>
                <div class="grid grid-cols-2 gap-1 text-[10px]">
                    <button type="button" id="sbx-insp-discard" class="py-1 rounded bg-rose-600/80 hover:bg-rose-500 text-white font-bold">🗑 Discard</button>
                    <button type="button" id="sbx-insp-stack" class="py-1 rounded bg-sky-600/80 hover:bg-sky-500 text-white font-bold">👁 Peek Stack</button>
                </div>
            ` : ''}
            ${selObj.type === 'TOKEN' ? `
                <div class="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-[11px]">
                    <span class="text-slate-400">Stack Count</span>
                    <div class="flex items-center gap-1">
                        <button type="button" id="sbx-tok-dec" class="px-1.5 rounded bg-slate-800 hover:bg-slate-700 text-white font-bold">−</button>
                        <span class="font-mono font-bold text-white w-6 text-center">${Number(selObj.count) || 1}</span>
                        <button type="button" id="sbx-tok-inc" class="px-1.5 rounded bg-slate-800 hover:bg-slate-700 text-white font-bold">+</button>
                    </div>
                </div>
                <input type="text" id="sbx-tok-back" value="${escapeHtml(selObj.backLabel || '')}" placeholder="Face-down back label..." class="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-[11px] text-white">
            ` : ''}
            ${selObj.type === 'BAG' ? `
                <div class="text-[11px] text-amber-300 font-bold">Items in Bag: ${(selObj.itemIds || []).length}</div>
                <div class="grid grid-cols-2 gap-1 text-[10px]">
                    <button type="button" id="sbx-bag-pull" class="py-1 rounded bg-amber-600 hover:bg-amber-500 text-slate-950 font-extrabold">Pull 1 Random</button>
                    <button type="button" id="sbx-bag-shake" class="py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold">Shake Bag</button>
                </div>
            ` : ''}
            ${selObj.type === 'LABEL' ? `
                <input type="text" id="sbx-lbl-text" value="${escapeHtml(selObj.text || '')}" class="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-xs text-white">
                <div class="grid grid-cols-2 gap-1.5 text-[11px]">
                    <label class="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 flex items-center justify-between"><span class="text-slate-400">Size</span><input type="number" id="sbx-lbl-size" min="10" max="72" value="${Number(selObj.fontSize) || 15}" class="w-12 bg-transparent text-right text-white font-mono"></label>
                    <input type="color" id="sbx-lbl-color" value="${escapeHtml(selObj.color || '#E2E8F0')}" class="w-full h-7 bg-slate-950 border border-slate-800 rounded-lg p-0.5">
                </div>
            ` : ''}
        `;

        const bind = (id, fn) => { const el = inspectorEl.querySelector(id); if (el) el.onclick = fn; };
        const bindChange = (id, fn) => { const el = inspectorEl.querySelector(id); if (el) el.onchange = fn; };

        bind('#sbx-insp-lock', () => store.toggleLock([selObj.id]));
        bind('#sbx-insp-dup', () => store.duplicateSelected());
        bindChange('#sbx-insp-w', (e) => { selObj.width = Math.max(24, Number(e.target.value) || 100); store.notify(); });
        bindChange('#sbx-insp-h', (e) => { selObj.height = Math.max(24, Number(e.target.value) || 100); store.notify(); });

        bindChange('#sbx-insp-board-seat', (e) => { selObj.ownerSeat = e.target.value ? Number(e.target.value) : null; store.notify(); });
        bindChange('#sbx-insp-cam-label', (e) => { selObj.cameraLabel = e.target.value; store.notify(); });
        bindChange('#sbx-insp-grid-type', (e) => {
            const val = e.target.value;
            const size = Number((inspectorEl.querySelector('#sbx-insp-grid-size') || {}).value) || 80;
            selObj.snapGrid = val === 'OFF'
                ? { enabled: false, type: 'CARTESIAN', sizeX: size, sizeY: size }
                : { enabled: true, type: val, sizeX: size, sizeY: size };
            store.notify();
        });
        bindChange('#sbx-insp-grid-size', (e) => {
            const size = Math.max(16, Number(e.target.value) || 80);
            if (!selObj.snapGrid) selObj.snapGrid = { enabled: true, type: 'CARTESIAN', sizeX: size, sizeY: size };
            selObj.snapGrid.sizeX = size;
            selObj.snapGrid.sizeY = size;
            store.notify();
        });
        bind('#sbx-insp-snaptool', () => {
            ui.snapPointToolBoardId = ui.snapPointToolBoardId === selObj.id ? null : selObj.id;
            store.notify(true);
        });
        bind('#sbx-insp-clear-sp', () => { store.pushHistory(); selObj.snapPoints = []; store.notify(); });
        bind('#sbx-sp-gen', () => {
            const cols = Number((inspectorEl.querySelector('#sbx-sp-cols') || {}).value) || 4;
            const rows = Number((inspectorEl.querySelector('#sbx-sp-rows') || {}).value) || 2;
            store.generateBoardSnapGrid(selObj.id, cols, rows, 40, selObj.ownerSeat || null, selObj.rotation || 0);
        });

        bindChange('#sbx-insp-linked-discard', (e) => { selObj.linkedDiscardId = e.target.value || null; store.notify(); });
        bindChange('#sbx-insp-autoshuffle', (e) => { selObj.autoShuffleOnReset = Boolean(e.target.checked); store.notify(); });
        bind('#sbx-insp-deal-all', () => window.SandboxWorkspaceModals && window.SandboxWorkspaceModals.openDealAllModal(store, selObj));
        bind('#sbx-insp-recycle', () => store.recycleDiscardIntoDeck(selObj.id));
        bind('#sbx-insp-split-btn', () => {
            const cnt = Number((inspectorEl.querySelector('#sbx-insp-split-cnt') || {}).value) || 30;
            store.splitDeckTopN(selObj.id, cnt, `${selObj.name || 'Deck'} (Round ${cnt})`, false);
        });
        bind('#sbx-insp-merge-btn', () => window.SandboxWorkspaceModals && window.SandboxWorkspaceModals.openMergeDecksModal(store, selObj));

        bindChange('#sbx-insp-tuck-offset', (e) => { selObj.tuckOffset = Math.min(200, Math.max(8, Number(e.target.value) || 36)); store.notify(); });
        bind('#sbx-insp-discard', () => store.discardCards([selObj.id]));
        bind('#sbx-insp-stack', () => window.SandboxWorkspaceModals && window.SandboxWorkspaceModals.openStackInspectorModal(store, selObj));

        bind('#sbx-tok-dec', () => store.adjustTokenCount(selObj.id, -1));
        bind('#sbx-tok-inc', () => store.adjustTokenCount(selObj.id, 1));
        bindChange('#sbx-tok-back', (e) => { selObj.backLabel = e.target.value; store.notify(); });

        bind('#sbx-bag-pull', () => store.drawFromBag(selObj.id));
        bind('#sbx-bag-shake', () => store.shuffleBag(selObj.id));

        bindChange('#sbx-lbl-text', (e) => { selObj.text = e.target.value; selObj.name = e.target.value; store.notify(); });
        bindChange('#sbx-lbl-size', (e) => { selObj.fontSize = Math.min(72, Math.max(10, Number(e.target.value) || 15)); store.notify(); });
        bindChange('#sbx-lbl-color', (e) => { selObj.color = e.target.value; store.notify(); });
    }

    window.SandboxObjectInspector = { renderInspector };
})();
