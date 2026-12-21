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
    const all = Db.getAll(APP_CONFIG.SHEETS.CARE_MEMBERS).map(function(m) {
      const copy = Object.assign({}, m);
      copy.phone = normalizePhone_(copy.phone);
      return copy;
    });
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
    const ids = (Array.isArray(memberIds) ? memberIds : [memberIds]).map(function(x) { return String(x || '').trim(); }).filter(Boolean);
    if (!ids.length) throw new Error('እባክዎ ቢያንስ አንድ አባል ይምረጡ።');

    const idSet = {};
    ids.forEach(function(id) { idSet[id] = true; });

    const lock = LockService.getScriptLock();
    if (!lock.tryLock(APP_CONFIG.LOCK_TIMEOUT_MS)) {
      throw new Error('ሲስተሙ በሌላ ጽሑፍ ተይዟል። እባክዎ ከጥቂት ሰከንዶች በኋላ ደግመው ይሞክሩ።');
    }
    try {
      const ss = getSpreadsheet_();
      const sh = ss.getSheetByName(APP_CONFIG.SHEETS.CARE_MEMBERS);
      if (!sh || sh.getLastRow() < 2) throw new Error('የአባላት እንክብካቤ መዝገብ አልተገኘም።');

      const data = sh.getDataRange().getValues();
      const headers = data[0].map(function(h) { return String(h || '').trim(); });
      const idCol = headers.indexOf('member_id');
      const subCol = headers.indexOf('assigned_sub_dept');
      const updCol = headers.indexOf('updated_at');
      const phCol = headers.indexOf('phone');
      if (idCol === -1 || subCol === -1) throw new Error('የCARE_MEMBERS ዓምዶች አልተሟሉም።');

      const now = nowIso_();
      let count = 0;
      let transferCount = 0;
      for (let i = 1; i < data.length; i++) {
        if (phCol !== -1 && data[i][phCol]) {
          data[i][phCol] = normalizePhone_(data[i][phCol]);
        }
        const mid = String(data[i][idCol] || '').trim();
        if (idSet[mid]) {
          const prev = String(data[i][subCol] || '').trim();
          if (prev && prev !== 'UNASSIGNED' && prev !== subDeptId) transferCount++;
          data[i][subCol] = subDeptId;
          if (updCol !== -1) data[i][updCol] = now;
          count++;
        }
      }

      if (count > 0) {
        if (phCol !== -1) {
          sh.getRange(2, phCol + 1, data.length - 1, 1).setNumberFormat('@');
        }
        sh.getRange(2, 1, data.length - 1, headers.length).setValues(data.slice(1));
        Db.invalidate(APP_CONFIG.SHEETS.CARE_MEMBERS);
      }

      Audit.log(user, 'CARE_ASSIGN', 'CARE_MEMBERS', subDeptId, count + ' አባላት ወደ ' + subDeptId + ' ተመድበዋል');
      return { assigned_count: count, transfer_count: transferCount, sub_dept_id: subDeptId };
    } finally {
      lock.releaseLock();
    }
  },

  /**
   * ያልተመደቡ የአባላት እንክብካቤ አባላትን ለ5ቱ ንዑሳን ብቻ (ዕቅበተ እምነትን ሳይጨምር) በክብደት/ብዛት በራስ-ሰር ያከፋፍላል።
   * ቀድመው የተመደቡ አባላት በፍጹም አይነኩም (ዝውውር በሰብሳቢ ብቻ ይደረጋል)።
   * ቅድሚያ፦ DEP-01 (እንክብካቤ - ብዙ) > DEP-03 (ንስሐ አባት) > DEP-02, DEP-04, DEP-05 (ለመረጃ IT/CS ቅድሚያ)
   */
  autoDistribute: function(user, payload) {
    if (user.system_role !== APP_CONFIG.ROLES.CHAIR) {
      throw new Error('አውቶማቲክ ምደባ ማከናወን የሚችለው ዋና ሰብሳቢው ብቻ ነው።');
    }
    const p = payload || {};
    const targetDepts = ['DEP-01', 'DEP-03', 'DEP-02', 'DEP-04', 'DEP-05']; // DEP-06 (ዕቅበተ እምነት) ፈጽሞ አይካተትም!
    const rawWeights = p.weights || { 'DEP-01': 40, 'DEP-03': 24, 'DEP-02': 12, 'DEP-04': 12, 'DEP-05': 12 };

    const weights = {};
    let weightSum = 0;
    targetDepts.forEach(function(d) {
      const w = Math.max(0, Number(rawWeights[d] || 0));
      weights[d] = w;
      weightSum += w;
    });
    if (weightSum <= 0) {
      weights['DEP-01'] = 40; weights['DEP-03'] = 24; weights['DEP-02'] = 12; weights['DEP-04'] = 12; weights['DEP-05'] = 12;
      weightSum = 100;
    }

    const lock = LockService.getScriptLock();
    if (!lock.tryLock(APP_CONFIG.LOCK_TIMEOUT_MS)) {
      throw new Error('ሲስተሙ በሌላ ጽሑፍ ተይዟል። ከጥቂት ሰከንዶች በኋላ ደግመው ይሞክሩ።');
    }
    try {
      const ss = getSpreadsheet_();
      const sh = ss.getSheetByName(APP_CONFIG.SHEETS.CARE_MEMBERS);
      if (!sh || sh.getLastRow() < 2) throw new Error('የሚመደብ የአባላት ዝርዝር የለም።');

      const data = sh.getDataRange().getValues();
      const headers = data[0].map(function(h) { return String(h || '').trim(); });
      const subCol = headers.indexOf('assigned_sub_dept');
      const updCol = headers.indexOf('updated_at');
      const phCol = headers.indexOf('phone');
      const studyCol = headers.indexOf('dept_study');
      const blockCol = headers.indexOf('dorm_block');
      if (subCol === -1) throw new Error('assigned_sub_dept ዓምድ አልተገኘም።');

      const curCounts = { 'DEP-01': 0, 'DEP-03': 0, 'DEP-02': 0, 'DEP-04': 0, 'DEP-05': 0 };
      const unassignedIndices = [];
      let preservedCount = 0;

      for (let i = 1; i < data.length; i++) {
        if (phCol !== -1 && data[i][phCol]) {
          data[i][phCol] = normalizePhone_(data[i][phCol]);
        }
        const cur = String(data[i][subCol] || '').trim();
        if (!cur || cur === 'UNASSIGNED') {
          unassignedIndices.push(i);
        } else {
          preservedCount++;
          if (curCounts[cur] !== undefined) curCounts[cur]++;
        }
      }

      const totalToAssign = unassignedIndices.length;
      if (totalToAssign === 0) {
        return {
          assigned_count: 0,
          preserved_count: preservedCount,
          breakdown: curCounts,
          message: 'ሁሉም አባላት ቀድመው ተመድበዋል (ያልተመደበ የለም)። ዝውውር ከፈለጉ በስም ፈልገው መቀየር ይችላሉ።'
        };
      }

      // Calculate final balanced target across the 5 departments, accounting for already-assigned members
      const total5Pool = totalToAssign + targetDepts.reduce(function(s, d) { return s + curCounts[d]; }, 0);
      const rawNeeds = {};
      let sumNeeds = 0;
      targetDepts.forEach(function(d) {
        const idealTotal = (total5Pool * weights[d]) / weightSum;
        rawNeeds[d] = Math.max(0, idealTotal - curCounts[d]);
        sumNeeds += rawNeeds[d];
      });

      const quotas = {};
      let allocated = 0;
      const remainders = [];
      targetDepts.forEach(function(d) {
        const exact = sumNeeds > 0 ? (totalToAssign * rawNeeds[d]) / sumNeeds : (totalToAssign * weights[d]) / weightSum;
        const fl = Math.floor(exact);
        quotas[d] = fl;
        allocated += fl;
        remainders.push({ dept: d, rem: exact - fl, weight: weights[d] });
      });
      remainders.sort(function(a, b) {
        if (b.rem !== a.rem) return b.rem - a.rem;
        return b.weight - a.weight;
      });
      let remLeft = totalToAssign - allocated;
      for (let r = 0; r < remainders.length && remLeft > 0; r++) {
        quotas[remainders[r].dept]++;
        remLeft--;
      }

      const now = nowIso_();
      const addedBreakdown = { 'DEP-01': 0, 'DEP-03': 0, 'DEP-02': 0, 'DEP-04': 0, 'DEP-05': 0 };
      const assignedFlag = {};

      // Step 1: Smart match tech/IT/CS/SE/IS students into DEP-05 (መረጃ) first up to its quota
      if (quotas['DEP-05'] > 0 && studyCol !== -1) {
        const techRe = /(software|computer|information|data|\bit\b|\bcs\b|\bis\b|ict|computing|cyber|network)/i;
        for (let k = 0; k < unassignedIndices.length && quotas['DEP-05'] > 0; k++) {
          const idx = unassignedIndices[k];
          const study = String(data[idx][studyCol] || '');
          if (techRe.test(study)) {
            data[idx][subCol] = 'DEP-05';
            if (updCol !== -1) data[idx][updCol] = now;
            assignedFlag[idx] = true;
            quotas['DEP-05']--;
            addedBreakdown['DEP-05']++;
          }
        }
      }

      // Step 2: Sort remaining unassigned by dorm_block so blocks distribute evenly across the 5 depts
      const remaining = unassignedIndices.filter(function(idx) { return !assignedFlag[idx]; });
      if (blockCol !== -1) {
        remaining.sort(function(a, b) {
          return String(data[a][blockCol] || '').localeCompare(String(data[b][blockCol] || ''));
        });
      }

      // Step 3: Weighted proportional interleaving so dorm blocks are evenly spread
      const initialNeed = {};
      targetDepts.forEach(function(d) { initialNeed[d] = quotas[d]; });
      const placedSoFar = { 'DEP-01': 0, 'DEP-03': 0, 'DEP-02': 0, 'DEP-04': 0, 'DEP-05': 0 };

      remaining.forEach(function(idx) {
        // Pick the department with remaining quota whose fill ratio is lowest
        let chosen = null;
        let bestRatio = 999;
        targetDepts.forEach(function(d) {
          if (quotas[d] <= 0) return;
          const ratio = initialNeed[d] > 0 ? (placedSoFar[d] / initialNeed[d]) : 1;
          if (ratio < bestRatio) {
            bestRatio = ratio;
            chosen = d;
          }
        });
        if (!chosen) chosen = 'DEP-01';
        data[idx][subCol] = chosen;
        if (updCol !== -1) data[idx][updCol] = now;
        quotas[chosen]--;
        placedSoFar[chosen]++;
        addedBreakdown[chosen]++;
      });

      if (phCol !== -1) {
        sh.getRange(2, phCol + 1, data.length - 1, 1).setNumberFormat('@');
      }
      sh.getRange(2, 1, data.length - 1, headers.length).setValues(data.slice(1));
      Db.invalidate(APP_CONFIG.SHEETS.CARE_MEMBERS);

      const finalTotals = {};
      targetDepts.forEach(function(d) { finalTotals[d] = curCounts[d] + addedBreakdown[d]; });

      Audit.log(user, 'CARE_AUTO_DISTRIBUTE', 'CARE_MEMBERS', '5_DEPTS',
        totalToAssign + ' ተመድበዋል (እንክብካቤ ' + finalTotals['DEP-01'] + '፣ ንስሐ ' + finalTotals['DEP-03'] + '፣ ምክክር ' + finalTotals['DEP-02'] + '፣ ስልጠና ' + finalTotals['DEP-04'] + '፣ መረጃ ' + finalTotals['DEP-05'] + '፤ ዕቅበተ እምነት 0)');

      return {
        assigned_count: totalToAssign,
        preserved_count: preservedCount,
        added_breakdown: addedBreakdown,
        final_totals: finalTotals,
        message: '✅ ' + totalToAssign + ' አባላት ለ5ቱ ንዑሳን በራስ-ሰር ተመድበዋል (ቀድመው የተመደቡ ' + preservedCount + ' ሳይነኩ) — እንክብካቤ ' + finalTotals['DEP-01'] + ' • ንስሐ አባት ' + finalTotals['DEP-03'] + ' • ምክክር ' + finalTotals['DEP-02'] + ' • ስልጠና ' + finalTotals['DEP-04'] + ' • መረጃ ' + finalTotals['DEP-05'] + '!'
      };
    } finally {
      lock.releaseLock();
    }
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


/**
 * 1B. CareGroups — ባለ 3 ደረጃ የአገልግሎት ቅብብሎሽ፦
 *   1) ዋና ሰብሳቢ (CHAIR) → ለየንዑስ ክፍሉ አመራሮች ሥራ/መመሪያ ይልካል፣ አጠቃላይ ክትትል ያደርጋል።
 *   2) የንዑስ ክፍሉ አመራሮች (SUB_HEAD / SUB_DEPUTY / SUB_SECRETARY) → የክፍላቸውን አባላት በ8–10 ቡድን
 *      ይከፋፍላሉ፣ ቡድኖችን ይቆጣጠራሉ፣ ለቡድን መሪው የተመደቡትን አባላት ዝርዝርና ሥራዎችን ይሰጣሉ፣ ያስታውሳሉ።
 *   3) የቡድን መሪ (Group Leader) → ከንዑስ ክፍሉ በTelegram/SMS የተሰጠውን ዝርዝርና ሥራ ይዞ ቡድኑን ይመራል።
 */
const CareGroups = {
  DEPT_SHORT_: {
    'DEP-01': 'እንክብካቤ',
    'DEP-02': 'ምክክር',
    'DEP-03': 'ንስሐ አባት',
    'DEP-04': 'ስልጠና',
    'DEP-05': 'መረጃ',
    'DEP-06': 'ዕቅበተ እምነት'
  },

  _canManageDept_: function(user, deptId) {
    if (user.system_role === APP_CONFIG.ROLES.CHAIR) return true;
    const subRoles = [APP_CONFIG.ROLES.SUB_HEAD, APP_CONFIG.ROLES.SUB_DEPUTY, APP_CONFIG.ROLES.SUB_SECRETARY];
    return subRoles.indexOf(user.system_role) !== -1 && String(user.dept_id) === String(deptId);
  },

  _ensureSchema_: function() {
    const ss = getSpreadsheet_();
    let gSh = ss.getSheetByName(APP_CONFIG.SHEETS.CARE_GROUPS);
    const gHeaders = ['group_id', 'dept_id', 'group_name', 'leader_member_id', 'leader_name', 'leader_phone', 'tue_prayer_ok', 'cafe_lunch_ok', 'church_ok', 'meeting_ok', 'msg_sent_ok', 'chair_only_work_note', 'week_label', 'updated_at'];
    if (!gSh) {
      gSh = ss.insertSheet(APP_CONFIG.SHEETS.CARE_GROUPS);
      gSh.getRange(1, 1, 1, gHeaders.length).setValues([gHeaders]);
      gSh.getRange(1, 1, 1, gHeaders.length).setFontWeight('bold').setBackground('#162442').setFontColor('#FFFFFF');
      gSh.setFrozenRows(1);
    }
    const mSh = ss.getSheetByName(APP_CONFIG.SHEETS.CARE_MEMBERS);
    if (mSh && mSh.getLastColumn() >= 1) {
      const mHeaders = mSh.getRange(1, 1, 1, mSh.getLastColumn()).getValues()[0].map(function(h) { return String(h || '').trim(); });
      if (mHeaders.indexOf('group_id') === -1) {
        const nextCol = mSh.getLastColumn() + 1;
        mSh.getRange(1, nextCol).setValue('group_id').setFontWeight('bold').setBackground('#162442').setFontColor('#FFFFFF');
        Db.invalidate(APP_CONFIG.SHEETS.CARE_MEMBERS);
      }
    }
    return { ss: ss, gSh: gSh, mSh: mSh, gHeaders: gHeaders };
  },

  list: function(user) {
    const ss = getSpreadsheet_();
    const gSh = ss.getSheetByName(APP_CONFIG.SHEETS.CARE_GROUPS);
    if (!gSh || gSh.getLastRow() < 2) return [];
    const curWeek = currentWeekLabel_();
    const all = Db.getAll(APP_CONFIG.SHEETS.CARE_GROUPS);
    const visible = Auth.isMainExec(user)
      ? all
      : all.filter(function(g) { return String(g.dept_id) === String(user.dept_id); });

    return visible.map(function(g) {
      const copy = Object.assign({}, g);
      const sameWeek = String(copy.week_label || '') === curWeek;
      copy.leader_phone = normalizePhone_(copy.leader_phone);
      copy.tue_prayer_ok = sameWeek && (copy.tue_prayer_ok === true || String(copy.tue_prayer_ok).toUpperCase() === 'TRUE');
      copy.cafe_lunch_ok = sameWeek && (copy.cafe_lunch_ok === true || String(copy.cafe_lunch_ok).toUpperCase() === 'TRUE');
      copy.church_ok = sameWeek && (copy.church_ok === true || String(copy.church_ok).toUpperCase() === 'TRUE');
      copy.meeting_ok = sameWeek && (copy.meeting_ok === true || String(copy.meeting_ok).toUpperCase() === 'TRUE');
      copy.msg_sent_ok = sameWeek && (copy.msg_sent_ok === true || String(copy.msg_sent_ok).toUpperCase() === 'TRUE');
      copy.can_manage = CareGroups._canManageDept_(user, copy.dept_id);
      copy.assigned_work_am = String(copy.chair_only_work_note || '').trim();
      return copy;
    });
  },

  _calcGroupSizes_: function(n) {
    if (n <= 0) return [];
    if (n <= 10) return [n];
    const minG = Math.ceil(n / 10);
    const maxG = Math.floor(n / 8);
    const g = (minG <= maxG)
      ? Math.min(maxG, Math.max(minG, Math.round(n / 9)))
      : minG;
    const base = Math.floor(n / g);
    const rem = n % g;
    const sizes = [];
    for (let i = 0; i < g; i++) {
      sizes.push(base + (i < rem ? 1 : 0));
    }
    return sizes;
  },

  /**
   * በየንዑስ ክፍሉ የተመደቡትን አባላት በ8–10 አባላት ቡድን ይከፋፍላል።
   * የንዑስ ክፍሉ አመራሮች ለራሳቸው ክፍል፤ ዋና ሰብሳቢ ለማንኛውም ክፍል።
   */
  autoCreateGroups: function(user, payload) {
    const p = payload || {};
    const isChair = user.system_role === APP_CONFIG.ROLES.CHAIR;
    const subRoles = [APP_CONFIG.ROLES.SUB_HEAD, APP_CONFIG.ROLES.SUB_DEPUTY, APP_CONFIG.ROLES.SUB_SECRETARY];
    const isSubExec = subRoles.indexOf(user.system_role) !== -1;
    if (!isChair && !isSubExec) {
      throw new Error('አባላትን በቡድን መከፋፈል የሚችሉት የየንዑስ ክፍሉ አመራሮች እና ዋና ሰብሳቢው ናቸው።');
    }

    const reqDept = String(p.dept_id || (isChair ? 'ALL' : user.dept_id)).trim();
    const targetDepts = isChair
      ? (reqDept === 'ALL' ? ['DEP-01', 'DEP-02', 'DEP-03', 'DEP-04', 'DEP-05', 'DEP-06'] : [reqDept])
      : [user.dept_id];

    const lock = LockService.getScriptLock();
    if (!lock.tryLock(APP_CONFIG.LOCK_TIMEOUT_MS)) {
      throw new Error('ሲስተሙ በሌላ ጽሑፍ ተይዟል። ከጥቂት ሰከንዶች በኋላ ደግመው ይሞክሩ።');
    }
    try {
      const env = this._ensureSchema_();
      const mSh = env.mSh;
      const gSh = env.gSh;
      const gHeaders = env.gHeaders;

      if (!mSh || mSh.getLastRow() < 2) throw new Error('በመጀመሪያ አባላትን ወደ ንዑሳን ክፍላት ይመድቡ።');

      const mData = mSh.getDataRange().getValues();
      const mHeaders = mData[0].map(function(h) { return String(h || '').trim(); });
      const idCol = mHeaders.indexOf('member_id');
      const nameCol = mHeaders.indexOf('full_name');
      const phCol = mHeaders.indexOf('phone');
      const blkCol = mHeaders.indexOf('dorm_block');
      const subCol = mHeaders.indexOf('assigned_sub_dept');
      const grpCol = mHeaders.indexOf('group_id');
      const updCol = mHeaders.indexOf('updated_at');

      const existingGroups = (gSh.getLastRow() >= 2) ? Db.getAll(APP_CONFIG.SHEETS.CARE_GROUPS, true) : [];
      const preservedGroups = existingGroups.filter(function(g) {
        return targetDepts.indexOf(String(g.dept_id)) === -1;
      });
      const prevByKey = {};
      existingGroups.forEach(function(g) {
        prevByKey[g.dept_id + '|' + g.group_name] = g;
      });

      const now = nowIso_();
      const weekLabel = currentWeekLabel_();
      const createdGroups = [];
      let totalGroupedMembers = 0;

      targetDepts.forEach(function(deptId) {
        const deptRowIndices = [];
        for (let i = 1; i < mData.length; i++) {
          if (phCol !== -1 && mData[i][phCol]) {
            mData[i][phCol] = normalizePhone_(mData[i][phCol]);
          }
          if (String(mData[i][subCol] || '').trim() === deptId) {
            deptRowIndices.push(i);
          }
        }
        if (!deptRowIndices.length) return;

        if (blkCol !== -1) {
          deptRowIndices.sort(function(a, b) {
            return String(mData[a][blkCol] || '').localeCompare(String(mData[b][blkCol] || ''));
          });
        }

        const sizes = CareGroups._calcGroupSizes_(deptRowIndices.length);
        const deptShort = CareGroups.DEPT_SHORT_[deptId] || deptId;
        let cursor = 0;

        sizes.forEach(function(sz, gIdx) {
          const grpNo = gIdx + 1;
          const groupId = 'GRP-' + deptId.replace('DEP-', '') + '-' + String(grpNo).padStart(2, '0');
          const groupName = deptShort + ' — ቡድን ' + grpNo;
          const slice = deptRowIndices.slice(cursor, cursor + sz);
          cursor += sz;

          let leaderRow = slice[0];
          for (let k = 0; k < slice.length; k++) {
            if (phCol !== -1 && String(mData[slice[k]][phCol] || '').trim()) {
              leaderRow = slice[k];
              break;
            }
          }

          slice.forEach(function(rIdx) {
            mData[rIdx][grpCol] = groupId;
            if (updCol !== -1) mData[rIdx][updCol] = now;
            totalGroupedMembers++;
          });

          const prev = prevByKey[deptId + '|' + groupName];
          createdGroups.push({
            group_id: groupId,
            dept_id: deptId,
            group_name: groupName,
            leader_member_id: idCol !== -1 ? String(mData[leaderRow][idCol] || '') : '',
            leader_name: nameCol !== -1 ? String(mData[leaderRow][nameCol] || '') : '',
            leader_phone: phCol !== -1 ? normalizePhone_(mData[leaderRow][phCol]) : '',
            tue_prayer_ok: prev ? prev.tue_prayer_ok : false,
            cafe_lunch_ok: prev ? prev.cafe_lunch_ok : false,
            church_ok: prev ? prev.church_ok : false,
            meeting_ok: prev ? prev.meeting_ok : false,
            msg_sent_ok: prev ? prev.msg_sent_ok : false,
            chair_only_work_note: prev ? (prev.chair_only_work_note || '') : '',
            week_label: prev ? (prev.week_label || weekLabel) : weekLabel,
            updated_at: now
          });
        });
      });

      if (phCol !== -1) {
        mSh.getRange(2, phCol + 1, mData.length - 1, 1).setNumberFormat('@');
      }
      mSh.getRange(2, 1, mData.length - 1, mHeaders.length).setValues(mData.slice(1));
      Db.invalidate(APP_CONFIG.SHEETS.CARE_MEMBERS);

      const allGroups = preservedGroups.concat(createdGroups);
      if (gSh.getLastRow() > 1) {
        gSh.getRange(2, 1, gSh.getLastRow() - 1, gHeaders.length).clearContent();
      }
      if (allGroups.length > 0) {
        const gRows = allGroups.map(function(g) {
          return gHeaders.map(function(h) { return g[h] !== undefined ? g[h] : ''; });
        });
        const lPhIdx = gHeaders.indexOf('leader_phone');
        if (lPhIdx !== -1) gSh.getRange(2, lPhIdx + 1, gRows.length, 1).setNumberFormat('@');
        gSh.getRange(2, 1, gRows.length, gHeaders.length).setValues(gRows);
      }
      Db.invalidate(APP_CONFIG.SHEETS.CARE_GROUPS);

      Audit.log(user, 'CARE_GROUPS_BUILD', 'CARE_GROUPS', reqDept,
        createdGroups.length + ' ቡድኖች (' + totalGroupedMembers + ' አባላት፣ በ8–10 ተከፋፍለዋል)');

      return {
        groups_created: createdGroups.length,
        members_grouped: totalGroupedMembers,
        message: '✅ ' + totalGroupedMembers + ' አባላት በ' + createdGroups.length + ' ቡድኖች (8–10 አባላት በየቡድኑ) በስኬት ተከፋፍለዋል!'
      };
    } finally {
      lock.releaseLock();
    }
  },

  updateGroup: function(user, payload) {
    const p = payload || {};
    const groupId = String(p.group_id || '').trim();
    if (!groupId) throw new Error('የቡድን መለያ አልተሰጠም።');
    this._ensureSchema_();

    const existing = Db.getAll(APP_CONFIG.SHEETS.CARE_GROUPS, true).find(function(g) { return g.group_id === groupId; });
    if (!existing) throw new Error('ቡድኑ አልተገኘም።');
    if (!this._canManageDept_(user, existing.dept_id)) {
      throw new Error('ይህን ቡድን ማስተካከል የሚችሉት የዚህ ንዑስ ክፍል አመራሮች እና ዋና ሰብሳቢው ናቸው።');
    }

    const curWeek = currentWeekLabel_();
    const sameWeek = String(existing.week_label || '') === curWeek;
    const patch = {
      week_label: curWeek,
      updated_at: nowIso_()
    };

    ['tue_prayer_ok', 'cafe_lunch_ok', 'church_ok', 'meeting_ok', 'msg_sent_ok'].forEach(function(k) {
      if (p[k] !== undefined) {
        patch[k] = p[k] === true || String(p[k]).toUpperCase() === 'TRUE';
      } else if (!sameWeek) {
        patch[k] = false;
      }
    });

    if (p.group_name !== undefined && String(p.group_name).trim()) {
      patch.group_name = String(p.group_name).trim();
    }
    const workVal = p.assigned_work_am !== undefined ? p.assigned_work_am : p.chair_only_work_note;
    if (workVal !== undefined) {
      patch.chair_only_work_note = String(workVal || '').trim();
    }
    if (p.leader_member_id !== undefined) {
      const lm = Db.getAll(APP_CONFIG.SHEETS.CARE_MEMBERS, true).find(function(m) { return m.member_id === p.leader_member_id; });
      if (lm) {
        patch.leader_member_id = lm.member_id;
        patch.leader_name = lm.full_name;
        patch.leader_phone = normalizePhone_(lm.phone);
      }
    }

    const updated = Db.updateById(APP_CONFIG.SHEETS.CARE_GROUPS, 'group_id', groupId, patch);
    Audit.log(user, 'CARE_GROUP_UPDATE', 'CARE_GROUPS', groupId, existing.group_name);
    return updated;
  },

  moveMemberGroup: function(user, memberId, targetGroupId) {
    const mid = String(memberId || '').trim();
    const gid = String(targetGroupId || '').trim();
    if (!mid) throw new Error('የአባሉ መለያ አልተሰጠም።');
    this._ensureSchema_();

    const member = Db.getAll(APP_CONFIG.SHEETS.CARE_MEMBERS, true).find(function(m) { return m.member_id === mid; });
    if (!member) throw new Error('አባሉ አልተገኘም።');
    if (!this._canManageDept_(user, member.assigned_sub_dept)) {
      throw new Error('የቡድን ዝውውር ማድረግ የሚችሉት የክፍሉ አመራሮች እና ዋና ሰብሳቢው ናቸው።');
    }

    const patch = { group_id: gid, updated_at: nowIso_() };
    if (gid) {
      const grp = Db.getAll(APP_CONFIG.SHEETS.CARE_GROUPS, true).find(function(g) { return g.group_id === gid; });
      if (!grp) throw new Error('የተመረጠው ቡድን አልተገኘም።');
      if (user.system_role !== APP_CONFIG.ROLES.CHAIR && grp.dept_id !== user.dept_id) {
        throw new Error('ወደ ሌላ ክፍል ቡድን ማዛወር የሚችለው ዋና ሰብሳቢው ብቻ ነው።');
      }
      patch.assigned_sub_dept = grp.dept_id;
    }

    const updated = Db.updateById(APP_CONFIG.SHEETS.CARE_MEMBERS, 'member_id', mid, patch);
    Audit.log(user, 'MEMBER_GROUP_MOVE', 'CARE_MEMBERS', mid, member.full_name + ' -> ' + (gid || 'ያለ ቡድን'));
    return updated;
  },

  /**
   * ዋና ሰብሳቢ (CHAIR) → ለንዑስ ክፍሉ አመራሮች ብቻ ሥራ/መመሪያ የሚልክበት (ተጠሪነት ዋና ሰብሳቢ → ንዑስ ክፍል)
   * ከዚያ ንዑስ ክፍሉ ለየቡድን መሪዎቹ ያከፋፍላል!
   */
  sendSubDeptDirective: function(user, payload) {
    if (!Auth.isMainExec(user)) {
      throw new Error('ለንዑስ ክፍላት ሥራ/መመሪያ መላክ የሚችሉት ዋና ሰብሳቢውና ዋና አመራሮች ብቻ ናቸው።');
    }
    const p = payload || {};
    const deptId = String(p.dept_id || '').trim();
    const title = String(p.title_am || 'ከዋና ሰብሳቢ የተላከ የቡድኖች ሥራ/መመሪያ').trim();
    const msg = String(p.message_am || '').trim();
    const dueDate = String(p.due_date || todayStr_()).trim();
    if (!deptId || !msg) throw new Error('እባክዎ ንዑስ ክፍል እና የሥራ/መመሪያ ዝርዝር ያስገቡ።');

    const deptShort = this.DEPT_SHORT_[deptId] || deptId;

    // 1. Send notification strictly to that Sub-Department's leadership
    const notif = Db.append(APP_CONFIG.SHEETS.NOTIFICATIONS, {
      notif_id: Db.nextId('NTF', APP_CONFIG.SHEETS.NOTIFICATIONS, 'notif_id', 4),
      notif_type: 'SUBDEPT_DIRECTIVE',
      target_role: 'SUB_HEAD',
      target_dept_id: deptId,
      target_person_id: '',
      severity: 'HIGH',
      title_am: '📩 ' + title + ' (' + deptShort + ')',
      message_am: msg + (dueDate ? ' • ቀነ-ገደብ፦ ' + dueDate : ''),
      ref_id: deptId,
      is_read: false,
      ack_by_csv: '',
      created_by: user.person_id,
      created_at: nowIso_()
    });

    // 2. Optionally also record as an official decision/directive for tracking
    if (p.create_task !== false) {
      Db.append(APP_CONFIG.SHEETS.TASKS, {
        task_id: Db.nextId('TSK', APP_CONFIG.SHEETS.TASKS, 'task_id', 4),
        plan_id: '',
        dept_id: deptId,
        title_am: '[ከሰብሳቢ → ቡድኖች] ' + title,
        owner_id: user.person_id,
        priority: 'P1',
        due_date: dueDate,
        est_minutes: 45,
        depends_on_id: '',
        status: 'OPEN',
        is_fixed: false,
        created_by: user.person_id,
        created_at: nowIso_(),
        completed_at: ''
      });
    }

    Audit.log(user, 'CHAIR_TO_SUBDEPT', 'NOTIFICATIONS', notif.notif_id, deptShort + ': ' + msg.slice(0, 60));
    return {
      ok: true,
      notif_id: notif.notif_id,
      message: '📤 መመሪያው ለ' + deptShort + ' ንዑስ ክፍል አመራሮች ተልኳል — እነሱ ለቡድን መሪዎቻቸው ያከፋፍላሉ!'
    };
  },

  // Backward-compatible alias
  sendChairOnlyWorkReport: function(user, payload) {
    return this.updateGroup(user, {
      group_id: payload && payload.group_id,
      assigned_work_am: payload && (payload.work_note || payload.assigned_work_am)
    });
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
 * 7. MasterStudentBridge — ከዋናው 2,500+ Master_Students Google Sheet ጋር ቀጥታ ትስስር (v7.2.1)
 * - የትምህርት ክፍልን (Academic Dept) ከአገልግሎት ክፍል (Service Dept) ሳያደባልቅ በራስ-ሰር ይለያል
 * - በአንድ ጊዜ Batch Write (setValues) በ2 ሰከንድ ውስጥ ወደ CARE_MEMBERS ያመሳስላል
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
      const names = ['Master_Students', 'Master Students', 'Master Student', 'Master_Student', 'MASTER_STUDENTS', 'MASTER_STUDENT', 'Master', 'Students', 'አባላት', 'Sheet1'];
      for (let i = 0; i < names.length; i++) {
        const cand = ss.getSheetByName(names[i]);
        if (cand) { sh = cand; break; }
      }
    }
    if (!sh) sh = ss.getSheets()[0];
    const values = sh.getDataRange().getValues();
    if (values.length < 2) return { sheet_name: sh.getName(), headers: [], service_col_header: '', rows: [] };

    const rawHeaders = values[0].map(function(h) { return String(h || '').trim(); });
    const headers = rawHeaders.map(function(h) { return h.toLowerCase(); });

    function findCol(keywords, excludeKeywords) {
      const excl = (excludeKeywords || []).map(function(x) { return x.toLowerCase(); });
      function isExcluded(h) {
        return excl.some(function(ex) { return h.indexOf(ex) !== -1; });
      }
      for (let k = 0; k < keywords.length; k++) {
        const kw = keywords[k].toLowerCase();
        for (let c = 0; c < headers.length; c++) {
          if (!isExcluded(headers[c]) && headers[c] === kw) return c;
        }
      }
      for (let k = 0; k < keywords.length; k++) {
        const kw = keywords[k].toLowerCase();
        for (let c = 0; c < headers.length; c++) {
          if (!isExcluded(headers[c]) && headers[c].indexOf(kw) !== -1) return c;
        }
      }
      return -1;
    }

    const col = {
      name: findCol(['ሙሉ ስም', 'ስም', 'full_name', 'student_name', 'full name', 'name'], ['ቤተሰብ', 'family', 'አባት', 'father', 'ክፍል']),
      phone: findCol(['ስልክ ቁጥር', 'ስልክ', 'phone', 'mobile', 'tel', 'phone_number', 'contact']),
      batch: findCol(['ባች', 'የተማሪው ምድብ', 'ዓመት', 'batch', 'year', 'academic_year']),
      deptStudy: findCol(['የትምህርት ክፍል', 'ትምህርት ክፍል', 'ዲፓርትመንት', 'dept_study', 'academic_dept', 'department', 'field', 'stream'], ['አገልግሎት', 'service', 'committee', 'ቡድን']),
      block: findCol(['የብሎክ ቁጥር', 'ብሎክ', 'dorm_block', 'block', 'campus', 'residence']),
      dorm: findCol(['የዶርም ቁጥር', 'ዶርም', 'dorm no', 'dorm_no', 'room']),
      father: findCol(['የተመደበ የንስሐ አባት', 'የንስሐ አባት', 'ንስሐ አባት', 'confession_father', 'spiritual_father', 'father', 'neseha']),
      family: findCol(['የቤተሰብ መለያ', 'family id', 'የቤተሰብ ስም', 'ቤተሰብ', 'family', 'beteseb']),
      serviceDept: findCol(
        ['የአገልግሎት ክፍል', 'አገልግሎት ክፍል', 'የሚያገለግሉበት ክፍል', 'የክፍል ምደባ', 'አገልግሎት', 'service_dept', 'service department', 'service_unit', 'service', 'ministry', 'committee', 'gibi_dept', 'kifil'],
        ['ትምህርት', 'academic', 'study', 'stream', 'field', 'college']
      )
    };

    // Content-based auto-detection for serviceDept (guarantees finding the real Gibi Gubae service column!)
    const knownServiceTokens = ['እንክብካቤ', 'አባላት', 'መዝሙር', 'ልማት', 'ግንኙነት', 'ባች', 'ሂሳብ', 'ምክክር', 'ንስሐ', 'ዕቅበተ', 'መረጃ', 'አቅም ማጎልበቻ', 'ትምህርትና', 'ሐዋርያዊ', 'ኦዲት', 'ሙያ'];
    const customKw = String(p.getProperty('MASTER_CARE_KEYWORD') || '').trim();
    if (customKw) {
      customKw.split(/[,\/፣]+/).forEach(function(x) {
        const t = x.trim().toLowerCase();
        if (t) knownServiceTokens.push(t);
      });
    }

    const skipCols = {};
    [col.name, col.phone, col.deptStudy, col.block, col.father, col.family].forEach(function(idx) {
      if (idx >= 0) skipCols[idx] = true;
    });

    // Score every column by actual cell values in up to 1000 rows
    const sampleLimit = Math.min(values.length, 1001);
    let bestCol = col.serviceDept;
    let bestScore = -1;

    // First score current header-matched column if any
    if (col.serviceDept >= 0) {
      let curScore = 0;
      for (let i = 1; i < sampleLimit; i++) {
        const v = String(values[i][col.serviceDept] || '').trim().toLowerCase();
        if (v && knownServiceTokens.some(function(tok) { return v.indexOf(tok) !== -1; })) curScore++;
      }
      bestScore = curScore;
    }

    // Check all non-skipped columns to see if another column clearly holds the Gibi Gubae service departments
    for (let c = 0; c < headers.length; c++) {
      if (skipCols[c] || c === col.serviceDept) continue;
      let score = 0;
      for (let i = 1; i < sampleLimit; i++) {
        const v = String(values[i][c] || '').trim().toLowerCase();
        if (v && knownServiceTokens.some(function(tok) { return v.indexOf(tok) !== -1; })) score++;
      }
      if (score >= 5 && score > bestScore) {
        bestScore = score;
        bestCol = c;
      }
    }
    col.serviceDept = bestCol;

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
        dorm_block: (col.block >= 0 ? String(r[col.block] || '').trim() : '') + (col.dorm >= 0 && String(r[col.dorm] || '').trim() ? (' / ዶርም ' + String(r[col.dorm]).trim()) : ''),
        source_dept: col.serviceDept >= 0 ? String(r[col.serviceDept] || '').trim() : '',
        confession_father: col.father >= 0 ? String(r[col.father] || '').trim() : '',
        family_name: col.family >= 0 ? String(r[col.family] || '').trim() : ''
      });
    }
    return {
      sheet_name: sh.getName(),
      headers: rawHeaders,
      service_col_header: col.serviceDept >= 0 ? rawHeaders[col.serviceDept] : '(አልተገኘም)',
      rows: rows,
      detected_cols: col
    };
  },

  /**
   * ከMaster_Students ሺት «የአባላት እንክብካቤ» የሆኑትን ብቻ ለይቶ በአንድ ጊዜ (Batch Write) ያመሳስላል (ሰብሳቢ ብቻ)
   */
  syncCareFromMaster: function(user) {
    if (user.system_role !== APP_CONFIG.ROLES.CHAIR) {
      throw new Error('ከMaster Student የአባላት እንክብካቤን ማመሳሰል የሚችለው ዋና ሰብሳቢው ብቻ ነው።');
    }
    const res = this.readMasterRows_();
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(APP_CONFIG.LOCK_TIMEOUT_MS)) {
      throw new Error('ሲስተሙ በሌላ ጽሑፍ ተይዟል። ከጥቂት ሰከንዶች በኋላ ደግመው ይሞክሩ።');
    }
    try {
      const ss = getSpreadsheet_();
      let sh = ss.getSheetByName(APP_CONFIG.SHEETS.CARE_MEMBERS);
      if (!sh) {
        setupLeadershipOS();
        sh = ss.getSheetByName(APP_CONFIG.SHEETS.CARE_MEMBERS);
      }

      const existing = Db.getAll(APP_CONFIG.SHEETS.CARE_MEMBERS, true);
      const byPhone = {};
      const byName = {};
      let maxNum = 0;
      existing.forEach(function(m) {
        const ph = normalizePhone_(m.phone);
        if (ph) byPhone[ph] = m;
        byName[String(m.full_name || '').trim().toLowerCase()] = m;
        const mm = String(m.member_id || '').match(/^MEM-(\d+)$/);
        if (mm) maxNum = Math.max(maxNum, parseInt(mm[1], 10));
      });

      const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function(h) { return String(h).trim(); });
      const now = nowIso_();
      const newRowsToAppend = [];
      let updatedPhones = 0;
      let skippedOther = 0;

      res.rows.forEach(function(r) {
        const sd = String(r.source_dept || '').trim();
        if (!MasterStudentBridge.isCareDept_(sd)) {
          skippedOther++;
          return;
        }

        const found = (r.phone && byPhone[r.phone]) || byName[r.full_name.toLowerCase()];
        if (found) {
          const patch = {};
          if (!found.phone && r.phone) patch.phone = r.phone;
          if (!found.dorm_block && r.dorm_block) patch.dorm_block = r.dorm_block;
          if (!found.batch && r.batch) patch.batch = r.batch;
          if (Object.keys(patch).length > 0) {
            patch.updated_at = now;
            Db.updateById(APP_CONFIG.SHEETS.CARE_MEMBERS, 'member_id', found.member_id, patch);
            updatedPhones++;
          }
          return;
        }

        maxNum++;
        const obj = {
          member_id: 'MEM-' + String(maxNum).padStart(4, '0'),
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
          updated_at: now
        };
        newRowsToAppend.push(headers.map(function(h) { return obj[h] !== undefined ? obj[h] : ''; }));
        if (r.phone) byPhone[r.phone] = obj;
        byName[r.full_name.toLowerCase()] = obj;
      });

      if (newRowsToAppend.length > 0) {
        const startRow = sh.getLastRow() + 1;
        const phIdx = headers.indexOf('phone');
        if (phIdx !== -1) {
          sh.getRange(startRow, phIdx + 1, newRowsToAppend.length, 1).setNumberFormat('@');
        }
        sh.getRange(startRow, 1, newRowsToAppend.length, headers.length).setValues(newRowsToAppend);
        Db.invalidate(APP_CONFIG.SHEETS.CARE_MEMBERS);
      }

      const added = newRowsToAppend.length;
      Audit.log(user, 'MASTER_SYNC_CARE', 'CARE_MEMBERS', res.sheet_name,
        added + ' አዲስ ገብተዋል፣ ' + updatedPhones + ' ስልክ/መረጃ ዘምኗል፣ ' + skippedOther + ' የሌላ ክፍል ቀርተዋል');

      return {
        sheet_name: res.sheet_name,
        service_col_header: res.service_col_header,
        total_scanned: res.rows.length,
        added: added,
        updated_phones: updatedPhones,
        skipped_other: skippedOther,
        message: 'ከ«' + res.sheet_name + '» (ዓምድ፦ ' + res.service_col_header + ' • ' + res.rows.length + ' ተማሪዎች) ' + added + ' አዲስ የአባላት እንክብካቤ አባላት ገብተዋል፤ ' + updatedPhones + ' ስልኮች ዘምነዋል (' + skippedOther + ' የሌላ ክፍል ተለይተው ቀርተዋል)።'
      };
    } finally {
      lock.releaseLock();
    }
  },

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
    const topDepts = Object.keys(deptCounts).sort(function(a, b) { return deptCounts[b] - deptCounts[a]; }).slice(0, 10)
      .map(function(k) { return k + ' (' + deptCounts[k] + ')'; });
    return {
      sheet_name: res.sheet_name,
      service_col_header: res.service_col_header,
      headers: res.headers,
      total_rows: res.rows.length,
      care_matched: careCount,
      top_depts: topDepts,
      detected_cols: res.detected_cols
    };
  }
};
