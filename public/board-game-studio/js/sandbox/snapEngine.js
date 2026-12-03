/**
 * Snap Engine: Magnetic radial snap points, Hex/Cartesian grids, and Zone/Splay snapping.
 */
(function () {
    'use strict';

    function isPointInZone(cx, cy, z) {
        return cx >= z.x && cx <= z.x + z.width && cy >= z.y && cy <= z.y + z.height;
    }

    function getCardsInZone(state, zone, excludeId) {
        return Object.values(state.boardObjects || {})
            .filter((o) => {
                if (!o || o.type !== 'CARD' || o.id === excludeId || o.ownerSeat !== null || o.parentId) return false;
                const ocx = (o.x || 0) + (o.width || 140) / 2;
                const ocy = (o.y || 0) + (o.height || 200) / 2;
                return isPointInZone(ocx, ocy, zone);
            })
            .sort((a, b) => (a.zIndex || 350) - (b.zIndex || 350));
    }

    function computeSplayPosition(zone, movingObj, countInZone) {
        const w = movingObj.width || 140;
        const h = movingObj.height || 200;
        const dir = zone.splayDirection || 'DOWN';
        const offset = Math.max(8, Number(zone.splayOffset) || 36);
        const padX = Math.max(10, Math.round((zone.width - w) / 2));
        const padY = Math.max(10, Math.round((zone.height - h) / 2));

        let x = zone.x + 12;
        let y = zone.y + 30;
        if (dir === 'DOWN') {
            x = zone.x + padX;
            y = zone.y + 28 + countInZone * offset;
        } else if (dir === 'UP') {
            x = zone.x + padX;
            y = (zone.y + zone.height - h - 12) - countInZone * offset;
        } else if (dir === 'RIGHT') {
            x = zone.x + 14 + countInZone * offset;
            y = zone.y + padY;
        } else if (dir === 'LEFT') {
            x = (zone.x + zone.width - w - 14) - countInZone * offset;
            y = zone.y + padY;
        }
        return { x: Math.round(x), y: Math.round(y), zoneId: zone.id, slotIndex: countInZone };
    }

    function computeSlotPosition(zone, movingObj, slotIdx) {
        const slots = Math.max(1, Number(zone.slots) || 1);
        const slotW = zone.width / slots;
        const clampedIdx = Math.min(slots - 1, Math.max(0, slotIdx));
        const slotCenterX = zone.x + clampedIdx * slotW + slotW / 2;
        const slotCenterY = zone.y + zone.height / 2;
        return {
            x: Math.round(slotCenterX - (movingObj.width || 100) / 2),
            y: Math.round(slotCenterY - (movingObj.height || 100) / 2),
            zoneId: zone.id,
            slotIndex: clampedIdx
        };
    }

    function axialRound(q, r) {
        const s = -q - r;
        let rq = Math.round(q);
        let rr = Math.round(r);
        const rs = Math.round(s);
        const qDiff = Math.abs(rq - q);
        const rDiff = Math.abs(rr - r);
        const sDiff = Math.abs(rs - s);
        if (qDiff > rDiff && qDiff > sDiff) rq = -rr - rs;
        else if (rDiff > sDiff) rr = -rq - rs;
        return { q: rq, r: rr };
    }

    function snapToHexGrid(board, cx, cy, objW, objH, gridType) {
        const size = Math.max(16, Number(board.snapGrid.sizeX) || 48);
        const relX = cx - board.x;
        const relY = cy - board.y;
        let q, r, snapCx, snapCy;
        if (gridType === 'HEX_FLAT') {
            q = ((2 / 3) * relX) / size;
            r = ((-1 / 3) * relX + (Math.sqrt(3) / 3) * relY) / size;
            const rounded = axialRound(q, r);
            snapCx = board.x + size * (3 / 2) * rounded.q;
            snapCy = board.y + size * (Math.sqrt(3) / 2 * rounded.q + Math.sqrt(3) * rounded.r);
        } else {
            // HEX_POINTY
            q = ((Math.sqrt(3) / 3) * relX - (1 / 3) * relY) / size;
            r = ((2 / 3) * relY) / size;
            const rounded = axialRound(q, r);
            snapCx = board.x + size * (Math.sqrt(3) * rounded.q + (Math.sqrt(3) / 2) * rounded.r);
            snapCy = board.y + size * (3 / 2) * rounded.r;
        }
        return {
            x: Math.round(snapCx - objW / 2),
            y: Math.round(snapCy - objH / 2),
            snappedTo: `hex_${board.id}`
        };
    }

    /**
     * Finds the next open slot (or next splay offset) inside a zone for automated play routing.
     */
    function findNextOpenZoneSlot(state, zone, movingObj) {
        const cardsInZone = getCardsInZone(state, zone, movingObj ? movingObj.id : null);
        if (zone.type === 'SPLAY_ZONE' || (zone.splayDirection && zone.splayDirection !== 'NONE')) {
            return computeSplayPosition(zone, movingObj, cardsInZone.length);
        }
        if (zone.type === 'DISCARD') {
            return computeSlotPosition(zone, movingObj, 0);
        }
        const slots = Math.max(1, Number(zone.slots) || 1);
        const slotW = zone.width / slots;
        for (let s = 0; s < slots; s++) {
            const minX = zone.x + s * slotW;
            const maxX = minX + slotW;
            const occupied = cardsInZone.some((c) => {
                const ccx = (c.x || 0) + (c.width || 140) / 2;
                return ccx >= minX && ccx <= maxX;
            });
            if (!occupied) {
                return computeSlotPosition(zone, movingObj, s);
            }
        }
        // All slots occupied -> cascade slightly on the last slot so cards remain visible
        const base = computeSlotPosition(zone, movingObj, cardsInZone.length % slots);
        const stackLayer = Math.floor(cardsInZone.length / slots);
        return {
            x: base.x + stackLayer * 14,
            y: base.y + stackLayer * 14,
            zoneId: zone.id,
            slotIndex: cardsInZone.length % slots
        };
    }

    /**
     * Given a component dropped at (x, y), checks radial snapPoints, interactive zones, then board grids.
     */
    function computeSnap(state, movingObj, targetX, targetY) {
        const w = movingObj.width || 100;
        const h = movingObj.height || 100;
        const cx = targetX + w / 2;
        const cy = targetY + h / 2;

        // 1. Magnetic radial snap points on boards
        const boards = Object.values(state.boardObjects || {}).filter((o) => o && o.type === 'BOARD');
        let bestNode = null;
        let bestDist = Infinity;

        boards.forEach((board) => {
            const pts = Array.isArray(board.snapPoints) ? board.snapPoints : [];
            pts.forEach((pt) => {
                const accepted = Array.isArray(pt.acceptedTypes) ? pt.acceptedTypes : ['CARD', 'TOKEN'];
                if (accepted.length > 0 && !accepted.includes(movingObj.type)) return;
                const worldX = (board.x || 0) + (pt.x || 0);
                const worldY = (board.y || 0) + (pt.y || 0);
                const radius = Number(pt.radius) || 40;
                const d = Math.hypot(cx - worldX, cy - worldY);
                if (d <= radius && d < bestDist) {
                    bestDist = d;
                    bestNode = {
                        x: Math.round(worldX - w / 2),
                        y: Math.round(worldY - h / 2),
                        snappedTo: pt.id,
                        snapRotation: Number.isFinite(Number(pt.rotation)) ? Number(pt.rotation) : undefined
                    };
                }
            });
        });

        if (bestNode) return bestNode;

        // 2. Interactive zones (Discard, Market River, Player/Group Areas, Splay, Secret Reveal, Shield)
        const zones = Array.isArray(state.zones) ? state.zones : [];
        for (let i = 0; i < zones.length; i++) {
            const z = zones[i];
            if (isPointInZone(cx, cy, z)) {
                if (movingObj.type === 'CARD' && (z.type === 'SPLAY_ZONE' || (z.splayDirection && z.splayDirection !== 'NONE'))) {
                    const existing = getCardsInZone(state, z, movingObj.id);
                    return computeSplayPosition(z, movingObj, existing.length);
                }
                if (z.type === 'DISCARD') {
                    return computeSlotPosition(z, movingObj, 0);
                }
                const slots = Math.max(1, Number(z.slots) || 1);
                const slotW = z.width / slots;
                const slotIdx = Math.min(slots - 1, Math.max(0, Math.floor((cx - z.x) / slotW)));
                return computeSlotPosition(z, movingObj, slotIdx);
            }
        }

        // 3. Board Snap Grid (Cartesian or Hex)
        for (let i = 0; i < boards.length; i++) {
            const b = boards[i];
            if (!b.snapGrid || !b.snapGrid.enabled) continue;
            if (cx >= b.x && cx <= b.x + b.width && cy >= b.y && cy <= b.y + b.height) {
                const gType = b.snapGrid.type || 'CARTESIAN';
                if (gType === 'HEX_POINTY' || gType === 'HEX_FLAT') {
                    return snapToHexGrid(b, cx, cy, w, h, gType);
                }
                const gx = Math.max(8, Number(b.snapGrid.sizeX) || 80);
                const gy = Math.max(8, Number(b.snapGrid.sizeY) || 80);
                const relX = Math.round((targetX - b.x) / gx) * gx;
                const relY = Math.round((targetY - b.y) / gy) * gy;
                return {
                    x: Math.round(b.x + relX),
                    y: Math.round(b.y + relY),
                    snappedTo: `grid_${b.id}`
                };
            }
        }

        return { x: Math.round(targetX), y: Math.round(targetY) };
    }

    window.SandboxSnapEngine = {
        computeSnap,
        findNextOpenZoneSlot,
        getCardsInZone,
        isPointInZone
    };
})();
