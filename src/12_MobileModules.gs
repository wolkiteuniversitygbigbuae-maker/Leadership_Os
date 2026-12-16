/**
 * 12_MobileModules.gs — v7.2 ቤተ ጳውሎስ ሞባይል ሞጁሎች
 * 1. CareMembers — የአባላት እንክብካቤን ብቻ ለይቶ ማስገባትና ለ6ቱ ንዑሳን መመደብ (ሰብሳቢ ብቻ) + ዝምታ ራዳር
 * 2. BlocksNolawi — ያልተገደቡ የዶርም ብሎኮችና ካምፓስ ክልሎች + ኖላዊ WKU ሪፖርት ትስስር (DEP-01)
 * 3. ConfessionHub — 14 ንስሐ አባቶች፣ ንስሐ የገቡ/የቀረቡ ጠቅላላ ቁጥርና የቤተሰብ ክትትል (DEP-03)
 * 4. PulseReport — የ15 ሰከንድ ፈጣን ሪፖርት (Tap-Only Pulse)
 * 5. PrayerSupport — የአገልጋይ ሚስጥራዊ የጸሎትና ብርታት ጥሪ (ለሰብሳቢ ብቻ)
 * 6. TelegramBridge — ከ@WKUGG_19_Bot ጋር ቀጥታ ቅስቀሳ (Script Properties: TG_BOT_TOKEN)
 */

const CareMembers = {
  list: function(user) {
    const all = Db.getAll(APP_CONFIG.SHEETS.CARE_MEMBERS);
    if (Auth.isMainExec(user)) return all;
    return all.filter(function(m) {
      return String(m.assigned_sub_dept || '') === String(user.dept_id || '');
    });
  },

  /**
   * ከዋናው ሺት ወይም ከCSV ጽሑፍ ውስጥ የ«አባላት እንክብካቤ» የሆኑትን ብቻ ለይቶ ያስገባል (ሰብሳቢ ብቻ)
   */
  importCareOnly: function(user, rows) {
    if (user.system_role !== APP_CONFIG.ROLES.CHAIR) {
      throw new Error('ከዋናው ሺት የአባላት እንክብካቤን ለይቶ ማስገባት የሚችለው ዋና ሰብሳቢው ብቻ ነው።');
    }
    const list = Array.isArray(rows) ? rows : [];
    if (!list.length) throw new Error('የሚገባ የአባላት ዝርዝር የለም።');

    const existing = Db.getAll(APP_CONFIG.SHEETS.CARE_MEMBERS, true);
    const phoneSet = {};
    existing.forEach(function(m) {
      const p = normalizePhone_(m.phone);
      if (p) phoneSet[p] = true;
    });

    let imported = 0;
    let skippedOther = 0;
    let skippedDup = 0;

    list.forEach(function(r) {
      const name = String(r.full_name || r.name || '').trim();
      const phone = normalizePhone_(r.phone || '');
      const srcDept = String(r.source_dept || r.dept || 'የአባላት እንክብካቤ').trim();
      if (!name) return;

      // Filter ONLY Care Department records
      const isCare = srcDept.indexOf('እንክብካቤ') !== -1 ||
                     srcDept.indexOf('አባላት ጉዳይ') !== -1 ||
                     srcDept.toUpperCase().indexOf('CARE') !== -1 ||
                     srcDept === '';
      if (!isCare) {
        skippedOther++;
        return;
      }
      if (phone && phoneSet[phone]) {
        skippedDup++;
        return;
      }

      Db.append(APP_CONFIG.SHEETS.CARE_MEMBERS, {
        member_id: Db.nextId('MEM', APP_CONFIG.SHEETS.CARE_MEMBERS, 'member_id', 4),
        full_name: name,
        phone: phone,
        batch: String(r.batch || '').trim(),
        dept_study: String(r.dept_study || r.study || '').trim(),
        dorm_block: String(r.dorm_block || r.block || '').trim(),
        source_dept: 'የአባላት እንክብካቤ',
        assigned_sub_dept: String(r.assigned_sub_dept || 'UNASSIGNED').trim(),
        last_checked_at: '',
        status: 'ACTIVE',
        notes: String(r.notes || '').trim(),
        updated_at: nowIso_()
      });
      if (phone) phoneSet[phone] = true;
      imported++;
    });

    Audit.log(user, 'CARE_IMPORT', 'CARE_MEMBERS', 'BATCH',
      imported + ' ገብተዋል፣ ' + skippedOther + ' የሌላ ክፍል ተለይተው ቀርተዋል፣ ' + skippedDup + ' ድግግሞሽ');

    return {
      imported: imported,
      skipped_other: skippedOther,
      skipped_dup: skippedDup,
      message: imported + ' የአባላት እንክብካቤ አባላት ተለይተው ገብተዋል (' + skippedOther + ' የሌላ ክፍል ተቀንሰዋል)።'
    };
  },

  /**
   * አባላትን በግል ወይም በብዛት ወደ 6ቱ ንዑሳን ክፍላት መመደብ (ሰብሳቢ ብቻ)
   */
  assignToSubDept: function(user, memberIds, subDeptId) {
    if (user.system_role !== APP_CONFIG.ROLES.CHAIR) {
      throw new Error('አባላትን ለ6ቱ ንዑሳን ክፍላት መመደብ የሚችለው ዋና ሰብሳቢው ብቻ ነው።');
    }
    const allowed = ['UNASSIGNED', 'DEP-01', 'DEP-02', 'DEP-03', 'DEP-04', 'DEP-05', 'DEP-06'];
    if (allowed.indexOf(subDeptId) === -1) throw new Error('ልክ ያልሆነ ንዑስ ክፍል መለያ።');
    const ids = Array.isArray(memberIds) ? memberIds : [memberIds];
    let count = 0;
    ids.forEach(function(id) {
      if (!id) return;
      Db.updateById(APP_CONFIG.SHEETS.CARE_MEMBERS, 'member_id', id, {
        assigned_sub_dept: subDeptId,
        updated_at: nowIso_()
      });
      count++;
    });
    Audit.log(user, 'CARE_ASSIGN', 'CARE_MEMBERS', subDeptId, count + ' አባላት ወደ ' + subDeptId + ' ተመድበዋል');
    return { assigned_count: count, sub_dept_id: subDeptId };
  },

  markChecked: function(user, memberId, note) {
    const existing = Db.getAll(APP_CONFIG.SHEETS.CARE_MEMBERS, true).find(function(m) { return m.member_id === memberId; });
    if (!existing) throw new Error('አባሉ አልተገኘም።');
    if (!Auth.isMainExec(user) && existing.assigned_sub_dept !== user.dept_id) {
      throw new Error('ይህን አባል ለማዘመን ፈቃድ የለዎትም።');
    }
    const patch = { last_checked_at: todayStr_(), updated_at: nowIso_() };
    if (note !== undefined && String(note).trim()) patch.notes = String(note).trim();
    const updated = Db.updateById(APP_CONFIG.SHEETS.CARE_MEMBERS, 'member_id', memberId, patch);
    Audit.log(user, 'CARE_CHECK', 'CARE_MEMBERS', memberId, existing.full_name + ' ተጠይቋል');
    return updated;
  }
};

