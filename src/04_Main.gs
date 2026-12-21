/**
 * 04_Main.gs — ዋና መግቢያ (doGet, onOpen) እና የClient-Server API ራውተር
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('⚡ Leadership OS')
    .addItem('1. 18ቱን ሽቶች ፍጠር / አዘምን (Migration-Safe)', 'setupLeadershipOS')
    .addItem('2. የሰብሳቢ (CHAIR) አካውንት ፍጠር', 'promptCreateChairAccount')
    .addSeparator()
    .addItem('3. አውቶማቲክ ማንቂያዎችን አብራ (2 Triggers)', 'menuInstallTriggers')
    .addItem('4. አውቶማቲክ ማንቂያዎችን አጥፋ', 'menuRemoveTriggers')
    .addSeparator()
    .addItem('5. የ2019 ዓ.ም የተጠናቀቀውን ዕቅድ (62 ተግባራት) ጫን', 'menuSeedMasterPlanFinal')
    .addToUi();
}

function doGet() {
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle(APP_CONFIG.APP_NAME)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function safeRun_(fn) {
  try {
    return { ok: true, data: fn() };
  } catch (err) {
    const msg = err && err.message ? err.message : String(err);
    return { ok: false, error: msg };
  }
}

/* ==================== PUBLIC AUTH APIs ==================== */

function apiLogin(identifier, passcode) {
  return safeRun_(function() { return Auth.login(identifier, passcode); });
}

function apiLogout(token) {
  return safeRun_(function() { return Auth.logout(token); });
}

function apiChangePasscode(token, oldPass, newPass) {
  return safeRun_(function() { return Auth.changeOwnPasscode(token, oldPass, newPass); });
}

/* ==================== SINGLE BOOTSTRAP API ==================== */

function apiBootstrap(token) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    const dashboard = Dashboard.getData(user);
    const tasks = Tasks.list(user, {});
    const people = People.list(user);
    const depts = Db.getAll(APP_CONFIG.SHEETS.DEPARTMENTS);
    const calls = user.system_role === APP_CONFIG.ROLES.CHAIR ? Calls.getQueue(user) : null;
    const secretaryHub = Auth.isMainExec(user) ? Secretary.getHub(user) : null;
    const analytics = Auth.isMainExec(user) ? Secretary.getAnalytics(user) : null;
    const planner = Planner.getOverview(user, todayStr_());
    const notifications = Notifications.listForUser(user);
    const adminSettings = user.system_role === APP_CONFIG.ROLES.CHAIR ? SettingsMgr.getAdminData(user) : null;
    const plans = Plans.list(user);
    const allDecisions = Db.getAll(APP_CONFIG.SHEETS.DECISIONS);
    const directives = Auth.isMainExec(user)
      ? allDecisions.slice().reverse()
      : allDecisions.filter(function(dc) {
          return dc.dept_id === user.dept_id || dc.dept_id === 'ALL' || dc.owner_id === user.person_id;
        }).reverse();

    const careMembers = CareMembers.list(user);
    const careGroups = CareGroups.list(user);
    const blocksNolawi = BlocksNolawi.list(user);
    const confessionFathers = ConfessionHub.list(user);

    return {
      user: user,
      dashboard: dashboard,
      plans: plans,
      tasks: tasks,
      directives: directives,
      people: people,
      departments: depts,
      care_members: careMembers,
      care_groups: careGroups,
      blocks_nolawi: blocksNolawi,
      confession_fathers: confessionFathers,
      calls: calls,
      secretary_hub: secretaryHub,
      analytics: analytics,
      planner: planner,
      notifications: notifications,
      admin_settings: adminSettings
    };
  });
}

/* ==================== TASK & DEPT APIs ==================== */

function apiQuickAddTask(token, payload) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Tasks.quickAdd(user, payload);
  });
}

function apiShiftTaskToTomorrow(token, taskId) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Tasks.shiftToTomorrow(user, taskId);
  });
}

function apiUpdateTaskStatus(token, taskId, status) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Tasks.updateStatus(user, taskId, status);
  });
}

