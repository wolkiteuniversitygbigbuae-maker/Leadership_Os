/**
 * 00_Config.gs — Leadership OS (የአመራር ማዕከል)
 * ዋና ቅንብሮች፣ የ15ቱ ሽቶች ስም፣ የ6ቱ ክፍላት መዝገብ እና የሚና ድንበሮች።
 * ምንም ሚስጥራዊ ID ወይም ፓስወርድ እዚህ ውስጥ አይጻፍም!
 */

const APP_CONFIG = {
  APP_NAME: 'Leadership OS — የአመራር ማዕከል',
  TIMEZONE: 'Africa/Addis_Ababa',
  CACHE_TTL_SEC: 300,      // 5 ደቂቃ የዳታ ካሽ
  SESSION_TTL_SEC: 21600,  // 6 ሰዓት የመግቢያ ሴሽን
  LOCK_TIMEOUT_MS: 15000,

  SHEETS: {
    DEPARTMENTS: 'DEPARTMENTS',
    PEOPLE: 'PEOPLE',
    ASSIGNMENTS: 'ASSIGNMENTS',
    PLANS: 'PLANS',
    TASKS: 'TASKS',
    WEEKLY_PLAN: 'WEEKLY_PLAN',
    DAILY_PLAN: 'DAILY_PLAN',
    CALL_LOG: 'CALL_LOG',
    FOLLOW_UP: 'FOLLOW_UP',
    MEETINGS: 'MEETINGS',
    DECISIONS: 'DECISIONS',
    REPORTS: 'REPORTS',
    NOTIFICATIONS: 'NOTIFICATIONS',
    SETTINGS: 'SETTINGS',
    AUDIT_LOG: 'AUDIT_LOG'
  },

  ROLES: {
    CHAIR: 'CHAIR',
    DEPUTY: 'DEPUTY',
    SECRETARY: 'SECRETARY',
    SUB_HEAD: 'SUB_HEAD',
    SUB_DEPUTY: 'SUB_DEPUTY',
    SUB_SECRETARY: 'SUB_SECRETARY'
  },

  ROLE_LABELS_AM: {
    CHAIR: 'ዋና ሰብሳቢ',
    DEPUTY: 'ምክትል ሰብሳቢ',
    SECRETARY: 'ዋና ጸሐፊ',
    SUB_HEAD: 'የንዑስ ክፍል ሰብሳቢ',
    SUB_DEPUTY: 'የንዑስ ክፍል ምክትል',
    SUB_SECRETARY: 'የንዑስ ክፍል ጸሐፊ'
  },

  MAIN_EXEC_ROLES: ['CHAIR', 'DEPUTY', 'SECRETARY'],
  SUB_LEADER_ROLES: ['SUB_HEAD', 'SUB_DEPUTY', 'SUB_SECRETARY'],

  PRIORITY_ORDER: { P0: 0, P1: 1, P2: 2, P3: 3 },
  PRIORITY_LABELS_AM: {
    P0: 'አስቸኳይ (P0)',
    P1: 'ቀዳሚ (P1)',
    P2: 'መደበኛ (P2)',
    P3: 'የሚቆይ (P3)'
  },

  DEPARTMENTS_SEED: [
    {
      dept_id: 'DEP-01',
      name_am: '1. የአባላት እንክብካቤና ክትትል ንዑስ ክፍል',
      head_person_id: '',
      mandate_scope: 'በ16 ዶርም ብሎኮች (8 ወንድ/8 ሴት)፣ ዲፓርትመንትና ጉብሬ አስተዳደራዊ ክትትል («ኖላዊ» አፕ)፣ ጉባኤ አዳምና አንስት ሎጂስቲክስ፣ በመንፈሰ ርኩስ የሚታመሙ የ7 ዕለታት ጸሎትና ዲያቆናት ኮሚቴ፣ ወደ ግቢ ጉባኤ የማይመጡ ፕሮጀክቶች (ከቤተሰብ መዋቅር እና ከአጽራረ ቤ/ክ የተለየ)',
      privacy_rule: 'ADMINISTRATIVE_ONLY',
      status: 'ACTIVE'
    },
    {
      dept_id: 'DEP-02',
      name_am: '2. የምክክር አገልግሎት ንዑስ ክፍል',
      head_person_id: '',
      mandate_scope: 'ባለ 3 ደረጃ የምክክር ኬዝ አፈታት፣ ምክረ አበው (3 ዙር)፣ ጉባኤ አዳም ይዘትና እንግዶች፣ የ1ኛ ዓመት የአስኳላ ቲቶሪያል (5 ዙር)፣ ሳምንታዊ የሥነ ልቦናና መንፈሳዊ ጽሑፍና የቦት ፈጣን ምላሽ',
      privacy_rule: 'STRICT_PRIVATE_NO_CASE_DETAILS',
      status: 'ACTIVE'
    },
    {
      dept_id: 'DEP-03',
      name_am: '3. የንስሐ አባት አገልግሎት ማስተባበሪያ ንዑስ ክፍል',
      head_person_id: '',
      mandate_scope: 'በንስሐ አባት ጥላ ሥር የተዋቀረው የቤተሰብ ኅብረት መዋቅር (14 ንስሐ አባቶች፣ 200+ ቤተሰቦች፣ 2,474 አባላት፣ 3 ተወካዮች/አባት፣ 1 አባት+1 እናት+7–8 ልጆች)፣ ወርሐዊ የንስሐ ጉባኤ፣ የሕይወት ቀን/ምሥጢረ ቁርባን (3 ዙር) እና የካህናት ስልጠና',
      privacy_rule: 'CONFESSION_PRIVATE_UNDER_FATHERS',
      status: 'ACTIVE'
    },
    {
      dept_id: 'DEP-04',
      name_am: '4. የአቅም ማጎልበቻና ስልጠና ንዑስ ክፍል',
      head_person_id: '',
      mandate_scope: 'ተተኪ ሥራ አመራር ስልጠና ደረጃ 1 (40) እና ደረጃ 2 (6)፣ የጠቅላላ አባላት ስልጠና (3+)፣ ወቅታዊ ውይይት (3)፣ የአመራሮች ስልጠና (5)፣ የተመራቂዎች ማብቂያ (5)፣ ቨርቹዋል ስልጠና፣ የብሎክ ተወካዮች ስልጠና እና ጉባኤ አንስት ይዘት/እንግዶች',
      privacy_rule: 'STANDARD',
      status: 'ACTIVE'
    },
    {
      dept_id: 'DEP-05',
      name_am: '5. የመረጃ ማደራጃ ንዑስ ክፍል',
      head_person_id: '',
      mandate_scope: 'የአባላት ዲጂታል ፖርታል (2,476)፣ ቴሌግራም ቦት (@WKUGG_19_Bot — 1,016)፣ SMS ቅስቀሳ፣ የአባላት ዝርዝር (በባች/ዲፓርትመንት/ጾታ)፣ የቅበላ አዳዲስ አባላት መረጃ፣ ንጽጽራዊ መረጃ እና የተመራቂዎች መጽሔት (ያለ ፎቶ/ቪዲዮ እና ዐውደ ርዕይ)',
      privacy_rule: 'DATA_PROTECTED_NO_MEDIA',
      status: 'ACTIVE'
    },
    {
      dept_id: 'DEP-06',
      name_am: '6. የዕቅበተ እምነት ንዑስ ክፍል',
      head_person_id: '',
      mandate_scope: 'የአጽራረ ቤተ ክርስቲያን እንቅስቃሴ ክትትልና ምላሽ (6 ኬዝ ዓይነቶች፦ ፕሮቴስታንት፣ ሙስሊም፣ ኢቲዝም፣ ቅባት፣ ቤተሰብ/ጓደኛ፣ ፆታ)፤ 2 ውስጣዊ ክፍላት (የመምህራን ን/ን/ክ እና የመረጃ ን/ን/ክ)፣ የጥያቄ ሳጥን፣ Book Review እና Open Dialogue',
      privacy_rule: 'STRICT_PRIVATE_NO_CASE_DETAILS',
      status: 'ACTIVE'
    }
  ]
};

