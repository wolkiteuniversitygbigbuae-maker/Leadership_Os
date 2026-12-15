# Leadership OS — የአመራር ማዕከል (Phase 4 & 5 — ሙሉ ሥርዓት)

የወልቂጤ ዩኒቨርሲቲ ግቢ ጉባኤ የአባላት ጉዳይ ክፍል **ዜሮ-ወጪ (Zero-Cost)** የተሟላ የአመራር ሥርዓት።
የተገነባው በ **Google Sheets (15 ሽቶች) + Google Apps Script + HTML Service + Vanilla JS + GitHub + `clasp`** ላይ ብቻ ነው።

## የተጠናቀቁ 16 ሞጁሎች
1. ዋና ዳሽቦርድ (Top 3፣ የዛሬ ሰሌዳ፣ ያለፈባቸው፣ ነጻ ጊዜ፣ የ6ቱ ክፍላት ሂደት፣ የፈተና ሰሞን ሞድ)
2. የአማርኛ ዕቅድ ማብራሪያ ረዳት (Rule-Based Smart Planner — ያለ Paid AI API)
3. ሳምንታዊ ፕላነርና ግምገማ (`WEEKLY_PLAN`)
4. ዕለታዊ Time-Block ከግጭት መፈተሻ (Overlap Detector) እና 1-ንካ Evening Rollover
5. የሰዎች መዝገብ እና የስልክ ጥሪ መቆጣጠሪያ (`tel:` dialer — ለሰብሳቢ ብቻ)
6. የ6ቱ ክፍላት አስተዳደር (እያንዳንዳቸው 3 አመራሮች፦ `SUB_HEAD`, `SUB_DEPUTY`, `SUB_SECRETARY`)
7. የሥራ ውክልናና ፈጣን ማስገቢያ (`P0–P3` ከቋሚ ቀጠሮ ጥበቃ ጋር)
8. የዘመናዊ ጸሐፊ መሥሪያ ማዕከል (6-Dept ራዳር፣ 1-ክሊክ ሳምንታዊ/ሩብ ሪፖርት፣ ቃለ ጉባኤ፣ ውሳኔ → ተግባር፣ የደብዳቤ ቁጥር)
9. ምስጢር ጠባቂ ቅብብሎሽ (`HND-xxxx` — ወደ ምክክር/ዕቅበተ እምነት ያለ ምስጢር መፍሰስ)
10. የልጆችና የአገልጋዮች ማበረታቻ ማዕከል (In-App ባነር + ቴሌግራም/SMS ረቂቅ)
11. አውቶማቲክ ማንቂያዎች (2 Time-Driven Triggers — ጠዋት 7:00 እና ማታ 20:00 EAT)
12. የአፈጻጸም ትንታኔ (Analytics) + 1-ክሊክ Google Drive Snapshot እና JSON Backup
13. የ15 ሽቶች የዳታ ጤንነት ፍተሻ (Data Health Audit)
14. የደኅንነት ቁጥጥር (Server-Side SHA-256 + Salt RBAC፣ Self-Service Passcode መቀየሪያ እና `AUDIT_LOG`)

## ፈጣን ማዘመኛ (PowerShell — `clasp` + GitHub)
```powershell
clasp push -f
git add .
git commit -m "Phase 4 & 5: Complete Leadership OS (Triggers, Backup, Analytics, Minutes & Security)"
git push origin main
```