const BlocksNolawi = {
  list: function(user) {
    if (!Auth.isMainExec(user) && user.dept_id !== 'DEP-01') return [];
    return Db.getAll(APP_CONFIG.SHEETS.BLOCKS_NOLAWI);
  },

  save: function(user, payload) {
    if (!Auth.isMainExec(user) && user.dept_id !== 'DEP-01') {
      throw new Error('የብሎክና ኖላዊ መዝገብን ማስተካከል የሚችሉት ዋና አመራር እና የእንክብካቤ ክፍል ብቻ ናቸው።');
    }
    const label = String(payload.label_am || '').trim();
    if (!label) throw new Error('እባክዎ የብሎኩን ወይም የክልሉን ስም ያስገቡ።');

    const obj = {
      label_am: label,
      campus_zone: String(payload.campus_zone || 'ዋና ግቢ').trim(),
      gender_type: String(payload.gender_type || 'ወንድ').trim(),
      rep_name: String(payload.rep_name || '').trim(),
      rep_phone: normalizePhone_(payload.rep_phone || ''),
      nolawi_reported: payload.nolawi_reported === true || String(payload.nolawi_reported).toUpperCase() === 'TRUE',
      last_report_date: payload.last_report_date || (payload.nolawi_reported ? todayStr_() : ''),
      notes: String(payload.notes || '').trim(),
      updated_at: nowIso_()
    };

    if (payload.block_id) {
      const updated = Db.updateById(APP_CONFIG.SHEETS.BLOCKS_NOLAWI, 'block_id', payload.block_id, obj);
      Audit.log(user, 'BLOCK_UPDATE', 'BLOCKS_NOLAWI', payload.block_id, label);
      return updated;
    }
    obj.block_id = Db.nextId('BLK', APP_CONFIG.SHEETS.BLOCKS_NOLAWI, 'block_id', 3);
    const created = Db.append(APP_CONFIG.SHEETS.BLOCKS_NOLAWI, obj);
    Audit.log(user, 'BLOCK_CREATE', 'BLOCKS_NOLAWI', obj.block_id, label);
    return created;
  },

  toggleReported: function(user, blockId, reported) {
    if (!Auth.isMainExec(user) && user.dept_id !== 'DEP-01') throw new Error('ፈቃድ የለዎትም።');
    const isRep = reported === true || String(reported).toUpperCase() === 'TRUE';
    return Db.updateById(APP_CONFIG.SHEETS.BLOCKS_NOLAWI, 'block_id', blockId, {
      nolawi_reported: isRep,
      last_report_date: isRep ? todayStr_() : '',
      updated_at: nowIso_()
    });
  },

  syncFromNolawi: function(user) {
    if (!Auth.isMainExec(user) && user.dept_id !== 'DEP-01') throw new Error('ፈቃድ የለዎትም።');
    const url = PropertiesService.getScriptProperties().getProperty('NOLAWI_API_URL');
    if (!url) {
      return {
        synced: false,
        message: 'የኖላዊ አፕ ሊንክ (NOLAWI_API_URL) በScript Properties ገና አልተቀመጠም፤ ሲያስቀምጡ በቀጥታ ያመሳስላል። ለጊዜው ባለበት በእጅ ማዘመን ይችላሉ።'
      };
    }
    try {
      const resp = UrlFetchApp.fetch(url, { method: 'get', muteHttpExceptions: true });
      const data = JSON.parse(resp.getContentText() || '{}');
      Audit.log(user, 'NOLAWI_SYNC', 'BLOCKS_NOLAWI', 'SYNC', 'ከኖላዊ WKU ጋር ተመሳስሏል');
      return { synced: true, message: 'ከኖላዊ WKU ጋር በስኬት ተመሳስሏል!', raw_count: (data.blocks || []).length };
    } catch (e) {
      return { synced: false, message: 'ከኖላዊ ጋር ለመገናኘት አልተቻለም፦ ' + e.message };
    }
  }
};