function apiCreateHandoff(token, payload) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Handoffs.create(user, payload);
  });
}

/* ==================== PEOPLE & CALLS APIs ==================== */

function apiSavePerson(token, payload) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return People.save(user, payload);
  });
}

function apiLogCall(token, payload) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Calls.logOutcome(user, payload);
  });
}

/* ==================== CHAIR ENCOURAGEMENT & EXAM MODE ==================== */

function apiSendEncouragement(token, payload) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Encouragement.send(user, payload);
  });
}

function apiAckEncouragement(token, notifId) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Encouragement.acknowledge(user, notifId);
  });
}

function apiToggleExamMode(token, enabled) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Dashboard.toggleExamMode(user, enabled);
  });
}

/* ==================== SECRETARY HUB & REPORTING APIs ==================== */

function apiSubmitWeeklyReport(token, payload) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Secretary.submitWeeklyReport(user, payload);
  });
}

function apiReviewReport(token, reportId, status) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Secretary.reviewReport(user, reportId, status);
  });
}

function apiCreateMeeting(token, payload) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Secretary.createMeeting(user, payload);
  });
}

function apiAddDecision(token, payload) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Secretary.addDecision(user, payload);
  });
}

function apiConvertDecisionToTask(token, decisionId) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Secretary.convertDecisionToTask(user, decisionId);
  });
}

function apiIssueDocNumber(token, subjectAm) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Secretary.issueOfficialDocNumber(user, subjectAm);
  });
}

/* ==================== PHASE 3: SMART PLANNER & TIME-BLOCK APIs ==================== */

function apiGetPlannerOverview(token, dateStr) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Planner.getOverview(user, dateStr);
  });
}

function apiClarifyPlan(token, payload) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Planner.clarifyPlan(user, payload);
  });
}

function apiApprovePlan(token, proposal) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Planner.approvePlan(user, proposal);
  });
}

function apiAddDailyBlock(token, payload) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Planner.addDailyBlock(user, payload);
  });
}

function apiUpdateDailyBlock(token, blockId, status, reviewNote) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Planner.updateDailyBlock(user, blockId, status, reviewNote);
  });
}

function apiEveningRollover(token) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Planner.eveningRollover(user);
  });
}

function apiSaveWeeklyPlan(token, payload) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Planner.saveWeeklyPlan(user, payload);
  });
}

/* ==================== PHASE 4 & 5: MEETINGS, NOTIFS, TRIGGERS, BACKUP & SETTINGS ==================== */

function apiUpdateMeeting(token, payload) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Secretary.updateMeeting(user, payload);
  });
}

function apiUpdateDecisionStatus(token, decisionId, status) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Secretary.updateDecisionStatus(user, decisionId, status);
  });
}

function apiMarkNotifRead(token, notifId) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Notifications.markRead(user, notifId);
  });
}

function apiUpdateHandoffStatus(token, notifId, stageAm) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Notifications.updateHandoffStatus(user, notifId, stageAm);
  });
}

function apiUpdateSettings(token, payload) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return SettingsMgr.update(user, payload);
  });
}

function apiManageTriggers(token, action) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Triggers.manage(user, action);
  });
}

function apiCreateBackup(token, mode) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return mode === 'json' ? Backup.exportJson(user) : Backup.createDriveSnapshot(user);
  });
}

function apiRunHealthCheck(token) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return HealthCheck.run(user);
  });
}

/* ==================== v2.0 MASTER PLAN & SEED APIs ==================== */

function apiSeedMasterPlan(token, replaceOld) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return MasterPlan2019Final.seed(user, replaceOld === true);
  });
}

function apiUpdatePlan(token, payload) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Plans.update(user, payload);
  });
}

function apiDeletePlan(token, planId) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Plans.remove(user, planId);
  });
}

function apiUpdateTask(token, payload) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Tasks.update(user, payload);
  });
}

function apiDeleteTask(token, taskId) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Tasks.remove(user, taskId);
  });
}

function apiCreatePlan(token, payload) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Plans.create(user, payload);
  });
}

