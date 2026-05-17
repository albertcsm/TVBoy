import { InputAction } from './input/input-manager.js';

export class SelectorScene {
    constructor(options) {
        this.romManager = options.romManager;
        this.saveStateStore = options.saveStateStore;
        this.onSelectRom = options.onSelectRom;
        this.onBack = options.onBack;
        this.romListEl = null;
        this.gameCountTextEl = null;
        this.detailArtEl = null;
        this.detailPreviewImgEl = null;
        this.detailInitialsEl = null;
        this.detailTitleEl = null;
        this.detailTagsEl = null;
        this.detailReleasedEl = null;
        this.detailGenreEl = null;
        this.playSelectedButton = null;
        this.availableRoms = [];
        this.selectedRomIndex = 0;
        this.selectedDetailRequestId = 0;
        this.loadRomsPromise = null;
        this.active = false;

        this._bindInput(options.inputManager);
    }

    init() {
        this.romListEl = document.getElementById('romList');
        this.gameCountTextEl = document.getElementById('gameCountText');
        this.detailArtEl = document.getElementById('detailArt');
        this.detailInitialsEl = document.getElementById('detailInitials');
        this.detailTitleEl = document.getElementById('detailTitle');
        this.detailTagsEl = document.getElementById('detailTags');
        this.detailReleasedEl = document.getElementById('detailReleased');
        this.detailGenreEl = document.getElementById('detailGenre');
        this.playSelectedButton = document.getElementById('playSelectedButton');
        this.detailPreviewImgEl = this._createCoverImage('detail-preview-art', '');
        this.detailArtEl.insertBefore(this.detailPreviewImgEl, this.detailInitialsEl);
        this.detailPreviewImgEl.addEventListener('error', this._showDetailInitials.bind(this));
        this.detailPreviewImgEl.addEventListener('load', this._hideDetailInitials.bind(this));
        this.playSelectedButton.addEventListener('click', this._confirmSelectedRom.bind(this));
    }

    setActive(active) {
        this.active = active;
    }

    async show() {
        this.setActive(true);
        await this._loadRoms();
        this._showRail();
        this._markSelectedRom();
    }

    markActiveRom(rom) {
        var buttons = this.romListEl.querySelectorAll('.rom-option');
        var i;

        for (i = 0; i < buttons.length; i += 1) {
            buttons[i].className = getRomCardClass(
                this.availableRoms[i],
                buttons[i].getAttribute('aria-label') === rom.name ? 'is-active' : ''
            );
        }
    }

    _bindInput(inputManager) {
        inputManager.on('actionpress', this._handleActionPress.bind(this));
    }

    _handleActionPress(e) {
        if (!this.active) {
            return;
        }

        if (e.action === InputAction.UP || e.action === InputAction.DOWN || e.action === InputAction.LEFT || e.action === InputAction.RIGHT) {
            this._navigate(e.action);
            return;
        }

        if (e.action === InputAction.PRIMARY || e.action === InputAction.SECONDARY || e.action === InputAction.START) {
            this._confirmSelectedRom();
            return;
        }

        if (e.action === InputAction.BACK && this.onBack) {
            this.onBack();
        }
    }

    async _loadRoms() {
        if (this.loadRomsPromise) {
            return this.loadRomsPromise;
        }

        this.loadRomsPromise = this._loadAndRenderRoms();

        return this.loadRomsPromise;
    }

    async _loadAndRenderRoms() {
        var roms = await this.romManager.loadRoms();

        this.availableRoms = roms;
        this.selectedRomIndex = 0;
        this._renderRomList(roms);

        return roms;
    }

    _renderRomList(roms) {
        var self = this;

        clearChildren(this.romListEl);
        this.romListEl.className = 'game-rail';

        roms.forEach(function(rom, index) {
            var button = document.createElement('button');
            var cover = document.createElement('span');
            var title = document.createElement('span');

            button.type = 'button';
            button.className = getRomCardClass(rom, '');
            button.setAttribute('role', 'option');
            button.setAttribute('aria-label', rom.name);

            cover.className = 'card-cover';
            
            // Add cartage image
            var cartageImg = document.createElement('img');
            cartageImg.src = resolveAssetUrl('images/cartage.png');
            cartageImg.className = 'card-cartage';
            cartageImg.setAttribute('aria-hidden', 'true');
            cover.appendChild(cartageImg);
            
            if (rom.cover) {
                var img = self._createCoverImage('card-art', rom.name + ' cover art');
                self._setCoverImage(img, rom.cover);
                cover.appendChild(img);
            } else {
                var initials = document.createElement('span');
                initials.className = 'card-initials';
                initials.textContent = rom.initials;
                cover.appendChild(initials);
            }

            title.className = 'card-title';
            title.textContent = rom.name;

            button.appendChild(cover);
            button.appendChild(title);
            button.addEventListener('click', function() {
                self.selectedRomIndex = index;
                self._selectRom(rom);
            });
            self.romListEl.appendChild(button);
        });

        if (this.gameCountTextEl) {
            this.gameCountTextEl.textContent = roms.length + (roms.length === 1 ? ' Game' : ' Games');
        }

        this._updateSelectedRomDetails();
    }

