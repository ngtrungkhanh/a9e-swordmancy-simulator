/**
 * ocr.js
 * Module hỗ trợ nhận diện chữ số thẻ bài bằng phương pháp khớp mẫu (Template Matching).
 * Hỗ trợ chạy trong cả Renderer Process (HTML script tag) và Main Process (CommonJS require).
 */

const OCR_TEMPLATES = {
    '1': [
        // Mẫu A (num_0.png)
        [
            0x00000000, 0x00000000, 0x00000000, 0x00003fc0, 0x0000ffc0, 0x0003ffc0, 0x0007ffc0, 0x001fffc0,
            0x003fffc0, 0x00ffffc0, 0x03ffffc0, 0x03ffffc0, 0x01ffffc0, 0x01ffffc0, 0x01ffffc0, 0x01ffffc0,
            0x00ffffc0, 0x00f9ffc0, 0x0061ffc0, 0x0001ffc0, 0x0001ffc0, 0x0001ffc0, 0x0001ffc0, 0x0001ffc0,
            0x0001ffc0, 0x0001ffc0, 0x0001ffc0, 0x0001ffc0, 0x0001ffc0, 0x0001ffc0, 0x0001ffc0, 0x0001ffc0,
            0x0001ffc0, 0x0001ffc0, 0x0001ffc0, 0x0001ffc0, 0x0001ffc0, 0x0001ffc0, 0x0001ffc0, 0x0001ffc0,
            0x0001ffc0, 0x0001ffc0, 0x0001ffc0, 0x0001ffc0, 0x0001ffc0, 0x00000000, 0x00000000, 0x00000000
        ],
        // Mẫu B (num_4.png)
        [
            0x00000000, 0x00000000, 0x00000000, 0x00003fc0, 0x00007fc0, 0x0001ffc0, 0x0007ffc0, 0x001fffc0,
            0x003fffc0, 0x00ffffc0, 0x03ffffc0, 0x03ffffc0, 0x01ffffc0, 0x01ffffc0, 0x01ffffc0, 0x00ffffc0,
            0x00ffffc0, 0x0079ffc0, 0x0071ffc0, 0x0001ffc0, 0x0001ffc0, 0x0001ffc0, 0x0001ffc0, 0x0001ffc0,
            0x0001ffc0, 0x0001ffc0, 0x0000ffc0, 0x0000ffc0, 0x0000ffc0, 0x0000ffc0, 0x0000ffc0, 0x0000ffc0,
            0x0000ffc0, 0x0000ffc0, 0x0000ffc0, 0x0000ffc0, 0x0000ffc0, 0x0000ffc0, 0x0000ffc0, 0x0000ffc0,
            0x0000ffc0, 0x0000ffc0, 0x0001ffc0, 0x0001ffc0, 0x0000ffc0, 0x00000000, 0x00000000, 0x00000000
        ]
    ],
    '2': [
        // Mẫu (num_2.png)
        [
            0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x0007e000,
            0x001ff800, 0x007ffe00, 0x01ffff80, 0x03ffff80, 0x07ffffc0, 0x0fffffe0, 0x1fffffe0, 0x1ff87fe0,
            0x0fe03fe0, 0x03e01fe0, 0x00c01fe0, 0x00003fe0, 0x00003fe0, 0x00007fe0, 0x0000ffe0, 0x0001ff80,
            0x0003ff80, 0x000fff00, 0x000ffe00, 0x003ffc00, 0x003ff800, 0x00ffe000, 0x01ffe000, 0x07ff0000,
            0x0fff0000, 0x1ffffff8, 0x1ffffff8, 0x1ffffff8, 0x1ffffff8, 0x1ffffff8, 0x1ffffff8, 0x1ffffff8,
            0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000
        ]
    ],
    '3': [
        // Mẫu (num_1.png)
        [
            0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x000ff800,
            0x003ffc00, 0x007ffe00, 0x01ffff80, 0x03ffffc0, 0x07ffffe0, 0x0fffffe0, 0x0ffffff0, 0x1ff03ff0,
            0x03e01ff0, 0x00c01ff0, 0x00001ff0, 0x00003fe0, 0x000fffe0, 0x000fffc0, 0x000fff80, 0x000fff00,
            0x000fff80, 0x000fffe0, 0x000fffe0, 0x00001ff8, 0x00001ff8, 0x00400ff8, 0x00c00ff8, 0x07e00ff8,
            0x1ff01ff8, 0x1ffffff8, 0x0ffffff8, 0x0ffffff0, 0x03ffffe0, 0x03ffffe0, 0x00ffff80, 0x007fff00,
            0x00030000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000
        ]
    ],
    '4': [
        // Mẫu thực tế từ ảnh chụp game
        [
            0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000,
            0x00000000, 0x0001fe00, 0x0003fe00, 0x0003fc00, 0x0007f800, 0x000ff800, 0x000ff000, 0x001fe000,
            0x003fe000, 0x003fe000, 0x007f8000, 0x007f8000, 0x007f8000, 0x00ff0000, 0x01ff7f80, 0x01fe7f80,
            0x03fc7f80, 0x07fc7f80, 0x07f87fc0, 0x0ffffff8, 0x0ffffff8, 0x1ffffff8, 0x1ffffff8, 0x1ffffff8,
            0x1ffffff8, 0x1ffffff8, 0x00007fc0, 0x00007f80, 0x00007f80, 0x00007f80, 0x00007fc0, 0x00000000,
            0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000
        ]
    ],
    '5': [
        // Mẫu (num_3.png)
        [
            0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x01ffffe0, 0x03fffff0,
            0x03fffff0, 0x03fffff0, 0x03ffffe0, 0x03fffff0, 0x03fffff0, 0x03fffff0, 0x03fffff0, 0x07fc0000,
            0x07fc0000, 0x07fc0000, 0x07ffff00, 0x07ffff00, 0x07ffff80, 0x07ffffe0, 0x0fffffe0, 0x0ffffff0,
            0x0ffffff8, 0x07fffff8, 0x03f83ff8, 0x00601ff8, 0x00000ff8, 0x00000ff8, 0x00600ff8, 0x00600ff8,
            0x03f01ff8, 0x0ff83ff8, 0x1ffdfff8, 0x0ffffff8, 0x07fffff0, 0x07ffffe0, 0x03ffffc0, 0x01ffff80,
            0x007fff00, 0x000fe000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000
        ]
    ]
};
const SMALL_UI_TEMPLATES = {
    '0': [
        [
            0, 0, 0, 0, 0, 0, 0, 0, 1046528, 1046528, 8388352, 67108832, 67108832, 67108832, 133963760, 133963760, 133171184, 535824376, 535824376, 535824376, 535824376, 535824376, 535824376, 535824376, 535824376, 535824376, 535824376, 535824376, 535824376, 535824376, 535824368, 535824368, 133171184, 133963760, 67108832, 67108832, 67108832, 8388352, 8388352, 1046528, 0, 0, 0, 0, 0, 0, 0, 0
        ],
        [
            0, 0, 0, 0, 0, 0, 57344, 57344, 57344, 8388352, 8388352, 8388352, 67108832, 67108832, 67108832, 67108832, 67108832, 67108856, 67108856, 67108856, 67108856, 67108856, 536870904, 536870904, 536870904, 536870904, 536870904, 536870904, 536870904, 536870904, 67108856, 67108856, 67108856, 67108856, 67108856, 67108832, 67108832, 67108832, 67108832, 67108832, 8388352, 8388352, 0, 0, 0, 0, 0, 0
        ]
    ],
    '1': [
        [
            0, 0, 0, 8380416, 8380416, 8380416, 8380416, 8380416, 8380416, 8380416, 8380416, 8380416, 8380416, 8380416, 8380416, 8380416, 8380416, 8380416, 8380416, 8380416, 8380416, 8380416, 8388096, 8388096, 8388096, 8388096, 8388096, 8388096, 8388096, 8388096, 8388096, 8388096, 8388096, 8388096, 8388096, 8388096, 8388096, 8388096, 8388096, 8388096, 8388096, 8388096, 8388096, 8388096, 8388096, 0, 0, 0
        ],
        [
            0, 0, 0, 7680, 7680, 7680, 65024, 65024, 261632, 261632, 1048064, 1048064, 1048064, 8330752, 8330752, 8134144, 8134144, 7680, 7680, 7680, 7680, 7680, 7680, 7680, 7680, 7680, 7680, 7680, 7680, 7680, 7680, 7680, 7680, 7680, 7680, 7680, 7680, 7680, 7680, 7680, 7680, 7680, 7680, 7680, 7680, 0, 0, 0
        ]
    ],
    '2': [
        [
            0, 0, 0, 0, 0, 0, 4193792, 4193792, 16777088, 67108832, 67108832, 133697520, 130023920, 528482808, 528482808, 8388856, 248, 248, 248, 248, 496, 496, 2032, 4064, 8064, 8064, 32512, 65024, 260096, 260096, 1040384, 4161536, 8323072, 8323072, 16515072, 66584576, 66584576, 133169152, 134217720, 134217720, 134217720, 134217720, 0, 0, 0, 0, 0, 0
        ],
        [
            0, 0, 0, 0, 0, 0, 0, 0, 536870904, 536870904, 536870904, 536870904, 536870904, 536809464, 535822840, 532934904, 532934904, 529004664, 533723256, 536870520, 536870520, 536870520, 536868984, 536868984, 536869112, 536863224, 536840184, 536840184, 536809464, 536641528, 535887864, 535887864, 532938744, 529006584, 528482424, 528482424, 528482424, 536870904, 536870904, 0, 0, 0, 0, 0, 0, 0, 0, 0
        ]
    ],
    '3': [
        0, 0, 0, 0, 0, 0, 1048320, 1048320, 8388576, 16777200, 16777200, 66586616, 130023672, 130023672, 130023672, 8388728, 120, 248, 248, 240, 496, 496, 262016, 261888, 262112, 262112, 2032, 248, 248, 248, 120, 120, 125829240, 125829240, 532676856, 130023928, 130023928, 133695472, 67108848, 16777088, 16777088, 4194048, 0, 0, 0, 0, 0, 0
    ],
    '4': [
        0, 0, 0, 0, 0, 0, 0, 0, 65408, 65408, 65408, 130944, 524160, 511872, 511872, 1019776, 2068352, 2035584, 4067200, 4067200, 16256896, 33034112, 32509824, 65015680, 65015680, 132124544, 130027392, 520097664, 536870904, 536870904, 536870904, 536870904, 536870904, 3968, 3968, 3968, 3968, 3968, 3968, 3968, 0, 0, 0, 0, 0, 0, 0, 0
    ],
    '5': [
        0, 0, 0, 0, 0, 16777184, 16777184, 16777184, 67108832, 67108832, 67108832, 62914560, 62914560, 62914560, 62914560, 62914560, 125829120, 125829120, 126089216, 130023168, 130023168, 134217600, 133988320, 130025456, 130025456, 8389104, 504, 248, 248, 248, 248, 50331896, 50331896, 528482808, 532677104, 532677104, 133171184, 67108832, 16777088, 16777088, 8388096, 229376, 0, 0, 0, 0, 0, 0
    ],
    '6': [
        0, 0, 0, 0, 0, 0, 64512, 64512, 126976, 258048, 516096, 516096, 507904, 2031616, 4128768, 4128768, 8257536, 33292288, 33160704, 67108800, 67108800, 134217696, 133959664, 132121080, 132121080, 534774264, 532676856, 532676856, 532676856, 532676856, 532676856, 532676856, 532677112, 532677112, 132121080, 133694448, 67108832, 67108832, 33554368, 4194048, 245760, 0, 0, 0, 0, 0, 0, 0
    ],
    '7': [
        0, 0, 0, 0, 0, 0, 536870904, 536870904, 536870904, 536870904, 536870904, 536870904, 240, 496, 992, 992, 992, 4032, 4032, 7936, 7936, 7936, 15872, 64512, 64512, 64512, 126976, 126976, 126976, 253952, 253952, 507904, 507904, 507904, 2031616, 4063232, 4063232, 4063232, 8126464, 8126464, 33030144, 0, 0, 0, 0, 0, 0, 0
    ],
    '8': [
        0, 0, 0, 0, 0, 1044480, 1044480, 8388352, 16777088, 16777088, 66586592, 130023920, 130023664, 130023664, 125829360, 125829360, 125829360, 125829360, 130023920, 66062304, 66062304, 16547712, 4193792, 8388096, 8388096, 67108736, 133695472, 532677112, 532677112, 528482552, 528482424, 520093816, 520093816, 520093816, 528482552, 528482552, 528482552, 532677112, 133701616, 133701616, 67108832, 8388352, 229376, 0, 0, 0, 0, 0
    ],
    '9': [
        0, 0, 0, 0, 0, 0, 0, 0, 1046528, 1046528, 16776960, 67108736, 67108736, 134217696, 133971952, 133971952, 535830512, 535824368, 535824368, 534775792, 535824376, 535824376, 535824376, 536610808, 134217720, 134217720, 134217712, 67108848, 67108848, 8374256, 8176, 8176, 8160, 50397152, 67108736, 67108736, 67106816, 67106816, 67106816, 67092480, 0, 0, 0, 0, 0, 0, 0, 0
    ]
};

