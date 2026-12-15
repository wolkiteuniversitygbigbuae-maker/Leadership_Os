/**
 * 05_Dashboard.gs — የሚና-ተኮር ዋና ዳሽቦርድ፣ የፈተና ሰሞን ሞድ እና የሰብሳቢ ብቻ የክትትል ራዳር
 */

const Dashboard = {
  getData: function(user) {
    const today = todayStr_();
    const weekLabel = currentWeekLabel_();
    const settings = Db.getSettingsMap();
    const examMode = String(settings.EXAM_MODE || 'FALSE').toUpperCase() === 'TRUE';
    const availableMin = parseInt(settings.DAILY_AVAILABLE_MIN || '180', 10) || 180;
    const careDays = parseInt(settings.CARE_RADAR_DAYS || '14', 10) || 14;

    const allDepts = Db.getAll(APP_CONFIG.SHEETS.DEPARTMENTS);
    const visibleDepts = Auth.isMainExec(user)
      ? allDepts
      : allDepts.filter(function(d) { return d.dept_id === user.dept_id; });

    const allTasks = Db.getAll(APP_CONFIG.SHEETS.TASKS);
    const visibleTasks = Auth.isMainExec(user)
      ? allTasks
      : allTasks.filter(function(t) { return t.dept_id === user.dept_id || t.owner_id === user.person_id; });

    const openTasks = visibleTasks.filter(function(t) { return t.status !== 'DONE'; });

    // Top 3 Priorities (P0 > P1 > P2 > P3, then earliest due date)
    const sortedOpen = openTasks.slice().sort(function(a, b) {
      const pa = APP_CONFIG.PRIORITY_ORDER[a.priority] !== undefined ? APP_CONFIG.PRIORITY_ORDER[a.priority] : 2;
      const pb = APP_CONFIG.PRIORITY_ORDER[b.priority] !== undefined ? APP_CONFIG.PRIORITY_ORDER[b.priority] : 2;
      if (pa !== pb) return pa - pb;
      return String(a.due_date || '9999-12-31').localeCompare(String(b.due_date || '9999-12-31'));
    });

    const dueToday = sortedOpen.filter(function(t) { return String(t.due_date).slice(0, 10) === today; });
    const overdue = sortedOpen.filter(function(t) {
      const d = String(t.due_date || '').slice(0, 10);
      return d && d < today;
    });

    const plannedTodayMin = dueToday.reduce(function(acc, t) {
      return acc + (parseInt(t.est_minutes || '0', 10) || 0);
    }, 0);

    // Today's timetable from DAILY_PLAN (Chair personal or shared fixed meetings)
    const dailyRows = Db.getAll(APP_CONFIG.SHEETS.DAILY_PLAN).filter(function(b) {
      return String(b.date).slice(0, 10) === today;
    }).sort(function(a, b) {
      return String(a.start_time || '').localeCompare(String(b.start_time || ''));
    });

    // Upcoming meetings
    const meetings = Db.getAll(APP_CONFIG.SHEETS.MEETINGS).filter(function(m) {
      return String(m.date || '').slice(0, 10) >= today && m.status !== 'CANCELLED';
    }).sort(function(a, b) {
      return String(a.date).localeCompare(String(b.date));
    }).slice(0, 5);

    // Reports & 6-Department Progress
    const allReports = Db.getAll(APP_CONFIG.SHEETS.REPORTS);
    const reportsPending = allReports.filter(function(r) {
      const matchRole = Auth.isMainExec(user) || r.dept_id === user.dept_id;
      return matchRole && r.approval_status === 'SUBMITTED';
    });

    const deptProgress = visibleDepts.map(function(d) {
      const dt = allTasks.filter(function(t) { return t.dept_id === d.dept_id; });
      const done = dt.filter(function(t) { return t.status === 'DONE'; }).length;
      const late = dt.filter(function(t) {
        return t.status !== 'DONE' && t.due_date && String(t.due_date).slice(0, 10) < today;
      }).length;
      const reportedThisWeek = allReports.some(function(r) {
        return r.dept_id === d.dept_id && r.period_label === weekLabel;
      });
      const pct = dt.length ? Math.round((done / dt.length) * 100) : 0;
      return {
        dept_id: d.dept_id,
        name_am: d.name_am,
        mandate_scope: d.mandate_scope,
        privacy_rule: d.privacy_rule,
        total_tasks: dt.length,
        done_tasks: done,
        overdue_tasks: late,
        pct: pct,
        reported_this_week: reportedThisWeek
      };
    });

    // Active Encouragement Banners for this user
    const encouragements = Db.getAll(APP_CONFIG.SHEETS.NOTIFICATIONS).filter(function(n) {
      if (n.notif_type !== 'ENCOURAGEMENT') return false;
      const ackList = String(n.ack_by_csv || '').split(',');
      if (ackList.indexOf(user.person_id) !== -1) return false;
      return n.target_role === 'ALL' ||
             n.target_person_id === user.person_id ||
             (n.target_dept_id && n.target_dept_id === user.dept_id);
    }).slice(-3).reverse();

    const payload = {
      today_date: today,
      week_label: weekLabel,
      academic_year: settings.ACADEMIC_YEAR || '2019 ዓ.ም',
      exam_mode: examMode,
      available_min: availableMin,
      planned_today_min: plannedTodayMin,
      remaining_min: availableMin - plannedTodayMin,
      top3: sortedOpen.slice(0, 3),
      due_today: dueToday,
      overdue: overdue,
      today_timetable: user.system_role === APP_CONFIG.ROLES.CHAIR ? dailyRows : [],
      upcoming_meetings: meetings,
      dept_progress: deptProgress,
      reports_pending: reportsPending,
      encouragements: encouragements,
      chair_private: null
    };

    // CHAIR-ONLY PRIVATE VAULT (በሰርቨር ቁጥጥር ለሌላ ማንም አይላክም!)
    if (user.system_role === APP_CONFIG.ROLES.CHAIR) {
      const callQueue = Calls.getQueue(user);
      const people = Db.getAll(APP_CONFIG.SHEETS.PEOPLE);
      const careRadar = [];

      deptProgress.forEach(function(dp) {
        const reasons = [];
        if (dp.overdue_tasks >= 2) reasons.push(dp.overdue_tasks + ' ያለፈባቸው ተግባራት');
        if (!dp.reported_this_week) reasons.push('የዚህ ሳምንት ሪፖርት ገና አልገባም');

        const head = people.find(function(p) {
          return p.dept_id === dp.dept_id && p.system_role === APP_CONFIG.ROLES.SUB_HEAD;
        });
        let daysSinceContact = null;
        if (head && head.last_contact_at) {
          daysSinceContact = daysDiff_(head.last_contact_at, today);
          if (daysSinceContact >= careDays) {
            reasons.push('ከ' + daysSinceContact + ' ቀን በላይ አልተደዋወላችሁም');
          }
        }
        if (reasons.length > 0) {
          careRadar.push({
            dept_id: dp.dept_id,
            dept_name: dp.name_am,
            head_name: head ? head.full_name : 'ሰብሳቢ አልተመዘገበም',
            head_phone: head ? head.phone : '',
            reasons: reasons
          });
        }
      });

      payload.chair_private = {
        calls_due_count: callQueue.due_today_count,
        calls_overdue_count: callQueue.overdue_count,
        call_workload_min: callQueue.total_est_min,
        care_radar: careRadar
      };
    }

    return payload;
  },

  toggleExamMode: function(user, enabled) {
    if (user.system_role !== APP_CONFIG.ROLES.CHAIR) {
      throw new Error('የፈተና ሰሞን ሞድን መቀየር የሚችለው ዋና ሰብሳቢው ብቻ ነው።');
    }
    const val = enabled ? 'TRUE' : 'FALSE';
    Db.setSetting('EXAM_MODE', val, 'የፈተና / አስቸኳይ ሰሞን ሞድ');
    Audit.log(user, 'EXAM_MODE_TOGGLE', 'SETTINGS', 'EXAM_MODE', 'EXAM_MODE=' + val);
    return { exam_mode: !!enabled };
  }
};
