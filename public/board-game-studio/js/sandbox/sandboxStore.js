/**
 * Sandbox Client State Store + 5-Step Undo/Redo History Ring (spec §5.2, §5.3, §5.4).
 */
(function () {
    'use strict';

    const { cloneDeep, uid, clampZ, nextZInTier, SEAT_COLORS, playSound } = window.SandboxSchema;
    const MAX_HISTORY = 30;

    function createStore(bootstrap) {
        const init = cloneDeep(bootstrap.initialState || {});
        const rawBoardObjects = init.boardObjects && typeof init.boardObjects === 'object' && !Array.isArray(init.boardObjects)
            ? init.boardObjects
            : {};
        const state = {
            sandboxId: bootstrap.sandboxId,
            projectId: bootstrap.projectId,
            name: bootstrap.sandboxName || init.name || 'Sandbox',
            mode: init.mode === 'PLAY' ? 'PLAY' : 'SETUP',
            turnState: init.turnState || {
                activeSeat: 1,
                roundNumber: 1,
                currentPhase: 'Draw',
                phases: ['Draw', 'Action Phase', 'Market Buy', 'Cleanup']
            },
            seats: Array.isArray(init.seats) && init.seats.length > 0 ? init.seats : [
                { seatIndex: 1, color: SEAT_COLORS[0], assignedUserId: null, playerName: 'Player 1', handCardIds: [], resources: { Money: 10, VP: 0 } }
            ],
            boardObjects: rawBoardObjects,
            zones: Array.isArray(init.zones) ? init.zones : [],
            notes: Array.isArray(init.notes) ? init.notes : [],
            scenarios: Array.isArray(init.scenarios) ? init.scenarios : [],
            eventLog: Array.isArray(init.eventLog) ? init.eventLog : []
        };

        state.seats.forEach((s) => {
            if (!s.resources || typeof s.resources !== 'object' || Object.keys(s.resources).length === 0) {
                s.resources = { Money: 10, VP: 0 };
            }
            if (!Array.isArray(s.handCardIds)) s.handCardIds = [];
        });

        const ui = {
            activeViewerSeat: bootstrap.assignedSeat ? Number(bootstrap.assignedSeat) : 1,
            godMode: false,
            selectedIds: [],
            selectedZoneId: null,
            hoveredId: null,
            hoveredHandCardId: null,
            snapPointToolBoardId: null,
            tuckHighlightParentId: null,
            rulerActive: false,
            playModeAllowDelete: false,
            saveStatus: bootstrap.isMultiplayerActive ? 'Synced to room' : 'Saved',
            hasStartingSnapshot: Boolean(bootstrap.hasStartingSnapshot),
            liveRoomCode: bootstrap.roomCode || null,
            hostUserId: bootstrap.hostUserId ? Number(bootstrap.hostUserId) : null,
            isMultiplayerActive: Boolean(bootstrap.isMultiplayerActive),
            roomMembers: [],
            roomStatus: null,
            remoteCursors: {},
            remotePings: []
        };

        const undoStack = [];
        const redoStack = [];
        const listeners = new Set();
        let saveTimer = null;
        let localMutationSeq = 0;
        let activeDragObjectId = null;
        let commitInFlightCount = 0;

        function snapshotCore() {
            return cloneDeep({
                mode: state.mode,
                turnState: state.turnState,
                seats: state.seats,
                boardObjects: state.boardObjects,
                zones: state.zones,
                notes: state.notes
            });
        }

        function applyCore(snap) {
            state.mode = snap.mode;
            state.turnState = snap.turnState;
            state.seats = snap.seats;
            state.boardObjects = (snap.boardObjects && typeof snap.boardObjects === 'object' && !Array.isArray(snap.boardObjects))
                ? snap.boardObjects
                : {};
            state.zones = snap.zones;
            state.notes = snap.notes;
        }

        function pushHistory() {
            undoStack.push(snapshotCore());
            if (undoStack.length > MAX_HISTORY) undoStack.shift();
            redoStack.length = 0;
        }

        function logEvent(text, type = 'ACTION') {
            const seat = state.seats.find((s) => s.seatIndex === ui.activeViewerSeat) || state.seats[0];
            state.eventLog.push({ id: uid('evt'), type, author: ui.godMode ? 'God Mode' : (seat ? seat.playerName : (bootstrap.currentUserName || 'Player')), seatColor: seat ? seat.color : '#38BDF8', text: String(text).slice(0, 480), ts: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) });
            if (state.eventLog.length > 150) state.eventLog.shift();
        }

        function notify(skipAutoSave) {
            listeners.forEach((fn) => fn(state, ui));
            if (!skipAutoSave) {
                localMutationSeq += 1;
                ui.saveStatus = ui.isMultiplayerActive ? 'Syncing...' : 'Saving...';
                listeners.forEach((fn) => fn(state, ui));
                if (saveTimer) clearTimeout(saveTimer);
                saveTimer = setTimeout(persistToServer, ui.isMultiplayerActive ? 180 : 650);
            }
        }

        let lastPersistedJson = null;

        async function persistToServer() {
            saveTimer = null;
            const seqAtStart = localMutationSeq;
            try {
                const payload = window.SandboxSchema.serializeForSave(state);
                const jsonStr = JSON.stringify(payload);
                lastPersistedJson = jsonStr;

                if (ui.isMultiplayerActive && window.SandboxMultiplayer) {
                    commitInFlightCount++;
                    let ok = false;
                    try {
                        ok = await window.SandboxMultiplayer.broadcastFullState(payload, seqAtStart);
                    } finally {
                        commitInFlightCount = Math.max(0, commitInFlightCount - 1);
                    }
                    ui.saveStatus = ok ? 'Synced to room' : 'Room sync error';
                    listeners.forEach((fn) => fn(state, ui));
                    return;
                }

                const fd = new FormData();
                fd.append('action', 'save_sandbox_state');
                fd.append('sandbox_id', String(bootstrap.sandboxId));
                fd.append('csrf_token', bootstrap.csrfToken);
                fd.append('state', jsonStr);
                const res = await fetch('api.php', { method: 'POST', body: fd });
                const data = await res.json();
                if (data && data.success) {
                    ui.saveStatus = 'All changes saved';
                } else {
                    console.error('[SandboxStore] Save error:', data && data.error ? data.error : data);
                    ui.saveStatus = (data && data.error) ? `Save error: ${data.error}` : 'Save error';
                }
            } catch (err) {
                console.error('[SandboxStore] Network/parse error during save:', err);
                ui.saveStatus = ui.isMultiplayerActive ? 'Room sync error' : 'Save error';
            }
            listeners.forEach((fn) => fn(state, ui));
        }

        function flushPendingSave() {
            const hadPendingTimer = saveTimer !== null;
            if (saveTimer) {
                clearTimeout(saveTimer);
                saveTimer = null;
            }
            try {
                const payload = window.SandboxSchema.serializeForSave(state);
                const jsonStr = JSON.stringify(payload);
                if (ui.isMultiplayerActive) {
                    if ((hadPendingTimer || commitInFlightCount > 0) && jsonStr !== lastPersistedJson && navigator.sendBeacon) {
                        const commitFd = new FormData();
                        commitFd.append('action', 'sync_sandbox_room');
                        commitFd.append('sandbox_id', String(bootstrap.sandboxId));
                        commitFd.append('csrf_token', bootstrap.csrfToken);
                        commitFd.append('payload', JSON.stringify({
                            subAction: 'COMMIT_STATE',
                            viewerSeat: ui.activeViewerSeat,
                            godMode: ui.godMode,
                            state: jsonStr
                        }));
                        navigator.sendBeacon('api.php', commitFd);
                    }
                    if (navigator.sendBeacon) {
                        const leaveFd = new FormData();
                        leaveFd.append('action', 'sync_sandbox_room');
                        leaveFd.append('sandbox_id', String(bootstrap.sandboxId));
                        leaveFd.append('csrf_token', bootstrap.csrfToken);
                        leaveFd.append('payload', JSON.stringify({ subAction: 'LEAVE_ROOM' }));
                        navigator.sendBeacon('api.php', leaveFd);
                    }
                    lastPersistedJson = jsonStr;
                    return;
                }

                if (jsonStr === lastPersistedJson) return;
                lastPersistedJson = jsonStr;
                const fd = new FormData();
                fd.append('action', 'save_sandbox_state');
                fd.append('sandbox_id', String(bootstrap.sandboxId));
                fd.append('csrf_token', bootstrap.csrfToken);
                fd.append('state', jsonStr);
                if (navigator.sendBeacon) {
                    navigator.sendBeacon('api.php', fd);
                } else {
                    fetch('api.php', { method: 'POST', body: fd, keepalive: true }).catch(() => {});
                }
            } catch (_) {}
        }

        window.addEventListener('pagehide', flushPendingSave);
        window.addEventListener('beforeunload', flushPendingSave);

        function replenishMarketRivers() {
            let changed = false;
            (state.zones || []).forEach((zone) => {
                if (zone.type !== 'MARKET_RIVER') return;
                const slots = Math.max(1, Number(zone.slots) || 4);
                const slotW = zone.width / slots;

                if (zone.autoSlide) {
                    const inZone = Object.values(state.boardObjects).filter((o) => {
                        if (!o || o.type !== 'CARD' || o.ownerSeat !== null || o.parentId) return false;
                        const ocx = (o.x || 0) + (o.width || 140) / 2;
                        const ocy = (o.y || 0) + (o.height || 200) / 2;
                        return ocx >= zone.x && ocx <= zone.x + zone.width && ocy >= zone.y && ocy <= zone.y + zone.height;
                    }).sort((a, b) => (a.x || 0) - (b.x || 0));

                    inZone.slice(0, slots).forEach((card, idx) => {
                        const targetX = Math.round(zone.x + idx * slotW + (slotW - (card.width || 140)) / 2);
                        const targetY = Math.round(zone.y + (zone.height - (card.height || 200)) / 2);
                        if (Math.abs((card.x || 0) - targetX) > 2 || Math.abs((card.y || 0) - targetY) > 2) {
                            card.x = targetX;
                            card.y = targetY;
                            changed = true;
                        }
                    });
                }

                if (!zone.autoReplenish || !zone.sourceDeckId) return;
                const deck = state.boardObjects[zone.sourceDeckId];
                if (!deck || deck.type !== 'DECK' || !Array.isArray(deck.cardIds) || !deck.cardIds.length) return;
                for (let s = 0; s < slots && deck.cardIds.length > 0; s++) {
                    const slotMinX = zone.x + s * slotW;
                    const slotMaxX = slotMinX + slotW;
                    const occupied = Object.values(state.boardObjects).some((o) => o && o.type === 'CARD' && o.ownerSeat === null && !o.parentId && (o.x + (o.width || 140) / 2) >= slotMinX && (o.x + (o.width || 140) / 2) <= slotMaxX && (o.y + (o.height || 200) / 2) >= zone.y && (o.y + (o.height || 200) / 2) <= zone.y + zone.height);
                    if (!occupied) {
                        const card = state.boardObjects[deck.cardIds.shift()];
                        if (card) {
                            card.ownerSeat = null; card.parentId = null; card.faceUp = !zone.faceDownByDefault; card.isTapped = false;
                            card.x = Math.round(slotMinX + (slotW - (card.width || 140)) / 2);
                            card.y = Math.round(zone.y + (zone.height - (card.height || 200)) / 2);
                            card.zIndex = nextZInTier(state.boardObjects, 'CARD');
                            logEvent(`Market "${zone.name || 'Market'}" replenished "${card.name || 'Card'}".`);
                            changed = true;
                        }
                    }
                }
            });
            return changed;
        }

        return {
            getState: () => state,
            getUI: () => ui,
            subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
            notify,
            pushHistory,
            logEvent: (txt, type) => { logEvent(txt, type); notify(); },
            undo() { if (!undoStack.length) return; redoStack.push(snapshotCore()); applyCore(undoStack.pop()); logEvent('Undid last action.'); notify(); },
            redo() { if (!redoStack.length) return; undoStack.push(snapshotCore()); applyCore(redoStack.pop()); logEvent('Redid action.'); notify(); },
            canUndo: () => undoStack.length > 0,
            canRedo: () => redoStack.length > 0,
            getLocalMutationSeq: () => localMutationSeq,
            bumpLocalMutationSeq() { localMutationSeq++; },
            setActiveDragObjectId(id) { activeDragObjectId = id || null; },
            getActiveDragObjectId: () => activeDragObjectId,
            hasPendingLocalSave: () => saveTimer !== null || commitInFlightCount > 0,
            clearPendingSaveTimer() { if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; } },
            applyRemoteCore(remoteState) {
                if (!remoteState) return;
                state.mode = remoteState.mode || state.mode;
                state.turnState = remoteState.turnState || state.turnState;
                state.seats = remoteState.seats || state.seats;
                state.boardObjects = (remoteState.boardObjects && typeof remoteState.boardObjects === 'object' && !Array.isArray(remoteState.boardObjects))
                    ? remoteState.boardObjects
                    : state.boardObjects;
                state.zones = remoteState.zones || state.zones;
                state.notes = remoteState.notes || state.notes;
                if (Array.isArray(remoteState.eventLog)) state.eventLog = remoteState.eventLog;
                notify(true);
            },
            setMode(mode) {
                if (ui.isMultiplayerActive && mode !== 'PLAY') {
                    return;
                }
                pushHistory();
                state.mode = mode === 'PLAY' ? 'PLAY' : 'SETUP';
                ui.snapPointToolBoardId = null;
                logEvent(`Switched to ${state.mode === 'PLAY' ? 'Play Mode' : 'Setup Mode'}.`);
                notify();
            },
            setViewerSeat(seatIdx, godMode = false) { ui.godMode = Boolean(godMode); if (!godMode && seatIdx) ui.activeViewerSeat = Number(seatIdx); notify(true); },
            setSelected(ids) { ui.selectedIds = Array.isArray(ids) ? ids : []; if (ui.selectedIds.length > 0) ui.selectedZoneId = null; notify(true); },
            setSelectedZone(zoneId) { ui.selectedZoneId = zoneId || null; if (zoneId) ui.selectedIds = []; notify(true); },
            setHovered(id) { ui.hoveredId = id || null; },
            setHoveredHandCard(id) { ui.hoveredHandCardId = id || null; },
            spawnObject(objSpec) {
                pushHistory();
                const id = objSpec.id || uid('inst_' + (objSpec.type || 'obj').toLowerCase());
                const type = objSpec.type || 'TOKEN';
                const obj = Object.assign({ id, type, x: Math.round(objSpec.x || 0), y: Math.round(objSpec.y || 0), width: objSpec.width || 100, height: objSpec.height || 100, rotation: 0, isLocked: type === 'BOARD' ? Boolean(objSpec.isLocked) : false, zIndex: nextZInTier(state.boardObjects, type) }, objSpec, { id });
                if (type === 'TOKEN' && obj.faceUp === undefined) obj.faceUp = true;
                if (type === 'TOKEN' && obj.count === undefined) obj.count = 1;
                if (type === 'BAG' && !Array.isArray(obj.itemIds)) obj.itemIds = [];
                obj.zIndex = clampZ(type, obj.zIndex);
                state.boardObjects[id] = obj;
                ui.selectedIds = [id];
                ui.selectedZoneId = null;
                logEvent(`Spawned ${obj.name || obj.type}.`);
                notify();
                return obj;
            },
            spawnCardBatchAsDeck(batch, x, y) {
                pushHistory();
                let spawnX = Math.round(x);
                let spawnY = Math.round(y);
                while (Object.values(state.boardObjects).some((o) => o && o.type === 'DECK' && Math.hypot((o.x || 0) - spawnX, (o.y || 0) - spawnY) < 16)) {
                    spawnX += 32;
                    spawnY += 24;
                }
                const deckId = uid('inst_deck');
                const cardIds = (batch.cards || []).map((c, idx) => {
                    const cid = uid('inst_card');
                    state.boardObjects[cid] = {
                        id: cid, type: 'CARD', cardAssetId: c.cardAssetId || `c_${idx + 1}`,
                        templateId: c.templateId || batch.templateId || null,
                        canvasJson: c.canvasJson || batch.canvasJson || null, rowData: c.rowData || null,
                        name: c.name || `${batch.name} #${idx + 1}`,
                        frontImageUrl: c.frontImageUrl || null, backImageUrl: batch.backImageUrl || null,
                        metadata: c.metadata || {}, x: spawnX, y: spawnY,
                        width: batch.width || 140, height: batch.height || 200, zIndex: 310,
                        rotation: 0, isTapped: false, faceUp: false, ownerSeat: null,
                        parentId: null, tuckedChildren: [], peekingUserIds: [], isLocked: false,
                        sourceDeckId: deckId
                    };
                    return cid;
                });
                state.boardObjects[deckId] = {
                    id: deckId, type: 'DECK', name: batch.name || 'Deck',
                    x: spawnX, y: spawnY, width: batch.width || 140, height: batch.height || 200,
                    zIndex: nextZInTier(state.boardObjects, 'DECK'), rotation: 0, isLocked: false,
                    faceUp: false, backImageUrl: batch.backImageUrl || null,
                    cardIds, autoShuffleOnReset: true, linkedDiscardId: null
                };
                ui.selectedIds = [deckId];
                ui.selectedZoneId = null;
                logEvent(`Imported deck "${batch.name}" (${cardIds.length} cards).`);
                notify();
            },
            spawnZone(zoneSpec) {
                pushHistory();
                const z = Object.assign({
                    id: uid('zone'), type: 'MARKET_RIVER', name: 'Market River',
                    x: 200, y: -150, width: 620, height: 220, sourceDeckId: null, slots: 4,
                    autoReplenish: false, autoSlide: false, ownerSeat: null,
                    splayDirection: 'NONE', splayOffset: 36, faceDownByDefault: false, color: null, isLocked: false
                }, zoneSpec);
                state.zones.push(z);
                ui.selectedZoneId = z.id;
                ui.selectedIds = [];
                replenishMarketRivers();
                logEvent(`Placed zone "${z.name}".`);
                notify();
                return z;
            },
            deleteObjects(ids) {
                if (!ids || !ids.length) return;
                pushHistory();
                ids.forEach((id) => {
                    const obj = state.boardObjects[id];
                    if (!obj) return;
                    if (obj.type === 'CARD') {
                        window.SandboxTuckingEngine.detachFromParent(state.boardObjects, id);
                        (obj.tuckedChildren || []).forEach((tc) => {
                            if (state.boardObjects[tc.cardId]) state.boardObjects[tc.cardId].parentId = null;
                        });
                        // Detach any tokens sitting on this card
                        Object.values(state.boardObjects).forEach((o) => {
                            if (o && o.type === 'TOKEN' && o.parentId === id) {
                                o.parentId = null; delete o.offsetX; delete o.offsetY;
                            }
                        });
                    }
                    delete state.boardObjects[id];
                    state.seats.forEach((s) => { s.handCardIds = (s.handCardIds || []).filter((cid) => cid !== id); });
                    Object.values(state.boardObjects).forEach((o) => {
                        if (o && o.type === 'DECK' && Array.isArray(o.cardIds)) o.cardIds = o.cardIds.filter((cid) => cid !== id);
                        if (o && o.type === 'BAG' && Array.isArray(o.itemIds)) o.itemIds = o.itemIds.filter((iid) => iid !== id);
                    });
                });
                ui.selectedIds = [];
                replenishMarketRivers();
                notify();
            },
            toggleLock(ids) {
                const targetIds = ids && ids.length ? ids : ui.selectedIds;
                if (!targetIds.length) return;
                pushHistory();
                targetIds.forEach((id) => { if (state.boardObjects[id]) state.boardObjects[id].isLocked = !state.boardObjects[id].isLocked; });
                notify();
            },
            flipCards(ids) {
                const targetIds = ids && ids.length ? ids : (ui.hoveredId ? [ui.hoveredId] : ui.selectedIds);
                if (!targetIds.length) return;
                pushHistory();
                targetIds.forEach((id) => {
                    const o = state.boardObjects[id];
                    if (o && (o.type === 'CARD' || o.type === 'DECK' || o.type === 'TOKEN')) {
                        o.faceUp = o.faceUp === false ? true : !o.faceUp;
                    }
                });
                playSound('flip');
                logEvent(`Flipped ${targetIds.length} component(s).`);
                notify();
            },
            tapCards(ids) {
                const targetIds = ids && ids.length ? ids : (ui.hoveredId ? [ui.hoveredId] : ui.selectedIds);
                if (!targetIds.length) return;
                pushHistory();
                targetIds.forEach((id) => {
                    const o = state.boardObjects[id];
                    if (o && o.type === 'CARD') { o.isTapped = !o.isTapped; o.rotation = o.isTapped ? 90 : 0; }
                });
                playSound('tap');
                notify();
            },
            readyAllPlayerCards(seatIndex) {
                pushHistory();
                let count = 0;
                Object.values(state.boardObjects).forEach((o) => {
                    if (o && o.type === 'CARD' && o.isTapped && (o.ownerSeat === null || o.ownerSeat === seatIndex)) {
                        o.isTapped = false; o.rotation = 0; count++;
                    }
                });
                playSound('tap');
                logEvent(`Readied ${count} tapped card(s).`);
                notify();
            },
            rotateObjects(ids, deltaDeg) {
                const targetIds = ids && ids.length ? ids : (ui.hoveredId ? [ui.hoveredId] : ui.selectedIds);
                if (!targetIds.length) return;
                pushHistory();
                targetIds.forEach((id) => {
                    const o = state.boardObjects[id];
                    if (o && !o.isLocked) o.rotation = (((o.rotation || 0) + deltaDeg) % 360 + 360) % 360;
                });
                notify();
            },
            togglePeekCard(cardId) {
                const card = state.boardObjects[cardId];
                if (!card || card.type !== 'CARD') return;
                if (!Array.isArray(card.peekingUserIds)) card.peekingUserIds = [];
                const uidNum = Number(bootstrap.currentUserId) || 1;
                const idx = card.peekingUserIds.indexOf(uidNum);
                if (idx >= 0) card.peekingUserIds.splice(idx, 1);
                else { card.peekingUserIds.push(uidNum); logEvent('Peeked privately at a face-down card.'); }
                notify();
            },
            shuffleDeck(deckId) {
                const deck = state.boardObjects[deckId];
                if (!deck || deck.type !== 'DECK' || !Array.isArray(deck.cardIds)) return;
                pushHistory();
                for (let i = deck.cardIds.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [deck.cardIds[i], deck.cardIds[j]] = [deck.cardIds[j], deck.cardIds[i]];
                }
                playSound('shuffle');
                logEvent(`Shuffled "${deck.name || 'Deck'}" (${deck.cardIds.length} cards).`);
                notify();
            },
            drawCards(deckId, count, targetSeatIndex) {
                const deck = state.boardObjects[deckId];
                if (!deck || deck.type !== 'DECK' || !Array.isArray(deck.cardIds)) return;
                const seat = state.seats.find((s) => s.seatIndex === (targetSeatIndex || ui.activeViewerSeat || 1)) || state.seats[0];
                if (!seat) return;
                pushHistory();
                const n = Math.min(Math.max(1, Number(count) || 1), deck.cardIds.length);
                for (let i = 0; i < n; i++) {
                    const cardId = deck.cardIds.shift();
                    const card = state.boardObjects[cardId];
                    if (card) {
                        card.ownerSeat = seat.seatIndex; card.parentId = null; card.isTapped = false; card.faceUp = true;
                        card.sourceDeckId = deck.id;
                        if (!seat.handCardIds.includes(cardId)) seat.handCardIds.push(cardId);
                    }
                }
                playSound('flip');
                logEvent(`${seat.playerName} drew ${n} card(s) from "${deck.name || 'Deck'}".`);
                replenishMarketRivers();
                notify();
            },
            playCardFromHand(cardId, worldX, worldY, faceUp = true) {
                const card = state.boardObjects[cardId];
                if (!card) return;
                pushHistory();
                state.seats.forEach((s) => { s.handCardIds = (s.handCardIds || []).filter((id) => id !== cardId); });
                card.ownerSeat = null; card.faceUp = Boolean(faceUp); card.isTapped = false; card.rotation = 0;
                const snapped = window.SandboxSnapEngine.computeSnap(state, card, worldX, worldY);
                card.x = snapped.x; card.y = snapped.y;
                if (Number.isFinite(snapped.snapRotation)) card.rotation = snapped.snapRotation;
                card.zIndex = nextZInTier(state.boardObjects, 'CARD');
                playSound('flip');
                logEvent(`Played "${faceUp ? (card.name || 'Card') : 'a face-down card'}" to the table.`);
                notify();
            },
            playCardToTarget(cardId, targetKind = 'PLAYER', faceUp = true) {
                const card = state.boardObjects[cardId];
                if (!card) return;
                const seatIdx = ui.activeViewerSeat || 1;
                const seat = state.seats.find((s) => s.seatIndex === seatIdx) || state.seats[0];
                pushHistory();
                state.seats.forEach((s) => { s.handCardIds = (s.handCardIds || []).filter((id) => id !== cardId); });
                card.ownerSeat = null; card.isTapped = false; card.rotation = 0;

                let destZone = null;
                if (targetKind === 'PLAYER') {
                    destZone = (state.zones || []).find((z) => z.ownerSeat === seatIdx && ['PLAYER_AREA', 'SPLAY_ZONE', 'SNAP_ZONE', 'PRIVATE_SHIELD'].includes(z.type))
                        || (state.zones || []).find((z) => z.ownerSeat === seatIdx);
                } else {
                    destZone = (state.zones || []).find((z) => z.ownerSeat === null && ['GROUP_AREA', 'SECRET_REVEAL', 'SPLAY_ZONE', 'SNAP_ZONE'].includes(z.type));
                }

                if (destZone) {
                    const pos = window.SandboxSnapEngine.findNextOpenZoneSlot(state, destZone, card);
                    card.x = pos.x;
                    card.y = pos.y;
                    card.faceUp = destZone.faceDownByDefault ? false : Boolean(faceUp);
                    card.zIndex = nextZInTier(state.boardObjects, 'CARD');
                    playSound('flip');
                    logEvent(`${seat ? seat.playerName : 'Player'} played "${card.faceUp ? (card.name || 'Card') : 'a face-down card'}" to "${destZone.name}".`);
                    notify();
                    return;
                }

                // Fallback: look for seat-owned or shared radial snap points
                const boards = Object.values(state.boardObjects || {}).filter((o) => o && o.type === 'BOARD');
                for (let i = 0; i < boards.length; i++) {
                    const b = boards[i];
                    const pts = Array.isArray(b.snapPoints) ? b.snapPoints : [];
                    const matchingPt = pts.find((pt) => targetKind === 'PLAYER' ? pt.ownerSeat === seatIdx : !pt.ownerSeat);
                    if (matchingPt) {
                        card.x = Math.round((b.x || 0) + (matchingPt.x || 0) - (card.width || 140) / 2);
                        card.y = Math.round((b.y || 0) + (matchingPt.y || 0) - (card.height || 200) / 2);
                        if (Number.isFinite(matchingPt.rotation)) card.rotation = matchingPt.rotation;
                        card.faceUp = Boolean(faceUp);
                        card.zIndex = nextZInTier(state.boardObjects, 'CARD');
                        playSound('flip');
                        logEvent(`${seat ? seat.playerName : 'Player'} played "${card.faceUp ? (card.name || 'Card') : 'a face-down card'}" to snap point.`);
                        notify();
                        return;
                    }
                }

                // Final graceful fallback: neat offset per seat or center
                const fallbackX = targetKind === 'PLAYER' ? (120 + (seatIdx - 1) * 165) : 140;
                const fallbackY = targetKind === 'PLAYER' ? 360 : 120;
                card.x = fallbackX;
                card.y = fallbackY;
                card.faceUp = Boolean(faceUp);
                card.zIndex = nextZInTier(state.boardObjects, 'CARD');
                playSound('flip');
                logEvent(`${seat ? seat.playerName : 'Player'} played "${card.faceUp ? (card.name || 'Card') : 'a face-down card'}" to ${targetKind === 'PLAYER' ? 'player area' : 'group area'}.`);
                notify();
            },
            discardCards(ids) {
                const targetIds = (Array.isArray(ids) && ids.length ? ids : ui.selectedIds).filter((id) => state.boardObjects[id] && state.boardObjects[id].type === 'CARD');
                if (!targetIds.length) return;
                pushHistory();
                targetIds.forEach((cid) => {
                    const card = state.boardObjects[cid];
                    if (!card) return;
                    window.SandboxTuckingEngine.detachFromParent(state.boardObjects, cid);
                    state.seats.forEach((s) => { s.handCardIds = (s.handCardIds || []).filter((id) => id !== cid); });
                    card.ownerSeat = null; card.isTapped = false; card.rotation = 0;

                    const srcDeck = card.sourceDeckId ? state.boardObjects[card.sourceDeckId] : null;
                    const linkedId = srcDeck ? srcDeck.linkedDiscardId : null;
                    if (linkedId && state.boardObjects[linkedId] && state.boardObjects[linkedId].type === 'DECK') {
                        const dDeck = state.boardObjects[linkedId];
                        card.faceUp = Boolean(dDeck.faceUp);
                        if (!dDeck.cardIds.includes(cid)) dDeck.cardIds.unshift(cid);
                        return;
                    }
                    const discardZone = (linkedId && (state.zones || []).find((z) => z.id === linkedId))
                        || (state.zones || []).find((z) => z.type === 'DISCARD');
                    if (discardZone) {
                        card.faceUp = !discardZone.faceDownByDefault;
                        card.x = Math.round(discardZone.x + (discardZone.width - (card.width || 140)) / 2);
                        card.y = Math.round(discardZone.y + (discardZone.height - (card.height || 200)) / 2);
                    } else {
                        card.faceUp = true;
                        card.x = 520; card.y = 120;
                    }
                    card.zIndex = nextZInTier(state.boardObjects, 'CARD');
                });
                playSound('flip');
                logEvent(`Discarded ${targetIds.length} card(s).`);
                replenishMarketRivers();
                notify();
            },
            reorderHandCard(seatIdx, draggedCardId, targetCardId) {
                const seat = state.seats.find((s) => s.seatIndex === seatIdx);
                if (!seat || !Array.isArray(seat.handCardIds) || draggedCardId === targetCardId) return;
                const fromIdx = seat.handCardIds.indexOf(draggedCardId);
                const toIdx = seat.handCardIds.indexOf(targetCardId);
                if (fromIdx < 0 || toIdx < 0) return;
                pushHistory();
                seat.handCardIds.splice(fromIdx, 1);
                seat.handCardIds.splice(toIdx, 0, draggedCardId);
                notify();
            },
            sortHand(seatIdx) {
                const seat = state.seats.find((s) => s.seatIndex === seatIdx);
                if (!seat || !Array.isArray(seat.handCardIds) || seat.handCardIds.length < 2) return;
                pushHistory();
                seat.handCardIds.sort((a, b) => {
                    const ca = state.boardObjects[a];
                    const cb = state.boardObjects[b];
                    return String((ca && ca.name) || '').localeCompare(String((cb && cb.name) || ''));
                });
                notify();
            },
            passHand(fromSeatIdx, direction = 1) {
                if (state.seats.length < 2) return;
                const curIdx = state.seats.findIndex((s) => s.seatIndex === fromSeatIdx);
                if (curIdx < 0) return;
                const toIdx = (curIdx + (direction >= 0 ? 1 : -1) + state.seats.length) % state.seats.length;
                const fromSeat = state.seats[curIdx];
                const toSeat = state.seats[toIdx];
                if (!fromSeat.handCardIds.length) return;
                pushHistory();
                const moved = fromSeat.handCardIds.splice(0, fromSeat.handCardIds.length);
                moved.forEach((cid) => {
                    if (state.boardObjects[cid]) state.boardObjects[cid].ownerSeat = toSeat.seatIndex;
                    if (!toSeat.handCardIds.includes(cid)) toSeat.handCardIds.push(cid);
                });
                playSound('shuffle');
                logEvent(`${fromSeat.playerName} passed hand (${moved.length} cards) to ${toSeat.playerName}.`);
                notify();
            },
            passAllHands(direction = 1) {
                if (state.seats.length < 2) return;
                pushHistory();
                const snapshots = state.seats.map((s) => (s.handCardIds || []).slice());
                const n = state.seats.length;
                for (let i = 0; i < n; i++) {
                    const targetIdx = (i + (direction >= 0 ? 1 : -1) + n) % n;
                    const targetSeat = state.seats[targetIdx];
                    targetSeat.handCardIds = snapshots[i].slice();
                    targetSeat.handCardIds.forEach((cid) => {
                        if (state.boardObjects[cid]) state.boardObjects[cid].ownerSeat = targetSeat.seatIndex;
                    });
                }
                playSound('shuffle');
                logEvent(`All players passed hands ${direction >= 0 ? 'clockwise' : 'counter-clockwise'}.`);
                notify();
            },
            dealToAllSeats(deckId, count = 1, faceUp = true) {
                const deck = state.boardObjects[deckId];
                if (!deck || deck.type !== 'DECK' || !Array.isArray(deck.cardIds) || !state.seats.length) return;
                const nPerSeat = Math.max(1, Math.round(Number(count) || 1));
                pushHistory();
                let dealtTotal = 0;
                for (let r = 0; r < nPerSeat; r++) {
                    for (let sIdx = 0; sIdx < state.seats.length; sIdx++) {
                        if (!deck.cardIds.length) break;
                        const seat = state.seats[sIdx];
                        const cid = deck.cardIds.shift();
                        const card = state.boardObjects[cid];
                        if (card) {
                            card.ownerSeat = seat.seatIndex; card.parentId = null; card.isTapped = false;
                            card.faceUp = Boolean(faceUp); card.sourceDeckId = deck.id;
                            if (!seat.handCardIds.includes(cid)) seat.handCardIds.push(cid);
                            dealtTotal++;
                        }
                    }
                }
                playSound('flip');
                logEvent(`Dealt ${dealtTotal} card(s) from "${deck.name || 'Deck'}" across ${state.seats.length} seats.`);
                replenishMarketRivers();
                notify();
            },
            putCardOnDeck(deckId, cardId, position = 'TOP') {
                const deck = state.boardObjects[deckId];
                const card = state.boardObjects[cardId];
                if (!deck || deck.type !== 'DECK' || !card || card.type !== 'CARD') return;
                pushHistory();
                window.SandboxTuckingEngine.detachFromParent(state.boardObjects, cardId);
                state.seats.forEach((s) => { s.handCardIds = (s.handCardIds || []).filter((id) => id !== cardId); });
                card.ownerSeat = null; card.faceUp = false;
                if (!Array.isArray(deck.cardIds)) deck.cardIds = [];
                deck.cardIds = deck.cardIds.filter((id) => id !== cardId);
                if (position === 'BOTTOM') deck.cardIds.push(cardId);
                else deck.cardIds.unshift(cardId);
                if (position === 'SHUFFLE') {
                    for (let i = deck.cardIds.length - 1; i > 0; i--) {
                        const j = Math.floor(Math.random() * (i + 1));
                        [deck.cardIds[i], deck.cardIds[j]] = [deck.cardIds[j], deck.cardIds[i]];
                    }
                    playSound('shuffle');
                }
                logEvent(`Placed "${card.name || 'Card'}" (${position.toLowerCase()}) in "${deck.name || 'Deck'}".`);
                replenishMarketRivers();
                notify();
            },
            revealTopFromDeck(deckId, count = 1) {
                const deck = state.boardObjects[deckId];
                if (!deck || deck.type !== 'DECK' || !Array.isArray(deck.cardIds) || !deck.cardIds.length) return;
                pushHistory();
                const n = Math.min(Math.max(1, Number(count) || 1), deck.cardIds.length);
                for (let i = 0; i < n; i++) {
                    const cid = deck.cardIds.shift();
                    const card = state.boardObjects[cid];
                    if (card) {
                        card.ownerSeat = null; card.parentId = null; card.faceUp = true; card.isTapped = false;
                        card.sourceDeckId = deck.id;
                        card.x = Math.round((deck.x || 0) + (deck.width || 140) + 24 + i * 44);
                        card.y = Math.round(deck.y || 0);
                        card.zIndex = nextZInTier(state.boardObjects, 'CARD');
                    }
                }
                playSound('flip');
                logEvent(`Revealed top ${n} card(s) from "${deck.name || 'Deck'}".`);
                notify();
            },
            recycleDiscardIntoDeck(deckId) {
                const deck = state.boardObjects[deckId];
                if (!deck || deck.type !== 'DECK') return;
                const linkedId = deck.linkedDiscardId;
                const discardZone = (linkedId && (state.zones || []).find((z) => z.id === linkedId))
                    || (state.zones || []).find((z) => z.type === 'DISCARD');
                if (!discardZone) return;
                const cards = window.SandboxSnapEngine.getCardsInZone(state, discardZone, null);
                if (!cards.length) return;
                pushHistory();
                if (!Array.isArray(deck.cardIds)) deck.cardIds = [];
                cards.forEach((c) => {
                    window.SandboxTuckingEngine.detachFromParent(state.boardObjects, c.id);
                    c.faceUp = false;
                    if (!deck.cardIds.includes(c.id)) deck.cardIds.push(c.id);
                });
                for (let i = deck.cardIds.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [deck.cardIds[i], deck.cardIds[j]] = [deck.cardIds[j], deck.cardIds[i]];
                }
                playSound('shuffle');
                logEvent(`Recycled ${cards.length} discard(s) into "${deck.name || 'Deck'}" and shuffled.`);
                notify();
            },
            revealZoneCards(zoneId, faceUp = true) {
                const zone = (state.zones || []).find((z) => z.id === zoneId);
                if (!zone) return;
                const cards = window.SandboxSnapEngine.getCardsInZone(state, zone, null);
                if (!cards.length) return;
                pushHistory();
                cards.forEach((c) => { c.faceUp = Boolean(faceUp); });
                playSound('flip');
                logEvent(`${faceUp ? 'Revealed' : 'Concealed'} ${cards.length} card(s) in "${zone.name}".`);
                notify();
            },
            sweepZoneCards(zoneId, targetDiscardOrDeckId = null) {
                const zone = (state.zones || []).find((z) => z.id === zoneId);
                if (!zone) return;
                const cards = window.SandboxSnapEngine.getCardsInZone(state, zone, null);
                if (!cards.length) return;
                if (targetDiscardOrDeckId && state.boardObjects[targetDiscardOrDeckId] && state.boardObjects[targetDiscardOrDeckId].type === 'DECK') {
                    pushHistory();
                    const deck = state.boardObjects[targetDiscardOrDeckId];
                    cards.forEach((c) => {
                        c.faceUp = false;
                        if (!deck.cardIds.includes(c.id)) deck.cardIds.unshift(c.id);
                    });
                    playSound('flip');
                    logEvent(`Swept ${cards.length} card(s) from "${zone.name}" into "${deck.name}".`);
                    notify();
                    return;
                }
                this.discardCards(cards.map((c) => c.id));
            },
            adjustTokenCount(tokenId, delta) {
                const tok = state.boardObjects[tokenId];
                if (!tok || tok.type !== 'TOKEN') return;
                pushHistory();
                tok.count = Math.min(999, Math.max(1, (Number(tok.count) || 1) + Number(delta)));
                notify();
            },
            putObjectInBag(bagId, objId) {
                const bag = state.boardObjects[bagId];
                const obj = state.boardObjects[objId];
                if (!bag || bag.type !== 'BAG' || !obj || (obj.type !== 'TOKEN' && obj.type !== 'CARD')) return;
                pushHistory();
                window.SandboxTuckingEngine.detachFromParent(state.boardObjects, objId);
                if (!Array.isArray(bag.itemIds)) bag.itemIds = [];
                if (!bag.itemIds.includes(objId)) bag.itemIds.push(objId);
                obj.x = bag.x; obj.y = bag.y;
                logEvent(`Added "${obj.name || obj.type}" to bag "${bag.name || 'Draw Bag'}".`);
                notify();
            },
            drawFromBag(bagId) {
                const bag = state.boardObjects[bagId];
                if (!bag || bag.type !== 'BAG' || !Array.isArray(bag.itemIds) || !bag.itemIds.length) return;
                pushHistory();
                const randIdx = Math.floor(Math.random() * bag.itemIds.length);
                const [itemId] = bag.itemIds.splice(randIdx, 1);
                const item = state.boardObjects[itemId];
                if (item) {
                    item.x = Math.round((bag.x || 0) + (bag.width || 64) + 20);
                    item.y = Math.round((bag.y || 0) + (Math.random() * 24 - 12));
                    item.zIndex = nextZInTier(state.boardObjects, item.type);
                    if (item.type === 'CARD') item.faceUp = true;
                }
                playSound('flip');
                logEvent(`Blind-drew "${item ? (item.name || item.type) : 'item'}" from "${bag.name || 'Bag'}" (${bag.itemIds.length} left).`);
                notify();
            },
            shuffleBag(bagId) {
                const bag = state.boardObjects[bagId];
                if (!bag || bag.type !== 'BAG' || !Array.isArray(bag.itemIds)) return;
                pushHistory();
                for (let i = bag.itemIds.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [bag.itemIds[i], bag.itemIds[j]] = [bag.itemIds[j], bag.itemIds[i]];
                }
                playSound('shuffle');
                logEvent(`Shook bag "${bag.name || 'Draw Bag'}" (${bag.itemIds.length} items).`);
                notify();
            },
            duplicateSelected() {
                if (ui.selectedZoneId) {
                    const srcZ = (state.zones || []).find((z) => z.id === ui.selectedZoneId);
                    if (!srcZ) return;
                    pushHistory();
                    const copy = cloneDeep(srcZ);
                    copy.id = uid('zone');
                    copy.x = Math.round((copy.x || 0) + 32);
                    copy.y = Math.round((copy.y || 0) + 32);
                    state.zones.push(copy);
                    ui.selectedZoneId = copy.id;
                    logEvent(`Duplicated zone "${copy.name}".`);
                    notify();
                    return;
                }
                if (!ui.selectedIds.length) return;
                pushHistory();
                const newIds = [];
                ui.selectedIds.forEach((id) => {
                    const src = state.boardObjects[id];
                    if (!src) return;
                    if (src.type === 'DECK') return; // Avoid cloning huge nested decks implicitly
                    const copy = cloneDeep(src);
                    copy.id = uid('inst_' + (copy.type || 'obj').toLowerCase());
                    copy.x = Math.round((copy.x || 0) + 28);
                    copy.y = Math.round((copy.y || 0) + 28);
                    copy.zIndex = nextZInTier(state.boardObjects, copy.type);
                    copy.parentId = null;
                    copy.tuckedChildren = [];
                    copy.lockedByUserId = null;
                    state.boardObjects[copy.id] = copy;
                    newIds.push(copy.id);
                });
                if (newIds.length) {
                    ui.selectedIds = newIds;
                    logEvent(`Duplicated ${newIds.length} component(s).`);
                    notify();
                }
            },
            alignSelected(mode) {
                const objs = ui.selectedIds.map((id) => state.boardObjects[id]).filter((o) => o && !o.isLocked);
                if (objs.length < 2) return;
                pushHistory();
                if (mode === 'LEFT') {
                    const minX = Math.min(...objs.map((o) => o.x || 0));
                    objs.forEach((o) => { o.x = minX; });
                } else if (mode === 'CENTER_X') {
                    const avgCx = objs.reduce((s, o) => s + (o.x || 0) + (o.width || 100) / 2, 0) / objs.length;
                    objs.forEach((o) => { o.x = Math.round(avgCx - (o.width || 100) / 2); });
                } else if (mode === 'TOP') {
                    const minY = Math.min(...objs.map((o) => o.y || 0));
                    objs.forEach((o) => { o.y = minY; });
                } else if (mode === 'CENTER_Y') {
                    const avgCy = objs.reduce((s, o) => s + (o.y || 0) + (o.height || 100) / 2, 0) / objs.length;
                    objs.forEach((o) => { o.y = Math.round(avgCy - (o.height || 100) / 2); });
                } else if (mode === 'DISTRIBUTE_X' && objs.length >= 3) {
                    objs.sort((a, b) => (a.x || 0) - (b.x || 0));
                    const start = objs[0].x || 0;
                    const end = objs[objs.length - 1].x || 0;
                    const step = (end - start) / (objs.length - 1);
                    objs.forEach((o, i) => { o.x = Math.round(start + i * step); });
                } else if (mode === 'DISTRIBUTE_Y' && objs.length >= 3) {
                    objs.sort((a, b) => (a.y || 0) - (b.y || 0));
                    const start = objs[0].y || 0;
                    const end = objs[objs.length - 1].y || 0;
                    const step = (end - start) / (objs.length - 1);
                    objs.forEach((o, i) => { o.y = Math.round(start + i * step); });
                }
                notify();
            },
            generateBoardSnapGrid(boardId, cols, rows, radius = 40, ownerSeat = null, rotation = 0) {
                const board = state.boardObjects[boardId];
                if (!board || board.type !== 'BOARD') return;
                pushHistory();
                if (!Array.isArray(board.snapPoints)) board.snapPoints = [];
                const c = Math.max(1, Math.min(16, Number(cols) || 3));
                const r = Math.max(1, Math.min(16, Number(rows) || 2));
                const bw = board.width || 800;
                const bh = board.height || 600;
                const padX = Math.round(bw * 0.12);
                const padY = Math.round(bh * 0.16);
                const usableW = Math.max(40, bw - padX * 2);
                const usableH = Math.max(40, bh - padY * 2);
                for (let row = 0; row < r; row++) {
                    for (let col = 0; col < c; col++) {
                        const px = c === 1 ? Math.round(bw / 2) : Math.round(padX + (usableW * col) / (c - 1));
                        const py = r === 1 ? Math.round(bh / 2) : Math.round(padY + (usableH * row) / (r - 1));
                        board.snapPoints.push({
                            id: uid('sp'),
                            x: px,
                            y: py,
                            radius: Math.max(12, Number(radius) || 40),
                            acceptedTypes: ['CARD', 'TOKEN'],
                            ownerSeat: ownerSeat || null,
                            label: `${row + 1}-${col + 1}`,
                            rotation: Number(rotation) || 0
                        });
                    }
                }
                logEvent(`Generated ${c}×${r} snap points on "${board.name || 'Board'}".`);
                notify();
            },
            returnCardToHand(cardId, seatIdx) {
                const card = state.boardObjects[cardId];
                const seat = state.seats.find((s) => s.seatIndex === (seatIdx || ui.activeViewerSeat)) || state.seats[0];
                if (!card || !seat) return;
                pushHistory();
                window.SandboxTuckingEngine.detachFromParent(state.boardObjects, cardId);
                card.ownerSeat = seat.seatIndex;
                if (!seat.handCardIds.includes(cardId)) seat.handCardIds.push(cardId);
                logEvent(`Moved card to ${seat.playerName}'s hand.`);
                replenishMarketRivers();
                notify();
            },
            formDeckFromSelection(ids, name) {
                const cardIds = (ids || ui.selectedIds).filter((id) => state.boardObjects[id] && state.boardObjects[id].type === 'CARD' && state.boardObjects[id].ownerSeat === null);
                if (cardIds.length < 2) return;
                pushHistory();
                const first = state.boardObjects[cardIds[0]];
                const deckId = uid('inst_deck');
                cardIds.forEach((cid) => { window.SandboxTuckingEngine.detachFromParent(state.boardObjects, cid); state.boardObjects[cid].faceUp = false; });
                state.boardObjects[deckId] = {
                    id: deckId, type: 'DECK', name: name || 'Custom Deck',
                    x: first.x, y: first.y, width: first.width || 140, height: first.height || 200,
                    zIndex: nextZInTier(state.boardObjects, 'DECK'), rotation: 0, isLocked: false,
                    faceUp: false, backImageUrl: first.backImageUrl || null, cardIds, autoShuffleOnReset: true, linkedDiscardId: null
                };
                ui.selectedIds = [deckId];
                logEvent(`Formed deck "${name || 'Custom Deck'}" (${cardIds.length} cards).`);
                notify();
            },
            mergeDecks(deckIds, customName = null, shouldShuffle = true) {
                const validDecks = (deckIds || [])
                    .map((id) => state.boardObjects[id])
                    .filter((d) => d && d.type === 'DECK');
                if (validDecks.length < 2) return null;
                pushHistory();
                const target = validDecks[0];
                const mergedNames = [target.name || 'Deck'];
                if (!Array.isArray(target.cardIds)) target.cardIds = [];

                for (let i = 1; i < validDecks.length; i++) {
                    const src = validDecks[i];
                    if (src.name && !mergedNames.includes(src.name)) mergedNames.push(src.name);
                    if (Array.isArray(src.cardIds)) {
                        src.cardIds.forEach((cid) => {
                            if (!target.cardIds.includes(cid)) target.cardIds.push(cid);
                            if (state.boardObjects[cid]) state.boardObjects[cid].faceUp = false;
                        });
                    }
                    delete state.boardObjects[src.id];
                }

                if (customName && String(customName).trim()) {
                    target.name = String(customName).trim().slice(0, 80);
                } else if (mergedNames.length > 1) {
                    target.name = mergedNames.join(' + ').slice(0, 80);
                }

                if (shouldShuffle && target.cardIds.length > 1) {
                    for (let i = target.cardIds.length - 1; i > 0; i--) {
                        const j = Math.floor(Math.random() * (i + 1));
                        [target.cardIds[i], target.cardIds[j]] = [target.cardIds[j], target.cardIds[i]];
                    }
                    playSound('shuffle');
                }

                ui.selectedIds = [target.id];
                logEvent(`Merged ${validDecks.length} decks into "${target.name}" (${target.cardIds.length} cards)${shouldShuffle ? ' and shuffled' : ''}.`);
                replenishMarketRivers();
                notify();
                return target;
            },
            splitDeckTopN(deckId, count = 30, newDeckName = null, shuffleSourceFirst = false) {
                const src = state.boardObjects[deckId];
                if (!src || src.type !== 'DECK' || !Array.isArray(src.cardIds) || src.cardIds.length === 0) return null;
                pushHistory();

                if (shuffleSourceFirst && src.cardIds.length > 1) {
                    for (let i = src.cardIds.length - 1; i > 0; i--) {
                        const j = Math.floor(Math.random() * (i + 1));
                        [src.cardIds[i], src.cardIds[j]] = [src.cardIds[j], src.cardIds[i]];
                    }
                }

                const n = Math.min(Math.max(1, Math.round(Number(count) || 30)), src.cardIds.length);
                const splitCardIds = src.cardIds.splice(0, n);
                const newDeckId = uid('inst_deck');
                const cleanName = (newDeckName && String(newDeckName).trim())
                    ? String(newDeckName).trim().slice(0, 80)
                    : `${src.name || 'Deck'} (Top ${n})`;

                state.boardObjects[newDeckId] = {
                    id: newDeckId,
                    type: 'DECK',
                    name: cleanName,
                    x: Math.round((src.x || 0) + (src.width || 140) + 28),
                    y: Math.round(src.y || 0),
                    width: src.width || 140,
                    height: src.height || 200,
                    zIndex: nextZInTier(state.boardObjects, 'DECK'),
                    rotation: 0,
                    isLocked: false,
                    faceUp: false,
                    backImageUrl: src.backImageUrl || null,
                    cardIds: splitCardIds,
                    autoShuffleOnReset: false,
                    linkedDiscardId: src.linkedDiscardId || null,
                    parentSourceDeckId: src.id
                };

                playSound('shuffle');
                ui.selectedIds = [newDeckId];
                logEvent(`Dealt top ${n} cards from "${src.name || 'Deck'}" into new deck "${cleanName}" (${src.cardIds.length} remaining).`);
                replenishMarketRivers();
                notify();
                return state.boardObjects[newDeckId];
            },
            rollDie(dieId) {
                const die = state.boardObjects[dieId];
                if (!die || die.type !== 'DIE') return;
                pushHistory();
                const faces = Math.max(2, Number(die.faces) || 6);
                const roll = Math.floor(Math.random() * faces) + 1;
                die.value = roll;
                const label = Array.isArray(die.customFaces) && die.customFaces[roll - 1] ? die.customFaces[roll - 1] : String(roll);
                playSound('roll');
                logEvent(`Rolled d${faces} (${die.name || 'Die'}) → ${label}`, 'DICE');
                notify();
                return { roll, label };
            },
            adjustResource(seatIndex, key, delta, exactValue) {
                const seat = state.seats.find((s) => s.seatIndex === seatIndex);
                if (!seat) return;
                pushHistory();
                if (!seat.resources) seat.resources = {};
                const prev = Number(seat.resources[key]) || 0;
                seat.resources[key] = Math.round(exactValue !== undefined ? Number(exactValue) : prev + Number(delta));
                const diff = seat.resources[key] - prev;
                if (diff !== 0) logEvent(`${seat.playerName} ${diff > 0 ? `gained ${diff}` : `paid ${Math.abs(diff)}`} ${key} (now ${seat.resources[key]}).`, 'RESOURCE');
                notify();
            },
            transferResource(fromSeatIdx, toTarget, key, amount) {
                const amt = Math.max(1, Math.round(Number(amount) || 0));
                const fromSeat = state.seats.find((s) => s.seatIndex === Number(fromSeatIdx));
                if (!fromSeat) return;
                pushHistory();
                fromSeat.resources[key] = (Number(fromSeat.resources[key]) || 0) - amt;
                if (toTarget === 'BANK') logEvent(`${fromSeat.playerName} paid ${amt} ${key} to Bank.`, 'RESOURCE');
                else {
                    const toSeat = state.seats.find((s) => s.seatIndex === Number(toTarget));
                    if (toSeat) {
                        toSeat.resources[key] = (Number(toSeat.resources[key]) || 0) + amt;
                        logEvent(`${fromSeat.playerName} transferred ${amt} ${key} to ${toSeat.playerName}.`, 'RESOURCE');
                    }
                }
                notify();
            },
            addResourceTrackKey(key, startingVal = 0) {
                const clean = String(key || '').trim().slice(0, 32);
                if (!clean) return;
                pushHistory();
                state.seats.forEach((s) => {
                    if (!s.resources) s.resources = {};
                    if (!(clean in s.resources)) s.resources[clean] = Number(startingVal) || 0;
                });
                logEvent(`Added resource tracker "${clean}".`);
                notify();
            },
            setSeatCount(count) {
                const n = Math.min(6, Math.max(1, Number(count) || 4));
                pushHistory();
                const templateRes = state.seats[0] && state.seats[0].resources ? cloneDeep(state.seats[0].resources) : { Money: 10, VP: 0 };
                while (state.seats.length < n) {
                    const idx = state.seats.length + 1;
                    state.seats.push({ seatIndex: idx, color: SEAT_COLORS[idx - 1] || '#38BDF8', assignedUserId: null, playerName: `Player ${idx}`, handCardIds: [], resources: cloneDeep(templateRes) });
                }
                if (state.seats.length > n) state.seats.length = n;
                notify();
            },
            advancePhaseOrTurn() {
                pushHistory();
                const ts = state.turnState;
                const phases = Array.isArray(ts.phases) && ts.phases.length ? ts.phases : ['Action Phase'];
                const curIdx = phases.indexOf(ts.currentPhase);
                if (curIdx >= 0 && curIdx < phases.length - 1) {
                    ts.currentPhase = phases[curIdx + 1];
                    logEvent(`Phase advanced to "${ts.currentPhase}".`);
                } else {
                    ts.currentPhase = phases[0];
                    const dir = ts.turnDirection === -1 ? -1 : 1;
                    const len = Math.max(1, state.seats.length);
                    const nextSeat = ((ts.activeSeat - 1 + dir + len) % len) + 1;
                    if ((dir === 1 && nextSeat === 1) || (dir === -1 && nextSeat === len)) {
                        ts.roundNumber = (ts.roundNumber || 1) + 1;
                    }
                    ts.activeSeat = nextSeat;
                    const seatObj = state.seats.find((s) => s.seatIndex === nextSeat);
                    logEvent(`Turn passed to ${seatObj ? seatObj.playerName : `Player ${ts.activeSeat}`} (Round ${ts.roundNumber}).`);
                }
                notify();
            },
            reverseTurnOrder() {
                pushHistory();
                state.turnState.turnDirection = state.turnState.turnDirection === -1 ? 1 : -1;
                logEvent(`Turn order reversed (${state.turnState.turnDirection === 1 ? 'Clockwise ↻' : 'Counter-Clockwise ↺'}).`);
                notify();
            },
            pickRandomFirstPlayer() {
                if (!state.seats.length) return;
                pushHistory();
                const randSeat = state.seats[Math.floor(Math.random() * state.seats.length)];
                state.turnState.activeSeat = randSeat.seatIndex;
                logEvent(`Random first player selected: ${randSeat.playerName}!`);
                playSound('roll');
                notify();
            },
            addStickyNote(x, y, text, targetId = null) {
                const clean = String(text || '').trim();
                if (!clean) return;
                pushHistory();
                const seat = state.seats.find((s) => s.seatIndex === ui.activeViewerSeat);
                state.notes.push({ id: uid('note'), x: Math.round(x), y: Math.round(y), author: seat ? seat.playerName : (bootstrap.currentUserName || 'Designer'), text: clean.slice(0, 800), targetId: targetId || null });
                logEvent(`Added feedback note: "${clean.slice(0, 60)}"`);
                notify();
            },
            deleteStickyNote(noteId) { pushHistory(); state.notes = state.notes.filter((n) => n.id !== noteId); notify(); },
            saveScenario(name) {
                const clean = String(name || '').trim() || `Scenario ${state.scenarios.length + 1}`;
                const snap = snapshotCore();
                state.scenarios.unshift({ id: uid('scn'), name: clean.slice(0, 100), savedAt: new Date().toLocaleString(), snapshot: { turnState: snap.turnState, seats: snap.seats, boardObjects: snap.boardObjects, zones: snap.zones, notes: snap.notes } });
                logEvent(`Saved mid-game scenario "${clean}".`);
                notify();
            },
            loadScenario(scenarioId) {
                const scn = state.scenarios.find((s) => s.id === scenarioId);
                if (!scn || !scn.snapshot) return;
                pushHistory();
                applyCore(Object.assign({ mode: state.mode }, cloneDeep(scn.snapshot)));
                logEvent(`Loaded scenario "${scn.name}".`);
                notify();
            },
            async freezeStartingSnapshot() {
                const serialized = window.SandboxSchema.serializeForSave(state);
                const fd = new FormData();
                fd.append('action', 'save_sandbox_snapshot');
                fd.append('sandbox_id', String(bootstrap.sandboxId));
                fd.append('csrf_token', bootstrap.csrfToken);
                fd.append('state', JSON.stringify(serialized));
                const res = await fetch('api.php', { method: 'POST', body: fd });
                const data = await res.json();
                if (data && data.success) {
                    ui.hasStartingSnapshot = true;
                    bootstrap.startingSnapshot = cloneDeep(serialized);
                    logEvent('Saved Default Starting Snapshot.');
                    notify(true);
                }
            },
            async resetToStartingSnapshot() {
                if (ui.isMultiplayerActive && window.SandboxMultiplayer) {
                    const res = await window.SandboxMultiplayer.hostRoom(true);
                    if (res) {
                        logEvent('Reset live room to Default Starting State.');
                    }
                    return;
                }
                const fd = new FormData();
                fd.append('action', 'reset_sandbox_snapshot');
                fd.append('sandbox_id', String(bootstrap.sandboxId));
                fd.append('csrf_token', bootstrap.csrfToken);
                const res = await fetch('api.php', { method: 'POST', body: fd });
                const data = await res.json();
                if (data && data.success && data.state) {
                    pushHistory(); applyCore(data.state); replenishMarketRivers();
                    logEvent('Reset table to Default Starting State.'); notify(true);
                }
            },
            replenishMarketRivers
        };
    }

    window.SandboxStoreFactory = { createStore };
})();