/**
 * Đếm số bit 1 trong số nguyên 32-bit (popcount)
 */
function popcount(v) {
    v = v - ((v >> 1) & 0x55555555);
    v = (v & 0x33333333) + ((v >> 2) & 0x33333333);
    return ((v + (v >> 4) & 0x0F0F0F0F) * 0x01010101) >> 24;
}

/**
 * Trích xuất thành phần liên thông chữ số lớn nhất từ ảnh nhị phân
 */
function getLargestDigitComponent(cropBuffer, cropW, cropH) {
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
            const count = pixels.length;
            
            // Giới hạn chữ số: tối thiểu 30px sáng, kích thước phù hợp chữ số card
            const looksLikeDigit = count >= 30 && w >= 4 && h >= 12 && w <= 65 && h <= 80;
            if (!looksLikeDigit) continue;

            // Chữ số thẻ bài nằm gần trung tâm vùng crop hơn là phần chân viền dưới
            const centerY = (minY + maxY) / 2;
            const score = count - Math.max(0, centerY - cropH * 0.65) * 4;
            if (!best || score > best.score) {
                best = { pixels, minX, maxX, minY, maxY, w, h, count, score };
            }
        }
    }

    if (!best) return null;

    const componentBuffer = new Uint8Array(cropW * cropH);
    best.pixels.forEach(idx => {
        componentBuffer[idx] = 1;
    });
    return { buffer: componentBuffer, details: best };
}

