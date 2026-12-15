/**
 * 09_SecretaryHub.gs — የዘመናዊ ጸሐፊ መሥሪያ ማዕከል (Executive Secretary Hub)
 * ለዋናዋ ጸሐፊ (እና ለሰብሳቢ) ሥራዋን የሚያቀል 5-በ-1 የኦፕሬሽን ማዕከል፦
 * 1. የ6ቱ ክፍላት ሳምንታዊ ሪፖርት ራዳር (Compliance Radar)
 * 2. 1-ክሊክ ሳምንታዊ ሪፖርት አጠናቃሪ (Auto Report Compiler)
 * 3. የስብሰባ አጀንዳ/ቃለ ጉባኤ እና ውሳኔ -> ተግባር በ1 ክሊክ
 * 4. የ30 ሰከንድ የጠዋት ማጠቃለያ (Daily Brief)
 * 5. የመደበኛ ደብዳቤዎች ተራ ቁጥር መስጫ (DOC-2019-XXX)
 */

const Secretary = {
  getHub: function(user) {
    if (!Auth.isMainExec(user)) {
      throw new Error('የጸሐፊ መሥሪያ ማዕከል ለዋና አመራሮች ብቻ የተወሰነ ነው።');
    }
    const today = todayStr_();
    const weekLabel = currentWeekLabel_();
    const settings = Db.getSettingsMap();

    const depts = Db.getAll(APP_CONFIG.SHEETS.DEPARTMENTS);
    const reports = Db.getAll(APP_CONFIG.SHEETS.REPORTS);
    const meetings = Db.getAll(APP_CONFIG.SHEETS.MEETINGS);
    const decisions = Db.getAll(APP_CONFIG.SHEETS.DECISIONS);

    // 1. 6-Dept Compliance Radar (የዚህ ሳምንት ሪፖርት)
    const weekReports = reports.filter(function(r) { return r.period_label === weekLabel; });
    const compliance = depts.map(function(d) {
      const rpt = weekReports.find(function(r) { return r.dept_id === d.dept_id; });
      return {
        dept_id: d.dept_id,
        name_am: d.name_am,
        submitted: !!rpt,
        report_id: rpt ? rpt.report_id : '',
        approval_status: rpt ? rpt.approval_status : 'MISSING',
        submitted_at: rpt ? rpt.submitted_at : ''
      };
    });

    const missingNames = compliance.filter(function(c) { return !c.submitted; })
      .map(function(c) { return c.name_am; });

    // Copy-Ready Reminder (በራሱ አይልክም!)
    const reminderText = missingNames.length
      ? 'ሰላም ለእናንተ ይሁን ውድ የንዑስ ክፍል ጸሐፊዎችና ሰብሳቢዎች፤ የዚህ ሳምንት (' + weekLabel + ') አጭር ሪፖርት ገና ያልገባባቸው ክፍላት፦\n- ' +
        missingNames.join('\n- ') + '\nእባክዎ ዛሬ በሲስተሙ በኩል ያስገቡልን። እናመሰግናለን!'
      : 'ሁሉም 6 ንዑሳን ክፍላት የዚህን ሳምንት (' + weekLabel + ') ሪፖርት አስገብተዋል!';

    // 2. 1-Click Weekly Report Compiled Draft
    const compiledLines = [
      'የአባላት ጉዳይ ክፍል — የሳምንቱ (' + weekLabel + ') የተጠቃለለ ሪፖርት ረቂቅ',
      'ቀን፦ ' + today + ' | ያስገቡ ክፍላት፦ ' + (6 - missingNames.length) + '/6',
      '--------------------------------------------------'
    ];
    compliance.forEach(function(c, idx) {
      const rpt = weekReports.find(function(r) { return r.dept_id === c.dept_id; });
      compiledLines.push((idx + 1) + '. ' + c.name_am);
      if (rpt) {
        compiledLines.push('   • የተከናወኑ፦ ' + (rpt.accomplishments_am || '—'));
        if (rpt.challenges_am) compiledLines.push('   • ችግሮች፦ ' + rpt.challenges_am);
        if (rpt.next_plan_am) compiledLines.push('   • ቀጣይ ዕቅድ፦ ' + rpt.next_plan_am);
      } else {
        compiledLines.push('   • [ሪፖርት ገና አልገባም]');
      }
    });

    // 3. Overdue & Open Decisions
    const openDecisions = decisions.filter(function(d) { return d.status !== 'DONE'; });
    const overdueDecisions = openDecisions.filter(function(d) {
      return d.due_date && String(d.due_date).slice(0, 10) < today;
    });

    // 4. 30-Sec Morning Brief (ለሰብሳቢና ምክትል)
    const pendingApprovals = reports.filter(function(r) { return r.approval_status === 'SUBMITTED'; });
    const todayMeetings = meetings.filter(function(m) { return String(m.date).slice(0, 10) === today; });
    const morningBrief = [
      '☀️ የዕለቱ የአመራር ማጠቃለያ (' + today + ')',
      '• የዛሬ ስብሰባዎች፦ ' + todayMeetings.length + (todayMeetings.length ? ' (' + todayMeetings.map(function(m) { return m.title_am; }).join('፣ ') + ')' : ''),
      '• ማጽደቅ የሚጠብቁ ሪፖርቶች፦ ' + pendingApprovals.length,
      '• የዚህ ሳምንት ሪፖርት ያስገቡ ክፍላት፦ ' + (6 - missingNames.length) + '/6',
      '• ጊዜ ያለፈባቸው የስብሰባ ውሳኔዎች፦ ' + overdueDecisions.length
    ].join('\n');

    return {
      week_label: weekLabel,
      compliance: compliance,
      missing_count: missingNames.length,
      reminder_text: reminderText,
      compiled_report_text: compiledLines.join('\n'),
      morning_brief_text: morningBrief,
      pending_reports: pendingApprovals.slice(-15).reverse(),
      recent_meetings: meetings.slice(-8).reverse(),
      open_decisions: openDecisions.slice(-20).reverse(),
      next_doc_seq: parseInt(settings.DOC_SEQ || '1', 10) || 1
    };
  },

  /**
   * 6ቱ ንዑሳን (SUB_SECRETARY/SUB_HEAD) ወይም ዋና ጸሐፊ ሳምንታዊ ሪፖርት የሚያስገቡበት
   */
  submitWeeklyReport: function(user, payload) {
    const deptId = Auth.isMainExec(user) ? payload.dept_id : user.dept_id;
    if (!deptId || deptId === 'MAIN') throw new Error('እባክዎ ንዑስ ክፍል ይምረጡ።');
    if (!String(payload.accomplishments_am || '').trim()) {
      throw new Error('እባክዎ የሳምንቱን ዋና ክንውን ይጻፉ።');
    }

    const rpt = Db.append(APP_CONFIG.SHEETS.REPORTS, {
      report_id: Db.nextId('RPT', APP_CONFIG.SHEETS.REPORTS, 'report_id', 4),
      period_type: payload.period_type || 'WEEKLY',
      period_label: payload.period_label || currentWeekLabel_(),
      dept_id: deptId,
      submitted_by: user.person_id,
      accomplishments_am: String(payload.accomplishments_am).trim(),
      challenges_am: String(payload.challenges_am || '').trim(),
      next_plan_am: String(payload.next_plan_am || '').trim(),
      metrics_json: JSON.stringify(payload.metrics || {}),
      approval_status: 'SUBMITTED',
      reviewed_by: '',
      submitted_at: nowIso_()
    });

    Audit.log(user, 'REPORT_SUBMIT', 'REPORTS', rpt.report_id, deptId + ' | ' + rpt.period_label);
    return rpt;
  },

  reviewReport: function(user, reportId, status) {
    if ([APP_CONFIG.ROLES.CHAIR, APP_CONFIG.ROLES.DEPUTY].indexOf(user.system_role) === -1) {
      throw new Error('ሪፖርት ማጽደቅ የሚችሉት ሰብሳቢው ወይም ምክትል ሰብሳቢው ናቸው።');
    }
    if (['APPROVED', 'NEEDS_REVISION'].indexOf(status) === -1) {
      throw new Error('ልክ ያልሆነ የማጽደቂያ ሁኔታ።');
    }
    const updated = Db.updateById(APP_CONFIG.SHEETS.REPORTS, 'report_id', reportId, {
      approval_status: status,
      reviewed_by: user.person_id
    });
    Audit.log(user, 'REPORT_' + status, 'REPORTS', reportId, status);
    return updated;
  },

  createMeeting: function(user, payload) {
    if ([APP_CONFIG.ROLES.CHAIR, APP_CONFIG.ROLES.SECRETARY, APP_CONFIG.ROLES.DEPUTY].indexOf(user.system_role) === -1) {
      throw new Error('ስብሰባ መመዝገብ የሚችሉት ዋና አመራሮች ናቸው።');
    }
    const title = String(payload.title_am || '').trim();
    if (!title) throw new Error('የስብሰባውን ርዕስ ያስገቡ።');

    const mtg = Db.append(APP_CONFIG.SHEETS.MEETINGS, {
      meeting_id: Db.nextId('MTG', APP_CONFIG.SHEETS.MEETINGS, 'meeting_id', 4),
      title_am: title,
      meeting_type: payload.meeting_type || 'ሳምንታዊ',
      date: payload.date || todayStr_(),
      start_time: payload.start_time || '17:00',
      duration_min: parseInt(payload.duration_min || '60', 10) || 60,
      agenda_am: String(payload.agenda_am || '').trim(),
      minutes_am: String(payload.minutes_am || '').trim(),
      attendees_csv: String(payload.attendees_csv || ''),
      prepared_by: user.person_id,
      status: 'SCHEDULED',
      created_at: nowIso_()
    });
    Audit.log(user, 'MEETING_CREATE', 'MEETINGS', mtg.meeting_id, title);
    return mtg;
  },

  addDecision: function(user, payload) {
    if ([APP_CONFIG.ROLES.CHAIR, APP_CONFIG.ROLES.SECRETARY, APP_CONFIG.ROLES.DEPUTY].indexOf(user.system_role) === -1) {
      throw new Error('ውሳኔ መመዝገብ የሚችሉት ዋና አመራሮች ናቸው።');
    }
    const text = String(payload.decision_am || '').trim();
    if (!text) throw new Error('የውሳኔውን ጽሑፍ ያስገቡ።');

    const dec = Db.append(APP_CONFIG.SHEETS.DECISIONS, {
      decision_id: Db.nextId('DEC', APP_CONFIG.SHEETS.DECISIONS, 'decision_id', 4),
      meeting_id: payload.meeting_id || '',
      dept_id: payload.dept_id || 'MAIN',
      decision_am: text,
      owner_id: payload.owner_id || user.person_id,
      due_date: payload.due_date || tomorrowStr_(),
      linked_task_id: '',
      status: 'OPEN',
      verified_by: '',
      created_at: nowIso_()
    });

    // በ1 ክሊክ ቀጥታ ወደ TASKS እንዲቀየር ከተመረጠ
    if (payload.auto_create_task) {
      const tRes = Tasks.quickAdd(user, {
        title_am: '[ውሳኔ] ' + text,
        dept_id: dec.dept_id,
        owner_id: dec.owner_id,
        due_date: dec.due_date,
        priority: 'P1',
        est_minutes: 45
      });
      Db.updateById(APP_CONFIG.SHEETS.DECISIONS, 'decision_id', dec.decision_id, {
        linked_task_id: tRes.task.task_id
      });
      dec.linked_task_id = tRes.task.task_id;
    }

    Audit.log(user, 'DECISION_CREATE', 'DECISIONS', dec.decision_id, text.slice(0, 50));
    return dec;
  },

  convertDecisionToTask: function(user, decisionId) {
    if ([APP_CONFIG.ROLES.CHAIR, APP_CONFIG.ROLES.SECRETARY, APP_CONFIG.ROLES.DEPUTY].indexOf(user.system_role) === -1) {
      throw new Error('ፈቃድ የለዎትም።');
    }
    const all = Db.getAll(APP_CONFIG.SHEETS.DECISIONS, true);
    const dec = all.find(function(d) { return d.decision_id === decisionId; });
    if (!dec) throw new Error('ውሳኔው አልተገኘም።');
    if (dec.linked_task_id) throw new Error('ይህ ውሳኔ ቀድሞ ወደ ተግባር (' + dec.linked_task_id + ') ተቀይሯል።');

    const tRes = Tasks.quickAdd(user, {
      title_am: '[ውሳኔ] ' + dec.decision_am,
      dept_id: dec.dept_id,
      owner_id: dec.owner_id || user.person_id,
      due_date: dec.due_date || tomorrowStr_(),
      priority: 'P1',
      est_minutes: 45
    });
    Db.updateById(APP_CONFIG.SHEETS.DECISIONS, 'decision_id', decisionId, {
      linked_task_id: tRes.task.task_id
    });
    return tRes.task;
  },

  issueOfficialDocNumber: function(user, subjectAm) {
    if ([APP_CONFIG.ROLES.CHAIR, APP_CONFIG.ROLES.SECRETARY].indexOf(user.system_role) === -1) {
      throw new Error('የደብዳቤ ተራ ቁጥር መስጠት የሚችሉት ሰብሳቢውና ዋናዋ ጸሐፊ ብቻ ናቸው።');
    }
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(APP_CONFIG.LOCK_TIMEOUT_MS)) throw new Error('እባክዎ ደግመው ይሞክሩ።');
    try {
      const settings = Db.getSettingsMap();
      const seq = parseInt(settings.DOC_SEQ || '1', 10) || 1;
      const yearNum = String(settings.ACADEMIC_YEAR || '2019').replace(/[^\d]/g, '') || '2019';
      const docNo = 'WKU-MD-' + yearNum + '-' + String(seq).padStart(3, '0');
      Db.setSetting('DOC_SEQ', String(seq + 1), 'የጸሐፊ መደበኛ ደብዳቤ ተራ ቁጥር');
      Audit.log(user, 'DOC_ISSUED', 'DOCUMENTS', docNo, String(subjectAm || 'መደበኛ ደብዳቤ'));
      return { doc_number: docNo, next_seq: seq + 1 };
    } finally {
      lock.releaseLock();
    }
  },

  updateMeeting: function(user, payload) {
    if (!Auth.isMainExec(user)) {
      throw new Error('ቃለ ጉባኤ ማዘመን የሚችሉት ዋና አመራሮች ብቻ ናቸው።');
    }
    const meetingId = String(payload.meeting_id || '').trim();
    if (!meetingId) throw new Error('የስብሰባ መለያ አልተሰጠም።');
    const allowedStatus = ['SCHEDULED', 'COMPLETED', 'CANCELLED'];
    const status = allowedStatus.indexOf(payload.status) !== -1 ? payload.status : 'COMPLETED';

    const updated = Db.updateById(APP_CONFIG.SHEETS.MEETINGS, 'meeting_id', meetingId, {
      agenda_am: payload.agenda_am !== undefined ? String(payload.agenda_am).trim() : undefined,
      minutes_am: payload.minutes_am !== undefined ? String(payload.minutes_am).trim() : undefined,
      attendees_csv: payload.attendees_csv !== undefined ? String(payload.attendees_csv).trim() : undefined,
      status: status
    });
    Audit.log(user, 'MEETING_UPDATE', 'MEETINGS', meetingId, 'Status=' + status);
    return updated;
  },

  updateDecisionStatus: function(user, decisionId, status) {
    if (!Auth.isMainExec(user)) throw new Error('ፈቃድ የለዎትም።');
    if (['OPEN', 'DONE'].indexOf(status) === -1) throw new Error('ልክ ያልሆነ የውሳኔ ሁኔታ።');
    const updated = Db.updateById(APP_CONFIG.SHEETS.DECISIONS, 'decision_id', decisionId, {
      status: status,
      verified_by: status === 'DONE' ? user.person_id : ''
    });
    Audit.log(user, 'DECISION_' + status, 'DECISIONS', decisionId, status);
    return updated;
  },

  /**
   * የአፈጻጸም ትንታኔ (Analytics) እና 1-ክሊክ የሩብ ዓመት ሪፖርት ረቂቅ (ቅጽ 8 ቅርጽ)
   */
  getAnalytics: function(user) {
    if (!Auth.isMainExec(user)) throw new Error('ፈቃድ የለዎትም።');
    const today = todayStr_();
    const depts = Db.getAll(APP_CONFIG.SHEETS.DEPARTMENTS);
    const tasks = Db.getAll(APP_CONFIG.SHEETS.TASKS);
    const decisions = Db.getAll(APP_CONFIG.SHEETS.DECISIONS);
    const reports = Db.getAll(APP_CONFIG.SHEETS.REPORTS);
    const calls = user.system_role === APP_CONFIG.ROLES.CHAIR ? Db.getAll(APP_CONFIG.SHEETS.CALL_LOG) : [];

    const totalTasks = tasks.length;
    const doneTasks = tasks.filter(function(t) { return t.status === 'DONE'; }).length;
    const overdueTasks = tasks.filter(function(t) {
      return t.status !== 'DONE' && t.due_date && String(t.due_date).slice(0, 10) < today;
    }).length;

    const byPriority = { P0: 0, P1: 0, P2: 0, P3: 0 };
    tasks.forEach(function(t) {
      if (t.status !== 'DONE' && byPriority[t.priority] !== undefined) byPriority[t.priority]++;
    });

    const totalDecs = decisions.length;
    const doneDecs = decisions.filter(function(d) { return d.status === 'DONE'; }).length;
    const approvedReports = reports.filter(function(r) { return r.approval_status === 'APPROVED'; });

    // የ6ቱ ክፍላት ጠቅላላ ትንታኔ + የሩብ ዓመት ረቂቅ
    const settings = Db.getSettingsMap();
    const qLines = [
      'የወልቂጤ ዩኒቨርሲቲ ግቢ ጉባኤ — የአባላት ጉዳይ ክፍል የተጠቃለለ ሪፖርት ረቂቅ (' + (settings.ACADEMIC_YEAR || '2019 ዓ.ም') + ')',
      'ቀን፦ ' + today + ' | ጠቅላላ የተጸደቁ ሪፖርቶች፦ ' + approvedReports.length + ' | የተጠናቀቁ ተግባራት፦ ' + doneTasks + '/' + totalTasks,
      '================================================================'
    ];

    const deptBreakdown = depts.map(function(d, idx) {
      const dt = tasks.filter(function(t) { return t.dept_id === d.dept_id; });
      const dd = dt.filter(function(t) { return t.status === 'DONE'; }).length;
      const dr = reports.filter(function(r) { return r.dept_id === d.dept_id; });
      const da = dr.filter(function(r) { return r.approval_status === 'APPROVED'; });

      qLines.push((idx + 1) + '. ' + d.name_am + ' (ሪፖርቶች፦ ' + da.length + ' ጸድቀዋል / ' + dr.length + ' ገብተዋል)');
      if (da.length) {
        da.slice(-4).forEach(function(r) {
          qLines.push('   • [' + r.period_label + '] ' + r.accomplishments_am);
          if (r.challenges_am) qLines.push('     - ችግር፦ ' + r.challenges_am);
        });
      } else {
        qLines.push('   • ገና የጸደቀ ሪፖርት የለም።');
      }

      return {
        dept_id: d.dept_id,
        name_am: d.name_am,
        task_pct: dt.length ? Math.round((dd / dt.length) * 100) : 0,
        tasks_done: dd,
        tasks_total: dt.length,
        reports_total: dr.length,
        reports_approved: da.length
      };
    });

    // የጥሪ ትንታኔ (ለሰብሳቢ ብቻ)
    let callStats = null;
    if (user.system_role === APP_CONFIG.ROLES.CHAIR) {
      const last7 = addDaysStr_(today, -7);
      const recent7 = calls.filter(function(c) { return String(c.called_at || '').slice(0, 10) >= last7; });
      const totalCallMin = recent7.reduce(function(s, c) { return s + (parseInt(c.duration_min || '0', 10) || 0); }, 0);
      callStats = {
        total_all_time: calls.length,
        calls_last_7d: recent7.length,
        minutes_last_7d: totalCallMin
      };
    }

    return {
      task_completion_pct: totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0,
      tasks_done: doneTasks,
      tasks_total: totalTasks,
      tasks_overdue: overdueTasks,
      open_by_priority: byPriority,
      decision_closure_pct: totalDecs ? Math.round((doneDecs / totalDecs) * 100) : 0,
      decisions_done: doneDecs,
      decisions_total: totalDecs,
      reports_total: reports.length,
      reports_approved: approvedReports.length,
      dept_breakdown: deptBreakdown,
      call_stats: callStats,
      quarterly_draft_text: qLines.join('\n')
    };
  }

};
