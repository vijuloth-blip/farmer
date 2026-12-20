(function (w) {
  const STORE_KEY = "smart_krishi_state_v21";

  function initialState() {
    return {
      lang: "en",
      route: "/login",
      session: {
        role: "FARMER",
        userId: 6,
        code: "SK-KA-2024-892",
        name: "Venkatesh Naik",
        tokenVersion: 1,
        stepUpVerifiedAt: 0,
        lastSync: "Just now",
        offlineQueueCount: 0,
        photoCompress: true,
        offlineGpsCache: true,
        autoTranslate: true,
        pestAlerts: true
      },
      securityPolicy: {
        globalStaff2fa: true,
        globalFarmer2fa: true,
        sessionTimeoutMin: 30,
        maxFailedLogins: 5,
        lockoutMin: 30,
        ipGuardEnabled: true,
        passkeyWebauthnEnabled: true,
        anomalyAlertsEnabled: true,
        staffPwdRotationDays: 90,
        nextEmpSeq: 49
      },
      securityStatsExtra: {
        resetsLast30dStaff: 11,
        resetsLast30dFarmer: 31,
        blockedThreats: 7,
        ipLockouts: 2
      },
      users: [
        { id: 1, code: "SUP-DVG-000", name: "S. Deshmukh", role: "SUPER_ADMIN", roleLabel: "Super Admin", block: "All Blocks", status: "Active", is2faOverride: true, forcePwdChange: false, tokenVersion: 1, email: "superadmin@smartkrishi.gov.in" },
        { id: 2, code: "ADM-DVG-001", name: "A. Kulkarni", role: "DISTRICT_ADMIN", roleLabel: "District Admin", block: "Davangere (6 Blocks)", status: "Active", is2faOverride: true, forcePwdChange: false, tokenVersion: 1, email: "kulkarni@smartkrishi.gov.in" },
        { id: 3, code: "EMP-DVG-042", name: "Dr. S. Patil", role: "FIELD_OFFICER", roleLabel: "Field Officer", block: "Dvg Rural & Harihar", status: "Active", is2faOverride: true, forcePwdChange: false, tokenVersion: 1, email: "patil@smartkrishi.gov.in" },
        { id: 4, code: "EMP-DVG-019", name: "M. Gowda", role: "MANDI_OPERATOR", roleLabel: "Mandi Op.", block: "Davangere APMC", status: "Active", is2faOverride: true, forcePwdChange: false, tokenVersion: 1, email: "gowda@smartkrishi.gov.in" },
        { id: 5, code: "EMP-DVG-031", name: "R. Naik", role: "AGRONOMIST", roleLabel: "Agronomist", block: "Honnali & Channagiri", status: "Active", is2faOverride: true, forcePwdChange: false, tokenVersion: 1, email: "naik.agro@smartkrishi.gov.in" },
        { id: 6, code: "SK-KA-2024-892", name: "Venkatesh Naik", role: "FARMER", roleLabel: "Farmer", block: "Davangere Rural", village: "Malebennur", acres: 12.5, crops: "Paddy, Maize, Cotton", kyc: "VERIFIED", status: "Active", is2faOverride: true, bankLast4: "4821", aadhaarLast4: "8921", surveyNo: "118/1", ledgerNet: 524300, forcePwdChange: false, tokenVersion: 1, email: "v.naik.farmer@gmail.com" },
        { id: 7, code: "SK-KA-2024-914", name: "Savitha Devi", role: "FARMER", roleLabel: "Farmer", block: "Harihar", village: "Malebennur", acres: 5.2, crops: "Onion, Cotton", kyc: "OFFICER_CHECKED", status: "Pending", is2faOverride: false, bankLast4: "6190", aadhaarLast4: "9142", surveyNo: "142/2", ledgerNet: 342000, forcePwdChange: false, tokenVersion: 1, email: "savitha@demo.smartkrishi.in" },
        { id: 8, code: "SK-KA-2023-412", name: "Ramesh Gowda", role: "FARMER", roleLabel: "Farmer", block: "Honnali", village: "Honnali", acres: 8.5, crops: "Paddy", kyc: "VERIFIED", status: "Active", is2faOverride: true, bankLast4: "3310", aadhaarLast4: "4120", surveyNo: "77/3", ledgerNet: 412000, forcePwdChange: false, tokenVersion: 1, email: "ramesh@demo.smartkrishi.in" },
        { id: 9, code: "SK-KA-2025-108", name: "Mahesh K.", role: "FARMER", roleLabel: "Farmer", block: "Channagiri", village: "Kandagal", acres: 3.8, crops: "Maize", kyc: "REUPLOAD_REQUIRED", status: "Active", is2faOverride: null, bankLast4: "5541", aadhaarLast4: "1088", surveyNo: "90/1", ledgerNet: 164500, forcePwdChange: false, tokenVersion: 1, email: "mahesh@demo.smartkrishi.in" },
        { id: 10, code: "SK-KA-2025-311", name: "Kiran Kumar", role: "FARMER", roleLabel: "Farmer", block: "Channagiri", village: "Channagiri", acres: 4.2, crops: "Arecanut", kyc: "DUPLICATE_FLAG", status: "Flagged", is2faOverride: null, bankLast4: "7712", aadhaarLast4: "3115", surveyNo: "14/A", ledgerNet: 215000, forcePwdChange: false, tokenVersion: 1, email: "kiran@demo.smartkrishi.in" },
        { id: 11, code: "SK-KA-2024-755", name: "Basavaraj H.", role: "FARMER", roleLabel: "Farmer", block: "Jagalur", village: "Harihar Rural", acres: 6.0, crops: "Turmeric", kyc: "VERIFIED", status: "Active", is2faOverride: true, bankLast4: "2094", aadhaarLast4: "7553", surveyNo: "204/2", ledgerNet: 488000, forcePwdChange: false, tokenVersion: 1, email: "basavaraj@demo.smartkrishi.in" }
      ],
      sessions: [
        { id: 1, userCode: "ADM-DVG-001", device: "Chrome • Windows 11", ip: "103.24.••.12", active: true, lastSeen: "Just now" },
        { id: 2, userCode: "EMP-DVG-042", device: "Galaxy Tab Active • Android", ip: "103.24.••.84", active: true, lastSeen: "5m ago" },
        { id: 3, userCode: "SK-KA-2024-892", device: "Redmi Note • Android App", ip: "117.20.••.19", active: true, lastSeen: "12m ago" }
      ],
      plots: [
        { id: 1, name: "Field 1", crop: "Sona Masuri Paddy", variety: "Sona Masuri", acres: 6.5, stage: "GROWING", stageLabel: "Flowering", day: 68, totalDays: 125, pct: 68, health: "Optimal", ph: 6.4, moisture: 62, npk: "Balanced", nextTask: "Top-dress Urea", locked: false },
        { id: 2, name: "Field 2", crop: "Hybrid Maize", variety: "CP-333", acres: 4.0, stage: "GROWING", stageLabel: "Vegetative", day: 42, totalDays: 110, pct: 35, health: "Irrigate Soon", ph: 6.8, moisture: 41, npk: "N Low", nextTask: "Drip irrigation tomorrow", locked: false },
        { id: 3, name: "Field 3", crop: "Bt Cotton", variety: "BG-II", acres: 2.0, stage: "GROWING", stageLabel: "Early Growth", day: 28, totalDays: 150, pct: 19, health: "Good", ph: 6.6, moisture: 55, npk: "Good", nextTask: "Early pest scout", locked: false }
      ],
      equipmentLog: [
        { id: 1, item: "Tractor Hire", plot: "Field 3 Cotton", cost: 6500, status: "PAID", date: "Dec 10, 2026" },
        { id: 2, item: "Weeding Labor", plot: "Field 1 Paddy", cost: 3200, status: "PAID", date: "Dec 14, 2026" },
        { id: 3, item: "Sprayer Service", plot: "Field 2 Maize", cost: 1400, status: "SCHEDULED", date: "Dec 21, 2026" }
      ],
      tasks: [
        { id: 1, title: "Record tractor receipt", done: true },
        { id: 2, title: "Irrigate Field 2 Maize", done: false },
        { id: 3, title: "Pest scout Field 3 Cotton", done: false },
        { id: 4, title: "Check top-dressing fertilizer stock", done: false },
        { id: 5, title: "Review local Mandi price alerts", done: false }
      ],
      transactions: [
        { id: 1, date: "2026-12-14", plot: "Field 1 Paddy", type: "EXPENSE", category: "Fertilizer", desc: "IFFCO Urea & DAP Stock", amount: 101824, status: "PAID" },
        { id: 2, date: "2026-12-10", plot: "Field 2 Maize", type: "EXPENSE", category: "Labor", desc: "Weeding & Harvest Labor", amount: 89096, status: "PAID" },
        { id: 3, date: "2026-10-12", plot: "Field 1 & 2", type: "EXPENSE", category: "Seeds", desc: "Certified Foundation Seeds", amount: 60458, status: "PAID" },
        { id: 4, date: "2026-09-22", plot: "Field 3 Cotton", type: "EXPENSE", category: "Machinery", desc: "Tractor Hire & Sprayer", amount: 41366, status: "PAID" },
        { id: 5, date: "2026-08-18", plot: "Field 2 Maize", type: "EXPENSE", category: "Irrigation/Fuel", desc: "Drip Line & Diesel", amount: 25456, status: "PAID" },
        { id: 6, date: "2026-11-28", plot: "Field 1 Paddy", type: "REVENUE", category: "Harvest Sale", desc: "Davangere APMC Lot #218", amount: 492500, status: "SETTLED" },
        { id: 7, date: "2026-11-15", plot: "PM-KISAN", type: "REVENUE", category: "Subsidy", desc: "19th Installment Credit", amount: 2000, status: "SETTLED" },
        { id: 8, date: "2026-11-04", plot: "Field 2 Maize", type: "REVENUE", category: "Harvest Lot", desc: "Local Buyer Settlement", amount: 348000, status: "PAYMENT_PENDING" }
      ],
      pastProblems: [
        { id: 1, season: "Kharif 2024", year: 2024, crop: "Cotton", farmer: "Venkatesh Naik", type: "Pest", issue: "Bollworm Outbreak", impact: 48200, recovered: 26000, status: "RESOLVED", locked: true },
        { id: 2, season: "Rabi 2024", year: 2024, crop: "Onion", farmer: "Savitha Devi", type: "Price Crash", issue: "Price Crash & Market Glut", impact: 65000, recovered: 0, status: "CLAIM_PENDING", locked: true },
        { id: 3, season: "Kharif 2023", year: 2023, crop: "Paddy", farmer: "Venkatesh Naik", type: "Irrigation", issue: "Borewell Failure", impact: 32500, recovered: 18500, status: "RESOLVED", locked: true },
        { id: 4, season: "Rabi 2023", year: 2023, crop: "Maize", farmer: "Venkatesh Naik", type: "Post-Harvest", issue: "Post-Harvest Mold", impact: 24000, recovered: 12000, status: "RESOLVED", locked: true },
        { id: 5, season: "Rabi 2022", year: 2022, crop: "Wheat", farmer: "Ramesh Gowda", type: "Weather", issue: "Hailstorm Damage", impact: 18500, recovered: 0, status: "PENDING_SETTLEMENT", locked: true }
      ],
      auditRequests: [
        { id: 1, code: "AUD-409", farmer: "Savitha Devi", farmerCode: "SK-KA-2024-914", problemId: 2, season: "Rabi 2024 • Onion", field: "Recovered Amount (₹)", oldVal: "₹0", newVal: "₹22,000", newNum: 22000, reason: "Delayed PMFBY Payout", proof: "claim_slip_2024.pdf", preVerifiedBy: "Dr. S. Patil", status: "ADMIN_FINAL", note: "PMFBY credit batch #DVG-114 verified against bank passbook.", version: 1 },
        { id: 2, code: "AUD-407", farmer: "Mahesh K.", farmerCode: "SK-KA-2025-108", problemId: 3, season: "Kharif 2023 • Paddy", field: "Loss Claim (₹)", oldVal: "₹18,000", newVal: "₹32,500", newNum: 32500, reason: "Re-assessed Survey", proof: "survey_2023.jpg", preVerifiedBy: "R. Naik", status: "CRITICAL", note: "", version: 1 },
        { id: 3, code: "AUD-405", farmer: "Ramesh Gowda", farmerCode: "SK-KA-2023-412", problemId: 5, season: "Rabi 2022 • Wheat", field: "Payout (₹)", oldVal: "₹0", newVal: "₹18,500", newNum: 18500, reason: "State Disaster Relief", proof: "relief_notice.pdf", preVerifiedBy: "Pending Visit", status: "FIELD_CHECK", note: "", version: 1 }
      ],
      requirements: [
        { id: 1, code: "REQ-884", farmer: "Venkatesh Naik", farmerCode: "SK-KA-2024-892", village: "Malebennur", category: "Inputs", title: "DAP Fertilizer (10 Bags)", qty: "10 Bags", cost: 14500, priority: "HIGH", status: "PRE_VERIFIED", depot: "Malebennur PACS: 42 Bags Available", notes: "Low phosphorus confirmed in soil card." },
        { id: 2, code: "REQ-883", farmer: "Venkatesh Naik", farmerCode: "SK-KA-2024-892", village: "Malebennur", category: "Irrigation", title: "Drip Pipeline Repair", qty: "1 Lot", cost: 4200, priority: "MEDIUM", status: "SCHEDULED", depot: "Tech assigned • Plot 2", notes: "Mainline valve leak" },
        { id: 3, code: "REQ-882", farmer: "Venkatesh Naik", farmerCode: "SK-KA-2024-892", village: "Malebennur", category: "Credit", title: "KCC Loan Top-up Renewal", qty: "1 App", cost: 75000, priority: "HIGH", status: "IN_REVIEW", depot: "SBI Rural Branch", notes: "Rabi working capital" },
        { id: 4, code: "REQ-880", farmer: "Venkatesh Naik", farmerCode: "SK-KA-2024-892", village: "Malebennur", category: "Pest Care", title: "Fall Armyworm Bio-Spray", qty: "2 L", cost: 1800, priority: "URGENT", status: "APPROVED", depot: "PACS Subsidy Token Ready", notes: "Early whorl feeding" },
        { id: 5, code: "REQ-879", farmer: "Venkatesh Naik", farmerCode: "SK-KA-2024-892", village: "Malebennur", category: "Soil Test", title: "Soil pH & NPK Lab Test", qty: "2 Samples", cost: 500, priority: "LOW", status: "COMPLETED", depot: "KVK Davangere", notes: "Published SL-2041" },
        { id: 6, code: "REQ-878", farmer: "Channagiri FPO (42 Farms)", farmerCode: "FPO-CHN-01", village: "Hodigere", category: "Pest Care", title: "Stem Borer Bio-Spray Bulk", qty: "42 Kits", cost: 28000, priority: "CRITICAL", status: "REQUESTED", depot: "Channagiri PACS", notes: "Urgent outbreak across block" }
      ],
      futureGoals: [
        { id: 1, farmer: "Venkatesh Naik", crop: "Turmeric (Haldi)", acres: 2.5, seedQtl: 19, fertBags: 10, cost: 85000, profit: 265000, forecastPct: 18, matchPct: 92, season: "Kharif 2027" },
        { id: 2, farmer: "Savitha Devi", crop: "Foxtail Millet / Ragi", acres: 3.0, seedQtl: 5, fertBags: 6, cost: 54000, profit: 186000, forecastPct: 14, matchPct: 86, season: "Kharif 2027" },
        { id: 3, farmer: "Ramesh Gowda", crop: "Tur / Pigeon Pea", acres: 4.0, seedQtl: 11, fertBags: 8, cost: 88000, profit: 216000, forecastPct: 12, matchPct: 84, season: "Kharif 2027" }
      ],
      storageHubs: [
        { id: 1, name: "Davangere APMC Hub", total: 2000, booked: 1640, rate: 105.88, discount: 15 },
        { id: 2, name: "Harihar Agri-Park", total: 1500, booked: 960, rate: 98.0, discount: 12 },
        { id: 3, name: "Ranebennur Warehouse", total: 1500, booked: 800, rate: 92.0, discount: 10 }
      ],
      storageBookings: [],
      trendingCrops: [
        { id: 1, name: "Turmeric (Haldi)", forecast: 18, published: true },
        { id: 2, name: "Foxtail Millet / Ragi", forecast: 14, published: true },
        { id: 3, name: "Tur / Pigeon Pea", forecast: 12, published: true },
        { id: 4, name: "Onion", forecast: 8.4, published: true }
      ],
      mandiRates: [
        { id: 1, yard: "Davangere APMC", district: "Davangere", distKm: 6.2, freight: 45, commodity: "Maize", variety: "Hybrid", arrivals: 4250, min: 2180, max: 2480, modal: 2310, msp: 2225, trend: 2.1, source: "DEMO_SAMPLE", status: "VERIFIED", updated: "Dec 20, 09:30 AM" },
        { id: 2, yard: "Davangere APMC", district: "Davangere", distKm: 6.2, freight: 45, commodity: "Paddy", variety: "Sona Masuri", arrivals: 4820, min: 2420, max: 2780, modal: 2650, msp: 2300, trend: 3.5, source: "DEMO_SAMPLE", status: "VERIFIED", updated: "Dec 20, 09:30 AM" },
        { id: 3, yard: "Ranebennur APMC", district: "Haveri", distKm: 34.0, freight: 110, commodity: "Maize", variety: "Local Yellow", arrivals: 1850, min: 2120, max: 2390, modal: 2340, msp: 2225, trend: 1.4, source: "DEMO_SAMPLE", status: "OFFICER_ENTRY", updated: "Dec 20, 09:20 AM" },
        { id: 4, yard: "Ranebennur APMC", district: "Haveri", distKm: 34.0, freight: 110, commodity: "Cotton", variety: "Bt Long", arrivals: 1920, min: 6900, max: 7450, modal: 7420, msp: 7121, trend: 4.2, source: "DEMO_SAMPLE", status: "OFFICER_ENTRY", updated: "Dec 20, 09:20 AM" },
        { id: 5, yard: "Chitradurga APMC", district: "Chitradurga", distKm: 62.0, freight: 145, commodity: "Onion", variety: "Red Medium", arrivals: 2180, min: 1300, max: 1680, modal: 1420, msp: null, trend: 18.0, source: "DEMO_SAMPLE", status: "PENDING_AUDIT", updated: "Dec 20, 09:10 AM", slipRef: "DVG-884" },
        { id: 6, yard: "Hubli APMC", district: "Dharwad", distKm: 145.0, freight: 210, commodity: "Turmeric", variety: "Salem", arrivals: 940, min: 10800, max: 11500, modal: 11200, msp: null, trend: 8.6, source: "DEMO_SAMPLE", status: "VERIFIED", updated: "Dec 20, 09:05 AM" }
      ],
      priceAlerts: [
        { id: 1, mandi: "Davangere APMC", commodity: "Maize", target: 2500, direction: "ABOVE", active: true }
      ],
      inspections: [
        { id: 1, code: "INS-2041", farmer: "Venkatesh Naik", plot: "Field 2 • Maize (4.0 Ac)", type: "Pest Check (FAW)", gps: "14.4644° N, 75.9218° E", ts: "Today 09:15 AM", severity: 5, lossPct: 15, lossInr: 18500, status: "IN_PROGRESS", notes: "Early whorl feeding noticed on border rows; recommended pheromone trap & emamectin spray." },
        { id: 2, code: "INS-2040", farmer: "Basavaraj H.", plot: "Plot 1 • Turmeric (6.0 Ac)", type: "Crop Stage Check", gps: "14.5102° N, 75.8840° E", ts: "Today 07:45 AM", severity: 1, lossPct: 0, lossInr: 0, status: "VERIFIED", notes: "Healthy vegetative canopy." },
        { id: 3, code: "INS-2039", farmer: "Savitha Devi", plot: "Survey #142/2 • Onion", type: "PMFBY Loss Audit", gps: "14.4321° N, 75.7920° E", ts: "Yesterday", severity: 6, lossPct: 28, lossInr: 22000, status: "VERIFIED", notes: "Verified water-logging loss claim." },
        { id: 4, code: "INS-2038", farmer: "Mahesh K.", plot: "Field 1 • Maize", type: "Borewell / Drip Check", gps: "Offline Queue", ts: "Dec 17", severity: 2, lossPct: 0, lossInr: 0, status: "SYNC_PENDING", notes: "Saved offline draft — pending sync." }
      ],
      soilSamples: [
        { id: 1, code: "SL-2041", farmer: "Venkatesh Naik", plot: "Field 2 Maize (4.0 Ac)", lab: "KVK Davangere", date: "Dec 12, 2026", ph: 6.4, oc: 0.62, n: 195, p: 18, k: 240, zn: 0.45, status: "LOW_NUTRIENT_ALERT", rec: "Apply Vermicompost 2 t/Ac + Zinc Sulphate 10 kg/Ac before next irrigation." },
        { id: 2, code: "SL-2040", farmer: "Basavaraj H.", plot: "Plot 1 Turmeric", lab: "KVK Davangere", date: "Dec 11, 2026", ph: 6.6, oc: 0.72, n: 285, p: 24, k: 255, zn: 0.78, status: "CARD_ISSUED", rec: "Balanced NPK nutrition maintained." },
        { id: 3, code: "SL-2039", farmer: "Savitha Devi", plot: "Survey #142/2", lab: "Harihar Soil Lab", date: "Dec 10, 2026", ph: null, oc: null, n: null, p: null, k: null, zn: null, status: "AT_LAB", rec: "Lab spectrometer analysis underway." }
      ],
      tickets: [
        {
          id: 1, code: "TKT-409", farmer: "Venkatesh Naik", farmerCode: "SK-KA-2024-892", plot: "Field 2 • Hybrid Maize (4.0 Ac)",
          lang: "Kannada", priority: "URGENT", status: "URGENT_PEST", category: "Pest",
          messages: [
            { from: "farmer", text: "Sir, seeing small holes in Field 2 maize whorls since yesterday. What should I spray?", orig: "ಸರ್, ನಿನ್ನೆಯಿಂದ ಹೊಲ 2ರ ಜೋಳದ ಸುಳಿಯಲ್ಲಿ ಸಣ್ಣ ರಂಧ್ರಗಳು ಕಾಣಿಸುತ್ತಿವೆ.", time: "12m ago", translated: true },
            { from: "officer", text: "Audio advice sent: Install pheromone traps and spray Emamectin Benzoate 5% SG @ 0.4 g/L early morning.", audio: "0:18", time: "5m ago" }
          ]
        },
        {
          id: 2, code: "TKT-408", farmer: "Savitha Devi", farmerCode: "SK-KA-2024-914", plot: "Survey #142/2 • Onion",
          lang: "Kannada", priority: "HIGH", status: "OPEN", category: "Scheme",
          messages: [{ from: "farmer", text: "Need help confirming my PMFBY onion claim bank credit slip.", orig: "ನನ್ನ PMFBY ಈರುಳ್ಳಿ ಕ್ಲೈಮ್ ರಸೀದಿ ಸಹಾಯ ಬೇಕು.", time: "1h ago", translated: true }]
        }
      ],
      advisories: [
        { id: 1, code: "ADV-208", block: "Davangere Rural & Harihar", crop: "Hybrid Maize & Paddy", category: "Pest Outbreak", msg: "Early Fall Armyworm alert across maize plots. Collect subsidized Emamectin spray at Malebennur PACS from Dec 21.", channels: "SMS, WhatsApp, App", recipients: 1420, date: "Dec 20, 2026" }
      ],
      auditLogs: [
        { id: 1, ts: "2026-12-20 11:42", actor: "A. Kulkarni (Dist Admin)", role: "DISTRICT_ADMIN", action: "VERIFY_KYC", entity: "SK-KA-2024-914", diff: "Pending → Officer Checked", ip: "103.24.••.12", reason: "RTC survey #142/2 matched", hash: "7a8f2c9d1b4e8f02aa33c1b5d7e9f01234567890abcdef1234567890abcdef01" },
        { id: 2, ts: "2026-12-20 09:30", actor: "M. Gowda (Mandi Op)", role: "MANDI_OPERATOR", action: "PUBLISH_RATES", entity: "DVG-APMC", diff: "5 Commodities", ip: "117.20.••.41", reason: "Morning auction closing rates", hash: "9d2e5f1a8c3b7e40f122a4b6c8d0e2f4680ace13579bdf24680ace13579bdf02" },
        { id: 3, ts: "2026-12-19 17:52", actor: "A. Kulkarni (Dist Admin)", role: "DISTRICT_ADMIN", action: "BROADCAST", entity: "ADV-208", diff: "1,420 Farmers", ip: "103.24.••.12", reason: "FAW cluster alert", hash: "3f7c1e9b5d2a4c60e891b3d5f7a9c1e3579bdf02468ace13579bdf02468ace03" }
      ],
      connectors: { agmarknet: true, agristack: true, smsGateway: true },
      backups: [{ date: "Dec 20, 2026 • 02:00 AM", sizeMb: 94.2, status: "Encrypted • AES-256" }]
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return initialState();
  }

  const store = {
    state: load(),
    save() {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(this.state)); } catch (_) {}
    },
    resetDemo() {
      this.state = initialState();
      this.save();
    },
    effective2fa(u) {
      if (u.is2faOverride !== null && u.is2faOverride !== undefined) return !!u.is2faOverride;
      return u.role === "FARMER" ? !!this.state.securityPolicy.globalFarmer2fa : !!this.state.securityPolicy.globalStaff2fa;
    },
    rankOf(role) {
      return { SUPER_ADMIN: 100, DISTRICT_ADMIN: 80, BLOCK_OFFICER: 60, FIELD_OFFICER: 40, AGRONOMIST: 40, MANDI_OPERATOR: 35, SOIL_LAB_TECH: 35, FARMER: 10 }[role] || 0;
    },
    async addAudit(action, entity, diff, reason) {
      const prev = (this.state.auditLogs[0] && this.state.auditLogs[0].hash) || "GENESIS";
      const ts = w.SK_U.nowIST();
      const actor = `${this.state.session.name} (${this.state.session.role})`;
      const hash = await w.SK_U.sha256Hex(`${prev}|${actor}|${action}|${entity}|${diff}|${reason}|${ts}`);
      this.state.auditLogs.unshift({
        id: Date.now(), ts, actor, role: this.state.session.role,
        action, entity, diff, reason: reason || "Policy action",
        ip: "103.24.••.12", prevHash: prev.slice(0, 12), hash
      });
      this.save();
    }
  };

  w.SK_STORE = store;
})(window);