/**
 * Co dãn giữ nguyên tỷ lệ và căn giữa chữ số về khung 32x48
 */
function normalizeComponent(bestComponent, cropW, cropH) {
    const { pixels, minX, maxX, minY, maxY, w, h } = bestComponent;
    
    // Tạo mặt nạ khít bounding box của chữ số
    const bbMask = new Uint8Array(w * h);
    pixels.forEach(idx => {
        const cx = idx % cropW;
        const cy = Math.floor(idx / cropW);
        const bx = cx - minX;
        const by = cy - minY;
        bbMask[by * w + bx] = 1;
    });

    const targetW = 32;
    const targetH = 48;
    const padding = 3; // Lề an toàn xung quanh
    
    const destMask = new Uint32Array(targetH); // Lưu trữ dưới dạng mảng 48 dòng, mỗi dòng 1 số nguyên 32-bit
    
    const innerW = targetW - 2 * padding;
    const innerH = targetH - 2 * padding;
    
    const scaleX = innerW / w;
    const scaleY = innerH / h;
    const scale = Math.min(scaleX, scaleY);
    
    const scaledW = Math.round(w * scale);
    const scaledH = Math.round(h * scale);
    
    const startX = Math.floor((targetW - scaledW) / 2);
    const startY = Math.floor((targetH - scaledH) / 2);
    
    for (let dy = 0; dy < scaledH; dy++) {
        let rowVal = 0;
        for (let dx = 0; dx < scaledW; dx++) {
            const sx = Math.min(w - 1, Math.floor(dx / scale));
            const sy = Math.min(h - 1, Math.floor(dy / scale));
            if (bbMask[sy * w + sx] === 1) {
                const posX = startX + dx;
                rowVal |= (1 << (31 - posX));
            }
        }
        destMask[startY + dy] = rowVal >>> 0;
    }
    
    return destMask;
}

