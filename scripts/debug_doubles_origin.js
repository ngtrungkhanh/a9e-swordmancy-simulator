const { app, nativeImage } = require('electron');
const path = require('path');
const { getActiveConfig } = require('../electron/config.js');

app.whenReady().then(() => {
    const imgPath = path.join(__dirname, '..', 'Screenshoot', '1.png');
    const img = nativeImage.createFromPath(imgPath);
    const size = img.getSize();
    const config = getActiveConfig(size.width, size.height);
    const bitmap = img.toBitmap();
    
    // doublesRegion
    const region = config.doublesRegion;
    const cropW = region.xEnd - region.xStart;
    const cropH = region.yEnd - region.yStart;
    
    console.log(`Doubles region dimensions in 1.png: w=${cropW}, h=${cropH}`);
    
    // Binarize & Print mask
    for (let cy = 0; cy < cropH; cy++) {
        let s = '';
        for (let cx = 0; cx < cropW; cx++) {
            const srcIdx = ((region.yStart + cy) * size.width + (region.xStart + cx)) * 4;
            const val = (bitmap[srcIdx] + bitmap[srcIdx+1] + bitmap[srcIdx+2]) / 3;
            s += val <= 110 ? '#' : '.';
        }
        console.log(s);
    }
    
    app.exit(0);
});
