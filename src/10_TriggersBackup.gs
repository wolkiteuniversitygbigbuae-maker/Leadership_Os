/**
 * 10_TriggersBackup.gs — Phase 4 & 5:
 * 1) የማንቂያዎችና ምስጢር ጠባቂ ቅብብሎሽ መቀበያ (Notifications & Handoff Inbox)
 * 2) 2 ቀላል አውቶማቲክ Time-Driven Triggers (ከ20 Trigger ገደብ በታች)
 * 3) የዳታ ጤንነት ፍተሻ (Data Validation / Health Audit)
 * 4) ባካፕ (Google Drive Snapshot + Local JSON Export ያለ Auth Hashes)
 * 5) የሲስተም ቅንብሮችና የደኅንነት ኦዲት (Settings & AUDIT_LOG)
 */

/* ==================== GLOBAL TIME-DRIVEN TRIGGER HANDLERS ==================== */

/**
 * በየጠዋቱ (7:00 EAT) የሚነሳ Trigger #1 — የዕለቱን ተግባራት፣ ስብሰባዎችና ጥሪዎች ጠቅልሎ ማንቂያ ያስቀምጣል።
 */
function runMorningDigestTrigger() {
  try {
    const today = todayStr_();
    const existing = Db.getAll(APP_CONFIG.SHEETS.NOTIFICATIONS, true).some(function(n) {
      return n.notif_type === 'MORNING_DIGEST' && n.ref_id === today;
    });
    if (existing) return;

    const tasks = Db.getAll(APP_CONFIG.SHEETS.TASKS, true);
    const dueToday = tasks.filter(function(t) { return t.status !== 'DONE' && String(t.due_date).slice(0, 10) === today; }).length;
    const overdue = tasks.filter(function(t) {
      const d = String(t.due_date || '').slice(0, 10);
      return t.status !== 'DONE' && d && d < today;
    }).length;
    const meetings = Db.getAll(APP_CONFIG.SHEETS.MEETINGS, true).filter(function(m) {
      return String(m.date).slice(0, 10) === today && m.status !== 'CANCELLED';
    }).length;
    const callsDue = Db.getAll(APP_CONFIG.SHEETS.FOLLOW_UP, true).filter(function(f) {
      return f.status === 'OPEN' && String(f.due_date || '').slice(0, 10) <= today;
    }).length;

    Db.append(APP_CONFIG.SHEETS.NOTIFICATIONS, {
      notif_id: Db.nextId('NTF', APP_CONFIG.SHEETS.NOTIFICATIONS, 'notif_id', 4),
      notif_type: 'MORNING_DIGEST',
      target_role: 'MAIN_EXEC',
      target_dept_id: '',
      target_person_id: '',
      severity: overdue > 0 ? 'P1' : 'INFO',
      title_am: '☀️ የጠዋት የአመራር ማስታወሻ (' + today + ')',
      message_am: 'ዛሬ፦ ' + dueToday + ' ተግባራት • ' + overdue + ' ያለፈባቸው • ' + meetings + ' ስብሰባዎች • ' + callsDue + ' የክትትል ጥሪዎች አሉ።',
      ref_id: today,
      is_read: false,
      ack_by_csv: '',
      created_by: 'SYSTEM_TRIGGER',
      created_at: nowIso_()
    });
  } catch (e) {
    Audit.log(null, 'TRIGGER_ERROR', 'NOTIFICATIONS', 'MORNING', String(e.message || e));
  }
}

/**
 * በየማታው (20:00 EAT) የሚነሳ Trigger #2 — ያለፈባቸው ውሳኔዎችንና (ዓርብ/ቅዳሜ) ያልገቡ ሳምንታዊ ሪፖርቶችን ይፈትሻል።
 */