    _selectRom(rom) {
        if (this.onSelectRom) {
            this.onSelectRom(rom);
        }
    }

    _navigate(direction) {
        if (!this._isMenuActive()) {
            return false;
        }

        if (direction === 'up' || direction === 'left') {
            this.selectedRomIndex = this.selectedRomIndex <= 0 ? this.availableRoms.length - 1 : this.selectedRomIndex - 1;
        } else {
            this.selectedRomIndex = this.selectedRomIndex >= this.availableRoms.length - 1 ? 0 : this.selectedRomIndex + 1;
        }

        this._markSelectedRom();
        return true;
    }

    _confirmSelectedRom() {
        if (!this._isMenuActive()) {
            return false;
        }

        this._selectRom(this.availableRoms[this.selectedRomIndex]);
        return true;
    }

    _isMenuActive() {
        return this.availableRoms.length > 0 && this.romListEl.className.indexOf('is-hidden') === -1;
    }

    _showRail() {
        this.romListEl.className = 'game-rail';
    }

    _markSelectedRom() {
        var buttons = this.romListEl.querySelectorAll('.rom-option');
        var i;

        for (i = 0; i < buttons.length; i += 1) {
            buttons[i].className = getRomCardClass(this.availableRoms[i], i === this.selectedRomIndex ? 'is-selected' : '');
            buttons[i].setAttribute('aria-selected', i === this.selectedRomIndex ? 'true' : 'false');
        }

        this._updateSelectedRomDetails();

        if (buttons[this.selectedRomIndex]) {
            buttons[this.selectedRomIndex].focus();
            try {
                buttons[this.selectedRomIndex].scrollIntoView({
                    block: 'nearest',
                    inline: 'center'
                });
            } catch (e) {
                buttons[this.selectedRomIndex].scrollIntoView(false);
            }
        }
    }

    _updateSelectedRomDetails() {
        var rom = this.availableRoms[this.selectedRomIndex];
        var detailRequestId = this.selectedDetailRequestId + 1;
        var i;
        var tag;

        if (!rom || !this.detailTitleEl) {
            return;
        }

        this.selectedDetailRequestId = detailRequestId;
        this.detailTitleEl.textContent = rom.name;
        this.detailReleasedEl.textContent = rom.released || '--';
        this.detailGenreEl.textContent = rom.genre || '--';
        this.detailInitialsEl.textContent = rom.initials;
        this.detailArtEl.className = 'detail-art theme-' + rom.theme;
        this._setDetailImage(rom.cover, rom.name + ' cover art', false);
        if (rom.cover) {
            this._hideDetailInitials();
        } else {
            this._showDetailInitials();
        }
        this._updateSelectedRomScreenshot(rom, detailRequestId);
        clearChildren(this.detailTagsEl);

        for (i = 0; i < rom.tags.length; i += 1) {
            tag = document.createElement('span');
            tag.className = 'tag-chip';
            tag.textContent = rom.tags[i];
            this.detailTagsEl.appendChild(tag);
        }
    }

    async _updateSelectedRomScreenshot(rom, detailRequestId) {
        var record;
        var screenshot;

        if (!this.saveStateStore) {
            return;
        }

        try {
            record = await this.saveStateStore.getLatestRecord(rom);
            if (detailRequestId !== this.selectedDetailRequestId) {
                return;
            }

            screenshot = record && record.screenshot;
            if (screenshot && screenshot.dataUrl) {
                this._setDetailImage(screenshot.dataUrl, rom.name + ' latest saved screen', true);
                this._hideDetailInitials();
            }
        } catch (e) {
            console.warn('Unable to load save state screenshot:', e);
        }
    }

    _createCoverImage(className, altText) {
        var img = document.createElement('img');

        img.className = className;
        img.alt = altText;
        img.addEventListener('error', function() {
            img.classList.add('is-hidden');
        });
        img.addEventListener('load', function() {
            img.classList.remove('is-hidden');
        });

        return img;
    }

    _showDetailInitials() {
        this.detailInitialsEl.style.display = '';
    }

    _hideDetailInitials() {
        this.detailInitialsEl.style.display = 'none';
    }

    _setCoverImage(img, coverPath) {
        if (!coverPath) {
            img.removeAttribute('src');
            img.className = img.classList.contains('detail-preview-art') ? 'detail-preview-art is-hidden' : 'card-art is-hidden';
            return;
        }

        img.src = resolveAssetUrl(coverPath);
    }

    _setDetailImage(imagePath, altText, isScreenshot) {
        this.detailPreviewImgEl.alt = altText || '';
        this.detailPreviewImgEl.className = 'detail-preview-art' + (isScreenshot ? ' is-screenshot' : '');
        this._setCoverImage(this.detailPreviewImgEl, imagePath);
    }
}

function getRomCardClass(rom, stateClass) {
    var className = 'rom-option game-card theme-' + rom.theme;

    if (stateClass) {
        className += ' ' + stateClass;
    }

    return className;
}

function resolveAssetUrl(path) {
    var link = document.createElement('a');

    link.href = path;
    return link.href;
}

function clearChildren(el) {
    while (el.firstChild) {
        el.removeChild(el.firstChild);
    }
}
