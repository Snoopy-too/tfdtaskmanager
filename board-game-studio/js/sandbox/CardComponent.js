/**
 * Card Component Renderer (Tier 3: 300-499, spec §5.2).
 * Handles faceUp/faceDown state, private Peek, 90° Tap, parent-child tuck badges, and soft-lock outlines.
 */
(function () {
    'use strict';

    const { escapeHtml } = window.SandboxSchema;

    function collectDeckCardSet(boardObjects) {
        const set = new Set();
        Object.values(boardObjects || {}).forEach((o) => {
            if (o && o.type === 'DECK' && Array.isArray(o.cardIds)) {
                o.cardIds.forEach((cid) => set.add(cid));
            } else if (o && o.type === 'BAG' && Array.isArray(o.itemIds)) {
                o.itemIds.forEach((iid) => set.add(iid));
            }
        });
        return set;
    }

    function isShieldedFromViewer(state, ui, obj) {
        if (state.mode !== 'PLAY' || ui.godMode) return false;
        const cx = (obj.x || 0) + (obj.width || 140) / 2;
        const cy = (obj.y || 0) + (obj.height || 200) / 2;
        return (state.zones || []).some((z) =>
            z.type === 'PRIVATE_SHIELD'
            && z.ownerSeat !== null
            && Number(z.ownerSeat) !== Number(ui.activeViewerSeat)
            && cx >= z.x && cx <= z.x + z.width && cy >= z.y && cy <= z.y + z.height
        );
    }

    function renderCards(cardLayerEl, state, ui, currentUserId, handlers) {
        const inDeckIds = collectDeckCardSet(state.boardObjects);
        const cards = Object.values(state.boardObjects || {})
            .filter((o) => o && o.type === 'CARD' && o.ownerSeat === null && !inDeckIds.has(o.id))
            .sort((a, b) => (a.zIndex || 350) - (b.zIndex || 350));

        cards.forEach((card) => {
            const el = document.createElement('div');
            const isSelected = ui.selectedIds.includes(card.id);
            const isTuckTarget = ui.tuckHighlightParentId === card.id;
            const peekingIds = Array.isArray(card.peekingUserIds) ? card.peekingUserIds : [];
            const isPeekingSelf = peekingIds.includes(Number(currentUserId));
            const isSomeonePeeking = peekingIds.length > 0;
            const shielded = isShieldedFromViewer(state, ui, card);
            const showFront = !shielded && Boolean(card.faceUp || ui.godMode || isPeekingSelf);

            const lockedByOther = card.lockedByUserId && Number(card.lockedByUserId) !== Number(currentUserId);
            const rot = Number(card.rotation) || (card.isTapped ? 90 : 0);

            el.className = `sbx-obj rounded-xl border shadow-lg transition cursor-grab ${isSelected ? 'is-selected border-sky-400' : 'border-slate-600/80'} ${isTuckTarget ? 'is-tuck-target' : ''}`;
            el.dataset.objectId = card.id;
            el.style.left = `${card.x || 0}px`;
            el.style.top = `${card.y || 0}px`;
            el.style.width = `${card.width || 140}px`;
            el.style.height = `${card.height || 200}px`;
            el.style.zIndex = String(card.zIndex || 350);
            el.style.transform = `rotate(${rot}deg)`;

            if (lockedByOther) {
                el.style.outline = '2px solid #F43F5E';
                el.style.outlineOffset = '2px';
            }

            const metaEntries = Object.entries(card.metadata || {}).slice(0, 3);
            const metaPills = metaEntries.map(([k, v]) =>
                `<span class="px-1.5 py-0.5 rounded bg-slate-900/90 border border-slate-700 text-[9px] text-slate-300">${escapeHtml(k)}: <strong>${escapeHtml(v)}</strong></span>`
            ).join('');

            const tuckedCount = Array.isArray(card.tuckedChildren) ? card.tuckedChildren.length : 0;

            const resolvedFrontUrl = window.SandboxTemplateRenderer
                ? window.SandboxTemplateRenderer.resolveCardImage(card, () => {
                      if (window.sandboxActiveStore) window.sandboxActiveStore.notify(true);
                  })
                : card.frontImageUrl;

            const tuckBadge = tuckedCount > 0
                ? `<button type="button" data-inspect-stack="${escapeHtml(card.id)}" title="Click to Peek / Browse all ${tuckedCount + 1} cards in stack" class="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 text-[9px] font-extrabold shadow pointer-events-auto">+${tuckedCount} · 👁</button>`
                : '';

            if (showFront) {
                if (resolvedFrontUrl) {
                    el.innerHTML = `
                        <div class="w-full h-full rounded-xl overflow-hidden relative shadow-md bg-slate-950">
                            <img src="${escapeHtml(resolvedFrontUrl)}" class="w-full h-full object-cover pointer-events-none select-none" alt="${escapeHtml(card.name || 'Card')}">
                            ${card.isTapped ? '<span class="absolute top-1 right-1 px-1 py-0.5 rounded bg-amber-500/90 text-slate-950 text-[8px] font-black">90°</span>' : ''}
                            ${isSomeonePeeking ? '<span class="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-full bg-amber-500/90 text-slate-950 text-[9px] font-extrabold" title="Player peeking">👁 Peek</span>' : ''}
                            ${tuckBadge}
                        </div>
                    `;
                } else {
                    el.innerHTML = `
                        <div class="w-full h-full rounded-xl bg-gradient-to-b from-slate-800 via-slate-900 to-slate-950 p-2 flex flex-col justify-between overflow-hidden relative">
                            <div class="flex items-start justify-between gap-1">
                                <span class="text-[11px] font-extrabold text-white leading-tight line-clamp-2">${escapeHtml(card.name || 'Card')}</span>
                                ${card.isTapped ? '<span class="px-1 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[8px] font-bold">90°</span>' : ''}
                            </div>
                            <div class="my-1 flex-1 rounded-lg bg-slate-950/60 border border-slate-800/80 flex items-center justify-center text-[10px] text-slate-400 px-2 text-center">${escapeHtml(card.name || 'Component')}</div>
                            <div class="flex flex-wrap gap-1">${metaPills}</div>
                            ${isSomeonePeeking ? '<span class="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-full bg-amber-500/90 text-slate-950 text-[9px] font-extrabold" title="Player peeking">👁 Peek</span>' : ''}
                            ${tuckBadge}
                        </div>
                    `;
                }
            } else {
                el.innerHTML = `
                    <div class="w-full h-full rounded-xl bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 p-2 flex flex-col items-center justify-center relative border border-indigo-500/30">
                        <div class="w-12 h-12 rounded-full border-2 border-indigo-400/40 flex items-center justify-center text-indigo-300 font-black text-xs">TFD</div>
                        <span class="text-[10px] text-slate-400 mt-2 font-semibold">Face Down</span>
                        ${isSomeonePeeking ? '<span class="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-full bg-amber-500/90 text-slate-950 text-[9px] font-extrabold">👁 Peeking</span>' : ''}
                        ${tuckBadge}
                    </div>
                `;
            }

            const stackBtn = el.querySelector('[data-inspect-stack]');
            if (stackBtn) {
                stackBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
                stackBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (handlers.onInspectCardStack) handlers.onInspectCardStack(card);
                });
            }

            el.addEventListener('pointerenter', () => handlers.onObjectHover(card));
            el.addEventListener('pointerleave', () => handlers.onObjectHover(null));
            el.addEventListener('pointerdown', (e) => handlers.onObjectPointerDown(e, card));
            el.addEventListener('dblclick', (e) => {
                e.stopPropagation();
                handlers.onCardDoubleClick(card);
            });
            el.addEventListener('contextmenu', (e) => handlers.onObjectContextMenu(e, card));

            cardLayerEl.appendChild(el);
        });
    }

    window.SandboxCardComponent = { renderCards };
})();
