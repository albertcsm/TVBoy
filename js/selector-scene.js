import { InputAction } from './input/input-manager.js';

export class SelectorScene {
    constructor(options) {
        this.romManager = options.romManager;
        this.onSelectRom = options.onSelectRom;
        this.onBack = options.onBack;
        this.romListEl = null;
        this.gameCountTextEl = null;
        this.detailArtEl = null;
        this.detailCoverImgEl = null;
        this.detailInitialsEl = null;
        this.detailTitleEl = null;
        this.detailTagsEl = null;
        this.detailReleasedEl = null;
        this.detailGenreEl = null;
        this.playSelectedButton = null;
        this.availableRoms = [];
        this.selectedRomIndex = 0;
        this.loadRomsPromise = null;
        this.active = false;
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
        this.detailCoverImgEl = this.createCoverImage('detail-cover-art', '');

        this.detailArtEl.insertBefore(this.detailCoverImgEl, this.detailInitialsEl);
        this.detailCoverImgEl.addEventListener('error', this.showDetailInitials.bind(this));
        this.detailCoverImgEl.addEventListener('load', this.hideDetailInitials.bind(this));
        this.playSelectedButton.addEventListener('click', this.confirmSelectedRom.bind(this));
    }

    bindInput(inputManager) {
        inputManager.on('actionpress', this.handleActionPress.bind(this));
    }

    setActive(active) {
        this.active = active;
    }

    async show() {
        this.setActive(true);
        await this.loadRoms();
        this.showRail();
        this.markSelectedRom();
    }

    handleActionPress(e) {
        if (!this.active) {
            return;
        }

        if (e.action === InputAction.UP || e.action === InputAction.DOWN || e.action === InputAction.LEFT || e.action === InputAction.RIGHT) {
            this.navigate(e.action);
            return;
        }

        if (e.action === InputAction.PRIMARY || e.action === InputAction.SECONDARY || e.action === InputAction.START) {
            this.confirmSelectedRom();
            return;
        }

        if (e.action === InputAction.BACK && this.onBack) {
            this.onBack();
        }
    }

    async loadRoms() {
        if (this.loadRomsPromise) {
            return this.loadRomsPromise;
        }

        this.loadRomsPromise = this.loadAndRenderRoms();

        return this.loadRomsPromise;
    }

    async loadAndRenderRoms() {
        var roms = await this.romManager.loadRoms();

        this.availableRoms = roms;
        this.selectedRomIndex = 0;
        this.renderRomList(roms);

        return roms;
    }

    renderRomList(roms) {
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
            if (rom.cover) {
                var img = self.createCoverImage('card-art', rom.name + ' cover art');
                self.setCoverImage(img, rom.cover);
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
                self.selectRom(rom);
            });
            self.romListEl.appendChild(button);
        });

        if (this.gameCountTextEl) {
            this.gameCountTextEl.textContent = roms.length + (roms.length === 1 ? ' Game' : ' Games');
        }

        this.updateSelectedRomDetails();
    }

    selectRom(rom) {
        if (this.onSelectRom) {
            this.onSelectRom(rom);
        }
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

    navigate(direction) {
        if (!this.isMenuActive()) {
            return false;
        }

        if (direction === 'up' || direction === 'left') {
            this.selectedRomIndex = this.selectedRomIndex <= 0 ? this.availableRoms.length - 1 : this.selectedRomIndex - 1;
        } else {
            this.selectedRomIndex = this.selectedRomIndex >= this.availableRoms.length - 1 ? 0 : this.selectedRomIndex + 1;
        }

        this.markSelectedRom();
        return true;
    }

    confirmSelectedRom() {
        if (!this.isMenuActive()) {
            return false;
        }

        this.selectRom(this.availableRoms[this.selectedRomIndex]);
        return true;
    }

    isMenuActive() {
        return this.availableRoms.length > 0 && this.romListEl.className.indexOf('is-hidden') === -1;
    }

    showRail() {
        this.romListEl.className = 'game-rail';
    }

    hideRail() {
        this.romListEl.className = 'game-rail is-hidden';
    }

    markSelectedRom() {
        var buttons = this.romListEl.querySelectorAll('.rom-option');
        var i;

        for (i = 0; i < buttons.length; i += 1) {
            buttons[i].className = getRomCardClass(this.availableRoms[i], i === this.selectedRomIndex ? 'is-selected' : '');
            buttons[i].setAttribute('aria-selected', i === this.selectedRomIndex ? 'true' : 'false');
        }

        this.updateSelectedRomDetails();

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

    updateSelectedRomDetails() {
        var rom = this.availableRoms[this.selectedRomIndex];
        var i;
        var tag;

        if (!rom || !this.detailTitleEl) {
            return;
        }

        this.detailTitleEl.textContent = rom.name;
        this.detailReleasedEl.textContent = rom.released || '--';
        this.detailGenreEl.textContent = rom.genre || '--';
        this.detailInitialsEl.textContent = rom.initials;
        this.detailArtEl.className = 'detail-art theme-' + rom.theme;
        this.setCoverImage(this.detailCoverImgEl, rom.cover);
        if (rom.cover) {
            this.hideDetailInitials();
        } else {
            this.showDetailInitials();
        }
        clearChildren(this.detailTagsEl);

        for (i = 0; i < rom.tags.length; i += 1) {
            tag = document.createElement('span');
            tag.className = 'tag-chip';
            tag.textContent = rom.tags[i];
            this.detailTagsEl.appendChild(tag);
        }
    }

    createCoverImage(className, altText) {
        var img = document.createElement('img');

        img.className = className;
        img.alt = altText;
        img.addEventListener('error', function() {
            img.className = className + ' is-hidden';
        });
        img.addEventListener('load', function() {
            img.className = className;
        });

        return img;
    }

    showDetailInitials() {
        this.detailInitialsEl.style.display = '';
    }

    hideDetailInitials() {
        this.detailInitialsEl.style.display = 'none';
    }

    setCoverImage(img, coverPath) {
        if (!coverPath) {
            img.removeAttribute('src');
            img.className = img.className.indexOf('detail-cover-art') !== -1 ? 'detail-cover-art is-hidden' : 'card-art is-hidden';
            return;
        }

        img.src = resolveAssetUrl(coverPath);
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
