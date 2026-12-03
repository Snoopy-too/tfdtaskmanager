/**
 * Bottom Private Player Hand Tray:
 * - Renders full card artwork/templates & supports Alt-hover zoom preview
 * - Drag-to-reorder cards within hand + Sort A-Z + Pass Hand (Drafting)
 * - Dual play buttons: Play to My Area, Play to Group/Shared, Face-Down, and 1-Click Discard
 */
(function () {
    'use strict';

    const { escapeHtml } = window.SandboxSchema;

    function renderPlayerHandTray(trayEl, store) {
        const state = store.getState();
        const ui = store.getUI();
        const seats = state.seats || [];
        const currentUserId = window.sandboxBootstrap ? Number(window.sandboxBootstrap.currentUserId) : 0;
        const isLive = Boolean(ui.isMultiplayerActive);
        const mySeat = isLive ? seats.find((s) => Number(s.assignedUserId) === currentUserId) : null;
        const activeSeat = (isLive && mySeat)
            ? mySeat
            : (seats.find((s) => s.seatIndex === ui.activeViewerSeat) || seats[0]);
        const handIds = activeSeat && Array.isArray(activeSeat.handCardIds) ? activeSeat.handCardIds : [];

        trayEl.innerHTML = `
            <div class="h-8 px-3 border-b border-slate-800/80 flex items-center justify-between gap-2 bg-slate-950/60">
                <div class="flex items-center gap-1 overflow-x-auto">
                    <span class="text-[10px] font-bold uppercase tracking-wider text-slate-500 mr-1">${isLive ? 'Seats:' : 'Seat Switcher:'}</span>
                    ${seats.map((s) => {
                        const holderId = s.assignedUserId ? Number(s.assignedUserId) : null;
                        const claimedByOther = isLive && holderId !== null && holderId !== currentUserId;
                        const isMine = isLive && holderId === currentUserId;
                        const isCur = !ui.godMode && activeSeat && s.seatIndex === activeSeat.seatIndex && (!isLive || isMine);
                        const title = claimedByOther
                            ? `Claimed by ${s.playerName}`
                            : (isLive && !isMine ? 'Click to claim this seat' : '');
                        return `
                            <button type="button" data-switch-seat="${s.seatIndex}" ${claimedByOther ? 'disabled' : ''} title="${escapeHtml(title)}" class="px-2.5 py-0.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${isCur ? 'bg-slate-800 text-white border border-slate-600' : (claimedByOther ? 'text-slate-500 opacity-60 cursor-not-allowed' : 'text-slate-400 hover:text-white')}">
                                <span class="w-2 h-2 rounded-full" style="background:${escapeHtml(s.color)}"></span>
                                <span>${escapeHtml(s.playerName)}${isMine ? ' (You)' : ''}</span>
                                <span class="text-[10px] px-1 rounded bg-slate-900 text-slate-300">${(s.handCardIds || []).length}</span>
                            </button>
                        `;
                    }).join('')}
                    <button type="button" id="sbx-btn-godmode" class="px-2.5 py-0.5 rounded-lg text-xs font-bold transition ${ui.godMode ? 'bg-amber-500 text-slate-950' : 'text-amber-400 hover:bg-amber-500/10'}">
                        👁 God Mode
                    </button>
                </div>

                <div class="flex items-center gap-1.5 flex-shrink-0">
                    ${handIds.length > 1 ? '<button type="button" id="sbx-btn-sort-hand" class="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold transition" title="Sort hand alphabetically">⇅ Sort</button>' : ''}
                    ${seats.length >= 2 && handIds.length > 0 ? '<button type="button" id="sbx-btn-pass-hand" class="px-2 py-0.5 rounded-lg bg-violet-500/20 hover:bg-violet-500/35 border border-violet-500/30 text-violet-300 text-[10px] font-bold transition" title="Pass this hand to the next player">Pass ↻</button>' : ''}
                    ${seats.length >= 2 ? '<button type="button" id="sbx-btn-pass-all" class="px-2 py-0.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-500/30 text-indigo-300 text-[10px] font-bold transition" title="Draft: Pass ALL players\' hands clockwise">Draft All ↻</button>' : ''}
                    <button type="button" id="sbx-btn-ready-all" class="px-2 py-0.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold transition">
                        ↻ Ready All
                    </button>
                </div>
            </div>

            <div class="flex-1 px-4 py-1.5 flex items-center gap-2.5 overflow-x-auto" id="sbx-hand-cards-row">
                ${handIds.length === 0
                    ? `<div class="text-xs text-slate-500 italic">No cards in ${escapeHtml(activeSeat ? activeSeat.playerName : 'Player')}'s hand. Hover a deck and press [1–9] or click "Draw 1". Hold Alt over any hand card to zoom.</div>`
                    : ''
                }
            </div>
        `;

        trayEl.querySelectorAll('button[data-switch-seat]').forEach((btn) => {
            btn.onclick = () => {
                const idx = Number(btn.getAttribute('data-switch-seat'));
                if (isLive) {
                    const targetSeat = seats.find((s) => s.seatIndex === idx);
                    const holderId = targetSeat && targetSeat.assignedUserId ? Number(targetSeat.assignedUserId) : null;
                    if (holderId === currentUserId) {
                        store.setViewerSeat(idx, false);
                    } else if (holderId === null && window.SandboxMultiplayer) {
                        window.SandboxMultiplayer.claimSeat(idx);
                    }
                } else {
                    store.setViewerSeat(idx, false);
                }
            };
        });
        trayEl.querySelector('#sbx-btn-godmode').onclick = () => store.setViewerSeat(ui.activeViewerSeat, !ui.godMode);
        trayEl.querySelector('#sbx-btn-ready-all').onclick = () => store.readyAllPlayerCards(ui.activeViewerSeat);

        const sortBtn = trayEl.querySelector('#sbx-btn-sort-hand');
        if (sortBtn && activeSeat) sortBtn.onclick = () => store.sortHand(activeSeat.seatIndex);

        const passBtn = trayEl.querySelector('#sbx-btn-pass-hand');
        if (passBtn && activeSeat) passBtn.onclick = () => store.passHand(activeSeat.seatIndex, 1);

        const passAllBtn = trayEl.querySelector('#sbx-btn-pass-all');
        if (passAllBtn) passAllBtn.onclick = () => store.passAllHands(1);

        const rowEl = trayEl.querySelector('#sbx-hand-cards-row');
        handIds.forEach((cid) => {
            const card = state.boardObjects[cid];
            if (!card) return;
            const cEl = document.createElement('div');
            cEl.draggable = true;
            cEl.className = 'w-32 h-[100px] flex-shrink-0 rounded-xl bg-slate-950 border border-slate-700 hover:border-sky-400 flex flex-col justify-between cursor-grab transition hover:-translate-y-0.5 shadow-md overflow-hidden relative group';

            const resolvedFrontUrl = window.SandboxTemplateRenderer
                ? window.SandboxTemplateRenderer.resolveCardImage(card, () => {
                      if (window.sandboxActiveStore) window.sandboxActiveStore.notify(true);
                  })
                : card.frontImageUrl;

            const metaLine = Object.entries(card.metadata || {}).slice(0, 2).map(([k, v]) => `${escapeHtml(k)}: ${escapeHtml(v)}`).join(' · ');

            cEl.innerHTML = `
                <div class="flex-1 flex items-stretch gap-1.5 p-1.5 min-h-0">
                    ${resolvedFrontUrl
                        ? `<img src="${escapeHtml(resolvedFrontUrl)}" class="w-11 h-full object-cover rounded-md border border-slate-800 pointer-events-none flex-shrink-0" alt="">`
                        : ''
                    }
                    <div class="min-w-0 flex-1 flex flex-col justify-between">
                        <div class="text-[10px] font-extrabold text-white leading-tight line-clamp-2" title="${escapeHtml(card.name || 'Card')}">${escapeHtml(card.name || 'Card')}</div>
                        <div class="text-[8px] text-slate-400 truncate">${metaLine || 'Hold Alt to zoom'}</div>
                    </div>
                </div>
                <div class="flex items-center gap-0.5 px-1 py-1 bg-slate-900/95 border-t border-slate-800">
                    <button type="button" data-play-area="${escapeHtml(card.id)}" class="flex-1 py-0.5 rounded bg-sky-600/85 hover:bg-sky-500 text-white text-[9px] font-bold" title="Play to My Player Area">Area</button>
                    <button type="button" data-play-group="${escapeHtml(card.id)}" class="flex-1 py-0.5 rounded bg-emerald-600/85 hover:bg-emerald-500 text-white text-[9px] font-bold" title="Play to Shared Group Area">Group</button>
                    <button type="button" data-play-fd="${escapeHtml(card.id)}" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[9px] font-bold" title="Play Face-Down (Shift-Click for Group)">FD</button>
                    <button type="button" data-discard-card="${escapeHtml(card.id)}" class="px-1.5 py-0.5 rounded bg-rose-600/75 hover:bg-rose-500 text-white text-[9px] font-bold" title="Discard directly to Discard Tray">🗑</button>
                </div>
            `;

            cEl.addEventListener('pointerenter', () => {
                store.setHoveredHandCard(card.id);
                window.dispatchEvent(new CustomEvent('sbx-hand-hover'));
            });
            cEl.addEventListener('pointerleave', () => {
                if (store.getUI().hoveredHandCardId === card.id) {
                    store.setHoveredHandCard(null);
                    window.dispatchEvent(new CustomEvent('sbx-hand-hover'));
                }
            });

            cEl.ondragstart = (e) => {
                e.dataTransfer.setData('application/x-sandbox-item', JSON.stringify({
                    dragKind: 'HAND_CARD',
                    cardId: card.id
                }));
            };
            cEl.ondragover = (e) => e.preventDefault();
            cEl.ondrop = (e) => {
                e.preventDefault();
                e.stopPropagation();
                try {
                    const raw = e.dataTransfer.getData('application/x-sandbox-item');
                    if (!raw) return;
                    const payload = JSON.parse(raw);
                    if (payload.dragKind === 'HAND_CARD' && payload.cardId && activeSeat) {
                        store.reorderHandCard(activeSeat.seatIndex, payload.cardId, card.id);
                    }
                } catch (_) {}
            };

            cEl.querySelector('[data-play-area]').onclick = () => store.playCardToTarget(card.id, 'PLAYER', true);
            cEl.querySelector('[data-play-group]').onclick = () => store.playCardToTarget(card.id, 'GROUP', true);
            cEl.querySelector('[data-play-fd]').onclick = (e) => store.playCardToTarget(card.id, e.shiftKey ? 'GROUP' : 'PLAYER', false);
            cEl.querySelector('[data-discard-card]').onclick = () => store.discardCards([card.id]);

            rowEl.appendChild(cEl);
        });
    }

    window.SandboxPlayerHandTray = { renderPlayerHandTray };
})();
