/**
 * 13_MasterPlan2019Final.gs — የተጠናቀቀው የ2019 ዓ.ም የአባላት ጉዳይ ክፍል ዋና ዕቅድ
 * (80% ዋና ግቢ ስልታዊ ዕቅድ 36 ተግባራት + 20% ቤተሰብ ኅብረት፣ ዕቅበተ እምነት እና 8 ወቅታዊ 26 ተግባራት = 62 ተግባራት • 100,000 ብር (ለ3 ዙር የሕይወት ቀን ብቻ))
 */

function menuSeedMasterPlanFinal() {
  const ui = SpreadsheetApp.getUi();
  const ans = ui.alert(
    'የ2019 ዓ.ም የተጠናቀቀውን ዕቅድ መጫን',
    '14 ዋና ዕቅዶችን እና 62 ዝርዝር ተግባራትን (80% ዋና ግቢ + 20% ክፍላዊ/ወቅታዊ) ይጫን?\n(ቀድሞ የነበሩ የPLANS እና TASKS መዝገቦች በአዲሱ ይተካሉ)',
    ui.ButtonSet.YES_NO
  );
  if (ans !== ui.Button.YES) return;
  const chair = { person_id: 'PER-0001', full_name: 'ዋና ሰብሳቢ', system_role: APP_CONFIG.ROLES.CHAIR, dept_id: 'MAIN' };
  const res = MasterPlan2019Final.seed(chair, true);
  ui.alert(res.message);
}