/**
 * Thuật toán so khớp mẫu chính thức dùng IoU
 */
function matchTemplate(inputMask, templates = OCR_TEMPLATES) {
    const results = {};
    let bestDigit = null;
    let bestScore = -1;
    
    Object.keys(templates).forEach(digitStr => {
        // Hỗ trợ cả mảng 2D (OCR_TEMPLATES có nhiều mẫu) và mảng 1D (SMALL_UI_TEMPLATES chỉ có 1 mẫu)
        const templateList = Array.isArray(templates[digitStr][0]) ? templates[digitStr] : [templates[digitStr]];
        let maxIoUForDigit = 0;
        
        templateList.forEach(templateRows => {
            let intersection = 0;
            let union = 0;
            
            for (let y = 0; y < 48; y++) {
                const inputRow = inputMask[y];
                const templateRow = templateRows[y];
                
                const inter = inputRow & templateRow;
                const uni = inputRow | templateRow;
                
                intersection += popcount(inter);
                union += popcount(uni);
            }
            
            const iou = union > 0 ? intersection / union : 0;
            if (iou > maxIoUForDigit) {
                maxIoUForDigit = iou;
            }
        });
        
        results[digitStr] = Number(maxIoUForDigit.toFixed(4));
        if (maxIoUForDigit > bestScore) {
            bestScore = maxIoUForDigit;
            bestDigit = parseInt(digitStr);
        }
    });
    
    // Tính margin (khoảng cách điểm của số tốt nhất so với số tốt nhì)
    const sortedScores = Object.values(results).sort((a, b) => b - a);
    const margin = sortedScores.length > 1 ? sortedScores[0] - sortedScores[1] : sortedScores[0];
    
    return {
        digit: bestDigit,
        confidence: bestScore,
        margin: margin,
        scores: results
    };
}

/**
 * Phân loại chữ số thẻ bài từ vùng cắt
 */
