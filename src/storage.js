(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.UMV = root.UMV || {};
    root.UMV.Storage = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DB_NAME = 'UniversalMultilingualVocabDB';
  const DB_VERSION = 1;
  const STORE_NAME = 'app_state';
  const STATE_KEY = 'primary_state';
  const LS_FALLBACK_KEY = 'umv_local_state_v1';

  class LocalStorageManager {
    constructor() {
      this.db = null;
    }

    async init() {
      if (typeof indexedDB === 'undefined') {
        return false;
      }
      return new Promise((resolve) => {
        try {
          const req = indexedDB.open(DB_NAME, DB_VERSION);
          req.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
              db.createObjectStore(STORE_NAME);
            }
          };
          req.onsuccess = (e) => {
            this.db = e.target.result;
            resolve(true);
          };
          req.onerror = () => resolve(false);
        } catch (err) {
          resolve(false);
        }
      });
    }

    async saveState(stateObj) {
      const payload = Object.assign({}, stateObj, { savedAt: new Date().toISOString() });
      // Mirror to localStorage for synchronous resilience
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(payload));
        }
      } catch (e) {
        // Ignore quota error if dataset is very large; IndexedDB handles large blobs
      }

      if (!this.db) return true;
      return new Promise((resolve) => {
        try {
          const tx = this.db.transaction([STORE_NAME], 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          store.put(payload, STATE_KEY);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch (e) {
          resolve(false);
        }
      });
    }

    async loadState() {
      if (this.db) {
        const idbData = await new Promise((resolve) => {
          try {
            const tx = this.db.transaction([STORE_NAME], 'readonly');
            const store = tx.objectStore(STORE_NAME);
            const req = store.get(STATE_KEY);
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => resolve(null);
          } catch (e) {
            resolve(null);
          }
        });
        if (idbData) return idbData;
      }

      try {
        if (typeof localStorage !== 'undefined') {
          const raw = localStorage.getItem(LS_FALLBACK_KEY);
          return raw ? JSON.parse(raw) : null;
        }
      } catch (e) {
        return null;
      }
      return null;
    }

    createBackupSnapshot(stateObj) {
      return JSON.stringify({
        app: 'Universal Multilingual Vocabulary',
        schemaVersion: '1.0.0',
        exportedAt: new Date().toISOString(),
        data: stateObj
      }, null, 2);
    }

    parseBackupSnapshot(jsonText) {
      const parsed = JSON.parse(jsonText);
      if (parsed && parsed.data && Array.isArray(parsed.data.entries)) {
        return parsed.data;
      }
      if (parsed && Array.isArray(parsed.entries)) {
        return parsed;
      }
      if (Array.isArray(parsed)) {
        return { entries: parsed, customLanguages: {}, settings: {} };
      }
      throw new Error('올바른 백업 JSON 형식이 아닙니다.');
    }
  }

  return {
    LocalStorageManager
  };
}));
