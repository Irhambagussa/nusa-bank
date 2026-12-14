/**
 * Modul Produk: INVESTASI (Emas Digital, Reksa Dana, SBN Ritel)
 * Menangani daftar produk investasi, perhitungan nilai portofolio nasabah,
 * serta transaksi pembelian (beli) dan pencairan (jual) instrumen investasi.
 */
const InvestasiModule = {
  render(container, db) {
    const products = db.investmentProducts || [];
    const userInvs = db.userInvestments || [];
    const totalVal = userInvs.filter(i => i.status === 'AKTIF').reduce((sum, i) => sum + i.currentValue, 0);

    container.innerHTML = `
      <!-- Investasi Banner Hero -->
      <div class="account-detail-hero">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 12px;">
          <div>
            <div style="display: flex; align-items: center; gap: 8px;">
              <span class="balance-tier-tag"><i data-lucide="trending-up"></i> SUPERMARKET INVESTASI DIGITAL</span>
              <span class="badge-nusa active"><i data-lucide="shield-check"></i> Bebas Biaya Kustodian</span>
            </div>
            <h2 style="font-size: 1.4rem; font-weight: 800; margin-top: 10px; color: #ffffff;">Investasi Emas Murni, Reksa Dana & Sukuk</h2>
            <div style="font-size: 0.85rem; color: #94a3b8; margin-top: 4px;">
              Diversifikasi portofolio investasi aman mulai dari Rp 50.000 (Simulasi Edukasi)
            </div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 0.75rem; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.06em;">Total Nilai Portofolio Saya</div>
            <div style="font-size: 2.2rem; font-weight: 800; color: #ffffff; letter-spacing: -0.02em;">${App.formatRupiah(totalVal)}</div>
          </div>
        </div>

        <!-- Metadata Spesifikasi Investasi -->
        <div class="detail-meta-grid">
          <div class="detail-meta-item">
            <span class="detail-meta-label">Harga Beli Emas Batangan 24K</span>
            <span class="detail-meta-value">Rp 1.435.000 / gram</span>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Harga Buyback (Jual Kembali)</span>
            <span class="detail-meta-value">Rp 1.375.000 / gram</span>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Aset Aktif Terdaftar</span>
            <span class="detail-meta-value">${userInvs.filter(i => i.status === 'AKTIF').length} Instrumen Portofolio</span>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Likuiditas Pencairan</span>
            <span class="detail-meta-value">T+0 Instan ke Tabungan</span>
          </div>
        </div>
      </div>

      <!-- Portofolio Saya -->
      <div class="nusa-card">
        <div class="nusa-card-header">
          <div class="nusa-card-title">
            <i data-lucide="wallet"></i> Aset Portofolio Saya
          </div>
          <span class="badge-nusa success">Portofolio Bertumbuh</span>
        </div>

        <div class="nusa-table-wrap">
          <table class="nusa-table">
            <thead>
              <tr>
                <th>Produk Investasi</th>
                <th>Kategori</th>
                <th>Kepemilikan</th>
                <th>Modal Awal</th>
                <th>Nilai Terkini</th>
                <th>Keuntungan (Gain)</th>
                <th style="text-align: center;">Tindakan</th>
              </tr>
            </thead>
            <tbody>
              ${userInvs.filter(i => i.status === 'AKTIF').map(inv => `
                <tr>
                  <td><strong>${inv.productName}</strong></td>
                  <td><span class="badge-nusa neutral">${inv.category}</span></td>
                  <td style="font-weight: 700;">${inv.grams ? `${inv.grams} Gram` : `${inv.units} Unit`}</td>
                  <td>${App.formatRupiah(inv.capitalInvested)}</td>
                  <td style="font-weight: 700; color: var(--nusa-navy-900);">${App.formatRupiah(inv.currentValue)}</td>
                  <td style="color: var(--success); font-weight: 700;">+${App.formatRupiah(inv.profitAmount)} (+${inv.profitPercentage}%)</td>
                  <td style="text-align: center;">
                    <button class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="InvestasiModule.showSell('${inv.id}')">
                      Jual (Cairkan)
                    </button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Katalog Produk Tersedia -->
      <div class="nusa-card">
        <div class="nusa-card-header">
          <div class="nusa-card-title">
            <i data-lucide="tags"></i> Pilihan Produk Investasi Tersedia
          </div>
        </div>

        <div class="grid-3">
          ${products.map(p => `
            <div style="border: 1px solid var(--nusa-border); border-radius: var(--radius-md); padding: 20px; display: flex; flex-direction: column; justify-content: space-between; background: #ffffff; box-shadow: var(--shadow-sm);">
              <div>
                <span class="badge-nusa neutral" style="margin-bottom: 8px;">${p.category}</span>
                <h4 style="font-size: 1.05rem; color: var(--nusa-navy-900); margin-bottom: 6px; font-weight: 800;">${p.name}</h4>
                <p style="font-size: 0.8rem; color: var(--text-muted); margin-bottom: 16px; line-height: 1.5;">${p.description}</p>
              </div>

              <button class="btn-nusa btn-nusa-primary btn-nusa-block btn-nusa-sm" onclick="InvestasiModule.showBuy('${p.code}')">
                <i data-lucide="plus-circle"></i> Beli Sekarang
              </button>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  },

  showBuy(code) {
    const p = App.state.db.investmentProducts.find(item => item.code === code);
    const tabungan = (App.state.db.accounts || []).find(a => a.productType === 'TABUNGAN');
    if (!tabungan) {
      App.toast('Silakan buat akun & rekening Tabungan terlebih dahulu untuk membeli investasi.', 'info');
      App.showRegisterModal();
      return;
    }

    App.showModal(`Beli ${p.name}`, `
      <form onsubmit="InvestasiModule.submitBuy(event, '${code}')">
        <div class="form-group">
          <label class="form-label">Sumber Dana Tabungan</label>
          <input type="text" class="form-control" value="${tabungan.accountNumber} - Saldo: ${App.formatRupiah(tabungan.balance)}" disabled />
        </div>

        <div class="form-group">
          <label class="form-label">Nominal Pembelian (Rp)</label>
          <input type="number" id="inv-amt" class="form-control" min="50000" step="50000" value="500000" required />
        </div>

        <div class="modal-footer" style="margin: 20px -24px -24px -24px;">
          <button type="button" class="btn-bank btn-bank-outline" onclick="App.closeModal()">Batal</button>
          <button type="submit" class="btn-bank btn-bank-primary"><i class="fas fa-check"></i> Konfirmasi Pembelian</button>
        </div>
      </form>
    `);
  },

  async submitBuy(e, code) {
    e.preventDefault();
    const amount = parseFloat(document.getElementById('inv-amt').value);
    const tabungan = App.state.db.accounts.find(a => a.productType === 'TABUNGAN');

    if (tabungan.balance < amount) {
      App.toast('Saldo tabungan Anda tidak mencukupi.', 'danger');
      return;
    }

    App.showLoading(true);
    const res = await BankApi.buyInvestment(code, amount, tabungan.accountNumber);
    App.showLoading(false);

    if (res.success) {
      App.closeModal();
      App.toast('Investasi berhasil dibeli!', 'success');
      await App.loadState();
    }
  },

  showSell(invId) {
    const inv = App.state.db.userInvestments.find(i => i.id === invId);
    const tabungan = App.state.db.accounts.find(a => a.productType === 'TABUNGAN');
    const qty = inv.grams || inv.units;

    App.showModal(`Jual / Cairkan ${inv.productName}`, `
      <form onsubmit="InvestasiModule.submitSell(event, '${invId}')">
        <div class="form-group">
          <label class="form-label">Jumlah Dijual (Milik Anda: ${qty})</label>
          <input type="number" id="sell-qty" class="form-control" min="0.01" max="${qty}" step="0.01" value="${qty}" required />
        </div>

        <div class="form-group">
          <label class="form-label">Dana Masuk ke Tabungan</label>
          <input type="text" class="form-control" value="${tabungan.accountNumber} - Tabungan Utama" disabled />
        </div>

        <div class="modal-footer" style="margin: 20px -24px -24px -24px;">
          <button type="button" class="btn-bank btn-bank-outline" onclick="App.closeModal()">Batal</button>
          <button type="submit" class="btn-bank btn-bank-gold"><i class="fas fa-hand-holding-dollar"></i> Cairkan Sekarang</button>
        </div>
      </form>
    `);
  },

  async submitSell(e, invId) {
    e.preventDefault();
    const qty = parseFloat(document.getElementById('sell-qty').value);
    const tabungan = App.state.db.accounts.find(a => a.productType === 'TABUNGAN');

    App.showLoading(true);
    const res = await BankApi.sellInvestment(invId, qty, tabungan.accountNumber);
    App.showLoading(false);

    if (res.success) {
      App.closeModal();
      App.toast('Penjualan investasi sukses dicairkan ke tabungan!', 'success');
      await App.loadState();
    }
  }
};
