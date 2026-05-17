var DEFAULT_DB_NAME = 'tvboy-save-states';
var DEFAULT_STORE_NAME = 'rom-save-states';
var DB_VERSION = 1;

export class SaveStateStore {
    constructor(options) {
        options = options || {};

        this.dbName = options.dbName || DEFAULT_DB_NAME;
        this.storeName = options.storeName || DEFAULT_STORE_NAME;
    }

    async save(rom, saveState) {
        var record;
        var savedRecord;

        record = await this._getRecord(rom);
        savedRecord = Object.assign(record || {}, {
            romKey: createRomKey(rom),
            romName: rom.name,
            romPath: rom.path,
            saveState: saveState,
            updatedAt: Date.now()
        });

        await this._putIndexedRecord(savedRecord);
        return savedRecord;
    }

    async getLatest(rom) {
        var record = await this._getRecord(rom);

        return record ? record.saveState || null : null;
    }

    async _getRecord(rom) {
        var romKey = createRomKey(rom);

        return this._getIndexedRecord(romKey);
    }

    _openDatabase() {
        var self = this;

        return new Promise(function(resolve, reject) {
            var request = window.indexedDB.open(self.dbName, DB_VERSION);

            request.onupgradeneeded = function() {
                var db = request.result;

                if (!db.objectStoreNames.contains(self.storeName)) {
                    db.createObjectStore(self.storeName, {
                        keyPath: 'romKey'
                    });
                }
            };

            request.onsuccess = function() {
                resolve(request.result);
            };

            request.onerror = function() {
                reject(request.error);
            };

            request.onblocked = function() {
                reject(new Error('Save state database is blocked.'));
            };
        });
    }

    async _putIndexedRecord(record) {
        var db = await this._openDatabase();
        var storeName = this.storeName;

        return new Promise(function(resolve, reject) {
            var transaction = db.transaction(storeName, 'readwrite');
            var store = transaction.objectStore(storeName);
            var request = store.put(record);

            request.onerror = function() {
                reject(request.error);
            };

            transaction.oncomplete = function() {
                db.close();
                resolve(record);
            };

            transaction.onerror = function() {
                db.close();
                reject(transaction.error);
            };

            transaction.onabort = function() {
                db.close();
                reject(transaction.error || new Error('Save state transaction aborted.'));
            };
        });
    }

    async _getIndexedRecord(romKey) {
        var db = await this._openDatabase();
        var storeName = this.storeName;

        return new Promise(function(resolve, reject) {
            var transaction = db.transaction(storeName, 'readonly');
            var store = transaction.objectStore(storeName);
            var request = store.get(romKey);

            request.onsuccess = function() {
                resolve(request.result || null);
            };

            request.onerror = function() {
                reject(request.error);
            };

            transaction.oncomplete = function() {
                db.close();
            };

            transaction.onerror = function() {
                db.close();
                reject(transaction.error);
            };

            transaction.onabort = function() {
                db.close();
                reject(transaction.error || new Error('Save state transaction aborted.'));
            };
        });
    }

}

function createRomKey(rom) {
    return encodeURIComponent((rom && rom.path) || (rom && rom.name) || 'unknown-rom');
}