function runEveningAuditTrigger() {
  try {
    const today = todayStr_();
    const existing = Db.getAll(APP_CONFIG.SHEETS.NOTIFICATIONS, true).some(function(n) {
      return n.notif_type === 'EVENING_ALERT' && n.ref_id === today;
    });
    if (existing) return;

    const weekLabel = currentWeekLabel_();
    const tasks = Db.getAll(APP_CONFIG.SHEETS.TASKS, true);
    const openToday = tasks.filter(function(t) {
      const d = String(t.due_date || '').slice(0, 10);
      return t.status !== 'DONE' && d && d <= today;
    }).length;

    const overdueDecs = Db.getAll(APP_CONFIG.SHEETS.DECISIONS, true).filter(function(d) {
      return d.status !== 'DONE' && d.due_date && String(d.due_date).slice(0, 10) < today;
    }).length;

    const reports = Db.getAll(APP_CONFIG.SHEETS.REPORTS, true).filter(function(r) {
      return r.period_label === weekLabel;
    });
    const reportedDepts = {};
    reports.forEach(function(r) { reportedDepts[r.dept_id] = true; });
    const missingReports = Db.getAll(APP_CONFIG.SHEETS.DEPARTMENTS, true).filter(function(d) {
      return !reportedDepts[d.dept_id];
    }).length;

    if (openToday > 0 || overdueDecs > 0 || missingReports > 0) {
      Db.append(APP_CONFIG.SHEETS.NOTIFICATIONS, {
        notif_id: Db.nextId('NTF', APP_CONFIG.SHEETS.NOTIFICATIONS, 'notif_id', 4),
        notif_type: 'EVENING_ALERT',
        target_role: 'MAIN_EXEC',
        target_dept_id: '',
        target_person_id: '',
        severity: overdueDecs > 0 ? 'P0' : 'P1',
        title_am: '🌙 የማታ ክትትልና ግምገማ (' + today + ')',
        message_am: 'ያላለቁ የዛሬ/ያለፈባቸው ተግባራት፦ ' + openToday + ' • ጊዜ ያለፈባቸው ውሳኔዎች፦ ' + overdueDecs + ' • የሳምንቱ ሪፖርት ያላስገቡ ክፍላት፦ ' + missingReports + '/6። (Evening Rollover መጠቀም ይችላሉ)',
        ref_id: today,
        is_read: false,
        ack_by_csv: '',
        created_by: 'SYSTEM_TRIGGER',
        created_at: nowIso_()
      });
    }
  } catch (e) {
    Audit.log(null, 'TRIGGER_ERROR', 'NOTIFICATIONS', 'EVENING', String(e.message || e));
  }
}

/* ==================== SPREADSHEET MENU HELPERS FOR TRIGGERS ==================== */

function menuInstallTriggers() {
  const res = Triggers._installCore();
  SpreadsheetApp.getUi().alert('ተሳክቷል!\n' + res.message);
}

function menuRemoveTriggers() {
  const res = Triggers._removeCore();
  SpreadsheetApp.getUi().alert('ተሳክቷል!\n' + res.message);
}

/* ==================== NOTIFICATIONS & HANDOFF INBOX ==================== */