function classifyCardDigitFromCrop(cropPixels, cropW, cropH) {
    // 1. Chạy nhị phân hóa với ngưỡng cứng 110 trước
    let cropBuffer = new Uint8Array(cropW * cropH);
    let totalLuminance = 0;
    
    for (let cy = 0; cy < cropH; cy++) {
        for (let cx = 0; cx < cropW; cx++) {
            const srcIdx = (cy * cropW + cx) * 4;
            const r = cropPixels[srcIdx];
            const g = cropPixels[srcIdx+1];
            const b = cropPixels[srcIdx+2];
            const val = (r + g + b) / 3;
            totalLuminance += val;
            
            if (val <= 110) {
                cropBuffer[cy * cropW + cx] = 1;
            }
        }
    }
    
    let comp = getLargestDigitComponent(cropBuffer, cropW, cropH);
    let usedAdaptive = false;
    let thresholdUsed = 110;
    
    // 2. Dự phòng: Nếu không trích xuất được khối liên thông phù hợp, thử ngưỡng động thích ứng
    if (!comp) {
        const mean = totalLuminance / (cropW * cropH);
        let sqSum = 0;
        for (let cy = 0; cy < cropH; cy++) {
            for (let cx = 0; cx < cropW; cx++) {
                const srcIdx = (cy * cropW + cx) * 4;
                const val = (cropPixels[srcIdx] + cropPixels[srcIdx+1] + cropPixels[srcIdx+2]) / 3;
                sqSum += (val - mean) ** 2;
            }
        }
        const stdDev = Math.sqrt(sqSum / (cropW * cropH));
        thresholdUsed = Math.round(Math.min(130, mean - 0.55 * stdDev));
        
        cropBuffer = new Uint8Array(cropW * cropH);
        for (let cy = 0; cy < cropH; cy++) {
            for (let cx = 0; cx < cropW; cx++) {
                const srcIdx = (cy * cropW + cx) * 4;
                const val = (cropPixels[srcIdx] + cropPixels[srcIdx+1] + cropPixels[srcIdx+2]) / 3;
                if (val <= thresholdUsed) {
                    cropBuffer[cy * cropW + cx] = 1;
                }
            }
        }
        comp = getLargestDigitComponent(cropBuffer, cropW, cropH);
        usedAdaptive = true;
    }
    
    if (!comp) {
        return { digit: null, reason: 'no digit component found' };
    }
    
    // 3. Chuẩn hóa hình dạng về 32x48
    const normMask = normalizeComponent(comp.details, cropW, cropH);
    
    // 4. Khớp mẫu theo thuật toán IoU
    const match = matchTemplate(normMask);
    
    // Ngưỡng lọc độ tin cậy và khoảng cách điểm chênh lệch
    const minConfidence = 0.45;
    const minMargin = 0.06;
    
    const isAccepted = match.confidence >= minConfidence && match.margin >= minMargin;
    
    const resultObj = {
        digit: isAccepted ? match.digit : null,
        darkPixels: comp.details.count,
        minX: comp.details.minX,
        maxX: comp.details.maxX,
        minY: comp.details.minY,
        maxY: comp.details.maxY,
        w: comp.details.w,
        h: comp.details.h,
        confidence: match.confidence,
        margin: match.margin,
        scores: match.scores,
        threshold: thresholdUsed,
        adaptive: usedAdaptive
    };
    
    if (!isAccepted) {
        resultObj.reason = `rejected bestScore=${match.confidence.toFixed(2)} margin=${match.margin.toFixed(2)}`;
    }
    
    return resultObj;
}

/**
 * Phân loại chữ số nhỏ tĩnh ở đầu và cột phải từ vùng cắt
 */
function classifySmallUiDigitFromCrop(cropPixels, cropW, cropH) {
    // 1. Nhị phân hóa với ngưỡng cứng 110 (UI phẳng tĩnh không loang sáng)
    const cropBuffer = new Uint8Array(cropW * cropH);
    for (let cy = 0; cy < cropH; cy++) {
        for (let cx = 0; cx < cropW; cx++) {
            const srcIdx = (cy * cropW + cx) * 4;
            const r = cropPixels[srcIdx];
            const g = cropPixels[srcIdx+1];
            const b = cropPixels[srcIdx+2];
            const val = (r + g + b) / 3;
            if (val <= 110) {
                cropBuffer[cy * cropW + cx] = 1;
            }
        }
    }

    // 2. Tìm connected component lớn nhất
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
                const flatIndex = cy * cropW + cx;
                pixels.push(flatIndex);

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
            const count = pixels.length;
            
            const scale = cropH >= 35 ? (cropH / 40) : (cropH / 20);
            const minCount = Math.max(6, Math.round(10 * scale));
            const looksLikeDigit = count >= minCount && w >= 3 && h >= 8 && w <= 25 && h <= 32;
            if (!looksLikeDigit) continue;

            const score = count;
            if (!best || score > best.score) {
                best = { pixels, minX, maxX, minY, maxY, w, h, count, score };
            }
        }
    }

    if (!best) {
        return { digit: null, reason: 'no small digit component found' };
    }

    // 3. Chuẩn hóa hình dạng về 32x48
    const normMask = normalizeComponent(best, cropW, cropH);

    // 4. Khớp mẫu dùng SMALL_UI_TEMPLATES
    const match = matchTemplate(normMask, SMALL_UI_TEMPLATES);

    // Bộ lọc chấp nhận kết quả
    const minConfidence = 0.45;
    const minMargin = 0.05;
    const isAccepted = match.confidence >= minConfidence && match.margin >= minMargin;
    
    const resultObj = {
        digit: isAccepted ? match.digit : null,
        darkPixels: best.count,
        minX: best.minX,
        maxX: best.maxX,
        minY: best.minY,
        maxY: best.maxY,
        w: best.w,
        h: best.h,
        confidence: match.confidence,
        margin: match.margin,
        scores: match.scores
    };

    if (!isAccepted) {
        resultObj.reason = `rejected bestScore=${match.confidence.toFixed(2)} margin=${match.margin.toFixed(2)}`;
    }

    return resultObj;
}

