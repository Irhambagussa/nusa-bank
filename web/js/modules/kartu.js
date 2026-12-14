/**
 * Modul Produk: KARTU DEBIT & KARTU KREDIT
 * Menangani tampilan kartu virtual, pengaturan limit & blokir/buka kartu,
 * simulasi transaksi kartu di merchant, serta pembayaran tagihan kartu kredit.
 */
const KartuModule = {
  render(container, db) {
    const cards = db.cards || [];
    const debit = cards.find(c => c.type === 'DEBIT');
    const credit = cards.find(c => c.type === 'KREDIT');
    const transactions = db.cardTransactions || [];
    const savedDebitTier = debit && (debit.cardTier || (/silver/i.test(debit.cardName || '') ? 'SILVER' : /black/i.test(debit.cardName || '') ? 'BLACK' : /platinum/i.test(debit.cardName || '') ? 'PLATINUM' : 'GOLD'));
    const debitTier = ['SILVER', 'GOLD', 'PLATINUM', 'BLACK'].includes(String(savedDebitTier || '').toUpperCase())
      ? String(savedDebitTier).toUpperCase()
      : 'GOLD';

    if (cards.length === 0) {
      container.innerHTML = `
        <div class="card-box" style="text-align: center; padding: 48px 24px;">
          <div style="width: 72px; height: 72px; background: var(--bank-blue-light); color: var(--bank-blue); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 2rem; margin: 0 auto 18px auto;">
            <i class="fas fa-credit-card"></i>
          </div>
          <h3 style="font-size: 1.3rem; color: var(--bank-navy); margin-bottom: 8px;">Belum Ada Kartu Terdaftar</h3>
          <p style="color: var(--text-secondary); max-width: 500px; margin: 0 auto 24px auto; font-size: 0.9rem;">
            Data kartu debit & kredit masih kosong. Anda dapat mengisinya di <code>data/database.json</code> atau buat kartu simulasi sekarang di bawah.
          </p>
          <div style="display: flex; gap: 12px; justify-content: center;">
            <button class="btn-bank btn-bank-primary" onclick="KartuModule.createDefaultCards()">
              <i class="fas fa-plus-circle"></i> Terbitkan Kartu Debit & Kredit Otomatis
            </button>
          </div>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="grid-2" style="margin-bottom: 24px;">
        <!-- KARTU DEBIT -->
        ${debit ? `
          <div class="nusa-card">
            <div class="nusa-card-header">
              <div class="nusa-card-title">
                <i data-lucide="credit-card"></i> Kartu Debit GPN ${debitTier}
              </div>
              <span class="badge-nusa ${debit.status === 'AKTIF' ? 'success' : 'danger'}">${debit.status}</span>
            </div>

            <div class="card-wallet-wrapper">
              <div class="physical-card ${debitTier.toLowerCase()}-debit" style="${debit.status !== 'AKTIF' ? 'filter: grayscale(0.8); opacity: 0.7;' : ''}">
                <div class="card-top-row">
                  <span class="card-bank-brand">NUSANTARA BANK</span>
                  <span class="card-category-pill">DEBIT ${debitTier}</span>
                </div>
                <div class="emv-chip"></div>
                <div class="card-num-text">${debit.cardNumber}</div>
                <div class="card-bottom-row">
                  <div>
                    <div class="card-holder-title">CARD HOLDER</div>
                    <div class="card-holder-val">${debit.cardHolder}</div>
                  </div>
                  <div style="font-weight: 900; font-style: italic; color: #ef4444; font-size: 1.2rem;">GPN</div>
                </div>
              </div>
            </div>

            <div style="background: #f8fafc; border-radius: var(--radius-sm); border: 1px solid var(--nusa-border); padding: 14px; margin-bottom: 16px; font-size: 0.85rem;">
              <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
                <span style="color: var(--text-muted);">Setoran awal minimum:</span>
                <strong>${App.formatRupiah(debit.minimumInitialDeposit || BankApi.getCardProfile(debitTier).minimumInitialDeposit)}</strong>
              </div>
              <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
                <span style="color: var(--text-muted);">Limit Tarik Tunai:</span>
                <strong>${App.formatRupiah(debit.dailyCashLimit)} / hari</strong>
              </div>
              <div style="display: flex; justify-content: space-between;">
                <span style="color: var(--text-muted);">Limit Belanja EDC/Online:</span>
                <strong>${App.formatRupiah(debit.dailyPosLimit)} / hari</strong>
              </div>
            </div>

            <div style="display: flex; gap: 8px;">
              <button class="btn-nusa ${debit.status === 'AKTIF' ? 'btn-nusa-danger' : 'btn-nusa-success'} btn-nusa-block btn-nusa-sm" onclick="KartuModule.toggleStatus('${debit.id}')">
                <i data-lucide="${debit.status === 'AKTIF' ? 'lock' : 'unlock'}"></i> ${debit.status === 'AKTIF' ? 'Kunci Kartu (Freeze)' : 'Buka Kunci'}
              </button>
              <button class="btn-nusa btn-nusa-primary btn-nusa-block btn-nusa-sm" onclick="KartuModule.showShopModal('${debit.id}', 'DEBIT')">
                <i data-lucide="shopping-bag"></i> Simulasi Belanja
              </button>
            </div>
          </div>
        ` : ''}

        <!-- KARTU KREDIT -->
        ${credit ? `
          <div class="nusa-card">
            <div class="nusa-card-header">
              <div class="nusa-card-title">
                <i data-lucide="credit-card"></i> Kartu Kredit Visa Platinum
              </div>
              <span class="badge-nusa ${credit.status === 'AKTIF' ? 'success' : 'danger'}">${credit.status}</span>
            </div>

            <div class="card-wallet-wrapper">
              <div class="physical-card platinum-credit" style="${credit.status !== 'AKTIF' ? 'filter: grayscale(0.8); opacity: 0.7;' : ''}">
                <div class="card-top-row">
                  <span class="card-bank-brand">NUSANTARA BANK</span>
                  <span class="card-category-pill" style="color: #93c5fd;">VISA PLATINUM</span>
                </div>
                <div class="emv-chip"></div>
                <div class="card-num-text">${credit.cardNumber}</div>
                <div class="card-bottom-row">
                  <div>
                    <div class="card-holder-title">CARD HOLDER</div>
                    <div class="card-holder-val">${credit.cardHolder}</div>
                  </div>
                  <div style="font-weight: 900; font-style: italic; color: #38bdf8; font-size: 1.2rem;">VISA</div>
                </div>
              </div>
            </div>

            <div style="background: #f8fafc; border-radius: var(--radius-sm); border: 1px solid var(--nusa-border); padding: 14px; margin-bottom: 16px;">
              <div style="display: flex; justify-content: space-between; font-size: 0.85rem; margin-bottom: 6px;">
                <span>Tagihan Terpakai: <strong style="color: var(--danger);">${App.formatRupiah(credit.usedAmount)}</strong></span>
                <span>Sisa Limit: <strong style="color: var(--success);">${App.formatRupiah(credit.availableLimit)}</strong></span>
              </div>
              <div style="height: 8px; background: #e2e8f0; border-radius: 9999px; overflow: hidden;">
                <div style="width: ${(credit.usedAmount/credit.creditLimit*100).toFixed(0)}%; height: 100%; background: var(--danger);"></div>
              </div>
            </div>

            <div style="display: flex; gap: 8px;">
              <button class="btn-nusa btn-nusa-gold btn-nusa-block btn-nusa-sm" onclick="KartuModule.showPayCcModal('${credit.id}')">
                <i data-lucide="arrow-down-circle"></i> Bayar Tagihan
              </button>
              <button class="btn-nusa btn-nusa-primary btn-nusa-block btn-nusa-sm" onclick="KartuModule.showShopModal('${credit.id}', 'KREDIT')">
                <i data-lucide="shopping-cart"></i> Gesek Belanja
              </button>
            </div>
          </div>
        ` : ''}
      </div>

      <!-- Riwayat Transaksi Belanja -->
      <div class="nusa-card">
        <div class="nusa-card-header">
          <div class="nusa-card-title">
            <i data-lucide="receipt"></i> Riwayat Transaksi Kartu
          </div>
        </div>

        <div class="nusa-table-wrap">
          <table class="nusa-table">
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Kartu</th>
                <th>Merchant</th>
                <th>Kategori</th>
                <th style="text-align: right;">Nominal</th>
                <th>Poin</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${transactions.length === 0 ? `
                <tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 32px;">Belum ada riwayat transaksi kartu.</td></tr>
              ` : transactions.map(t => `
                <tr>
                  <td style="font-size: 0.82rem; color: var(--text-muted);">${t.date}</td>
                  <td><span class="badge-nusa neutral">${t.type}</span></td>
                  <td><strong>${t.merchant}</strong></td>
                  <td>${t.category}</td>
                  <td style="text-align: right; color: var(--danger); font-weight: 700;">- ${App.formatRupiah(t.amount)}</td>
                  <td>${t.rewardPoints ? `+${t.rewardPoints} Poin` : '-'}</td>
                  <td><span class="badge-nusa success"><i data-lucide="check"></i> Berhasil</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  async createDefaultCards() {
    const tabungan = (App.state.db.accounts || []).find(a => a.productType === 'TABUNGAN');
    const user = App.state.db.currentUser || {};
    const holder = user.name || (tabungan ? tabungan.accountHolder : 'BUDI PRATAMA');

    const newCards = [
      {
        id: "CRD-DEB-01",
        type: "DEBIT",
        cardName: "Nusantara Gold GPN Debit Chip",
        cardNumber: "4617 8829 1092 3341",
        cardHolder: holder.toUpperCase(),
        expiry: "08/30",
        cvv: "821",
        linkedAccount: tabungan ? tabungan.accountNumber : "108-00-291827-1",
        dailyCashLimit: 10000000,
        dailyTransferLimit: 50000000,
        dailyPosLimit: 25000000,
        status: "AKTIF",
        isOnlineTxEnabled: true,
        isOverseasEnabled: false
      },
      {
        id: "CRD-CC-02",
        type: "KREDIT",
        cardName: "Nusantara Platinum Visa Card",
        cardNumber: "5422 9911 3049 7712",
        cardHolder: holder.toUpperCase(),
        expiry: "11/29",
        cvv: "394",
        creditLimit: 30000000,
        usedAmount: 0,
        availableLimit: 30000000,
        billingCycleDate: "15",
        paymentDueDate: "05",
        minPaymentPercent: 5,
        minPaymentAmount: 0,
        rewardPoints: 100,
        status: "AKTIF",
        isOnlineTxEnabled: true,
        isOverseasEnabled: true
      }
    ];

    App.showLoading(true);
    App.state.db.cards = newCards;
    // Simpan ke DB
    await BankApi.adminUpdateProduct('kartu', { cards: newCards });
    App.showLoading(false);
    App.toast('Kartu Debit & Kredit berhasil diterbitkan!', 'success');
    await App.loadState();
  },

  async toggleStatus(cardId) {
    App.showLoading(true);
    const res = await BankApi.toggleCardFeature(cardId, 'STATUS');
    App.showLoading(false);
    if (res.success) {
      App.toast(res.message, 'success');
      await App.loadState();
    }
  },

  showShopModal(cardId, type) {
    App.showModal(`Simulasi Belanja Kartu ${type}`, `
      <form onsubmit="KartuModule.submitShop(event, '${cardId}')">
        <div class="form-group">
          <label class="form-label">Toko / Merchant Belanja</label>
          <div style="display: flex; gap: 6px; margin-bottom: 6px;">
            <button type="button" class="btn-bank btn-bank-outline btn-bank-sm" onclick="document.getElementById('m-name').value='Tokopedia Official'">Tokopedia</button>
            <button type="button" class="btn-bank btn-bank-outline btn-bank-sm" onclick="document.getElementById('m-name').value='Starbucks Coffee'">Starbucks</button>
            <button type="button" class="btn-bank btn-bank-outline btn-bank-sm" onclick="document.getElementById('m-name').value='Supermarket Grand Lucky'">Supermarket</button>
          </div>
          <input type="text" id="m-name" class="form-control" placeholder="Nama merchant" required />
        </div>

        <div class="form-group">
          <label class="form-label">Nominal Belanja (Rp)</label>
          <input type="number" id="m-amount" class="form-control" min="10000" placeholder="Contoh: 250000" required />
        </div>

        <div class="modal-footer" style="margin: 20px -24px -24px -24px;">
          <button type="button" class="btn-bank btn-bank-outline" onclick="App.closeModal()">Batal</button>
          <button type="submit" class="btn-bank btn-bank-primary"><i class="fas fa-check"></i> Proses Belanja</button>
        </div>
      </form>
    `);
  },

  async submitShop(e, cardId) {
    e.preventDefault();
    const merchant = document.getElementById('m-name').value.trim();
    const amount = parseFloat(document.getElementById('m-amount').value);

    App.showLoading(true);
    const res = await BankApi.simulateCardTx(cardId, merchant, amount, 'Belanja Retail');
    App.showLoading(false);

    if (res.success) {
      App.closeModal();
      App.toast('Transaksi belanja kartu berhasil!', 'success');
      await App.loadState();
    } else {
      App.toast(res.message, 'danger');
    }
  },

  showPayCcModal(cardId) {
    const card = (App.state.db.cards || []).find(c => c.id === cardId);
    const tabungan = (App.state.db.accounts || []).find(a => a.productType === 'TABUNGAN');

    if (!tabungan) {
      App.toast('Anda belum memiliki Rekening Tabungan untuk membayar tagihan.', 'danger');
      return;
    }

    App.showModal('Bayar Tagihan Kartu Kredit', `
      <form onsubmit="KartuModule.submitPayCc(event, '${cardId}')">
        <div class="form-group">
          <label class="form-label">Total Tagihan Kartu Kredit</label>
          <input type="text" class="form-control" value="${App.formatRupiah(card.usedAmount)}" disabled />
        </div>

        <div class="form-group">
          <label class="form-label">Bayar dari Rekening Tabungan</label>
          <input type="text" class="form-control" value="${tabungan.accountNumber} (Saldo: ${App.formatRupiah(tabungan.balance)})" disabled />
          <input type="hidden" id="cc-source" value="${tabungan.accountNumber}" />
        </div>

        <div class="form-group">
          <label class="form-label">Nominal Pembayaran (Rp)</label>
          <input type="number" id="cc-pay-amount" class="form-control" value="${card.usedAmount}" max="${Math.min(card.usedAmount, tabungan.balance)}" required />
        </div>

        <div class="modal-footer" style="margin: 20px -24px -24px -24px;">
          <button type="button" class="btn-bank btn-bank-outline" onclick="App.closeModal()">Batal</button>
          <button type="submit" class="btn-bank btn-bank-gold"><i class="fas fa-check"></i> Bayar Tagihan</button>
        </div>
      </form>
    `);
  },

  async submitPayCc(e, cardId) {
    e.preventDefault();
    const source = document.getElementById('cc-source').value;
    const amount = parseFloat(document.getElementById('cc-pay-amount').value);

    App.showLoading(true);
    const res = await BankApi.payCreditCard(cardId, source, amount);
    App.showLoading(false);

    if (res.success) {
      App.closeModal();
      App.toast('Pembayaran tagihan kartu kredit sukses!', 'success');
      await App.loadState();
    }
  }
};
