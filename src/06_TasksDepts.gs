/**
 * 06_TasksDepts.gs — ተግባራት፣ ፈጣን ማስገቢያ (P0-P3 + ቅድሚያ ማሸጋገሪያ)፣
 * የ6ቱ ክፍላት ውክልና፣ ምስጢር ጠባቂ ቅብብሎሽ እና የማበረታቻ ማዕከል።
 */

const Tasks = {
  list: function(user, filters) {
    const f = filters || {};
    let rows = Db.getAll(APP_CONFIG.SHEETS.TASKS);
    if (!Auth.isMainExec(user)) {
      rows = rows.filter(function(t) {
        return t.dept_id === user.dept_id || t.owner_id === user.person_id;
      });
    }
    if (f.dept_id && f.dept_id !== 'ALL') {
      rows = rows.filter(function(t) { return t.dept_id === f.dept_id; });
    }
    if (f.status && f.status !== 'ALL') {
      rows = rows.filter(function(t) { return t.status === f.status; });
    }
    if (f.priority && f.priority !== 'ALL') {
      rows = rows.filter(function(t) { return t.priority === f.priority; });
    }
    return rows.sort(function(a, b) {
      if (a.status === 'DONE' && b.status !== 'DONE') return 1;
      if (a.status !== 'DONE' && b.status === 'DONE') return -1;
      const pa = APP_CONFIG.PRIORITY_ORDER[a.priority] !== undefined ? APP_CONFIG.PRIORITY_ORDER[a.priority] : 2;
      const pb = APP_CONFIG.PRIORITY_ORDER[b.priority] !== undefined ? APP_CONFIG.PRIORITY_ORDER[b.priority] : 2;
      if (pa !== pb) return pa - pb;
      return String(a.due_date || '9999-12-31').localeCompare(String(b.due_date || '9999-12-31'));
    });
  },

  /**
   * ፈጣን ተጨማሪ ሥራ ማስገቢያ (Quick Capture + Priority Bump Suggestion)
   */
  quickAdd: function(user, payload) {
    const title = String(payload.title_am || '').trim();
    if (!title) throw new Error('እባክዎ የተግባሩን ርዕስ ያስገቡ።');

    const deptId = Auth.isMainExec(user) ? (payload.dept_id || 'MAIN') : user.dept_id;
    const priority = ['P0', 'P1', 'P2', 'P3'].indexOf(payload.priority) !== -1 ? payload.priority : 'P2';
    const dueDate = payload.due_date || todayStr_();
    const estMin = Math.max(5, parseInt(payload.est_minutes || '30', 10) || 30);
    const isFixed = payload.is_fixed === true || String(payload.is_fixed) === 'true';

    const newTask = Db.append(APP_CONFIG.SHEETS.TASKS, {
      task_id: Db.nextId('TSK', APP_CONFIG.SHEETS.TASKS, 'task_id', 4),
      plan_id: payload.plan_id || '',
      dept_id: deptId,
      title_am: title,
      owner_id: payload.owner_id || user.person_id,
      priority: priority,
      due_date: dueDate,
      est_minutes: estMin,
      depends_on_id: payload.depends_on_id || '',
      status: 'OPEN',
      is_fixed: isFixed,
      created_by: user.person_id,
      created_at: nowIso_(),
      completed_at: ''
    });

    // ውክልና ካለ ወደ ASSIGNMENTS መዝገብ ማስገባት
    if (payload.owner_id && payload.owner_id !== user.person_id) {
      Db.append(APP_CONFIG.SHEETS.ASSIGNMENTS, {
        assign_id: Db.nextId('ASG', APP_CONFIG.SHEETS.ASSIGNMENTS, 'assign_id', 4),
        task_id: newTask.task_id,
        dept_id: deptId,
        assigned_to_id: payload.owner_id,
        assigned_by_id: user.person_id,
        due_date: dueDate,
        ack_status: 'PENDING',
        progress_pct: 0,
        notes: payload.notes || '',
        updated_at: nowIso_()
      });
    }

    Audit.log(user, 'TASK_CREATE', 'TASKS', newTask.task_id, priority + ' | ' + title);

    // P0/P1 ለዛሬ ሲገባ የጊዜ መጨናነቅን ፈትሾ ቋሚ ያልሆነ ዝቅተኛ ሥራ ወደ ነገ እንዲሸጋገር ሐሳብ ማቅረብ
    let bumpSuggestion = null;
    const today = todayStr_();
    if ((priority === 'P0' || priority === 'P1') && dueDate === today) {
      const settings = Db.getSettingsMap();
      const avail = parseInt(settings.DAILY_AVAILABLE_MIN || '180', 10) || 180;
      const todayOpen = Db.getAll(APP_CONFIG.SHEETS.TASKS, true).filter(function(t) {
        return t.status !== 'DONE' && String(t.due_date).slice(0, 10) === today &&
               (t.owner_id === user.person_id || Auth.isMainExec(user));
      });
      const totalMin = todayOpen.reduce(function(s, t) { return s + (parseInt(t.est_minutes || '0', 10) || 0); }, 0);
      if (totalMin > avail) {
        const candidates = todayOpen.filter(function(t) {
          const fixed = t.is_fixed === true || String(t.is_fixed).toUpperCase() === 'TRUE';
          return !fixed && t.task_id !== newTask.task_id && (t.priority === 'P3' || t.priority === 'P2');
        }).sort(function(a, b) {
          return (APP_CONFIG.PRIORITY_ORDER[b.priority] || 2) - (APP_CONFIG.PRIORITY_ORDER[a.priority] || 2);
        });
        if (candidates.length > 0) {
          bumpSuggestion = {
            overload_min: totalMin - avail,
            candidate_task: candidates[0],
            suggested_date: tomorrowStr_(),
            message_am: 'የዛሬ ሥራ ከነጻ ጊዜዎ በ' + (totalMin - avail) + ' ደቂቃ በልጧል። ቋሚ ያልሆነውን «' +
              candidates[0].title_am + '» (' + candidates[0].priority + ') ወደ ነገ (' + tomorrowStr_() + ') ላሸጋግረው?'
          };
        }
      }
    }

    return { task: newTask, bump_suggestion: bumpSuggestion };
  },

  shiftToTomorrow: function(user, taskId) {
    const all = Db.getAll(APP_CONFIG.SHEETS.TASKS, true);
    const task = all.find(function(t) { return t.task_id === taskId; });
    if (!task) throw new Error('ተግባሩ አልተገኘም።');
    if (!Auth.canAccessDept(user, task.dept_id) && task.owner_id !== user.person_id) {
      throw new Error('ይህን ተግባር ለማሸጋገር ፈቃድ የለዎትም።');
    }
    const fixed = task.is_fixed === true || String(task.is_fixed).toUpperCase() === 'TRUE';
    if (fixed) throw new Error('ቋሚ ቀጠሮ (Fixed Commitment) በራስ-ሰር አይሸጋገርም።');

    const updated = Db.updateById(APP_CONFIG.SHEETS.TASKS, 'task_id', taskId, {
      due_date: tomorrowStr_(),
      status: 'OPEN'
    });
    Audit.log(user, 'TASK_DEFERRED', 'TASKS', taskId, 'ወደ ነገ (' + tomorrowStr_() + ') ተሸጋግሯል');
    return updated;
  },

  updateStatus: function(user, taskId, status) {
    const allowed = ['OPEN', 'IN_PROGRESS', 'DONE', 'DEFERRED'];
    if (allowed.indexOf(status) === -1) throw new Error('ልክ ያልሆነ ሁኔታ።');

    const all = Db.getAll(APP_CONFIG.SHEETS.TASKS, true);
    const task = all.find(function(t) { return t.task_id === taskId; });
    if (!task) throw new Error('ተግባሩ አልተገኘም።');
    if (!Auth.canAccessDept(user, task.dept_id) && task.owner_id !== user.person_id) {
      throw new Error('ፈቃድ የለዎትም።');
    }

    const updated = Db.updateById(APP_CONFIG.SHEETS.TASKS, 'task_id', taskId, {
      status: status,
      completed_at: status === 'DONE' ? nowIso_() : ''
    });
    Audit.log(user, 'TASK_STATUS', 'TASKS', taskId, 'ሁኔታ -> ' + status);
    return updated;
  },

  update: function(user, payload) {
    const taskId = String(payload.task_id || '').trim();
    if (!taskId) throw new Error('የተግባሩ መለያ አልተሰጠም።');
    const existing = Db.getAll(APP_CONFIG.SHEETS.TASKS, true).find(function(t) { return t.task_id === taskId; });
    if (!existing) throw new Error('ተግባሩ አልተገኘም።');
    if (!Auth.isMainExec(user) && existing.dept_id !== user.dept_id && existing.owner_id !== user.person_id) {
      throw new Error('ይህን ተግባር ለማስተካከል ፈቃድ የለዎትም።');
    }

    const patch = {};
    if (payload.title_am !== undefined) {
      const t = String(payload.title_am).trim();
      if (!t) throw new Error('የተግባሩ ርዕስ ባዶ ሊሆን አይችልም።');
      patch.title_am = t;
    }
    if (payload.dept_id !== undefined && Auth.isMainExec(user)) patch.dept_id = String(payload.dept_id).trim();
    if (payload.plan_id !== undefined) patch.plan_id = String(payload.plan_id).trim();
    if (payload.owner_id !== undefined) patch.owner_id = String(payload.owner_id).trim() || user.person_id;
    if (payload.priority !== undefined && ['P0','P1','P2','P3'].indexOf(payload.priority) !== -1) patch.priority = payload.priority;
    if (payload.due_date !== undefined) patch.due_date = String(payload.due_date).slice(0, 10);
    if (payload.est_minutes !== undefined) patch.est_minutes = Math.max(5, parseInt(payload.est_minutes || '30', 10) || 30);
    if (payload.is_fixed !== undefined) patch.is_fixed = (payload.is_fixed === true || String(payload.is_fixed) === 'true');
    if (payload.status !== undefined && ['OPEN', 'IN_PROGRESS', 'DONE'].indexOf(payload.status) !== -1) {
      patch.status = payload.status;
      patch.completed_at = payload.status === 'DONE' ? nowIso_() : '';
    }

    const updated = Db.updateById(APP_CONFIG.SHEETS.TASKS, 'task_id', taskId, patch);
    Audit.log(user, 'TASK_EDIT', 'TASKS', taskId, (patch.title_am || existing.title_am));
    return updated;
  },

  remove: function(user, taskId) {
    const existing = Db.getAll(APP_CONFIG.SHEETS.TASKS, true).find(function(t) { return t.task_id === taskId; });
    if (!existing) throw new Error('ተግባሩ አልተገኘም።');
    if (!Auth.isMainExec(user) && existing.dept_id !== user.dept_id && existing.created_by !== user.person_id) {
      throw new Error('ይህን ተግባር ለማጥፋት ፈቃድ የለዎትም።');
    }
    Db.deleteById(APP_CONFIG.SHEETS.TASKS, 'task_id', taskId);
    Audit.log(user, 'TASK_DELETE', 'TASKS', taskId, existing.title_am);
    return { deleted: true, task_id: taskId };
  }

};

