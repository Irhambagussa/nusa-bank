/**
 * Modul: DASHBOARD ADMIN PERBANKAN
 * Mengelola seluruh produk, rekening nasabah, monitoring transaksi & audit trail,
 * bilyet deposito, dan persetujuan pengajuan pinjaman kredit.
 */
const AdminModule = {
  currentTab: 'OVERVIEW', // 'OVERVIEW', 'REKENING', 'PRODUK', 'TRANSAKSI', 'DEPOSITO', 'PINJAMAN', 'WARKAT'

  render(container, db) {
    const accounts = db.accounts || [];
    const deposits = db.deposits || [];
    const loans = db.loans || [];
    const applications = db.loanApplications || [];
    const instruments = db.giroInstruments || [];
    const mutations = db.mutations || [];
    const audits = db.auditLogs || [];

    // Hitung Metrik Bank
    const totalTabungan = accounts.filter(a => a.productType === 'TABUNGAN').reduce((sum, a) => sum + a.balance, 0);
    const totalGiro = accounts.filter(a => a.productType === 'GIRO').reduce((sum, a) => sum + a.balance, 0);
    const totalDeposito = deposits.filter(d => d.status === 'AKTIF').reduce((sum, d) => sum + d.principal, 0);
    const totalDPK = totalTabungan + totalGiro + totalDeposito;
    const totalKredit = loans.filter(l => l.status === 'AKTIF').reduce((sum, l) => sum + l.remainingPrincipal, 0);
    const pendingLoans = applications.filter(a => a.status === 'MENUNGGU_PERSETUJUAN').length;
    const pendingChecks = instruments.filter(i => i.status === 'DITERBITKAN' || i.status === 'MENUNGGU_KLIRING').length;

    container.innerHTML = `
      <div class="section-header">
        <div class="section-title">
          <h2><i class="fas fa-shield-alt" style="color: var(--accent-gold);"></i> Dashboard Administrator Perbankan</h2>
          <p>Pusat kendali operasional produk, manajemen rekening nasabah, otorisasi kredit, dan audit transaksi.</p>
        </div>
        <div class="section-actions">
          <span class="badge badge-warning" style="padding: 6px 12px; font-size: 0.8125rem;">
            <i class="fas fa-user-shield"></i> Mode Administrator (Bank Officer)
          </span>
        </div>
      </div>

      <!-- Navigation Tabs Admin -->
      <div style="display: flex; gap: 8px; margin-bottom: 24px; overflow-x: auto; padding-bottom: 4px;">
        <button class="btn ${this.currentTab === 'OVERVIEW' ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick="AdminModule.switchTab('OVERVIEW')">
          <i class="fas fa-tachometer-alt"></i> Ringkasan Eksekutif
        </button>
        <button class="btn ${this.currentTab === 'REKENING' ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick="AdminModule.switchTab('REKENING')">
          <i class="fas fa-users-cog"></i> Kelola Rekening (${accounts.length})
        </button>
        <button class="btn ${this.currentTab === 'PRODUK' ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick="AdminModule.switchTab('PRODUK')">
          <i class="fas fa-sliders-h"></i> Parameter Produk & Bunga
        </button>
        <button class="btn ${this.currentTab === 'PINJAMAN' ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick="AdminModule.switchTab('PINJAMAN')">
          <i class="fas fa-file-signature"></i> Otorisasi Kredit ${pendingLoans > 0 ? `<span class="badge badge-danger" style="margin-left: 4px;">${pendingLoans}</span>` : ''}
        </button>
        <button class="btn ${this.currentTab === 'WARKAT' ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick="AdminModule.switchTab('WARKAT')">
          <i class="fas fa-money-check"></i> Kliring Cek & BG ${pendingChecks > 0 ? `<span class="badge badge-warning" style="margin-left: 4px;">${pendingChecks}</span>` : ''}
        </button>
        <button class="btn ${this.currentTab === 'DEPOSITO' ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick="AdminModule.switchTab('DEPOSITO')">
          <i class="fas fa-landmark"></i> Kelola Deposito (${deposits.length})
        </button>
        <button class="btn ${this.currentTab === 'TRANSAKSI' ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick="AdminModule.switchTab('TRANSAKSI')">
          <i class="fas fa-clipboard-list"></i> Log Mutasi & Audit Trail
        </button>
      </div>

      <!-- Tab Content Area -->
      ${this.renderTabContent(db, { totalDPK, totalTabungan, totalGiro, totalDeposito, totalKredit, pendingLoans, pendingChecks, accounts, deposits, loans, applications, instruments, mutations, audits })}
    `;
  },

  switchTab(tab) {
    this.currentTab = tab;
    App.refreshCurrentView();
  },

  renderTabContent(db, data) {
    switch (this.currentTab) {
      case 'OVERVIEW': return this.renderOverview(data);
      case 'REKENING': return this.renderRekening(data.accounts);
      case 'PRODUK': return this.renderProduk(db.productConfigs);
      case 'PINJAMAN': return this.renderPinjaman(data.applications, data.loans);
      case 'WARKAT': return this.renderWarkat(data.instruments);
      case 'DEPOSITO': return this.renderDeposito(data.deposits);
      case 'TRANSAKSI': return this.renderTransaksi(data.mutations, data.audits);
      default: return '<p>Tab tidak ditemukan.</p>';
    }
  },

  // 1. Ringkasan Eksekutif
  renderOverview(data) {
    return `
      <!-- Metric Cards Grid -->
      <div class="grid-4" style="margin-bottom: 24px;">
        <div class="card stat-card green">
          <div class="stat-label">Total Dana Pihak Ketiga (DPK)</div>
          <div class="stat-value">${App.formatRupiah(data.totalDPK)}</div>
          <div class="stat-sub">
            <span>Tabungan + Giro + Deposito</span>
          </div>
        </div>

        <div class="card stat-card red">
          <div class="stat-label">Total Penyaluran Kredit</div>
          <div class="stat-value">${App.formatRupiah(data.totalKredit)}</div>
          <div class="stat-sub">
            <span>Outstanding Pokok Pinjaman Aktif</span>
          </div>
        </div>

        <div class="card stat-card gold">
          <div class="stat-label">Antrean Otorisasi Kredit</div>
          <div class="stat-value" style="color: var(--accent-gold);">${data.pendingLoans} Pengajuan</div>
          <div class="stat-sub">
            <span>Menunggu keputusan Approval Officer</span>
          </div>
        </div>

        <div class="card stat-card cyan">
          <div class="stat-label">Kliring Warkat Pending</div>
          <div class="stat-value" style="color: var(--info-cyan);">${data.pendingChecks} Warkat</div>
          <div class="stat-sub">
            <span>Cek & Bilyet Giro dalam antrean</span>
          </div>
        </div>
      </div>

      <div class="grid-2" style="margin-bottom: 24px;">
        <!-- Komposisi DPK -->
        <div class="card">
          <div class="card-header">
            <div class="card-title">
              <i class="fas fa-coins" style="color: var(--accent-gold);"></i> Komposisi Dana Pihak Ketiga (DPK)
            </div>
          </div>
          <div style="display: flex; flex-direction: column; gap: 14px; font-size: 0.875rem;">
            <div>
              <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
                <span>1. Tabungan Reguler & Prima</span>
                <strong>${App.formatRupiah(data.totalTabungan)}</strong>
              </div>
              <div style="height: 6px; background: #e2e8f0; border-radius: 9999px; overflow: hidden;">
                <div style="width: ${(data.totalTabungan/data.totalDPK*100).toFixed(1)}%; height: 100%; background: var(--primary-500);"></div>
              </div>
            </div>

            <div>
              <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
                <span>2. Giro Usaha / Bisnis Dinamis</span>
                <strong>${App.formatRupiah(data.totalGiro)}</strong>
              </div>
              <div style="height: 6px; background: #e2e8f0; border-radius: 9999px; overflow: hidden;">
                <div style="width: ${(data.totalGiro/data.totalDPK*100).toFixed(1)}%; height: 100%; background: var(--success-green);"></div>
              </div>
            </div>

            <div>
              <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
                <span>3. Deposito Berjangka (Time Deposit)</span>
                <strong>${App.formatRupiah(data.totalDeposito)}</strong>
              </div>
              <div style="height: 6px; background: #e2e8f0; border-radius: 9999px; overflow: hidden;">
                <div style="width: ${(data.totalDeposito/data.totalDPK*100).toFixed(1)}%; height: 100%; background: var(--accent-gold);"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- Tugas Prioritas Petugas Bank -->
        <div class="card">
          <div class="card-header">
            <div class="card-title">
              <i class="fas fa-tasks" style="color: var(--danger-red);"></i> Tugas Otorisasi Menunggu Tindakan
            </div>
          </div>
          <div style="display: flex; flex-direction: column; gap: 10px;">
            ${data.pendingLoans > 0 ? `
              <div style="padding: 12px; background: #fef2f2; border: 1px solid #fee2e2; border-radius: 8px; display: flex; justify-content: space-between; align-items: center;">
                <div>
                  <strong style="color: #991b1b;"><i class="fas fa-exclamation-circle"></i> ${data.pendingLoans} Pengajuan Pinjaman Baru</strong>
                  <div style="font-size: 0.75rem; color: #7f1d1d;">KPR, KTA, atau KUR membutuhkan peninjauan DSR & persetujuan.</div>
                </div>
                <button class="btn btn-danger btn-sm" onclick="AdminModule.switchTab('PINJAMAN')">Tinjau Sekarang</button>
              </div>
            ` : '<div style="color: var(--text-muted); font-size: 0.8125rem;">Tidak ada antrean pinjaman menunggu tindakan.</div>'}

            ${data.pendingChecks > 0 ? `
              <div style="padding: 12px; background: #fffbeb; border: 1px solid #fef3c7; border-radius: 8px; display: flex; justify-content: space-between; align-items: center;">
                <div>
                  <strong style="color: #92400e;"><i class="fas fa-clock"></i> ${data.pendingChecks} Warkat Cek / Bilyet Giro</strong>
                  <div style="font-size: 0.75rem; color: #78350f;">Warkat yang diterbitkan nasabah menunggu proses kliring.</div>
                </div>
                <button class="btn btn-gold btn-sm" onclick="AdminModule.switchTab('WARKAT')">Kliring Warkat</button>
              </div>
            ` : '<div style="color: var(--text-muted); font-size: 0.8125rem;">Semua warkat telah selesai dikliringkan.</div>'}
          </div>
        </div>
      </div>
    `;
  },

  // 2. Kelola Rekening Nasabah
  renderRekening(accounts) {
    return `
      <div class="card">
        <div class="card-header">
          <div class="card-title">
            <i class="fas fa-users-cog" style="color: var(--primary-500);"></i> Manajemen Seluruh Rekening Nasabah
          </div>
        </div>

        <div class="table-responsive">
          <table class="table">
            <thead>
              <tr>
                <th>No. Rekening</th>
                <th>Nama Pemilik & CIF</th>
                <th>Jenis Produk</th>
                <th>Saldo Tertera</th>
                <th>Saldo Tertahan</th>
                <th>Saldo Efektif</th>
                <th>Status Rekening</th>
                <th style="text-align: center;">Tindakan Admin</th>
              </tr>
            </thead>
            <tbody>
              ${accounts.map(acc => `
                <tr>
                  <td style="font-family: monospace; font-weight: 700; color: var(--primary-800);">${acc.accountNumber}</td>
                  <td>
                    <strong>${acc.accountHolder}</strong>
                    <div style="font-size: 0.75rem; color: var(--text-muted);">${acc.branch}</div>
                  </td>
                  <td>
                    <span class="badge ${acc.productType === 'TABUNGAN' ? 'badge-info' : 'badge-warning'}">
                      ${acc.productName}
                    </span>
                  </td>
                  <td style="font-weight: 700;">${App.formatRupiah(acc.balance)}</td>
                  <td style="color: var(--text-muted);">${App.formatRupiah(acc.holdBalance)}</td>
                  <td style="font-weight: 700; color: var(--success-green);">${App.formatRupiah(acc.effectiveBalance)}</td>
                  <td>
                    <span class="badge ${acc.status === 'AKTIF' ? 'badge-success' : 'badge-danger'}">
                      ${acc.status}
                    </span>
                  </td>
                  <td style="text-align: center; white-space: nowrap;">
                    <button class="btn btn-secondary btn-sm" onclick="AdminModule.showEditAccountModal('${acc.accountNumber}')">
                      <i class="fas fa-edit"></i> Ubah Status / Saldo
                    </button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  showEditAccountModal(accNo) {
    const acc = App.state.db.accounts.find(a => a.accountNumber === accNo);

    App.showModal(`Ubah Status & Saldo Rekening: ${accNo}`, `
      <form id="form-edit-acc" onsubmit="AdminModule.submitEditAccount(event, '${accNo}')">
        <div class="form-group">
          <label class="form-label">Pemilik & Produk</label>
          <input type="text" class="form-input" value="${acc.accountHolder} (${acc.productName})" disabled />
        </div>

        <div class="form-group">
          <label class="form-label">Status Rekening</label>
          <select id="edit-acc-status" class="form-select">
            <option value="AKTIF" ${acc.status === 'AKTIF' ? 'selected' : ''}>AKTIF (Operasional Normal)</option>
            <option value="SUSPEND" ${acc.status === 'SUSPEND' ? 'selected' : ''}>SUSPEND (Ditangguhkan Sementara)</option>
            <option value="BLOKIR" ${acc.status === 'BLOKIR' ? 'selected' : ''}>BLOKIR (Dibekukan oleh Petugas Bank)</option>
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Saldo Saat Ini (Rp)</label>
          <input type="text" class="form-input" value="${App.formatRupiah(acc.balance)}" disabled />
        </div>

        <div class="form-group">
          <label class="form-label">Penyesuaian / Koreksi Saldo (+ Tambah atau - Kurang)</label>
          <input type="number" id="edit-acc-adj" class="form-input" value="0" placeholder="0 jika tidak ada penyesuaian" />
          <div class="form-hint">Masukkan angka positif untuk kredit dana, atau angka negatif untuk debit dana simulasi.</div>
        </div>

        <div class="modal-footer" style="margin: 20px -24px -24px -24px;">
          <button type="button" class="btn btn-secondary" onclick="App.closeModal()">Batal</button>
          <button type="submit" class="btn btn-primary"><i class="fas fa-save"></i> Simpan Perubahan</button>
        </div>
      </form>
    `);
  },

  async submitEditAccount(e, accNo) {
    e.preventDefault();
    const status = document.getElementById('edit-acc-status').value;
    const adj = parseFloat(document.getElementById('edit-acc-adj').value) || 0;

    App.showLoading(true);
    const res = await BankApi.adminUpdateAccount(accNo, status, adj);
    App.showLoading(false);

    if (res.success) {
      App.closeModal();
      App.toast(res.message, 'success');
      await App.loadState();
    } else {
      App.toast(res.message, 'danger');
    }
  },

  // 3. Parameter Produk & Bunga
  renderProduk(configs) {
    const tabungan = configs.tabungan || {};
    const giro = configs.giro || {};
    const deposito = configs.deposito || {};

    return `
      <div class="grid-2">
        <!-- Tabungan & Giro Setting -->
        <div class="card">
          <div class="card-header">
            <div class="card-title">
              <i class="fas fa-cog" style="color: var(--primary-500);"></i> Pengaturan Tabungan & Giro
            </div>
          </div>

          <form onsubmit="AdminModule.saveSavingConfig(event)">
            <div class="form-group">
              <label class="form-label">Suku Bunga Tabungan (% p.a.)</label>
              <input type="number" step="0.01" id="cfg-tab-rate" class="form-input" value="${tabungan.interestRate || 1.75}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Biaya Administrasi Tabungan Bulanan (Rp)</label>
              <input type="number" id="cfg-tab-fee" class="form-input" value="${tabungan.adminFee || 7500}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Biaya Pemeliharaan Rekening Giro (Rp)</label>
              <input type="number" id="cfg-giro-fee" class="form-input" value="${giro.adminFee || 25000}" required />
            </div>
            <button type="submit" class="btn btn-primary btn-block">Simpan Pengaturan Tabungan & Giro</button>
          </form>
        </div>

        <!-- Deposito Setting -->
        <div class="card">
          <div class="card-header">
            <div class="card-title">
              <i class="fas fa-percentage" style="color: var(--accent-gold);"></i> Pengaturan Suku Bunga Deposito
            </div>
          </div>

          <form onsubmit="AdminModule.saveDepositConfig(event)">
            <div class="form-group">
              <label class="form-label">Tarif Pajak PPh Bunga Deposito (%)</label>
              <input type="number" step="0.5" id="cfg-dep-tax" class="form-input" value="${deposito.taxRate || 20}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Minimal Penempatan Deposito (Rp)</label>
              <input type="number" id="cfg-dep-min" class="form-input" value="${deposito.minPlacement || 5000000}" required />
            </div>
            <div style="font-size: 0.8125rem; color: var(--text-muted); margin-bottom: 12px;">
              Tiering Suku Bunga per Tenor: 1 Bln (3.5%), 3 Bln (4.25%), 6 Bln (4.75%), 12 Bln (5.25%), 24 Bln (5.75%)
            </div>
            <button type="submit" class="btn btn-gold btn-block">Simpan Pengaturan Deposito</button>
          </form>
        </div>
      </div>
    `;
  },

  async saveSavingConfig(e) {
    e.preventDefault();
    const rate = parseFloat(document.getElementById('cfg-tab-rate').value);
    const tabFee = parseFloat(document.getElementById('cfg-tab-fee').value);
    const giroFee = parseFloat(document.getElementById('cfg-giro-fee').value);

    App.showLoading(true);
    await BankApi.adminUpdateProduct('tabungan', { interestRate: rate, adminFee: tabFee });
    await BankApi.adminUpdateProduct('giro', { adminFee: giroFee });
    App.showLoading(false);

    App.toast('Parameter produk Tabungan dan Giro berhasil disimpan!', 'success');
    await App.loadState();
  },

  async saveDepositConfig(e) {
    e.preventDefault();
    const tax = parseFloat(document.getElementById('cfg-dep-tax').value);
    const min = parseFloat(document.getElementById('cfg-dep-min').value);

    App.showLoading(true);
    await BankApi.adminUpdateProduct('deposito', { taxRate: tax, minPlacement: min });
    App.showLoading(false);

    App.toast('Parameter produk Deposito berhasil disimpan!', 'success');
    await App.loadState();
  },

  // 4. Otorisasi Pinjaman (Credit Committee)
  renderPinjaman(applications, loans) {
    return `
      <!-- Antrean Pengajuan Kredit Baru -->
      <div class="card" style="margin-bottom: 24px;">
        <div class="card-header">
          <div class="card-title">
            <i class="fas fa-user-check" style="color: var(--danger-red);"></i> Antrean Permohonan Kredit Menunggu Persetujuan
          </div>
          <span class="badge badge-warning">${applications.filter(a => a.status === 'MENUNGGU_PERSETUJUAN').length} Menunggu Keputusan</span>
        </div>

        <div class="table-responsive">
          <table class="table">
            <thead>
              <tr>
                <th>No. Berkas</th>
                <th>Nama Pemohon & NIK</th>
                <th>Produk & Tujuan</th>
                <th>Gaji / Bln</th>
                <th>Plafon Diajukan</th>
                <th>Tenor & Angsuran</th>
                <th>Rasio DSR</th>
                <th>Status</th>
                <th style="text-align: center;">Keputusan Komite Kredit</th>
              </tr>
            </thead>
            <tbody>
              ${applications.length === 0 ? `
                <tr><td colspan="9" style="text-align:center; padding: 24px; color: var(--text-muted);">Tidak ada pengajuan kredit yang masuk.</td></tr>
              ` : applications.map(app => `
                <tr style="${app.status === 'MENUNGGU_PERSETUJUAN' ? 'background: #fffdf5;' : ''}">
                  <td style="font-family: monospace; font-weight: 700;">${app.id}</td>
                  <td>
                    <strong>${app.applicantName}</strong>
                    <div style="font-size: 0.75rem; color: var(--text-muted);">NIK: ${app.nik}</div>
                  </td>
                  <td>
                    <strong>${app.productName}</strong>
                    <div style="font-size: 0.75rem; color: var(--text-muted);">${app.purpose}</div>
                  </td>
                  <td style="font-weight: 600;">${App.formatRupiah(app.monthlyIncome)}</td>
                  <td style="font-weight: 700; color: var(--primary-700);">${App.formatRupiah(app.requestedAmount)}</td>
                  <td>
                    <strong>${app.requestedTenorMonths} Bulan</strong>
                    <div style="font-size: 0.75rem; color: var(--text-muted);">${App.formatRupiah(app.estimatedInstallment)}/bln</div>
                  </td>
                  <td>
                    <span class="badge ${app.totalDebtRatio < 35 ? 'badge-success' : 'badge-danger'}">
                      ${app.totalDebtRatio}% DSR
                    </span>
                  </td>
                  <td>
                    <span class="badge ${app.status === 'MENUNGGU_PERSETUJUAN' ? 'badge-warning' : app.status === 'DISETUJUI' ? 'badge-success' : 'badge-danger'}">
                      ${app.status}
                    </span>
                  </td>
                  <td style="text-align: center; white-space: nowrap;">
                    ${app.status === 'MENUNGGU_PERSETUJUAN' ? `
                      <button class="btn btn-success btn-sm" onclick="AdminModule.decideLoan('${app.id}', 'APPROVE')">
                        <i class="fas fa-check"></i> Setujui & Cairkan
                      </button>
                      <button class="btn btn-danger btn-sm" onclick="AdminModule.decideLoan('${app.id}', 'REJECT')">
                        <i class="fas fa-times"></i> Tolak
                      </button>
                    ` : `
                      <span style="font-size: 0.75rem; color: var(--text-muted);">${app.adminNotes || 'Selesai'}</span>
                    `}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  async decideLoan(appId, decision) {
    const isApprove = decision === 'APPROVE';
    const notes = await App.showPrompt(
      isApprove ? 'Setujui Pengajuan Pinjaman' : 'Tolak Pengajuan Pinjaman',
      isApprove
        ? 'Berikan catatan persetujuan dan hasil verifikasi kredit.'
        : 'Berikan catatan penolakan yang jelas untuk nasabah.',
      isApprove
        ? 'Dokumen lengkap, DSR di bawah batas maksimal, disetujui untuk dicairkan.'
        : 'Penghasilan tidak mencukupi untuk angsuran.',
      { confirmLabel: isApprove ? 'Setujui Pinjaman' : 'Tolak Pengajuan', tone: isApprove ? 'gold' : 'danger', icon: isApprove ? 'badge-check' : 'circle-x' }
    );
    if (notes === null || !notes.trim()) return;

    App.showLoading(true);
    const res = isApprove
      ? await BankApi.adminApproveLoan(appId, notes)
      : await BankApi.adminRejectLoan(appId, notes);
    App.showLoading(false);

    if (res.success) {
      App.toast(res.message, isApprove ? 'success' : 'warning');
      await App.loadState();
    } else {
      App.toast(res.message, 'danger');
    }
  },

  // 5. Kliring Warkat Cek & BG
  renderWarkat(instruments) {
    return `
      <div class="card">
        <div class="card-header">
          <div class="card-title">
            <i class="fas fa-money-check" style="color: var(--accent-gold);"></i> Daftar Kliring Cek & Bilyet Giro Nasabah
          </div>
        </div>

        <div class="table-responsive">
          <table class="table">
            <thead>
              <tr>
                <th>No. Seri Warkat</th>
                <th>Rekening Giro Penerbit</th>
                <th>Jenis Warkat</th>
                <th>Penerima Dana</th>
                <th>Nominal (Rp)</th>
                <th>Tgl Efektif</th>
                <th>Status</th>
                <th style="text-align: center;">Tindakan Kliring</th>
              </tr>
            </thead>
            <tbody>
              ${instruments.map(ins => `
                <tr>
                  <td style="font-family: monospace; font-weight: 700;">${ins.serialNumber}</td>
                  <td>${ins.accountNumber}</td>
                  <td><span class="badge ${ins.type === 'CEK_TUNAI' ? 'badge-info' : 'badge-warning'}">${ins.type}</span></td>
                  <td><strong>${ins.payee}</strong></td>
                  <td style="font-weight: 700;">${App.formatRupiah(ins.amount)}</td>
                  <td>${ins.effectiveDate}</td>
                  <td>
                    <span class="badge ${ins.status === 'TERCAIRKAN' ? 'badge-success' : ins.status.includes('DITOLAK') ? 'badge-danger' : 'badge-warning'}">
                      ${ins.status}
                    </span>
                  </td>
                  <td style="text-align: center; white-space: nowrap;">
                    ${ins.status === 'DITERBITKAN' || ins.status === 'MENUNGGU_KLIRING' ? `
                      <button class="btn btn-success btn-sm" onclick="GiroModule.processClear('${ins.id}', 'APPROVE')">
                        <i class="fas fa-check"></i> Kliringkan
                      </button>
                      <button class="btn btn-danger btn-sm" onclick="GiroModule.processClear('${ins.id}', 'REJECT')">
                        <i class="fas fa-times"></i> Tolak Kliring
                      </button>
                    ` : `<span style="font-size: 0.75rem; color: var(--text-muted);">Selesai</span>`}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  // 6. Kelola Deposito
  renderDeposito(deposits) {
    return `
      <div class="card">
        <div class="card-header">
          <div class="card-title">
            <i class="fas fa-landmark" style="color: var(--primary-500);"></i> Portofolio Seluruh Bilyet Deposito Nasabah
          </div>
        </div>

        <div class="table-responsive">
          <table class="table">
            <thead>
              <tr>
                <th>No. Bilyet Deposito</th>
                <th>Rekening Sumber</th>
                <th>Nominal Pokok</th>
                <th>Tenor & Bunga</th>
                <th>Tgl Pembukaan</th>
                <th>Tgl Jatuh Tempo</th>
                <th>Bunga Bersih</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${deposits.map(d => `
                <tr>
                  <td style="font-family: monospace; font-weight: 700;">${d.certificateNumber}</td>
                  <td>${d.sourceAccount}</td>
                  <td style="font-weight: 700;">${App.formatRupiah(d.principal)}</td>
                  <td>${d.tenorMonths} Bulan (${d.interestRate}%)</td>
                  <td>${d.startDate}</td>
                  <td style="font-weight: 600;">${d.maturityDate}</td>
                  <td style="color: var(--success-green); font-weight: 700;">+ ${App.formatRupiah(d.netInterest)}</td>
                  <td>
                    <span class="badge ${d.status === 'AKTIF' ? 'badge-success' : 'badge-neutral'}">
                      ${d.status}
                    </span>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  // 7. Log Mutasi & Audit Trail
  renderTransaksi(mutations, audits) {
    return `
      <div class="grid-2">
        <!-- Log Mutasi Terpusat -->
        <div class="card">
          <div class="card-header">
            <div class="card-title">
              <i class="fas fa-list-alt" style="color: var(--primary-500);"></i> Log Transaksi Terpusat (Mutasi)
            </div>
          </div>
          <div class="table-responsive" style="max-height: 450px; overflow-y: auto;">
            <table class="table">
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Rekening</th>
                  <th>Uraian</th>
                  <th style="text-align: right;">Nominal</th>
                </tr>
              </thead>
              <tbody>
                ${mutations.map(m => `
                  <tr>
                    <td style="font-size: 0.75rem;">${m.date}</td>
                    <td style="font-family: monospace; font-size: 0.75rem;">${m.accountNumber}</td>
                    <td>
                      <div style="font-size: 0.8125rem; font-weight: 600;">${m.description}</div>
                      <div style="font-size: 0.7rem; color: var(--text-muted);">${m.category} • Ref: ${m.referenceNo}</div>
                    </td>
                    <td style="text-align: right; white-space: nowrap; font-weight: 700;" class="${m.type === 'CR' ? 'amount-cr' : 'amount-db'}">
                      ${m.type === 'CR' ? '+ ' : '- '} ${App.formatRupiah(m.amount)}
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <!-- Audit Trail Sistem -->
        <div class="card">
          <div class="card-header">
            <div class="card-title">
              <i class="fas fa-user-shield" style="color: var(--accent-gold);"></i> Audit Trail Aktivitas Sistem
            </div>
          </div>
          <div class="table-responsive" style="max-height: 450px; overflow-y: auto;">
            <table class="table">
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Aktor</th>
                  <th>Tindakan & Target</th>
                  <th>Detail Audit</th>
                </tr>
              </thead>
              <tbody>
                ${audits.map(a => `
                  <tr>
                    <td style="font-size: 0.75rem; white-space: nowrap;">${a.timestamp}</td>
                    <td><span class="badge badge-info">${a.actor}</span></td>
                    <td>
                      <strong style="font-size: 0.75rem;">${a.action}</strong>
                      <div style="font-size: 0.7rem; color: var(--text-muted);">${a.target}</div>
                    </td>
                    <td style="font-size: 0.8125rem;">${a.details}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }
};

