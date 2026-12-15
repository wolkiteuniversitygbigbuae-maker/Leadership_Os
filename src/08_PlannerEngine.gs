/**
 * 08_PlannerEngine.gs — Phase 3: Rule-Based Amharic Smart Planner
 * 1) የአማርኛ ዕቅድ ማብራሪያ ረዳት (ያለ Paid AI API — በሕግ-ተኮር ሞተር)
 * 2) የግጭት መፈተሻና ቋሚ ቀጠሮ ጥበቃ (Conflict Detection & Fixed Commitment Protection)
 * 3) ዕለታዊ Time-Block ሰሌዳ + 1-ንካ የማታ ማሸጋገሪያ (Evening Rollover)
 * 4) ሳምንታዊ ፕላነር እና የዕለት/ሳምንት ግምገማ (Daily & Weekly Review)
 */

const Planner = {
  // የሥራ ሰዓት ድንበሮች (በደቂቃ ከእኩለ ሌሊት — 07:00 እስከ 21:00)
  WORK_START_MIN: 7 * 60,
  WORK_END_MIN: 21 * 60,

  _toMin: function(hhmm) {
    const m = String(hhmm || '').trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return null;
    const h = parseInt(m[1], 10);
    const min = parseInt(m[2], 10);
    if (h < 0 || h > 23 || min < 0 || min > 59) return null;
    return h * 60 + min;
  },

  _toHHMM: function(totalMin) {
    const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMin)));
    const h = Math.floor(clamped / 60);
    const m = clamped % 60;
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  },

  /**
   * ሁለት የጊዜ ገደቦች [s1, e1) እና [s2, e2) ይጋጫሉ ወይ?
   */
  _overlaps: function(s1, e1, s2, e2) {
    return s1 < e2 && s2 < e1;
  },

  /**
   * ለተወሰነ ቀን ሁሉንም የተያዙ የጊዜ ብሎኮች (DAILY_PLAN + MEETINGS) ያሰባስባል።
   */
  _getOccupiedIntervals: function(dateStr) {
    const d = String(dateStr || todayStr_()).slice(0, 10);
    const blocks = Db.getAll(APP_CONFIG.SHEETS.DAILY_PLAN).filter(function(b) {
      return String(b.date).slice(0, 10) === d && b.status !== 'SKIPPED';
    });
    const meetings = Db.getAll(APP_CONFIG.SHEETS.MEETINGS).filter(function(m) {
      return String(m.date).slice(0, 10) === d && m.status !== 'CANCELLED';
    });

    const intervals = [];
    blocks.forEach(function(b) {
      const s = Planner._toMin(b.start_time);
      const e = Planner._toMin(b.end_time);
      if (s !== null && e !== null && e > s) {
        intervals.push({
          source: 'DAILY_PLAN',
          id: b.block_id,
          title_am: b.title_am,
          start_min: s,
          end_min: e,
          is_fixed: b.is_fixed === true || String(b.is_fixed).toUpperCase() === 'TRUE'
        });
      }
    });

    meetings.forEach(function(m) {
      const s = Planner._toMin(m.start_time);
      const dur = parseInt(m.duration_min || '60', 10) || 60;
      if (s !== null) {
        intervals.push({
          source: 'MEETINGS',
          id: m.meeting_id,
          title_am: '[ስብሰባ] ' + m.title_am,
          start_min: s,
          end_min: Math.min(23 * 60 + 55, s + dur),
          is_fixed: true
        });
      }
    });

    intervals.sort(function(a, b) { return a.start_min - b.start_min; });
    return intervals;
  },

  /**
   * በተወሰነ ቀን ውስጥ ከነባር ቀጠሮዎች ጋር የማይጋጭ ነጻ ቦታ (Free Slot) ይፈልጋል።
   */
  _findFreeSlot: function(dateStr, durationMin, preferredStartMin, extraIntervals) {
    const dur = Math.max(15, parseInt(durationMin || '30', 10) || 30);
    const occupied = this._getOccupiedIntervals(dateStr).concat(extraIntervals || []);
    occupied.sort(function(a, b) { return a.start_min - b.start_min; });

    let cursor = Math.max(this.WORK_START_MIN, preferredStartMin || (8 * 60 + 30));
    for (let i = 0; i < occupied.length; i++) {
      const iv = occupied[i];
      if (iv.end_min <= cursor) continue;
      if (cursor + dur <= iv.start_min) {
        return { start_min: cursor, end_min: cursor + dur };
      }
      cursor = Math.max(cursor, iv.end_min + 10); // 10 ደቂቃ የእረፍት/መሸጋገሪያ ክፍተት
    }
    if (cursor + dur <= this.WORK_END_MIN) {
      return { start_min: cursor, end_min: cursor + dur };
    }
    return null;
  },

  /**
   * የፕላነር ዳታ (ዕለታዊ ሰሌዳ፣ ሳምንታዊ ዕቅድ፣ የተጸደቁ ዕቅዶችና የጊዜ ሚዛን)
   */
  getOverview: function(user, targetDate) {
    const dateStr = String(targetDate || todayStr_()).slice(0, 10);
    const weekId = currentWeekLabel_();
    const wStart = weekStartStr_(dateStr);
    const wEnd = addDaysStr_(wStart, 6);
    const settings = Db.getSettingsMap();
    const dailyAvail = parseInt(settings.DAILY_AVAILABLE_MIN || '180', 10) || 180;
    const weeklyAvail = dailyAvail * 6; // 6 የአገልግሎት ቀናት

    // ዕለታዊ ብሎኮች + የዚያ ቀን ቋሚ ስብሰባዎች
    const blocks = Db.getAll(APP_CONFIG.SHEETS.DAILY_PLAN).filter(function(b) {
      return String(b.date).slice(0, 10) === dateStr;
    }).sort(function(a, b) {
      return String(a.start_time || '').localeCompare(String(b.start_time || ''));
    });

    const dayMeetings = Db.getAll(APP_CONFIG.SHEETS.MEETINGS).filter(function(m) {
      return String(m.date).slice(0, 10) === dateStr && m.status !== 'CANCELLED';
    });

    const plannedDayMin = blocks.filter(function(b) { return b.status !== 'SKIPPED'; })
      .reduce(function(s, b) { return s + (parseInt(b.duration_min || '0', 10) || 0); }, 0);

    // ሳምንታዊ ዕቅድ (WEEKLY_PLAN)
    const allWeeks = Db.getAll(APP_CONFIG.SHEETS.WEEKLY_PLAN);
    let weekRec = allWeeks.find(function(w) { return w.week_id === weekId; });
    let top3 = ['', '', ''];
    if (weekRec && weekRec.top3_priorities_json) {
      try {
        const parsed = JSON.parse(weekRec.top3_priorities_json);
        if (Array.isArray(parsed)) top3 = [parsed[0] || '', parsed[1] || '', parsed[2] || ''];
      } catch (e) {}
    }

    // የሳምንቱ ተግባራት እና ጠቅላላ ጫና
    const allTasks = Db.getAll(APP_CONFIG.SHEETS.TASKS);
    const visibleTasks = Auth.isMainExec(user)
      ? allTasks
      : allTasks.filter(function(t) { return t.dept_id === user.dept_id || t.owner_id === user.person_id; });

    const weekTasks = visibleTasks.filter(function(t) {
      const d = String(t.due_date || '').slice(0, 10);
      return d >= wStart && d <= wEnd;
    });
    const weekPlannedMin = weekTasks.filter(function(t) { return t.status !== 'DONE'; })
      .reduce(function(s, t) { return s + (parseInt(t.est_minutes || '30', 10) || 30); }, 0);
    const weekDoneCount = weekTasks.filter(function(t) { return t.status === 'DONE'; }).length;

    // በቀኑ ያላለቁ ቋሚ ያልሆኑ ተግባራት (ለEvening Rollover ቆጠራ)
    const today = todayStr_();
    const rolloverEligible = visibleTasks.filter(function(t) {
      const fixed = t.is_fixed === true || String(t.is_fixed).toUpperCase() === 'TRUE';
      const d = String(t.due_date || '').slice(0, 10);
      return t.status !== 'DONE' && !fixed && d && d <= today;
    }).length;

    const plans = Db.getAll(APP_CONFIG.SHEETS.PLANS).filter(function(p) {
      return Auth.isMainExec(user) || p.dept_id === user.dept_id || p.owner_id === user.person_id;
    }).slice(-10).reverse();

    return {
      selected_date: dateStr,
      today_date: today,
      week_id: weekId,
      week_start: wStart,
      week_end: wEnd,
      daily_available_min: dailyAvail,
      daily_planned_min: plannedDayMin,
      daily_remaining_min: dailyAvail - plannedDayMin,
      daily_blocks: blocks,
      day_meetings: dayMeetings,
      weekly_available_min: weekRec ? (parseInt(weekRec.available_minutes, 10) || weeklyAvail) : weeklyAvail,
      weekly_planned_min: weekPlannedMin,
      weekly_tasks_total: weekTasks.length,
      weekly_tasks_done: weekDoneCount,
      weekly_top3: top3,
      weekly_review_score: weekRec ? (weekRec.review_score || '') : '',
      weekly_lessons_am: weekRec ? (weekRec.lessons_am || '') : '',
      weekly_status: weekRec ? (weekRec.status || 'ACTIVE') : 'NEW',
      rollover_eligible_count: rolloverEligible,
      plans: plans
    };
  },

  /**
   * ሕግ-ተኮር የአማርኛ ዕቅድ ማብራሪያ ረዳት (Rule-Based Clarifier — ምንም ሳይጽፍ ሐሳብ ብቻ ይመልሳል!)
   */
  clarifyPlan: function(user, payload) {
    const rawText = String(payload.raw_text || '').trim();
    if (rawText.length < 4) {
      throw new Error('እባክዎ ዕቅድዎን በአጭር አማርኛ ይጻፉ (ለምሳሌ፦ «ለ1ኛ ዓመት ስልጠና ማዘጋጀት»።)');
    }

    const startDate = String(payload.start_date || todayStr_()).slice(0, 10);
    const dueDate = String(payload.due_date || addDaysStr_(startDate, 5)).slice(0, 10);
    const horizon = payload.horizon || 'WEEKLY';

    // 1. ክፍልና የሥራ ዓይነት መለየት (በአማርኛ ቁልፍ ቃላት — የንስሓ/ምክክር/መረጃ ድንበር እየተጠበቀ)
    const rules = [
      {
        type: 'CONFESSION_LIFE_DAY',
        keywords: ['ንስሐ', 'ንስሓ', 'ሕይወት ቀን', 'ቁርባን', 'ካህናት', 'ንስሀ'],
        dept_id: 'DEP-04',
        outcome: 'የንስሓ አባቶችና የልጆች መርሐ ግብር በሥርዓትና ምስጢራዊነቱ ተጠብቆ በስኬት ተከናውኗል።',
        steps: [
          { title: 'ከንስሓ አባቶችና ተወካዮች ጋር ቀንና ቦታ ማረጋገጥ', min: 30, prio: 'P1', role: 'SUB_HEAD' },
          { title: 'ለአባላት ዲጂታል ቅስቀሳና የቦታ ዝግጅት ማስተባበር', min: 40, prio: 'P1', role: 'SUB_SECRETARY' },
          { title: 'መርሐ ግብሩን መከታተልና አጠቃላይ ቁጥራዊ ሪፖርት መቀበል (ምስጢር ሳይገለጽ)', min: 45, prio: 'P2', role: 'CHAIR' }
        ]
      },
      {
        type: 'TRAINING_TUTORIAL',
        keywords: ['ስልጠና', 'ሥልጠና', 'አሰልጣኝ', 'ቲቶሪያል', 'ተተኪ', 'ደረጃ', 'አቅም', 'ጊዜ አጠቃቀም'],
        dept_id: 'DEP-05',
        outcome: 'ሠልጣኞች ተገኝተው ስልጠናው በተያዘለት ሰዓትና ጥራት ተሰጥቶ አቴንዳንስ ተመዝግቧል።',
        steps: [
          { title: 'ርዕስ፣ አሰልጣኝ እና የአዳራሽ ቦታ ከ7 ቀን ቀድሞ ማረጋገጥ', min: 35, prio: 'P1', role: 'SUB_HEAD' },
          { title: 'በቴሌግራም ቦትና በብሎክ ተወካዮች ቅስቀሳ ማድረግ', min: 25, prio: 'P1', role: 'SUB_DEPUTY' },
          { title: 'የስልጠና አቴንዳንስና የግምገማ ሪፖርት ማደራጀት', min: 30, prio: 'P2', role: 'SUB_SECRETARY' }
        ]
      },
      {
        type: 'APOLOGETICS',
        keywords: ['ዕቅበተ', 'እቅበተ', 'አስተምህሮ', 'ፕሮቴስታንት', 'መምህራን', 'ሃይማኖት', 'መረጃ ማጣራት'],
        dept_id: 'DEP-03',
        outcome: 'የዕቅበተ እምነት ጉዳዮች በተጣራ መረጃና በመምህራን ምደባ ምስጢራዊነታቸው ተጠብቆ ተፈተዋል።',
        steps: [
          { title: 'የመረጃ ማጣራትና የአስቸኳይነት ደረጃ መለየት (ምስጢራዊ)', min: 30, prio: 'P0', role: 'SUB_HEAD' },
          { title: 'መምህር/አማካሪ መመደብና የውይይት ጊዜ ማመቻቸት', min: 30, prio: 'P1', role: 'SUB_DEPUTY' },
          { title: 'የተፈቱና በሂደት ያሉ ኬዞችን ቁጥራዊ ሪፖርት ብቻ መያዝ', min: 20, prio: 'P2', role: 'SUB_SECRETARY' }
        ]
      },
      {
        type: 'COUNSELING',
        keywords: ['ምክክር', 'ጉባኤ አንስት', 'ጉባኤ አዳም', 'ምክረ አበው', 'ሥነ ልቦና', 'ስነ ልቦና'],
        dept_id: 'DEP-02',
        outcome: 'የምክክር አገልግሎቱ/መርሐ ግብሩ በጥንቃቄና በምስጢራዊነት ተከናውኖ አባላት ተበረታተዋል።',
        steps: [
          { title: 'የመርሐ ግብር/ምክክር አዘጋጆችና የቦታ ዝግጅት ማረጋገጥ', min: 30, prio: 'P1', role: 'SUB_HEAD' },
          { title: 'ሳምንታዊ ጽሑፍ/ማስታወቂያ ማዘጋጀትና ማሰራጨት', min: 35, prio: 'P2', role: 'SUB_DEPUTY' },
          { title: 'የተሳትፎና አፈጻጸም ማጠቃለያ ሪፖርት ማቅረብ (ምስጢር ሳይጻፍ)', min: 20, prio: 'P2', role: 'SUB_SECRETARY' }
        ]
      },
      {
        type: 'FOLLOWUP_CARE',
        keywords: ['ክትትል', 'ብሎክ', 'ዶርም', 'ጉብሬ', 'ኖላዊ', 'ታማሚ', 'ጸሎት', 'እንክብካቤ', 'ሽኝት'],
        dept_id: 'DEP-01',
        outcome: 'በብሎክ፣ ዲፓርትመንትና ጉብሬ ያሉ አባላት አስተዳደራዊ ክትትል ተደርጎላቸው ድጋፍ የሚሹት ተለይተዋል።',
        steps: [
          { title: 'የብሎክ/ዲፓርትመንት ተወካዮችን ዝግጁነትና የ«ኖላዊ» መረጃ መፈተሽ', min: 30, prio: 'P1', role: 'SUB_HEAD' },
          { title: 'የመስክ/ዶርም ክትትል ማካሄድና ድጋፍ የሚሹትን በምስጢር ትኬት ማስተላለፍ', min: 45, prio: 'P1', role: 'SUB_DEPUTY' },
          { title: 'የክትትል ውጤቱን አጠቃሎ ለዋና ጸሐፊ ማስገባት', min: 25, prio: 'P2', role: 'SUB_SECRETARY' }
        ]
      },
      {
        type: 'DATA_INFO',
        keywords: ['መረጃ', 'ምዝገባ', 'ፖርታል', 'ቦት', 'ዳታ', 'ዝርዝር', 'ዲጂታል', 'SMS', 'ኤስኤምኤስ'],
        dept_id: 'DEP-06',
        outcome: 'የአባላት ዳታቤዝና ዲጂታል መረጃ ቋት በትክክለኛነት ተዘምኖ ለውሳኔ ዝግጁ ሆኗል።',
        steps: [
          { title: 'ያልተሟሉ የአባላት መረጃዎችን መለየትና ማጣራት', min: 35, prio: 'P1', role: 'SUB_HEAD' },
          { title: 'ፖርታልና የቴሌግራም ቦት መረጃን ማዘመንና ባካፕ መያዝ', min: 40, prio: 'P1', role: 'SUB_DEPUTY' },
          { title: 'የተጠቃለለ የቁጥር ሪፖርት (ስታቲስቲክስ) ማቅረብ', min: 20, prio: 'P2', role: 'SUB_SECRETARY' }
        ]
      },
      {
        type: 'MEETING_REPORT',
        keywords: ['ስብሰባ', 'ሪፖርት', 'አጀንዳ', 'ቃለ ጉባኤ', 'ግምገማ', 'ዕቅድ', 'ምደባ', 'ውሳኔ'],
        dept_id: 'MAIN',
        outcome: 'ስብሰባው/ሪፖርቱ በግልጽ አጀንዳ ተመርቶ ባለቤትና ቀነ-ገደብ ያላቸው ውሳኔዎች ጸድቀዋል።',
        steps: [
          { title: 'ከ6ቱ ንዑሳን ክፍላት ሪፖርት መሰብሰብና አጀንዳ መቅረጽ', min: 30, prio: 'P1', role: 'SECRETARY' },
          { title: 'ስብሰባውን/ግምገማውን ማካሄድና ዋና ውሳኔዎችን ማጽደቅ', min: 60, prio: 'P1', role: 'CHAIR' },
          { title: 'ቃለ ጉባኤ መጻፍና ውሳኔዎችን ወደ ተግባራት መቀየር', min: 25, prio: 'P2', role: 'SECRETARY' }
        ]
      }
    ];

    const lower = rawText.toLowerCase();
    let matched = null;
    for (let i = 0; i < rules.length; i++) {
      const hit = rules[i].keywords.some(function(kw) { return lower.indexOf(kw.toLowerCase()) !== -1; });
      if (hit) { matched = rules[i]; break; }
    }

    if (!matched) {
      matched = {
        type: 'GENERAL',
        dept_id: payload.dept_id || (Auth.isMainExec(user) ? 'MAIN' : user.dept_id),
        outcome: '«' + rawText + '» በተያዘለት ጊዜና ጥራት ተከናውኖ ውጤቱ ተረጋግጧል።',
        steps: [
          { title: 'ዝርዝር ዝግጅትና ኃላፊዎችን ማሳወቅ — ' + rawText.slice(0, 35), min: 30, prio: 'P1', role: 'CHAIR' },
          { title: 'ዋናውን ተግባር መፈጸም — ' + rawText.slice(0, 35), min: 45, prio: 'P1', role: 'SUB_HEAD' },
          { title: 'አፈጻጸሙን መገምገምና ሪፖርት መመዝገብ', min: 20, prio: 'P2', role: 'SECRETARY' }
        ]
      };
    }

    const deptId = (payload.dept_id && payload.dept_id !== 'AUTO')
      ? payload.dept_id
      : (Auth.isMainExec(user) ? matched.dept_id : user.dept_id);

    const depts = Db.getAll(APP_CONFIG.SHEETS.DEPARTMENTS);
    const deptObj = depts.find(function(d) { return d.dept_id === deptId; });
    const people = Db.getAll(APP_CONFIG.SHEETS.PEOPLE).map(Auth.sanitizePerson);

    // ተጠያቂ ሰው መምረጥ (በክፍሉና በሚናው መሠረት)
    function pickOwner(prefRole) {
      let found = null;
      if (deptId !== 'MAIN') {
        found = people.find(function(p) { return p.is_active && p.dept_id === deptId && p.system_role === prefRole; }) ||
                people.find(function(p) { return p.is_active && p.dept_id === deptId; });
      }
      if (!found) {
        found = people.find(function(p) { return p.is_active && p.system_role === prefRole; });
      }
      return found ? { id: found.person_id, name: found.full_name } : { id: user.person_id, name: user.full_name };
    }

    // የአስቸኳይነት ቃላት ፍተሻ
    const isUrgent = /አስቸኳይ|ዛሬ|በአፋጣኝ|ነገ/.test(rawText);

    // 2. ንዑስ ተግባራትን መገንባት + ከነባር ሰሌዳ ጋር ግጭት ሳይኖር ጊዜ መመደብ
    const subtasks = [];
    const conflicts = [];
    const tempByDate = {};
    let totalEst = 0;

    matched.steps.forEach(function(st, idx) {
      const owner = pickOwner(st.role);
      const prio = (isUrgent && idx === 0) ? 'P0' : st.prio;
      totalEst += st.min;

      // ቀንና ነጻ የሰዓት ክፍተት መፈለግ (ከstartDate ጀምሮ ሳይጋጭ)
      let scheduledDate = addDaysStr_(startDate, idx);
      if (scheduledDate > dueDate) scheduledDate = dueDate;

      let slot = null;
      let triedDate = scheduledDate;
      for (let attempt = 0; attempt < 7; attempt++) {
        triedDate = addDaysStr_(scheduledDate, attempt);
        const extra = tempByDate[triedDate] || [];
        slot = Planner._findFreeSlot(triedDate, st.min, 8 * 60 + 30, extra);
        if (slot) {
          if (attempt > 0) {
            conflicts.push('«' + st.title + '» በ' + scheduledDate + ' ነጻ ቦታ ስለተያዘ ወደ ' + triedDate + ' ተጠቁሟል።');
          }
          if (!tempByDate[triedDate]) tempByDate[triedDate] = [];
          tempByDate[triedDate].push({
            start_min: slot.start_min,
            end_min: slot.end_min,
            is_fixed: false
          });
          scheduledDate = triedDate;
          break;
        }
      }

      subtasks.push({
        step_no: idx + 1,
        title_am: st.title,
        est_minutes: st.min,
        priority: prio,
        depends_on_step: idx > 0 ? idx : null,
        owner_id: owner.id,
        owner_name: owner.name,
        suggested_date: scheduledDate,
        start_time: slot ? Planner._toHHMM(slot.start_min) : '16:00',
        end_time: slot ? Planner._toHHMM(slot.end_min) : Planner._toHHMM(16 * 60 + st.min)
      });
    });

    // 3. ከቀኑ/ሳምንቱ ነጻ ጊዜ ጋር ንጽጽር
    const overview = this.getOverview(user, startDate);
    if (overview.daily_planned_min + (subtasks[0] ? subtasks[0].est_minutes : 0) > overview.daily_available_min) {
      conflicts.push('በ' + startDate + ' ያለዎት ነጻ ጊዜ (' + overview.daily_available_min + ' ደቂቃ) ሊሞላ ይችላል፤ የመጀመሪያውን ተግባር ሰዓት ያረጋግጡ።');
    }

    return {
      title_am: rawText,
      expected_outcome: matched.outcome,
      horizon: horizon,
      dept_id: deptId,
      dept_name: deptObj ? deptObj.name_am : 'ዋና ጽ/ቤት',
      start_date: startDate,
      due_date: dueDate,
      total_est_minutes: totalEst,
      subtasks: subtasks,
      conflicts: conflicts,
      requires_approval: true
    };
  },

  /**
   * ተጠቃሚው ካጸደቀ በኋላ ብቻ ወደ PLANS፣ TASKS እና DAILY_PLAN ይጽፋል።
   */
  approvePlan: function(user, proposal) {
    const title = String(proposal.title_am || '').trim();
    const subtasks = Array.isArray(proposal.subtasks) ? proposal.subtasks : [];
    if (!title || subtasks.length === 0) {
      throw new Error('የሚጸድቅ ዕቅድና ንዑስ ተግባራት አልተገኙም።');
    }

    const deptId = Auth.isMainExec(user) ? (proposal.dept_id || 'MAIN') : user.dept_id;
    const plan = Db.append(APP_CONFIG.SHEETS.PLANS, {
      plan_id: Db.nextId('PLN', APP_CONFIG.SHEETS.PLANS, 'plan_id', 3),
      title_am: title,
      expected_outcome: String(proposal.expected_outcome || '').trim(),
      horizon: proposal.horizon || 'WEEKLY',
      dept_id: deptId,
      owner_id: user.person_id,
      start_date: proposal.start_date || todayStr_(),
      due_date: proposal.due_date || addDaysStr_(todayStr_(), 5),
      est_minutes: parseInt(proposal.total_est_minutes || '90', 10) || 90,
      status: 'APPROVED',
      approved_by: user.person_id,
      created_at: nowIso_()
    });

    const createdTasks = [];
    const createdBlocks = [];
    let prevTaskId = '';

    subtasks.forEach(function(st) {
      const due = String(st.suggested_date || proposal.due_date || todayStr_()).slice(0, 10);
      const min = Math.max(10, parseInt(st.est_minutes || '30', 10) || 30);
      const t = Db.append(APP_CONFIG.SHEETS.TASKS, {
        task_id: Db.nextId('TSK', APP_CONFIG.SHEETS.TASKS, 'task_id', 4),
        plan_id: plan.plan_id,
        dept_id: deptId,
        title_am: String(st.title_am || title).trim(),
        owner_id: st.owner_id || user.person_id,
        priority: ['P0', 'P1', 'P2', 'P3'].indexOf(st.priority) !== -1 ? st.priority : 'P1',
        due_date: due,
        est_minutes: min,
        depends_on_id: st.depends_on_step ? prevTaskId : '',
        status: 'OPEN',
        is_fixed: false,
        created_by: user.person_id,
        created_at: nowIso_(),
        completed_at: ''
      });
      prevTaskId = t.task_id;
      createdTasks.push(t);

      // ለሰብሳቢው (ወይም በራሱ ባለቤትነት ለተያዘ) ዕለታዊ ሰሌዳ ላይ Time-Block መፍጠር (ሳይጋጭ)
      if (proposal.add_to_daily_blocks !== false && st.start_time && st.end_time) {
        const sMin = Planner._toMin(st.start_time);
        const eMin = Planner._toMin(st.end_time);
        if (sMin !== null && eMin !== null && eMin > sMin) {
          const occupied = Planner._getOccupiedIntervals(due);
          const hasConflict = occupied.some(function(iv) {
            return Planner._overlaps(sMin, eMin, iv.start_min, iv.end_min);
          });
          let finalStart = st.start_time;
          let finalEnd = st.end_time;
          if (hasConflict) {
            const alt = Planner._findFreeSlot(due, min, sMin);
            if (alt) {
              finalStart = Planner._toHHMM(alt.start_min);
              finalEnd = Planner._toHHMM(alt.end_min);
            } else {
              return; // ቋሚ ቀጠሮ ሳይነካ ዝለል
            }
          }
          const blk = Db.append(APP_CONFIG.SHEETS.DAILY_PLAN, {
            block_id: Db.nextId('DLP', APP_CONFIG.SHEETS.DAILY_PLAN, 'block_id', 4),
            date: due,
            start_time: finalStart,
            end_time: finalEnd,
            duration_min: min,
            task_id: t.task_id,
            title_am: t.title_am,
            is_fixed: false,
            status: 'PLANNED',
            review_note: ''
          });
          createdBlocks.push(blk);
        }
      }
    });

    Audit.log(user, 'PLAN_APPROVED', 'PLANS', plan.plan_id, title + ' (' + createdTasks.length + ' ተግባራት)');
    return { plan: plan, tasks: createdTasks, blocks: createdBlocks };
  },

  /**
   * ዕለታዊ Time-Block መጨመሪያ — ከቋሚ ቀጠሮና ነባር ብሎክ ጋር ግጭትን በጥብቅ ይፈትሻል!
   */
  addDailyBlock: function(user, payload) {
    const dateStr = String(payload.date || todayStr_()).slice(0, 10);
    const title = String(payload.title_am || '').trim();
    const sMin = this._toMin(payload.start_time);
    const eMin = this._toMin(payload.end_time);
    const isFixed = payload.is_fixed === true || String(payload.is_fixed) === 'true';

    if (!title) throw new Error('የጊዜ ብሎኩን ርዕስ ያስገቡ።');
    if (sMin === null || eMin === null || eMin <= sMin) {
      throw new Error('የመጀመሪያና የመጨረሻ ሰዓት ትክክል አይደለም (መጨረሻው ከመጀመሪያው መብለጥ አለበት)።');
    }

    const dur = eMin - sMin;
    const occupied = this._getOccupiedIntervals(dateStr);
    const clash = occupied.find(function(iv) {
      return Planner._overlaps(sMin, eMin, iv.start_min, iv.end_min);
    });

    if (clash) {
      const alt = this._findFreeSlot(dateStr, dur, sMin);
      const hint = alt
        ? ' ቀጣይ ነጻ ሰዓት፦ ' + this._toHHMM(alt.start_min) + ' - ' + this._toHHMM(alt.end_min) + '።'
        : ' በዚህ ቀን ሌላ ነጻ ሰዓት አልተገኘም።';
      const fixedTag = clash.is_fixed ? ' (ቋሚ ቀጠሮ)' : '';
      throw new Error('የሰዓት ግጭት! ከ«' + clash.title_am + '»' + fixedTag + ' (' +
        this._toHHMM(clash.start_min) + '-' + this._toHHMM(clash.end_min) + ') ጋር ይጋጫል።' + hint);
    }

    const blk = Db.append(APP_CONFIG.SHEETS.DAILY_PLAN, {
      block_id: Db.nextId('DLP', APP_CONFIG.SHEETS.DAILY_PLAN, 'block_id', 4),
      date: dateStr,
      start_time: this._toHHMM(sMin),
      end_time: this._toHHMM(eMin),
      duration_min: dur,
      task_id: payload.task_id || '',
      title_am: title,
      is_fixed: isFixed,
      status: 'PLANNED',
      review_note: ''
    });

    Audit.log(user, 'DAILY_BLOCK_ADD', 'DAILY_PLAN', blk.block_id, dateStr + ' ' + blk.start_time + '-' + blk.end_time);
    return blk;
  },

  updateDailyBlock: function(user, blockId, status, reviewNote) {
    const allowed = ['PLANNED', 'DONE', 'SKIPPED'];
    if (status && allowed.indexOf(status) === -1) throw new Error('ልክ ያልሆነ ሁኔታ።');
    const patch = {};
    if (status) patch.status = status;
    if (reviewNote !== undefined) patch.review_note = String(reviewNote || '').trim();
    const updated = Db.updateById(APP_CONFIG.SHEETS.DAILY_PLAN, 'block_id', blockId, patch);
    if (status === 'DONE' && updated.task_id) {
      try {
        Db.updateById(APP_CONFIG.SHEETS.TASKS, 'task_id', updated.task_id, {
          status: 'DONE',
          completed_at: nowIso_()
        });
      } catch (e) {}
    }
    return updated;
  },

  /**
   * 1-ንካ የማታ ማሸጋገሪያ (Evening Rollover) — ቋሚ ቀጠሮ ሳይነካ ያላለቁትን ወደ ነገ ያሸጋግራል።
   */
  eveningRollover: function(user) {
    const today = todayStr_();
    const tomorrow = tomorrowStr_();
    const allTasks = Db.getAll(APP_CONFIG.SHEETS.TASKS, true);
    let moved = 0;

    allTasks.forEach(function(t) {
      const canTouch = Auth.isMainExec(user) || t.dept_id === user.dept_id || t.owner_id === user.person_id;
      const fixed = t.is_fixed === true || String(t.is_fixed).toUpperCase() === 'TRUE';
      const due = String(t.due_date || '').slice(0, 10);
      if (canTouch && !fixed && t.status !== 'DONE' && due && due <= today) {
        Db.updateById(APP_CONFIG.SHEETS.TASKS, 'task_id', t.task_id, { due_date: tomorrow });
        moved++;
      }
    });

    Audit.log(user, 'EVENING_ROLLOVER', 'TASKS', today, moved + ' ያላለቁ ተግባራት ወደ ' + tomorrow + ' ተሸጋግረዋል');
    return { moved_count: moved, target_date: tomorrow };
  },

  /**
   * ሳምንታዊ ፕላንና ግምገማ (WEEKLY_PLAN) መመዝገቢያ/ማዘመኛ
   */
  saveWeeklyPlan: function(user, payload) {
    const weekId = currentWeekLabel_();
    const wStart = weekStartStr_(todayStr_());
    const top3 = [
      String(payload.p1 || '').trim(),
      String(payload.p2 || '').trim(),
      String(payload.p3 || '').trim()
    ];
    const availMin = Math.max(60, parseInt(payload.available_minutes || '1080', 10) || 1080);
    const score = payload.review_score !== undefined && payload.review_score !== ''
      ? Math.max(1, Math.min(10, parseInt(payload.review_score, 10) || 0))
      : '';
    const lessons = String(payload.lessons_am || '').trim();
    const overview = this.getOverview(user, todayStr_());

    const existing = Db.getAll(APP_CONFIG.SHEETS.WEEKLY_PLAN, true).find(function(w) {
      return w.week_id === weekId;
    });

    const record = {
      week_id: weekId,
      week_start: wStart,
      top3_priorities_json: JSON.stringify(top3),
      available_minutes: availMin,
      planned_minutes: overview.weekly_planned_min,
      review_score: score,
      lessons_am: lessons,
      status: score ? 'REVIEWED' : 'ACTIVE'
    };

    const saved = existing
      ? Db.updateById(APP_CONFIG.SHEETS.WEEKLY_PLAN, 'week_id', weekId, record)
      : Db.append(APP_CONFIG.SHEETS.WEEKLY_PLAN, record);

    Audit.log(user, 'WEEKLY_PLAN_SAVE', 'WEEKLY_PLAN', weekId, 'Score=' + (score || '-'));
    return saved;
  }
};