/**
 * ምስጢር ጠባቂ የቅብብሎሽ ትኬት (ከእንክብካቤ/ክትትል -> ምክክር ወይም ዕቅበተ እምነት)
 * ዝርዝር የግል ምስጢር ሳይጻፍ ኬዙ መደረሱንና መያዙን ብቻ ያረጋግጣል።
 */
const Handoffs = {
  create: function(user, payload) {
    const targetDept = payload.target_dept_id;
    if (['DEP-02', 'DEP-06', 'DEP-03'].indexOf(targetDept) === -1) {
      throw new Error('ቅብብሎሽ የሚላከው ወደ ምክክር (DEP-02) ወይም ዕቅበተ እምነት (DEP-03) ብቻ ነው።');
    }
    const urgency = ['P0', 'P1', 'P2'].indexOf(payload.urgency) !== -1 ? payload.urgency : 'P1';
    const category = String(payload.category || 'አጠቃላይ ድጋፍ').trim();
    const ticketCode = Db.nextId('HND', APP_CONFIG.SHEETS.NOTIFICATIONS, 'ref_id', 4);

    const notif = Db.append(APP_CONFIG.SHEETS.NOTIFICATIONS, {
      notif_id: Db.nextId('NTF', APP_CONFIG.SHEETS.NOTIFICATIONS, 'notif_id', 4),
      notif_type: 'HANDOFF',
      target_role: 'SUB_HEAD',
      target_dept_id: targetDept,
      target_person_id: '',
      severity: urgency,
      title_am: 'ምስጢራዊ ቅብብሎሽ [' + ticketCode + '] — ' + category,
      message_am: 'ከ' + (user.role_label_am || user.full_name) + ' የተላከ ኬዝ አለ። ዝርዝሩን በቀጥታ ስልክ/በአካል ይቀበሉ (ምስጢር እዚህ አልተጻፈም)።',
      ref_id: ticketCode,
      is_read: false,
      ack_by_csv: '',
      created_by: user.person_id,
      created_at: nowIso_()
    });

    Audit.log(user, 'HANDOFF_CREATE', 'NOTIFICATIONS', ticketCode, 'ወደ ' + targetDept + ' (' + urgency + ')');
    return { ticket_code: ticketCode, notif: notif };
  }
};

