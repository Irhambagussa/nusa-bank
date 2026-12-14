/**
 * Modul Produk: PINJAMAN & SIMULASI KREDIT
 * Menangani kalkulator angsuran (KPR, KKB, KTA, KUR) dengan bunga Efektif/Flat,
 * tabel jadwal amortisasi pokok & bunga, pengajuan kredit, dan bayar angsuran.
 */
const PinjamanModule = {
  currentType: 'KPR',
  currentAmount: 180000000,
  currentTenor: 120,
  scheduleData: null,

  types: {
    KPR: { name: 'Kredit Pemilikan Rumah (KPR)', rate: 7.25, type: 'EFEKTIF', minA: 50000000, maxA: 1000000000, minT: 12, maxT: 240 },
    KKB: { name: 'Kredit Kendaraan Bermotor (KKB)', rate: 6.50, type: 'FLAT', minA: 20000000, maxA: 500000000, minT: 12, maxT: 60 },
    KTA: { name: 'Kredit Tanpa Agunan (KTA)', rate: 9.50, type: 'FLAT', minA: 5000000, maxA: 100000000, minT: 6, maxT: 36 },
    KUR: { name: 'Kredit Usaha Rakyat (KUR)', rate: 6.00, type: 'EFEKTIF', minA: 10000000, maxA: 500000000, minT: 12, maxT: 60 }
  },

  render(container, db) {
    const loans = db.loans || [];
    const apps = db.loanApplications || [];

    container.innerHTML = `
      <!-- Simulator Kredit Box -->
      <div class="nusa-card">
        <div class="nusa-card-header">
          <div class="nusa-card-title">
            <i data-lucide="calculator"></i> Kalkulator Simulasi Kredit & Angsuran
          </div>
          <span class="badge-nusa active">Bunga Kompetitif</span>
        </div>

        <!-- 4 Tombol Pilihan Jenis Pinjaman -->
        <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 24px;">
          ${Object.entries(this.types).map(([code, p]) => `
            <button class="btn-nusa ${this.currentType === code ? 'btn-nusa-primary' : 'btn-nusa-outline'}" onclick="PinjamanModule.selectType('${code}')" style="flex-direction: column; padding: 14px 8px; border-radius: var(--radius-md);">
              <strong style="font-size: 0.95rem;">${code}</strong>
              <small style="font-size: 0.72rem; opacity: 0.85;">${p.rate}% (${p.type})</small>
            </button>
          `).join('')}
        </div>

        <div class="grid-2">
          <!-- Controls -->
          <div>
            <div class="form-group">
              <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
                <label class="form-label">Nominal Pengajuan Pinjaman:</label>
                <strong id="label-amount" style="color: var(--nusa-navy-900); font-size: 1.15rem;">Rp 180.000.000</strong>
              </div>
              <input type="range" id="slide-amt" class="form-control" min="10000000" max="1000000000" step="5000000" value="180000000" oninput="PinjamanModule.onSlideAmt(this.value)" />
            </div>

            <div class="form-group" style="margin-top: 20px;">
              <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
                <label class="form-label">Jangka Waktu (Tenor):</label>
                <strong id="label-tenor" style="color: var(--nusa-navy-900); font-size: 1.15rem;">120 Bulan (10 Tahun)</strong>
              </div>
              <input type="range" id="slide-ten" class="form-control" min="12" max="240" step="6" value="120" oninput="PinjamanModule.onSlideTen(this.value)" />
            </div>
          </div>

          <!-- Hasil Angsuran Box -->
          <div style="background: #f8fafc; border: 1px solid var(--nusa-border); border-radius: var(--radius-md); padding: 22px; display: flex; flex-direction: column; justify-content: space-between;">
            <div>
              <div style="font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em;">Estimasi Angsuran Bulanan:</div>
              <div id="sim-installment" style="font-size: 2.2rem; font-weight: 800; color: var(--nusa-navy-900); margin: 6px 0 10px 0;">
                Rp 2.110.840 <small style="font-size: 0.9rem; font-weight: 500;">/ bln</small>
              </div>

              <div style="font-size: 0.82rem; color: var(--text-muted); display: flex; flex-direction: column; gap: 6px;">
                <div>Suku Bunga: <strong id="sim-rate" style="color: var(--nusa-navy-900);">7.25% p.a. Efektif</strong></div>
                <div>Total Pembayaran: <strong id="sim-total-pay" style="color: var(--nusa-navy-900);">-</strong></div>
              </div>
            </div>

            <div style="display: flex; gap: 10px; margin-top: 20px;">
              <button class="btn-nusa btn-nusa-outline btn-nusa-block btn-nusa-sm" onclick="PinjamanModule.showSchedule()">
                <i data-lucide="calendar"></i> Tabel Angsuran
              </button>
              <button class="btn-nusa btn-nusa-gold btn-nusa-block btn-nusa-sm" onclick="PinjamanModule.showApply()">
                <i data-lucide="file-signature"></i> Ajukan Pinjaman
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Antrean Pengajuan Kredit Nasabah -->
      ${apps.length > 0 ? `
      <div class="nusa-card">
        <div class="nusa-card-header">
          <div class="nusa-card-title">
            <i data-lucide="clipboard-list"></i> Status Pengajuan Pinjaman
          </div>
          <span class="badge-nusa neutral">${apps.length} Pengajuan</span>
        </div>
        <div class="nusa-table-wrap">
          <table class="nusa-table">
            <thead>
              <tr>
                <th>ID Pengajuan</th>
                <th>Produk</th>
                <th>Nominal</th>
                <th>Tenor</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${apps.map(a => `
                <tr>
                  <td style="font-family: monospace; font-weight: 700;">${a.id}</td>
                  <td><strong>${a.productName || a.productCode}</strong></td>
                  <td>${App.formatRupiah(a.requestedAmount)}</td>
                  <td>${a.requestedTenorMonths} Bulan</td>
                  <td>
                    <span class="badge-nusa ${a.status === 'DISETUJUI' ? 'success' : a.status === 'DITOLAK' ? 'danger' : 'neutral'}">
                      ${a.status === 'MENUNGGU_PERSETUJUAN' ? 'MENUNGGU PERSETUJUAN' : (a.status || '-')}
                    </span>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
      ` : ''}

      <!-- Fasilitas Pinjaman Berjalan -->
      <div class="nusa-card">
        <div class="nusa-card-header">
          <div class="nusa-card-title">
            <i data-lucide="file-contract"></i> Pinjaman Saya yang Sedang Berjalan
          </div>
          <span class="badge-nusa neutral">${loans.length} Fasilitas Aktif</span>
        </div>

        <div class="nusa-table-wrap">
          <table class="nusa-table">
            <thead>
              <tr>
                <th>No. Kontrak Pinjaman</th>
                <th>Jenis Pembiayaan</th>
                <th>Plafon Awal</th>
                <th>Sisa Pokok Utang</th>
                <th>Tenor</th>
                <th style="text-align: right;">Angsuran / Bln</th>
                <th>Jatuh Tempo</th>
                <th>Status</th>
                <th style="text-align: center;">Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${loans.map(l => `
                <tr>
                  <td style="font-family: monospace; font-weight: 700; color: var(--nusa-navy-900);">${l.contractNumber}</td>
                  <td><strong>${l.productName}</strong></td>
                  <td>${App.formatRupiah(l.principal)}</td>
                  <td style="font-weight: 700; color: var(--danger);">${App.formatRupiah(l.remainingPrincipal)}</td>
                  <td>${l.paidTenor} / ${l.tenorMonths} Bln</td>
                  <td style="text-align: right; font-weight: 700;">${App.formatRupiah(l.monthlyInstallment)}</td>
                  <td>${l.nextDueDate}</td>
                  <td><span class="badge-nusa ${l.status === 'AKTIF' ? 'success' : 'neutral'}">${l.status}</span></td>
                  <td style="text-align: center;">
                    ${l.status === 'AKTIF' ? `
                      <button class="btn-nusa btn-nusa-gold btn-nusa-sm" onclick="PinjamanModule.payInstallment('${l.id}', '${l.monthlyInstallment}')">
                        Bayar Angsuran
                      </button>
                    ` : '<span style="color: var(--text-muted); font-size: 0.75rem;">Lunas</span>'}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    setTimeout(() => this.recalc(), 50);
  },

  selectType(code) {
    this.currentType = code;
    const p = this.types[code];
    this.currentAmount = p.minA;
    this.currentTenor = p.minT;
    this.render(document.getElementById('content-area'), App.state.db);
  },

  onSlideAmt(val) {
    this.currentAmount = parseFloat(val);
    document.getElementById('label-amount').innerText = App.formatRupiah(this.currentAmount);
    this.recalc();
  },

  onSlideTen(val) {
    this.currentTenor = parseInt(val);
    document.getElementById('label-tenor').innerText = `${this.currentTenor} Bulan (${(this.currentTenor/12).toFixed(1)} Thn)`;
    this.recalc();
  },

  async recalc() {
    const p = this.types[this.currentType];
    const sAmt = document.getElementById('slide-amt');
    const sTen = document.getElementById('slide-ten');

    if (sAmt) {
      sAmt.min = p.minA; sAmt.max = p.maxA; sAmt.value = this.currentAmount;
      document.getElementById('label-amount').innerText = App.formatRupiah(this.currentAmount);
    }
    if (sTen) {
      sTen.min = p.minT; sTen.max = p.maxT; sTen.value = this.currentTenor;
      document.getElementById('label-tenor').innerText = `${this.currentTenor} Bulan (${(this.currentTenor/12).toFixed(1)} Thn)`;
    }

    const calc = await BankApi.calculateLoan(this.currentAmount, this.currentTenor, p.rate, p.type);
    this.scheduleData = calc;

    const elInst = document.getElementById('sim-installment');
    const elRate = document.getElementById('sim-rate');
    const elTot = document.getElementById('sim-total-pay');

    if (elInst) elInst.innerHTML = `${App.formatRupiah(calc.monthlyInstallment)} <small style="font-size: 0.85rem; font-weight: normal;">/ bulan</small>`;
    if (elRate) elRate.innerText = `${p.rate}% p.a. ${p.type}`;
    if (elTot) elTot.innerText = App.formatRupiah(calc.totalPayment);
  },

  async showSchedule() {
    if (!this.scheduleData || !Array.isArray(this.scheduleData.schedule)) {
      await this.recalc();
    }

    const s = this.scheduleData;
    if (!s || !Array.isArray(s.schedule)) {
      App.toast('Jadwal angsuran belum tersedia. Silakan coba lagi.', 'danger');
      return;
    }

    App.showModal(`Jadwal Angsuran - ${s.tenorMonths} Bulan`, `
      <div class="bank-table-container" style="max-height: 380px; overflow-y: auto;">
        <table class="bank-table">
          <thead>
            <tr>
              <th>Bulan</th>
              <th style="text-align: right;">Total Angsuran</th>
              <th style="text-align: right;">Porsi Pokok</th>
              <th style="text-align: right;">Porsi Bunga</th>
              <th style="text-align: right;">Sisa Pokok Utang</th>
            </tr>
          </thead>
          <tbody>
            ${s.schedule.map(r => `
              <tr>
                <td>Bulan #${r.month}</td>
                <td style="text-align: right; font-weight: 700;">${App.formatRupiah(r.installment)}</td>
                <td style="text-align: right; color: var(--bank-blue);">${App.formatRupiah(r.principalPortion)}</td>
                <td style="text-align: right; color: var(--danger);">${App.formatRupiah(r.interestPortion)}</td>
                <td style="text-align: right; font-weight: 700;">${App.formatRupiah(r.remainingPrincipal)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      <div class="modal-footer" style="margin: 20px -24px -24px -24px;">
        <button type="button" class="btn-bank btn-bank-outline" onclick="App.closeModal()">Tutup</button>
      </div>
    `);
  },

  showApply() {
    const user = App.state.db.currentUser || {};
    const tabungan = (App.state.db.accounts || []).find(a => a.productType === 'TABUNGAN');
    if (!tabungan) {
      App.toast('Silakan buat akun & rekening Tabungan terlebih dahulu untuk mengajukan pinjaman.', 'info');
      App.showRegisterModal();
      return;
    }

    const product = this.types[this.currentType];
    App.showModal(`Pengajuan Pinjaman ${this.currentType}`, `
      <form onsubmit="PinjamanModule.submitApply(event)">
        <div class="form-group">
          <label class="form-label">Nama Pemohon</label>
          <input type="text" id="a-name" class="form-control" value="${user.name}" required />
        </div>
        <div class="form-group">
          <label class="form-label">Nominal Pinjaman Diajukan</label>
          <input type="number" id="a-amt" class="form-control" value="${this.currentAmount}" min="${product.minA}" max="${product.maxA}" required />
        </div>
        <div class="form-group">
          <label class="form-label">Tenor (Bulan)</label>
          <input type="number" id="a-ten" class="form-control" value="${this.currentTenor}" min="${product.minT}" max="${product.maxT}" required />
        </div>
        <div class="form-group">
          <label class="form-label">Tujuan Penggunaan Pinjaman</label>
          <input type="text" id="a-purpose" class="form-control" placeholder="Contoh: Pembelian rumah impian atau modal kerja usaha" required />
        </div>
        <div class="modal-footer" style="margin: 20px -24px -24px -24px;">
          <button type="button" class="btn-bank btn-bank-outline" onclick="App.closeModal()">Batal</button>
          <button type="submit" class="btn-bank btn-bank-gold"><i class="fas fa-paper-plane"></i> Kirim Pengajuan</button>
        </div>
      </form>
    `);
  },

  async submitApply(e) {
    e.preventDefault();
    const name = document.getElementById('a-name').value.trim();
    const amount = parseFloat(document.getElementById('a-amt').value);
    const tenor = parseInt(document.getElementById('a-ten').value);
    const purpose = document.getElementById('a-purpose').value.trim();
    const tabungan = App.state.db.accounts.find(a => a.productType === 'TABUNGAN');
    const user = App.state.db.currentUser || {};
    const product = this.types[this.currentType];

    if (name.length < 3) return App.toast('Nama pemohon minimal 3 karakter.', 'danger');
    if (!Number.isFinite(amount) || amount <= 0) return App.toast('Nominal pinjaman tidak valid.', 'danger');
    if (amount < product.minA || amount > product.maxA) return App.toast(`Nominal pinjaman harus Rp ${App.formatRupiah(product.minA)} - Rp ${App.formatRupiah(product.maxA)}.`, 'danger');
    if (!Number.isInteger(tenor) || tenor <= 0) return App.toast('Tenor pinjaman tidak valid.', 'danger');
    if (tenor < product.minT || tenor > product.maxT) return App.toast(`Tenor harus antara ${product.minT} - ${product.maxT} bulan.`, 'danger');
    if (purpose.length < 5) return App.toast('Tujuan penggunaan pinjaman minimal 5 karakter.', 'danger');

    const submitButton = e.submitter;
    if (submitButton) submitButton.disabled = true;
    App.showLoading(true);
    try {
      const res = await BankApi.applyLoan({
        applicantName: name,
        nik: user.nik,
        productCode: this.currentType,
        requestedAmount: amount,
        requestedTenorMonths: tenor,
        monthlyIncome: user.monthlyIncome,
        purpose,
        disbursementAccount: tabungan.accountNumber
      });
      if (res && res.success) {
        App.closeModal();
        App.toast(res.message || 'Pengajuan kredit berhasil dikirim ke Admin!', 'success');
        await App.loadState();
      } else {
        App.toast((res && res.message) || 'Pengajuan kredit gagal diproses.', 'danger');
      }
    } catch (error) {
      console.error('Gagal mengirim pengajuan pinjaman:', error);
      App.toast('Terjadi kesalahan saat mengirim pengajuan pinjaman.', 'danger');
    } finally {
      App.showLoading(false);
      if (submitButton) submitButton.disabled = false;
    }
  },

  async payInstallment(loanId, installmentAmount) {
    const tabungan = App.state.db.accounts.find(a => a.productType === 'TABUNGAN');
    const confirmed = await App.showConfirm(
      'Konfirmasi Pembayaran Angsuran',
      `Bayar angsuran kredit senilai <strong>${App.formatRupiah(installmentAmount)}</strong> dari Rekening Tabungan <strong>${tabungan.accountNumber}</strong>?`,
      { confirmLabel: 'Bayar Sekarang', cancelLabel: 'Kembali', icon: 'badge-indonesian-rupiah' }
    );
    if (!confirmed) return;

    App.showLoading(true);
    const res = await BankApi.payLoanInstallment(loanId, tabungan.accountNumber);
    App.showLoading(false);

    if (res.success) {
      App.toast(res.message, 'success');
      await App.loadState();
    }
  }
};