const ConfessionHub = {
  list: function(user) {
    if (!Auth.isMainExec(user) && user.dept_id !== 'DEP-03') return [];
    return Db.getAll(APP_CONFIG.SHEETS.CONFESSION_FATHERS);
  },

  saveFather: function(user, payload) {
    if (!Auth.isMainExec(user) && user.dept_id !== 'DEP-03') {
      throw new Error('የንስሐ አባቶች መዝገብን ማስተካከል የሚችሉት ዋና አመራር እና የንስሐ አባት ክፍል ብቻ ናቸው።');
    }
    const name = String(payload.father_name || '').trim();
    if (!name) throw new Error('እባክዎ የንስሐ አባቱን ስም ያስገቡ።');

    const obj = {
      father_name: name,
      rep_names: String(payload.rep_names || '').trim(),
      total_children: Math.max(0, parseInt(payload.total_children || '0', 10) || 0),
      families_count: Math.max(0, parseInt(payload.families_count || '0', 10) || 0),
      confessed_count: Math.max(0, parseInt(payload.confessed_count || '0', 10) || 0),
      communion_count: Math.max(0, parseInt(payload.communion_count || '0', 10) || 0),
      last_gubae_date: String(payload.last_gubae_date || '').slice(0, 10),
      family_followup_ok: payload.family_followup_ok === true || String(payload.family_followup_ok).toUpperCase() === 'TRUE',
      notes: String(payload.notes || '').trim(),
      updated_at: nowIso_()
    };

    if (payload.father_id) {
      const updated = Db.updateById(APP_CONFIG.SHEETS.CONFESSION_FATHERS, 'father_id', payload.father_id, obj);
      Audit.log(user, 'FATHER_UPDATE', 'CONFESSION_FATHERS', payload.father_id, name);
      return updated;
    }
    obj.father_id = Db.nextId('FTH', APP_CONFIG.SHEETS.CONFESSION_FATHERS, 'father_id', 2);
    const created = Db.append(APP_CONFIG.SHEETS.CONFESSION_FATHERS, obj);
    Audit.log(user, 'FATHER_CREATE', 'CONFESSION_FATHERS', obj.father_id, name);
    return created;
  }
};

