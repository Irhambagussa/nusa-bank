/**
 * Client API Manager
 * Menghubungkan antarmuka dengan server Java atau fallback ke LocalStorage.
 */
const BankApi = {
  isServerOnline: false,
  baseUrl: window.location.origin.startsWith('http') ? window.location.origin : 'http://localhost:8080',

  // Deteksi server
  async checkServer() {
    try {
      const res = await fetch(`${this.baseUrl}/api/status?t=${Date.now()}`, { method: 'GET', cache: 'no-cache' });
      if (res.ok) {
        const data = await res.json();
        // Hanya aktifkan mode server online jika backend sudah versi terbaru (>= 2.1.0)
        this.isServerOnline = data.status === 'ONLINE' && data.version === '2.1.0';
      } else {
        this.isServerOnline = false;
      }
    } catch (e) {
      this.isServerOnline = false;
    }
    return this.isServerOnline;
  },

  CACHE_KEY: 'NUSA_BANK_DEVICE_DB_V6',
  CARD_PROFILES: {
    SILVER: { tier: 'SILVER', minimumInitialDeposit: 50000, cardName: 'Nusantara Silver Debit Chip GPN', dailyCashLimit: 5000000, dailyTransferLimit: 25000000, dailyPosLimit: 10000000 },
    GOLD: { tier: 'GOLD', minimumInitialDeposit: 500000, cardName: 'Nusantara Gold Debit Chip GPN', dailyCashLimit: 15000000, dailyTransferLimit: 50000000, dailyPosLimit: 30000000 },
    PLATINUM: { tier: 'PLATINUM', minimumInitialDeposit: 5000000, cardName: 'Nusantara Platinum Debit Chip GPN', dailyCashLimit: 25000000, dailyTransferLimit: 100000000, dailyPosLimit: 75000000 },
    BLACK: { tier: 'BLACK', minimumInitialDeposit: 25000000, cardName: 'Nusantara Black Debit Chip GPN', dailyCashLimit: 25000000, dailyTransferLimit: 100000000, dailyPosLimit: 75000000 }
  },
  BRANCHES: [
    'KC Jakarta Sudirman',
    'KC Jakarta Thamrin',
    'KC Bandung Asia Afrika',
    'KC Surabaya Pemuda',
    'KC Medan Balai Kota',
    'KC Palembang Sudirman',
    'KC Sungai Rebo'
  ],

  getBranchOptionsHtml(selectedBranch = 'KC Jakarta Sudirman') {
    return this.BRANCHES.map(branch =>
      `<option value="${branch}"${branch === selectedBranch ? ' selected' : ''}>${branch}</option>`
    ).join('');
  },

  getCardProfile(tier) {
    const key = String(tier || 'GOLD').toUpperCase();
    return this.CARD_PROFILES[key] || this.CARD_PROFILES.GOLD;
  },

  isLegacyProfile(data) {
    if (!data) return false;
    const raw = JSON.stringify(data);
    return raw.includes('Ahmad Fauzi') || raw.includes('108-00-198273-1') || raw.includes('800-22-99182-5');
  },

  purgeLegacyCaches() {
    ['BSAI_DB_CACHE', 'NUSA_BANK_CACHE', 'NUSA_BANK_CACHE_V2', 'NUSA_BANK_CACHE_V3', 'NUSA_BANK_CACHE_V4', 'NUSA_BANK_CACHE_V5'].forEach(k => {
      try { localStorage.removeItem(k); } catch (e) {}
    });
  },

  // Ambil seluruh data database khusus perangkat/pengguna ini (agar tiap pengunjung hosting wajib buat akun sendiri)
  async getDatabase() {
    this.purgeLegacyCaches();

    // Prioritas 1: Data akun milik perangkat/browser ini di LocalStorage
    const cached = localStorage.getItem(this.CACHE_KEY);
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (parsed && !this.isLegacyProfile(parsed)) {
          return parsed;
        }
        localStorage.removeItem(this.CACHE_KEY);
      } catch (e) {}
    }

    // Pengunjung baru: mulai dari seed kosong (currentUser: null) agar wajib daftar akun + foto e-KTP + NPWP dulu
    const seed = window.INITIAL_SEED_DATA ? JSON.parse(JSON.stringify(window.INITIAL_SEED_DATA)) : null;
    if (seed) {
      try { localStorage.setItem(this.CACHE_KEY, JSON.stringify(seed)); } catch (e) {}
    }
    return seed;
  },

  // Simpan seluruh database
  async saveDatabase(db) {
    if (!db) return;
    try { localStorage.setItem(this.CACHE_KEY, JSON.stringify(db)); } catch (e) {}
    if (this.isServerOnline) {
      try {
        await fetch(`${this.baseUrl}/api/save`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(db)
        });
      } catch (e) {}
    }
  },

  // Registrasi Akun / Onboarding Nasabah Baru
  async registerAccount(params) {
    if (this.isServerOnline) {
      try {
        const res = await fetch(`${this.baseUrl}/api/account/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(params)
        });
        const result = await res.json();
        if (!res.ok) return result;
        if (result && result.database) {
          localStorage.setItem(this.CACHE_KEY, JSON.stringify(result.database));
        }
        return result;
      } catch (e) {
        console.warn('Backend offline, memproses registrasi nasabah lokal:', e);
      }
    }

    // Client-side local onboarding fallback
    const db = await this.getDatabase() || (window.INITIAL_SEED_DATA ? JSON.parse(JSON.stringify(window.INITIAL_SEED_DATA)) : {});
    const name = (params.name || '').trim();
    const nik = (params.nik || '').trim();
    let npwp = (params.npwp || '').trim();
    const isNikAsNpwp = params.isNikAsNpwp || !npwp || npwp === nik;
    if (isNikAsNpwp) npwp = nik;
    const phone = (params.phone || '').trim();
    const email = (params.email || '').trim();
    const address = (params.address || '').trim();
    const occupation = (params.occupation || 'Wiraswasta / Profesional').trim();
    const monthlyIncome = parseFloat(params.monthlyIncome) || 0;
    const initialDeposit = parseFloat(params.initialDeposit);
    const pin = (params.pin || '123456').trim();
    const branch = (params.branch || 'KC Jakarta Sudirman').trim();
    const cardProfile = this.getCardProfile(params.cardTier);
    const cardTier = cardProfile.tier;
    if (!Number.isFinite(initialDeposit) || initialDeposit < cardProfile.minimumInitialDeposit) {
      return {
        success: false,
        message: `Setoran awal minimum kartu ${cardTier} adalah Rp ${cardProfile.minimumInitialDeposit.toLocaleString('id-ID')}.`
      };
    }
    const userId = 'USR-NUSA-' + Math.floor(1000 + Math.random() * 9000);
    const cif = 'CIF-' + Math.floor(100000 + Math.random() * 900000);
    const user = {
      id: userId,
      name,
      nik,
      npwp,
      isNikAsNpwp,
      email,
      phone,
      occupation,
      monthlyIncome,
      address,
      cif,
      pin,
      ktpVerified: !!params.ktpVerified,
      ktpScannedAt: params.ktpScannedAt || new Date().toISOString().replace('T', ' ').substring(0, 19),
      ktpPreview: params.ktpPreview || '',
      profilePhoto: params.profilePhoto || '',
      birthInfo: params.birthInfo || '',
      cardTier,
      tier: monthlyIncome >= 15000000 ? 'Nasabah Prioritas' : 'Nasabah Reguler'
    };
    db.currentUser = user;
    const accNo = '108-09-' + Math.floor(100000 + Math.random() * 900000) + '-1';
    const acc = {
      accountNumber: accNo,
      userId,
      productType: 'TABUNGAN',
      productName: params.productName || 'Tabungan Nusantara Prima',
      accountHolder: name,
      balance: initialDeposit,
      holdBalance: 50000,
      effectiveBalance: Math.max(0, initialDeposit - 50000),
      currency: 'IDR',
      status: 'AKTIF',
      openDate: new Date().toISOString().split('T')[0],
      branch,
      interestRate: 2.00
    };
    if (!Array.isArray(db.accounts)) db.accounts = [];
    db.accounts.unshift(acc);
    const cardNo = '4617 88' + Math.floor(10 + Math.random() * 90) + ' ' + Math.floor(1000 + Math.random() * 9000) + ' ' + Math.floor(1000 + Math.random() * 9000);
    const card = {
      id: 'CRD-DEB-' + Math.floor(100 + Math.random() * 900),
      type: 'DEBIT',
      cardTier,
      minimumInitialDeposit: cardProfile.minimumInitialDeposit,
      cardName: cardProfile.cardName,
      cardNumber: cardNo,
      cardHolder: name.toUpperCase(),
      expiry: '12/31',
      cvv: String(Math.floor(100 + Math.random() * 900)),
      linkedAccount: accNo,
      dailyCashLimit: cardProfile.dailyCashLimit,
      dailyTransferLimit: cardProfile.dailyTransferLimit,
      dailyPosLimit: cardProfile.dailyPosLimit,
      status: 'AKTIF',
      isOnlineTxEnabled: true,
      isOverseasEnabled: false
    };
    if (!Array.isArray(db.cards)) db.cards = [];
    db.cards.unshift(card);
    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const mut = {
      id: 'MUT-' + Math.floor(1000 + Math.random() * 9000),
      accountNumber: accNo,
      date: nowStr,
      type: 'CR',
      amount: initialDeposit,
      balanceAfter: initialDeposit,
      description: `Setoran Awal Pembukaan Rekening [NIK: ${nik}]`,
      category: 'Setoran Awal',
      referenceNo: 'SET-AWAL-' + Math.floor(100000 + Math.random() * 900000)
    };
    if (!Array.isArray(db.mutations)) db.mutations = [];
    db.mutations.unshift(mut);
    const notif = {
      id: 'NOTIF-' + Math.floor(100 + Math.random() * 900),
      title: 'Selamat Datang di Nusantara Bank',
      message: `Rekening Tabungan Nusantara Prima Anda telah resmi aktif dengan nomor ${accNo}.`,
      date: nowStr,
      isRead: false
    };
    if (!Array.isArray(db.notifications)) db.notifications = [];
    db.notifications.unshift(notif);
    await this.saveDatabase(db);
    return { success: true, user };
  },

  // Helper POST API ke backend Java
  async postApi(endpoint, payload) {
    if (this.isServerOnline) {
      try {
        const res = await fetch(`${this.baseUrl}${endpoint}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload || {})
        });
        const data = await res.json();
        if (res.ok) {
          // Sinkronisasi database terbaru dari backend
          try {
            const dbRes = await fetch(`${this.baseUrl}/api/database`, { cache: 'no-cache' });
            if (dbRes.ok) {
              const db = await dbRes.json();
              localStorage.setItem(this.CACHE_KEY, JSON.stringify(db));
            }
          } catch (syncError) {
            console.warn('Gagal menyinkronkan database terbaru:', syncError);
          }
        }
        return data;
      } catch (e) {
        console.warn(`Gagal memanggil backend ${endpoint}:`, e);
      }
    }
    return null;
  },

  // Reset database ke awal
  async resetDatabase() {
    this.purgeLegacyCaches();
    const res = await this.postApi('/api/reset', {});
    if (res && res.database) {
      localStorage.setItem(this.CACHE_KEY, JSON.stringify(res.database));
      return res.database;
    }
    localStorage.removeItem(this.CACHE_KEY);
    const seed = window.INITIAL_SEED_DATA ? JSON.parse(JSON.stringify(window.INITIAL_SEED_DATA)) : null;
    if (seed) {
      localStorage.setItem(this.CACHE_KEY, JSON.stringify(seed));
    }
    return seed;
  },

  // Transfer Dana / Bayar Tagihan / Pembayaran
  async transfer(params) {
    const fromAccNo = params.fromAccount;
    const toAccNo = params.toAccount;
    const amount = parseFloat(params.amount) || 0;
    const category = params.category || 'Transfer';
    const transferMethod = ['BIFAST', 'TOPUP'].includes(params.transferMethod) ? params.transferMethod : 'INTERNAL';
    const fee = transferMethod === 'BIFAST' || transferMethod === 'TOPUP' || category === 'Top Up' ? 2500 : 0;
    const description = params.description || '';

    // Coba ke backend server terlebih dahulu
    const res = await this.postApi('/api/transfer', {
      fromAccount: fromAccNo,
      toAccount: toAccNo,
      amount: amount,
      transferMethod: transferMethod,
      category: category,
      description: description
    });
    if (res) return res;

    // Fallback lokal (LocalStorage) jika backend tidak merespons
    const db = await this.getDatabase();
    if (!db) return { success: false, message: 'Database tidak tersedia.' };

    const fromAcc = (db.accounts || []).find(a => a.accountNumber === fromAccNo);
    if (!fromAcc) return { success: false, message: 'Rekening sumber tidak ditemukan.' };

    const holdBalance = fromAcc.holdBalance || 0;
    const available = fromAcc.balance - holdBalance;
    if (available < amount + fee) {
      return { success: false, message: 'Saldo efektif tidak mencukupi untuk nominal transfer dan biaya admin.' };
    }

    fromAcc.balance -= amount + fee;
    fromAcc.effectiveBalance = Math.max(0, fromAcc.balance - holdBalance);

    const toAcc = (db.accounts || []).find(a => a.accountNumber === toAccNo);
    if (toAcc) {
      toAcc.balance += amount;
      toAcc.effectiveBalance = Math.max(0, toAcc.balance - (toAcc.holdBalance || 0));
    }

    const refNo = 'TRX-' + Date.now();
    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);

    db.mutations = db.mutations || [];
    db.mutations.unshift({
      id: 'MUT-' + Math.floor(1000 + Math.random() * 9000),
      accountNumber: fromAccNo,
      date: nowStr,
      type: 'DB',
      amount: amount,
      balanceAfter: fromAcc.balance + fee,
      description: description || `Transfer keluar ke ${toAccNo}`,
      category: category,
      referenceNo: refNo
    });
    if (fee > 0) {
      db.mutations.unshift({
        id: 'MUT-' + Math.floor(1000 + Math.random() * 9000),
        accountNumber: fromAccNo,
        date: nowStr,
        type: 'DB',
        amount: fee,
        balanceAfter: fromAcc.balance,
        description: transferMethod === 'TOPUP' || category === 'Top Up' ? 'Biaya admin top up dompet digital' : 'Biaya admin transfer BI-FAST',
        category: transferMethod === 'TOPUP' || category === 'Top Up' ? 'Biaya Admin Top Up' : 'Biaya Admin Transfer',
        referenceNo: refNo
      });
    }

    if (toAcc) {
      db.mutations.unshift({
        id: 'MUT-' + Math.floor(1000 + Math.random() * 9000),
        accountNumber: toAccNo,
        date: nowStr,
        type: 'CR',
        amount: amount,
        balanceAfter: toAcc.balance,
        description: `Transfer masuk dari ${fromAccNo}`,
        category: 'Transfer Masuk',
        referenceNo: refNo
      });
    }

    await this.saveDatabase(db);
    return {
      success: true,
      message: 'Transaksi berhasil dibukukan.',
      referenceNo: refNo,
      fee: fee,
      totalDebited: amount + fee
    };
  },

  // Buat Rekening Baru
  async createAccount(productType, accountHolder, initialDeposit, branch) {
    const res = await this.postApi('/api/account/create', {
      productType, accountHolder, initialDeposit, branch
    });
    if (res) return res;

    const db = await this.getDatabase();
    const prefix = productType === 'GIRO' ? '208-01-' : '108-09-';
    const accNo = prefix + Math.floor(100000 + Math.random() * 900000) + '-1';
    const newAcc = {
      accountNumber: accNo,
      productType: productType,
      productName: productType === 'GIRO' ? 'Giro Nusantara Bisnis' : 'Tabungan Nusantara Prima',
      accountHolder: accountHolder,
      balance: initialDeposit,
      holdBalance: productType === 'GIRO' ? 500000 : 50000,
      effectiveBalance: Math.max(0, initialDeposit - (productType === 'GIRO' ? 500000 : 50000)),
      currency: 'IDR',
      status: 'AKTIF',
      openDate: new Date().toISOString().split('T')[0],
      branch: branch || 'KC Jakarta Sudirman'
    };
    db.accounts = db.accounts || [];
    db.accounts.push(newAcc);
    await this.saveDatabase(db);
    return { success: true, account: newAcc };
  },

  // Buka Deposito
  async openDeposit(params) {
    const res = await this.postApi('/api/deposit/open', params);
    if (res) return res;

    const db = await this.getDatabase();
    const acc = (db.accounts || []).find(a => a.accountNumber === params.sourceAccount);
    if (!acc || (acc.balance - (acc.holdBalance || 0)) < params.principal) {
      return { success: false, message: 'Saldo tidak mencukupi untuk membuka deposito.' };
    }
    acc.balance -= params.principal;
    acc.effectiveBalance = Math.max(0, acc.balance - (acc.holdBalance || 0));

    const depId = 'DEP-' + Math.floor(100000 + Math.random() * 900000);
    const dep = {
      id: depId,
      sourceAccount: params.sourceAccount,
      principal: params.principal,
      tenorMonths: params.tenorMonths,
      interestRate: 4.50,
      openDate: new Date().toISOString().split('T')[0],
      rolloverType: params.rolloverType || 'ARO_POKOK',
      status: 'AKTIF'
    };
    db.deposits = db.deposits || [];
    db.deposits.push(dep);
    await this.saveDatabase(db);
    return { success: true, deposit: dep };
  },

  // Cairkan Deposito
  async withdrawDeposit(depositId) {
    const res = await this.postApi('/api/deposit/withdraw', { depositId });
    if (res) return res;

    const db = await this.getDatabase();
    const dep = (db.deposits || []).find(d => d.id === depositId);
    if (!dep || dep.status !== 'AKTIF') return { success: false, message: 'Deposito tidak ditemukan / sudah dicairkan.' };

    dep.status = 'DICAIRKAN';
    const acc = (db.accounts || []).find(a => a.accountNumber === dep.sourceAccount);
    if (acc) {
      acc.balance += dep.principal;
      acc.effectiveBalance = Math.max(0, acc.balance - (acc.holdBalance || 0));
    }
    await this.saveDatabase(db);
    return { success: true, message: 'Deposito berhasil dicairkan.' };
  },

  // Terbitkan Cek / Bilyet Giro
  async issueGiroCheck(accountNumber, type, payee, amount, effectiveDate, expiryDate, purpose) {
    const res = await this.postApi('/api/giro/check/issue', {
      accountNumber, type, payee, amount, effectiveDate, expiryDate, purpose
    });
    if (res) return res;
    return { success: true, message: 'Warkat berhasil diterbitkan.' };
  },

  // Kliring Cek / Bilyet Giro
  async clearGiroCheck(instrumentId, action) {
    const res = await this.postApi('/api/giro/check/clear', { instrumentId, action });
    if (res) return res;
    return { success: true, message: `Warkat ${action === 'CAIRKAN' ? 'berhasil dicairkan' : 'ditolak'}.` };
  },

  // Fitur Kartu Debit & Kredit
  async toggleCardFeature(cardId, feature) {
    const res = await this.postApi('/api/card/toggle-status', { cardId, feature });
    if (res) return res;
    const db = await this.getDatabase();
    const card = (db.cards || []).find(c => c.id === cardId);
    if (card) {
      card[feature] = !card[feature];
      await this.saveDatabase(db);
      return { success: true, state: card[feature] };
    }
    return { success: false, message: 'Kartu tidak ditemukan.' };
  },

  async payCreditCard(cardId, sourceAccount, amount) {
    const res = await this.postApi('/api/card/pay-bill', { cardId, sourceAccount, amount });
    if (res) return res;
    return this.transfer({ fromAccount: sourceAccount, toAccount: 'PEMBAYARAN-KARTU', amount, category: 'Bayar Kartu' });
  },

  async simulateCardTx(cardId, merchant, amount, category) {
    const res = await this.postApi('/api/card/simulate-transaction', { cardId, merchant, amount, category });
    if (res) return res;
    return { success: true, message: 'Simulasi transaksi kartu berhasil.' };
  },

  // Pinjaman
  async calculateLoan(principal, tenorMonths, interestRate, calculationType) {
    if (this.isServerOnline) {
      const res = await this.postApi('/api/loan/simulate', { principal, tenorMonths, interestRate, calculationType });
      if (res) return res;
    }
    const monthlyRate = (interestRate / 100) / 12;
    const schedule = [];
    let monthlyInstallment;
    let totalInterest;
    let totalPayment;

    if (String(calculationType).toUpperCase() === 'FLAT') {
      const principalPerMonth = principal / tenorMonths;
      const interestPerMonth = principal * monthlyRate;
      monthlyInstallment = principalPerMonth + interestPerMonth;
      totalInterest = interestPerMonth * tenorMonths;
      totalPayment = principal + totalInterest;

      let remaining = principal;
      for (let month = 1; month <= tenorMonths; month++) {
        remaining -= principalPerMonth;
        schedule.push({
          month,
          installment: Math.round(monthlyInstallment),
          principalPortion: Math.round(principalPerMonth),
          interestPortion: Math.round(interestPerMonth),
          remainingPrincipal: Math.max(0, Math.round(remaining))
        });
      }
    } else {
      monthlyInstallment = monthlyRate === 0
        ? principal / tenorMonths
        : principal * (monthlyRate * Math.pow(1 + monthlyRate, tenorMonths)) / (Math.pow(1 + monthlyRate, tenorMonths) - 1);
      totalPayment = monthlyInstallment * tenorMonths;
      totalInterest = totalPayment - principal;

      let remaining = principal;
      for (let month = 1; month <= tenorMonths; month++) {
        const interestPortion = remaining * monthlyRate;
        const principalPortion = monthlyInstallment - interestPortion;
        remaining -= principalPortion;
        schedule.push({
          month,
          installment: Math.round(monthlyInstallment),
          principalPortion: Math.round(principalPortion),
          interestPortion: Math.round(interestPortion),
          remainingPrincipal: Math.max(0, Math.round(remaining))
        });
      }
    }

    return {
      principal,
      tenorMonths,
      annualRate: interestRate,
      calcType: calculationType,
      monthlyInstallment: Math.round(monthlyInstallment),
      totalInterest: Math.round(totalInterest),
      totalPayment: Math.round(totalPayment),
      schedule
    };
  },

  async applyLoan(params) {
    const res = await this.postApi('/api/loan/apply', params);
    if (res) return res;

    const db = await this.getDatabase() || (window.INITIAL_SEED_DATA ? JSON.parse(JSON.stringify(window.INITIAL_SEED_DATA)) : {});
    const p = db.productConfigs && db.productConfigs.pinjaman
      ? (db.productConfigs.pinjaman.types || []).find(t => t.code === params.productCode)
      : null;
    const rate = p ? p.rate : (params.productCode === 'KPR' ? 7.25 : params.productCode === 'KKB' ? 6.50 : params.productCode === 'KTA' ? 9.50 : 6);
    const calcType = p ? p.calcType : (params.productCode === 'KPR' || params.productCode === 'KUR' ? 'EFEKTIF' : 'FLAT');
    const monthlyRate = calcType === 'EFEKTIF' ? (rate / 100) / 12 : 0;
    let installment = params.requestedAmount / params.requestedTenorMonths;
    if (monthlyRate > 0) {
      const factor = Math.pow(1 + monthlyRate, params.requestedTenorMonths);
      installment = params.requestedAmount * ((monthlyRate * factor) / (factor - 1));
    } else {
      installment += (params.requestedAmount * (rate / 100) * (params.requestedTenorMonths / 12)) / params.requestedTenorMonths;
    }

    const application = {
      id: 'REQ-LOAN-' + (1000 + Math.floor(Math.random() * 9000)),
      applicantName: params.applicantName,
      nik: params.nik,
      productCode: params.productCode,
      productName: p ? p.name : 'Pinjaman Simulasi',
      requestedAmount: params.requestedAmount,
      requestedTenorMonths: params.requestedTenorMonths,
      interestRate: rate,
      calculationType: calcType,
      estimatedInstallment: Math.round(installment),
      monthlyIncome: params.monthlyIncome,
      existingDebtObligation: 0,
      totalDebtRatio: params.monthlyIncome > 0 ? Math.round((installment / params.monthlyIncome) * 10000) / 100 : 0,
      purpose: params.purpose,
      disbursementAccount: params.disbursementAccount,
      submissionDate: new Date().toLocaleString('id-ID'),
      status: 'MENUNGGU_PERSETUJUAN',
      adminNotes: 'Pengajuan baru simulasi secara online.',
      documents: [
        { name: 'e-KTP Pemohon', status: 'Terlampir' },
        { name: 'Slip Gaji / Rekening Koran', status: 'Terlampir' },
        { name: 'NPWP', status: 'Terlampir' }
      ]
    };
    db.loanApplications = db.loanApplications || [];
    db.loanApplications.unshift(application);
    await this.saveDatabase(db);
    return { success: true, message: 'Pengajuan pinjaman berhasil diajukan dan sedang menunggu review admin.', application };
  },

  async payLoanInstallment(loanId, fromAccount) {
    const res = await this.postApi('/api/loan/pay-installment', { loanId, fromAccount });
    if (res) return res;
    return { success: true, message: 'Pembayaran angsuran pinjaman berhasil.' };
  },

  // Investasi Emas & Reksa Dana
  async buyInvestment(productCode, amount, sourceAccount) {
    const res = await this.postApi('/api/invest/buy', { productCode, amount, sourceAccount });
    if (res) return res;
    return { success: true, message: 'Pembelian investasi berhasil.' };
  },

  async sellInvestment(userInvestmentId, unitsOrGrams, payoutAccount) {
    const res = await this.postApi('/api/invest/sell', { userInvestmentId, unitsOrGrams, payoutAccount });
    if (res) return res;
    return { success: true, message: 'Penjualan investasi berhasil diproses.' };
  },

  // Admin Portal Petugas Bank
  async adminApproveLoan(applicationId, adminNotes) {
    const res = await this.postApi('/api/admin/loan/approve', { applicationId, adminNotes });
    if (res) return res;

    const db = await this.getDatabase();
    if (!db) return { success: false, message: 'Database lokal tidak tersedia.' };
    const application = (db.loanApplications || []).find(item => item.id === applicationId);
    if (!application) return { success: false, message: 'Pengajuan pinjaman tidak ditemukan.' };
    if (application.status !== 'MENUNGGU_PERSETUJUAN') {
      return { success: false, message: 'Pengajuan pinjaman sudah diproses.' };
    }

    const amount = Number(application.requestedAmount);
    const tenor = Number(application.requestedTenorMonths);
    const installment = Number(application.estimatedInstallment);
    const account = (db.accounts || []).find(item => item.accountNumber === application.disbursementAccount);
    if (!Number.isFinite(amount) || amount <= 0 || !Number.isInteger(tenor) || tenor <= 0 || !Number.isFinite(installment)) {
      return { success: false, message: 'Data pengajuan pinjaman tidak valid.' };
    }
    if (!account) {
      return { success: false, message: 'Rekening pencairan tidak ditemukan. Pengajuan belum diproses.' };
    }

    const now = new Date();
    const date = now.toISOString().slice(0, 10);
    const nextDueDate = new Date(now.getTime());
    const dueDay = nextDueDate.getDate();
    nextDueDate.setDate(1);
    nextDueDate.setMonth(nextDueDate.getMonth() + 1);
    nextDueDate.setDate(Math.min(
      dueDay,
      new Date(nextDueDate.getFullYear(), nextDueDate.getMonth() + 1, 0).getDate()
    ));
    const loanId = `LOAN-${Date.now()}`;
    const contractNumber = `NUSA-PK-${now.getFullYear()}-${1000 + Math.floor(Math.random() * 9000)}`;
    const newBalance = (Number(account.balance) || 0) + amount;
    const holdBalance = Number(account.holdBalance) || 0;
    account.balance = newBalance;
    account.effectiveBalance = Math.max(0, newBalance - holdBalance);

    application.status = 'DISETUJUI';
    application.adminNotes = adminNotes || 'Disetujui oleh petugas bank.';

    db.loans = Array.isArray(db.loans) ? db.loans : [];
    db.loans.unshift({
      id: loanId,
      contractNumber,
      userId: account.userId || (db.currentUser && db.currentUser.id) || '',
      applicantName: application.applicantName,
      productCode: application.productCode,
      productName: application.productName,
      principal: amount,
      tenorMonths: tenor,
      interestRate: Number(application.interestRate) || 0,
      calculationType: application.calculationType,
      monthlyInstallment: installment,
      paidTenor: 0,
      remainingTenor: tenor,
      remainingPrincipal: amount,
      totalInterestPaid: 0,
      startDate: date,
      nextDueDate: nextDueDate.toISOString().slice(0, 10),
      disbursedAccount: application.disbursementAccount,
      status: 'AKTIF',
      purpose: application.purpose
    });

    db.mutations = Array.isArray(db.mutations) ? db.mutations : [];
    db.mutations.unshift({
      id: `MUT-${Date.now()}`,
      accountNumber: account.accountNumber,
      date: now.toISOString().replace('T', ' ').substring(0, 19),
      type: 'CR',
      amount,
      balanceAfter: newBalance,
      description: `Pencairan Pinjaman Kredit #${contractNumber}`,
      category: 'Pencairan Pinjaman',
      referenceNo: loanId
    });

    db.auditLogs = Array.isArray(db.auditLogs) ? db.auditLogs : [];
    db.auditLogs.unshift({
      timestamp: now.toLocaleString('id-ID'),
      actor: 'ADMIN',
      action: 'APPROVE_LOAN',
      target: applicationId,
      details: `Persetujuan pinjaman dan pencairan Rp ${amount.toLocaleString('id-ID')} ke ${account.accountNumber}`
    });

    await this.saveDatabase(db);
    const savedDb = await this.getDatabase();
    const savedApplication = (savedDb.loanApplications || []).find(item => item.id === applicationId);
    if (!savedApplication || savedApplication.status !== 'DISETUJUI') {
      return { success: false, message: 'Persetujuan gagal disimpan di browser ini.' };
    }

    return {
      success: true,
      message: `Pengajuan pinjaman disetujui. Dana Rp ${amount.toLocaleString('id-ID')} berhasil dicairkan ke rekening ${account.accountNumber}.`
    };
  },

  async adminRejectLoan(applicationId, adminNotes) {
    const res = await this.postApi('/api/admin/loan/reject', { applicationId, adminNotes });
    if (res) return res;

    const db = await this.getDatabase();
    if (!db) return { success: false, message: 'Database lokal tidak tersedia.' };
    const application = (db.loanApplications || []).find(item => item.id === applicationId);
    if (!application) return { success: false, message: 'Pengajuan pinjaman tidak ditemukan.' };
    if (application.status !== 'MENUNGGU_PERSETUJUAN') {
      return { success: false, message: 'Pengajuan pinjaman sudah diproses.' };
    }

    application.status = 'DITOLAK';
    application.adminNotes = adminNotes || 'Pengajuan belum memenuhi kualifikasi persetujuan kredit.';
    db.auditLogs = Array.isArray(db.auditLogs) ? db.auditLogs : [];
    db.auditLogs.unshift({
      timestamp: new Date().toLocaleString('id-ID'),
      actor: 'ADMIN',
      action: 'REJECT_LOAN',
      target: applicationId,
      details: 'Pengajuan pinjaman ditolak.'
    });

    await this.saveDatabase(db);
    const savedDb = await this.getDatabase();
    const savedApplication = (savedDb.loanApplications || []).find(item => item.id === applicationId);
    if (!savedApplication || savedApplication.status !== 'DITOLAK') {
      return { success: false, message: 'Penolakan gagal disimpan di browser ini.' };
    }

    return { success: true, message: 'Pengajuan pinjaman berhasil ditolak.' };
  },

  async adminUpdateAccount(accountNumber, status, balanceAdjustment) {
    const res = await this.postApi('/api/admin/account/update', { accountNumber, status, balanceAdjustment });
    if (res) return res;
    const db = await this.getDatabase();
    const acc = (db.accounts || []).find(a => a.accountNumber === accountNumber);
    if (acc) {
      if (status) acc.status = status;
      if (balanceAdjustment) {
        acc.balance += balanceAdjustment;
        acc.effectiveBalance = Math.max(0, acc.balance - (acc.holdBalance || 0));
      }
      await this.saveDatabase(db);
    }
    return { success: true, message: 'Akun berhasil diperbarui.' };
  },

  async adminUpdateProduct(productCategory, updates) {
    const res = await this.postApi('/api/admin/product/update', { productCategory, updates });
    if (res) return res;
    return { success: true, message: 'Produk perbankan diperbarui.' };
  },

  // Simulasi pembayaran QRIS (digunakan oleh modul pembayaran & scan kamera)
  async payViaQr(qrData, amount, fromAccount) {
    const db = await this.getDatabase();
    if (!db) return { success: false, message: 'Database tidak ditemukan.' };

    const nominal = parseFloat(amount) || 50000;
    const accNo = fromAccount || (db.accounts && db.accounts[0] ? db.accounts[0].accountNumber : null);

    if (accNo) {
      const res = await this.transfer({
        fromAccount: accNo,
        toAccount: 'QRIS-MERCHANT',
        amount: nominal,
        category: 'Pembayaran QRIS',
        description: `Pembayaran QRIS: ${qrData}`
      });
      return res;
    }

    const notif = {
      id: 'PAY-' + Date.now(),
      title: 'Pembayaran QRIS Berhasil',
      message: `Transaksi ${qrData} sebesar Rp ${nominal.toLocaleString('id-ID')} berhasil dibayar via QRIS.`,
      isRead: false,
      date: new Date().toLocaleString('id-ID')
    };
    db.notifications = db.notifications || [];
    db.notifications.unshift(notif);
    await this.saveDatabase(db);
    return { success: true, message: 'Pembayaran QRIS berhasil diproses.' };
  }
};