const Notifications = {
  listForUser: function(user) {
    const all = Db.getAll(APP_CONFIG.SHEETS.NOTIFICATIONS);
    const isExec = Auth.isMainExec(user);

    const visible = all.filter(function(n) {
      if (n.notif_type === 'ENCOURAGEMENT') return false; // በዳሽቦርድ ባነር ይታያሉ
      if (n.target_person_id && n.target_person_id === user.person_id) return true;
      if (n.target_role === 'ALL') return true;
      if (n.target_role === 'MAIN_EXEC' && isExec) return true;
      if (n.notif_type === 'HANDOFF') {
        if (user.system_role === APP_CONFIG.ROLES.CHAIR) return true;
        if (n.target_dept_id === user.dept_id &&
            [APP_CONFIG.ROLES.SUB_HEAD, APP_CONFIG.ROLES.SUB_DEPUTY].indexOf(user.system_role) !== -1) {
          return true;
        }
        return false;
      }
      if (n.target_dept_id && n.target_dept_id === user.dept_id) return true;
      return false;
    });

    const mapped = visible.slice(-30).reverse().map(function(n) {
      const ackList = String(n.ack_by_csv || '').split(',').filter(Boolean);
      const readByMe = ackList.indexOf(user.person_id) !== -1 ||
                       (n.is_read === true || String(n.is_read).toUpperCase() === 'TRUE');
      return {
        notif_id: n.notif_id,
        notif_type: n.notif_type,
        target_dept_id: n.target_dept_id || '',
        severity: n.severity || 'INFO',
        title_am: n.title_am,
        message_am: n.message_am,
        ref_id: n.ref_id || '',
        is_read: readByMe,
        created_at: n.created_at || ''
      };
    });

    const unreadCount = mapped.filter(function(m) { return !m.is_read; }).length;
    return { items: mapped, unread_count: unreadCount };
  },

  markRead: function(user, notifId) {
    const all = Db.getAll(APP_CONFIG.SHEETS.NOTIFICATIONS, true);
    const n = all.find(function(x) { return x.notif_id === notifId; });
    if (!n) throw new Error('ማንቂያው አልተገኘም።');
    const ack = String(n.ack_by_csv || '').split(',').filter(Boolean);
    if (ack.indexOf(user.person_id) === -1) ack.push(user.person_id);
    const patch = { ack_by_csv: ack.join(',') };
    if (n.target_person_id === user.person_id) patch.is_read = true;
    return Db.updateById(APP_CONFIG.SHEETS.NOTIFICATIONS, 'notif_id', notifId, patch);
  },

  /**
   * ምስጢር ጠባቂ ቅብብሎሽ (HND-xxxx) ሁኔታ ማዘመኛ (ተቀብለናል / በክትትል ላይ / ተዘግቷል)
   * ምንም የግል ምስጢር ሳይጻፍ ኬዙ መያዙን ብቻ ያረጋግጣል።
   */
  updateHandoffStatus: function(user, notifId, stageAm) {
    const allowed = ['ተቀብለናል', 'በክትትል ላይ', 'ተዘግቷል'];
    if (allowed.indexOf(stageAm) === -1) throw new Error('ልክ ያልሆነ የቅብብሎሽ ሁኔታ።');
    const all = Db.getAll(APP_CONFIG.SHEETS.NOTIFICATIONS, true);
    const n = all.find(function(x) { return x.notif_id === notifId && x.notif_type === 'HANDOFF'; });
    if (!n) throw new Error('የቅብብሎሽ ትኬቱ አልተገኘም።');

    const allowedActor = user.system_role === APP_CONFIG.ROLES.CHAIR ||
      (n.target_dept_id === user.dept_id &&
       [APP_CONFIG.ROLES.SUB_HEAD, APP_CONFIG.ROLES.SUB_DEPUTY].indexOf(user.system_role) !== -1);
    if (!allowedActor) throw new Error('ይህን የቅብብሎሽ ትኬት ለማዘመን ፈቃድ የለዎትም።');

    const baseTitle = String(n.title_am).replace(/\s*\[ሁኔታ፦[^\]]*\]$/, '');
    const ack = String(n.ack_by_csv || '').split(',').filter(Boolean);
    if (ack.indexOf(user.person_id) === -1) ack.push(user.person_id);

    const updated = Db.updateById(APP_CONFIG.SHEETS.NOTIFICATIONS, 'notif_id', notifId, {
      title_am: baseTitle + ' [ሁኔታ፦ ' + stageAm + ']',
      is_read: stageAm === 'ተዘግቷል',
      ack_by_csv: ack.join(',')
    });
    Audit.log(user, 'HANDOFF_STATUS', 'NOTIFICATIONS', n.ref_id || notifId, stageAm);
    return updated;
  }
};

/* ==================== TRIGGER MANAGEMENT (QUOTA-SAFE) ==================== */

