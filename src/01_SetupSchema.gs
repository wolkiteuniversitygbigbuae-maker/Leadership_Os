/**
 * 01_SetupSchema.gs — 15ቱን ሽቶች፣ የዓምድ ራስጌዎችን፣ Data Validation እና 6ቱን ክፍላት
 * ያለውን ዳታ ሳያጠፋ (Migration-Safe) የሚፈጥር።
 */

const SCHEMA_DEF = {
  DEPARTMENTS: ['dept_id', 'name_am', 'head_person_id', 'mandate_scope', 'privacy_rule', 'status'],
  PEOPLE: ['person_id', 'full_name', 'phone', 'dept_id', 'role_title', 'system_role', 'auth_hash', 'salt', 'privacy_scope', 'last_contact_at', 'next_followup_at', 'is_active', 'created_at'],
  ASSIGNMENTS: ['assign_id', 'task_id', 'dept_id', 'assigned_to_id', 'assigned_by_id', 'due_date', 'ack_status', 'progress_pct', 'notes', 'updated_at'],
  PLANS: ['plan_id', 'title_am', 'expected_outcome', 'horizon', 'dept_id', 'owner_id', 'start_date', 'due_date', 'est_minutes', 'status', 'approved_by', 'created_at'],
  TASKS: ['task_id', 'plan_id', 'dept_id', 'title_am', 'owner_id', 'priority', 'due_date', 'est_minutes', 'depends_on_id', 'status', 'is_fixed', 'created_by', 'created_at', 'completed_at'],
  WEEKLY_PLAN: ['week_id', 'week_start', 'top3_priorities_json', 'available_minutes', 'planned_minutes', 'review_score', 'lessons_am', 'status'],
  DAILY_PLAN: ['block_id', 'date', 'start_time', 'end_time', 'duration_min', 'task_id', 'title_am', 'is_fixed', 'status', 'review_note'],
  CALL_LOG: ['call_id', 'person_id', 'called_at', 'duration_min', 'purpose', 'outcome', 'next_followup_date', 'logged_by'],
  FOLLOW_UP: ['followup_id', 'person_id', 'source_type', 'source_id', 'due_date', 'priority', 'est_min', 'status', 'owner_id', 'notes', 'created_at'],
  MEETINGS: ['meeting_id', 'title_am', 'meeting_type', 'date', 'start_time', 'duration_min', 'agenda_am', 'minutes_am', 'attendees_csv', 'prepared_by', 'status', 'created_at'],
  DECISIONS: ['decision_id', 'meeting_id', 'dept_id', 'decision_am', 'owner_id', 'due_date', 'linked_task_id', 'status', 'verified_by', 'created_at'],
  REPORTS: ['report_id', 'period_type', 'period_label', 'dept_id', 'submitted_by', 'accomplishments_am', 'challenges_am', 'next_plan_am', 'metrics_json', 'approval_status', 'reviewed_by', 'submitted_at'],
  NOTIFICATIONS: ['notif_id', 'notif_type', 'target_role', 'target_dept_id', 'target_person_id', 'severity', 'title_am', 'message_am', 'ref_id', 'is_read', 'ack_by_csv', 'created_by', 'created_at'],
  SETTINGS: ['key', 'value', 'description_am', 'updated_at'],
  AUDIT_LOG: ['audit_id', 'timestamp', 'actor_id', 'actor_role', 'action', 'entity', 'entity_id', 'summary'],
  CARE_MEMBERS: ['member_id', 'full_name', 'phone', 'batch', 'dept_study', 'dorm_block', 'source_dept', 'assigned_sub_dept', 'group_id', 'last_checked_at', 'status', 'notes', 'updated_at'],
  BLOCKS_NOLAWI: ['block_id', 'label_am', 'campus_zone', 'gender_type', 'rep_name', 'rep_phone', 'nolawi_reported', 'last_report_date', 'notes', 'updated_at'],
  CONFESSION_FATHERS: ['father_id', 'father_name', 'rep_names', 'total_children', 'families_count', 'confessed_count', 'communion_count', 'last_gubae_date', 'family_followup_ok', 'notes', 'updated_at'],
  CARE_GROUPS: ['group_id', 'dept_id', 'group_name', 'leader_member_id', 'leader_name', 'leader_phone', 'tue_prayer_ok', 'cafe_lunch_ok', 'church_ok', 'meeting_ok', 'msg_sent_ok', 'chair_only_work_note', 'week_label', 'updated_at']
};

