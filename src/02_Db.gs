/**
 * 02_Db.gs — Google Sheets ዳታቤዝ ንብርብር (Batch Read + CacheService + LockService)
 */

const Db = {
  _cacheKey: function(sheetName) {
    return 'LOS_TBL_' + sheetName;
  },

  /**
   * ከሽት ሁሉንም ረድፎች በአንድ ጊዜ አንብቦ እንደ Object Array ይመልሳል።
   */
  getAll: function(sheetName, skipCache) {
    const cache = CacheService.getScriptCache();
    const key = this._cacheKey(sheetName);
    if (!skipCache) {
      try {
        const cached = cache.get(key);
        if (cached) return JSON.parse(cached);
      } catch (e) {}
    }

    const ss = getSpreadsheet_();
    const sh = ss.getSheetByName(sheetName);
    if (!sh || sh.getLastRow() < 2) return [];

    const values = sh.getDataRange().getValues();
    const headers = values[0].map(function(h) { return String(h).trim(); });
    const list = [];

    for (let i = 1; i < values.length; i++) {
      const row = values[i];
      let hasData = false;
      const obj = {};
      for (let c = 0; c < headers.length; c++) {
        let v = row[c];
        if (v instanceof Date) {
          v = Utilities.formatDate(v, APP_CONFIG.TIMEZONE, 'yyyy-MM-dd');
        }
        if (v !== '' && v !== null && v !== undefined) hasData = true;
        obj[headers[c]] = v;
      }
      if (hasData) list.push(obj);
    }

    try {
      const serialized = JSON.stringify(list);
      if (serialized.length < 95000) {
        cache.put(key, serialized, APP_CONFIG.CACHE_TTL_SEC);
      }
    } catch (e) {}

    return list;
  },

  invalidate: function(sheetName) {
    try { CacheService.getScriptCache().remove(this._cacheKey(sheetName)); } catch (e) {}
  },

  invalidateAll: function() {
    const cache = CacheService.getScriptCache();
    const keys = Object.keys(APP_CONFIG.SHEETS).map(function(k) {
      return 'LOS_TBL_' + APP_CONFIG.SHEETS[k];
    });
    try { cache.removeAll(keys); } catch (e) {}
  },

  /**
   * በLockService የተጠበቀ ተከታታይ ID ማመንጫ (ለምሳሌ TSK-0001)
   */
  nextId: function(prefix, sheetName, idField, padLen) {
    const rows = this.getAll(sheetName, true);
    let maxNum = 0;
    const re = new RegExp('^' + prefix + '-(\\d+)$');
    rows.forEach(function(r) {
      const m = String(r[idField] || '').match(re);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    });
    const next = String(maxNum + 1).padStart(padLen || 4, '0');
    return prefix + '-' + next;
  },

  /**
   * አዲስ ረድፍ በLockService ደኅንነት ይጨምራል።
   */
  append: function(sheetName, obj) {
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(APP_CONFIG.LOCK_TIMEOUT_MS)) {
      throw new Error('ሲስተሙ በሌላ ጽሑፍ ተይዟል። እባክዎ ከጥቂት ሰከንዶች በኋላ ደግመው ይሞክሩ።');
    }
    try {
      const ss = getSpreadsheet_();
      const sh = ss.getSheetByName(sheetName);
      if (!sh) throw new Error('ሽቱ አልተገኘም፦ ' + sheetName);
      const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0]
        .map(function(h) { return String(h).trim(); });

      const row = headers.map(function(h) {
        return obj[h] !== undefined && obj[h] !== null ? obj[h] : '';
      });
      sh.appendRow(row);
      this.invalidate(sheetName);
      return obj;
    } finally {
      lock.releaseLock();
    }
  },

  /**
   * ነባር ረድፍን በID በLockService ደኅንነት ያዘምናል።
   */
  updateById: function(sheetName, idField, idVal, patch) {
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(APP_CONFIG.LOCK_TIMEOUT_MS)) {
      throw new Error('ሲስተሙ በሌላ ጽሑፍ ተይዟል። እባክዎ ደግመው ይሞክሩ።');
    }
    try {
      const ss = getSpreadsheet_();
      const sh = ss.getSheetByName(sheetName);
      if (!sh || sh.getLastRow() < 2) throw new Error('ዳታ አልተገኘም፦ ' + sheetName);

      const data = sh.getDataRange().getValues();
      const headers = data[0].map(function(h) { return String(h).trim(); });
      const idCol = headers.indexOf(idField);
      if (idCol === -1) throw new Error('ID ዓምድ አልተገኘም፦ ' + idField);

      for (let i = 1; i < data.length; i++) {
        if (String(data[i][idCol]).trim() === String(idVal).trim()) {
          const updated = data[i].slice();
          Object.keys(patch).forEach(function(k) {
            const c = headers.indexOf(k);
            if (c !== -1 && patch[k] !== undefined) {
              updated[c] = patch[k];
            }
          });
          sh.getRange(i + 1, 1, 1, headers.length).setValues([updated]);
          this.invalidate(sheetName);
          const resultObj = {};
          headers.forEach(function(h, idx) { resultObj[h] = updated[idx]; });
          return resultObj;
        }
      }
      throw new Error('የተፈለገው መዝገብ አልተገኘም (' + idVal + ')።');
    } finally {
      lock.releaseLock();
    }
  },

  getSettingsMap: function() {
    const rows = this.getAll(APP_CONFIG.SHEETS.SETTINGS);
    const map = {};
    rows.forEach(function(r) { map[String(r.key)] = String(r.value); });
    return map;
  },

  setSetting: function(key, value, descAm) {
    const rows = this.getAll(APP_CONFIG.SHEETS.SETTINGS, true);
    const exists = rows.some(function(r) { return String(r.key) === String(key); });
    if (exists) {
      return this.updateById(APP_CONFIG.SHEETS.SETTINGS, 'key', key, {
        value: String(value),
        updated_at: nowIso_()
      });
    }
    return this.append(APP_CONFIG.SHEETS.SETTINGS, {
      key: String(key),
      value: String(value),
      description_am: descAm || '',
      updated_at: nowIso_()
    });
  },

  /**
   * ረድፍን በID በLockService ደኅንነት ያጠፋል።
   */
  deleteById: function(sheetName, idField, idVal) {
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(APP_CONFIG.LOCK_TIMEOUT_MS)) {
      throw new Error('ሲስተሙ በሌላ ጽሑፍ ተይዟል። እባክዎ ደግመው ይሞክሩ።');
    }
    try {
      const ss = getSpreadsheet_();
      const sh = ss.getSheetByName(sheetName);
      if (!sh || sh.getLastRow() < 2) return false;
      const values = sh.getDataRange().getValues();
      const headers = values[0].map(function(h) { return String(h).trim(); });
      const idCol = headers.indexOf(idField);
      if (idCol === -1) throw new Error('መለያ ዓምድ አልተገኘም፦ ' + idField);
      for (let i = values.length - 1; i >= 1; i--) {
        if (String(values[i][idCol]) === String(idVal)) {
          sh.deleteRow(i + 1);
          this.invalidate(sheetName);
          return true;
        }
      }
      return false;
    } finally {
      lock.releaseLock();
    }
  }

};
