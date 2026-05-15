import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const vendorDir = path.join(rootDir, 'js', 'vendor');
const wasmboyDir = path.join(rootDir, 'node_modules', 'wasmboy');
const sourceBundle = path.join(wasmboyDir, 'dist', 'wasmboy.wasm.iife.js');
const sourceLicense = path.join(wasmboyDir, 'LICENSE');
const targetBundle = path.join(vendorDir, 'wasmboy.wasm.iife.js');
const targetLicense = path.join(vendorDir, 'wasmboy.LICENSE');

function copyTextFile(sourcePath, targetPath, transform) {
    if (!fs.existsSync(sourcePath)) {
        throw new Error('Missing WasmBoy file: ' + path.relative(rootDir, sourcePath));
    }

    let contents = fs.readFileSync(sourcePath, 'utf8');

    if (transform) {
        contents = transform(contents);
    }

    fs.writeFileSync(targetPath, contents);
}

fs.mkdirSync(vendorDir, { recursive: true });

copyTextFile(sourceBundle, targetBundle, function(contents) {
    return contents.replace(/\n?\/\/# sourceMappingURL=wasmboy\.wasm\.iife\.js\.map\s*$/u, '\n');
});
copyTextFile(sourceLicense, targetLicense);

console.log('Prepared WasmBoy vendor assets for Tizen packaging.');
