/**
 * 11_MasterPlanSeed.gs — v3.0 (ትክክለኛው የ2019 ዓ.ም ዕቅድ — ቅጽ 2 & ቅጽ 8)
 * 3 የተተገበሩ ማስተካከያዎች፦
 * 1. መረጃ ማደራጃ (DEP-05)፦ ፎቶ/ቪዲዮ እና ዐውደ ርዕይ ተወግዷል።
 * 2. የቤተሰብ ኅብረት መዋቅር (14 ንስሐ አባቶች / 200+ ቤተሰቦች / 2,474 አባላት)፦ በንስሐ አባት (DEP-03) ሥር ገብቷል።
 * 3. አጽራረ ቤ/ክ እና 6 የኬዝ ዓይነቶች፦ በ6ኛ ንዑስ ክፍል (ዕቅበተ እምነት — DEP-06) ሥር ገብቷል።
 */

const Plans = {
  list: function(user) {
    const all = Db.getAll(APP_CONFIG.SHEETS.PLANS);
    return Auth.isMainExec(user)
      ? all
      : all.filter(function(p) {
          return p.dept_id === user.dept_id || p.owner_id === user.person_id;
        });
  },

  create: function(user, payload) {
    const title = String(payload.title_am || '').trim();
    if (title.length < 3) throw new Error('እባክዎ የዕቅዱን ርዕስ በግልጽ ያስገቡ።');

    const deptId = Auth.isMainExec(user) ? (payload.dept_id || 'MAIN') : user.dept_id;
    const startDate = String(payload.start_date || todayStr_()).slice(0, 10);
    const dueDate = String(payload.due_date || addDaysStr_(startDate, 45)).slice(0, 10);
    const horizon = ['DAILY', 'WEEKLY', 'MONTHLY', 'QUARTERLY', 'ANNUAL'].indexOf(payload.horizon) !== -1
      ? payload.horizon : 'ANNUAL';

    const plan = Db.append(APP_CONFIG.SHEETS.PLANS, {
      plan_id: Db.nextId('PLN', APP_CONFIG.SHEETS.PLANS, 'plan_id', 3),
      title_am: title,
      expected_outcome: String(payload.expected_outcome || '').trim() || 'በተያዘለት ጊዜና ጥራት መፈጸም።',
      horizon: horizon,
      dept_id: deptId,
      owner_id: payload.owner_id || user.person_id,
      start_date: startDate,
      due_date: dueDate,
      est_minutes: Math.max(30, parseInt(payload.est_minutes || '180', 10) || 180),
      status: 'APPROVED',
      approved_by: user.person_id,
      created_at: nowIso_()
    });

    Audit.log(user, 'PLAN_CREATE', 'PLANS', plan.plan_id, deptId + ' | ' + title);
    return plan;
  },

  update: function(user, payload) {
    const planId = String(payload.plan_id || '').trim();
    if (!planId) throw new Error('የዕቅዱ መለያ አልተሰጠም።');
    const existing = Db.getAll(APP_CONFIG.SHEETS.PLANS, true).find(function(p) { return p.plan_id === planId; });
    if (!existing) throw new Error('ዕቅዱ አልተገኘም።');
    if (!Auth.isMainExec(user) && existing.dept_id !== user.dept_id && existing.owner_id !== user.person_id) {
      throw new Error('ይህን ዕቅድ ለማስተካከል ፈቃድ የለዎትም።');
    }

    const patch = {};
    if (payload.title_am !== undefined) {
      const t = String(payload.title_am).trim();
      if (t.length < 2) throw new Error('የዕቅዱ ርዕስ ባዶ ሊሆን አይችልም።');
      patch.title_am = t;
    }
    if (payload.expected_outcome !== undefined) patch.expected_outcome = String(payload.expected_outcome).trim();
    if (payload.dept_id !== undefined && Auth.isMainExec(user)) patch.dept_id = String(payload.dept_id).trim();
    if (payload.horizon !== undefined) patch.horizon = String(payload.horizon).trim();
    if (payload.start_date !== undefined) patch.start_date = String(payload.start_date).slice(0, 10);
    if (payload.due_date !== undefined) patch.due_date = String(payload.due_date).slice(0, 10);
    if (payload.status !== undefined && ['APPROVED', 'IN_PROGRESS', 'COMPLETED', 'PAUSED'].indexOf(payload.status) !== -1) {
      patch.status = payload.status;
    }

    const updated = Db.updateById(APP_CONFIG.SHEETS.PLANS, 'plan_id', planId, patch);
    Audit.log(user, 'PLAN_EDIT', 'PLANS', planId, patch.title_am || existing.title_am);
    return updated;
  },

  updateStatus: function(user, planId, status) {
    return this.update(user, { plan_id: planId, status: status });
  },

  remove: function(user, planId) {
    const existing = Db.getAll(APP_CONFIG.SHEETS.PLANS, true).find(function(p) { return p.plan_id === planId; });
    if (!existing) throw new Error('ዕቅዱ አልተገኘም።');
    if (!Auth.isMainExec(user) && existing.dept_id !== user.dept_id) {
      throw new Error('ይህን ዕቅድ ለማጥፋት ፈቃድ የለዎትም።');
    }
    Db.deleteById(APP_CONFIG.SHEETS.PLANS, 'plan_id', planId);
    Audit.log(user, 'PLAN_DELETE', 'PLANS', planId, existing.title_am);
    return { deleted: true, plan_id: planId };
  }
};