const Triggers = {
  MANAGED_HANDLERS: ['runMorningDigestTrigger', 'runEveningAuditTrigger'],

  getStatus: function(user) {
    if (user.system_role !== APP_CONFIG.ROLES.CHAIR) {
      throw new Error('የTrigger ቅንብር የሚታየው ለዋና ሰብሳቢው ብቻ ነው።');
    }
    const all = ScriptApp.getProjectTriggers();
    const activeHandlers = all.map(function(t) { return t.getHandlerFunction(); });
    return {
      total_project_triggers: all.length,
      quota_limit: 20,
      morning_enabled: activeHandlers.indexOf('runMorningDigestTrigger') !== -1,
      evening_enabled: activeHandlers.indexOf('runEveningAuditTrigger') !== -1
    };
  },

  _removeCore: function() {
    let removed = 0;
    ScriptApp.getProjectTriggers().forEach(function(t) {
      if (Triggers.MANAGED_HANDLERS.indexOf(t.getHandlerFunction()) !== -1) {
        ScriptApp.deleteTrigger(t);
        removed++;
      }
    });
    return { removed: removed, message: removed + ' አውቶማቲክ Triggers ጠፍተዋል።' };
  },

  _installCore: function() {
    this._removeCore();
    ScriptApp.newTrigger('runMorningDigestTrigger')
      .timeBased().everyDays(1).atHour(7).inTimezone(APP_CONFIG.TIMEZONE).create();
    ScriptApp.newTrigger('runEveningAuditTrigger')
      .timeBased().everyDays(1).atHour(20).inTimezone(APP_CONFIG.TIMEZONE).create();
    return {
      installed: 2,
      message: '2 አውቶማቲክ Triggers በርተዋል (ጠዋት 1:00/7:00 EAT እና ማታ 2:00/20:00 EAT)።'
    };
  },

  manage: function(user, action) {
    if (user.system_role !== APP_CONFIG.ROLES.CHAIR) {
      throw new Error('Triggers መቀየር የሚችለው ዋና ሰብሳቢው ብቻ ነው።');
    }
    const res = action === 'install' ? this._installCore() : this._removeCore();
    Audit.log(user, 'TRIGGERS_' + String(action).toUpperCase(), 'SETTINGS', 'TRIGGERS', res.message);
    return { result: res, status: this.getStatus(user) };
  }
};

/* ==================== BACKUP & DATA HEALTH CHECK ==================== */

const Backup = {
  /**
   * 1-ክሊክ Google Drive Snapshot Backup (በግል "Leadership OS Backups" ፎልደር ውስጥ)
   */
  createDriveSnapshot: function(user) {
    if (user.system_role !== APP_CONFIG.ROLES.CHAIR) {
      throw new Error('ባካፕ መፍጠር የሚችለው ዋና ሰብሳቢው ብቻ ነው።');
    }
    const ss = getSpreadsheet_();
    const settings = Db.getSettingsMap();
    const keepCount = Math.max(2, Math.min(20, parseInt(settings.BACKUP_KEEP_COUNT || '5', 10) || 5));

    const folderName = 'Leadership OS Backups';
    const folders = DriveApp.getFoldersByName(folderName);
    const folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(folderName);

    const stamp = Utilities.formatDate(new Date(), APP_CONFIG.TIMEZONE, 'yyyy-MM-dd_HH-mm');
    const copyName = 'Leadership_OS_Backup_' + stamp;
    const copied = DriveApp.getFileById(ss.getId()).makeCopy(copyName, folder);

    // ከkeepCount በላይ የቆዩ ባካፖችን በጥንቃቄ ማጽዳት
    const files = [];
    const it = folder.getFiles();
    while (it.hasNext()) {
      const f = it.next();
      if (f.getName().indexOf('Leadership_OS_Backup_') === 0) {
        files.push({ file: f, created: f.getDateCreated().getTime() });
      }
    }
    files.sort(function(a, b) { return b.created - a.created; });
    let pruned = 0;
    for (let i = keepCount; i < files.length; i++) {
      files[i].file.setTrashed(true);
      pruned++;
    }

    const now = nowIso_();
    Db.setSetting('LAST_BACKUP_AT', now, 'መጨረሻ ባካፕ የተያዘበት ጊዜ');
    Audit.log(user, 'BACKUP_DRIVE', 'BACKUP', copyName, 'የተያዙ፦ ' + Math.min(files.length, keepCount) + ' (የተጸዱ፦ ' + pruned + ')');

    return {
      mode: 'drive',
      file_name: copyName,
      folder_name: folderName,
      url: copied.getUrl(),
      last_backup_at: now,
      pruned_old: pruned
    };
  },

  /**
   * 1-ክሊክ Local JSON Backup (auth_hash እና salt ተደብቀው — ደኅንነቱ የተጠበቀ)
   */
  exportJson: function(user) {
    if (user.system_role !== APP_CONFIG.ROLES.CHAIR) {
      throw new Error('JSON ባካፕ ማውረድ የሚችለው ዋና ሰብሳቢው ብቻ ነው።');
    }
    const dump = {
      app: APP_CONFIG.APP_NAME,
      exported_at: nowIso_(),
      exported_by: user.person_id,
      sheets: {}
    };
    Object.keys(APP_CONFIG.SHEETS).forEach(function(key) {
      const shName = APP_CONFIG.SHEETS[key];
      let rows = Db.getAll(shName, true);
      if (shName === APP_CONFIG.SHEETS.PEOPLE) {
        rows = rows.map(Auth.sanitizePerson); // ሚስጥር Hash/Salt በJSON ውስጥ አይወጣም
      }
      dump.sheets[shName] = rows;
    });

    const now = nowIso_();
    Db.setSetting('LAST_BACKUP_AT', now, 'መጨረሻ ባካፕ የተያዘበት ጊዜ');
    Audit.log(user, 'BACKUP_JSON', 'BACKUP', 'JSON_EXPORT', '15 ሽቶች በJSON ተወስደዋል');

    return {
      mode: 'json',
      file_name: 'leadership-os-backup-' + todayStr_() + '.json',
      json_text: JSON.stringify(dump, null, 2),
      last_backup_at: now
    };
  }
};

