/**
 * Nusantara Bank - NusaMobile
 * Initial Seed Data (Kosong sampai nasabah mendaftarkan akun)
 */
window.INITIAL_SEED_DATA = {
  "bankInfo": {
    "name": "NUSANTARA BANK",
    "appTitle": "NusaMobile",
    "tagline": "Premium Digital Banking Solusi Finansial Masa Depan",
    "disclaimer": "SIMULASI AKADEMIK & EDUKASI PERBANKAN - BUKAN TRANSAKSI KEUANGAN NYATA",
    "systemDate": "2026-11-25",
    "currency": "IDR",
    "callCenter": "1500-NUSA (Simulasi 24 Jam)"
  },
  "currentUser": null,
  "productConfigs": {
    "tabungan": { "name": "Tabungan Nusantara Prima", "interestRate": 2.00, "adminFee": 7500, "minimumBalance": 50000, "transferLimitDaily": 50000000, "status": "AKTIF" },
    "giro": { "name": "Giro Nusantara Bisnis Dinamis", "adminFee": 25000, "checkBookFee": 150000, "minimumBalance": 500000, "clearingDays": 1, "status": "AKTIF" },
    "deposito": { "name": "Deposito Berjangka Valas & Rupiah", "taxRate": 20.0, "minPlacement": 5000000, "tiers": [{ "tenorMonths": 1, "rate": 3.50 }, { "tenorMonths": 3, "rate": 4.25 }, { "tenorMonths": 6, "rate": 4.75 }, { "tenorMonths": 12, "rate": 5.25 }, { "tenorMonths": 24, "rate": 5.75 }], "status": "AKTIF" },
    "kartu": { "name": "Kartu Debit Chip Gold & Kartu Kredit Platinum", "debitCashLimit": 15000000, "debitTransferLimit": 50000000, "debitEdcLimit": 30000000, "creditInterestMonthly": 1.75, "creditMinPaymentPercent": 5, "status": "AKTIF" },
    "pinjaman": {
      "name": "Pembiayaan & Kredit Nusantara",
      "types": [
        { "code": "KPR", "name": "KPR Griya Nusantara", "rate": 6.99, "calcType": "EFEKTIF", "minTenor": 12, "maxTenor": 240, "minAmount": 50000000, "maxAmount": 2000000000 },
        { "code": "KKB", "name": "KKB Kendaraan Impian", "rate": 6.25, "calcType": "FLAT", "minTenor": 12, "maxTenor": 60, "minAmount": 20000000, "maxAmount": 500000000 },
        { "code": "KTA", "name": "KTA Kilat Nusantara", "rate": 8.90, "calcType": "FLAT", "minTenor": 6, "maxTenor": 36, "minAmount": 5000000, "maxAmount": 100000000 },
        { "code": "KUR", "name": "KUR Usaha Maju", "rate": 6.00, "calcType": "EFEKTIF", "minTenor": 12, "maxTenor": 60, "minAmount": 10000000, "maxAmount": 500000000 }
      ],
      "status": "AKTIF"
    },
    "investasi": { "name": "Supermarket Investasi Nusantara", "goldBuyPricePerGram": 1435000, "goldSellPricePerGram": 1375000, "status": "AKTIF" }
  },
  "accounts": [],
  "mutations": [],
  "giroInstruments": [],
  "deposits": [],
  "cards": [],
  "cardTransactions": [],
  "loans": [],
  "loanApplications": [],
  "investmentProducts": [
    { "code": "RD-PU-01", "name": "Nusantara Dana Lancar Pasar Uang", "type": "REKSA_DANA", "category": "Pasar Uang", "riskLevel": "Sangat Rendah", "navPerUnit": 1525.40, "oneYearReturn": 5.10, "minBuy": 50000, "description": "Portofolio instrumen pasar uang berjangka < 1 tahun, likuiditas tinggi." },
    { "code": "RD-PT-02", "name": "Nusantara Obligasi Mantap Prima", "type": "REKSA_DANA", "category": "Pendapatan Tetap", "riskLevel": "Moderat", "navPerUnit": 2360.20, "oneYearReturn": 7.80, "minBuy": 100000, "description": "Menempatkan dana pada obligasi korporasi & Surat Berharga Negara." },
    { "code": "RD-SH-03", "name": "Nusantara Saham Unggulan IDX30", "type": "REKSA_DANA", "category": "Saham", "riskLevel": "Tinggi", "navPerUnit": 3910.85, "oneYearReturn": 14.20, "minBuy": 100000, "description": "Mengikuti pergerakan saham berkapitalisasi pasar terbesar di BEI." },
    { "code": "SBN-SR020", "name": "Sukuk Ritel Seri SR-020", "type": "SBN_OBLIGASI", "category": "Obligasi Negara", "riskLevel": "Rendah (Dijamin Negara)", "couponRate": 6.40, "tenorYears": 3, "unitNominal": 1000000, "minBuy": 1000000, "description": "Surat Berharga Syariah Negara ritel bergaransi pokok dan imbalan tetap." },
    { "code": "GOLD-DIGITAL", "name": "Emas Murni 24 Karat Nusantara Gold", "type": "LOGAM_MULIA", "category": "Komoditas", "riskLevel": "Rendah - Moderat", "buyPricePerGram": 1435000, "sellPricePerGram": 1375000, "minBuyGrams": 0.05, "description": "Tabungan emas fisik 99.99% tersimpan aman di vault kustodian." }
  ],
  "userInvestments": [],
  "investmentTransactions": [],
  "notifications": [],
  "auditLogs": []
};
