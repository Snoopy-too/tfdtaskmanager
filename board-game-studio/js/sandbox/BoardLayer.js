/**
 * Board, Grid (Cartesian & Hex), Label & Zone Layer Renderer (Tier 1 & Tier 2).
 */
(function () {
    'use strict';

    const { escapeHtml, ZONE_TYPE_META, SEAT_COLORS } = window.SandboxSchema;

    function buildHexSvgOverlay(width, height, size, gridType) {
        const s = Math.max(16, Number(size) || 48);
        const ptsList = [];
        const cols = Math.ceil(width / (s * 1.3)) + 2;
        const rows = Math.ceil(height / (s * 1.3)) + 2;
        const polys = [];

        for (let r = -1; r < rows; r++) {
            for (let q = -1; q < cols; q++) {
                let cx, cy;
                if (gridType === 'HEX_FLAT') {
                    const colOffset = q;
                    cx = s * 1.5 * colOffset;
                    cy = s * Math.sqrt(3) * (r + (colOffset % 2 === 0 ? 0 : 0.5));
                } else {
                    const rowOffset = r;
                    cx = s * Math.sqrt(3) * (q + (rowOffset % 2 === 0 ? 0 : 0.5));
                    cy = s * 1.5 * rowOffset;
                }
                if (cx < -s || cy < -s || cx > width + s || cy > height + s) continue;
                const pts = [];
                for (let k = 0; k < 6; k++) {
                    const angleDeg = gridType === 'HEX_FLAT' ? (60 * k) : (60 * k - 30);
                    const rad = (Math.PI / 180) * angleDeg;
                    pts.push(`${(cx + s * Math.cos(rad)).toFixed(1)},${(cy + s * Math.sin(rad)).toFixed(1)}`);
                }
                ptsList.push(`<polygon points="${pts.join(' ')}" fill="none" stroke="rgba(56,189,248,0.22)" stroke-width="1"/>`);
            }
        }
        polys.push(`<svg class="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 ${width} ${height}">${ptsList.join('')}</svg>`);
        return polys.join('');
    }

    function renderBoardsAndZones(boardLayerEl, zoneLayerEl, state, ui, handlers) {
        boardLayerEl.innerHTML = '';
        zoneLayerEl.innerHTML = '';

        const boards = Object.values(state.boardObjects || {})
            .filter((o) => o && o.type === 'BOARD')
            .sort((a, b) => (a.zIndex || 100) - (b.zIndex || 100));

        boards.forEach((board) => {
            const el = document.createElement('div');
            const isSelected = ui.selectedIds.includes(board.id);
            const snapToolActive = ui.snapPointToolBoardId === board.id;
            const bw = board.width || 800;
            const bh = board.height || 600;
            const seatCol = board.ownerSeat ? (SEAT_COLORS[(board.ownerSeat - 1) % SEAT_COLORS.length] || '#38BDF8') : null;

            el.className = `sbx-obj rounded-2xl border-2 transition ${isSelected ? 'is-selected border-sky-400' : 'border-slate-700/80'} ${board.isLocked ? 'cursor-default' : 'cursor-move'}`;
            el.dataset.objectId = board.id;
            el.style.left = `${board.x || 0}px`;
            el.style.top = `${board.y || 0}px`;
            el.style.width = `${bw}px`;
            el.style.height = `${bh}px`;
            el.style.zIndex = String(board.zIndex || 100);
            el.style.transform = `rotate(${board.rotation || 0}deg)`;
            el.style.backgroundColor = board.fill || '#111a2e';
            if (seatCol && !isSelected) {
                el.style.borderColor = seatCol;
            }

            const resolvedBoardUrl = window.SandboxTemplateRenderer
                ? window.SandboxTemplateRenderer.resolveBoardImage(board, (url) => {
                      el.style.backgroundImage = `url("${url}")`;
                      el.style.backgroundSize = '100% 100%';
                      el.style.backgroundPosition = 'center';
                      el.style.backgroundRepeat = 'no-repeat';
                  })
                : board.imageUrl;

            if (resolvedBoardUrl) {
                el.style.backgroundImage = `url("${escapeHtml(resolvedBoardUrl)}")`;
                el.style.backgroundSize = '100% 100%';
                el.style.backgroundPosition = 'center';
                el.style.backgroundRepeat = 'no-repeat';
            }

            let gridStyle = '';
            let hexOverlayHtml = '';
            if (board.snapGrid && board.snapGrid.enabled) {
                const gType = board.snapGrid.type || 'CARTESIAN';
                if (gType === 'HEX_POINTY' || gType === 'HEX_FLAT') {
                    hexOverlayHtml = buildHexSvgOverlay(bw, bh, board.snapGrid.sizeX || 48, gType);
                } else {
                    const gx = Math.max(16, Number(board.snapGrid.sizeX) || 80);
                    const gy = Math.max(16, Number(board.snapGrid.sizeY) || 80);
                    gridStyle = `background-image: linear-gradient(to right, rgba(56,189,248,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.18) 1px, transparent 1px); background-size: ${gx}px ${gy}px;`;
                }
            }

            el.innerHTML = `
                <div class="w-full h-full relative rounded-2xl overflow-hidden" style="${gridStyle}">
                    ${hexOverlayHtml}
                    <div class="absolute top-2.5 left-3 right-3 flex items-center justify-between pointer-events-none">
                        <div class="flex items-center gap-1.5">
                            <span class="px-2.5 py-1 rounded-lg bg-slate-950/80 border border-slate-700/70 text-[11px] font-bold text-slate-200 tracking-wide">
                                ${escapeHtml(board.name || 'Game Board')}
                            </span>
                            ${board.ownerSeat ? `<span class="px-2 py-0.5 rounded-md text-[10px] font-extrabold text-white" style="background:${seatCol}">P${board.ownerSeat}</span>` : ''}
                        </div>
                        <span class="px-2 py-0.5 rounded-md text-[10px] font-semibold ${board.isLocked ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'bg-slate-900/80 text-slate-400'}">
                            ${board.isLocked ? '🔒 Locked' : 'Unlocked (L to lock)'}
                        </span>
                    </div>
                    ${snapToolActive ? '<div class="absolute inset-0 bg-sky-500/10 border-2 border-dashed border-sky-400 flex items-end justify-center pb-3 pointer-events-none"><span class="px-3 py-1 rounded-full bg-sky-950/90 text-sky-300 text-xs font-semibold">Click anywhere on board to place magnetic Snap Point</span></div>' : ''}
                </div>
            `;

            const pts = Array.isArray(board.snapPoints) ? board.snapPoints : [];
            pts.forEach((pt, idx) => {
                const node = document.createElement('div');
                const r = (Number(pt.radius) || 40) * 2;
                const ptSeatCol = pt.ownerSeat ? (SEAT_COLORS[(pt.ownerSeat - 1) % SEAT_COLORS.length] || '#38BDF8') : null;
                node.className = 'sbx-snap-node flex items-center justify-center';
                node.style.left = `${pt.x || 0}px`;
                node.style.top = `${pt.y || 0}px`;
                node.style.width = `${r}px`;
                node.style.height = `${r}px`;
                if (ptSeatCol) node.style.borderColor = ptSeatCol;
                if (state.mode === 'SETUP') {
                    const seatTag = pt.ownerSeat ? ` P${pt.ownerSeat}` : '';
                    const rotTag = pt.rotation ? ` ${pt.rotation}°` : '';
                    node.innerHTML = `<span class="text-[9px] font-bold text-sky-300 bg-slate-950/80 px-1.5 py-0.5 rounded">#${idx + 1}${escapeHtml(seatTag + rotTag)}</span>`;
                }
                el.appendChild(node);
            });

            el.addEventListener('pointerdown', (e) => handlers.onObjectPointerDown(e, board));
            el.addEventListener('contextmenu', (e) => handlers.onObjectContextMenu(e, board));
            boardLayerEl.appendChild(el);
        });

        // Render Tier 2 Table Labels (LABEL)
        Object.values(state.boardObjects || {})
            .filter((o) => o && o.type === 'LABEL')
            .forEach((lbl) => {
                const isSelected = ui.selectedIds.includes(lbl.id);
                const lEl = document.createElement('div');
                lEl.className = `sbx-obj rounded-xl px-3 py-1.5 flex items-center justify-center border ${isSelected ? 'is-selected border-sky-400' : 'border-slate-700/60'} ${lbl.isLocked ? 'cursor-default' : 'cursor-move'}`;
                lEl.dataset.objectId = lbl.id;
                lEl.style.left = `${lbl.x || 0}px`;
                lEl.style.top = `${lbl.y || 0}px`;
                lEl.style.minWidth = `${lbl.width || 180}px`;
                lEl.style.minHeight = `${lbl.height || 38}px`;
                lEl.style.zIndex = String(lbl.zIndex || 240);
                lEl.style.transform = `rotate(${lbl.rotation || 0}deg)`;
                lEl.style.backgroundColor = lbl.bgColor || 'rgba(15, 23, 42, 0.78)';
                lEl.style.color = lbl.color || '#E2E8F0';
                lEl.style.fontSize = `${Number(lbl.fontSize) || 15}px`;
                lEl.innerHTML = `<span class="font-extrabold tracking-wide uppercase pointer-events-none select-none">${escapeHtml(lbl.text || lbl.name || 'Table Label')}</span>`;
                lEl.addEventListener('pointerdown', (e) => handlers.onObjectPointerDown(e, lbl));
                lEl.addEventListener('contextmenu', (e) => handlers.onObjectContextMenu(e, lbl));
                zoneLayerEl.appendChild(lEl);
            });

        // Render Tier 2 Zones (Market Rivers, Discard Trays, Player Areas, Group Areas, Splay, Secret Reveal, Shield)
        (state.zones || []).forEach((zone) => {
            const meta = (ZONE_TYPE_META && ZONE_TYPE_META[zone.type]) || { label: zone.type, color: '#6366F1', icon: '📥' };
            const seatCol = zone.ownerSeat ? SEAT_COLORS[(zone.ownerSeat - 1) % SEAT_COLORS.length] : null;
            const accent = zone.color || seatCol || meta.color;
            const isSelected = ui.selectedZoneId === zone.id;
            const zEl = document.createElement('div');

            zEl.className = `sbx-obj rounded-xl border-2 border-dashed flex flex-col justify-between p-2 transition ${isSelected ? 'is-selected' : ''}`;
            zEl.dataset.zoneId = zone.id;
            zEl.style.left = `${zone.x || 0}px`;
            zEl.style.top = `${zone.y || 0}px`;
            zEl.style.width = `${zone.width || 620}px`;
            zEl.style.height = `${zone.height || 220}px`;
            zEl.style.zIndex = '220';
            zEl.style.borderColor = isSelected ? '#38BDF8' : `${accent}99`;
            zEl.style.backgroundColor = `${accent}14`;

            const slots = Math.max(1, Number(zone.slots) || 1);
            const splayDir = zone.splayDirection || 'NONE';
            const arrowMap = { UP: '↑', DOWN: '↓', LEFT: '←', RIGHT: '→' };

            let bodyHtml = '';
            if (zone.type === 'DISCARD') {
                bodyHtml = `<div class="flex-1 border border-dashed rounded-lg flex items-center justify-center text-[11px] font-bold opacity-60" style="border-color:${accent}66; color:${accent}">Drop or Discard Cards Here</div>`;
            } else if (zone.type === 'SPLAY_ZONE' || splayDir !== 'NONE') {
                bodyHtml = `<div class="flex-1 border border-dashed rounded-lg flex items-center justify-center text-[11px] font-bold opacity-70" style="border-color:${accent}66; color:${accent}">Splay ${arrowMap[splayDir] || '↓'} (${Math.round(zone.splayOffset || 36)}px offset)</div>`;
            } else {
                let slotsHtml = '';
                for (let i = 0; i < slots; i++) {
                    slotsHtml += `<div class="flex-1 h-full border border-dashed rounded-lg flex items-center justify-center text-[10px] font-semibold opacity-55" style="border-color:${accent}55; color:${accent}">Slot ${i + 1}</div>`;
                }
                bodyHtml = `<div class="flex-1 flex gap-2 mt-1 pointer-events-none">${slotsHtml}</div>`;
            }

            const seatBadge = zone.ownerSeat
                ? `<span class="px-1.5 py-0.5 rounded text-[9px] font-black text-white" style="background:${seatCol}">P${zone.ownerSeat}</span>`
                : (zone.type === 'GROUP_AREA' ? '<span class="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-bold">Shared</span>' : '');

            const revealBtn = zone.type === 'SECRET_REVEAL'
                ? `<button type="button" data-zone-reveal="${escapeHtml(zone.id)}" class="pointer-events-auto px-2 py-0.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-extrabold shadow">👁 Reveal All</button>`
                : '';

            const isShieldedFromViewer = zone.type === 'PRIVATE_SHIELD'
                && state.mode === 'PLAY'
                && !ui.godMode
                && zone.ownerSeat !== null
                && Number(zone.ownerSeat) !== Number(ui.activeViewerSeat);

            zEl.innerHTML = `
                <div class="flex items-center justify-between px-1 gap-2 pointer-events-none">
                    <div class="flex items-center gap-1.5 min-w-0">
                        <span class="text-[11px] font-bold uppercase tracking-wider truncate" style="color:${accent}">${meta.icon} ${escapeHtml(zone.name || meta.label)}</span>
                        ${seatBadge}
                    </div>
                    <div class="flex items-center gap-1.5 flex-shrink-0">
                        ${revealBtn}
                        <span class="text-[10px] opacity-75" style="color:${accent}">${zone.autoReplenish ? (zone.autoSlide ? 'Slide + Replenish' : 'Auto-Replenish') : meta.label}</span>
                    </div>
                </div>
                ${bodyHtml}
                ${isShieldedFromViewer ? `<div class="absolute inset-0 rounded-xl bg-slate-950/90 backdrop-blur-sm border-2 flex flex-col items-center justify-center pointer-events-none z-10" style="border-color:${accent}"><span class="text-lg">🛡</span><span class="text-xs font-extrabold text-slate-200 mt-1">P${zone.ownerSeat} Private Shield</span><span class="text-[10px] text-slate-400">Hidden from other players</span></div>` : ''}
            `;

            const revEl = zEl.querySelector('[data-zone-reveal]');
            if (revEl) {
                revEl.addEventListener('pointerdown', (e) => e.stopPropagation());
                revEl.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (handlers.onZoneReveal) handlers.onZoneReveal(zone.id);
                });
            }

            if (state.mode === 'SETUP') {
                zEl.style.cursor = zone.isLocked ? 'default' : 'move';
                zEl.addEventListener('pointerdown', (e) => handlers.onZonePointerDown(e, zone));
            }
            zEl.addEventListener('contextmenu', (e) => handlers.onZoneContextMenu(e, zone));
            zoneLayerEl.appendChild(zEl);
        });
    }

    window.SandboxBoardLayer = { renderBoardsAndZones };
})();