const MasterPlanSeed = {
  syncDepartments: function() {
    const existing = Db.getAll(APP_CONFIG.SHEETS.DEPARTMENTS, true);
    const byId = {};
    existing.forEach(function(d) { byId[d.dept_id] = d; });

    APP_CONFIG.DEPARTMENTS_SEED.forEach(function(seed) {
      if (byId[seed.dept_id]) {
        Db.updateById(APP_CONFIG.SHEETS.DEPARTMENTS, 'dept_id', seed.dept_id, {
          name_am: seed.name_am,
          mandate_scope: seed.mandate_scope,
          privacy_rule: seed.privacy_rule,
          status: 'ACTIVE'
        });
      } else {
        Db.append(APP_CONFIG.SHEETS.DEPARTMENTS, seed);
      }
    });
  },

  seed: function(user, replaceOld) {
    if (user && user.system_role !== APP_CONFIG.ROLES.CHAIR) {
      throw new Error('ዋና ዕቅድን በጅምላ መጫን የሚችለው ዋና ሰብሳቢው ብቻ ነው።');
    }
    const actorId = user ? user.person_id : 'PER-0001';
    const today = todayStr_();

    this.syncDepartments();

    if (replaceOld) {
      const ss = getSpreadsheet_();
      [APP_CONFIG.SHEETS.PLANS, APP_CONFIG.SHEETS.TASKS].forEach(function(shName) {
        const sh = ss.getSheetByName(shName);
        if (sh && sh.getLastRow() > 1) {
          sh.deleteRows(2, sh.getLastRow() - 1);
          Db.invalidate(shName);
        }
      });
    }

    const existingPlans = Db.getAll(APP_CONFIG.SHEETS.PLANS, true);
    const existingTasks = Db.getAll(APP_CONFIG.SHEETS.TASKS, true);
    const planTitleMap = {};
    existingPlans.forEach(function(p) { planTitleMap[String(p.title_am).trim()] = p.plan_id; });
    const taskTitleSet = {};
    existingTasks.forEach(function(t) { taskTitleSet[String(t.title_am).trim()] = true; });

    const blueprint = [
      {
        dept_id: 'MAIN',
        horizon: 'ANNUAL',
        title_am: 'ዋና ጽ/ቤት — የ6ቱ ንዑሳን ቅንጅት፣ ስብሰባዎች፣ ቅበላና ዕውቅና (80% + 20%)',
        expected_outcome: '6ቱም ንዑሳን ክፍላት ተቀናጅተው መደበኛ/አስቸኳይ ስብሰባዎች፣ የ1ኛ ዓመት ቅበላ፣ ወደ ክፍላት ምደባ፣ 5 የአዳር መርሐ ግብርና የበረቱ ተማሪዎች ዕውቅና 100% ይፈጸማሉ።',
        start_offset: -60, due_offset: 120, est_minutes: 420,
        tasks: [
          { title: '[80-2.1] የግቢ ጉባኤያት ማደራጃ፣ አቅም ማጎልበቻና ክትትል መመሪያን ለንዑሳን አባላት ማስገንዘብ (ክብደት 2%)', prio: 'P1', due_offset: -10, min: 45, status: 'DONE', fixed: false },
          { title: '[80-7.1/7.2] የአዳዲስ ተማሪዎች አቀባበል ግብረ ኃይል፣ ንድፈ ሀሳብና Welcome Program (1ኛ ዓመት + ሬሜዲያል)', prio: 'P0', due_offset: -15, min: 60, status: 'DONE', fixed: false },
          { title: '[20-1.2] የአዳርና የትውውቅ መርሐ ግብር — 5 ዙር (2 ዙር በ1ኛ ሩብ ተካሂዷል፤ 3 ዙር ቀሪ)', prio: 'P1', due_offset: 30, min: 90, status: 'IN_PROGRESS', fixed: false },
          { title: '[80-2.7 / 20-1.1] ሳምንታዊ የ6ቱ ንዑሳን ሰብሳቢዎች ስብሰባ፣ ሪፖርት (3 ሩብ) እና የ2020 ዕቅድ (14 ስብሰባ በ1ኛ ሩብ)', prio: 'P0', due_offset: 3, min: 60, status: 'IN_PROGRESS', fixed: true },
          { title: '[80-5.4] አባላት በሁሉም አገልግሎት ክፍላት እንደ ፍላጎታቸው ገብተው የሚያገለግሉበትን ምደባ መፍጠር (2ኛ ሩብ ከ1ኛ ዓመት ጋር)', prio: 'P0', due_offset: 7, min: 60, status: 'OPEN', fixed: false },
          { title: '[80-5.8] ከት/ት ክፍልና ከሚመለከታቸው ክፍላት ጋር በወር አንድ ጊዜ የአንድነት መርሐ ግብር ማዘጋጀት', prio: 'P1', due_offset: 14, min: 45, status: 'IN_PROGRESS', fixed: false },
          { title: '[20-1.3] በአስኳላ ትምህርትና በመንፈሳዊ ሕይወታቸው ለበረቱ ተማሪዎች ዕውቅናና ማበረታቻ መስጠት (3ኛ ሩብ — 1,000 ብር)', prio: 'P2', due_offset: 90, min: 60, status: 'OPEN', fixed: false }
        ]
      },
      {
        dept_id: 'DEP-01',
        horizon: 'ANNUAL',
        title_am: '1. እንክብካቤና ክትትል — 16 ዶርም ብሎኮች፣ «ኖላዊ» አፕ፣ ጉብሬ እና የ7 ዕለታት ጸሎት',
        expected_outcome: 'በሁሉም የወንድና የሴት ዶርም ብሎኮች፣ ዲፓርትመንትና ጉብሬ በ«ኖላዊ» አፕ ንቁ ክትትል ይደረጋል፤ የ7 ዕለታት ዲያቆናት ጸሎት ኮሚቴ ይሠራል፤ የጉባኤ አዳም/አንስት የብሎክ ጥምረት ይጠናከራል።',
        start_offset: -45, due_offset: 120, est_minutes: 380,
        tasks: [
          { title: '[20-3.1] የተጠናቀቀውን «ኖላዊ» አፕ ሥራ አስጀምሮ በሁሉም ዶርም ብሎኮች፣ ዲፓርትመንትና ጉብሬ ክትትልና ለምክክር ቅብብሎሽ ማካሄድ', prio: 'P0', due_offset: 5, min: 60, status: 'IN_PROGRESS', fixed: false },
          { title: '[20-3.2] በመንፈሰ ርኩስ ለሚታመሙ አባላት የ7ቱም ዕለታት ቋሚ የዲያቆናትና አስተባባሪ ጸሎት ምደባ ማጠናቀቅ (2ኛ ሩብ)', prio: 'P0', due_offset: 6, min: 45, status: 'IN_PROGRESS', fixed: false },
          { title: '[80-5.3] ወደ ግቢ ጉባኤ ለማይመጡ ተማሪዎች ቢያንስ 2 ፕሮጀክቶች (የብሎክ ጥምረት፣ ጉባኤ አዳም/አንስት ሎጂስቲክስና 1ለ5 ቲም)', prio: 'P1', due_offset: 10, min: 50, status: 'IN_PROGRESS', fixed: false },
          { title: '[ፕሮጀክት] የጉባኤ አዳምና ጉባኤ አንስት የትንንሽ ዶርሞችና ብሎኮች ጥምረት፣ የእሑድ አብሮ ቅዳሴና የቅዳሜ ወክ/ስፖርት ማስተባበር', prio: 'P1', due_offset: 8, min: 45, status: 'OPEN', fixed: false },
          { title: '[80-3.4] ድኅረ ግቢ ስላሉ ሁኔታዎች ልምድ ካላቸው የማዕከሉ አባላት ጋር የልምድ ልውውጥ መርሐ ግብር ማዘጋጀት (2ኛ ሩብ)', prio: 'P2', due_offset: 35, min: 45, status: 'OPEN', fixed: false },
          { title: '[80-3.1] በምረቃ መጽሔት ላይ የሚወጡ 307 ተመራቂዎችን (GC) በመስፈርቱ ገምግሞ በሥራ አስፈጻሚ ማጸደቅ (3ኛ ሩብ)', prio: 'P2', due_offset: 90, min: 60, status: 'OPEN', fixed: false }
        ]
      },
      {
        dept_id: 'DEP-02',
        horizon: 'ANNUAL',
        title_am: '2. ምክክር አገልግሎት — ባለ 3 ደረጃ ኬዝ አፈታት፣ ጉባኤ አዳም፣ ምክረ አበውና ቲቶሪያል',
        expected_outcome: '50 የምክክር ኬዞች በምስጢራዊነት ይፈታሉ፤ 3 የምክረ አበው እና 4 ዙር ጉባኤ አዳም (ከውጭ አርአያ እንግዶች ጋር) ይካሄዳሉ፤ የ1ኛ ዓመት ቲቶሪያልና ሳምንታዊ ጽሑፍ ይቀጥላሉ።',
        start_offset: -45, due_offset: 120, est_minutes: 360,
        tasks: [
          { title: '[20-7.1] ለ1ኛ ዓመት ተማሪዎች 5 ዙር የአስኳላ ቲቶሪያል (የመጨረሻው ዙር በጋራ — ከዕቅድ በላይ 100%+)', prio: 'P1', due_offset: -5, min: 60, status: 'DONE', fixed: false },
          { title: '[20-2.2] ጉባኤ አዳም (4 ዙር) — ቀጣይ ጉባኤ 1 (የካቲት)፣ ጉባኤ 2 (ሚያዝያ)፣ ጉባኤ 3 (ግንቦት) ከውጭ አርአያ እንግዶች ጋር (በጀት 500 ብር)', prio: 'P0', due_offset: 4, min: 60, status: 'IN_PROGRESS', fixed: true },
          { title: '[80-2.5] ለአባላት አቅም ማሳደጊያ 3 ተልዕኮ ተኮር የምክረ አበው መርሐ ግብራትን ማዘጋጀት (ከ1ኛ ሩብ የተሸጋገረ — 100 ብር)', prio: 'P0', due_offset: 12, min: 45, status: 'OPEN', fixed: false },
          { title: '[20-2.1] 50 የምክክር ኬዞችን በባለ 3 ደረጃ ሥርዓት መፍታት (የፍቅረኛ/ጾታ፣ የጓደኛ/ቤተሰብ ተጽዕኖ፣ ሱስ/ጭንቀት — 4 በ1ኛ ሩብ ተፈተዋል) + ሳምንታዊ ጽሑፍና ቦት ምላሽ', prio: 'P1', due_offset: 7, min: 45, status: 'IN_PROGRESS', fixed: false },
          { title: '[ጉባኤ አዳም] የ14 ቀን ራስን የመግዛት ልምምድ እና የወሩ አንድ መጽሐፍ ንባብ ክበብ በወንዶች ብሎኮች ማስጀመር', prio: 'P2', due_offset: 21, min: 40, status: 'OPEN', fixed: false }
        ]
      },
      {
        dept_id: 'DEP-03',
        horizon: 'ANNUAL',
        title_am: '3. ንስሐ አባት አገልግሎት — የቤተሰብ ኅብረት መዋቅር (200+ ቤተሰብ)፣ ወርሐዊ ጉባኤና የሕይወት ቀን',
        expected_outcome: 'በ14 ንስሐ አባቶች ጥላ ሥር 200+ ቤተሰቦች (2,474 አባላት) በ60 ደቂቃ ሳምንታዊ መገናኛና ወርሐዊ ጉባኤ ይጸናሉ፤ 3 ዙር የሕይወት ቀን (ምሥጢረ ቁርባን — 100,000 ብር) ይካሄዳል።',
        start_offset: -45, due_offset: 120, est_minutes: 420,
        tasks: [
          { title: '[80-4.2] የካህናት አባቶች አቅም ማጎልበቻና ንስሓ ተኮር ስልጠና (1ኛ ዙር 10/13 ካህናት ተሰጥቷል — 1,200 ብር፤ 2ኛ ዙር 2ኛ ሩብ)', prio: 'P1', due_offset: 25, min: 60, status: 'IN_PROGRESS', fixed: false },
          { title: '[80-5.2] በ14 ንስሐ አባቶች ጥላ ሥር የተዋቀረውን የቤተሰብ ኅብረት (200+ ቤተሰብ / 2,474 አባላት — 99.9%) ሳምንታዊ 60 ደቂቃ ውይይት መምራት', prio: 'P0', due_offset: 3, min: 60, status: 'IN_PROGRESS', fixed: true },
          { title: '[80-4.4] የሕይወት ቀን / ምሥጢረ ቁርባን 1ኛ ዙር (ታኅሣሥ 18/2019 — ከ100,000 ብር ዓመታዊ በጀት፣ 15%+ ተሳትፎ)', prio: 'P0', due_offset: 2, min: 90, status: 'IN_PROGRESS', fixed: true },
          { title: '[80-4.3 / 4.6] ወርሐዊ የንስሓ አባቶችና ልጆች ቀን እና ወርሐዊ ትምህርተ ንስሓ (2 ዙር 560 ተሳታፊ በ1ኛ ሩብ፤ ቀጣይ ወራት)', prio: 'P1', due_offset: 15, min: 60, status: 'IN_PROGRESS', fixed: true },
          { title: '[20-6.1] የ14ቱ ንስሐ አባቶች 3 ተወካዮች (ሰብሳቢ፣ ምክትል፣ ጸሐፊ) ወርሐዊ ግምገማና አባሪ 3 ወርሐዊ ሪፖርት ማጠናቀር', prio: 'P1', due_offset: 10, min: 45, status: 'IN_PROGRESS', fixed: false },
          { title: '[80-4.1 / 4.5] የግል ንስሓ አባት ያላቸውን አባላት ቆጠራ ማጥራት + በንስሓ ሕይወት ካሉ ወንድሞች/እህቶች ጋር 2 ዙር ልምድ ልውውጥ', prio: 'P2', due_offset: 30, min: 45, status: 'OPEN', fixed: false }
        ]
      },
      {
        dept_id: 'DEP-04',
        horizon: 'ANNUAL',
        title_am: '4. አቅም ማጎልበቻና ስልጠና — ተተኪ አመራር፣ የተመራቂዎች ማብቂያና ጉባኤ አንስት ይዘት',
        expected_outcome: '40 ተተኪ አመራሮች (ደረጃ 1) እና 6 (ደረጃ 2) ይሠለጥናሉ፤ 307 ተመራቂዎች (GC) በ5 ርዕሶች ይበቃሉ፤ ጉባኤ አንስት (4 ዙር) እና ወቅታዊ ውይይቶች ይካሄዳሉ።',
        start_offset: -45, due_offset: 120, est_minutes: 400,
        tasks: [
          { title: '[80-2.2] ለጠቅላላ አባላት 3+ ስልጠናዎች (414 የ1ኛ ዓመት ተማሪዎች በ2 ዙር + የአካዳሚክና ጊዜ አጠቃቀም — 150% በ1ኛ ሩብ)', prio: 'P1', due_offset: -5, min: 60, status: 'DONE', fixed: false },
          { title: '[20-7.2] ለብሎክና ክላስ ተወካዮች ስልጠና (1ኛ ዙር ተጠናቋል፤ 2ኛ ዙር በ2ኛ ሩብ)', prio: 'P1', due_offset: 20, min: 45, status: 'IN_PROGRESS', fixed: false },
          { title: '[80-1.1–1.3] የተተኪ ሥራ አመራር ስልጠና — 60 ሠልጣኞችን መልምሎ ለ40 ተማሪዎች ደረጃ 1 ስልጠና መስጠት (2ኛና 3ኛ ሩብ)', prio: 'P0', due_offset: 18, min: 60, status: 'OPEN', fixed: false },
          { title: '[80-3.3] ለ307 እጩ ምሩቃን (GC) በ5 ርዕሰ ጉዳዮች የአቅም ማጎልበቻና ማብቂያ ሥልጠና መጀመር (2ኛ ሩብ)', prio: 'P0', due_offset: 14, min: 60, status: 'OPEN', fixed: false },
          { title: '[ጉባኤ አንስት] የጉባኤ አንስት (4 ዙር — 120 ደቂቃ) ይዘት፣ የውጭ አርአያ ሴት እንግዶች ግብዣና የዝክረ ቅዱሳት ንባብ ዝርዝር', prio: 'P1', due_offset: 10, min: 50, status: 'IN_PROGRESS', fixed: false },
          { title: '[80-2.3 / 2.4] በወቅታዊ የቤ/ክና ሀገራዊ ጉዳዮች 3 ዙር ውይይት + ለንዑሳንና ሥራ አስፈጻሚ 5 ርዕሶች ስልጠና (2 ዙር ተሰጥቷል)', prio: 'P1', due_offset: 22, min: 50, status: 'IN_PROGRESS', fixed: false },
          { title: '[80-5.7 / 1.4] ከዋና ማዕከል 2 ዙር ቨርቹዋል ስልጠና + ለደረጃ 2 (ክረምት) 6 ተተኪ አመራሮችን መመልመል', prio: 'P2', due_offset: 60, min: 45, status: 'OPEN', fixed: false }
        ]
      },
      {
        dept_id: 'DEP-05',
        horizon: 'ANNUAL',
        title_am: '5. መረጃ ማደራጃ — ዲጂታል ፖርታል (2,476)፣ ቴሌግራም ቦት (@WKUGG_19_Bot) እና SMS ቅስቀሳ',
        expected_outcome: '100% የአባላት መረጃ በዲጂታል ፖርታል ይጠራል፤ ቀሪ 59% አባላት ወደ ቴሌግራም ቦት ይገባሉ፤ የ307 ተመራቂዎች መጽሔት መረጃ ይሟላል (ያለ ፎቶ/ቪዲዮ እና ዐውደ ርዕይ)።',
        start_offset: -45, due_offset: 120, est_minutes: 300,
        tasks: [
          { title: '[80-7.3] በቅበላ መርሐ ግብር የተገኙ አዳዲስ አባላትን መረጃ ማቀናጀትና ቀሪዎችን መመዝገብ (85% ተከናውኗል — 550 ብር)', prio: 'P1', due_offset: 5, min: 45, status: 'IN_PROGRESS', fixed: false },
          { title: '[20-5.1] ቀሪ 59% (1,460) አባላትን ወደ @WKUGG_19_Bot ማስገባትና ለንስሓ አባት/ስልጠና ዲጂታል SMS/ቦት ቅስቀሳ ማስተዳደር', prio: 'P0', due_offset: 7, min: 50, status: 'IN_PROGRESS', fixed: false },
          { title: '[80-5.5] የ2,476 አባላትን መረጃ (ተሳትፎ፣ ንስሓ፣ ኮርስ) በባች/ዲፓርትመንት/ጾታ ማጥራትና የSenior PDF ዝርዝር ማሰራጨት', prio: 'P1', due_offset: 10, min: 45, status: 'IN_PROGRESS', fixed: false },
          { title: '[80-5.1 / 5.6] የኦርቶዶክሳውያን ንጽጽራዊ ስታቲስቲክስ ማጠናቀቅ + ከማዕከል የሚመጡ ወቅታዊ መረጃዎችን በወቅቱ ማድረስ', prio: 'P2', due_offset: 20, min: 40, status: 'OPEN', fixed: false },
          { title: '[80-3.2] 100% የግቢ ጉባኤ ተመራቂዎች (307 GC) በምረቃ መጽሔት እንዲሳተፉ የመረጃ ማደራጀት ሥራ (3ኛ ሩብ)', prio: 'P2', due_offset: 85, min: 50, status: 'OPEN', fixed: false }
        ]
      },
      {
        dept_id: 'DEP-06',
        horizon: 'ANNUAL',
        title_am: '6. ዕቅበተ እምነት — አጽራረ ቤ/ክ ክትትል፣ የመምህራንና የመረጃ ን/ን/ክፍላት (4ቱ የዶግማ ግንባሮች)',
        expected_outcome: 'በግቢው ያሉ የአጽራረ ቤ/ክ እንቅስቃሴዎች በተጣራ መረጃ ተለይተው በ4ቱ የዶግማ ግንባሮች ብቻ (ፕሮቴስታንት፣ እስልምና/ሙስሊም፣ ኢቲዝም/ፍልስፍና፣ ቅባት/መናፍቃን) 25+ ኬዞች በዕውቀትና በትሕትና ይፈታሉ።',
        start_offset: -45, due_offset: 120, est_minutes: 360,
        tasks: [
          { title: '[20-4.1] (የመረጃ ን/ን/ክ) አመራርና ምስጢራዊ መረጃ አቀባይ መረብ፣ የአጽራረ ቤ/ክ እንቅስቃሴ ክትትልና የመረጃ ማጣራት ሥርዓት (80% በ1ኛ ሩብ)', prio: 'P0', due_offset: 4, min: 50, status: 'IN_PROGRESS', fixed: false },
          { title: '[20-4.2] (የመምህራን ን/ን/ክ) 25+ ሃይማኖታዊ ኬዞችን መከታተልና መመለስ (13 ኬዞች በ1ኛ ሩብ፦ 5 የተፈቱ፣ 6 መምህር የተመደበላቸው፣ 2 አስቸጋሪ)', prio: 'P0', due_offset: 5, min: 60, status: 'IN_PROGRESS', fixed: false },
          { title: '[ፕሮፖዛል] ለሪሚዲያልና 1ኛ ዓመት «መሠረታዊ የቤ/ክ ጥያቄዎችና ምላሾች» ቅድመ ግንዛቤ (በተለይ ለእህቶች — ከፕሮቴስታንት ተጽዕኖ መከላከል)', prio: 'P0', due_offset: 9, min: 50, status: 'OPEN', fixed: false },
          { title: '[ፕሮፖዛል] ሳምንታዊ «ኦርቶዶክሳዊ ምላሽ» ጽሑፍ በቴሌግራም/ቦት + የጥያቄ ሳጥንና በመምህር የሚጸድቁ ምላሾች ሥርዓት', prio: 'P1', due_offset: 7, min: 45, status: 'IN_PROGRESS', fixed: false },
          { title: '[ፕሮፖዛል] ወርሐዊ ልዩ የዕቅበተ እምነት መድረክ፣ የመጻሕፍት ግምገማ (Book Review) እና የነጻ ውይይት መድረክ (Open Dialogue)', prio: 'P2', due_offset: 25, min: 60, status: 'OPEN', fixed: false }
        ]
      }
    ];

    let plansCreated = 0;
    let tasksCreated = 0;

    blueprint.forEach(function(item) {
      let planId = planTitleMap[item.title_am];
      if (!planId) {
        const p = Db.append(APP_CONFIG.SHEETS.PLANS, {
          plan_id: Db.nextId('PLN', APP_CONFIG.SHEETS.PLANS, 'plan_id', 3),
          title_am: item.title_am,
          expected_outcome: item.expected_outcome,
          horizon: item.horizon,
          dept_id: item.dept_id,
          owner_id: actorId,
          start_date: addDaysStr_(today, item.start_offset),
          due_date: addDaysStr_(today, item.due_offset),
          est_minutes: item.est_minutes,
          status: 'IN_PROGRESS',
          approved_by: actorId,
          created_at: nowIso_()
        });
        planId = p.plan_id;
        planTitleMap[item.title_am] = planId;
        plansCreated++;
      }

      item.tasks.forEach(function(tk) {
        if (taskTitleSet[tk.title]) return;
        Db.append(APP_CONFIG.SHEETS.TASKS, {
          task_id: Db.nextId('TSK', APP_CONFIG.SHEETS.TASKS, 'task_id', 4),
          plan_id: planId,
          dept_id: item.dept_id,
          title_am: tk.title,
          owner_id: actorId,
          priority: tk.prio,
          due_date: addDaysStr_(today, tk.due_offset),
          est_minutes: tk.min,
          depends_on_id: '',
          status: tk.status || 'OPEN',
          is_fixed: tk.fixed,
          created_by: actorId,
          created_at: nowIso_(),
          completed_at: tk.status === 'DONE' ? nowIso_() : ''
        });
        taskTitleSet[tk.title] = true;
        tasksCreated++;
      });
    });


    // 3. Initial Dynamic Blocks/Zones (if empty — unlimited, editable)
    if (Db.getAll(APP_CONFIG.SHEETS.BLOCKS_NOLAWI, true).length === 0) {
      const sampleBlocks = [
        { label_am: 'ብሎክ 201–204 (ወንድ)', campus_zone: 'ዋና ግቢ', gender_type: 'ወንድ', rep_name: '', rep_phone: '', nolawi_reported: true },
        { label_am: 'ብሎክ 205–208 (ወንድ)', campus_zone: 'ዋና ግቢ', gender_type: 'ወንድ', rep_name: '', rep_phone: '', nolawi_reported: false },
        { label_am: 'ብሎክ 209–212 (ሴት)', campus_zone: 'ዋና ግቢ', gender_type: 'ሴት', rep_name: '', rep_phone: '', nolawi_reported: true },
        { label_am: 'ብሎክ 213–216 (ሴት)', campus_zone: 'ዋና ግቢ', gender_type: 'ሴት', rep_name: '', rep_phone: '', nolawi_reported: false },
        { label_am: 'ጉብሬ ካምፓስ (ሁሉም ብሎኮች)', campus_zone: 'ጉብሬ', gender_type: 'ቅይጥ', rep_name: '', rep_phone: '', nolawi_reported: false },
        { label_am: 'ሬሜዲያል ዶርሞች', campus_zone: 'ዋና ግቢ', gender_type: 'ቅይጥ', rep_name: '', rep_phone: '', nolawi_reported: false }
      ];
      sampleBlocks.forEach(function(b) {
        Db.append(APP_CONFIG.SHEETS.BLOCKS_NOLAWI, {
          block_id: Db.nextId('BLK', APP_CONFIG.SHEETS.BLOCKS_NOLAWI, 'block_id', 3),
          label_am: b.label_am, campus_zone: b.campus_zone, gender_type: b.gender_type,
          rep_name: b.rep_name, rep_phone: b.rep_phone, nolawi_reported: b.nolawi_reported,
          last_report_date: b.nolawi_reported ? today : '', notes: '', updated_at: nowIso_()
        });
      });
    }

    // 4. Initial 14 Confession Fathers (if empty — editable)
    if (Db.getAll(APP_CONFIG.SHEETS.CONFESSION_FATHERS, true).length === 0) {
      for (let i = 1; i <= 14; i++) {
        Db.append(APP_CONFIG.SHEETS.CONFESSION_FATHERS, {
          father_id: 'FTH-' + String(i).padStart(2, '0'),
          father_name: 'የንስሐ አባት #' + i + ' (ስም ይስተካከል)',
          rep_names: 'ሰብሳቢ / ምክትል / ጸሐፊ',
          total_children: 175,
          families_count: 15,
          confessed_count: 0,
          communion_count: 0,
          last_gubae_date: '',
          family_followup_ok: false,
          notes: '',
          updated_at: nowIso_()
        });
      }
    }

    Audit.log(user || { person_id: actorId, system_role: 'CHAIR' }, 'MASTER_PLAN_SEED', 'PLANS', 'SEED_2019',
      plansCreated + ' ዕቅዶች እና ' + tasksCreated + ' ትክክለኛ የ2019 ዓ.ም ተግባራት ተጭነዋል');

    return {
      plans_created: plansCreated,
      tasks_created: tasksCreated,
      message: plansCreated + ' ዋና ዕቅዶች እና ' + tasksCreated + ' ትክክለኛ የ2019 ዓ.ም ተግባራት (ከ3ቱ ማስተካከያዎች ጋር) በስኬት ተጭነዋል!'
    };
  }
};

function menuSeedMasterPlan() {
  const res = MasterPlanSeed.seed(null, true);
  SpreadsheetApp.getUi().alert(res.message);
}
