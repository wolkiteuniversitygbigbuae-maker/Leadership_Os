/**
 * 07_PeopleCalls.gs — የሰዎች መዝገብ (Contacts) እና የስልክ ጥሪ መቆጣጠሪያ (Phone Call Manager)
 * በራሱ አይደውልም/አይልክም፤ በtel: ሊንክ የስልክ መደወያውን ብቻ ይከፍታል።
 */

const People = {
  list: function(user) {
    const all = Db.getAll(APP_CONFIG.SHEETS.PEOPLE).map(Auth.sanitizePerson);
    if (Auth.isMainExec(user)) return all;
    return all.filter(function(p) { return p.dept_id === user.dept_id; });
  },

  save: function(user, payload) {
    if ([APP_CONFIG.ROLES.CHAIR, APP_CONFIG.ROLES.SECRETARY].indexOf(user.system_role) === -1) {
      throw new Error('የሰዎች መዝገብ መጨመር/ማስተካከል የሚችሉት ሰብሳቢውና ዋናዋ ጸሐፊ ብቻ ናቸው።');
    }
    const fullName = String(payload.full_name || '').trim();
    const phone = normalizePhone_(payload.phone || '');
    if (!fullName || !phone) throw new Error('ሙሉ ስም እና ስልክ ቁጥር ያስፈልጋል።');

    // የሚና እና ሚስጥር ቁጥር ለውጥ ለCHAIR ብቻ!
    const isChair = user.system_role === APP_CONFIG.ROLES.CHAIR;
    const roleToSave = isChair ? (payload.system_role || 'MEMBER') : 'MEMBER';

    if (payload.person_id) {
      const patch = {
        full_name: fullName,
        phone: phone,
        dept_id: payload.dept_id || 'MAIN',
        role_title: payload.role_title || '',
        next_followup_at: payload.next_followup_at || ''
      };
      if (isChair && payload.system_role) patch.system_role = payload.system_role;
      if (isChair && payload.new_passcode && String(payload.new_passcode).trim().length >= 6) {
        const salt = Auth.generateSalt_();
        patch.salt = salt;
        patch.auth_hash = Auth.hashPasscode_(payload.new_passcode.trim(), salt);
      }
      const updated = Db.updateById(APP_CONFIG.SHEETS.PEOPLE, 'person_id', payload.person_id, patch);
      Audit.log(user, 'PERSON_UPDATE', 'PEOPLE', payload.person_id, fullName);
      return Auth.sanitizePerson(updated);
    }

    // ድግግሞሽ መከላከል (በስልክ ቁጥር)
    const existing = Db.getAll(APP_CONFIG.SHEETS.PEOPLE, true).find(function(p) {
      return normalizePhone_(p.phone) === phone;
    });
    if (existing) throw new Error('ይህ ስልክ ቁጥር ቀድሞ በ«' + existing.full_name + '» ተመዝግቧል።');

    let salt = '';
    let hash = '';
    if (isChair && payload.new_passcode && String(payload.new_passcode).trim().length >= 6) {
      salt = Auth.generateSalt_();
      hash = Auth.hashPasscode_(payload.new_passcode.trim(), salt);
    }

    const created = Db.append(APP_CONFIG.SHEETS.PEOPLE, {
      person_id: Db.nextId('PER', APP_CONFIG.SHEETS.PEOPLE, 'person_id', 4),
      full_name: fullName,
      phone: phone,
      dept_id: payload.dept_id || 'MAIN',
      role_title: payload.role_title || '',
      system_role: roleToSave,
      auth_hash: hash,
      salt: salt,
      privacy_scope: 'STANDARD',
      last_contact_at: '',
      next_followup_at: payload.next_followup_at || '',
      is_active: true,
      created_at: nowIso_()
    });

    Audit.log(user, 'PERSON_CREATE', 'PEOPLE', created.person_id, fullName + ' (' + roleToSave + ')');
    return Auth.sanitizePerson(created);
  },

  /**
   * ለዋና ሰብሳቢ ብቻ፦ የምክትል፣ የዋና ጸሐፊ እና የ15+ ንዑሳን ክፍላት አመራሮችን ስም፣ ስልክና ሚስጥር ቁጥር በአንድ ጊዜ መመዝገቢያ/ማዘመኛ
   */
  bulkSave: function(user, items) {
    if (user.system_role !== APP_CONFIG.ROLES.CHAIR) {
      throw new Error('የአመራሮችን ዝርዝር በብዛት መመዝገብ የሚችለው ዋና ሰብሳቢው ብቻ ነው።');
    }
    const list = Array.isArray(items) ? items : [];
    if (!list.length) throw new Error('የሚመዘገብ አመራር አልተሰጠም።');

    const existing = Db.getAll(APP_CONFIG.SHEETS.PEOPLE, true);
    const byPhone = {};
    existing.forEach(function(p) {
      const ph = normalizePhone_(p.phone);
      if (ph) byPhone[ph] = p;
    });

    let createdCount = 0;
    let updatedCount = 0;

    list.forEach(function(item) {
      const fullName = String(item.full_name || '').trim();
      const phone = normalizePhone_(item.phone || '');
      if (!fullName || !phone) return;
      const deptId = String(item.dept_id || 'MAIN').trim();
      const sysRole = String(item.system_role || 'SUB_HEAD').trim();
      const roleTitle = String(item.role_title || (APP_CONFIG.ROLE_LABELS_AM[sysRole] || '')).trim();
      const rawPass = String(item.new_passcode || '').trim();

      const found = byPhone[phone];
      if (found) {
        const patch = {
          full_name: fullName,
          dept_id: deptId,
          role_title: roleTitle,
          system_role: sysRole,
          is_active: true
        };
        if (rawPass.length >= 6) {
          const salt = Auth.generateSalt_();
          patch.salt = salt;
          patch.auth_hash = Auth.hashPasscode_(rawPass, salt);
        }
        Db.updateById(APP_CONFIG.SHEETS.PEOPLE, 'person_id', found.person_id, patch);
        updatedCount++;
      } else {
        let salt = '';
        let hash = '';
        if (rawPass.length >= 6) {
          salt = Auth.generateSalt_();
          hash = Auth.hashPasscode_(rawPass, salt);
        }
        const created = Db.append(APP_CONFIG.SHEETS.PEOPLE, {
          person_id: Db.nextId('PER', APP_CONFIG.SHEETS.PEOPLE, 'person_id', 4),
          full_name: fullName,
          phone: phone,
          dept_id: deptId,
          role_title: roleTitle,
          system_role: sysRole,
          auth_hash: hash,
          salt: salt,
          privacy_scope: 'STANDARD',
          last_contact_at: '',
          next_followup_at: '',
          is_active: true,
          created_at: nowIso_()
        });
        byPhone[phone] = created;
        createdCount++;
      }
    });

    Audit.log(user, 'PEOPLE_BULK_SAVE', 'PEOPLE', 'ROSTER', createdCount + ' አዲስ፣ ' + updatedCount + ' ዘምነዋል');
    return {
      created: createdCount,
      updated: updatedCount,
      message: createdCount + ' አዲስ አመራሮች ተመዝግበዋል፣ ' + updatedCount + ' ዘምነዋል!'
    };
  }
};