const MasterPlan2019Final = {
  PLANS_DATA: [
  {
    "plan_id": "PLN-0001",
    "title_am": "[80%] 1. ተተኪ ሥራ አመራር ስልጠና (ደረጃ 1 እና 2 + ክረምት 20)",
    "expected_outcome": "40 ደረጃ 1 እና 6 ደረጃ 2 ተተኪ አመራሮችን + 20 የክረምት ሰልጣኞችን ማብቃት",
    "horizon": "ANNUAL",
    "dept_id": "DEP-04",
    "start_date": "2026-09-11",
    "due_date": "2027-07-05",
    "est_minutes": 360
  },
  {
    "plan_id": "PLN-0002",
    "title_am": "[80%] 2. መሠረታዊ የሕይወት ክህሎትና እውቀት ማጎልበት",
    "expected_outcome": "በሕይወት ክህሎት፣ በምክረ አበውና በመንፈሳዊ ጉዞ የዳበሩ አባላት",
    "horizon": "ANNUAL",
    "dept_id": "MAIN",
    "start_date": "2026-09-11",
    "due_date": "2027-07-05",
    "est_minutes": 360
  },
  {
    "plan_id": "PLN-0003",
    "title_am": "[80%] 3. የተመራቂ ተማሪዎች (GC) ድኅረ-ግቢ ልዩ መርሐ ግብራት",
    "expected_outcome": "100% የGC መጽሔት ተሳትፎ፣ 5 ማብቂያ ስልጠና እና 50 ምሩቃን ድኅረ-ግቢ ሽግግር",
    "horizon": "ANNUAL",
    "dept_id": "DEP-04",
    "start_date": "2026-09-11",
    "due_date": "2027-07-05",
    "est_minutes": 360
  },
  {
    "plan_id": "PLN-0004",
    "title_am": "[80%] 4. የአባላትን መንፈሳዊ ሕይወት ማሳደግ (ንስሐና ቁርባን)",
    "expected_outcome": "100% ንስሐ አባት እና ቢያንስ 15% የምሥጢረ ቁርባን ተሳታፊ አባላት",
    "horizon": "ANNUAL",
    "dept_id": "DEP-03",
    "start_date": "2026-09-11",
    "due_date": "2027-07-05",
    "est_minutes": 360
  },
  {
    "plan_id": "PLN-0005",
    "title_am": "[80%] 5. ቢያንስ 75% ኦርቶዶክሳውያንን አባል ማድረግና ማደራጀት",
    "expected_outcome": "ቢያንስ 75% ኦርቶዶክሳውያን ተማሪዎችን አባል ማድረግና በዲጂታል ዳታቤዝ ማደራጀት",
    "horizon": "ANNUAL",
    "dept_id": "DEP-01",
    "start_date": "2026-09-11",
    "due_date": "2027-07-05",
    "est_minutes": 360
  },
  {
    "plan_id": "PLN-0006",
    "title_am": "[80%] 6. የጽዋ መርሐ ግብራት ግንዛቤና ማስተባበር",
    "expected_outcome": "ወጥና የተቀናጀ ወርሐዊ የጽዋ መርሐ ግብር (2 የግንዛቤ ስልጠናዎች)",
    "horizon": "ANNUAL",
    "dept_id": "DEP-01",
    "start_date": "2026-09-11",
    "due_date": "2027-07-05",
    "est_minutes": 360
  },
  {
    "plan_id": "PLN-0007",
    "title_am": "[80%] 7. የአዳዲስ ተማሪዎች አቀባበል",
    "expected_outcome": "ወጥ የቅበላ ንድፈ ሀሳብ፣ ግብረ ኃይል እና የተጠናከረ የአዲስ አባላት መረጃ",
    "horizon": "ANNUAL",
    "dept_id": "MAIN",
    "start_date": "2026-09-11",
    "due_date": "2027-07-05",
    "est_minutes": 360
  },
  {
    "plan_id": "PLN-0008",
    "title_am": "[20%] 8. የጽ/ቤት አመራር፣ ኅብረት እና የውስጥ 8–10 ቡድኖች",
    "expected_outcome": "የተጠናከረ ጽ/ቤት፣ 3 የሕይወት ቀን (1 ታኅሣሥ + 2 ዐቢይ ጾም • 100,000 ብር)፣ 5 አዳር እና የ251 አገልጋዮች የ8–10 ቡድኖች ኅብረት",
    "horizon": "ANNUAL",
    "dept_id": "MAIN",
    "start_date": "2026-09-11",
    "due_date": "2027-07-05",
    "est_minutes": 360
  },
  {
    "plan_id": "PLN-0009",
    "title_am": "[20%] 9. በንስሐ አባት ጥላ ሥር የቤተሰብ ኅብረት ማኑዋል ትግበራ",
    "expected_outcome": "በ14 ንስሐ አባቶች ሥር ሙሉ የቤተሰብ ኅብረት ማኑዋል ትግበራ እና የGC Exit Exam ኅብረት",
    "horizon": "ANNUAL",
    "dept_id": "DEP-03",
    "start_date": "2026-09-11",
    "due_date": "2027-07-05",
    "est_minutes": 360
  },
  {
    "plan_id": "PLN-0010",
    "title_am": "[20%] 10. የዶርም ብሎኮች (ኖላዊ WKU)፣ አገልግሎት ስምሪት እና እንክብካቤ",
    "expected_outcome": "የዋና ግቢና ጉብሬ ብሎኮች ኖላዊ ክትትል፣ 200+ አገልጋይ ስምሪት እና የኢኮኖሚ ድጋፍ ቅብብሎሽ",
    "horizon": "ANNUAL",
    "dept_id": "DEP-01",
    "start_date": "2026-09-11",
    "due_date": "2027-07-05",
    "est_minutes": 360
  },
  {
    "plan_id": "PLN-0011",
    "title_am": "[20%] 11. ሁለንተናዊ የምክክር አገልግሎት፣ ጉባኤ አንስት/አዳም እና ወቅታዊ ኬዞች",
    "expected_outcome": "የምክክር ማዕከል፣ የእጮኝነት/ጓደኛ ኬዝ፣ ጉባኤ አንስት/አዳም እና የቤቲንግ/ሚዲያ ሱስ መከላከያ",
    "horizon": "ANNUAL",
    "dept_id": "DEP-02",
    "start_date": "2026-09-11",
    "due_date": "2027-07-05",
    "est_minutes": 360
  },
  {
    "plan_id": "PLN-0012",
    "title_am": "[20%] 12. የአገልግሎት ብቃት፣ የቤተሰብ መሪዎች እና ዘመናዊ ክህሎት ስልጠና",
    "expected_outcome": "የቤተሰብና ብሎክ መሪዎች ስልጠና፣ የተተኪ አመራር ተግባራዊ ልምምድ እና የዲጂታል/AI ክህሎት",
    "horizon": "ANNUAL",
    "dept_id": "DEP-04",
    "start_date": "2026-09-11",
    "due_date": "2027-07-05",
    "est_minutes": 360
  },
  {
    "plan_id": "PLN-0013",
    "title_am": "[20%] 13. የዲጂታል ቦት ሽፋን፣ ቤተ ጳውሎስ አፕ እና የማዕከል ሪፖርት",
    "expected_outcome": "የቴሌግራም ቦት ሽፋን 41%→80%+፣ የቤተ ጳውሎስ አፕ እና የሩብ ዓመት የማዕከል ዳታ ሪፖርት",
    "horizon": "ANNUAL",
    "dept_id": "DEP-05",
    "start_date": "2026-09-11",
    "due_date": "2027-07-05",
    "est_minutes": 360
  },
  {
    "plan_id": "PLN-0014",
    "title_am": "[20%] 14. የዕቅበተ እምነት መዋቅር፣ ቅኝት፣ ምላሽ እና ኬዝ አፈታት",
    "expected_outcome": "2 ን/ን/ክፍላት፣ የአፅራረ ቤ/ክ ቅኝት፣ 20 ደረጃ-ተኮር ስልጠና፣ «ኦርቶዶክሳዊ ምላሽ» እና 5-ደረጃ የአስተምህሮ ኬዝ አፈታት",
    "horizon": "ANNUAL",
    "dept_id": "DEP-06",
    "start_date": "2026-09-11",
    "due_date": "2027-07-05",
    "est_minutes": 360
  }
],

  TASKS_DATA: [
  {
    "task_id": "TSK-0001",
    "plan_id": "PLN-0001",
    "dept_id": "DEP-04",
    "title_am": "[80-1] ሠልጣኞችን መመልመል (60 ሠልጣኞች + 20 የክረምት ዋና ማዕከል ምልመላ) (60 (+20))",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0002",
    "plan_id": "PLN-0001",
    "dept_id": "DEP-04",
    "title_am": "[80-1] የስልጠና ጊዜ፣ ቦታ እና አሰልጣኝ ማዘጋጀት (100%)",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0003",
    "plan_id": "PLN-0001",
    "dept_id": "DEP-04",
    "title_am": "[80-1] ለዋና ግቢ 40 ተማሪዎች የተተኪ አመራር ደረጃ አንድ ስልጠና መስጠት (40)",
    "priority": "P0",
    "due_date": "2027-02-05",
    "est_minutes": 90
  },
  {
    "task_id": "TSK-0004",
    "plan_id": "PLN-0001",
    "dept_id": "DEP-04",
    "title_am": "[80-1] ለዋና ግቢ 6 ተማሪዎች የተተኪ አመራር ደረጃ ሁለት ስልጠና መስጠት (6)",
    "priority": "P1",
    "due_date": "2027-07-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0005",
    "plan_id": "PLN-0001",
    "dept_id": "DEP-04",
    "title_am": "[80-1] የደረጃ 1 እና 2 ስልጠና ውጤታማነት ክትትልና ግምገማ (100%)",
    "priority": "P1",
    "due_date": "2027-03-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0006",
    "plan_id": "PLN-0002",
    "dept_id": "MAIN",
    "title_am": "[80-2] የሀገር ውስጥ ግቢ ጉባኤያት ማደራጃ፣ አቅም ማጎልበቻና ክትትል ሥርዓት ሰነድን ማስገንዘብ (1)",
    "priority": "P1",
    "due_date": "2026-12-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0007",
    "plan_id": "PLN-0002",
    "dept_id": "DEP-04",
    "title_am": "[80-2] ለጠቅላላ አባላት በተለያዩ ርዕሰ ጉዳዮች ዙሪያ ስልጠና መስጠት (ዋና ግቢ 2 ዙር) (2)",
    "priority": "P1",
    "due_date": "2027-02-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0008",
    "plan_id": "PLN-0002",
    "dept_id": "DEP-04",
    "title_am": "[80-2] በወቅታዊ የቤተ ክርስቲያንና ሀገራዊ ጉዳዮች ዙሪያ 3 ጊዜ የውይይት መርሐ ግብር ማዘጋጀት (3)",
    "priority": "P1",
    "due_date": "2027-02-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0009",
    "plan_id": "PLN-0002",
    "dept_id": "DEP-04",
    "title_am": "[80-2] ለሥራ አስፈጻሚና ንዑሳን ክፍላት ተጠሪዎች በ5 ርዕሰ ጉዳዮች ስልጠና መስጠት (5)",
    "priority": "P1",
    "due_date": "2027-02-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0010",
    "plan_id": "PLN-0002",
    "dept_id": "DEP-02",
    "title_am": "[80-2] ለአባላት አቅም ማሳደጊያ 3 የምክረ አበው መርሐ ግብራትን ማዘጋጀት (3)",
    "priority": "P1",
    "due_date": "2027-02-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0011",
    "plan_id": "PLN-0002",
    "dept_id": "DEP-01",
    "title_am": "[80-2] አባላትን ያሳተፈ 3 ወደ ገጠር ቤተ ክርስቲያን መንፈሳዊ ጉዞ ማዘጋጀት (3)",
    "priority": "P1",
    "due_date": "2027-03-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0012",
    "plan_id": "PLN-0002",
    "dept_id": "MAIN",
    "title_am": "[80-2] መደበኛ እና ኢ-መደበኛ መርሐ ግብራትን በተያዘላቸው ጊዜ እና ጥራት ማከናወን (100%)",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0013",
    "plan_id": "PLN-0003",
    "dept_id": "DEP-05",
    "title_am": "[80-3] በምረቃ መጽሔት የሚወጡ አባላትን በመስፈርቱ ገምግሞ በሥራ አስፈጻሚ ማጽደቅ (100%)",
    "priority": "P1",
    "due_date": "2027-04-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0014",
    "plan_id": "PLN-0003",
    "dept_id": "DEP-05",
    "title_am": "[80-3] 100% የተመራቂዎች የመጽሔት ተሳትፎና ሙሉ መረጃ ማጠናቀር (ከጽ/ቤት ጋር የጋራ ጭምር) (100%)",
    "priority": "P1",
    "due_date": "2027-03-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0015",
    "plan_id": "PLN-0003",
    "dept_id": "DEP-04",
    "title_am": "[80-3] ለእጩ ምሩቃን (GC) በ5 ርዕሰ ጉዳዮች የአቅም ማጎልበቻና ማብቂያ ሥልጠና መስጠት (5)",
    "priority": "P0",
    "due_date": "2027-02-05",
    "est_minutes": 90
  },
  {
    "task_id": "TSK-0016",
    "plan_id": "PLN-0003",
    "dept_id": "DEP-04",
    "title_am": "[80-3] ከማዕከሉ አባላት ጋር የድኅረ-ግቢ የልምድ ልውውጥ መርሐ ግብር (50 ምሩቃን የአገልግሎት ልምድ) (1 (50 ምሩቃን))",
    "priority": "P1",
    "due_date": "2027-03-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0017",
    "plan_id": "PLN-0004",
    "dept_id": "DEP-03",
    "title_am": "[80-4] ሁሉንም የግቢ ጉባኤ አባላት ንስሐ አባት እንዲኖራቸው ማድረግና መከታተል (100%)",
    "priority": "P0",
    "due_date": "2027-01-05",
    "est_minutes": 90
  },
  {
    "task_id": "TSK-0018",
    "plan_id": "PLN-0004",
    "dept_id": "DEP-03",
    "title_am": "[80-4] ንስሐ ተኮር ስልጠናዎችንና ምክረ አበው መርሐ ግብራትን ማካሄድ (ዋና ግቢ 2 ዙር) (2)",
    "priority": "P1",
    "due_date": "2027-02-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0019",
    "plan_id": "PLN-0004",
    "dept_id": "DEP-03",
    "title_am": "[80-4] ወርሐዊ የንስሐ አባቶችና ልጆች ቀን (በ4ኛው ሳምንት ጠቅላላ ጉባኤ) ማከናወን (100%)",
    "priority": "P0",
    "due_date": "2027-01-05",
    "est_minutes": 90
  },
  {
    "task_id": "TSK-0020",
    "plan_id": "PLN-0004",
    "dept_id": "DEP-03",
    "title_am": "[80-4] ቢያንስ 15% የግቢ ጉባኤ አባላት የምሥጢረ ቁርባን ተሳታፊ እንዲሆኑ መሥራት (15%)",
    "priority": "P0",
    "due_date": "2027-01-05",
    "est_minutes": 90
  },
  {
    "task_id": "TSK-0021",
    "plan_id": "PLN-0004",
    "dept_id": "DEP-03",
    "title_am": "[80-4] በንስሐ ሕይወት ካሉ ወንድሞች/እህቶች ጋር 2 ዙር የልምድ ልውውጥ ማዘጋጀት (2)",
    "priority": "P1",
    "due_date": "2027-02-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0022",
    "plan_id": "PLN-0004",
    "dept_id": "DEP-03",
    "title_am": "[80-4] ለሁሉም አባላት ወርሐዊ የትምህርተ ንስሐ መርሐ ግብር ማዘጋጀት (100%)",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0023",
    "plan_id": "PLN-0005",
    "dept_id": "DEP-05",
    "title_am": "[80-5] የግቢው ኦርቶዶክሳውያን ተማሪዎችን ቁጥርና መረጃ ከሌሎች ጋር በንጽጽር ማደራጀት (100%)",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0024",
    "plan_id": "PLN-0005",
    "dept_id": "DEP-03",
    "title_am": "[80-5] ሁሉንም የግቢ ጉባኤ አባላት በንስሐ አባት ጥላ ሥር በቤተሰብ መዋቅር ማስገባትና መከታተል (100%)",
    "priority": "P0",
    "due_date": "2027-01-05",
    "est_minutes": 90
  },
  {
    "task_id": "TSK-0025",
    "plan_id": "PLN-0005",
    "dept_id": "DEP-01",
    "title_am": "[80-5] ወደ ግቢ ጉባኤ ለማይመጡ ተማሪዎች 2 ፕሮጀክቶችን ቀርጾ መሥራት (2)",
    "priority": "P1",
    "due_date": "2027-02-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0026",
    "plan_id": "PLN-0005",
    "dept_id": "MAIN",
    "title_am": "[80-5] አባላት በሁሉም ክፍላት እንደ ፍላጎታቸው ገብተው የሚያገለግሉበትን ምደባ መፍጠር (100%)",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0027",
    "plan_id": "PLN-0005",
    "dept_id": "DEP-05",
    "title_am": "[80-5] የአባላትን አጠቃላይ መረጃ (ተሳትፎ፣ ንስሐ፣ ኮርስ) በባች፣ ዲፓርትመንትና ጾታ ማደራጀት (100%)",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0028",
    "plan_id": "PLN-0005",
    "dept_id": "DEP-05",
    "title_am": "[80-5] ከማዕከልና ከሌሎች ግቢ ጉባኤያት የሚመጡ ወቅታዊ መረጃዎችን ለአባላት በወቅቱ ማድረስ (100%)",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0029",
    "plan_id": "PLN-0005",
    "dept_id": "DEP-04",
    "title_am": "[80-5] ከዋና ማዕከል ለአባላት በቨርቹዋል ስልጠና ማሰጠት (ዋና ግቢ 2 ጊዜ) (2)",
    "priority": "P1",
    "due_date": "2027-02-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0030",
    "plan_id": "PLN-0005",
    "dept_id": "MAIN",
    "title_am": "[80-5] ከትምህርት ክፍል ጋር በመሆን በወር 1 ጊዜ የአንድነት መርሐ ግብር ማዘጋጀት (100%)",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0031",
    "plan_id": "PLN-0006",
    "dept_id": "DEP-01",
    "title_am": "[80-6] ስለ ጽዋ ሥርዓትና ምንነት 2 ጊዜ የግንዛቤ ማስጨበጫ ስልጠና መስጠት (2)",
    "priority": "P1",
    "due_date": "2027-05-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0032",
    "plan_id": "PLN-0006",
    "dept_id": "DEP-01",
    "title_am": "[80-6] በየወሩ የሚከናወነውን የግቢ ጉባኤው የጽዋ መርሐ ግብር ማስተባበር (100%)",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0033",
    "plan_id": "PLN-0006",
    "dept_id": "DEP-01",
    "title_am": "[80-6] ከግቢ ጉባኤው ዕውቅና ውጪ ያሉ የጽዋ መርሐ ግብራትን ለይቶ ወደ ግቢ ጉባኤው ማቀላቀል (100%)",
    "priority": "P1",
    "due_date": "2027-02-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0034",
    "plan_id": "PLN-0007",
    "dept_id": "MAIN",
    "title_am": "[80-7] ከማዕከሉ ጋር በመሆን የአቀባበል ግብረ ኃይል ማቋቋም (100%)",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0035",
    "plan_id": "PLN-0007",
    "dept_id": "MAIN",
    "title_am": "[80-7] ወጥነት ያለው 1 የቅበላ ንድፈ ሀሳብ (የድርጊት መርሐ ግብር) ማዘጋጀት (1)",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0036",
    "plan_id": "PLN-0007",
    "dept_id": "DEP-05",
    "title_am": "[80-7] በቅበላ የተገኙ አዳዲስ አባላትን መረጃ ማቀናጀትና ተሳትፏቸውን ማስቀጠል (100%)",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0037",
    "plan_id": "PLN-0008",
    "dept_id": "MAIN",
    "title_am": "[20-8] 6ቱን ንዑሳን ክፍላት ማደራጀት፣ 18 የስብሰባ አጀንዳዎች፣ 3 የሩብ ዓመት ሪፖርቶች እና የ2020 ዕቅድ ማዘጋጀት (18 ስብሰባ / 3 ሪፖርት)",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0038",
    "plan_id": "PLN-0008",
    "dept_id": "MAIN",
    "title_am": "[20-8] የውስጥ 251 አገልጋዮችን በየንዑስ ክፍላቸው በ8–10 ቡድን አደራጅቶ ሳምንታዊ ጸሎት፣ ካፌ፣ ቤ/ክና ስብሰባ ማስተባበር (100% (251 አባላት))",
    "priority": "P0",
    "due_date": "2027-01-05",
    "est_minutes": 90
  },
  {
    "task_id": "TSK-0039",
    "plan_id": "PLN-0008",
    "dept_id": "MAIN",
    "title_am": "[20-8] ለክፍሉ 3 እና ከሌሎች ክፍላት ጋር 2 የአዳር መርሐ ግብራት + በትምህርትና በአገልግሎት ለበረቱ ተማሪዎች ዕውቅና (5 አዳር + ዕውቅና)",
    "priority": "P1",
    "due_date": "2027-02-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0040",
    "plan_id": "PLN-0008",
    "dept_id": "MAIN",
    "title_am": "[20-8] ለግቢ ጉባኤ ተማሪዎችና ለክፍሉ አባላት 3 ዙር የሕይወት ቀን (ምሥጢረ ቁርባን) ማስተባበር — 1 ታኅሣሥ + 2 ዐቢይ ጾም (100,000 ብር)",
    "priority": "P0",
    "due_date": "2027-01-05",
    "est_minutes": 90
  },
  {
    "task_id": "TSK-0041",
    "plan_id": "PLN-0009",
    "dept_id": "DEP-03",
    "title_am": "[20-9] በ14 ንስሐ አባቶች ሥር 3 ተወካዮችን (ሰብሳቢ፣ ምክትል፣ ጸሐፊ) እና 15–19 ቤተሰቦችን (1 አባት+1 እናት+7–8 ልጆች+2 ተጠባባቂ) በአባሪ 1 ማዋቀር (100% (14 አባቶች))",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0042",
    "plan_id": "PLN-0009",
    "dept_id": "DEP-03",
    "title_am": "[20-9] ባለ 4 ሳምንት ዑደት (ትስስር፣ አካዳሚክ፣ መንፈሳዊ፣ ወርሐዊ ጉባኤ) እና የ60 ደቂቃ ውይይት በተጣራ ማዕከላዊ መመሪያ (አባሪ 7) መምራት (100% (3/ወር + 1 ጉባኤ))",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0043",
    "plan_id": "PLN-0009",
    "dept_id": "DEP-03",
    "title_am": "[20-9] የቤተሰብ መሪዎችና ተወካዮች የአገልግሎት ቃል ኪዳን (አባሪ 6)፣ ወርሃዊ ሪፖርት (አባሪ 3)፣ የሴሚስተር ግምገማ (አባሪ 8) እና ርክክብ (አባሪ 4) (8 ወርሃዊ + 2 ግምገማ)",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0044",
    "plan_id": "PLN-0009",
    "dept_id": "DEP-03",
    "title_am": "[20-9] የንስሐ አባቶችን ቁጥር ማሳደግ፣ የውይይት መድረክ ማመቻቸት እና በንስሐ አባት ሥር የተመራቂዎች (GC) ኅብረት ለመውጫ ፈተና (Exit Exam) ድጋፍ ማጠናከር (100% (GC ኅብረት))",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0045",
    "plan_id": "PLN-0010",
    "dept_id": "DEP-01",
    "title_am": "[20-10] በዋና ግቢ (ምድር፣ 1ኛ፣ 2ኛ ፎቅ) እና ጉብሬ ብሎኮች ቋሚ ተወካዮችን አደራጅቶ የ14 ቀን የዝምታ ራዳርና የብሎክ ሱታፌ ጥናት ማካሄድ (100% ብሎኮች)",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0046",
    "plan_id": "PLN-0010",
    "dept_id": "DEP-01",
    "title_am": "[20-10] 200+ አባላትን ጸጋቸውን በመለየት ወደ አገልግሎት ንዑሳን ክፍላት ማስገባት እና የሽኝት መርሐ ግብራትን (ጠቅላላ 1 + GC 2) ማዘጋጀት (200 አባላት / 3 ሽኝት)",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0047",
    "plan_id": "PLN-0010",
    "dept_id": "DEP-01",
    "title_am": "[20-10] በመንፈሰ ርኩስ ለሚታመሙ አባላት የ7ቱም ዕለታት የዲያቆናት ጸሎትና እንክብካቤ ኮሚቴ ማስተባበር (100% (7 ዕለታት))",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0048",
    "plan_id": "PLN-0010",
    "dept_id": "DEP-01",
    "title_am": "[20-10] በኑሮ ውድነትና ኢኮኖሚ ጫና ትምህርት የማቋረጥ ስጋት ያለባቸውን አባላት በምስጢር (አባሪ 5) ለይቶ ከበጎ አድራጎት ክፍል ጋር ማገናኘት (10+ አባላት)",
    "priority": "P0",
    "due_date": "2027-01-05",
    "est_minutes": 90
  },
  {
    "task_id": "TSK-0049",
    "plan_id": "PLN-0011",
    "dept_id": "DEP-02",
    "title_am": "[20-11] ቋሚ የምክክር ማዕከልና የባለሙያ/ሳይኮሎጂ አማካሪዎች ዝርዝር ማደራጀት፤ የቀለም ትምህርት እገዛ የሚሰጡና የሚሹትን ማገናኘት (100% (100+ አባላት))",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0050",
    "plan_id": "PLN-0011",
    "dept_id": "DEP-02",
    "title_am": "[20-11] የእጮኝነት/ጾታ ኬዞችን፣ የጓደኛ/ቤተሰብ ተጽዕኖን፣ ሱስንና ከኮርስ/አገልግሎት የጠፉ 50+ አባላትን በምስጢር (ባለ 3 የስጋት ደረጃ) መምከር (50+ አባላት)",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0051",
    "plan_id": "PLN-0011",
    "dept_id": "DEP-02",
    "title_am": "[20-11] ጉባኤ አንስት (4 ዙር)፣ ጉባኤ አዳም (4 ዙር) እና ተጨማሪ ምክረ አበው (እስከ 8 ዙር) ማዘጋጀት (4 አንስት + 4 አዳም)",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0052",
    "plan_id": "PLN-0011",
    "dept_id": "DEP-02",
    "title_am": "[20-11] የማኅበራዊ ሚዲያ ሱስ፣ የዲጂታል ፈተና እና የኦንላይን ቤቲንግ (ቁማር) መከላከያ የግንዛቤ መድረክና ምክር ማካሄድ (2)",
    "priority": "P1",
    "due_date": "2027-02-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0053",
    "plan_id": "PLN-0012",
    "dept_id": "DEP-04",
    "title_am": "[20-12] ለቤተሰብ አባቶችና እናቶች፣ ለንስሐ ተወካዮች፣ ለብሎክ/ክላስ ተወካዮች እና ለሁሉም ንዑሳን ክፍላት መደበኛ የአገልግሎት ስልጠና መስጠት (4 ዙር)",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0054",
    "plan_id": "PLN-0012",
    "dept_id": "DEP-04",
    "title_am": "[20-12] የተጠባባቂ ቤተሰብ መሪዎችን፣ የ8–10 ቡድን መሪዎችን እና የተተኪ አመራር ሰልጣኞችን በተግባር ሥራ ውስጥ በማሳተፍ ለ2020 ሽግግር ማብቃት (100%)",
    "priority": "P0",
    "due_date": "2027-02-05",
    "est_minutes": 90
  },
  {
    "task_id": "TSK-0055",
    "plan_id": "PLN-0012",
    "dept_id": "DEP-04",
    "title_am": "[20-12] ከአባላት ፍላጎት የተሰበሰቡ ወቅታዊ የሕይወት፣ የጥናት እና የዲጂታል/AI ክህሎት ስልጠናዎችን ማመቻቸት (3)",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0056",
    "plan_id": "PLN-0013",
    "dept_id": "DEP-05",
    "title_am": "[20-13] የቴሌግራም ቦት (@WKUGG_19_Bot) ተጠቃሚነትን ከ41% ወደ 80%+ ማሳደግና የSMS/ዲጂታል ቅስቀሳ ማጠናከር (80%+)",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0057",
    "plan_id": "PLN-0013",
    "dept_id": "DEP-05",
    "title_am": "[20-13] የ251 የክፍሉንና የ2,500+ የግቢ ጉባኤ አባላትን መረጃ በቤተ ጳውሎስ አፕ ማዘመንና በየሩብ ዓመቱ ለማዕከሉ መላክ (3 ሩብ ዓመት)",
    "priority": "P1",
    "due_date": "2027-03-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0058",
    "plan_id": "PLN-0014",
    "dept_id": "DEP-06",
    "title_am": "[20-14] 2 ን/ን/ክፍላትን (መምህራንና መረጃ)፣ 9 አመራር + 36+ ሚስጥራዊ አባላት ማዋቀር፣ 10 ወርሃዊ ስብሰባ፣ 2 ToT ስልጠና እና 50+ ተተኪ ምልመላ (10 ስብሰባ / 2 ToT / 50+ ተተኪ)",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0059",
    "plan_id": "PLN-0014",
    "dept_id": "DEP-06",
    "title_am": "[20-14] በግቢው ያለውን የአፅራረ ቤተ ክርስቲያን እንቅስቃሴ (ፕሮቴስታንት/ተሃድሶ፣ እስልምና፣ ኢቲዝም፣ ቅባት፣ ዋቄፈና) መቃኘትና በጥያቄ ሳጥን መረጃ መሰብሰብ (100%)",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0060",
    "plan_id": "PLN-0014",
    "dept_id": "DEP-06",
    "title_am": "[20-14] መጻሕፍትን ማጥናት፣ 4 ጊዜ ጥያቄዎችን መበተን፣ 2 እምነታዊ ጽሑፎችን ማሰራጨት እና ወርሐዊ «ኦርቶዶክሳዊ ምላሽ» በዲጂታል ማቅረብ (4 ጥያቄ / 2 ጽሑፍ / ወርሐዊ ምላሽ)",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0061",
    "plan_id": "PLN-0014",
    "dept_id": "DEP-06",
    "title_am": "[20-14] ለሪሚዲያል፣ አዳዲስና ነባር ተማሪዎች 20 ደረጃ-ተኮር ትምህርት/ስልጠና (2/ወር)፣ ወቅታዊ የቤ/ክ ፈተናዎች መድረክ እና ነባር-ለአዲስ Mentor ምደባ (20 (2/ወር))",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  },
  {
    "task_id": "TSK-0062",
    "plan_id": "PLN-0014",
    "dept_id": "DEP-06",
    "title_am": "[20-14] የአስተምህሮና የእምነት ጥያቄ ኬዞችን ብቻ በባለ 5 ደረጃ Flowchart (መለየት→መመዝገብ→ትንተና→መምህር ምደባ→ማጠቃለል) መፍታት እና ወርሐዊ M&E ግምገማ (100% (አስተምህሮ ኬዝ ብቻ))",
    "priority": "P1",
    "due_date": "2027-01-05",
    "est_minutes": 60
  }
],

  DEFAULT_BLOCKS: [
    ['BLK-0001', 'ዋና ግቢ — ወንዶች ብሎክ 201–210', 'ዋና ግቢ', 'ወንድ'],
    ['BLK-0002', 'ዋና ግቢ — ወንዶች ብሎክ 211–220', 'ዋና ግቢ', 'ወንድ'],
    ['BLK-0003', 'ዋና ግቢ — ወንዶች ብሎክ 221–230', 'ዋና ግቢ', 'ወንድ'],
    ['BLK-0004', 'ዋና ግቢ — ሴቶች ብሎክ 231–240', 'ዋና ግቢ', 'ሴት'],
    ['BLK-0005', 'ዋና ግቢ — ሴቶች ብሎክ 241–250', 'ዋና ግቢ', 'ሴት'],
    ['BLK-0006', 'ጉብሬ ካምፓስ — ወንዶች ዶርም', 'ጉብሬ', 'ወንድ'],
    ['BLK-0007', 'ጉብሬ ካምፓስ — ሴቶች ዶርም', 'ጉብሬ', 'ሴት']
  ],

  DEFAULT_FATHERS: [
    'ቀሲስ 1 (ንስሐ አባት)', 'ቀሲስ 2 (ንስሐ አባት)', 'ቀሲስ 3 (ንስሐ አባት)', 'ቀሲስ 4 (ንስሐ አባት)',
    'ቀሲስ 5 (ንስሐ አባት)', 'ቀሲስ 6 (ንስሐ አባት)', 'ቀሲስ 7 (ንስሐ አባት)', 'ቀሲስ 8 (ንስሐ አባት)',
    'ቀሲስ 9 (ንስሐ አባት)', 'ቀሲስ 10 (ንስሐ አባት)', 'ቀሲስ 11 (ንስሐ አባት)', 'ቀሲስ 12 (ንስሐ አባት)',
    'ቀሲስ 13 (ንስሐ አባት)', 'ቀሲስ 14 (ንስሐ አባት)'
  ],

  seed: function(user, replaceOld) {
    if (user.system_role !== APP_CONFIG.ROLES.CHAIR) {
      throw new Error('የ2019 ዓ.ም ዋና ዕቅድ መጫን የሚችለው ዋና ሰብሳቢው ብቻ ነው።');
    }
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(APP_CONFIG.LOCK_TIMEOUT_MS)) {
      throw new Error('ሲስተሙ በሌላ ጽሑፍ ተይዟል። ከጥቂት ሰከንዶች በኋላ ደግመው ይሞክሩ።');
    }
    try {
      const ss = getSpreadsheet_();
      const now = nowIso_();
      const ownerId = user.person_id || 'PER-0001';

      // 1. Write PLANS in one fast batch
      const pSh = ss.getSheetByName(APP_CONFIG.SHEETS.PLANS);
      if (!pSh) throw new Error('PLANS ሽት አልተገኘም — መጀመሪያ setupLeadershipOS ያስኪዱ።');
      const pHeaders = pSh.getRange(1, 1, 1, pSh.getLastColumn()).getValues()[0].map(function(h) { return String(h || '').trim(); });
      if (replaceOld && pSh.getLastRow() > 1) {
        pSh.getRange(2, 1, pSh.getLastRow() - 1, pHeaders.length).clearContent();
      }
      const pStartRow = replaceOld ? 2 : (pSh.getLastRow() + 1);
      const pRows = this.PLANS_DATA.map(function(pl) {
        const obj = {
          plan_id: pl.plan_id,
          title_am: pl.title_am,
          expected_outcome: pl.expected_outcome,
          horizon: pl.horizon,
          dept_id: pl.dept_id,
          owner_id: ownerId,
          start_date: pl.start_date,
          due_date: pl.due_date,
          est_minutes: pl.est_minutes,
          status: 'ACTIVE',
          approved_by: ownerId,
          created_at: now
        };
        return pHeaders.map(function(h) { return obj[h] !== undefined ? obj[h] : ''; });
      });
      pSh.getRange(pStartRow, 1, pRows.length, pHeaders.length).setValues(pRows);
      Db.invalidate(APP_CONFIG.SHEETS.PLANS);

      // 2. Write TASKS in one fast batch
      const tSh = ss.getSheetByName(APP_CONFIG.SHEETS.TASKS);
      if (!tSh) throw new Error('TASKS ሽት አልተገኘም።');
      const tHeaders = tSh.getRange(1, 1, 1, tSh.getLastColumn()).getValues()[0].map(function(h) { return String(h || '').trim(); });
      if (replaceOld && tSh.getLastRow() > 1) {
        tSh.getRange(2, 1, tSh.getLastRow() - 1, tHeaders.length).clearContent();
      }
      const tStartRow = replaceOld ? 2 : (tSh.getLastRow() + 1);
      const tRows = this.TASKS_DATA.map(function(tk) {
        const obj = {
          task_id: tk.task_id,
          plan_id: tk.plan_id,
          dept_id: tk.dept_id,
          title_am: tk.title_am,
          owner_id: ownerId,
          priority: tk.priority,
          due_date: tk.due_date,
          est_minutes: tk.est_minutes,
          depends_on_id: '',
          status: 'OPEN',
          is_fixed: false,
          created_by: ownerId,
          created_at: now,
          completed_at: ''
        };
        return tHeaders.map(function(h) { return obj[h] !== undefined ? obj[h] : ''; });
      });
      tSh.getRange(tStartRow, 1, tRows.length, tHeaders.length).setValues(tRows);
      Db.invalidate(APP_CONFIG.SHEETS.TASKS);

      // 3. Seed starter BLOCKS_NOLAWI only if empty (preserve existing edits)
      const bSh = ss.getSheetByName(APP_CONFIG.SHEETS.BLOCKS_NOLAWI);
      if (bSh && bSh.getLastRow() < 2) {
        const bHeaders = bSh.getRange(1, 1, 1, bSh.getLastColumn()).getValues()[0].map(function(h) { return String(h || '').trim(); });
        const bRows = this.DEFAULT_BLOCKS.map(function(b) {
          const obj = {
            block_id: b[0], label_am: b[1], campus_zone: b[2], gender_type: b[3],
            rep_name: '', rep_phone: '', nolawi_reported: false, last_report_date: '', notes: '', updated_at: now
          };
          return bHeaders.map(function(h) { return obj[h] !== undefined ? obj[h] : ''; });
        });
        bSh.getRange(2, 1, bRows.length, bHeaders.length).setValues(bRows);
        Db.invalidate(APP_CONFIG.SHEETS.BLOCKS_NOLAWI);
      }

      // 4. Seed 14 starter CONFESSION_FATHERS only if empty (preserve existing edits)
      const fSh = ss.getSheetByName(APP_CONFIG.SHEETS.CONFESSION_FATHERS);
      if (fSh && fSh.getLastRow() < 2) {
        const fHeaders = fSh.getRange(1, 1, 1, fSh.getLastColumn()).getValues()[0].map(function(h) { return String(h || '').trim(); });
        const fRows = this.DEFAULT_FATHERS.map(function(fname, idx) {
          const obj = {
            father_id: 'FTH-' + String(idx + 1).padStart(3, '0'),
            father_name: fname, rep_names: '', total_children: 0, families_count: 15,
            confessed_count: 0, communion_count: 0, last_gubae_date: '', family_followup_ok: false,
            notes: 'በንስሐ አባት ጥላ ሥር 3 ተወካዮች + 15–19 ቤተሰቦች + GC ኅብረት', updated_at: now
          };
          return fHeaders.map(function(h) { return obj[h] !== undefined ? obj[h] : ''; });
        });
        fSh.getRange(2, 1, fRows.length, fHeaders.length).setValues(fRows);
        Db.invalidate(APP_CONFIG.SHEETS.CONFESSION_FATHERS);
      }

      Audit.log(user, 'MASTER_PLAN_2019_FINAL_SEED', 'PLANS', '2019_FINAL',
        pRows.length + ' ዋና ዕቅዶች እና ' + tRows.length + ' ተግባራት (80% ዋና ግቢ + 20% ክፍላዊ/ወቅታዊ) ተጭነዋል');

      return {
        plans_count: pRows.length,
        tasks_count: tRows.length,
        message: 'የ2019 ዓ.ም የተጠናቀቀው ዕቅድ ተጭኗል፦ ' + pRows.length + ' ዋና ዕቅዶች እና ' + tRows.length + ' ዝርዝር ተግባራት (80% ዋና ግቢ + 20% ክፍላዊ/ወቅታዊ)!'
      };
    } finally {
      lock.releaseLock();
    }
  }
};