const PrayerSupport = {
  /**
   * አገልጋይ «ጫና በዛብኝ / ጸሎት እፈልጋለሁ» ሲል ለዋና ሰብሳቢ (CHAIR) ብቻ የሚደርስ ሚስጥራዊ መልዕክት
   */
  request: function(user, payload) {
    const mood = String(payload.mood || 'ጸሎት እፈልጋለሁ').trim();
    const msg = String(payload.message_am || '').trim() || 'በአገልግሎት ጫና ውስጥ ስለሆንኩ በጸሎትና በምክር አስበኝ።';
    const notif = Db.append(APP_CONFIG.SHEETS.NOTIFICATIONS, {
      notif_id: Db.nextId('NTF', APP_CONFIG.SHEETS.NOTIFICATIONS, 'notif_id', 4),
      notif_type: 'PRAYER_SUPPORT',
      target_role: 'CHAIR',
      target_dept_id: 'MAIN',
      target_person_id: '',
      severity: 'HIGH',
      title_am: '🙏 ሚስጥራዊ የጸሎትና ብርታት ጥሪ — ' + user.full_name,
      message_am: '[' + mood + '] ' + msg,
      ref_id: user.person_id,
      is_read: false,
      ack_by_csv: '',
      created_by: user.person_id,
      created_at: nowIso_()
    });
    Audit.log(user, 'PRAYER_REQUEST', 'NOTIFICATIONS', notif.notif_id, 'ለዋና ሰብሳቢ ብቻ ተልኳል');
    return { ok: true, notif_id: notif.notif_id, message: 'የጸሎት ጥያቄዎ በሚስጥር ለዋና ሰብሳቢው ብቻ ደርሷል።' };
  }
};

const TelegramBridge = {
  /**
   * ከ@WKUGG_19_Bot ጋር ቀጥታ ቅስቀሳ (TG_BOT_TOKEN እና TG_DEFAULT_CHAT_ID በScript Properties ሲኖሩ)
   */
  broadcast: function(user, payload) {
    const text = String(payload.message_am || '').trim();
    if (!text) throw new Error('እባክዎ የሚላከውን መልዕክት ይጻፉ።');
    const target = String(payload.target_label || 'ሁሉም አመራሮች').trim();

    const props = PropertiesService.getScriptProperties();
    const botToken = props.getProperty('TG_BOT_TOKEN');
    const chatId = String(payload.chat_id || props.getProperty('TG_DEFAULT_CHAT_ID') || '').trim();

    let sentLive = false;
    let infoMsg = 'መልዕክቱ በሲስተም ኖቲፊኬሽን ተመዝግቧል። በቀጥታ በ@WKUGG_19_Bot ለመላክ TG_BOT_TOKEN እና TG_DEFAULT_CHAT_ID በScript Properties ያስቀምጡ።';

    if (botToken && chatId) {
      try {
        const res = UrlFetchApp.fetch('https://api.telegram.org/bot' + botToken + '/sendMessage', {
          method: 'post',
          contentType: 'application/json',
          payload: JSON.stringify({ chat_id: chatId, text: '📢 ' + text }),
          muteHttpExceptions: true
        });
        const body = JSON.parse(res.getContentText() || '{}');
        if (body.ok) {
          sentLive = true;
          infoMsg = 'መልዕክቱ በቀጥታ በ@WKUGG_19_Bot ተልኳል!';
        }
      } catch (e) {
        infoMsg = 'የቴሌግራም መላኪያ ስህተት፦ ' + e.message;
      }
    }

    // Always also post as in-app notification
    Db.append(APP_CONFIG.SHEETS.NOTIFICATIONS, {
      notif_id: Db.nextId('NTF', APP_CONFIG.SHEETS.NOTIFICATIONS, 'notif_id', 4),
      notif_type: 'BROADCAST',
      target_role: 'ALL',
      target_dept_id: payload.target_dept_id || '',
      target_person_id: '',
      severity: 'INFO',
      title_am: '📢 ቅስቀሳ — ' + target,
      message_am: text,
      ref_id: '',
      is_read: false,
      ack_by_csv: '',
      created_by: user.person_id,
      created_at: nowIso_()
    });

    Audit.log(user, 'TG_BROADCAST', 'NOTIFICATIONS', target, (sentLive ? 'LIVE_BOT | ' : 'IN_APP | ') + text.slice(0, 60));
    return { sent_live: sentLive, message: infoMsg };
  }
};