const HealthCheck = {
  run: function(user) {
    if (!Auth.isMainExec(user)) throw new Error('ፈቃድ የለዎትም።');
    const ss = getSpreadsheet_();
    const warnings = [];
    const stats = {};

    // 1. 15ቱም ሽቶች መኖራቸውን መፈተሽ
    const missingSheets = [];
    Object.keys(APP_CONFIG.SHEETS).forEach(function(k) {
      const name = APP_CONFIG.SHEETS[k];
      const sh = ss.getSheetByName(name);
      if (!sh) missingSheets.push(name);
      else stats[name] = Math.max(0, sh.getLastRow() - 1);
    });
    if (missingSheets.length) warnings.push('የጎደሉ ሽቶች፦ ' + missingSheets.join(', '));

    // 2. በPEOPLE ውስጥ የተደገሙ ስልኮችና ሚስጥር ቁጥር የሌላቸው አመራሮች
    const people = Db.getAll(APP_CONFIG.SHEETS.PEOPLE, true);
    const seenPhones = {};
    let dupPhones = 0;
    let leadersNoPass = 0;
    people.forEach(function(p) {
      const ph = normalizePhone_(p.phone);
      if (ph) {
        if (seenPhones[ph]) dupPhones++;
        seenPhones[ph] = true;
      }
      if (p.system_role && p.system_role !== 'MEMBER' && (!p.auth_hash || !p.salt)) {
        leadersNoPass++;
      }
    });
    if (dupPhones > 0) warnings.push('በPEOPLE ውስጥ ' + dupPhones + ' የተደገመ ስልክ ቁጥር ተገኝቷል።');
    if (leadersNoPass > 0) warnings.push(leadersNoPass + ' አመራሮች ገና የመግቢያ ሚስጥር ቁጥር (Passcode) አልተሰጣቸውም።');

    // 3. ወደ ተግባር ያልተቀየሩ ጊዜ ያለፈባቸው ውሳኔዎች
    const today = todayStr_();
    const unlinkedDecs = Db.getAll(APP_CONFIG.SHEETS.DECISIONS, true).filter(function(d) {
      return d.status !== 'DONE' && !d.linked_task_id;
    }).length;
    if (unlinkedDecs > 0) warnings.push(unlinkedDecs + ' ክፍት የስብሰባ ውሳኔዎች ገና ወደ ተግባር (TASKS) አልተቀየሩም።');

    // 4. ባካፕ መያዙን መፈተሽ
    const settings = Db.getSettingsMap();
    if (!settings.LAST_BACKUP_AT) {
      warnings.push('ገና አንድም ባካፕ አልተያዘም — ቢያንስ በሳምንት 1 ጊዜ ባካፕ ይያዙ።');
    } else {
      const days = daysDiff_(String(settings.LAST_BACKUP_AT).slice(0, 10), today);
      if (days !== null && days >= 7) warnings.push('መጨረሻ ባካፕ ከተያዘ ' + days + ' ቀናት አልፈዋል።');
    }

    return {
      status: warnings.length === 0 ? 'HEALTHY' : 'WARNINGS',
      checked_at: nowIso_(),
      sheets_count: 15 - missingSheets.length,
      row_counts: stats,
      warnings: warnings
    };
  }
};