/**
 * የልጆችና የአገልጋዮች ማበረታቻ ማዕከል (Encouragement Hub — ለሰብሳቢ ብቻ መላኪያ)
 */
const Encouragement = {
  send: function(user, payload) {
    if (user.system_role !== APP_CONFIG.ROLES.CHAIR) {
      throw new Error('የማበረታቻ መልዕክት በሲስተም ባነር መላክ የሚችለው ዋና ሰብሳቢው ብቻ ነው።');
    }
    const title = String(payload.title_am || 'ከሰብሳቢው የቀረበ ማበረታቻ').trim();
    const message = String(payload.message_am || '').trim();
    if (!message) throw new Error('እባክዎ የማበረታቻ መልዕክቱን ይጻፉ።');

    const scope = payload.scope || 'ALL'; // ALL, DEPT, PERSON
    const notif = Db.append(APP_CONFIG.SHEETS.NOTIFICATIONS, {
      notif_id: Db.nextId('NTF', APP_CONFIG.SHEETS.NOTIFICATIONS, 'notif_id', 4),
      notif_type: 'ENCOURAGEMENT',
      target_role: scope === 'ALL' ? 'ALL' : '',
      target_dept_id: scope === 'DEPT' ? (payload.target_dept_id || '') : '',
      target_person_id: scope === 'PERSON' ? (payload.target_person_id || '') : '',
      severity: 'INFO',
      title_am: title,
      message_am: message,
      ref_id: '',
      is_read: false,
      ack_by_csv: '',
      created_by: user.person_id,
      created_at: nowIso_()
    });

    Audit.log(user, 'ENCOURAGEMENT_SENT', 'NOTIFICATIONS', notif.notif_id, scope + ' | ' + title);
    return notif;
  },

  acknowledge: function(user, notifId) {
    const all = Db.getAll(APP_CONFIG.SHEETS.NOTIFICATIONS, true);
    const n = all.find(function(x) { return x.notif_id === notifId; });
    if (!n) throw new Error('መልዕክቱ አልተገኘም።');
    const existing = String(n.ack_by_csv || '').split(',').filter(Boolean);
    if (existing.indexOf(user.person_id) === -1) existing.push(user.person_id);
    return Db.updateById(APP_CONFIG.SHEETS.NOTIFICATIONS, 'notif_id', notifId, {
      ack_by_csv: existing.join(',')
    });
  }
};