/**
 * 7. MasterStudentBridge — ከዋናው 2,476+ Master Student Google Sheet ጋር ቀጥታ ትስስር
 * - የአባላት እንክብካቤን ብቻ ለይቶ ከስልክ ቁጥር ጋር ወደ CARE_MEMBERS ማስገባት (ሰብሳቢ ብቻ)
 * - በየንስሐ አባቱ ሥር ያሉ ልጆችን ከስልክ ቁጥር ጋር ማሳየት (DEP-03)
 * - በየዶርም ብሎኩ ያሉ ተማሪዎችን ከስልክ ቁጥር ጋር ማሳየት (DEP-01)
 */
const MasterStudentBridge = {
  extractSheetId_: function(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    const m = s.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    return m ? m[1] : s;
  },

  getIntegrationProps: function(user) {
    if (user.system_role !== APP_CONFIG.ROLES.CHAIR) {
      throw new Error('የውጭ ትስስር ቅንብሮችን ማየት የሚችለው ዋና ሰብሳቢው ብቻ ነው።');
    }
    const p = PropertiesService.getScriptProperties();
    return {
      master_sheet_id: p.getProperty('MASTER_STUDENT_SHEET_ID') || '',
      master_tab_name: p.getProperty('MASTER_STUDENT_TAB_NAME') || '',
      master_care_keyword: p.getProperty('MASTER_CARE_KEYWORD') || '',
      nolawi_api_url: p.getProperty('NOLAWI_API_URL') || '',
      tg_default_chat_id: p.getProperty('TG_DEFAULT_CHAT_ID') || '',
      tg_bot_configured: !!p.getProperty('TG_BOT_TOKEN')
    };
  },

  saveIntegrationProps: function(user, payload) {
    if (user.system_role !== APP_CONFIG.ROLES.CHAIR) {
      throw new Error('የውጭ ትስስር ቅንብሮችን ማስቀመጥ የሚችለው ዋና ሰብሳቢው ብቻ ነው።');
    }
    const p = PropertiesService.getScriptProperties();
    if (payload.master_sheet_id !== undefined) {
      const id = this.extractSheetId_(payload.master_sheet_id);
      if (id) p.setProperty('MASTER_STUDENT_SHEET_ID', id);
      else p.deleteProperty('MASTER_STUDENT_SHEET_ID');
    }
    if (payload.master_tab_name !== undefined) {
      const tab = String(payload.master_tab_name || '').trim();
      if (tab) p.setProperty('MASTER_STUDENT_TAB_NAME', tab);
      else p.deleteProperty('MASTER_STUDENT_TAB_NAME');
    }
    if (payload.master_care_keyword !== undefined) {
      const kw = String(payload.master_care_keyword || '').trim();
      if (kw) p.setProperty('MASTER_CARE_KEYWORD', kw);
      else p.deleteProperty('MASTER_CARE_KEYWORD');
    }
    if (payload.nolawi_api_url !== undefined) {
      const nu = String(payload.nolawi_api_url || '').trim();
      if (nu) p.setProperty('NOLAWI_API_URL', nu);
      else p.deleteProperty('NOLAWI_API_URL');
    }
    if (payload.tg_default_chat_id !== undefined) {
      const cid = String(payload.tg_default_chat_id || '').trim();
      if (cid) p.setProperty('TG_DEFAULT_CHAT_ID', cid);
      else p.deleteProperty('TG_DEFAULT_CHAT_ID');
    }
    if (payload.tg_bot_token !== undefined && String(payload.tg_bot_token).trim()) {
      p.setProperty('TG_BOT_TOKEN', String(payload.tg_bot_token).trim());
    }
    Audit.log(user, 'INTEGRATION_SAVE', 'SETTINGS', 'MASTER_STUDENT', 'የMaster Student / ኖላዊ / ቦት ትስስር ተዘምኗል');
    return { ok: true, props: this.getIntegrationProps(user), message: 'የትስስር ቅንብሮች በስኬት ተቀምጠዋል!' };
  },

  readMasterRows_: function() {
    const p = PropertiesService.getScriptProperties();
    const sheetId = p.getProperty('MASTER_STUDENT_SHEET_ID');
    if (!sheetId) {
      throw new Error('MASTER_NOT_LINKED: Master Student Google Sheet ገና አልተገናኘም፤ ሊንኩን አንድ ጊዜ ያስገቡ።');
    }
    let ss;
    try {
      ss = SpreadsheetApp.openById(sheetId);
    } catch (e) {
      throw new Error('Master Student ሺቱን መክፈት አልተቻለም (ID ወይም የማየት ፈቃድ ያረጋግጡ)፦ ' + e.message);
    }
    const wantedTab = String(p.getProperty('MASTER_STUDENT_TAB_NAME') || '').trim();
    let sh = wantedTab ? ss.getSheetByName(wantedTab) : null;
    if (!sh) {
      const names = ['Master Student', 'Master_Student', 'MASTER_STUDENT', 'Master', 'Students', 'አባላት', 'Sheet1'];
      for (let i = 0; i < names.length; i++) {
        const cand = ss.getSheetByName(names[i]);
        if (cand) { sh = cand; break; }
      }
    }
    if (!sh) sh = ss.getSheets()[0];
    const values = sh.getDataRange().getValues();
    if (values.length < 2) return { sheet_name: sh.getName(), rows: [] };

    const headers = values[0].map(function(h) { return String(h || '').trim().toLowerCase(); });
    function findCol(keywords) {
      for (let k = 0; k < keywords.length; k++) {
        const kw = keywords[k].toLowerCase();
        for (let c = 0; c < headers.length; c++) {
          if (headers[c] === kw) return c;
        }
      }
      for (let k = 0; k < keywords.length; k++) {
        const kw = keywords[k].toLowerCase();
        for (let c = 0; c < headers.length; c++) {
          if (headers[c].indexOf(kw) !== -1) return c;
        }
      }
      return -1;
    }

    const col = {
      name: findCol(['ሙሉ ስም', 'ስም', 'full_name', 'student_name', 'full name', 'name']),
      phone: findCol(['ስልክ ቁጥር', 'ስልክ', 'phone', 'mobile', 'tel', 'phone_number', 'contact']),
      batch: findCol(['ባች', 'ዓመት', 'batch', 'year', 'academic_year']),
      deptStudy: findCol(['ዲፓርትመንት', 'ትምህርት ክፍል', 'dept_study', 'department', 'field', 'stream']),
      block: findCol(['ብሎክ', 'ዶርም', 'dorm_block', 'block', 'dorm', 'campus', 'residence']),
      serviceDept: findCol(['የአገልግሎት ክፍል', 'አገልግሎት ክፍል', 'ክፍል', 'service_dept', 'service', 'committee', 'unit']),
      father: findCol(['የንስሐ አባት', 'ንስሐ አባት', 'confession_father', 'spiritual_father', 'father', 'neseha']),
      family: findCol(['የቤተሰብ ስም', 'ቤተሰብ', 'family', 'beteseb', 'group'])
    };

    const rows = [];
    for (let i = 1; i < values.length; i++) {
      const r = values[i];
      const name = col.name >= 0 ? String(r[col.name] || '').trim() : '';
      if (!name) continue;
      rows.push({
        full_name: name,
        phone: col.phone >= 0 ? normalizePhone_(r[col.phone]) : '',
        batch: col.batch >= 0 ? String(r[col.batch] || '').trim() : '',
        dept_study: col.deptStudy >= 0 ? String(r[col.deptStudy] || '').trim() : '',
        dorm_block: col.block >= 0 ? String(r[col.block] || '').trim() : '',
        source_dept: col.serviceDept >= 0 ? String(r[col.serviceDept] || '').trim() : '',
        confession_father: col.father >= 0 ? String(r[col.father] || '').trim() : '',
        family_name: col.family >= 0 ? String(r[col.family] || '').trim() : ''
      });
    }
    return { sheet_name: sh.getName(), rows: rows, detected_cols: col };
  },

  /**
   * ከMaster Student ሺት «የአባላት እንክብካቤ» የሆኑትን ብቻ ለይቶ ከስልክ ቁጥራቸው ጋር ያመሳስላል (ሰብሳቢ ብቻ)
   */
  syncCareFromMaster: function(user) {
    if (user.system_role !== APP_CONFIG.ROLES.CHAIR) {
      throw new Error('ከMaster Student የአባላት እንክብካቤን ማመሳሰል የሚችለው ዋና ሰብሳቢው ብቻ ነው።');
    }
    const res = this.readMasterRows_();
    const existing = Db.getAll(APP_CONFIG.SHEETS.CARE_MEMBERS, true);
    const byPhone = {};
    const byName = {};
    existing.forEach(function(m) {
      const ph = normalizePhone_(m.phone);
      if (ph) byPhone[ph] = m;
      byName[String(m.full_name || '').trim().toLowerCase()] = m;
    });

    let added = 0;
    let updatedPhones = 0;
    let skippedOther = 0;

    res.rows.forEach(function(r) {
      const sd = String(r.source_dept || '').trim();
      const isCare = MasterStudentBridge.isCareDept_(sd);
      if (!isCare) {
        skippedOther++;
        return;
      }

      const found = (r.phone && byPhone[r.phone]) || byName[r.full_name.toLowerCase()];
      if (found) {
        // Fill missing phone or dorm_block without overwriting sub-dept assignment
        const patch = {};
        if (!found.phone && r.phone) patch.phone = r.phone;
        if (!found.dorm_block && r.dorm_block) patch.dorm_block = r.dorm_block;
        if (!found.batch && r.batch) patch.batch = r.batch;
        if (Object.keys(patch).length > 0) {
          patch.updated_at = nowIso_();
          Db.updateById(APP_CONFIG.SHEETS.CARE_MEMBERS, 'member_id', found.member_id, patch);
          updatedPhones++;
        }
        return;
      }

      const created = Db.append(APP_CONFIG.SHEETS.CARE_MEMBERS, {
        member_id: Db.nextId('MEM', APP_CONFIG.SHEETS.CARE_MEMBERS, 'member_id', 4),
        full_name: r.full_name,
        phone: r.phone,
        batch: r.batch,
        dept_study: r.dept_study,
        dorm_block: r.dorm_block,
        source_dept: sd || 'የአባላት እንክብካቤ',
        assigned_sub_dept: 'UNASSIGNED',
        last_checked_at: '',
        status: 'ACTIVE',
        notes: r.confession_father ? ('ንስሐ አባት፦ ' + r.confession_father) : '',
        updated_at: nowIso_()
      });
      if (r.phone) byPhone[r.phone] = created;
      byName[r.full_name.toLowerCase()] = created;
      added++;
    });

    Audit.log(user, 'MASTER_SYNC_CARE', 'CARE_MEMBERS', res.sheet_name,
      added + ' አዲስ ገብተዋል፣ ' + updatedPhones + ' ስልክ/መረጃ ዘምኗል፣ ' + skippedOther + ' የሌላ ክፍል ቀርተዋል');

    return {
      sheet_name: res.sheet_name,
      total_scanned: res.rows.length,
      added: added,
      updated_phones: updatedPhones,
      skipped_other: skippedOther,
      message: 'ከ«' + res.sheet_name + '» (' + res.rows.length + ' ረድፎች) ' + added + ' አዲስ የአባላት እንክብካቤ አባላት ገብተዋል፤ ' + updatedPhones + ' ስልኮች ዘምነዋል (' + skippedOther + ' የሌላ ክፍል ተለይተው ቀርተዋል)።'
    };
  },

  /**
   * ለንስሐ አባት ክፍል (DEP-03) — በአንድ ንስሐ አባት ሥር ያሉ ልጆችን ከስልክ ቁጥራቸው ጋር ያመጣል
   */
  getFatherChildren: function(user, fatherName) {
    if (!Auth.isMainExec(user) && user.dept_id !== 'DEP-03') {
      throw new Error('የንስሐ ልጆችን ዝርዝር ማየት የሚችሉት ዋና አመራር እና የንስሐ አባት ክፍል ብቻ ናቸው።');
    }
    const query = String(fatherName || '').replace(/\(.*?\)/g, '').trim().toLowerCase();
    if (!query) throw new Error('የንስሐ አባት ስም ያስፈልጋል።');
    const res = this.readMasterRows_();
    const tokens = query.split(/\s+/).filter(function(x) { return x.length >= 2 && x !== 'ቀሲስ' && x !== 'መጋቤ' && x !== 'አባ'; });
    const matches = res.rows.filter(function(r) {
      const f = String(r.confession_father || '').toLowerCase();
      if (!f) return false;
      if (f.indexOf(query) !== -1) return true;
      return tokens.length > 0 && tokens.every(function(tok) { return f.indexOf(tok) !== -1; });
    });
    return {
      father_name: fatherName,
      total: matches.length,
      students: matches.slice(0, 250)
    };
  },

  /**
   * ለእንክብካቤ ክፍል (DEP-01) — በአንድ ዶርም ብሎክ/ክልል ያሉ ተማሪዎችን ከስልክ ቁጥራቸው ጋር ያመጣል
   */
  getBlockStudents: function(user, blockLabel) {
    if (!Auth.isMainExec(user) && user.dept_id !== 'DEP-01') {
      throw new Error('የብሎክ ተማሪዎችን ማየት የሚችሉት ዋና አመራር እና የእንክብካቤ ክፍል ብቻ ናቸው።');
    }
    const raw = String(blockLabel || '').trim();
    const nums = raw.match(/\d+/g) || [];
    const res = this.readMasterRows_();
    const matches = res.rows.filter(function(r) {
      const b = String(r.dorm_block || '').trim();
      if (!b) return false;
      if (b.toLowerCase().indexOf(raw.toLowerCase()) !== -1) return true;
      if (raw.indexOf('ጉብሬ') !== -1 && b.indexOf('ጉብሬ') !== -1) return true;
      if (raw.indexOf('ሬሜዲያል') !== -1 && (b.indexOf('ሬሜዲያል') !== -1 || b.toLowerCase().indexOf('remedial') !== -1)) return true;
      if (nums.length === 2) {
        const bNum = parseInt((b.match(/\d+/) || ['0'])[0], 10);
        const lo = parseInt(nums[0], 10), hi = parseInt(nums[1], 10);
        if (bNum >= Math.min(lo, hi) && bNum <= Math.max(lo, hi)) return true;
      } else if (nums.length === 1) {
        if (b.indexOf(nums[0]) !== -1) return true;
      }
      return false;
    });
    return {
      block_label: blockLabel,
      total: matches.length,
      students: matches.slice(0, 250)
    };
  },

  isCareDept_: function(rawDept) {
    const sd = String(rawDept || '').trim();
    if (!sd) return false;
    const customKw = String(PropertiesService.getScriptProperties().getProperty('MASTER_CARE_KEYWORD') || '').trim();
    if (customKw) {
      const parts = customKw.split(/[,\/፣]+/).map(function(x) { return x.trim().toLowerCase(); }).filter(Boolean);
      const low = sd.toLowerCase();
      if (parts.some(function(p) { return low.indexOf(p) !== -1; })) return true;
    }
    // Exclude non-care departments explicitly
    if (sd.indexOf('ዕቅድ ክትትል') !== -1) return false;
    const low = sd.toLowerCase();
    return sd.indexOf('አባላት') !== -1 ||
           sd.indexOf('እንክብካቤ') !== -1 ||
           sd.indexOf('ምክክር') !== -1 ||
           sd.indexOf('ንስሐ') !== -1 ||
           sd.indexOf('ዕቅበተ') !== -1 ||
           sd.indexOf('አቅም ማጎልበቻ') !== -1 ||
           low.indexOf('care') !== -1 ||
           low.indexOf('member') !== -1;
  },

  testConnection: function(user) {
    if (user.system_role !== APP_CONFIG.ROLES.CHAIR) {
      throw new Error('ፈቃድ ለዋና ሰብሳቢ ብቻ ነው።');
    }
    const res = this.readMasterRows_();
    let careCount = 0;
    const deptCounts = {};
    res.rows.forEach(function(r) {
      const sd = r.source_dept || '(ባዶ)';
      deptCounts[sd] = (deptCounts[sd] || 0) + 1;
      if (MasterStudentBridge.isCareDept_(r.source_dept)) careCount++;
    });
    const topDepts = Object.keys(deptCounts).sort(function(a, b) { return deptCounts[b] - deptCounts[a]; }).slice(0, 8)
      .map(function(k) { return k + ' (' + deptCounts[k] + ')'; });
    return {
      sheet_name: res.sheet_name,
      total_rows: res.rows.length,
      care_matched: careCount,
      top_depts: topDepts,
      detected_cols: res.detected_cols
    };
  }
};
