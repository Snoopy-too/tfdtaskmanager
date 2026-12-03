/**
 * Token, Infinite Spawner Bag, Finite Draw Bag & 2D Instant Dice Roller Renderer (Tier 4: 500-699).
 */
(function () {
    'use strict';

    const { escapeHtml } = window.SandboxSchema;

    function collectBagItemSet(boardObjects) {
        const set = new Set();
        Object.values(boardObjects || {}).forEach((o) => {
            if (o && o.type === 'BAG' && Array.isArray(o.itemIds)) {
                o.itemIds.forEach((id) => set.add(id));
            }
        });
        return set;
    }

    function isShieldedFromViewer(state, ui, obj) {
        if (state.mode !== 'PLAY' || ui.godMode) return false;
        const cx = (obj.x || 0) + (obj.width || 48) / 2;
        const cy = (obj.y || 0) + (obj.height || 48) / 2;
        return (state.zones || []).some((z) =>
            z.type === 'PRIVATE_SHIELD'
            && z.ownerSeat !== null
            && Number(z.ownerSeat) !== Number(ui.activeViewerSeat)
            && cx >= z.x && cx <= z.x + z.width && cy >= z.y && cy <= z.y + z.height
        );
    }

    function renderTokensAndDice(tokenLayerEl, state, ui, handlers) {
        tokenLayerEl.innerHTML = '';
        const inBagIds = collectBagItemSet(state.boardObjects);

        const items = Object.values(state.boardObjects || {})
            .filter((o) => o && (o.type === 'TOKEN' || o.type === 'SPAWNER' || o.type === 'DIE' || o.type === 'BAG') && !inBagIds.has(o.id))
            .sort((a, b) => (a.zIndex || 500) - (b.zIndex || 500));

        items.forEach((item) => {
            const isSelected = ui.selectedIds.includes(item.id);
            const el = document.createElement('div');
            el.dataset.objectId = item.id;
            el.style.left = `${item.x || 0}px`;
            el.style.top = `${item.y || 0}px`;
            el.style.width = `${item.width || 56}px`;
            el.style.height = `${item.height || 56}px`;
            el.style.zIndex = String(item.zIndex || 500);
            el.style.transform = `rotate(${item.rotation || 0}deg)`;

            if (item.type === 'SPAWNER') {
                el.className = `sbx-obj rounded-2xl border-2 border-dashed ${isSelected ? 'is-selected border-sky-400' : 'border-emerald-400/70'} bg-emerald-950/80 flex flex-col items-center justify-center p-1 cursor-grab shadow-lg`;
                if (item.imageUrl) {
                    el.innerHTML = `
                        <img src="${escapeHtml(item.imageUrl)}" class="w-7 h-7 object-contain mb-0.5 pointer-events-none select-none" alt="">
                        <span class="text-[9px] font-black text-emerald-300 uppercase tracking-tighter text-center leading-tight truncate max-w-full">${escapeHtml(item.name || 'Supply')}</span>
                        <span class="text-[8px] font-bold text-emerald-400/80">∞ Drag</span>
                    `;
                } else {
                    el.innerHTML = `
                        <span class="text-[10px] font-black text-emerald-300 uppercase tracking-tighter text-center leading-tight">${escapeHtml(item.name || 'Supply')}</span>
                        <span class="text-[8px] font-bold text-emerald-400/80 mt-0.5">∞ Drag Out</span>
                    `;
                }
            } else if (item.type === 'BAG') {
                const count = Array.isArray(item.itemIds) ? item.itemIds.length : 0;
                el.className = `sbx-obj rounded-2xl border-2 ${isSelected ? 'is-selected border-sky-400' : 'border-amber-400/75'} bg-amber-950/85 flex flex-col items-center justify-between p-1.5 cursor-grab shadow-lg`;
                el.innerHTML = `
                    <div class="w-full flex items-center justify-between">
                        <span class="text-[10px]">🎒</span>
                        <span class="px-1.5 py-0.2 rounded-full bg-amber-500 text-slate-950 text-[9px] font-black">${count}</span>
                    </div>
                    <span class="text-[9px] font-extrabold text-amber-200 truncate max-w-full text-center">${escapeHtml(item.name || 'Draw Bag')}</span>
                    <button type="button" data-bag-draw="${escapeHtml(item.id)}" ${count === 0 ? 'disabled' : ''} class="w-full py-0.5 rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-[8px] font-black">Pull 1</button>
                `;
                const drawBtn = el.querySelector('[data-bag-draw]');
                if (drawBtn) {
                    drawBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
                    drawBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        if (handlers.onBagDraw) handlers.onBagDraw(item.id);
                    });
                }
            } else if (item.type === 'DIE') {
                const faces = Number(item.faces) || 6;
                const val = item.value || 1;
                const displayFace = Array.isArray(item.customFaces) && item.customFaces[val - 1]
                    ? item.customFaces[val - 1]
                    : String(val);
                el.className = `sbx-obj rounded-xl border-2 ${isSelected ? 'is-selected border-sky-400' : 'border-amber-400/80'} bg-gradient-to-br from-amber-500/25 via-slate-900 to-slate-950 flex flex-col items-center justify-center cursor-pointer shadow-lg`;
                el.innerHTML = `
                    <span class="text-base font-black text-amber-300 leading-none">${escapeHtml(displayFace)}</span>
                    <span class="text-[8px] font-bold text-slate-400 mt-0.5">d${faces} · Click</span>
                `;
                el.addEventListener('click', (e) => {
                    if (el.dataset.wasDragged === '1') {
                        el.dataset.wasDragged = '0';
                        return;
                    }
                    e.stopPropagation();
                    el.classList.remove('sbx-die-rolling');
                    void el.offsetWidth;
                    el.classList.add('sbx-die-rolling');
                    setTimeout(() => handlers.onDieRoll(item.id), 160);
                });
            } else {
                // TOKEN / Meeple / Resource / Double-sided Chit
                const shielded = isShieldedFromViewer(state, ui, item);
                const faceUp = !shielded && (item.faceUp !== false || ui.godMode);
                const count = Math.max(1, Number(item.count) || 1);
                const bg = item.color || '#E53935';
                const countBadge = count > 1
                    ? `<span class="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-slate-950 border border-sky-400 text-sky-300 text-[9px] font-black flex items-center justify-center shadow pointer-events-none">×${count}</span>`
                    : '';
                const attachedDot = item.parentId
                    ? `<span class="absolute -bottom-1 -left-1 w-2.5 h-2.5 rounded-full bg-amber-400 border border-slate-950 pointer-events-none" title="Attached to Card"></span>`
                    : '';

                if (!faceUp) {
                    el.className = `sbx-obj rounded-full border-2 ${isSelected ? 'is-selected border-sky-400' : 'border-indigo-400/70'} bg-indigo-950 flex items-center justify-center cursor-grab shadow-md relative`;
                    el.innerHTML = `<span class="text-[10px] font-black text-indigo-300">${escapeHtml((item.backLabel || '?').slice(0, 4))}</span>${countBadge}${attachedDot}`;
                } else if (item.imageUrl) {
                    el.className = `sbx-obj ${isSelected ? 'is-selected ring-2 ring-sky-400 rounded-lg' : ''} flex items-center justify-center cursor-grab filter drop-shadow-md relative`;
                    el.style.backgroundColor = 'transparent';
                    el.innerHTML = `<img src="${escapeHtml(item.imageUrl)}" class="w-full h-full object-contain pointer-events-none select-none" alt="${escapeHtml(item.name || 'Token')}">${countBadge}${attachedDot}`;
                } else {
                    el.className = `sbx-obj rounded-full border-2 ${isSelected ? 'is-selected border-sky-400' : 'border-white/70'} flex items-center justify-center cursor-grab shadow-md relative`;
                    el.style.backgroundColor = bg;
                    el.innerHTML = `<span class="text-[10px] font-extrabold text-white drop-shadow px-1 truncate">${escapeHtml((item.name || 'T').slice(0, 4))}</span>${countBadge}${attachedDot}`;
                }
            }

            el.addEventListener('pointerenter', () => handlers.onObjectHover(item));
            el.addEventListener('pointerleave', () => handlers.onObjectHover(null));
            el.addEventListener('pointerdown', (e) => handlers.onObjectPointerDown(e, item));
            el.addEventListener('contextmenu', (e) => handlers.onObjectContextMenu(e, item));

            tokenLayerEl.appendChild(el);
        });
    }

    window.SandboxTokenSpawner = { renderTokensAndDice };
})();