/**
 * Kiểm tra xem thẻ bài có đang được lật mặt lên hay không
 */
function isFaceCardSlot(imageSource, cardPos, activeConfig) {
    // 1. Kiểm tra dải màu đen ở trên để xác định thẻ lật (giữ nguyên logic gốc)
    const rel = activeConfig.cardFaceStripRelative || { xOffset: 0, yOffset: 10, width: 300, height: 50 };
    const stripX = cardPos.x + rel.xOffset;
    const stripY = cardPos.y + rel.yOffset;
    const stripW = rel.width;
    const stripH = rel.height;
    const pixels = imageSource.getCrop(stripX, stripY, stripW, stripH);
    let stripPixels = 0;

    for (let i = 0; i < stripW * stripH; i++) {
        const idx = i * 4;
        const val = (pixels[idx] + pixels[idx + 1] + pixels[idx + 2]) / 3;
        if (val < 85) {
            stripPixels++;
        }
    }

    const minStripPixels = Math.max(10, Math.round(stripW * stripH * 0.00533));
    const hasStrip = stripPixels > minStripPixels;

    // 2. Kiểm tra độ sáng nền trắng trong vùng chữ số để loại bỏ 100% khe trống màu tối
    const numRel = activeConfig.cardNumberRelative || { xOffset: 295, yOffset: 0, width: 75, height: 90 };
    const numX = cardPos.x + numRel.xOffset;
    const numY = cardPos.y + numRel.yOffset;
    const numW = numRel.width;
    const numH = numRel.height;
    const numPixels = imageSource.getCrop(numX, numY, numW, numH);
    let brightPixels = 0;
    
    for (let i = 0; i < numW * numH; i++) {
        const idx = i * 4;
        const val = (numPixels[idx] + numPixels[idx+1] + numPixels[idx+2]) / 3;
        if (val > 150) { // Nền trắng sáng của lá bài
            brightPixels++;
        }
    }
    
    const minBrightPixels = Math.round(numW * numH * 0.50); // Yêu cầu ít nhất 50% diện tích vùng chữ số sáng trắng
    const hasBrightBg = brightPixels > minBrightPixels;

    return { isFace: hasStrip && hasBrightBg, stripPixels, brightPixels };
}

/**
 * Quét chữ số nhỏ trong một vùng xác định
 */
function scanDigitInRegion(imageSource, xStart, yStart, xEnd, yEnd) {
    const w = xEnd - xStart;
    const h = yEnd - yStart;
    const cropPixels = imageSource.getCrop(xStart, yStart, w, h);
    const result = classifySmallUiDigitFromCrop(cropPixels, w, h);
    return result;
}

/**
 * Quét chữ số nhỏ trong một vùng rộng bằng cách duyệt tất cả connected components
 * và chọn component khớp tốt nhất theo Template Matching.
 */