/**
 * ዋናውን Spreadsheet ከPropertiesService ወይም ከActive Spreadsheet ያገኛል።
 */
function getSpreadsheet_() {
  const props = PropertiesService.getScriptProperties();
  const savedId = props.getProperty('SPREADSHEET_ID');
  if (savedId) {
    return SpreadsheetApp.openById(savedId);
  }
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (!active) {
    throw new Error('Spreadsheet አልተገናኘም። እባክዎ SPREADSHEET_ID በScript Properties ያስቀምጡ።');
  }
  props.setProperty('SPREADSHEET_ID', active.getId());
  return active;
}

/**
 * የኢትዮጵያ ሰዓት ቀን (YYYY-MM-DD)
 */
function todayStr_() {
  return Utilities.formatDate(new Date(), APP_CONFIG.TIMEZONE, 'yyyy-MM-dd');
}

/**
 * የነገ ቀን (YYYY-MM-DD)
 */
function tomorrowStr_() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return Utilities.formatDate(d, APP_CONFIG.TIMEZONE, 'yyyy-MM-dd');
}

/**
 * ወቅታዊ ISO Timestamp
 */
function nowIso_() {
  return Utilities.formatDate(new Date(), APP_CONFIG.TIMEZONE, "yyyy-MM-dd'T'HH:mm:ss'+03:00'");
}