/* ==================== SETTINGS & AUDIT MANAGER ==================== */

const SettingsMgr = {
  getAdminData: function(user) {
    if (user.system_role !== APP_CONFIG.ROLES.CHAIR) {
      throw new Error('የሲስተም ቅንብር የሚታየው ለዋና ሰብሳቢው ብቻ ነው።');
    }
    const settings = Db.getSettingsMap();
    const auditLogs = Db.getAll(APP_CONFIG.SHEETS.AUDIT_LOG).slice(-25).reverse();
    let triggerStatus = { total_project_triggers: 0, quota_limit: 20, morning_enabled: false, evening_enabled: false };
    try { triggerStatus = Triggers.getStatus(user); } catch (e) {}

    return {
      settings: {
        DAILY_AVAILABLE_MIN: parseInt(settings.DAILY_AVAILABLE_MIN || '180', 10) || 180,
        ACADEMIC_YEAR: settings.ACADEMIC_YEAR || '2019 ዓ.ም',
        CARE_RADAR_DAYS: parseInt(settings.CARE_RADAR_DAYS || '14', 10) || 14,
        BACKUP_KEEP_COUNT: parseInt(settings.BACKUP_KEEP_COUNT || '5', 10) || 5,
        LAST_BACKUP_AT: settings.LAST_BACKUP_AT || 'ገና አልተያዘም',
        EXAM_MODE: String(settings.EXAM_MODE || 'FALSE').toUpperCase() === 'TRUE'
      },
      triggers: triggerStatus,
      audit_logs: auditLogs
    };
  },

  update: function(user, payload) {
    if (user.system_role !== APP_CONFIG.ROLES.CHAIR) {
      throw new Error('ቅንብር መቀየር የሚችለው ዋና ሰብሳቢው ብቻ ነው።');
    }
    const avail = Math.max(30, Math.min(720, parseInt(payload.DAILY_AVAILABLE_MIN || '180', 10) || 180));
    const careDays = Math.max(3, Math.min(60, parseInt(payload.CARE_RADAR_DAYS || '14', 10) || 14));
    const keepCnt = Math.max(2, Math.min(20, parseInt(payload.BACKUP_KEEP_COUNT || '5', 10) || 5));
    const yearAm = String(payload.ACADEMIC_YEAR || '2019 ዓ.ም').trim();

    Db.setSetting('DAILY_AVAILABLE_MIN', String(avail), 'በቀን ለአመራር ሥራ ያለ ነጻ ደቂቃ');
    Db.setSetting('CARE_RADAR_DAYS', String(careDays), 'ከአመራር ጋር ሳይደዋወሉ ሲቀሩ የሚያነቃ ቀን');
    Db.setSetting('BACKUP_KEEP_COUNT', String(keepCnt), 'በDrive የሚቀመጡ የባካፕ ቅጂዎች ብዛት');
    Db.setSetting('ACADEMIC_YEAR', yearAm, 'የአገልግሎት ዓመተ ምሕረት');

    Audit.log(user, 'SETTINGS_UPDATE', 'SETTINGS', 'CONFIG', 'Avail=' + avail + 'm, Care=' + careDays + 'd, Year=' + yearAm);
    return this.getAdminData(user);
  }
};

/**
 * የGoogle Drive ሙሉ ፈቃድ (Read+Write) መስጫ ረዳት (አንድ ጊዜ ብቻ ከApps Script ይነሳል)
 */
function authorizeDrivePermission() {
  const name = 'Leadership OS Backups';
  const it = DriveApp.getFoldersByName(name);
  const folder = it.hasNext() ? it.next() : DriveApp.createFolder(name);
  Logger.log('Drive ሙሉ ፈቃድ (Read+Write) ተሰጥቷል! ፎልደር፦ ' + folder.getName());
}