function scanDigitInWideRegion(imageSource, xStart, yStart, xEnd, yEnd) {
    const w = xEnd - xStart;
    const h = yEnd - yStart;
    const cropPixels = imageSource.getCrop(xStart, yStart, w, h);
    
    const cropBuffer = new Uint8Array(w * h);
    for (let cy = 0; cy < h; cy++) {
        for (let cx = 0; cx < w; cx++) {
            const srcIdx = (cy * w + cx) * 4;
            const val = (cropPixels[srcIdx] + cropPixels[srcIdx+1] + cropPixels[srcIdx+2]) / 3;
            if (val <= 110) {
                cropBuffer[cy * w + cx] = 1;
            }
        }
    }
    
    const visited = new Uint8Array(w * h);
    const candidates = [];
    const scale = h >= 35 ? (h / 40) : (h / 20);
    const minCount = Math.max(6, Math.round(10 * scale));
    
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const startIdx = y * w + x;
            if (visited[startIdx] || cropBuffer[startIdx] !== 1) continue;
            
            const stack = [startIdx];
            visited[startIdx] = 1;
            const pixels = [];
            let minX = x, maxX = x, minY = y, maxY = y;
            
            while (stack.length > 0) {
                const idx = stack.pop();
                const cx = idx % w;
                const cy = Math.floor(idx / w);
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
                        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
                        const nextIdx = ny * w + nx;
                        if (!visited[nextIdx] && cropBuffer[nextIdx] === 1) {
                            visited[nextIdx] = 1;
                            stack.push(nextIdx);
                        }
                    }
                }
            }
            
            const cw = maxX - minX + 1;
            const ch = maxY - minY + 1;
            const count = pixels.length;
            
            const looksLikeDigit = count >= minCount && cw >= 3 && ch >= 8 && cw <= 25 && ch <= 32;
            if (looksLikeDigit) {
                candidates.push({ pixels, minX, maxX, minY, maxY, w: cw, h: ch, count });
            }
        }
    }
    
    let bestResult = { digit: null, confidence: -1, margin: -1 };
    candidates.forEach(comp => {
        const normMask = normalizeComponent(comp, w, h);
        const match = matchTemplate(normMask, SMALL_UI_TEMPLATES);
        const minConfidence = 0.45;
        const minMargin = 0.05;
        const isAccepted = match.confidence >= minConfidence && match.margin >= minMargin;
        if (isAccepted && match.confidence > bestResult.confidence) {
            bestResult = {
                digit: match.digit,
                confidence: match.confidence,
                margin: match.margin
            };
        }
    });
    return bestResult;
}

/**
 * Quét toàn bộ trạng thái UI game từ nguồn ảnh
 */
