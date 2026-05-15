import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const vendorDir = path.join(rootDir, 'js', 'vendor');
const nodeModulesDir = path.join(rootDir, 'node_modules');
const generatedVendorFiles = [
    path.join(vendorDir, 'wasmboy.wasm.iife.js'),
    path.join(vendorDir, 'wasmboy.wasm.esm.js'),
    path.join(vendorDir, 'wasmboy.LICENSE')
];

generatedVendorFiles.forEach(function(filePath) {
    if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
    }
});

if (fs.existsSync(vendorDir) && fs.readdirSync(vendorDir).length === 0) {
    fs.rmdirSync(vendorDir);
}

if (fs.existsSync(nodeModulesDir)) {
    fs.rmSync(nodeModulesDir, { recursive: true, force: true });
}

console.log('Cleaned generated vendor assets and node_modules.');