/**
 * የሳምንቱ መለያ (ለምሳሌ 2026-W51)
 */
function currentWeekLabel_() {
  return Utilities.formatDate(new Date(), APP_CONFIG.TIMEZONE, "yyyy-'W'ww");
}

/**
 * በሁለት YYYY-MM-DD ቀኖች መካከል ያለ የቀን ልዩነት (b - a)
 */
function daysDiff_(dateStrA, dateStrB) {
  if (!dateStrA || !dateStrB) return null;
  const a = new Date(String(dateStrA).slice(0, 10) + 'T00:00:00Z');
  const b = new Date(String(dateStrB).slice(0, 10) + 'T00:00:00Z');
  if (isNaN(a.getTime()) || isNaN(b.getTime())) return null;
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

/**
 * የስልክ ቁጥርን ወደ ወጥ ቅርጽ መቀየር (ለንጽጽርና tel: ሊንክ)
 */
function normalizePhone_(phone) {
  let s = String(phone || '').replace(/[^\d+]/g, '');
  if (s.startsWith('+251')) s = '0' + s.slice(4);
  if (s.startsWith('251') && s.length === 12) s = '0' + s.slice(3);
  if (s.length === 9 && (s.startsWith('9') || s.startsWith('7'))) s = '0' + s;
  return s;
}

/**
 * ከዛሬ ጀምሮ በoffset ቀናት ያለ ቀን (YYYY-MM-DD)
 */
function addDaysStr_(baseDateStr, offsetDays) {
  const parts = String(baseDateStr || todayStr_()).slice(0, 10).split('-');
  const d = new Date(Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10)));
  d.setUTCDate(d.getUTCDate() + (offsetDays || 0));
  return Utilities.formatDate(d, 'UTC', 'yyyy-MM-dd');
}

/**
 * የሳምንቱ መጀመሪያ ሰኞ ቀን (YYYY-MM-DD)
 */
function weekStartStr_(dateStr) {
  const parts = String(dateStr || todayStr_()).slice(0, 10).split('-');
  const d = new Date(Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10)));
  const day = d.getUTCDay(); // 0=Sun..6=Sat
  const diffToMon = day === 0 ? -6 : (1 - day);
  d.setUTCDate(d.getUTCDate() + diffToMon);
  return Utilities.formatDate(d, 'UTC', 'yyyy-MM-dd');
}