/**
 * 15ቱን ሽቶች በጥንቃቄ ይፈጥራል፤ ነባር ዳታ በፍጹም አይነካም።
 */
function setupLeadershipOS() {
  const ss = getSpreadsheet_();
  const created = [];

  Object.keys(SCHEMA_DEF).forEach(function(sheetName) {
    const headers = SCHEMA_DEF[sheetName];
    let sh = ss.getSheetByName(sheetName);
    if (!sh) {
      sh = ss.insertSheet(sheetName);
      created.push(sheetName);
    }
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, headers.length).setValues([headers])
        .setBackground('#0F172A')
        .setFontColor('#FFFFFF')
        .setFontWeight('bold')
        .setHorizontalAlignment('center');
      sh.setFrozenRows(1);
    }
  });

  // 6ቱን ክፍላት አንድ ጊዜ ብቻ መሙላት
  const deptSh = ss.getSheetByName(APP_CONFIG.SHEETS.DEPARTMENTS);
  if (deptSh.getLastRow() < 2) {
    const rows = APP_CONFIG.DEPARTMENTS_SEED.map(function(d) {
      return SCHEMA_DEF.DEPARTMENTS.map(function(k) { return d[k] || ''; });
    });
    deptSh.getRange(2, 1, rows.length, SCHEMA_DEF.DEPARTMENTS.length).setValues(rows);
  }

  // መሠረታዊ SETTINGS አንድ ጊዜ ብቻ መሙላት
  const setSh = ss.getSheetByName(APP_CONFIG.SHEETS.SETTINGS);
  if (setSh.getLastRow() < 2) {
    const now = nowIso_();
    const defaults = [
      ['EXAM_MODE', 'FALSE', 'የፈተና / አስቸኳይ ሰሞን ሞድ (TRUE/FALSE)', now],
      ['DAILY_AVAILABLE_MIN', '180', 'በቀን ለአመራር ሥራ ያለ ነጻ ደቂቃ (3 ሰዓት)', now],
      ['ACADEMIC_YEAR', '2019 ዓ.ም', 'የአገልግሎት ዓመተ ምሕረት', now],
      ['DOC_SEQ', '1', 'የጸሐፊ መደበኛ ደብዳቤና ቃለ ጉባኤ ተራ ቁጥር', now],
      ['CARE_RADAR_DAYS', '14', 'ከአመራር ጋር ሳይደዋወሉ ሲቀሩ የሚያነቃ ቀን', now]
    ];
    setSh.getRange(2, 1, defaults.length, 4).setValues(defaults);
  }

  // Data Validations ለዋና ሽቶች
  applyBasicValidations_(ss);

  // ባዶውን Sheet1 ማጥፋት (ሌሎች ሽቶች ከተፈጠሩ)
  const def = ss.getSheetByName('Sheet1');
  if (def && def.getLastRow() === 0 && ss.getSheets().length > 1) {
    ss.deleteSheet(def);
  }

  Db.invalidateAll();
  const msg = created.length
    ? '18ቱ ሽቶች ተዘጋጅተዋል (አዲስ የተፈጠሩ፦ ' + created.length + ')። ቀጥሎ የሰብሳቢ አካውንት ይፍጠሩ።'
    : 'ሁሉም 15 ሽቶች ቀድመው ተዘጋጅተዋል፤ ምንም ዳታ አልተነካም።';
  try { ss.toast(msg, 'Leadership OS', 8); } catch (e) {}
  return { ok: true, created: created, message: msg };
}

function applyBasicValidations_(ss) {
  const taskSh = ss.getSheetByName(APP_CONFIG.SHEETS.TASKS);
  if (taskSh) {
    taskSh.getRange('F2:F500').setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(['P0', 'P1', 'P2', 'P3'], true).build()
    );
    taskSh.getRange('J2:J500').setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(['OPEN', 'IN_PROGRESS', 'DONE', 'DEFERRED'], true).build()
    );
  }
  const repSh = ss.getSheetByName(APP_CONFIG.SHEETS.REPORTS);
  if (repSh) {
    repSh.getRange('J2:J500').setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(['DRAFT', 'SUBMITTED', 'APPROVED', 'NEEDS_REVISION'], true).build()
    );
  }
  const pplSh = ss.getSheetByName(APP_CONFIG.SHEETS.PEOPLE);
  if (pplSh) {
    pplSh.getRange('F2:F500').setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(
        ['CHAIR', 'DEPUTY', 'SECRETARY', 'SUB_HEAD', 'SUB_DEPUTY', 'SUB_SECRETARY', 'MEMBER'], true
      ).build()
    );
  }
}