function scanFullState(imageSource, activeConfig) {
    const remainingDeck = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

    // 1. Quét số lượng bài còn lại trong túi bên phải
    activeConfig.deckCounts.forEach((dc, idx) => {
        const cropW = dc.width;
        const cropH = dc.height;
        const cropX = dc.x;
        const cropY = dc.y;

        const cropPixels = imageSource.getCrop(cropX, cropY, cropW, cropH);
        const result = classifySmallUiDigitFromCrop(cropPixels, cropW, cropH);
        remainingDeck[idx+1] = result.digit !== null ? result.digit : 0;
    });

    // 2. Quét 5 khe bài ở giữa sân
    const scannedSlots = Array(5).fill(null);
    const slotsConfidence = Array(5).fill(1.0);
    const slotDetections = Array(5).fill(null);

    activeConfig.cards.forEach((cardPos, cardIdx) => {
        const faceCheck = isFaceCardSlot(imageSource, cardPos, activeConfig);
        if (!faceCheck.isFace) {
            return;
        }

        const cropX = cardPos.x + activeConfig.cardNumberRelative.xOffset;
        const cropY = cardPos.y + activeConfig.cardNumberRelative.yOffset;
        const cropW = activeConfig.cardNumberRelative.width;
        const cropH = activeConfig.cardNumberRelative.height;

        const cropPixels = imageSource.getCrop(cropX, cropY, cropW, cropH);
        const result = classifyCardDigitFromCrop(cropPixels, cropW, cropH);
        if (result.digit !== null) {
            scannedSlots[cardIdx] = result.digit;
        }
        slotsConfidence[cardIdx] = result.confidence !== undefined ? result.confidence : 0;
        slotDetections[cardIdx] = result;
    });

    // 3. Quét trạng thái Nhân Đôi điểm (x2)
    const dsConfig = activeConfig.doubleSwitch;
    const dsPixels = imageSource.getCrop(dsConfig.x, dsConfig.y, dsConfig.width, dsConfig.height);
    let whitePixels = 0;
    for (let i = 0; i < dsConfig.width * dsConfig.height; i++) {
        if (dsPixels[i*4] > 220 && dsPixels[i*4+1] > 220 && dsPixels[i*4+2] > 220) {
            whitePixels++;
        }
    }
    const isDoubled = whitePixels > Math.max(20, Math.round(dsConfig.width * dsConfig.height * 0.026));

    // 4. Quét chữ Double active capsule để nhận diện mode
    const capConfig = activeConfig.doubleSwitchCapsule;
    const capPixels = imageSource.getCrop(capConfig.x, capConfig.y, capConfig.width, capConfig.height);
    let darkCap = 0;
    for (let i = 0; i < capConfig.width * capConfig.height; i++) {
        if ((capPixels[i*4] + capPixels[i*4+1] + capPixels[i*4+2]) / 3 < 110) {
            darkCap++;
        }
    }
    const isDoubleSwitchPresent = darkCap > Math.max(10, Math.round(capConfig.width * capConfig.height * 0.0083));

    // 5. Quét dấu ngoặc vuông (bracket) lượt attempts
    const brConfig = activeConfig.bracket;
    const brPixels = imageSource.getCrop(brConfig.x, brConfig.y, brConfig.width, brConfig.height);
    let darkBr = 0;
    for (let i = 0; i < brConfig.width * brConfig.height; i++) {
        if ((brPixels[i*4] + brPixels[i*4+1] + brPixels[i*4+2]) / 3 < 110) {
            darkBr++;
        }
    }
    const isBracketPresent = darkBr > Math.max(5, Math.round(brConfig.width * brConfig.height * 0.074));

    // Phân biệt chế độ Free Trial vs Rewarded
    const hasDouble = isDoubleSwitchPresent || isDoubled;
    const isFreeTrial = !hasDouble || !isBracketPresent;

    // 6. Quét số lượt chơi (attempts) và lượt nhân đôi (doubles) nếu ở chế độ Rewarded
    let attemptsLeft = null;
    let doublesLeft = null;
    let attemptsConfidence = 1.0;
    let doublesConfidence = 1.0;

    if (!isFreeTrial) {
        // Attempts remaining
        const attReg = activeConfig.attemptsRegion;
        const attRes = scanDigitInRegion(imageSource, attReg.xStart, attReg.yStart, attReg.xEnd, attReg.yEnd);
        if (attRes.digit !== null && attRes.digit >= 0 && attRes.digit <= 3) {
            attemptsLeft = attRes.digit;
            attemptsConfidence = attRes.confidence;
        }

        // Doubles remaining
        const dblReg = activeConfig.doublesRegion;
        const dblRes = scanDigitInWideRegion(imageSource, dblReg.xStart, dblReg.yStart, dblReg.xEnd, dblReg.yEnd);
        if (dblRes.digit !== null && dblRes.digit >= 0 && dblRes.digit <= 2) {
            doublesLeft = dblRes.digit;
            doublesConfidence = dblRes.confidence;
        }
    }

    // 7. Quét tổng điểm hiển thị trên game bằng cách tìm cột được highlight màu xanh cyan
    let gameScore = null;
    if (activeConfig.scoreColumns && activeConfig.scoreColumns.length === 11) {
        let bestCol = -1;
        let maxCyan = 0;
        
        activeConfig.scoreColumns.forEach((col, idx) => {
            const h = 7;
            const w = 30;
            const pixels = imageSource.getCrop(col.x - Math.round(w/2), col.y - Math.round(h/2), w, h);
            let cyanCount = 0;
            
            for (let y = 0; y < h; y++) {
                let rowCyan = 0;
                for (let x = 0; x < w; x++) {
                    const i = y * w + x;
                    const r = pixels[i*4];
                    const g = pixels[i*4+1];
                    const b = pixels[i*4+2];
                    if (b > 175 && g > 165 && b > r + 25) {
                        rowCyan++;
                    }
                }
                if (rowCyan > cyanCount) {
                    cyanCount = rowCyan;
                }
            }
            
            if (cyanCount > maxCyan && cyanCount > 5) {
                maxCyan = cyanCount;
                bestCol = idx;
            }
        });
        
        if (bestCol !== -1) {
            gameScore = bestCol;
        }
    }

    return {
        isFreeTrial,
        scannedSlots,
        remainingDeck,
        attemptsLeft,
        doublesLeft,
        isDoubled,
        isBracketPresent,
        isDoubleSwitchPresent,
        slotsConfidence,
        slotDetections,
        attemptsConfidence,
        doublesConfidence,
        gameScore
    };
}

// Xuất module cho cả môi trường Node (CommonJS) và Web (window)
if (typeof module !== 'undefined' && typeof module.exports !== 'undefined') {
    module.exports = {
        OCR_TEMPLATES,
        SMALL_UI_TEMPLATES,
        popcount,
        getLargestDigitComponent,
        normalizeComponent,
        classifyCardDigitFromCrop,
        classifySmallUiDigitFromCrop,
        isFaceCardSlot,
        scanFullState
    };
} else {
    window.classifyCardDigitFromCrop = classifyCardDigitFromCrop;
    window.classifySmallUiDigitFromCrop = classifySmallUiDigitFromCrop;
    window.SMALL_UI_TEMPLATES = SMALL_UI_TEMPLATES;
    window.isFaceCardSlot = isFaceCardSlot;
    window.scanFullState = scanFullState;
}