function apiUpdatePlanStatus(token, planId, status) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return Plans.updateStatus(user, planId, status);
  });
}

/* ==================== v7.0 MOBILE MODULES APIs ==================== */

function apiImportCareMembers(token, rows) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return CareMembers.importCareOnly(user, rows);
  });
}



function apiAutoCreateCareGroups(token, payload) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return CareGroups.autoCreateGroups(user, payload);
  });
}

function apiUpdateCareGroup(token, payload) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return CareGroups.updateGroup(user, payload);
  });
}

function apiMoveMemberGroup(token, memberId, targetGroupId) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return CareGroups.moveMemberGroup(user, memberId, targetGroupId);
  });
}


function apiSendSubDeptDirective(token, payload) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return CareGroups.sendSubDeptDirective(user, payload);
  });
}

function apiSendGroupChairReport(token, payload) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return CareGroups.sendChairOnlyWorkReport(user, payload);
  });
}

function apiAutoDistributeCare(token, payload) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return CareMembers.autoDistribute(user, payload);
  });
}

function apiAssignCareMembers(token, memberIds, subDeptId) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return CareMembers.assignToSubDept(user, memberIds, subDeptId);
  });
}

function apiMarkCareMemberChecked(token, memberId, note) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return CareMembers.markChecked(user, memberId, note);
  });
}

function apiSaveBlockNolawi(token, payload) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return BlocksNolawi.save(user, payload);
  });
}

function apiToggleBlockReported(token, blockId, reported) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return BlocksNolawi.toggleReported(user, blockId, reported);
  });
}

function apiSyncNolawi(token) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return BlocksNolawi.syncFromNolawi(user);
  });
}

function apiSaveConfessionFather(token, payload) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return ConfessionHub.saveFather(user, payload);
  });
}

function apiRequestPrayerSupport(token, payload) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return PrayerSupport.request(user, payload);
  });
}

function apiSendTelegramBroadcast(token, payload) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return TelegramBridge.broadcast(user, payload);
  });
}


/* ==================== v7.1 MASTER STUDENT BRIDGE & PING APIs ==================== */

function apiPing() {
  return safeRun_(function() {
    return {
      app: APP_CONFIG.APP_NAME,
      version: '7.2',
      time: nowIso_()
    };
  });
}

function apiGetIntegrationProps(token) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return MasterStudentBridge.getIntegrationProps(user);
  });
}

function apiSaveIntegrationProps(token, payload) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return MasterStudentBridge.saveIntegrationProps(user, payload);
  });
}

function apiSyncCareFromMaster(token) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return MasterStudentBridge.syncCareFromMaster(user);
  });
}

function apiGetFatherChildren(token, fatherName) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return MasterStudentBridge.getFatherChildren(user, fatherName);
  });
}

function apiGetBlockStudents(token, blockLabel) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return MasterStudentBridge.getBlockStudents(user, blockLabel);
  });
}


function apiBulkSaveLeaders(token, items) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return People.bulkSave(user, items);
  });
}

function apiTestMasterSheet(token) {
  return safeRun_(function() {
    const user = Auth.requireSession(token);
    return MasterStudentBridge.testConnection(user);
  });
}

/* ==================== ANDROID APK / EXTERNAL REST BRIDGE (doPost) ==================== */

/**
 * የAndroid APK (Capacitor) መተግበሪያ ከApps Script ጋር በHTTPS POST እንዲገናኝ የሚያስችል ራውተር።
 * Request body: JSON { "fn": "apiBootstrap", "args": [token, ...] }
 */