/**
 * በSpreadsheet UI በኩል የመጀመሪያውን የሰብሳቢ (CHAIR) አካውንት ያለ Hardcoded Password መፍጠሪያ።
 */
function promptCreateChairAccount() {
  const ui = SpreadsheetApp.getUi();
  const r1 = ui.prompt('የሰብሳቢ (CHAIR) አካውንት — ደረጃ 1/3', 'ሙሉ ስምዎን ያስገቡ (ለምሳሌ፦ ዳግም ሲሳይ)፦', ui.ButtonSet.OK_CANCEL);
  if (r1.getSelectedButton() !== ui.Button.OK) return;
  const fullName = r1.getResponseText().trim();

  const r2 = ui.prompt('የሰብሳቢ (CHAIR) አካውንት — ደረጃ 2/3', 'ስልክ ቁጥርዎን ያስገቡ (ለምሳሌ፦ 09XXXXXXXX)፦', ui.ButtonSet.OK_CANCEL);
  if (r2.getSelectedButton() !== ui.Button.OK) return;
  const phone = normalizePhone_(r2.getResponseText().trim());

  const r3 = ui.prompt('የሰብሳቢ (CHAIR) አካውንት — ደረጃ 3/3', 'ቢያንስ 6 ፊደል/ቁጥር ያለው ሚስጥር ቁጥር (Passcode) ያስገቡ፦', ui.ButtonSet.OK_CANCEL);
  if (r3.getSelectedButton() !== ui.Button.OK) return;
  const passcode = r3.getResponseText().trim();

  if (!fullName || !phone || passcode.length < 6) {
    ui.alert('ስህተት፦ ሙሉ ስም፣ ትክክለኛ ስልክ እና ቢያንስ 6 ቁምፊ ያለው ሚስጥር ቁጥር ያስፈልጋል።');
    return;
  }

  const res = initializeChairAccount_(fullName, phone, passcode);
  ui.alert('ተሳክቷል!\nመለያ ID፦ ' + res.person_id + '\nስልክ፦ ' + res.phone + '\nአሁን Web App-ኡን Deploy አድርገው መግባት ይችላሉ።');
}

function initializeChairAccount_(fullName, phone, passcode) {
  setupLeadershipOS();
  const people = Db.getAll(APP_CONFIG.SHEETS.PEOPLE);
  const existing = people.find(function(p) { return normalizePhone_(p.phone) === normalizePhone_(phone); });
  const salt = Auth.generateSalt_();
  const hash = Auth.hashPasscode_(passcode, salt);

  if (existing) {
    Db.updateById(APP_CONFIG.SHEETS.PEOPLE, 'person_id', existing.person_id, {
      full_name: fullName,
      system_role: APP_CONFIG.ROLES.CHAIR,
      role_title: 'የአባላት ጉዳይ ክፍል ሰብሳቢ',
      auth_hash: hash,
      salt: salt,
      is_active: true
    });
    return { person_id: existing.person_id, phone: phone };
  }

  const created = Db.append(APP_CONFIG.SHEETS.PEOPLE, {
    person_id: Db.nextId('PER', APP_CONFIG.SHEETS.PEOPLE, 'person_id', 4),
    full_name: fullName,
    phone: normalizePhone_(phone),
    dept_id: 'MAIN',
    role_title: 'የአባላት ጉዳይ ክፍል ሰብሳቢ',
    system_role: APP_CONFIG.ROLES.CHAIR,
    auth_hash: hash,
    salt: salt,
    privacy_scope: 'CHAIR_ONLY',
    last_contact_at: todayStr_(),
    next_followup_at: '',
    is_active: true,
    created_at: nowIso_()
  });
  return { person_id: created.person_id, phone: created.phone };
}
