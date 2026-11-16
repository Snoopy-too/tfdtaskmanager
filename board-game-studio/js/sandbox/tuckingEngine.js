/**
 * Parent-Child Card Tucking (Vertical & Horizontal) + Token-on-Card Attachment Engine.
 */
(function () {
    'use strict';

    const DEFAULT_OFFSET_Y = 36;
    const DEFAULT_OFFSET_X = 42;

    function findTuckCandidate(boardObjects, movingCard, x, y) {
        if (!movingCard || movingCard.type !== 'CARD') return null;
        const w = movingCard.width || 140;
        const h = movingCard.height || 200;
        const cx = x + w / 2;
        const cy = y + h / 2;

        const cards = Object.values(boardObjects || {}).filter(
            (o) => o && o.type === 'CARD' && o.id !== movingCard.id && o.ownerSeat === null && o.parentId !== movingCard.id
        );

        let best = null;
        let bestScore = Infinity;

        cards.forEach((target) => {
            const root = target.parentId && boardObjects[target.parentId] ? boardObjects[target.parentId] : target;
            if (!root || root.id === movingCard.id) return;

            const tw = root.width || 140;
            const th = root.height || 200;
            const tcx = root.x + tw / 2;
            const tcy = root.y + th / 2;
            const rawDx = cx - tcx;
            const rawDy = cy - tcy;
            const dx = Math.abs(rawDx);
            const dy = Math.abs(rawDy);

            // Detect overlap band around any edge of the root card (or its stack tail)
            if (dx < tw * 0.72 && dy < th * 0.72) {
                const dist = Math.hypot(dx, dy);
                if (dist < bestScore) {
                    bestScore = dist;
                    const nx = rawDx / tw;
                    const ny = rawDy / th;
                    const stepY = Number(root.tuckOffset) || DEFAULT_OFFSET_Y;
                    const stepX = Number(root.tuckOffset) || DEFAULT_OFFSET_X;

                    let edge = 'TOP';
                    let offsetX = 0;
                    let offsetY = -stepY;

                    if (Math.abs(nx) > Math.abs(ny) && Math.abs(nx) > 0.16) {
                        if (nx > 0) {
                            edge = 'RIGHT';
                            offsetX = stepX;
                            offsetY = 0;
                        } else {
                            edge = 'LEFT';
                            offsetX = -stepX;
                            offsetY = 0;
                        }
                    } else if (ny > 0.15) {
                        edge = 'BOTTOM';
                        offsetX = 0;
                        offsetY = stepY;
                    }

                    best = {
                        parentId: root.id,
                        edge,
                        offsetX,
                        offsetY
                    };
                }
            }
        });

        return best;
    }

    function detachFromParent(boardObjects, childId) {
        const child = boardObjects[childId];
        if (!child || !child.parentId) return false;
        const parent = boardObjects[child.parentId];
        child.parentId = null;
        if (child.type === 'TOKEN') {
            delete child.offsetX;
            delete child.offsetY;
        }
        if (parent && Array.isArray(parent.tuckedChildren)) {
            parent.tuckedChildren = parent.tuckedChildren.filter((tc) => tc.cardId !== childId);
        }
        return true;
    }

    function attachToParent(boardObjects, parentId, childId, offsetSpec) {
        const parent = boardObjects[parentId];
        const child = boardObjects[childId];
        if (!parent || !child || parentId === childId) return false;

        detachFromParent(boardObjects, childId);

        if (!Array.isArray(parent.tuckedChildren)) {
            parent.tuckedChildren = [];
        }

        const grandChildren = Array.isArray(child.tuckedChildren) ? child.tuckedChildren.slice() : [];
        child.tuckedChildren = [];

        let stepX = 0;
        let stepY = -DEFAULT_OFFSET_Y;
        if (typeof offsetSpec === 'number' && Number.isFinite(offsetSpec)) {
            stepY = offsetSpec;
        } else if (offsetSpec && typeof offsetSpec === 'object') {
            stepX = Number.isFinite(offsetSpec.offsetX) ? offsetSpec.offsetX : 0;
            stepY = Number.isFinite(offsetSpec.offsetY) ? offsetSpec.offsetY : 0;
        }

        const idx = parent.tuckedChildren.length + 1;
        const offsetX = Math.round(stepX * idx);
        const offsetY = Math.round(stepY * idx);
        const zIndexOffset = -idx;

        parent.tuckedChildren.push({
            cardId: childId,
            offsetX,
            offsetY,
            zIndexOffset
        });

        child.parentId = parentId;
        child.x = Math.round(parent.x + offsetX);
        child.y = Math.round(parent.y + offsetY);
        child.zIndex = window.SandboxSchema.clampZ('CARD', (parent.zIndex || 350) + zIndexOffset);

        grandChildren.forEach((gc) => {
            if (gc && gc.cardId && boardObjects[gc.cardId]) {
                attachToParent(boardObjects, parentId, gc.cardId, { offsetX: stepX, offsetY: stepY });
            }
        });

        syncChildrenPositions(boardObjects, parentId);
        return true;
    }

    function findTokenCardHost(boardObjects, token, x, y) {
        if (!token || token.type !== 'TOKEN') return null;
        const tw = token.width || 48;
        const th = token.height || 48;
        const cx = x + tw / 2;
        const cy = y + th / 2;
        const cards = Object.values(boardObjects || {})
            .filter((o) => o && o.type === 'CARD' && o.ownerSeat === null)
            .sort((a, b) => (b.zIndex || 350) - (a.zIndex || 350));

        for (let i = 0; i < cards.length; i++) {
            const c = cards[i];
            const cw = c.width || 140;
            const ch = c.height || 200;
            if (cx >= c.x && cx <= c.x + cw && cy >= c.y && cy <= c.y + ch) {
                return c;
            }
        }
        return null;
    }

    function attachTokenToCard(boardObjects, cardId, tokenId) {
        const card = boardObjects[cardId];
        const token = boardObjects[tokenId];
        if (!card || !token || token.type !== 'TOKEN') return false;
        token.parentId = cardId;
        token.offsetX = Math.round((token.x || 0) - (card.x || 0));
        token.offsetY = Math.round((token.y || 0) - (card.y || 0));
        return true;
    }

    function syncChildrenPositions(boardObjects, parentId) {
        const parent = boardObjects[parentId];
        if (!parent) return;

        if (Array.isArray(parent.tuckedChildren)) {
            parent.tuckedChildren.forEach((tc, i) => {
                const child = boardObjects[tc.cardId];
                if (!child) return;
                child.parentId = parent.id;
                const ox = Number.isFinite(Number(tc.offsetX)) ? Number(tc.offsetX) : 0;
                const oy = Number.isFinite(Number(tc.offsetY)) ? Number(tc.offsetY) : (-DEFAULT_OFFSET_Y * (i + 1));
                child.x = Math.round(parent.x + ox);
                child.y = Math.round(parent.y + oy);
                child.zIndex = window.SandboxSchema.clampZ('CARD', (parent.zIndex || 350) + (Number(tc.zIndexOffset) || -(i + 1)));
            });
        }

        // Sync tokens sitting on top of this card
        Object.values(boardObjects || {}).forEach((o) => {
            if (o && o.type === 'TOKEN' && o.parentId === parentId) {
                o.x = Math.round((parent.x || 0) + (Number(o.offsetX) || 0));
                o.y = Math.round((parent.y || 0) + (Number(o.offsetY) || 0));
            }
        });
    }

    /**
     * Returns all cards in a tucked stack ordered from top-most parent to deepest child.
     */
    function getStackCards(boardObjects, cardId) {
        const card = boardObjects[cardId];
        if (!card) return [];
        const root = (card.parentId && boardObjects[card.parentId]) ? boardObjects[card.parentId] : card;
        const list = [root];
        (root.tuckedChildren || []).forEach((tc) => {
            if (tc && tc.cardId && boardObjects[tc.cardId]) {
                list.push(boardObjects[tc.cardId]);
            }
        });
        return list;
    }

    window.SandboxTuckingEngine = {
        findTuckCandidate,
        detachFromParent,
        attachToParent,
        findTokenCardHost,
        attachTokenToCard,
        syncChildrenPositions,
        getStackCards
    };
})();
