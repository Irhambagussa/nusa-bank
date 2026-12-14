/**
 * Modul Produk: DEPOSITO BERJANGKA
 * Menangani simulasi perhitungan bunga deposito sesuai tenor (1-24 bulan),
 * pemotongan pajak PPh Final 20% otomatis, pembukaan bilyet, dan pencairan deposito.
 */
const DepositoModule = {
  currentTenor: 6,
  rates: { 1: 3.50, 3: 4.25, 6: 4.75, 12: 5.25, 24: 5.75 },

  showProductDetails() {
    const minPlacement = 5000000;
    const principal = minPlacement;
    const tenorMonths = 12;
    const rate = this.rates[tenorMonths];
    const grossInterest = principal * rate / 100;
    const tax = grossInterest * 0.20;
    const netInterest = grossInterest - tax;

    App.showModal('Mengenal Deposito Nusantara Berjangka', `
      <p style="color: var(--text-secondary); line-height: 1.6; margin-bottom: 16px;">
        Deposito adalah simpanan yang ditempatkan untuk jangka waktu tertentu. Bunga mengikuti pilihan tenor dan dana pokok disimpan sampai jatuh tempo sesuai instruksi yang dipilih.
      </p>
      <div style="background: #f8fafc; border: 1px solid var(--nusa-border); border-radius: var(--radius-sm); padding: 14px; font-size: 0.88rem;">
        <div style="display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--nusa-border);">
          <span>Penempatan minimum</span><strong>${App.formatRupiah(minPlacement)}</strong>
        </div>
        <div style="display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--nusa-border);">
          <span>Pilihan tenor</span><strong>1, 3, 6, 12, atau 24 bulan</strong>
        </div>
        <div style="display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--nusa-border);">
          <span>Kisaran bunga simulasi</span><strong>3,50%–5,75% p.a.</strong>
        </div>
        <div style="display: flex; justify-content: space-between; gap: 12px; padding: 8px 0;">
          <span>Pajak bunga simulasi</span><strong>20%</strong>
        </div>
      </div>
      <div style="background: #fffbeb; border: 1px solid #fde68a; border-radius: var(--radius-sm); padding: 14px; margin-top: 14px; font-size: 0.84rem; line-height: 1.6;">
        <strong>Contoh estimasi:</strong> penempatan ${App.formatRupiah(principal)} selama 12 bulan dengan bunga ${rate}% p.a. menghasilkan bunga kotor ${App.formatRupiah(grossInterest)}. Setelah pajak simulasi ${App.formatRupiah(tax)}, perkiraan bunga bersihnya <strong>${App.formatRupiah(netInterest)}</strong>.
      </div>
      <p style="font-size: 0.78rem; color: var(--text-muted); line-height: 1.5; margin-top: 14px;">
        Saat jatuh tempo, pilih perpanjang pokok saja, perpanjang pokok beserta bunga, atau cair otomatis. Perhitungan bunga adalah simulasi edukasi, bukan penawaran produk bank sungguhan.
      </p>
      <div class="modal-footer" style="margin: 20px -24px -24px -24px;">
        <button type="button" class="btn-nusa btn-nusa-outline" onclick="App.closeModal()">Tutup</button>
        ${App.hasRegisteredUser() ? `<button type="button" class="btn-nusa btn-nusa-primary" onclick="App.closeModal(); App.navigateTo('DEPOSITO')">Buka Simulasi</button>` : `<button type="button" class="btn-nusa btn-nusa-primary" onclick="App.closeModal(); App.showRegisterModal()">Daftar untuk Membuka</button>`}
      </div>
    `);
  },

  render(container, db) {
    const deposits = db.deposits || [];
    const tabungan = db.accounts.find(a => a.productType === 'TABUNGAN');
    const totalPrincipal = deposits.filter(d => d.status === 'AKTIF').reduce((sum, d) => sum + d.principal, 0);

    container.innerHTML = `
      <!-- Deposito Hero -->
      <div class="account-detail-hero">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 12px;">
          <div>
            <div style="display: flex; align-items: center; gap: 8px;">
              <span class="balance-tier-tag"><i data-lucide="vault"></i> DEPOSITO BERJANGKA DIGITAL</span>
              <span class="badge-nusa active"><i data-lucide="graduation-cap"></i> Simulasi Edukasi</span>
            </div>
            <h2 style="font-size: 1.4rem; font-weight: 800; margin-top: 10px; color: #ffffff;">Deposito Nusantara Berjangka</h2>
            <div style="font-size: 0.85rem; color: #94a3b8; margin-top: 4px;">
              Simpanan berjangka dengan pilihan tenor dan estimasi bunga bersih setelah pajak
            </div>
            <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" style="margin-top: 12px;" onclick="DepositoModule.showProductDetails()">Lihat Rincian Produk</button>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 0.75rem; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.06em;">Total Pokok Deposito Aktif</div>
            <div style="font-size: 2.2rem; font-weight: 800; color: #ffffff; letter-spacing: -0.02em;">${App.formatRupiah(totalPrincipal)}</div>
          </div>
        </div>

        <!-- Metadata Spesifikasi Deposito -->
        <div class="detail-meta-grid">
          <div class="detail-meta-item">
            <span class="detail-meta-label">Nama Pemilik Deposito</span>
            <span class="detail-meta-value">${db.currentUser ? db.currentUser.name : 'Mode Tamu (Belum Terdaftar)'}</span>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Penempatan Minimum</span>
            <span class="detail-meta-value">${App.formatRupiah(5000000)}</span>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Suku Bunga Simulasi</span>
            <span class="detail-meta-value">3,50%–5,75% p.a. • pajak bunga 20%</span>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Pilihan Tenor Tersedia</span>
            <span class="detail-meta-value">1, 3, 6, 12, hingga 24 Bulan</span>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Instruksi Jatuh Tempo</span>
            <span class="detail-meta-value">ARO Pokok, ARO Pokok + Bunga, atau Cair Otomatis</span>
          </div>
        </div>
      </div>

      <div class="grid-2">
        <!-- Kalkulator & Pembukaan Deposito Baru -->
        <div class="nusa-card">
          <div class="nusa-card-header">
            <div class="nusa-card-title">
              <i data-lucide="calculator"></i> Buka Deposito Baru
            </div>
          </div>

          <form onsubmit="DepositoModule.submitOpen(event)">
            <div class="form-group">
              <label class="form-label">Rekening Sumber Dana</label>
              <input type="text" class="form-control" value="${tabungan ? `${tabungan.accountNumber} - Saldo Tersedia: ${App.formatRupiah(tabungan.balance)}` : 'Belum ada rekening Tabungan (Buat akun terlebih dahulu)'}" disabled />
            </div>

            <div class="form-group">
              <label class="form-label">Nominal Penempatan (Min. Rp 5.000.000)</label>
              <input type="number" id="dep-amount" class="form-control" min="5000000" step="1000000" value="10000000" oninput="DepositoModule.calcLive()" required />
              <div style="display: flex; gap: 8px; margin-top: 6px;">
                <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="DepositoModule.setAmount(5000000)">5 Juta</button>
                <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="DepositoModule.setAmount(10000000)">10 Juta</button>
                <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="DepositoModule.setAmount(25000000)">25 Juta</button>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Pilih Tenor (Jangka Waktu)</label>
              <div style="display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px;">
                ${[1, 3, 6, 12, 24].map(t => `
                  <button type="button" class="btn-nusa ${this.currentTenor === t ? 'btn-nusa-primary' : 'btn-nusa-outline'} btn-nusa-sm" onclick="DepositoModule.setTenor(${t})">
                    <strong>${t} Bln</strong><br><small>${this.rates[t]}%</small>
                  </button>
                `).join('')}
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Instruksi Saat Jatuh Tempo (ARO)</label>
              <select id="dep-rollover" class="form-control">
                <option value="ARO_POKOK">Perpanjang Pokok, Bunga Masuk Tabungan</option>
                <option value="ARO_POKOK_BUNGA">Perpanjang Pokok + Bunga (Compound)</option>
                <option value="NON_ARO">Tidak Diperpanjang (Cair Otomatis)</option>
              </select>
            </div>

            <!-- Estimasi Bunga Box -->
            <div style="background: #f8fafc; border-radius: var(--radius-sm); border: 1px solid var(--nusa-border); padding: 16px; margin: 16px 0;">
              <div style="display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 0.85rem;">
                <span style="color: var(--text-muted);">Suku Bunga Penempatan:</span>
                <strong id="live-rate" style="color: var(--nusa-blue);">4.75% p.a.</strong>
              </div>
              <div style="display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 0.85rem;">
                <span style="color: var(--text-muted);">Estimasi Bunga Bersih:</span>
                <strong id="live-net-interest" style="color: var(--success); font-size: 1.15rem;">Rp 190.000</strong>
              </div>
              <div style="display: flex; justify-content: space-between; font-size: 0.8rem; color: var(--text-muted); border-top: 1px dashed var(--nusa-border); padding-top: 8px; margin-top: 8px;">
                <span>Perkiraan Jatuh Tempo: <strong id="live-due-date">-</strong></span>
              </div>
            </div>

            <button type="submit" class="btn-nusa btn-nusa-gold btn-nusa-block" style="padding: 12px;">
              <i data-lucide="check-circle"></i> Buka Bilyet Deposito Sekarang
            </button>
          </form>
        </div>

        <!-- Portofolio Deposito Aktif -->
        <div class="nusa-card">
          <div class="nusa-card-header">
            <div class="nusa-card-title">
              <i data-lucide="vault"></i> Bilyet Deposito Saya
            </div>
            <span class="badge-nusa neutral">${deposits.length} Bilyet Terdaftar</span>
          </div>

          <div style="display: flex; flex-direction: column; gap: 14px;">
            ${deposits.map(d => `
              <div style="border: 1px solid var(--nusa-border); border-radius: var(--radius-sm); padding: 16px; background: ${d.status === 'AKTIF' ? '#ffffff' : '#f8fafc'};">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 6px;">
                  <div>
                    <strong style="font-family: monospace; color: var(--nusa-navy-900); font-size: 0.95rem;">${d.certificateNumber}</strong>
                    <div style="font-size: 0.75rem; color: var(--text-muted);">Tenor: ${d.tenorMonths} Bulan • Suku Bunga: ${d.interestRate}%</div>
                  </div>
                  <span class="badge-nusa ${d.status === 'AKTIF' ? 'success' : 'neutral'}">${d.status}</span>
                </div>

                <div style="display: flex; justify-content: space-between; align-items: baseline; margin: 8px 0;">
                  <span style="font-size: 0.8rem; color: var(--text-muted);">Pokok Penempatan:</span>
                  <strong style="font-size: 1.2rem; color: var(--nusa-navy-900);">${App.formatRupiah(d.principal)}</strong>
                </div>

                <div style="display: flex; justify-content: space-between; font-size: 0.8rem; color: var(--text-muted); margin-bottom: 12px;">
                  <span>Jatuh Tempo: <strong>${d.maturityDate}</strong></span>
                  <span>Bunga Bersih: <strong style="color: var(--success);">+${App.formatRupiah(d.netInterest)}</strong></span>
                </div>

                ${d.status === 'AKTIF' ? `
                  <button class="btn-nusa btn-nusa-outline btn-nusa-sm btn-nusa-block" onclick="DepositoModule.withdraw('${d.id}')">
                    <i data-lucide="arrow-down-circle"></i> Cairkan ke Tabungan
                  </button>
                ` : ''}
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;

    setTimeout(() => this.calcLive(), 50);
  },

  setTenor(tenor) {
    this.currentTenor = tenor;
    this.render(document.getElementById('content-area'), App.state.db);
  },

  setAmount(amount) {
    const input = document.getElementById('dep-amount');
    if (input) {
      input.value = amount;
      this.calcLive();
    }
  },

  calcLive() {
    const input = document.getElementById('dep-amount');
    if (!input) return;

    const principal = parseFloat(input.value) || 0;
    const rate = this.rates[this.currentTenor];
    const gross = principal * (rate / 100) * (this.currentTenor / 12);
    const net = gross * 0.80; // Dipotong pajak 20%

    const date = new Date();
    date.setMonth(date.getMonth() + this.currentTenor);

    const elRate = document.getElementById('live-rate');
    const elNet = document.getElementById('live-net-interest');
    const elDue = document.getElementById('live-due-date');

    if (elRate) elRate.innerText = `${rate}% p.a.`;
    if (elNet) elNet.innerText = App.formatRupiah(net);
    if (elDue) elDue.innerText = date.toISOString().split('T')[0];
  },

  async submitOpen(e) {
    e.preventDefault();
    const principal = parseFloat(document.getElementById('dep-amount').value);
    const rollover = document.getElementById('dep-rollover').value;
    const tabungan = (App.state.db.accounts || []).find(a => a.productType === 'TABUNGAN');

    if (!tabungan) {
      App.toast('Silakan buat akun & rekening Tabungan terlebih dahulu untuk membuka deposito.', 'info');
      App.showRegisterModal();
      return;
    }

    if (tabungan.balance < principal) {
      App.toast('Saldo tabungan Anda tidak mencukupi.', 'danger');
      return;
    }

    App.showLoading(true);
    const res = await BankApi.openDeposit({
      sourceAccount: tabungan.accountNumber,
      principal,
      tenorMonths: this.currentTenor,
      rolloverType: rollover
    });
    App.showLoading(false);

    if (res.success) {
      App.toast('Bilyet deposito berhasil dibuka!', 'success');
      await App.loadState();
    }
  },

  async withdraw(depId) {
    const confirmed = await App.showConfirm(
      'Cairkan Deposito',
      'Apakah Anda ingin mencairkan deposito beserta estimasi bunga ini ke rekening tabungan sekarang?',
      { confirmLabel: 'Cairkan Sekarang', cancelLabel: 'Nanti Saja', icon: 'landmark' }
    );
    if (!confirmed) return;
    App.showLoading(true);
    const res = await BankApi.withdrawDeposit(depId);
    App.showLoading(false);

    if (res.success) {
      App.toast('Deposito berhasil dicairkan ke tabungan!', 'success');
      await App.loadState();
    }
  }
};
