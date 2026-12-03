/**
 * PDF Export Generator for Board Game Studio
 * Handles tiled PDF compilation, page layout calculations, crop marks, and overlap guidelines.
 */
(function() {
    'use strict';

    const { jsPDF } = window.jspdf || {};

    // Helper to load image as a Promise
    function loadImage(src) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = src;
        });
    }

    // Helper to rotate image 90 degrees if portrait card placed in landscape cell
    function rotateImage90(imgDataUrl) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                const tempCanvas = document.createElement('canvas');
                tempCanvas.width = img.height;
                tempCanvas.height = img.width;
                const ctx = tempCanvas.getContext('2d', { alpha: false });
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
                ctx.translate(tempCanvas.width / 2, tempCanvas.height / 2);
                ctx.rotate((90 * Math.PI) / 180);
                ctx.drawImage(img, -img.width / 2, -img.height / 2);
                resolve(tempCanvas.toDataURL('image/jpeg', 0.92));
            };
            img.onerror = () => resolve(imgDataUrl);
            img.src = imgDataUrl;
        });
    }

    // Flatten PNG dataUrl onto opaque white print background and encode as compact 300 DPI JPEG
    function toPrintJpegDataUrl(imgDataUrl) {
        if (typeof imgDataUrl === 'string' && imgDataUrl.startsWith('data:image/jpeg')) {
            return Promise.resolve(imgDataUrl);
        }
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                const w = img.naturalWidth || img.width || 1;
                const h = img.naturalHeight || img.height || 1;
                const tempCanvas = document.createElement('canvas');
                tempCanvas.width = w;
                tempCanvas.height = h;
                const ctx = tempCanvas.getContext('2d', { alpha: false });
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, w, h);
                ctx.drawImage(img, 0, 0, w, h);
                resolve(tempCanvas.toDataURL('image/jpeg', 0.92));
            };
            img.onerror = () => resolve(imgDataUrl);
            img.src = imgDataUrl;
        });
    }

    // Helper to draw crop marks without overlapping neighboring cards
    function drawPageCropMarks(pdf, x, y, w, h, col = 0, row = 0, totalCols = 1, totalRows = 1, gap = 2) {
        pdf.setDrawColor(160, 160, 160);
        pdf.setLineWidth(0.15);

        const markLen = 4;   // Length of crop marks into margin
        const offset = 1.5;  // Offset distance from card border for outer marks

        const isLeftEdge = (col === 0);
        const isRightEdge = (col === totalCols - 1);
        const isTopEdge = (row === 0);
        const isBottomEdge = (row === totalRows - 1);

        // Fill distance for internal gaps (never cross into neighbor card; skip if gap=0)
        const gapFill = gap > 0 ? Math.min(markLen, Math.max(0.5, gap / 2)) : 0;

        // --- TOP-LEFT CORNER ---
        if (isTopEdge) {
            pdf.line(x, y - offset, x, y - offset - markLen);
        } else if (gapFill > 0) {
            pdf.line(x, y, x, y - gapFill);
        }
        if (isLeftEdge) {
            pdf.line(x - offset, y, x - offset - markLen, y);
        } else if (gapFill > 0) {
            pdf.line(x, y, x - gapFill, y);
        }

        // --- TOP-RIGHT CORNER ---
        if (isTopEdge) {
            pdf.line(x + w, y - offset, x + w, y - offset - markLen);
        } else if (gapFill > 0) {
            pdf.line(x + w, y, x + w, y - gapFill);
        }
        if (isRightEdge) {
            pdf.line(x + w + offset, y, x + w + offset + markLen, y);
        } else if (gapFill > 0) {
            pdf.line(x + w, y, x + w + gapFill, y);
        }

        // --- BOTTOM-LEFT CORNER ---
        if (isBottomEdge) {
            pdf.line(x, y + h + offset, x, y + h + offset + markLen);
        } else if (gapFill > 0) {
            pdf.line(x, y + h, x, y + h + gapFill);
        }
        if (isLeftEdge) {
            pdf.line(x - offset, y + h, x - offset - markLen, y + h);
        } else if (gapFill > 0) {
            pdf.line(x, y + h, x - gapFill, y + h);
        }

        // --- BOTTOM-RIGHT CORNER ---
        if (isBottomEdge) {
            pdf.line(x + w, y + h + offset, x + w, y + h + offset + markLen);
        } else if (gapFill > 0) {
            pdf.line(x + w, y + h, x + w, y + h + gapFill);
        }
        if (isRightEdge) {
            pdf.line(x + w + offset, y + h, x + w + offset + markLen, y + h);
        } else if (gapFill > 0) {
            pdf.line(x + w, y + h, x + w + gapFill, y + h);
        }
    }

    // Helper to draw very light full-page horizontal and vertical cut lines for scissor cutting
    function drawFullPageCutLines(pdf, pageW, pageH, startX, startY, drawW, drawH, activeCols, activeRows, gap = 0) {
        if (activeCols <= 0 || activeRows <= 0) return;

        if (typeof pdf.saveGraphicsState === 'function') pdf.saveGraphicsState();
        pdf.setDrawColor(195, 195, 195);
        pdf.setLineWidth(0.15);
        if (typeof pdf.setLineDashPattern === 'function') pdf.setLineDashPattern([], 0);

        const xPositions = new Set();
        for (let c = 0; c < activeCols; c++) {
            const x = startX + (c * (drawW + gap));
            xPositions.add(Number(x.toFixed(3)));
            xPositions.add(Number((x + drawW).toFixed(3)));
        }

        const yPositions = new Set();
        for (let r = 0; r < activeRows; r++) {
            const y = startY + (r * (drawH + gap));
            yPositions.add(Number(y.toFixed(3)));
            yPositions.add(Number((y + drawH).toFixed(3)));
        }

        xPositions.forEach((x) => {
            pdf.line(x, 0, x, pageH);
        });
        yPositions.forEach((y) => {
            pdf.line(0, y, pageW, y);
        });

        if (typeof pdf.restoreGraphicsState === 'function') pdf.restoreGraphicsState();
    }

    // Helper to resolve multi-sheet split grid (cols x rows) for a given tiling mode
    function resolveSplitGrid(tilingMode, cardW, cardH) {
        let splitCols = 1;
        let splitRows = 1;
        if (tilingMode === 'split_2' || tilingMode === 'split_2_margin' || tilingMode === 'split_2_poster' || tilingMode === 'split_2_poster_margin') {
            if (cardW >= cardH) {
                splitCols = 2;
                splitRows = 1;
            } else {
                splitCols = 1;
                splitRows = 2;
            }
        } else if (tilingMode === 'split_3') {
            if (cardW >= cardH) {
                splitCols = 3;
                splitRows = 1;
            } else {
                splitCols = 1;
                splitRows = 3;
            }
        } else if (tilingMode === 'split_4' || tilingMode === 'split_4_poster') {
            splitCols = 2;
            splitRows = 2;
        } else if (tilingMode === 'split_6') {
            if (cardW >= cardH) {
                splitCols = 3;
                splitRows = 2;
            } else {
                splitCols = 2;
                splitRows = 3;
            }
        } else if (tilingMode === 'split_9') {
            splitCols = 3;
            splitRows = 3;
        }
        return { splitCols, splitRows };
    }

    // Helper to draw alignment registration crosshairs at shared seam corners
    function drawRegistrationCrosshair(pdf, cx, cy) {
        const r = 1.6;
        const arm = 3.0;
        pdf.setDrawColor(80, 80, 80);
        pdf.setLineWidth(0.2);
        pdf.setLineDashPattern([], 0);
        pdf.circle(cx, cy, r, 'S');
        pdf.line(cx - arm, cy, cx + arm, cy);
        pdf.line(cx, cy - arm, cx, cy + arm);
    }

    // Helper to draw alignment borders, registration crosshairs, and sheet assembly labels
    function drawOverlapGuidelines(pdf, x, y, w, h, col, row, totalCols, totalRows, sheetNum, totalSheets, hasSafeMargins = false) {
        if (!hasSafeMargins) return;

        pdf.setDrawColor(140, 140, 140);
        pdf.setLineWidth(0.22);
        pdf.setLineDashPattern([2, 1], 0);

        pdf.setFontSize(6);
        pdf.setTextColor(100, 100, 100);

        if (col > 0) {
            // Seam on left edge: dashed seam line
            pdf.line(x, y, x, y + h);
            // Place text in the white margin to the left of the seam, never covering artwork
            pdf.text("TRIM / TAPE SEAM (JOIN LEFT)", Math.max(1.5, x - 1.8), y + 10, { angle: 90 });
        }
        if (col < totalCols - 1) {
            // Seam on right edge: dashed seam line
            pdf.line(x + w, y, x + w, y + h);
            // Place text in the white margin to the right of the seam, never covering artwork
            pdf.text("TRIM / TAPE SEAM (JOIN RIGHT)", x + w + 3.2, y + 10, { angle: 90 });
        }
        if (row > 0) {
            // Seam on top edge
            pdf.line(x, y, x + w, y);
            pdf.text("TRIM / TAPE SEAM (JOIN TOP)", x + Math.min(10, w / 4), Math.max(2, y - 2));
        }
        if (row < totalRows - 1) {
            // Seam on bottom edge
            pdf.line(x, y + h, x + w, y + h);
            pdf.text("TRIM / TAPE SEAM (JOIN BOTTOM)", x + Math.min(10, w / 4), y + h + 3.2);
        }

        pdf.setLineDashPattern([], 0);

        // Draw corner registration crosshairs on shared interior seams
        if (col > 0 || row > 0) drawRegistrationCrosshair(pdf, x, y);
        if (col < totalCols - 1 || row > 0) drawRegistrationCrosshair(pdf, x + w, y);
        if (col > 0 || row < totalRows - 1) drawRegistrationCrosshair(pdf, x, y + h);
        if (col < totalCols - 1 || row < totalRows - 1) drawRegistrationCrosshair(pdf, x + w, y + h);

        // Draw sheet assembly identification header in safe margins area
        if (sheetNum && totalSheets && y >= 4.5) {
            pdf.setFontSize(6.5);
            pdf.setTextColor(80, 80, 80);
            const labelY = Math.max(4.5, y - 2.5);
            const colDesc = (totalCols === 2) ? (col === 0 ? 'Left Half' : 'Right Half') : `Col ${col + 1}/${totalCols}`;
            const rowDesc = (totalRows === 2) ? (row === 0 ? 'Top Half' : 'Bottom Half') : `Row ${row + 1}/${totalRows}`;
            const halfDesc = (totalCols === 2 && totalRows === 1) ? colDesc : ((totalRows === 2 && totalCols === 1) ? rowDesc : `Part ${sheetNum}`);
            const labelText = `Sheet ${sheetNum} of ${totalSheets} [${halfDesc}]  •  Align crosshairs & dashed seams to assemble`;
            pdf.text(labelText, Math.max(6, x), labelY);
        }
    }

    // Helper to draw physical dimensions and measurement overlay onto the PDF
    function drawMeasurementsOverlay(pdf, x, y, w, h, realW, realH, bleedMm = 0, safeMm = 0, extraLabel = '') {
        if (typeof pdf.saveGraphicsState === 'function') pdf.saveGraphicsState();

        const displayW = realW || w;
        const displayH = realH || h;
        const offset = 2.2;
        const tickLen = 1.8;

        pdf.setDrawColor(79, 70, 229); // Indigo 600
        pdf.setFillColor(255, 255, 255);
        pdf.setLineWidth(0.2);
        if (typeof pdf.setLineDashPattern === 'function') pdf.setLineDashPattern([], 0);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(6.5);
        pdf.setTextColor(67, 56, 202);

        // --- Horizontal measurement (Width) above component ---
        const topY = y - offset;
        pdf.line(x, y - 0.3, x, topY - tickLen);
        pdf.line(x + w, y - 0.3, x + w, topY - tickLen);
        pdf.line(x, topY, x + w, topY);
        // Arrowheads
        pdf.line(x, topY, x + 1.4, topY - 0.7);
        pdf.line(x, topY, x + 1.4, topY + 0.7);
        pdf.line(x + w, topY, x + w - 1.4, topY - 0.7);
        pdf.line(x + w, topY, x + w - 1.4, topY + 0.7);

        const isBox = Boolean(window.studioConfig && (window.studioConfig.isBoxTemplate || window.studioConfig.boxConfig));
        const boxCfg = isBox ? window.studioConfig.boxConfig : null;

        const wText = isBox ? `Flat Width: ${displayW.toFixed(1)} mm` : `${displayW.toFixed(1)} mm`;
        const wTextWidth = pdf.getTextWidth(wText) + 2.2;
        const midX = x + (w / 2);
        if (!isBox) pdf.rect(midX - (wTextWidth / 2), topY - 1.8, wTextWidth, 3.4, 'F');
        pdf.text(wText, midX, topY + 0.6, { align: 'center' });

        // --- Vertical measurement (Height) on left of component ---
        const leftX = x - offset;
        pdf.line(x - 0.3, y, leftX - tickLen, y);
        pdf.line(x - 0.3, y + h, leftX - tickLen, y + h);
        pdf.line(leftX, y, leftX, y + h);
        // Arrowheads
        pdf.line(leftX, y, leftX - 0.7, y + 1.4);
        pdf.line(leftX, y, leftX + 0.7, y + 1.4);
        pdf.line(leftX, y + h, leftX - 0.7, y + h - 1.4);
        pdf.line(leftX, y + h, leftX + 0.7, y + h - 1.4);

        // Height label badge (rotated)
        const hText = isBox ? `Flat Height: ${displayH.toFixed(1)} mm` : `${displayH.toFixed(1)} mm`;
        const hTextWidth = pdf.getTextWidth(hText) + 2.2;
        const midY = y + (h / 2);
        if (!isBox) pdf.rect(leftX - 1.7, midY - (hTextWidth / 2), 3.4, hTextWidth, 'F');
        pdf.text(hText, leftX + 0.6, midY, { align: 'center', angle: 90 });

        // --- Corner Annotation Badge ---
        let notes = [];
        if (extraLabel) notes.push(extraLabel);
        if (boxCfg) {
            const cavityW = boxCfg.effectiveW ?? boxCfg.finishedW;
            const cavityL = boxCfg.effectiveL ?? boxCfg.finishedL;
            const cavityH = boxCfg.effectiveH ?? boxCfg.finishedH;
            const stock = boxCfg.stockThicknessMm ?? 0.6;
            if (cavityW && cavityL && cavityH) {
                notes.push(`Box Cavity: ${cavityW}×${cavityL}×${cavityH}mm (t=${stock}mm)`);
            }
            notes.push(`Cut & Fold Segments Overlaid`);
        } else {
            if (bleedMm > 0) notes.push(`Bleed: ${bleedMm}mm`);
            if (safeMm > 0) notes.push(`Safe: ${safeMm}mm`);
        }
        if (notes.length > 0) {
            pdf.setFontSize(5.5);
            pdf.setFont('helvetica', 'normal');
            pdf.setTextColor(100, 116, 139);
            const tagText = notes.join(' • ');
            const tagWidth = pdf.getTextWidth(tagText) + 2.5;
            if (!isBox) {
                pdf.setFillColor(255, 255, 255);
                pdf.rect(x + 1, y + h - 4.2, tagWidth, 3.2, 'F');
            }
            pdf.text(tagText, x + 2, y + h - 1.8);
        }

        if (typeof pdf.restoreGraphicsState === 'function') pdf.restoreGraphicsState();
    }

    // Export PDF Tiled Generation
    function generatePdf(cardImages, updateProgress) {
        return new Promise(async (resolve, reject) => {
            try {
                if (typeof updateProgress === 'function') {
                    updateProgress('Compiling Print-and-Play PDF sheets...', 80);
                }

                const pageSize = document.getElementById('pdf_page_size').value;
                const orientation = document.getElementById('pdf_orientation') ? document.getElementById('pdf_orientation').value : 'portrait';
                const drawCropMarks = document.getElementById('pdf_crop_marks') ? document.getElementById('pdf_crop_marks').checked : false;
                const drawFullCutLines = document.getElementById('pdf_full_cut_lines') ? document.getElementById('pdf_full_cut_lines').checked : false;
                const drawMeasurements = document.getElementById('pdf_measurements') ? document.getElementById('pdf_measurements').checked : false;

                const isF10A4 = (pageSize === 'f10a4_1');
                const is51215 = (pageSize === 'a_one_51215');
                const isPrecutSheet = isF10A4 || is51215;
                const pdfFormat = isPrecutSheet ? 'a4' : pageSize;
                let pdfOrientation = isPrecutSheet ? 'portrait' : orientation;

                const pageDims = {
                    a4: { w: 210, h: 297 },
                    a5: { w: 148, h: 210 },
                    a3: { w: 297, h: 420 },
                    letter: { w: 215.9, h: 279.4 }
                };

                const selectedDims = pageDims[pdfFormat] || pageDims.a4;
                let pageW = pdfOrientation === 'portrait' ? selectedDims.w : selectedDims.h;
                let pageH = pdfOrientation === 'portrait' ? selectedDims.h : selectedDims.w;

                const cardW = window.studioConfig.widthMm;
                const cardH = window.studioConfig.heightMm;
                const isA3Canvas = (Math.abs(cardW - 420) < 15 && Math.abs(cardH - 297) < 15) || (Math.abs(cardW - 297) < 15 && Math.abs(cardH - 420) < 15);

                let margin = 10;
                const cardGapEl = document.getElementById('pdf_card_gap');
                let gap = cardGapEl ? Math.max(0, parseFloat(cardGapEl.value) || 0) : 0;
                let drawW = cardW;
                let drawH = cardH;
                let cols = 1;
                let rows = 1;
                let startX = 0;
                let startY = 0;
                let splitCols = 1;
                let splitRows = 1;
                let isTiled = false;
                let availW = pageW - (margin * 2);
                let availH = pageH - (margin * 2);

                // Safe printable area for multi-card grid sheets (6mm minimum margin supports standard printers and fits 3x3 poker cards on A4)
                const gridMinMargin = 6;
                const gridAvailW = pageW - (gridMinMargin * 2);
                const gridAvailH = pageH - (gridMinMargin * 2);

                const tilingContainer = document.getElementById('pdf-tiling-container');
                const isTilingVisible = tilingContainer && !tilingContainer.classList.contains('hidden');
                let tilingMode = (isTilingVisible && document.getElementById('pdf_tiling')) ? document.getElementById('pdf_tiling').value : 'fit';

                if (isF10A4) {
                    // A-one F10A4-1 fixed standard layout (10 cards: 2x5 grid, 91x55mm, 14mm sides, 11mm top/bottom, 0mm gap)
                    cols = 2;
                    rows = 5;
                    drawW = 91;
                    drawH = 55;
                    startX = 14;
                    startY = 11;
                    gap = 0;
                } else if (is51215) {
                    // A-one 51215 / F8A4-5 layout (8 cards: 2x4 grid, 97x69mm, 8mm sides, 10.5mm top/bottom, 0mm gap)
                    cols = 2;
                    rows = 4;
                    drawW = 97;
                    drawH = 69;
                    startX = 8;
                    startY = 10.5;
                    gap = 0;
                } else {
                    let scaleFactor = 1.0;

                    cols = Math.floor((gridAvailW + gap) / (drawW + gap));
                    rows = Math.floor((gridAvailH + gap) / (drawH + gap));

                    // Apply multi-sheet or single-sheet tiling if the component is larger than 1 page OR if the multi-sheet splitter is active
                    if (cols === 0 || rows === 0 || (isTilingVisible && tilingMode && tilingMode.startsWith('split_'))) {
                        const tiling = tilingMode;
                        if (tiling === 'actual_1page') {
                            isTiled = false;
                            scaleFactor = 1.0;
                            drawW = cardW;
                            drawH = cardH;
                            cols = 1;
                            rows = 1;
                        } else if (tiling !== 'fit') {
                            isTiled = true;
                            const grid = resolveSplitGrid(tiling, cardW, cardH);
                            splitCols = grid.splitCols;
                            splitRows = grid.splitRows;
                            const pieceW = cardW / splitCols;
                            const pieceH = cardH / splitRows;
                            cols = 1;
                            rows = 1;

                            // Automatically configure sheet orientation to match the individual tile piece!
                            // (e.g. A3 Landscape 420x297 split in 2 produces 210x297 Portrait tiles -> Portrait A4 sheets)
                            const tileIsLandscape = pieceW > pieceH;
                            pdfOrientation = tileIsLandscape ? 'landscape' : 'portrait';
                            pageW = (pdfOrientation === 'portrait') ? Math.min(selectedDims.w, selectedDims.h) : Math.max(selectedDims.w, selectedDims.h);
                            pageH = (pdfOrientation === 'portrait') ? Math.max(selectedDims.w, selectedDims.h) : Math.min(selectedDims.w, selectedDims.h);
                            availW = pageW - (margin * 2);
                            availH = pageH - (margin * 2);

                            const isMarginMode = (tiling === 'split_2_margin' || tiling === 'split_2_poster_margin' || tiling.endsWith('_margin'));

                            if (isMarginMode) {
                                // Maximize each half/piece to take up as much space on each page as possible within printable margins
                                scaleFactor = Math.min(availW / pieceW, availH / pieceH);
                                drawW = pieceW * scaleFactor;
                                drawH = pieceH * scaleFactor;
                            } else {
                                // Full sheet / borderless: expand piece to fill the full sheet (210 x 297 mm for A4)
                                scaleFactor = Math.min(pageW / pieceW, pageH / pieceH);
                                drawW = pieceW * scaleFactor;
                                drawH = pieceH * scaleFactor;
                            }
                        } else {
                            scaleFactor = Math.min(availW / cardW, availH / cardH);
                            drawW = cardW * scaleFactor;
                            drawH = cardH * scaleFactor;
                            cols = 1;
                            rows = 1;
                        }
                    }

                    const gridW = (cols * drawW) + ((cols - 1) * gap);
                    const gridH = (rows * drawH) + ((rows - 1) * gap);
                    startX = (pageW - gridW) / 2;
                    startY = (pageH - gridH) / 2;
                }

                const pdf = new jsPDF({
                    orientation: pdfOrientation,
                    unit: 'mm',
                    format: pdfFormat,
                    compress: true
                });

                const cardsPerPage = cols * rows;

                let pageIndex = 0;
                for (let index = 0; index < cardImages.length; index++) {
                    const img = cardImages[index];

                    if (!isTiled) {
                        if (index > 0 && index % cardsPerPage === 0) {
                            pdf.addPage(pdfFormat, pdfOrientation);
                        }

                        const pageCardIndex = index % cardsPerPage;
                        const col = pageCardIndex % cols;
                        const row = Math.floor(pageCardIndex / cols);

                        const x = startX + (col * (drawW + gap));
                        const y = startY + (row * (drawH + gap));

                        let cardDataUrl = img.dataUrl;
                        // auto-rotate 90° if portrait card (e.g. 55x91mm or 69x97mm) is placed on horizontal pre-cut slot
                        if (isPrecutSheet && cardW < cardH) {
                            cardDataUrl = await rotateImage90(img.dataUrl);
                        } else {
                            cardDataUrl = await toPrintJpegDataUrl(img.dataUrl);
                        }

                        const imgFormat = cardDataUrl.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG';
                        pdf.addImage(cardDataUrl, imgFormat, x, y, drawW, drawH, undefined, 'FAST');

                        if (drawCropMarks) {
                            const pageStartIdx = Math.floor(index / cardsPerPage) * cardsPerPage;
                            const cardsOnThisPage = Math.min(cardsPerPage, cardImages.length - pageStartIdx);
                            const rowStartCardIdx = row * cols;
                            const colsInThisRow = Math.min(cols, cardsOnThisPage - rowStartCardIdx);
                            const rowsInThisCol = Math.ceil(Math.max(0, cardsOnThisPage - col) / cols);
                            drawPageCropMarks(pdf, x, y, drawW, drawH, col, row, colsInThisRow, rowsInThisCol, gap);
                        }

                        if (drawMeasurements) {
                            drawMeasurementsOverlay(pdf, x, y, drawW, drawH, cardW, cardH, window.studioConfig.bleedMm, window.studioConfig.safeMarginMm);
                        }

                        // Draw full-page cut lines once after the last card on this page so lines sit cleanly on top without double-drawing
                        const isLastCardOnPage = (pageCardIndex === cardsPerPage - 1) || (index === cardImages.length - 1);
                        if (drawFullCutLines && isLastCardOnPage) {
                            const pageStartIdx = Math.floor(index / cardsPerPage) * cardsPerPage;
                            const cardsOnThisPage = Math.min(cardsPerPage, cardImages.length - pageStartIdx);
                            const activeColsOnPage = Math.min(cols, cardsOnThisPage);
                            const activeRowsOnPage = Math.ceil(cardsOnThisPage / cols);
                            drawFullPageCutLines(pdf, pageW, pageH, startX, startY, drawW, drawH, activeColsOnPage, activeRowsOnPage, gap);
                        }
                    } else {
                        const htmlImg = await loadImage(img.dataUrl);
                        const sourceW = htmlImg.naturalWidth || htmlImg.width || window.studioConfig.canvasWidth;
                        const sourceH = htmlImg.naturalHeight || htmlImg.height || window.studioConfig.canvasHeight;
                        const chunkSourceW = sourceW / splitCols;
                        const chunkSourceH = sourceH / splitRows;
                        const totalSheets = splitCols * splitRows;
                        let sheetCounter = 0;

                        for (let r = 0; r < splitRows; r++) {
                            for (let c = 0; c < splitCols; c++) {
                                if (pageIndex > 0) {
                                    pdf.addPage(pdfFormat, pdfOrientation);
                                }
                                pageIndex++;
                                sheetCounter++;

                                const x = Math.max(0, (pageW - drawW) / 2);
                                const y = Math.max(0, (pageH - drawH) / 2);

                                const chunkSourceX = c * chunkSourceW;
                                const chunkSourceY = r * chunkSourceH;

                                const tileW = Math.max(1, Math.round(chunkSourceW));
                                const tileH = Math.max(1, Math.round(chunkSourceH));

                                const tempCanvas = document.createElement('canvas');
                                tempCanvas.width = tileW;
                                tempCanvas.height = tileH;
                                const tempCtx = tempCanvas.getContext('2d', { alpha: false });

                                tempCtx.fillStyle = '#ffffff';
                                tempCtx.fillRect(0, 0, tileW, tileH);
                                tempCtx.drawImage(htmlImg, chunkSourceX, chunkSourceY, chunkSourceW, chunkSourceH, 0, 0, tileW, tileH);
                                const slicedDataUrl = tempCanvas.toDataURL('image/jpeg', 0.92);

                                pdf.addImage(slicedDataUrl, 'JPEG', x, y, drawW, drawH, undefined, 'FAST');

                                const isMarginMode = (tilingMode === 'split_2_margin' || tilingMode === 'split_2_poster_margin' || tilingMode.endsWith('_margin'));
                                const hasSafeMargins = isMarginMode || (x >= 8 && y >= 8);
                                if (drawCropMarks && hasSafeMargins) {
                                    drawPageCropMarks(pdf, x, y, drawW, drawH);
                                }

                                drawOverlapGuidelines(pdf, x, y, drawW, drawH, c, r, splitCols, splitRows, sheetCounter, totalSheets, hasSafeMargins);

                                if (drawMeasurements) {
                                    const tilePieceW = cardW / splitCols;
                                    const tilePieceH = cardH / splitRows;
                                    drawMeasurementsOverlay(pdf, x, y, drawW, drawH, tilePieceW, tilePieceH, window.studioConfig.bleedMm, window.studioConfig.safeMarginMm, `Tile ${sheetCounter}/${totalSheets}`);
                                }
                            }
                        }
                    }
                }

                const printModeEl = document.getElementById('pdf_print_mode');
                const suffix = (printModeEl && printModeEl.value === 'cutout_stencil') ? '_box_stencil' : '_print_play';
                pdf.save(`${window.studioConfig.templateName.replace(/[^a-zA-Z0-9_\-]/g, '_')}${suffix}.pdf`);
                resolve();
            } catch (err) {
                reject(err);
            }
        });
    }

    function checkTilingVisibility() {
        const formatSelect = document.getElementById('export_format');
        if (!formatSelect || formatSelect.value !== 'pdf') return;

        const pageSize = document.getElementById('pdf_page_size').value;
        const orientation = document.getElementById('pdf_orientation') ? document.getElementById('pdf_orientation').value : 'portrait';
        const tilingSelect = document.getElementById('pdf_tiling');
        const selectedOption = tilingSelect ? tilingSelect.value : 'split_2_poster';
        const printModeEl = document.getElementById('pdf_print_mode');
        const isStencilMode = printModeEl && printModeEl.value === 'cutout_stencil';

        const f10Badge = document.getElementById('f10a4-info-badge');
        const f8Badge = document.getElementById('f8a4-info-badge');
        const a3Badge = document.getElementById('a3-info-badge');
        const orientContainer = document.getElementById('pdf-orientation-container');
        const orientNote = document.getElementById('pdf-orientation-note');
        const isPrecut = (pageSize === 'f10a4_1' || pageSize === 'a_one_51215');

        const cardW = window.studioConfig.widthMm || 297;
        const cardH = window.studioConfig.heightMm || 210;
        const isA3Canvas = (Math.abs(cardW - 420) < 15 && Math.abs(cardH - 297) < 15) || (Math.abs(cardW - 297) < 15 && Math.abs(cardH - 420) < 15);

        if (f10Badge) {
            if (pageSize === 'f10a4_1') f10Badge.classList.remove('hidden');
            else f10Badge.classList.add('hidden');
        }
        if (f8Badge) {
            if (pageSize === 'a_one_51215') f8Badge.classList.remove('hidden');
            else f8Badge.classList.add('hidden');
        }
        if (a3Badge) {
            if (isA3Canvas && pageSize === 'a4') a3Badge.classList.remove('hidden');
            else a3Badge.classList.add('hidden');
        }
        if (orientContainer) {
            if (isPrecut) orientContainer.classList.add('hidden');
            else orientContainer.classList.remove('hidden');
        }

        const tilingContainer = document.getElementById('pdf-tiling-container');
        const gridContainer = document.getElementById('pdf-grid-container');
        const gridInfoBox = document.getElementById('pdf-grid-info');
        const cardGapEl = document.getElementById('pdf_card_gap');
        const warningBox = document.getElementById('pdf-tiling-warning');

        if (isPrecut) {
            if (tilingContainer) tilingContainer.classList.add('hidden');
            if (gridContainer) gridContainer.classList.add('hidden');
            return;
        }

        const pageDims = {
            a4: { w: 210, h: 297 },
            a5: { w: 148, h: 210 },
            a3: { w: 297, h: 420 },
            letter: { w: 215.9, h: 279.4 }
        };

        const selectedDims = pageDims[pageSize] || pageDims.a4;
        const pageW = orientation === 'portrait' ? selectedDims.w : selectedDims.h;
        const pageH = orientation === 'portrait' ? selectedDims.h : selectedDims.w;

        const gridMinMargin = 6;
        const cardGap = cardGapEl ? Math.max(0, parseFloat(cardGapEl.value) || 0) : 0;
        const gridAvailW = pageW - (gridMinMargin * 2);
        const gridAvailH = pageH - (gridMinMargin * 2);
        const gridCols = Math.floor((gridAvailW + cardGap) / (cardW + cardGap));
        const gridRows = Math.floor((gridAvailH + cardGap) / (cardH + cardGap));
        const fitsOnSingleSheet = (gridCols >= 1 && gridRows >= 1);

        if (fitsOnSingleSheet) {
            if (tilingContainer) tilingContainer.classList.add('hidden');
            if (gridContainer) gridContainer.classList.remove('hidden');
            if (orientNote) orientNote.textContent = '';

            if (gridInfoBox) {
                const perPage = gridCols * gridRows;
                const gridW = (gridCols * cardW) + ((gridCols - 1) * cardGap);
                const gridH = (gridRows * cardH) + ((gridRows - 1) * cardGap);
                const marginX = ((pageW - gridW) / 2).toFixed(1);
                const marginY = ((pageH - gridH) / 2).toFixed(1);
                const sheetLabel = pageSize.toUpperCase();
                const gapNote = cardGap === 0
                    ? 'Cards touch along shared cut lines with outer crop marks in the page margins for fast straight-edge cutting.'
                    : `Cards have a ${cardGap} mm gap with crop marks around each card.`;

                gridInfoBox.className = "p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-xs text-emerald-300 space-y-1";
                gridInfoBox.innerHTML = `
                    <div class="font-bold flex items-center gap-1.5 text-emerald-400">
                        <span>✅ ${gridCols}×${gridRows} Grid (${perPage} ${perPage === 1 ? 'component' : 'cards'} per ${sheetLabel} sheet) — 100% Actual Size</span>
                    </div>
                    <p>Centered at <strong>${cardW}×${cardH} mm</strong> with <strong>${marginX} mm</strong> left/right and <strong>${marginY} mm</strong> top/bottom margins. ${gapNote}</p>
                    <p class="text-[11px] text-amber-300/90 pt-0.5 font-medium">💡 <strong>Print Tip:</strong> Choose <strong>"Actual Size / 100%"</strong> in your printer dialog so cards measure exact physical dimensions.</p>
                `;
            }
            return;
        }

        if (gridContainer) gridContainer.classList.add('hidden');

        const margin = 10;
        const availW = pageW - (margin * 2);
        const availH = pageH - (margin * 2);

        const scaleW = availW / cardW;
        const scaleH = availH / cardH;
        const fitScalePercent = Math.round(Math.min(scaleW, scaleH, 1) * 1000) / 10;

        if (tilingContainer) {
            tilingContainer.classList.remove('hidden');

            if (orientNote) {
                if (selectedOption.startsWith('split_')) {
                    const grid = resolveSplitGrid(selectedOption, cardW, cardH);
                    const pieceW = cardW / grid.splitCols;
                    const pieceH = cardH / grid.splitRows;
                    const tileOrient = (pieceW > pieceH) ? 'Landscape' : 'Portrait';
                    orientNote.textContent = `(Auto: ${tileOrient} per sheet)`;
                } else {
                    orientNote.textContent = '';
                }
            }

            if (warningBox) {
                const isTwoSheet = (selectedOption === 'split_2' || selectedOption === 'split_2_margin' || selectedOption === 'split_2_poster' || selectedOption === 'split_2_poster_margin');
                const isMarginMode = (selectedOption === 'split_2_margin' || selectedOption === 'split_2_poster_margin' || selectedOption.endsWith('_margin'));

                if (isTwoSheet && pageSize === 'a4') {
                    const half1 = (cardW >= cardH) ? 'Left Half' : 'Top Half';
                    const half2 = (cardW >= cardH) ? 'Right Half' : 'Bottom Half';
                    warningBox.className = "p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-xs text-emerald-300 space-y-1.5";
                    if (isMarginMode) {
                        warningBox.innerHTML = `
                            <div class="font-bold flex items-center gap-1.5 text-emerald-400">
                                <span>🛡️ 2 Sheets (A3 → 2× A4) — Maximize to Page Margins (Recommended)</span>
                            </div>
                            <p>Scales each half to <strong>take up as much space on each A4 page as possible (~190×268 mm)</strong> inside safe 10mm margins, with dashed seam guides and corner crosshairs:</p>
                            <div class="text-[11px] text-slate-300 bg-slate-950/60 p-2 rounded-lg border border-emerald-500/20 space-y-1">
                                <p>📄 <strong>Sheet 1:</strong> ${half1} (maximized across A4 page with seam guide)</p>
                                <p>📄 <strong>Sheet 2:</strong> ${half2} (maximized across A4 page with seam guide)</p>
                                <p class="text-amber-300/90 pt-0.5 font-medium">💡 <strong>Assembly:</strong> Cut along the dashed line on Sheet 1, align corner crosshairs with Sheet 2, and tape together to form your full A3 board.</p>
                            </div>
                        `;
                    } else {
                        warningBox.innerHTML = `
                            <div class="font-bold flex items-center gap-1.5 text-emerald-400">
                                <span>🎯 2 Sheets (A3 → 2× A4) — Full Bleed / Borderless (Fill Entire A4 Sheets)</span>
                            </div>
                            <p>Scales each half to <strong>fill 100% of the 210×297 mm A4 sheet</strong> edge-to-edge. When placed together, they assemble into an exact full-size A3 board (420×297 mm):</p>
                            <div class="text-[11px] text-slate-300 bg-slate-950/60 p-2 rounded-lg border border-emerald-500/20 space-y-1">
                                <p>📄 <strong>Sheet 1:</strong> ${half1} (fills 100% of A4 page: 210×297 mm)</p>
                                <p>📄 <strong>Sheet 2:</strong> ${half2} (fills 100% of A4 page: 210×297 mm)</p>
                                <p class="text-amber-300/90 pt-0.5 font-medium">💡 <strong>Print Dialog Tip:</strong> In your printer dialog, select <strong>"Actual Size / 100%"</strong> and enable <strong>"Borderless"</strong> printing if your printer supports it.</p>
                            </div>
                        `;
                    }
                } else if (selectedOption === 'actual_1page') {
                    const exceedsSheet = (cardW > pageW || cardH > pageH);
                    if (exceedsSheet) {
                        warningBox.className = "p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-xs text-amber-300 space-y-1";
                        warningBox.innerHTML = `
                            <div class="font-bold flex items-center gap-1.5 text-amber-400">
                                <span>⚠️ Template (${cardW}×${cardH} mm) Exceeds 1 ${pageSize.toUpperCase()} Sheet (${pageW}×${pageH} mm)</span>
                            </div>
                            <p>Your template is larger than a single ${pageSize.toUpperCase()} sheet and will clip at the edges. Select <strong>"2 Sheets (A3 → 2× A4)"</strong> above to print across two ${pageSize.toUpperCase()} sheets!</p>
                        `;
                    } else {
                        warningBox.className = "p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-xs text-emerald-300 space-y-1";
                        warningBox.innerHTML = `
                            <div class="font-bold flex items-center gap-1.5 text-emerald-400">
                                <span>✅ 100% Actual 1:1 Physical Scale (1 Sheet)</span>
                            </div>
                            <p>Exports at <strong>100% 1:1 physical size</strong> on 1 single ${pageSize.toUpperCase()} sheet. When printing your PDF, select <strong>"Actual Size / 100%"</strong> in your printer dialog.</p>
                        `;
                    }
                } else if (selectedOption === 'fit') {
                    warningBox.className = "p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-xs text-amber-300 space-y-1";
                    warningBox.innerHTML = `
                        <div class="font-bold flex items-center gap-1.5 text-amber-400">
                            <span>⚠️ Scaling Warning (${fitScalePercent}% Scale)</span>
                        </div>
                        <p>Scale to Fit will shrink your <strong>${cardW}×${cardH} mm</strong> design down to <strong>${fitScalePercent}%</strong> size to squeeze inside 10mm printer margins on a single sheet. Do not use if you want 100% actual scale!</p>
                        <p class="text-[11px] text-amber-200/80 mt-1">👉 To print as an A3 board across two sheets, select <strong>"2 Sheets (A3 → 2× A4)"</strong> above.</p>
                    `;
                } else {
                    const grid = resolveSplitGrid(selectedOption, cardW, cardH);
                    const totalSheets = grid.splitCols * grid.splitRows;

                    warningBox.className = "p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-xs text-emerald-300 space-y-1";
                    warningBox.innerHTML = `
                        <div class="font-bold flex items-center gap-1.5 text-emerald-400">
                            <span>✅ ${totalSheets} Sheets Assembly Grid (${grid.splitCols}×${grid.splitRows})</span>
                        </div>
                        <p>Splits your canvas across <strong>${totalSheets} sheets</strong>, scaling each quadrant to take up the full printable area with registration crosshairs and dashed seam guides.</p>
                    `;
                }
            }
        }
    }

    window.exportPdf = {
        generatePdf,
        checkTilingVisibility,
        drawPageCropMarks,
        drawOverlapGuidelines,
        loadImage
    };
})();
