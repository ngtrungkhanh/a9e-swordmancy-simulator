const { app, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');

// Import OCR logic, Solver and Configuration
const { scanFullState } = require('../electron/ocr.js');
const { getActiveConfig } = require('../electron/config.js');

app.whenReady().then(() => {
    console.log('--- STARTING PARAMETERIZED OCR TEST SUITE ---');
    const projectDir = path.join(__dirname, '..');
    
    // Parse arguments
    let dateParam = "";
    process.argv.forEach(val => {
        if (val.startsWith('--date=')) {
            dateParam = val.split('=')[1];
        }
    });

    if (!dateParam) {
        const today = new Date();
        const yyyy = today.getFullYear();
        const mm = String(today.getMonth() + 1).padStart(2, '0');
        const dd = String(today.getDate()).padStart(2, '0');
        dateParam = `${yyyy}-${mm}-${dd}`;
    }

    const testDir = path.join(projectDir, 'Screenshoot', 'test', dateParam);
    console.log(`Targeting test directory: ${testDir}`);

    if (!fs.existsSync(testDir)) {
        console.error(`Error: Test directory does not exist: ${testDir}`);
        app.exit(1);
    }

    const files = fs.readdirSync(testDir).filter(f => {
        const ext = path.extname(f).toLowerCase();
        return ext === '.png' || ext === '.jpg' || ext === '.jpeg';
    });
    if (files.length === 0) {
        console.warn(`Warning: No PNG/JPG/JPEG images found in: ${testDir}`);
        app.exit(0);
    }

    console.log(`Found ${files.length} test cases to run.`);

    let totalFailed = 0;
    let totalRun = 0;

    // Helper functions for normalization
    function normalizeScannedSlots(slots) {
        if (!slots || !Array.isArray(slots)) return Array(5).fill(null);
        return slots.map(v => (typeof v === 'number' && v >= 1 && v <= 5) ? v : null);
    }

    // Parse filename details
    function parseFilename(fileName) {
        if (fileName.includes('outside_ui_main_map')) {
            return { isOutside: true };
        }

        // Pattern: [mode]_[att]att_[aba]aba_[dbl]dbl_x2[on/off]_hand_[card_values].(png|jpg|jpeg)
        const regex = /^(rewarded|free)_([0-3]|null)att_([0-3])aba_([0-2]|null)dbl_x2(on|off)_hand_(empty|[1-5](?:_[1-5])*)\.(png|jpg|jpeg)$/i;
        const match = fileName.match(regex);
        if (!match) {
            return null;
        }

        const mode = match[1];
        const att = match[2] === 'null' ? null : parseInt(match[2]);
        const aba = parseInt(match[3]);
        const dbl = match[4] === 'null' ? null : parseInt(match[4]);
        const x2 = match[5] === 'on';

        const expectedHand = Array(5).fill(null);
        if (match[6] !== 'empty') {
            const cards = match[6].split('_').map(Number);
            for (let i = 0; i < cards.length; i++) {
                if (i < 5) expectedHand[i] = cards[i];
            }
        }

        return {
            isOutside: false,
            isFreeTrial: mode === 'free',
            expectedAttempts: att,
            expectedAbandons: aba,
            expectedDoubles: dbl,
            expectedIsDoubled: x2,
            expectedHand
        };
    }

    files.forEach(fileName => {
        totalRun++;
        const imgPath = path.join(testDir, fileName);
        console.log(`\n=================== ANALYZING: ${fileName} ===================`);
        
        const expected = parseFilename(fileName);
        if (!expected) {
            console.error(`[FAIL] Filename does not match regex pattern: ${fileName}`);
            totalFailed++;
            return;
        }

        const img = nativeImage.createFromPath(imgPath);
        if (img.isEmpty()) {
            console.error(`[FAIL] Failed to load image: ${fileName}`);
            totalFailed++;
            return;
        }

        const size = img.getSize();
        console.log(`Resolution: ${size.width}x${size.height}`);
        
        const activeConfig = getActiveConfig(size.width, size.height);
        if (!activeConfig) {
            console.error(`[FAIL] No coordinate config found for resolution: ${size.width}x${size.height}`);
            totalFailed++;
            return;
        }

        const bitmap = img.toBitmap(); // RGBA buffer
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

        const state = scanFullState(imageSource, activeConfig);

        // Check if outside UI
        const deckSum = Object.values(state.remainingDeck).reduce((a, b) => a + b, 0);
        const rawHandSize = state.scannedSlots.filter(v => v !== null).length;
        const totalScannedCards = deckSum + rawHandSize;
        const isInactive = !state.isBracketPresent && totalScannedCards < 10;

        if (expected.isOutside) {
            console.log(`Expected status: INACTIVE`);
            console.log(`Actual status:   ${isInactive ? 'INACTIVE' : 'ACTIVE'}`);
            if (isInactive) {
                console.log(`RESULT: PASS`);
            } else {
                console.error(`RESULT: FAIL (Expected inactive but scanned active. Cards count: ${totalScannedCards})`);
                totalFailed++;
            }
            return;
        }

        // Inside UI verification
        const normalizedSlots = normalizeScannedSlots(state.scannedSlots);
        
        let isPass = true;
        const mismatchFields = [];

        if (isInactive) {
            isPass = false;
            mismatchFields.push("Inactive State (Expected Active)");
        }

        // Verify Mode
        if (state.isFreeTrial !== expected.isFreeTrial) {
            isPass = false;
            mismatchFields.push(`Mode: Expected ${expected.isFreeTrial ? 'FREE' : 'REWARDED'} but scanned ${state.isFreeTrial ? 'FREE' : 'REWARDED'}`);
        }

        // Verify Hand Slots
        const expectedHandStr = JSON.stringify(expected.expectedHand);
        const actualHandStr = JSON.stringify(normalizedSlots);
        if (expectedHandStr !== actualHandStr) {
            isPass = false;
            mismatchFields.push(`Hand: Expected ${expectedHandStr} but scanned ${actualHandStr}`);
        }

        // Verify attempts and doubles (only in rewarded mode)
        if (!expected.isFreeTrial) {
            if (state.attemptsLeft !== expected.expectedAttempts) {
                isPass = false;
                mismatchFields.push(`Attempts: Expected ${expected.expectedAttempts} but scanned ${state.attemptsLeft}`);
            }
            if (state.doublesLeft !== expected.expectedDoubles) {
                isPass = false;
                mismatchFields.push(`Doubles: Expected ${expected.expectedDoubles} but scanned ${state.doublesLeft}`);
            }
            if (state.isDoubled !== expected.expectedIsDoubled) {
                isPass = false;
                mismatchFields.push(`x2 Status: Expected ${expected.expectedIsDoubled} but scanned ${state.isDoubled}`);
            }
        }

        console.log(`Expected: Mode=${expected.isFreeTrial ? 'FREE' : 'REWARDED'}, Att=${expected.expectedAttempts}, Dbl=${expected.expectedDoubles}, x2=${expected.expectedIsDoubled}, Hand=${expectedHandStr}`);
        console.log(`Scanned:  Mode=${state.isFreeTrial ? 'FREE' : 'REWARDED'}, Att=${state.attemptsLeft}, Dbl=${state.doublesLeft}, x2=${state.isDoubled}, Hand=${actualHandStr}`);

        if (isPass) {
            console.log(`RESULT: PASS`);
        } else {
            console.error(`RESULT: FAIL Mismatches: ${mismatchFields.join('; ')}`);
            totalFailed++;
        }
    });

    console.log(`\n=================== TEST RUNNER SUMMARY ===================`);
    console.log(`Total test cases run: ${totalRun}`);
    console.log(`Failed test cases: ${totalFailed}`);
    
    if (totalFailed > 0) {
        console.log('--- TEST FAILED ---');
        app.exit(1);
    } else {
        console.log('--- TEST PASSED ---');
        app.exit(0);
    }
});
