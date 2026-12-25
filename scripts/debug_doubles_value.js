const { app, nativeImage } = require('electron');
const path = require('path');
const { getActiveConfig } = require('../electron/config.js');
const { scanDigitInWideRegion } = require('../electron/ocr.js');

app.whenReady().then(() => {
    const imgPath = path.join(__dirname, '..', 'Screenshoot', '1.png');
    const img = nativeImage.createFromPath(imgPath);
    const size = img.getSize();
    const config = getActiveConfig(size.width, size.height);
    const bitmap = img.toBitmap();
    
    const imageSource = {
        getCrop: (x, y, w, h) => {
            const cropPixels = new Uint8Array(w * h * 4);
            for (let cy = 0; cy < h; cy++) {
                for (let cx = 0; cx < w; cx++) {
                    const srcIdx = ((y + cy) * size.width + (x + cx)) * 4;
                    const destIdx = (cy * w + cx) * 4;
                    cropPixels[destIdx] = bitmap[srcIdx];
                    cropPixels[destIdx+1] = bitmap[srcIdx+1];
                    cropPixels[destIdx+2] = bitmap[srcIdx+2];
                    cropPixels[destIdx+3] = bitmap[srcIdx+3];
                }
            }
            return cropPixels;
        }
    };
    
    // Scan doubles
    const region = config.doublesRegion;
    const res = scanDigitInWideRegion(imageSource, region.xStart, region.yStart, region.xEnd, region.yEnd);
    console.log('scanDigitInWideRegion result for 1.png:', JSON.stringify(res, null, 2));
    
    app.exit(0);
});
