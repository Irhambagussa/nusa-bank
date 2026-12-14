/**
 * Modul Produk: TABUNGAN (Tabungan Nusantara Prima)
 * Menangani tampilan saldo tabungan, suku bunga 2.0% p.a., filter riwayat mutasi,
 * pembukaan rekening tabungan, transfer, setor tunai, dan tarik tunai.
 */
const TabunganModule = {
  activeFilter: 'ALL',

  render(container, db) {
    const account = (db.accounts || []).find(a => a.productType === 'TABUNGAN');

    // Jika rekening belum ada di database
    if (!account) {
      container.innerHTML = `
        <div class="card-box" style="text-align: center; padding: 48px 24px;">
          <div style="width: 72px; height: 72px; background: var(--bank-blue-light); color: var(--bank-blue); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 2rem; margin: 0 auto 18px auto;">
            <i class="fas fa-wallet"></i>
          </div>
          <h3 style="font-size: 1.3rem; color: var(--bank-navy); margin-bottom: 8px;">Belum Ada Rekening Tabungan</h3>
          <p style="color: var(--text-secondary); max-width: 500px; margin: 0 auto 24px auto; font-size: 0.9rem;">
            Database rekening saat ini masih kosong. Anda dapat mengisinya langsung di berkas <code>data/database.json</code> atau buat rekening baru sekarang di bawah.
          </p>
          <button class="btn-bank btn-bank-primary" onclick="TabunganModule.showCreateAccountModal()">
            <i class="fas fa-plus-circle"></i> Buka Rekening Tabungan Baru
          </button>
        </div>
      `;
      return;
    }

    const mutations = (db.mutations || []).filter(m => m.accountNumber === account.accountNumber);
    const filteredMutations = this.filterMutations(mutations);

    container.innerHTML = `
      <!-- Detail Rekening Tabungan Hero -->
      <div class="account-detail-hero">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 12px;">
          <div>
            <div style="display: flex; align-items: center; gap: 8px;">
              <span class="balance-tier-tag"><i data-lucide="shield-check"></i> PRODUK SIMPANAN RESMI</span>
              <span class="badge-nusa active"><i class="fas fa-check-circle"></i> Status: ${account.status}</span>
            </div>
            <h2 style="font-size: 1.4rem; font-weight: 800; margin-top: 10px; color: #ffffff;">${account.productName}</h2>
            <div style="font-family: monospace; font-size: 1.25rem; font-weight: 700; letter-spacing: 0.08em; color: var(--nusa-gold-400); margin-top: 4px;">
              ${account.accountNumber}
            </div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 0.75rem; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.06em;">Saldo Efektif Tersedia</div>
            <div style="font-size: 2.2rem; font-weight: 800; color: #ffffff; letter-spacing: -0.02em;">${App.formatRupiah(account.balance)}</div>
          </div>
        </div>

        <!-- Metadata Spesifikasi Rekening -->
        <div class="detail-meta-grid">
          <div class="detail-meta-item">
            <span class="detail-meta-label">Nama Pemilik Rekening</span>
            <span class="detail-meta-value">${account.accountHolder}</span>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Kantor Cabang Terdaftar</span>
            <span class="detail-meta-value">${account.branch || 'KC Jakarta Thamrin'}</span>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Tanggal Pembukaan Rekening</span>
            <span class="detail-meta-value">${account.openDate || '15 Maret 2024'}</span>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Suku Bunga & Status</span>
            <span class="detail-meta-value">${account.interestRate || '2.00'}% p.a. • ${account.currency || 'IDR'}</span>
          </div>
        </div>

        <!-- Tombol Tindakan Transaksi -->
        <div class="quick-action-strip">
          <button class="btn-quick-pill" onclick="TabunganModule.showTransferModal()">
            <i data-lucide="arrow-left-right"></i> Transfer Dana
          </button>
          <button class="btn-quick-pill" onclick="TabunganModule.showDepositCashModal()">
            <i data-lucide="arrow-down-circle"></i> Setor Tunai
          </button>
          <button class="btn-quick-pill" onclick="TabunganModule.showWithdrawModal()">
            <i data-lucide="arrow-up-circle"></i> Tarik Tunai
          </button>
          <button class="btn-quick-pill" onclick="window.print()">
            <i data-lucide="printer"></i> Cetak Rekening Koran
          </button>
        </div>
      </div>

      <!-- Mutasi Rekening Card -->
      <div class="nusa-card">
        <div class="nusa-card-header">
          <div class="nusa-card-title">
            <i data-lucide="receipt"></i> Riwayat Mutasi Rekening Tabungan
          </div>
          <div style="display: flex; gap: 8px;">
            <button class="btn-nusa btn-nusa-sm ${this.activeFilter === 'ALL' ? 'btn-nusa-primary' : 'btn-nusa-outline'}" onclick="TabunganModule.setFilter('ALL')">Semua</button>
            <button class="btn-nusa btn-nusa-sm ${this.activeFilter === 'CR' ? 'btn-nusa-primary' : 'btn-nusa-outline'}" onclick="TabunganModule.setFilter('CR')">Uang Masuk (+)</button>
            <button class="btn-nusa btn-nusa-sm ${this.activeFilter === 'DB' ? 'btn-nusa-primary' : 'btn-nusa-outline'}" onclick="TabunganModule.setFilter('DB')">Uang Keluar (-)</button>
          </div>
        </div>

        <div class="nusa-table-wrap">
          <table class="nusa-table">
            <thead>
              <tr>
                <th>Tanggal & Waktu</th>
                <th>Kategori</th>
                <th>Uraian Transaksi</th>
                <th>No. Referensi</th>
                <th style="text-align: right;">Nominal</th>
                <th style="text-align: right;">Saldo Akhir</th>
              </tr>
            </thead>
            <tbody>
              ${filteredMutations.length === 0 ? `
                <tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 32px;">Belum ada riwayat transaksi mutasi pada rekening ini.</td></tr>
              ` : filteredMutations.map(m => `
                <tr>
                  <td style="font-size: 0.82rem; color: var(--text-muted); white-space: nowrap;">${m.date}</td>
                  <td><span class="badge-nusa neutral">${m.category}</span></td>
                  <td><strong>${m.description}</strong></td>
                  <td style="font-family: monospace; font-size: 0.75rem; color: var(--text-light);">${m.referenceNo}</td>
                  <td style="text-align: right;" class="${m.type === 'CR' ? 'cr-text' : 'db-text'}">
                    ${m.type === 'CR' ? '+ ' : '- '} ${App.formatRupiah(m.amount)}
                  </td>
                  <td style="text-align: right; font-weight: 700;">${App.formatRupiah(m.balanceAfter)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  setFilter(filter) {
    this.activeFilter = filter;
    App.refreshCurrentView();
  },

  filterMutations(mutations) {
    if (this.activeFilter === 'CR') return mutations.filter(m => m.type === 'CR');
    if (this.activeFilter === 'DB') return mutations.filter(m => m.type === 'DB');
    return mutations;
  },

  showCreateAccountModal() {
    App.showRegisterModal();
  },

  async submitCreateAccount(e) {
    e.preventDefault();
    const name = document.getElementById('new-acc-name').value.trim();
    const deposit = parseFloat(document.getElementById('new-acc-deposit').value);
    const branch = document.getElementById('new-acc-branch').value.trim();

    App.showLoading(true);
    const res = await BankApi.createAccount('TABUNGAN', name, deposit, branch);
    App.showLoading(false);

    if (res.success) {
      App.closeModal();
      App.toast('Rekening Tabungan berhasil dibuat!', 'success');
      await App.loadState();
    }
  },

  showTransferModal() {
    const acc = (App.state.db.accounts || []).find(a => a.productType === 'TABUNGAN');
    if (!acc) return;
    const giroAcc = (App.state.db.accounts || []).find(a => a.productType === 'GIRO');

    App.showModal('Transfer Dana Antar Rekening', `
      <form onsubmit="TabunganModule.submitTransfer(event)">
        <div class="form-group">
          <label class="form-label">Rekening Sumber</label>
          <input type="text" class="form-control" value="${acc.accountNumber} - Saldo: ${App.formatRupiah(acc.balance)}" disabled />
          <input type="hidden" id="trf-from" value="${acc.accountNumber}" />
        </div>

        <div class="form-group">
          <label class="form-label">Rekening Tujuan</label>
          <div style="display: flex; gap: 8px; margin-bottom: 8px;">
            ${giroAcc ? `
              <button type="button" class="btn-bank btn-bank-outline btn-bank-sm" onclick="document.getElementById('trf-to').value='${giroAcc.accountNumber}'">
                Ke Giro Saya
              </button>
            ` : ''}
            <button type="button" class="btn-bank btn-bank-outline btn-bank-sm" onclick="document.getElementById('trf-to').value='511-00-88192-3'">
              Ke Bank Lain (BCA/Mandiri)
            </button>
          </div>
          <input type="text" id="trf-to" class="form-control" placeholder="Ketik nomor rekening tujuan" required />
        </div>

        <div class="form-group">
          <label class="form-label">Nominal Transfer (Rp)</label>
          <input type="number" id="trf-amount" class="form-control" min="10000" max="${acc.balance}" placeholder="Contoh: 500000" required />
        </div>

        <div class="form-group">
          <label class="form-label">Catatan / Berita Transfer</label>
          <input type="text" id="trf-desc" class="form-control" placeholder="Contoh: Pembayaran suplai kebutuhan kantor" />
        </div>

        <div class="modal-footer" style="margin: 20px -24px -24px -24px;">
          <button type="button" class="btn-bank btn-bank-outline" onclick="App.closeModal()">Batal</button>
          <button type="submit" class="btn-bank btn-bank-primary"><i class="fas fa-check"></i> Kirim Uang Sekarang</button>
        </div>
      </form>
    `);
  },

  async submitTransfer(e) {
    e.preventDefault();
    const from = document.getElementById('trf-from').value;
    const to = document.getElementById('trf-to').value.trim();
    const amount = parseFloat(document.getElementById('trf-amount').value);
    const desc = document.getElementById('trf-desc').value.trim();

    App.showLoading(true);
    const res = await BankApi.transfer({ fromAccount: from, toAccount: to, amount, description: desc });
    App.showLoading(false);

    if (res.success) {
      App.closeModal();
      App.toast('Transfer dana berhasil dikirimkan!', 'success');
      await App.loadState();
    } else {
      App.toast(res.message, 'danger');
    }
  },

  showDepositCashModal() {
    const acc = (App.state.db.accounts || []).find(a => a.productType === 'TABUNGAN');
    if (!acc) return;

    App.showModal('Simulasi Setor Tunai di Teller / ATM CDM', `
      <form onsubmit="TabunganModule.submitCashDeposit(event)">
        <div class="form-group">
          <label class="form-label">Setor ke Rekening</label>
          <input type="text" class="form-control" value="${acc.accountNumber} - ${acc.accountHolder}" disabled />
        </div>

        <div class="form-group">
          <label class="form-label">Nominal Setoran Tunai (Rp)</label>
          <input type="number" id="cash-amount" class="form-control" min="50000" step="50000" value="1000000" required />
          <div style="display: flex; gap: 8px; margin-top: 8px;">
            <button type="button" class="btn-bank btn-bank-outline btn-bank-sm" onclick="document.getElementById('cash-amount').value='500000'">500 Ribu</button>
            <button type="button" class="btn-bank btn-bank-outline btn-bank-sm" onclick="document.getElementById('cash-amount').value='1000000'">1 Juta</button>
            <button type="button" class="btn-bank btn-bank-outline btn-bank-sm" onclick="document.getElementById('cash-amount').value='5000000'">5 Juta</button>
          </div>
        </div>

        <div class="modal-footer" style="margin: 20px -24px -24px -24px;">
          <button type="button" class="btn-bank btn-bank-outline" onclick="App.closeModal()">Batal</button>
          <button type="submit" class="btn-bank btn-bank-success"><i class="fas fa-arrow-down"></i> Setor Uang Sekarang</button>
        </div>
      </form>
    `);
  },

  async submitCashDeposit(e) {
    e.preventDefault();
    const amount = parseFloat(document.getElementById('cash-amount').value);
    const acc = (App.state.db.accounts || []).find(a => a.productType === 'TABUNGAN');

    App.showLoading(true);
    const res = await BankApi.adminUpdateAccount(acc.accountNumber, 'AKTIF', amount);
    App.showLoading(false);

    if (res.success) {
      App.closeModal();
      App.toast(`Setoran tunai ${App.formatRupiah(amount)} sukses masuk ke rekening.`, 'success');
      await App.loadState();
    }
  },

  showWithdrawModal() {
    const acc = (App.state.db.accounts || []).find(a => a.productType === 'TABUNGAN');
    if (!acc) return;

    App.showModal('Simulasi Tarik Tunai di ATM / Teller', `
      <form onsubmit="TabunganModule.submitWithdraw(event)">
        <div class="form-group">
          <label class="form-label">Tarik dari Rekening</label>
          <input type="text" class="form-control" value="${acc.accountNumber} - Saldo: ${App.formatRupiah(acc.balance)}" disabled />
        </div>

        <div class="form-group">
          <label class="form-label">Pilih Pecahan / Nominal Tarik Tunai</label>
          <input type="number" id="wd-amount" class="form-control" min="50000" max="${acc.balance}" step="50000" value="500000" required />
          <div style="display: flex; gap: 8px; margin-top: 8px;">
            <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="document.getElementById('wd-amount').value='200000'">200 Ribu</button>
            <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="document.getElementById('wd-amount').value='500000'">500 Ribu</button>
            <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="document.getElementById('wd-amount').value='1000000'">1 Juta</button>
            <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="document.getElementById('wd-amount').value='2500000'">2.5 Juta</button>
          </div>
        </div>

        <div class="modal-footer" style="margin: 20px -24px -24px -24px;">
          <button type="button" class="btn-nusa btn-nusa-outline" onclick="App.closeModal()">Batal</button>
          <button type="submit" class="btn-nusa btn-nusa-primary"><i data-lucide="arrow-up-circle"></i> Tarik Tunai Sekarang</button>
        </div>
      </form>
    `);
    if (window.lucide) lucide.createIcons();
  },

  async submitWithdraw(e) {
    e.preventDefault();
    const amount = parseFloat(document.getElementById('wd-amount').value);
    const acc = (App.state.db.accounts || []).find(a => a.productType === 'TABUNGAN');
    if (!acc || acc.balance < amount) {
      App.toast('Saldo tabungan Anda tidak mencukupi untuk penarikan ini.', 'danger');
      return;
    }

    App.showLoading(true);
    const res = await BankApi.adminUpdateAccount(acc.accountNumber, 'AKTIF', -amount);
    App.showLoading(false);

    if (res.success) {
      App.closeModal();
      App.toast(`Penarikan tunai ${App.formatRupiah(amount)} berhasil diproses.`, 'success');
      await App.loadState();
    }
  }
};