const Calls = {
  /**
   * ለሰብሳቢ ብቻ፦ ያለፈባቸውንና የዛሬ ጥሪዎችን በቅደም ተከተል አስልቶ ከነጻ ጊዜ ጋር ያነጻጽራል።
   */
  getQueue: function(user) {
    if (user.system_role !== APP_CONFIG.ROLES.CHAIR) {
      throw new Error('የግል የስልክ ጥሪ መቆጣጠሪያ የሚታየው ለዋና ሰብሳቢው ብቻ ነው።');
    }
    const today = todayStr_();
    const settings = Db.getSettingsMap();
    const availableMin = parseInt(settings.DAILY_AVAILABLE_MIN || '180', 10) || 180;

    const people = Db.getAll(APP_CONFIG.SHEETS.PEOPLE).map(Auth.sanitizePerson);
    const peopleMap = {};
    people.forEach(function(p) { peopleMap[p.person_id] = p; });

    const followUps = Db.getAll(APP_CONFIG.SHEETS.FOLLOW_UP).filter(function(f) {
      return f.status === 'OPEN';
    });

    const queue = [];
    const seenPerson = {};

    // 1. ከFOLLOW_UP የተመዘገቡ ክፍት ጥሪዎች
    followUps.forEach(function(f) {
      const p = peopleMap[f.person_id];
      if (!p) return;
      const due = String(f.due_date || today).slice(0, 10);
      const isOverdue = due < today;
      const isToday = due === today;
      if (isOverdue || isToday) {
        seenPerson[p.person_id] = true;
        queue.push({
          followup_id: f.followup_id,
          person_id: p.person_id,
          full_name: p.full_name,
          phone: p.phone,
          role_title: p.role_title,
          dept_id: p.dept_id,
          due_date: due,
          is_overdue: isOverdue,
          priority: f.priority || (isOverdue ? 'P0' : 'P1'),
          est_min: parseInt(f.est_min || '5', 10) || 5,
          last_contact_at: p.last_contact_at || 'ገና አልተደወለም',
          notes: f.notes || ''
        });
      }
    });

    // 2. በPEOPLE ላይ next_followup_at <= ዛሬ የሆኑ
    people.forEach(function(p) {
      if (seenPerson[p.person_id] || !p.is_active || !p.next_followup_at) return;
      const due = String(p.next_followup_at).slice(0, 10);
      if (due <= today) {
        queue.push({
          followup_id: '',
          person_id: p.person_id,
          full_name: p.full_name,
          phone: p.phone,
          role_title: p.role_title,
          dept_id: p.dept_id,
          due_date: due,
          is_overdue: due < today,
          priority: due < today ? 'P0' : 'P1',
          est_min: 5,
          last_contact_at: p.last_contact_at || 'ገና አልተደወለም',
          notes: 'የተቀጠረ የክትትል ጥሪ'
        });
      }
    });

    // ያለፈባቸው ቀድመው እንዲወጡ መደርደር
    queue.sort(function(a, b) {
      if (a.is_overdue && !b.is_overdue) return -1;
      if (!a.is_overdue && b.is_overdue) return 1;
      return String(a.due_date).localeCompare(String(b.due_date));
    });

    const totalEstMin = queue.reduce(function(s, q) { return s + q.est_min; }, 0);
    const overdueCount = queue.filter(function(q) { return q.is_overdue; }).length;
    const recentLogs = Db.getAll(APP_CONFIG.SHEETS.CALL_LOG).slice(-10).reverse().map(function(l) {
      const p = peopleMap[l.person_id];
      return {
        call_id: l.call_id,
        person_name: p ? p.full_name : l.person_id,
        called_at: l.called_at,
        duration_min: l.duration_min,
        purpose: l.purpose,
        outcome: l.outcome,
        next_followup_date: l.next_followup_date
      };
    });

    return {
      queue: queue,
      overdue_count: overdueCount,
      due_today_count: queue.length,
      total_est_min: totalEstMin,
      available_min: availableMin,
      fits_available_time: totalEstMin <= availableMin,
      recent_logs: recentLogs
    };
  },

  logOutcome: function(user, payload) {
    if (user.system_role !== APP_CONFIG.ROLES.CHAIR) {
      throw new Error('የጥሪ ውጤት መመዝገብ የሚችለው ዋና ሰብሳቢው ብቻ ነው።');
    }
    const personId = String(payload.person_id || '').trim();
    const outcome = String(payload.outcome || '').trim();
    if (!personId || !outcome) throw new Error('ተደዋዩንና የጥሪውን ውጤት ያስገቡ።');

    const today = todayStr_();
    const nextDate = String(payload.next_followup_date || '').trim();
    const dur = parseInt(payload.duration_min || '5', 10) || 5;

    const log = Db.append(APP_CONFIG.SHEETS.CALL_LOG, {
      call_id: Db.nextId('CAL', APP_CONFIG.SHEETS.CALL_LOG, 'call_id', 4),
      person_id: personId,
      called_at: nowIso_(),
      duration_min: dur,
      purpose: payload.purpose || 'ክትትል',
      outcome: outcome,
      next_followup_date: nextDate,
      logged_by: user.person_id
    });

    // የሰውየውን last_contact_at እና next_followup_at ማዘመን
    Db.updateById(APP_CONFIG.SHEETS.PEOPLE, 'person_id', personId, {
      last_contact_at: today,
      next_followup_at: nextDate
    });

    // ከFOLLOW_UP የመጣ ከሆነ መዝጋት
    if (payload.followup_id) {
      Db.updateById(APP_CONFIG.SHEETS.FOLLOW_UP, 'followup_id', payload.followup_id, {
        status: 'DONE'
      });
    }

    // ቀጣይ ቀጠሮ ካለ አዲስ FOLLOW_UP መፍጠር
    if (nextDate) {
      Db.append(APP_CONFIG.SHEETS.FOLLOW_UP, {
        followup_id: Db.nextId('FUP', APP_CONFIG.SHEETS.FOLLOW_UP, 'followup_id', 4),
        person_id: personId,
        source_type: 'CALL_LOG',
        source_id: log.call_id,
        due_date: nextDate,
        priority: 'P1',
        est_min: 5,
        status: 'OPEN',
        owner_id: user.person_id,
        notes: payload.next_note || ('ቀጣይ ክትትል፦ ' + outcome.slice(0, 60)),
        created_at: nowIso_()
      });
    }

    Audit.log(user, 'CALL_LOGGED', 'CALL_LOG', log.call_id, personId + ' -> ' + outcome.slice(0, 40));
    return log;
  }
};
