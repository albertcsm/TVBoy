export class RomManager {
    constructor(options) {
        options = options || {};

        this.manifestUrl = options.manifestUrl;
        this.assetBaseUrl = options.assetBaseUrl || getDirectoryUrl(this.manifestUrl);
        this.roms = [];
    }

    async loadRoms() {
        this.roms = await this._fetchRomManifest();

        return this.getRoms();
    }

    getRoms() {
        return this.roms.slice();
    }

    async _fetchRomManifest() {
        var response;
        var manifest;

        try {
            response = await fetch(this.manifestUrl, { cache: 'no-store' });
            if (!response.ok) {
                console.warn('Unable to load ROM manifest:', response.status, response.statusText);
                return [];
            }
            manifest = await response.json();
            if (Array.isArray(manifest)) {
                return this._normalizeRoms(manifest);
            }
            if (manifest && Array.isArray(manifest.roms)) {
                return this._normalizeRoms(manifest.roms);
            }
        } catch (e) {
            console.warn('Unable to load ROM manifest:', e);
        }

        return [];
    }

    _normalizeRoms(roms) {
        return roms.filter(function(rom) {
            return rom && rom.path;
        }, this).map(function(rom) {
            var path = this._resolveManifestAssetPath(rom.path);
            var cover = rom.cover ? this._resolveManifestAssetPath(rom.cover) : '';
            var name = rom.name || getFileName(path);

            return {
                name: name,
                path: path,
                cover: cover,
                released: rom.released || '',
                genre: rom.genre || '',
                tags: Array.isArray(rom.tags) ? rom.tags : [],
                theme: getThemeForName(name),
                initials: rom.initials || getInitials(name)
            };
        }, this);
    }

    _resolveManifestAssetPath(assetPath) {
        if (isAbsoluteUrl(assetPath) || assetPath.charAt(0) === '/' || assetPath.indexOf(this.assetBaseUrl) === 0) {
            return assetPath;
        }

        return this.assetBaseUrl + assetPath.replace(/^\.?\//, '');
    }
}

function getThemeForName(name) {
    var themes = ['regular', 'forest', 'gold', 'aqua', 'ember'];

    if (name.indexOf(' DX') !== -1) {
        return 'gold';
    } else {
        return 'regular';
    }
}

function getInitials(name) {
    var cleaned = name.replace(/[^A-Za-z0-9 ]/g, ' ');
    var parts = cleaned.split(/\s+/);
    var initials = '';
    var i;

    for (i = 0; i < parts.length && initials.length < 3; i += 1) {
        if (parts[i]) {
            initials += parts[i].charAt(0).toUpperCase();
        }
    }

    return initials || 'GB';
}

function getFileName(path) {
    var parts = path.split('/');

    return parts[parts.length - 1] || path;
}

function getDirectoryUrl(url) {
    var lastSlashIndex;

    if (!url) {
        return '';
    }

    lastSlashIndex = url.lastIndexOf('/');
    if (lastSlashIndex === -1) {
        return '';
    }

    return url.substring(0, lastSlashIndex + 1);
}

function isAbsoluteUrl(url) {
    return /^[a-z][a-z0-9+.-]*:/i.test(url);
}
