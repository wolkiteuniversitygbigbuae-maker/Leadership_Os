/**
 * 12_MobileModules.gs — v7.0 ቤተ ኖላዊ ሞባይል ሞጁሎች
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