function doPost(e) {
  let out;
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const req = JSON.parse(raw);
    const fnName = String(req.fn || '').trim();
    const args = Array.isArray(req.args) ? req.args : [];

    const allowedFns = {
      apiLogin: apiLogin,
      apiLogout: apiLogout,
      apiChangePasscode: apiChangePasscode,
      apiBootstrap: apiBootstrap,
      apiQuickAddTask: apiQuickAddTask,
      apiShiftTaskToTomorrow: apiShiftTaskToTomorrow,
      apiUpdateTaskStatus: apiUpdateTaskStatus,
      apiUpdateTask: apiUpdateTask,
      apiDeleteTask: apiDeleteTask,
      apiCreateHandoff: apiCreateHandoff,
      apiSavePerson: apiSavePerson,
      apiLogCall: apiLogCall,
      apiSendEncouragement: apiSendEncouragement,
      apiAckEncouragement: apiAckEncouragement,
      apiToggleExamMode: apiToggleExamMode,
      apiSubmitWeeklyReport: apiSubmitWeeklyReport,
      apiReviewReport: apiReviewReport,
      apiCreateMeeting: apiCreateMeeting,
      apiUpdateMeeting: apiUpdateMeeting,
      apiAddDecision: apiAddDecision,
      apiConvertDecisionToTask: apiConvertDecisionToTask,
      apiUpdateDecisionStatus: apiUpdateDecisionStatus,
      apiIssueDocNumber: apiIssueDocNumber,
      apiGetPlannerOverview: apiGetPlannerOverview,
      apiClarifyPlan: apiClarifyPlan,
      apiApprovePlan: apiApprovePlan,
      apiAddDailyBlock: apiAddDailyBlock,
      apiUpdateDailyBlock: apiUpdateDailyBlock,
      apiEveningRollover: apiEveningRollover,
      apiSaveWeeklyPlan: apiSaveWeeklyPlan,
      apiMarkNotifRead: apiMarkNotifRead,
      apiUpdateHandoffStatus: apiUpdateHandoffStatus,
      apiUpdateSettings: apiUpdateSettings,
      apiManageTriggers: apiManageTriggers,
      apiCreateBackup: apiCreateBackup,
      apiRunHealthCheck: apiRunHealthCheck,
      apiSeedMasterPlan: apiSeedMasterPlan,
      apiCreatePlan: apiCreatePlan,
      apiUpdatePlan: apiUpdatePlan,
      apiUpdatePlanStatus: apiUpdatePlanStatus,
      apiDeletePlan: apiDeletePlan,
      apiImportCareMembers: apiImportCareMembers,
      apiAssignCareMembers: apiAssignCareMembers,
      apiAutoDistributeCare: apiAutoDistributeCare,
      apiAutoCreateCareGroups: apiAutoCreateCareGroups,
      apiUpdateCareGroup: apiUpdateCareGroup,
      apiMoveMemberGroup: apiMoveMemberGroup,
      apiSendGroupChairReport: apiSendGroupChairReport,
      apiSendSubDeptDirective: apiSendSubDeptDirective,
      apiMarkCareMemberChecked: apiMarkCareMemberChecked,
      apiSaveBlockNolawi: apiSaveBlockNolawi,
      apiToggleBlockReported: apiToggleBlockReported,
      apiSyncNolawi: apiSyncNolawi,
      apiSaveConfessionFather: apiSaveConfessionFather,
      apiRequestPrayerSupport: apiRequestPrayerSupport,
      apiSendTelegramBroadcast: apiSendTelegramBroadcast,
      apiPing: apiPing,
      apiGetIntegrationProps: apiGetIntegrationProps,
      apiSaveIntegrationProps: apiSaveIntegrationProps,
      apiSyncCareFromMaster: apiSyncCareFromMaster,
      apiGetFatherChildren: apiGetFatherChildren,
      apiGetBlockStudents: apiGetBlockStudents,
      apiBulkSaveLeaders: apiBulkSaveLeaders,
      apiTestMasterSheet: apiTestMasterSheet
    };

    if (!allowedFns[fnName]) {
      out = { ok: false, error: 'ያልተፈቀደ API ጥሪ፦ ' + fnName };
    } else {
      out = allowedFns[fnName].apply(null, args);
    }
  } catch (err) {
    out = { ok: false, error: err && err.message ? err.message : String(err) };
  }

  return ContentService
    .createTextOutput(JSON.stringify(out))
    .setMimeType(ContentService.MimeType.JSON);
}
