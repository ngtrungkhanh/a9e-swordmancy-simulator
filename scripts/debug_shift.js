const { app, nativeImage } = require('electron');
const path = require('path');
const { getActiveConfig } = require('../electron/config.js');
const { SMALL_UI_TEMPLATES, normalizeComponent } = require('../electron/ocr.js');

app.whenReady().then(() => {
    const imgPath = path.join(__dirname, '..', 'bug_reports', 'screenshot_2026-06-27T17-31-25-971Z.png');
    const img = nativeImage.createFromPath(imgPath);
    const size = img.getSize();
    const config = getActiveConfig(size.width, size.height);
    const bitmap = img.toBitmap();
    
    const dc = config.deckCounts[3];
    const cropW = dc.width;
    const cropH = dc.height;
    
    const cropPixels = new Uint8Array(cropW * cropH * 4);
    for (let cy = 0; cy < cropH; cy++) {
        for (let cx = 0; cx < cropW; cx++) {
            const srcIdx = ((dc.y + cy) * size.width + (dc.x + cx)) * 4;
            const destIdx = (cy * cropW + cx) * 4;
            cropPixels[destIdx] = bitmap[srcIdx];
            cropPixels[destIdx+1] = bitmap[srcIdx+1];
            cropPixels[destIdx+2] = bitmap[srcIdx+2];
            cropPixels[destIdx+3] = bitmap[srcIdx+3];
        }
    }
    
    const cropBuffer = new Uint8Array(cropW * cropH);
    for (let i = 0; i < cropW * cropH; i++) {
        const val = (cropPixels[i*4] + cropPixels[i*4+1] + cropPixels[i*4+2]) / 3;
        cropBuffer[i] = val <= 110 ? 1 : 0;
    }
    
    // Connected component
    const visited = new Uint8Array(cropW * cropH);
    let best = null;
    for (let y = 0; y < cropH; y++) {
        for (let x = 0; x < cropW; x++) {
            const startIdx = y * cropW + x;
            if (visited[startIdx] || cropBuffer[startIdx] !== 1) continue;
            
            const stack = [startIdx];
            visited[startIdx] = 1;
            const pixels = [];
            let minX = x, maxX = x, minY = y, maxY = y;
            
            while (stack.length > 0) {
                const idx = stack.pop();
                const cx = idx % cropW;
                const cy = Math.floor(idx / cropW);
                pixels.push(idx);
                
                if (cx < minX) minX = cx;
                if (cx > maxX) maxX = cx;
                if (cy < minY) minY = cy;
                if (cy > maxY) maxY = cy;
                
                for (let dy = -1; dy <= 1; dy++) {
                    for (let dx = -1; dx <= 1; dx++) {
                        if (dx === 0 && dy === 0) continue;
                        const nx = cx + dx;
                        const ny = cy + dy;
                        if (nx < 0 || nx >= cropW || ny < 0 || ny >= cropH) continue;
                        const nextIdx = ny * cropW + nx;
                        if (!visited[nextIdx] && cropBuffer[nextIdx] === 1) {
                            visited[nextIdx] = 1;
                            stack.push(nextIdx);
                        }
                    }
                }
            }
            
            const w = maxX - minX + 1;
            const h = maxY - minY + 1;
            if (pixels.length > 6) {
                best = { pixels, minX, maxX, minY, maxY, w, h };
            }
        }
    }
    
    const normMask = normalizeComponent(best, cropW, cropH);
    
    console.log('--- Shifted IoU matching details ---');
    for (const [digit, template] of Object.entries(SMALL_UI_TEMPLATES)) {
        let maxIoU = 0;
        let bestDy = 0, bestDx = 0;
        
        for (let dy = -4; dy <= 4; dy++) {
            for (let dx = -2; dx <= 2; dx++) {
                const iou = getShiftedIoU(normMask, template, dy, dx);
                if (iou > maxIoU) {
                    maxIoU = iou;
                    bestDy = dy;
                    bestDx = dx;
                }
            }
        }
        
        console.log(`Digit ${digit}: Max IoU = ${maxIoU.toFixed(4)} (dy=${bestDy}, dx=${bestDx})`);
    }
    
    app.exit(0);
});

function getShiftedIoU(inputMask, templateRows, dy, dx) {
    let intersection = 0;
    let union = 0;
    
    for (let y = 0; y < 48; y++) {
        const targetY = y + dy;
        const templateRow = templateRows[y];
        
        if (targetY < 0 || targetY >= 48) {
            union += popcount(templateRow);
            continue;
        }
        
        let inputRow = inputMask[targetY];
        if (dx > 0) {
            inputRow = inputRow >>> dx;
        } else if (dx < 0) {
            inputRow = inputRow << (-dx);
        }
        
        const inter = inputRow & templateRow;
        const uni = inputRow | templateRow;
        
        intersection += popcount(inter);
        union += popcount(uni);
    }
    
    return union > 0 ? intersection / union : 0;
}

function popcount(v) {
    v = v - ((v >> 1) & 0x55555555);
    v = (v & 0x33333333) + ((v >> 2) & 0x33333333);
    return ((v + (v >> 4) & 0x0F0F0F0F) * 0x01010101) >> 24;
}
