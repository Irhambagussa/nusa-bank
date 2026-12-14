/**
 * Modul Produk: GIRO & WARKAT CEK (Giro Nusantara Bisnis)
 * Menangani saldo giro, informasi jasa giro (suku bunga 0.5% p.a.),
 * penerbitan cek/bilyet giro, kliring warkat, dan setor dana giro.
 */
const GiroModule = {
  showProductDetails() {
    const config = (App.state.db.productConfigs || {}).giro || {};
    const minimumBalance = config.minimumBalance ?? 500000;
    const adminFee = config.adminFee ?? 25000;

    App.showModal('Mengenal Giro Nusantara Bisnis', `
      <p style="color: var(--text-secondary); line-height: 1.6; margin-bottom: 16px;">
        Giro cocok untuk usaha yang sering menerima dan mengirim pembayaran. Rekening ini mendukung transaksi harian, cek, dan bilyet giro.
      </p>
      <div style="background: #f8fafc; border: 1px solid var(--nusa-border); border-radius: var(--radius-sm); padding: 14px; font-size: 0.88rem;">
        <div style="display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--nusa-border);">
          <span>Setoran awal minimum</span><strong>${App.formatRupiah(minimumBalance)}</strong>
        </div>
        <div style="display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--nusa-border);">
          <span>Saldo minimum ditahan</span><strong>${App.formatRupiah(minimumBalance)}</strong>
        </div>
        <div style="display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--nusa-border);">
          <span>Biaya administrasi simulasi</span><strong>${App.formatRupiah(adminFee)} / bulan</strong>
        </div>
        <div style="display: flex; justify-content: space-between; gap: 12px; padding: 8px 0;">
          <span>Jasa giro</span><strong>0,50% p.a.</strong>
        </div>
      </div>
      <p style="font-size: 0.78rem; color: var(--text-muted); line-height: 1.5; margin-top: 14px;">
        Saldo minimum ditahan sehingga tidak termasuk saldo efektif untuk transaksi. Biaya bulanan ditampilkan sebagai informasi simulasi dan tidak dipotong otomatis.
      </p>
      <div class="modal-footer" style="margin: 20px -24px -24px -24px;">
        <button type="button" class="btn-nusa btn-nusa-outline" onclick="App.closeModal()">Tutup</button>
        ${App.hasRegisteredUser() ? `<button type="button" class="btn-nusa btn-nusa-primary" onclick="App.closeModal(); GiroModule.showCreateAccountModal()">Buka Rekening Giro</button>` : `<button type="button" class="btn-nusa btn-nusa-primary" onclick="App.closeModal(); App.showRegisterModal()">Daftar untuk Membuka</button>`}
      </div>
    `);
  },

  render(container, db) {
    const account = (db.accounts || []).find(a => a.productType === 'GIRO');

    // Jika rekening belum ada di database
    if (!account) {
      container.innerHTML = `
        <div class="nusa-card" style="max-width: 760px; margin: 0 auto; padding: 28px;">
          <div style="display: flex; align-items: flex-start; gap: 16px; flex-wrap: wrap;">
            <div style="width: 54px; height: 54px; background: #e0f2fe; color: #0284c7; border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 1.5rem; flex-shrink: 0;">
              <i data-lucide="building-2"></i>
            </div>
            <div style="flex: 1; min-width: 220px;">
              <span class="badge-nusa active">REKENING UNTUK USAHA</span>
              <h3 style="font-size: 1.3rem; color: var(--nusa-navy-900); margin: 10px 0 6px;">Giro Nusantara Bisnis</h3>
              <p style="color: var(--text-muted); line-height: 1.6; margin-bottom: 16px;">
                Giro digunakan untuk transaksi harian usaha, termasuk pembayaran dengan cek dan bilyet giro.
              </p>
              <div class="grid-3" style="gap: 10px; margin-bottom: 18px;">
                <div style="padding: 12px; background: #f8fafc; border-radius: 10px;">
                  <div style="font-size: 0.72rem; color: var(--text-muted);">Setoran awal minimum</div>
                  <strong>${App.formatRupiah(500000)}</strong>
                </div>
                <div style="padding: 12px; background: #f8fafc; border-radius: 10px;">
                  <div style="font-size: 0.72rem; color: var(--text-muted);">Saldo minimum ditahan</div>
                  <strong>${App.formatRupiah(500000)}</strong>
                </div>
                <div style="padding: 12px; background: #f8fafc; border-radius: 10px;">
                  <div style="font-size: 0.72rem; color: var(--text-muted);">Biaya admin simulasi</div>
                  <strong>${App.formatRupiah(25000)} / bulan</strong>
                </div>
              </div>
              <div style="display: flex; gap: 10px; flex-wrap: wrap;">
                <button class="btn-nusa btn-nusa-outline" onclick="GiroModule.showProductDetails()">Lihat Rincian</button>
                <button class="btn-nusa btn-nusa-primary" onclick="GiroModule.showCreateAccountModal()"><i data-lucide="plus"></i> Buka Rekening Giro</button>
              </div>
              <p style="font-size: 0.75rem; color: var(--text-muted); line-height: 1.5; margin: 14px 0 0;">
                Saldo minimum tidak dapat digunakan untuk transaksi. Biaya bulanan adalah informasi simulasi dan tidak dipotong otomatis.
              </p>
            </div>
          </div>
        </div>
      `;
      if (window.lucide) lucide.createIcons();
      return;
    }

    const instruments = db.giroInstruments || [];

    container.innerHTML = `
      <!-- Detail Rekening Giro Hero -->
      <div class="account-detail-hero">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 12px;">
          <div>
            <div style="display: flex; align-items: center; gap: 8px;">
              <span class="balance-tier-tag"><i data-lucide="building-2"></i> GIRO BISNIS & KORPORASI</span>
              <span class="badge-nusa active"><i class="fas fa-check-circle"></i> Status: ${account.status}</span>
            </div>
            <h2 style="font-size: 1.4rem; font-weight: 800; margin-top: 10px; color: #ffffff;">${account.productName}</h2>
            <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" style="margin-top: 10px;" onclick="GiroModule.showProductDetails()">Lihat Rincian Produk</button>
            <div style="font-family: monospace; font-size: 1.25rem; font-weight: 700; letter-spacing: 0.08em; color: var(--nusa-gold-400); margin-top: 4px;">
              ${account.accountNumber}
            </div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 0.75rem; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.06em;">Saldo Giro Tersedia</div>
            <div style="font-size: 2.2rem; font-weight: 800; color: #ffffff; letter-spacing: -0.02em;">${App.formatRupiah(account.balance)}</div>
          </div>
        </div>

        <!-- Metadata Spesifikasi Rekening Giro -->
        <div class="detail-meta-grid">
          <div class="detail-meta-item">
            <span class="detail-meta-label">Nama Entitas / Pemilik Giro</span>
            <span class="detail-meta-value">${account.accountHolder}</span>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Kantor Cabang Pengelola</span>
            <span class="detail-meta-value">${account.branch || 'KC Jakarta Sudirman'}</span>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Tanggal Pembukaan Rekening</span>
            <span class="detail-meta-value">${account.openDate || '10 Oktober 2023'}</span>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Layanan Warkat &amp; Kliring</span>
            <span class="detail-meta-value">Cek &amp; Bilyet Giro • SKN/RTGS</span>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Jasa Giro (Suku Bunga)</span>
            <span class="detail-meta-value">${account.interestRate ?? '0.50'}% p.a. • ${account.currency || 'IDR'}</span>
          </div>
        </div>

        <!-- Tombol Tindakan Transaksi Giro -->
        <div class="quick-action-strip">
          <button class="btn-quick-pill" onclick="GiroModule.showIssueModal()">
            <i data-lucide="file-plus"></i> + Terbitkan Cek / BG Baru
          </button>
          <button class="btn-quick-pill" onclick="GiroModule.showDepositModal()">
            <i data-lucide="arrow-down-circle"></i> Setor Dana Giro
          </button>
          <button class="btn-quick-pill" onclick="window.print()">
            <i data-lucide="printer"></i> Cetak Mutasi Giro
          </button>
        </div>
      </div>

      <!-- Daftar Warkat Cek & BG -->
      <div class="nusa-card">
        <div class="nusa-card-header">
          <div class="nusa-card-title">
            <i data-lucide="file-check-2"></i> Daftar Warkat Cek & Bilyet Giro Diterbitkan
          </div>
          <button class="btn-nusa btn-nusa-gold btn-nusa-sm" onclick="GiroModule.showIssueModal()">
            <i data-lucide="plus"></i> Terbitkan Warkat
          </button>
        </div>

        <div class="nusa-table-wrap">
          <table class="nusa-table">
            <thead>
              <tr>
                <th>No. Seri Warkat</th>
                <th>Jenis Warkat</th>
                <th>Nama Penerima</th>
                <th>Tgl Efektif</th>
                <th>Keterangan Pembayaran</th>
                <th style="text-align: right;">Nominal</th>
                <th>Status</th>
                <th style="text-align: center;">Tindakan Simulasi</th>
              </tr>
            </thead>
            <tbody>
              ${instruments.length === 0 ? `
                <tr><td colspan="8" style="text-align: center; color: var(--text-muted); padding: 32px;">Belum ada warkat Cek atau Bilyet Giro yang diterbitkan.</td></tr>
              ` : instruments.map(ins => `
                <tr>
                  <td style="font-family: monospace; font-weight: 700; color: var(--nusa-navy-900);">${ins.serialNumber}</td>
                  <td><span class="badge-nusa ${ins.type === 'CEK_TUNAI' ? 'neutral' : 'warning'}">${ins.type === 'CEK_TUNAI' ? 'Cek Tunai' : 'Bilyet Giro'}</span></td>
                  <td><strong>${ins.payee}</strong></td>
                  <td style="font-size: 0.82rem; color: var(--text-muted);">${ins.effectiveDate}</td>
                  <td style="font-size: 0.82rem; color: var(--text-secondary); max-width: 220px;">${ins.purpose || '-'}</td>
                  <td style="text-align: right; font-weight: 700;">${App.formatRupiah(ins.amount)}</td>
                  <td>
                    <span class="badge-nusa ${ins.status === 'TERCAIRKAN' ? 'success' : ins.status.includes('DITOLAK') ? 'danger' : 'warning'}">
                      ${ins.status}
                    </span>
                  </td>
                  <td style="text-align: center; white-space: nowrap;">
                    ${ins.status === 'DITERBITKAN' || ins.status === 'MENUNGGU_KLIRING' ? `
                      <button class="btn-nusa btn-nusa-success btn-nusa-sm" onclick="GiroModule.processClear('${ins.id}', 'APPROVE')">
                        <i data-lucide="check"></i> Cairkan
                      </button>
                      <button class="btn-nusa btn-nusa-danger btn-nusa-sm" onclick="GiroModule.processClear('${ins.id}', 'REJECT')">
                        <i data-lucide="x"></i> Tolak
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

  showCreateAccountModal() {
    App.showModal('Pembukaan Rekening Giro Usaha Baru', `
      <form onsubmit="GiroModule.submitCreateAccount(event)">
        <div class="form-group">
          <label class="form-label">Nama Perusahaan / Pemilik Rekening Giro</label>
          <input type="text" id="new-giro-name" class="form-control" placeholder="Contoh: PT Nusa Digital Mandiri" required />
        </div>
        <div class="form-group">
          <label class="form-label">Setoran Awal Giro (Rp)</label>
          <input type="number" id="new-giro-deposit" class="form-control" min="500000" step="500000" value="1000000" required />
        </div>
        <div class="form-group">
          <label class="form-label">Kantor Cabang</label>
          <select id="new-giro-branch" class="form-control" required>
            ${BankApi.getBranchOptionsHtml()}
          </select>
        </div>
        <div class="modal-footer" style="margin: 20px -24px -24px -24px;">
          <button type="button" class="btn-bank btn-bank-outline" onclick="App.closeModal()">Batal</button>
          <button type="submit" class="btn-bank btn-bank-success"><i class="fas fa-check"></i> Buka Rekening Giro</button>
        </div>
      </form>
    `);
  },

  async submitCreateAccount(e) {
    e.preventDefault();
    const name = document.getElementById('new-giro-name').value.trim();
    const deposit = parseFloat(document.getElementById('new-giro-deposit').value);
    const branch = document.getElementById('new-giro-branch').value.trim();

    App.showLoading(true);
    const res = await BankApi.createAccount('GIRO', name, deposit, branch);
    App.showLoading(false);

    if (res.success) {
      App.closeModal();
      App.toast('Rekening Giro berhasil dibuka!', 'success');
      await App.loadState();
    }
  },

  showIssueModal() {
    const acc = (App.state.db.accounts || []).find(a => a.productType === 'GIRO');
    if (!acc) return;
    const today = new Date().toISOString().split('T')[0];

    App.showModal('Penerbitan Cek / Bilyet Giro Baru', `
      <form onsubmit="GiroModule.submitIssue(event)">
        <div class="form-group">
          <label class="form-label">Rekening Giro Penerbit</label>
          <input type="text" class="form-control" value="${acc.accountNumber} - Saldo: ${App.formatRupiah(acc.balance)}" disabled />
          <input type="hidden" id="giro-acc" value="${acc.accountNumber}" />
        </div>

        <div class="form-group">
          <label class="form-label">Jenis Warkat</label>
          <select id="giro-type" class="form-control">
            <option value="CEK_TUNAI">Cek Tunai (Dapat Dicairkan di Teller Bank)</option>
            <option value="BILYET_GIRO">Bilyet Giro (Pemindahbukuan / Kliring)</option>
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Nama Penerima / Perusahaan</label>
          <input type="text" id="giro-payee" class="form-control" placeholder="Contoh: PT Mitra Sukses Bersama" required />
        </div>

        <div class="form-group">
          <label class="form-label">Nominal Pembayaran (Rp)</label>
          <input type="number" id="giro-amount" class="form-control" min="50000" placeholder="Contoh: 15000000" required />
        </div>

        <div class="form-group">
          <label class="form-label">Tanggal Efektif Kliring</label>
          <input type="date" id="giro-eff-date" class="form-control" value="${today}" required />
        </div>

        <div class="form-group">
          <label class="form-label">Keterangan / Tujuan Pembayaran</label>
          <input type="text" id="giro-purpose" class="form-control" placeholder="Contoh: Pembayaran invoice tagihan vendor" required />
        </div>

        <div class="modal-footer" style="margin: 20px -24px -24px -24px;">
          <button type="button" class="btn-bank btn-bank-outline" onclick="App.closeModal()">Batal</button>
          <button type="submit" class="btn-bank btn-bank-gold"><i class="fas fa-check"></i> Terbitkan Warkat</button>
        </div>
      </form>
    `);
  },

  async submitIssue(e) {
    e.preventDefault();
    const accNo = document.getElementById('giro-acc').value;
    const type = document.getElementById('giro-type').value;
    const payee = document.getElementById('giro-payee').value.trim();
    const amount = parseFloat(document.getElementById('giro-amount').value);
    const effDate = document.getElementById('giro-eff-date').value;
    const purpose = document.getElementById('giro-purpose').value.trim();

    App.showLoading(true);
    const res = await BankApi.issueGiroCheck({
      accountNumber: accNo,
      type,
      payee,
      amount,
      effectiveDate: effDate,
      purpose
    });
    App.showLoading(false);

    if (res.success) {
      App.closeModal();
      App.toast('Cek / Bilyet Giro berhasil diterbitkan!', 'success');
      await App.loadState();
    }
  },

  async processClear(instrumentId, action) {
    App.showLoading(true);
    const res = await BankApi.clearGiroCheck(instrumentId, action);
    App.showLoading(false);

    if (res.success) {
      App.toast(res.message, 'success');
      await App.loadState();
    } else {
      App.toast(res.message, 'danger');
    }
  },

  showDepositModal() {
    const acc = (App.state.db.accounts || []).find(a => a.productType === 'GIRO');
    if (!acc) return;

    App.showModal('Setor Saldo Rekening Giro Bisnis', `
      <form onsubmit="GiroModule.submitDeposit(event)">
        <div class="form-group">
          <label class="form-label">Rekening Giro Tujuan</label>
          <input type="text" class="form-control" value="${acc.accountNumber} - ${acc.accountHolder}" disabled />
        </div>

        <div class="form-group">
          <label class="form-label">Nominal Setoran Giro (Rp)</label>
          <input type="number" id="giro-deposit-amount" class="form-control" min="100000" step="100000" value="5000000" required />
          <div style="display: flex; gap: 8px; margin-top: 8px;">
            <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="document.getElementById('giro-deposit-amount').value='2000000'">2 Juta</button>
            <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="document.getElementById('giro-deposit-amount').value='5000000'">5 Juta</button>
            <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="document.getElementById('giro-deposit-amount').value='10000000'">10 Juta</button>
            <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="document.getElementById('giro-deposit-amount').value='25000000'">25 Juta</button>
          </div>
        </div>

        <div class="modal-footer" style="margin: 20px -24px -24px -24px;">
          <button type="button" class="btn-nusa btn-nusa-outline" onclick="App.closeModal()">Batal</button>
          <button type="submit" class="btn-nusa btn-nusa-success"><i data-lucide="arrow-down-circle"></i> Setor Dana Giro</button>
        </div>
      </form>
    `);
    if (window.lucide) lucide.createIcons();
  },

  async submitDeposit(e) {
    e.preventDefault();
    const amount = parseFloat(document.getElementById('giro-deposit-amount').value);
    const acc = (App.state.db.accounts || []).find(a => a.productType === 'GIRO');

    App.showLoading(true);
    const res = await BankApi.adminUpdateAccount(acc.accountNumber, 'AKTIF', amount);
    App.showLoading(false);

    if (res.success) {
      App.closeModal();
      App.toast(`Setoran giro sebesar ${App.formatRupiah(amount)} sukses dibukukan.`, 'success');
      await App.loadState();
    }
  }
};
