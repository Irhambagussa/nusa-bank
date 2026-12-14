/**
 * ==========================================================================
 * NUSANTARA BANK - NusaMobile
 * Application Core Controller & Router
 * Concept: Premium Commercial Digital Banking
 * ==========================================================================
 */

const App = {
  state: {
    db: null,
    currentRole: 'USER', // 'USER' or 'ADMIN'
    currentModule: 'OVERVIEW',
    navHistory: [],
    isBalanceHidden: false,
    chartInstance: null,
    dialogResolve: null,
    dialogKind: null,
    ktpScan: {
      stream: null,
      verified: false,
      previewDataUrl: '',
      thumbDataUrl: '',
      ocrText: ''
    },
    profilePhoto: ''
  },

  hasRegisteredUser() {
    const user = this.state.db && this.state.db.currentUser;
    return !!(user && user.name && String(user.name).trim().length > 0);
  },

  isLoggedIn() {
    return this.hasRegisteredUser() && !(this.state.db && this.state.db.isLoggedOut);
  },

  async init() {
    this.setupEventListeners();
    await this.checkConnection();
    await this.loadState();
  },

  setupEventListeners() {
    window.addEventListener('storage', (event) => {
      if (event.key !== BankApi.CACHE_KEY || !event.newValue) return;

      try {
        this.state.db = JSON.parse(event.newValue);
        this.updateNavbarUserSummary();
        this.updateNotificationBadge();
        this.refreshCurrentView();
      } catch (error) {
        console.error('Gagal menyinkronkan data dari tab lain:', error);
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.closeModal();
        this.toggleNotifDropdown(false);
      }
    });

    const overlay = document.getElementById('modal-overlay');
    if (overlay) {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) this.closeModal();
      });
    }

    // Click outside to close notification dropdown
    document.addEventListener('click', (e) => {
      const notifWrapper = document.querySelector('.notif-wrapper');
      const notifDropdown = document.getElementById('notif-dropdown');
      if (notifWrapper && !notifWrapper.contains(e.target) && notifDropdown && notifDropdown.classList.contains('show')) {
        notifDropdown.classList.remove('show');
      }
    });
  },

  async checkConnection() {
    const isOnline = await BankApi.checkServer();
    const badge = document.getElementById('connection-badge');
    if (badge) {
      if (isOnline) {
        badge.className = 'server-pill';
        badge.innerHTML = '<span class="dot" style="background: #10b981; width: 6px; height: 6px; border-radius: 50%; display: inline-block;"></span> Server Online';
      } else {
        badge.className = 'server-pill offline';
        badge.innerHTML = '<span class="dot" style="background: #f59e0b; width: 6px; height: 6px; border-radius: 50%; display: inline-block;"></span> Mode Offline (Lokal)';
      }
    }
  },

  async loadState() {
    this.showLoading(true);
    try {
      const db = await BankApi.getDatabase();
      this.state.db = db;
      this.updateNavbarUserSummary();
      this.updateNotificationBadge();
      this.refreshCurrentView();
    } catch (e) {
      console.error('Error loadState:', e);
    } finally {
      this.showLoading(false);
    }
  },

  updateNavbarUserSummary() {
    const db = this.state.db;
    if (!db) return;
    const elName = document.getElementById('nav-user-name');
    const elCif = document.getElementById('nav-user-cif');
    const elAvatar = document.getElementById('nav-user-avatar');

    const isGuest = !this.hasRegisteredUser();
    const loggedIn = this.isLoggedIn();

    const authSidebar = document.getElementById('sidebar-auth-features');
    if (authSidebar) authSidebar.style.display = loggedIn ? 'block' : 'none';

    const guestRegisterBtn = document.getElementById('sidebar-guest-register');
    if (guestRegisterBtn) guestRegisterBtn.style.display = isGuest ? 'flex' : 'none';

    const searchBox = document.getElementById('topbar-search-box');
    if (searchBox) searchBox.style.display = loggedIn ? '' : 'none';

    const notifBox = document.getElementById('topbar-notif-box');
    if (notifBox) notifBox.style.display = loggedIn ? '' : 'none';

    const officerBtn = document.getElementById('btn-officer-mode');
    if (officerBtn) officerBtn.style.display = loggedIn ? 'flex' : 'none';

    const qrisFab = document.getElementById('btn-floating-qris');
    if (qrisFab) {
      qrisFab.style.display = loggedIn ? 'block' : 'none';
    }
    const logoutBtn = document.getElementById('btn-logout-sidebar');
    if (logoutBtn) {
      logoutBtn.style.display = loggedIn ? 'flex' : 'none';
    }

    if (isGuest) {
      if (elName) elName.innerText = 'Pengunjung';
      if (elCif) elCif.innerText = 'Belum Buat Akun';
      if (elAvatar) elAvatar.innerText = '👋';
      return;
    }

    if (!loggedIn) {
      if (elName) elName.innerText = 'Belum Login';
      if (elCif) elCif.innerText = 'Masukkan PIN untuk Masuk';
      if (elAvatar) elAvatar.innerHTML = '<span aria-hidden="true">🔒</span>';
      return;
    }

    const user = db.currentUser;
    if (elName) elName.innerText = user.name;
    if (elCif) elCif.innerText = (user.cif || 'CIF-BARU') + ' • ' + (user.tier || 'Nasabah Prioritas');
    if (elAvatar) {
      if (user.profilePhoto) {
        elAvatar.innerHTML = `<img src="${user.profilePhoto}" alt="Foto profil ${this.escapeHtml(user.name || 'Nasabah')}" />`;
      } else if (user.name) {
        const parts = user.name.replace(/,.*$/, '').trim().split(/\s+/);
        elAvatar.innerText = (parts[0][0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
      }
    }
  },

  updateNotificationBadge() {
    const db = this.state.db;
    if (!db) return;
    const notifs = db.notifications || [];
    const unread = notifs.filter(n => !n.isRead).length;
    const badge = document.getElementById('notif-badge-count');
    if (badge) {
      badge.innerText = unread;
      badge.style.display = unread > 0 ? 'flex' : 'none';
    }

    const listEl = document.getElementById('notif-dropdown-list');
    if (listEl) {
      if (notifs.length === 0) {
        listEl.innerHTML = '<div style="padding: 20px; text-align: center; color: #94a3b8; font-size: 0.8rem;">Tidak ada pemberitahuan baru.</div>';
      } else {
        listEl.innerHTML = notifs.map(n => `
          <div class="notif-item ${!n.isRead ? 'unread' : ''}" onclick="App.markNotifRead('${n.id}')">
            <div style="font-weight: 700; color: #061426; margin-bottom: 2px;">${n.title}</div>
            <div style="color: #475569; font-size: 0.78rem;">${n.message}</div>
            <div style="font-size: 0.68rem; color: #94a3b8; margin-top: 4px;">${n.date}</div>
          </div>
        `).join('');
      }
    }
  },

  toggleNotifDropdown(forceState) {
    const dropdown = document.getElementById('notif-dropdown');
    if (!dropdown) return;
    if (forceState !== undefined) {
      if (forceState) dropdown.classList.add('show');
      else dropdown.classList.remove('show');
    } else {
      dropdown.classList.toggle('show');
    }
  },

  async markAllNotifsRead() {
    if (!this.state.db) return;
    (this.state.db.notifications || []).forEach(n => n.isRead = true);
    await BankApi.saveDatabase(this.state.db);
    this.updateNotificationBadge();
    this.toast('Semua notifikasi telah ditandai dibaca.', 'info');
  },

  async markNotifRead(id) {
    if (!this.state.db) return;
    const notif = (this.state.db.notifications || []).find(n => n.id === id);
    if (notif) notif.isRead = true;
    await BankApi.saveDatabase(this.state.db);
    this.updateNotificationBadge();
  },

  toggleMobileSidebar(isOpen) {
    const sidebar = document.getElementById('app-sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    if (!sidebar || !backdrop) return;
    if (isOpen) {
      sidebar.classList.add('mobile-open');
      backdrop.classList.add('active');
    } else {
      sidebar.classList.remove('mobile-open');
      backdrop.classList.remove('active');
    }
  },

  toggleSubmenu(id) {
    const menu = document.getElementById(id);
    const arrow = document.getElementById('arrow-' + id);
    if (menu) {
      menu.classList.toggle('open');
    }
    if (arrow) {
      arrow.classList.toggle('rotated');
    }
  },

  toggleRole() {
    if (this.state.currentRole === 'USER') {
      this.state.currentRole = 'ADMIN';
      const btnText = document.getElementById('officer-btn-text');
      if (btnText) btnText.innerText = 'Kembali ke Nasabah';
      this.toast('Masuk ke Dashboard Petugas Bank (Admin)', 'info');
      this.navigateTo('ADMIN');
    } else {
      this.state.currentRole = 'USER';
      const btnText = document.getElementById('officer-btn-text');
      if (btnText) btnText.innerText = 'Portal Petugas Bank';
      this.toast('Kembali ke Portal Nasabah', 'info');
      this.navigateTo('OVERVIEW');
    }
  },

  navigateTo(moduleName, isBack = false) {
    if (this.state.currentRole !== 'ADMIN' && moduleName !== 'ADMIN' && !this.isLoggedIn()) {
      this.state.currentModule = 'OVERVIEW';
      this.toggleMobileSidebar(false);
      if (moduleName !== 'OVERVIEW') {
        this.toast(this.hasRegisteredUser() ? 'Silakan masukkan PIN untuk mengakses fitur perbankan.' : 'Silakan buat akun terlebih dahulu untuk membuka seluruh fitur.', 'info');
      }
      this.updateBackButtonVisibility();
      this.refreshCurrentView();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (!isBack && this.state.currentModule && this.state.currentModule !== moduleName) {
      this.state.navHistory.push(this.state.currentModule);
      if (this.state.navHistory.length > 20) this.state.navHistory.shift();
    }

    this.state.currentModule = moduleName;
    this.updateBackButtonVisibility();

    // Update active class on sidebar items
    document.querySelectorAll('.sidebar-item').forEach(btn => {
      if (btn.dataset.nav === moduleName) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    // Update active class on submenu items
    document.querySelectorAll('.sidebar-subitem').forEach(btn => {
      if (btn.dataset.nav === moduleName) {
        btn.classList.add('active');
        // Ensure parent submenu is open
        const parentSub = btn.closest('.sidebar-submenu');
        if (parentSub) {
          parentSub.classList.add('open');
          const arrow = document.getElementById('arrow-' + parentSub.id);
          if (arrow) arrow.classList.add('rotated');
        }
      } else {
        btn.classList.remove('active');
      }
    });

    // Update Topbar Title & Subtitle
    const titleEl = document.getElementById('page-title');
    const subtitleEl = document.getElementById('page-subtitle');
    const routeTitles = {
      'OVERVIEW': ['Dashboard', 'Ringkasan portofolio & aktivitas finansial Anda'],
      'TABUNGAN': ['Tabungan Nusantara Prima', 'Informasi saldo, buku tabungan & mutasi rekening'],
      'GIRO': ['Giro Nusantara Bisnis', 'Manajemen rekening koran, warkat cek & bilyet giro'],
      'DEPOSITO': ['Deposito Berjangka', 'Simulasi penempatan deposito dengan suku bunga berjangka'],
      'TRANSFER': ['Transfer Dana', 'Kirim uang instan antar rekening Nusantara Bank & antar bank (BI-FAST)'],
      'PEMBAYARAN': ['Pembayaran Tagihan', 'Bayar tagihan listrik PLN, PDAM, BPJS, telepon & e-commerce'],
      'TOPUP': ['Top Up Dompet Digital', 'Isi ulang saldo GoPay, OVO, DANA, ShopeePay & e-Money'],
      'KARTU': ['Kartu Debit & Kredit', 'Kelola limit harian, proteksi keamanan & transaksi kartu'],
      'PINJAMAN': ['Simulasi Pinjaman & Kredit', 'Kalkulator angsuran KPR, KKB, KTA, KUR & amortisasi'],
      'INVESTASI': ['Supermarket Investasi', 'Portofolio investasi Emas 24 Karat & Reksa Dana terverifikasi'],
      'RIWAYAT': ['Riwayat Transaksi', 'Laporan riwayat lengkap mutasi rekening & pencarian transaksi'],
      'LAPORAN': ['Laporan Keuangan & e-Statement', 'Unduh e-Statement bulanan & rekapitulasi arus kas'],
      'PENGATURAN': ['Pengaturan & Profil', 'Informasi nasabah, batas transaksi harian & keamanan akun'],
      'ADMIN': ['Portal Petugas Bank (Admin)', 'Manajemen produk, verifikasi pinjaman & audit mutasi']
    };

    if (routeTitles[moduleName]) {
      if (titleEl) titleEl.innerText = routeTitles[moduleName][0];
      if (subtitleEl) subtitleEl.innerText = routeTitles[moduleName][1];
    }

    // Close mobile drawer if open
    this.toggleMobileSidebar(false);

    // Refresh view
    this.refreshCurrentView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },

  goBack() {
    if (this.state.navHistory && this.state.navHistory.length > 0) {
      const prev = this.state.navHistory.pop();
      if (prev === 'ADMIN' && this.state.currentRole !== 'ADMIN') {
        this.navigateTo('OVERVIEW', true);
        return;
      }
      this.navigateTo(prev, true);
    } else if (this.state.currentModule !== 'OVERVIEW') {
      this.navigateTo('OVERVIEW', true);
    }
  },

  updateBackButtonVisibility() {
    const btnBack = document.getElementById('btn-nav-back');
    if (!btnBack) return;
    const shouldShow = (this.state.currentModule !== 'OVERVIEW') || (this.state.navHistory && this.state.navHistory.length > 0);
    btnBack.style.display = shouldShow ? 'inline-flex' : 'none';
  },

  toggleBalance() {
    this.state.isBalanceHidden = !this.state.isBalanceHidden;
    this.refreshCurrentView();
  },

  formatBalanceText(amount) {
    if (this.state.isBalanceHidden) {
      return 'Rp ••••••••••';
    }
    return this.formatRupiah(amount);
  },

  refreshCurrentView() {
    const container = document.getElementById('content-area');
    if (!container || !this.state.db) return;

    // Destroy existing chart if any
    if (this.state.chartInstance) {
      this.state.chartInstance.destroy();
      this.state.chartInstance = null;
    }

    if (this.state.currentRole === 'ADMIN' || this.state.currentModule === 'ADMIN') {
      this.stopKtpCamera();
      if (window.PembayaranModule) PembayaranModule.stopCamera();
      AdminModule.render(container, this.state.db);
    } else if (!this.hasRegisteredUser()) {
      this.stopKtpCamera();
      if (window.PembayaranModule) PembayaranModule.stopCamera();
      const titleEl = document.getElementById('page-title');
      const subtitleEl = document.getElementById('page-subtitle');
      if (titleEl) titleEl.innerText = 'Selamat Datang';
      if (subtitleEl) subtitleEl.innerText = 'Nusantara Bank • NusaMobile Digital Banking';
      this.renderGuestWelcomeDashboard(container);
    } else if (!this.isLoggedIn()) {
      this.stopKtpCamera();
      if (window.PembayaranModule) PembayaranModule.stopCamera();
      const titleEl = document.getElementById('page-title');
      const subtitleEl = document.getElementById('page-subtitle');
      if (titleEl) titleEl.innerText = 'Login Nasabah';
      if (subtitleEl) subtitleEl.innerText = 'Masukkan PIN transaksi untuk masuk kembali ke akun Anda';
      this.renderLoginPage(container);
    } else {
      this.stopKtpCamera();
      if (this.state.currentModule !== 'PEMBAYARAN' && window.PembayaranModule) {
        PembayaranModule.stopCamera();
      }
      switch (this.state.currentModule) {
        case 'OVERVIEW':
          this.renderOverview(container);
          break;
        case 'TABUNGAN':
          TabunganModule.render(container, this.state.db);
          break;
        case 'GIRO':
          GiroModule.render(container, this.state.db);
          break;
        case 'DEPOSITO':
          DepositoModule.render(container, this.state.db);
          break;
        case 'TRANSFER':
          this.renderTransfer(container);
          break;
        case 'PEMBAYARAN':
          if (typeof PembayaranModule !== 'undefined') {
            PembayaranModule.render(container, this.state.db);
          } else {
            this.renderPembayaran(container);
          }
          break;
        case 'TOPUP':
          this.renderTopUp(container);
          break;
        case 'KARTU':
          KartuModule.render(container, this.state.db);
          break;
        case 'PINJAMAN':
          PinjamanModule.render(container, this.state.db);
          break;
        case 'INVESTASI':
          InvestasiModule.render(container, this.state.db);
          break;
        case 'RIWAYAT':
          this.renderRiwayat(container);
          break;
        case 'LAPORAN':
          this.renderLaporan(container);
          break;
        case 'PENGATURAN':
          this.renderPengaturan(container);
          break;
        default:
          this.renderOverview(container);
          break;
      }
    }

    // Initialize Lucide icons
    if (window.lucide) {
      lucide.createIcons();
    }
  },

  /* ==========================================================================
     DASHBOARD (OVERVIEW)
     ========================================================================== */
  renderOverview(container) {
    const db = this.state.db;
    const user = db.currentUser || {};
    const accounts = db.accounts || [];
    const deposits = db.deposits || [];
    const investments = db.userInvestments || [];
    const mutations = db.mutations || [];

    const tabungan = accounts.find(a => a.productType === 'TABUNGAN') || { balance: 0, accountNumber: '-' };
    const giro = accounts.find(a => a.productType === 'GIRO') || { balance: 0, accountNumber: '-' };
    const totalLiquid = (tabungan.balance || 0) + (giro.balance || 0);
    const totalDeposit = deposits.filter(d => d.status === 'AKTIF').reduce((sum, d) => sum + d.principal, 0);
    const totalInvest = investments.filter(i => i.status === 'AKTIF').reduce((sum, i) => sum + i.currentValue, 0);
    const totalWealth = totalLiquid + totalDeposit + totalInvest;

    // Greeting according to local hour
    const hour = new Date().getHours();
    let greetingTime = 'Selamat Pagi';
    if (hour >= 11 && hour < 15) greetingTime = 'Selamat Siang';
    else if (hour >= 15 && hour < 18) greetingTime = 'Selamat Sore';
    else if (hour >= 18 || hour < 5) greetingTime = 'Selamat Malam';

    container.innerHTML = `
      <!-- Master Balance Card (Navy & Gold Luxury) -->
      <div class="master-balance-card">
        <div class="balance-card-header">
          <div>
            <div class="welcome-greeting">
              <i data-lucide="sun-medium" style="color: var(--nusa-gold-400);"></i>
              <span>${greetingTime}, ${user.name || 'Pengunjung NusaMobile'}</span>
            </div>
            <div style="font-size: 0.8rem; color: #94a3b8; margin-top: 4px;">
              ${this.hasRegisteredUser() ? `CIF: <strong>${user.cif || '-'}</strong> • ${user.tier || 'Nasabah Prioritas'}` : 'Mode Jelajah Bebas (Belum memiliki akun nasabah)'}
            </div>
          </div>
          <div style="display: flex; align-items: center; gap: 10px;">
            <span class="balance-tier-tag">
              <i data-lucide="crown"></i> PRIORITAS
            </span>
            <button class="btn-eye-toggle" onclick="App.toggleBalance()">
              <i data-lucide="${this.state.isBalanceHidden ? 'eye' : 'eye-off'}"></i>
              <span>${this.state.isBalanceHidden ? 'Tampilkan' : 'Sembunyikan'}</span>
            </button>
          </div>
        </div>

        <div>
          <div class="master-balance-title">Total Saldo Portofolio Terkonsolidasi</div>
          <div class="master-balance-number">${this.formatBalanceText(totalWealth)}</div>
        </div>

        <!-- Quick Action Strip -->
        <div class="quick-action-strip">
          <button class="btn-quick-pill" onclick="App.navigateTo('TRANSFER')">
            <i data-lucide="arrow-left-right"></i> Transfer
          </button>
          <button class="btn-quick-pill" onclick="App.navigateTo('PEMBAYARAN')">
            <i data-lucide="receipt"></i> Bayar Tagihan
          </button>
          <button class="btn-quick-pill" onclick="App.navigateTo('TOPUP')">
            <i data-lucide="smartphone-charging"></i> Top Up e-Wallet
          </button>
          <button class="btn-quick-pill" onclick="App.navigateTo('DEPOSITO')">
            <i data-lucide="vault"></i> Buka Deposito
          </button>
          <button class="btn-quick-pill" onclick="App.navigateTo('PINJAMAN')">
            <i data-lucide="calculator"></i> Simulasi Kredit
          </button>
          <button class="btn-quick-pill" onclick="App.navigateTo('INVESTASI')">
            <i data-lucide="trending-up"></i> Emas & Investasi
          </button>
        </div>
      </div>

      ${!this.hasRegisteredUser() ? `
        <div class="nusa-card" style="background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%); border: 1px solid #fcd34d; margin-bottom: 22px; display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap;">
          <div style="display: flex; align-items: center; gap: 14px;">
            <div style="width: 46px; height: 46px; border-radius: 12px; background: #d97706; color: #ffffff; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
              <i data-lucide="user-plus"></i>
            </div>
            <div>
              <div style="font-weight: 800; font-size: 0.98rem; color: #78350f;">Belum Punya Rekening? Buat Akun Kapan Saja</div>
              <div style="font-size: 0.8rem; color: #92400e;">Anda bebas menjelajahi seluruh fitur terlebih dahulu. Klik tombol di samping jika ingin mendaftar &amp; scan e-KTP untuk mulai bertransaksi.</div>
            </div>
          </div>
          <button class="btn-nusa btn-nusa-gold" onclick="App.showRegisterModal()" style="white-space: nowrap;">
            <i data-lucide="scan-face"></i> Buat Akun &amp; Scan e-KTP
          </button>
        </div>
      ` : ''}

      <!-- Ringkasan Rekening Produk (Tabungan, Giro, Deposito) -->
      <div class="grid-3" style="margin-bottom: 24px;">
        <!-- Card Tabungan -->
        <div class="product-summary-card" onclick="App.navigateTo('TABUNGAN')">
          <div>
            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 14px;">
              <div>
                <span class="badge-nusa active"><i data-lucide="check-circle-2"></i> Tabungan Aktif</span>
                <h3 style="font-size: 1.05rem; font-weight: 800; color: var(--nusa-navy-900); margin-top: 6px;">Tabungan Prima</h3>
                <div style="font-family: monospace; font-size: 0.85rem; color: var(--text-muted);">${tabungan.accountNumber}</div>
              </div>
              <div class="prod-icon-circle blue">
                <i data-lucide="wallet"></i>
              </div>
            </div>
            <div>
              <div style="font-size: 0.72rem; color: var(--text-muted); text-transform: uppercase;">Saldo Tersedia:</div>
              <div style="font-size: 1.55rem; font-weight: 800; color: var(--nusa-navy-900);">${this.formatBalanceText(tabungan.balance || 0)}</div>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 18px; padding-top: 12px; border-top: 1px solid var(--nusa-border); font-size: 0.8rem; color: var(--nusa-blue); font-weight: 700;">
            <span>Lihat Buku Tabungan</span>
            <i data-lucide="chevron-right" style="width: 14px; height: 14px;"></i>
          </div>
        </div>

        <!-- Card Giro Usaha -->
        <div class="product-summary-card" onclick="App.navigateTo('GIRO')">
          <div>
            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 14px;">
              <div>
                <span class="badge-nusa active"><i data-lucide="check-circle-2"></i> Giro Bisnis</span>
                <h3 style="font-size: 1.05rem; font-weight: 800; color: var(--nusa-navy-900); margin-top: 6px;">Giro Dinamis Usaha</h3>
                <div style="font-family: monospace; font-size: 0.85rem; color: var(--text-muted);">${giro.accountNumber}</div>
              </div>
              <div class="prod-icon-circle green">
                <i data-lucide="file-text"></i>
              </div>
            </div>
            <div>
              <div style="font-size: 0.72rem; color: var(--text-muted); text-transform: uppercase;">Saldo Efektif Giro:</div>
              <div style="font-size: 1.55rem; font-weight: 800; color: var(--nusa-navy-900);">${this.formatBalanceText(giro.balance || 0)}</div>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 18px; padding-top: 12px; border-top: 1px solid var(--nusa-border); font-size: 0.8rem; color: var(--success); font-weight: 700;">
            <span>Kelola Warkat Cek & BG</span>
            <i data-lucide="chevron-right" style="width: 14px; height: 14px;"></i>
          </div>
        </div>

        <!-- Card Deposito -->
        <div class="product-summary-card" onclick="App.navigateTo('DEPOSITO')">
          <div>
            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 14px;">
              <div>
                <span class="badge-nusa warning"><i data-lucide="graduation-cap"></i> Simulasi 3,50%–5,75%</span>
                <h3 style="font-size: 1.05rem; font-weight: 800; color: var(--nusa-navy-900); margin-top: 6px;">Deposito Berjangka</h3>
                <div style="font-size: 0.82rem; color: var(--text-muted);">${deposits.filter(d => d.status === 'AKTIF').length} Bilyet Deposito Aktif</div>
              </div>
              <div class="prod-icon-circle gold">
                <i data-lucide="vault"></i>
              </div>
            </div>
            <div>
              <div style="font-size: 0.72rem; color: var(--text-muted); text-transform: uppercase;">Total Pokok Deposito:</div>
              <div style="font-size: 1.55rem; font-weight: 800; color: var(--nusa-navy-900);">${this.formatBalanceText(totalDeposit)}</div>
            </div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 18px; padding-top: 12px; border-top: 1px solid var(--nusa-border); font-size: 0.8rem; color: var(--nusa-gold-600); font-weight: 700;">
            <span>Simulasi & Pembukaan</span>
            <i data-lucide="chevron-right" style="width: 14px; height: 14px;"></i>
          </div>
        </div>
      </div>

      <!-- Financial Chart & Quick Tiles Grid -->
      <div class="grid-2" style="margin-bottom: 24px;">
        <!-- Financial Activity Chart -->
        <div class="nusa-card">
          <div class="nusa-card-header">
            <div class="nusa-card-title">
              <i data-lucide="bar-chart-3"></i>
              <span>Grafik Aktivitas Keuangan (6 Bulan)</span>
            </div>
            <span style="font-size: 0.75rem; color: var(--text-muted);">Tahun 2026 (Simulasi)</span>
          </div>
          <div style="height: 250px; position: relative;">
            <canvas id="financeChart"></canvas>
          </div>
        </div>

        <!-- Layanan Pintar & Transaksi Favorit -->
        <div class="nusa-card">
          <div class="nusa-card-header">
            <div class="nusa-card-title">
              <i data-lucide="zap"></i>
              <span>Layanan Cepat & Favorit</span>
            </div>
            <button class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="App.navigateTo('TRANSFER')">Lihat Semua</button>
          </div>

          <div class="quick-grid-tiles">
            <div class="quick-tile-btn" onclick="App.quickTransferTo('Siti Rahma', '108-00-554219-0', 1000000)">
              <div class="quick-tile-icon" style="background: #e0f2fe; color: #0284c7;">
                <i data-lucide="user-check"></i>
              </div>
              <div style="font-size: 0.78rem; font-weight: 700; color: var(--nusa-navy-900);">Siti Rahma</div>
              <div style="font-size: 0.68rem; color: var(--text-muted);">Transfer Rp 1 Jt</div>
            </div>

            <div class="quick-tile-btn" onclick="App.quickTransferTo('Hendra Wijaya', '800-22-114499-1', 2500000)">
              <div class="quick-tile-icon" style="background: #fef9e7; color: #b48c28;">
                <i data-lucide="building"></i>
              </div>
              <div style="font-size: 0.78rem; font-weight: 700; color: var(--nusa-navy-900);">Hendra PT</div>
              <div style="font-size: 0.68rem; color: var(--text-muted);">Transfer Bisnis</div>
            </div>

            <div class="quick-tile-btn" onclick="App.navigateTo('PEMBAYARAN')">
              <div class="quick-tile-icon" style="background: #fee2e2; color: #ef4444;">
                <i data-lucide="zap"></i>
              </div>
              <div style="font-size: 0.78rem; font-weight: 700; color: var(--nusa-navy-900);">Listrik PLN</div>
              <div style="font-size: 0.68rem; color: var(--text-muted);">Token / Tagihan</div>
            </div>

            <div class="quick-tile-btn" onclick="App.navigateTo('TOPUP')">
              <div class="quick-tile-icon" style="background: #ecfdf5; color: #10b981;">
                <i data-lucide="wallet-2"></i>
              </div>
              <div style="font-size: 0.78rem; font-weight: 700; color: var(--nusa-navy-900);">GoPay / DANA</div>
              <div style="font-size: 0.68rem; color: var(--text-muted);">Isi Saldo Cepat</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Riwayat Transaksi Terbaru -->
      <div class="nusa-card">
        <div class="nusa-card-header">
          <div class="nusa-card-title">
            <i data-lucide="clock"></i>
            <span>Transaksi Terakhir</span>
          </div>
          <button class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="App.navigateTo('RIWAYAT')">Lihat Semua Mutasi</button>
        </div>

        <div class="nusa-table-wrap">
          <table class="nusa-table">
            <thead>
              <tr>
                <th>Waktu & Tanggal</th>
                <th>Kategori</th>
                <th>Uraian Transaksi</th>
                <th>No. Referensi</th>
                <th style="text-align: right;">Nominal</th>
                <th style="text-align: right;">Saldo Akhir</th>
              </tr>
            </thead>
            <tbody>
              ${mutations.slice(0, 5).map(m => `
                <tr>
                  <td style="font-size: 0.8rem; color: var(--text-muted); white-space: nowrap;">${m.date}</td>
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

    // Render Chart.js
    setTimeout(() => {
      this.initFinanceChart();
    }, 50);
  },

  initFinanceChart() {
    const ctx = document.getElementById('financeChart');
    if (!ctx) return;

    if (this.state.chartInstance) {
      this.state.chartInstance.destroy();
    }

    this.state.chartInstance = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: ['Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov'],
        datasets: [
          {
            label: 'Pemasukan (Uang Masuk)',
            data: [35000000, 42000000, 38500000, 51000000, 47000000, 52400000],
            backgroundColor: '#0b1a30',
            borderRadius: 6
          },
          {
            label: 'Pengeluaran (Uang Keluar)',
            data: [18000000, 22500000, 19200000, 28000000, 21500000, 24000000],
            backgroundColor: '#f97316',
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            labels: {
              boxWidth: 12,
              font: { family: "'Plus Jakarta Sans', sans-serif", size: 11 }
            }
          },
          tooltip: {
            callbacks: {
              label: function(context) {
                return context.dataset.label + ': Rp ' + (context.raw / 1000000).toFixed(1) + ' Juta';
              }
            }
          }
        },
        scales: {
          y: {
            ticks: {
              callback: function(val) {
                return (val / 1000000) + ' Jt';
              },
              font: { size: 10 }
            },
            grid: { color: 'rgba(226, 232, 240, 0.6)' }
          },
          x: {
            grid: { display: false },
            ticks: { font: { size: 10 } }
          }
        }
      }
    });
  },

  /* ==========================================================================
     TRANSFER VIEW (Dedicated Module)
     ========================================================================== */
  renderTransfer(container) {
    const db = this.state.db;
    const accounts = db.accounts || [];
    const tabungan = accounts.find(a => a.productType === 'TABUNGAN') || accounts[0];

    container.innerHTML = `
      <div class="grid-2">
        <!-- Form Transfer -->
        <div class="nusa-card">
          <div class="nusa-card-header">
            <div class="nusa-card-title">
              <i data-lucide="arrow-left-right"></i>
              <span>Formulir Transfer Dana</span>
            </div>
            <span class="badge-nusa success">BI-FAST Aktif</span>
          </div>

          <form onsubmit="App.handleTransferSubmit(event)">
            <!-- Pilihan Metode Transfer -->
            <div class="form-group">
              <label class="form-label">Metode Transfer</label>
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
                <label style="border: 1px solid var(--nusa-border); border-radius: var(--radius-sm); padding: 10px; cursor: pointer; display: flex; align-items: center; gap: 8px;">
                  <input type="radio" name="trf-method" value="INTERNAL" checked onchange="App.onTransferMethodChange('INTERNAL')" />
                  <div>
                    <div style="font-weight: 700; font-size: 0.82rem;">Antar Nusantara Bank</div>
                    <div style="font-size: 0.7rem; color: var(--success);">Gratis Biaya Admin</div>
                  </div>
                </label>
                <label style="border: 1px solid var(--nusa-border); border-radius: var(--radius-sm); padding: 10px; cursor: pointer; display: flex; align-items: center; gap: 8px;">
                  <input type="radio" name="trf-method" value="BIFAST" onchange="App.onTransferMethodChange('BIFAST')" />
                  <div>
                    <div style="font-weight: 700; font-size: 0.82rem;">Antar Bank (BI-FAST)</div>
                    <div style="font-size: 0.7rem; color: var(--text-muted);">Biaya Rp 2.500</div>
                  </div>
                </label>
              </div>
            </div>

            <!-- Rekening Sumber -->
            <div class="form-group">
              <label class="form-label">Rekening Sumber Dana</label>
              <select id="trf-src-acc" class="form-control" required>
                ${accounts.length > 0 ? accounts.map(acc => `
                  <option value="${acc.accountNumber}">${acc.productName} (${acc.accountNumber}) - Saldo: ${App.formatRupiah(acc.balance)}</option>
                `).join('') : '<option value="">-- Belum ada rekening (Klik Buka Rekening Baru) --</option>'}
              </select>
            </div>

            <!-- Bank Tujuan -->
            <div class="form-group" id="bank-dest-group" style="display: none;">
              <label class="form-label">Bank Penerima Tujuan</label>
              <select id="trf-dest-bank" class="form-control">
                <option value="BCA">Bank Central Asia (BCA)</option>
                <option value="MANDIRI">Bank Mandiri</option>
                <option value="BRI">Bank Rakyat Indonesia (BRI)</option>
                <option value="BNI">Bank Negara Indonesia (BNI)</option>
                <option value="CIMB">CIMB Niaga</option>
                <option value="PERMATA">Bank Permata</option>
              </select>
            </div>

            <!-- Rekening Tujuan -->
            <div class="form-group">
              <label class="form-label">Nomor Rekening Tujuan</label>
              <input type="text" id="trf-dest-number" class="form-control" placeholder="Masukkan 10-16 digit nomor rekening" required />
              <div style="display: flex; gap: 8px; margin-top: 6px;">
                <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="document.getElementById('trf-dest-number').value='108-00-554219-0'">Siti Rahma</button>
                <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="document.getElementById('trf-dest-number').value='800-22-114499-1'">PT Hendra Digital</button>
              </div>
            </div>

            <!-- Nominal Transfer -->
            <div class="form-group">
              <label class="form-label">Nominal Transfer (Rp)</label>
              <input type="number" id="trf-amt" class="form-control" min="10000" step="10000" placeholder="Contoh: 500000" required />
              <div style="display: flex; gap: 8px; margin-top: 6px;">
                <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="document.getElementById('trf-amt').value='100000'">100 Ribu</button>
                <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="document.getElementById('trf-amt').value='500000'">500 Ribu</button>
                <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="document.getElementById('trf-amt').value='1000000'">1 Juta</button>
                <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="document.getElementById('trf-amt').value='5000000'">5 Juta</button>
              </div>
            </div>

            <!-- Berita Acara -->
            <div class="form-group">
              <label class="form-label">Catatan / Berita Transfer (Opsional)</label>
              <input type="text" id="trf-note" class="form-control" placeholder="Contoh: Pembayaran invoice atau keperluan kantor" />
            </div>

            <button type="submit" class="btn-nusa btn-nusa-primary btn-nusa-block" style="padding: 12px; margin-top: 10px;">
              <i data-lucide="send"></i> Lanjutkan Transfer Dana
            </button>
          </form>
        </div>

        <!-- Panel Info & Petunjuk Transfer -->
        <div>
          <div class="nusa-card">
            <div class="nusa-card-title" style="margin-bottom: 14px;">
              <i data-lucide="info"></i> Informasi & Batas Transfer Harian
            </div>
            <div style="font-size: 0.85rem; color: #475569; line-height: 1.6;">
              <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid var(--nusa-border);">
                <span>Limit Antar Nusantara:</span>
                <strong>Rp 200.000.000 / hari</strong>
              </div>
              <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid var(--nusa-border);">
                <span>Limit BI-FAST Antar Bank:</span>
                <strong>Rp 250.000.000 / transaksi</strong>
              </div>
              <div style="display: flex; justify-content: space-between; padding: 8px 0;">
                <span>Waktu Operasional:</span>
                <span class="badge-nusa active">24 Jam / Realtime</span>
              </div>
            </div>
          </div>

          <div class="nusa-card">
            <div class="nusa-card-title" style="margin-bottom: 14px;">
              <i data-lucide="shield-alert"></i> Keamanan Transaksi
            </div>
            <p style="font-size: 0.82rem; color: var(--text-muted); line-height: 1.5;">
              Pastikan selalu memverifikasi nama penerima sebelum mengonfirmasi PIN transaksi. Nusantara Bank tidak pernah meminta PIN atau password kepada nasabah melalui sarana apapun.
            </p>
          </div>
        </div>
      </div>
    `;
  },

  onTransferMethodChange(method) {
    const bankGroup = document.getElementById('bank-dest-group');
    if (bankGroup) {
      bankGroup.style.display = method === 'BIFAST' ? 'block' : 'none';
    }
  },

  quickTransferTo(name, accNo, defaultAmt) {
    this.navigateTo('TRANSFER');
    setTimeout(() => {
      const destInput = document.getElementById('trf-dest-number');
      const amtInput = document.getElementById('trf-amt');
      const noteInput = document.getElementById('trf-note');
      if (destInput) destInput.value = accNo;
      if (amtInput) amtInput.value = defaultAmt;
      if (noteInput) noteInput.value = 'Transfer ke ' + name;
    }, 100);
  },

  async handleTransferSubmit(e) {
    e.preventDefault();
    const from = document.getElementById('trf-src-acc').value;
    const to = document.getElementById('trf-dest-number').value.trim();
    const amount = parseFloat(document.getElementById('trf-amt').value);
    const note = document.getElementById('trf-note').value.trim() || 'Transfer Dana';
    const methodInput = document.querySelector('input[name="trf-method"]:checked');
    const method = methodInput ? methodInput.value : 'INTERNAL';
    const fee = method === 'BIFAST' ? 2500 : 0;

    const acc = (this.state.db.accounts || []).find(a => a.accountNumber === from);
    if (!acc || acc.balance - (acc.holdBalance || 0) < amount + fee) {
      this.toast('Saldo efektif tidak mencukupi untuk nominal transfer dan biaya admin.', 'danger');
      return;
    }

    // Modal Confirmation with PIN
    this.showModal('Konfirmasi Transfer Dana', `
      <div style="text-align: center; margin-bottom: 18px;">
        <div style="width: 50px; height: 50px; background: var(--nusa-blue-soft); color: var(--nusa-blue); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 1.4rem; margin: 0 auto 10px auto;">
          <i data-lucide="send"></i>
        </div>
        <h4 style="font-size: 1.15rem; color: var(--nusa-navy-900);">Verifikasi Transaksi</h4>
        <p style="font-size: 0.8rem; color: var(--text-muted);">Periksa kembali rincian transfer Anda di bawah</p>
      </div>

      <div style="background: #f8fafc; border-radius: var(--radius-sm); border: 1px solid var(--nusa-border); padding: 14px; margin-bottom: 16px; font-size: 0.85rem;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
          <span style="color: var(--text-muted);">Rekening Sumber:</span>
          <strong>${from}</strong>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
          <span style="color: var(--text-muted);">Rekening Tujuan:</span>
          <strong>${to}</strong>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
          <span style="color: var(--text-muted);">Nominal Transfer:</span>
          <strong style="color: var(--nusa-navy-900); font-size: 1rem;">${this.formatRupiah(amount)}</strong>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
          <span style="color: var(--text-muted);">Metode Transfer:</span>
          <strong>${method === 'BIFAST' ? 'BI-FAST' : 'Antar Nusantara Bank'}</strong>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
          <span style="color: var(--text-muted);">Biaya Admin:</span>
          <strong>${fee ? this.formatRupiah(fee) : 'Gratis'}</strong>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 6px; padding-top: 6px; border-top: 1px solid var(--nusa-border);">
          <strong>Total Debit:</strong>
          <strong style="color: var(--nusa-navy-900);">${this.formatRupiah(amount + fee)}</strong>
        </div>
        <div style="display: flex; justify-content: space-between;">
          <span style="color: var(--text-muted);">Berita:</span>
          <span>${note}</span>
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">Masukkan PIN Transaksi (Simulasi PIN: 123456)</label>
        <input type="password" id="confirm-pin" class="form-control" maxlength="6" placeholder="••••••" style="letter-spacing: 0.25em; text-align: center; font-size: 1.2rem;" required />
      </div>

      <div class="modal-footer" style="margin: 20px -24px -24px -24px;">
        <button type="button" class="btn-nusa btn-nusa-outline" onclick="App.closeModal()">Batal</button>
        <button type="button" class="btn-nusa btn-nusa-primary" onclick="App.executeTransfer('${from}', '${to}', ${amount}, '${note.replace(/'/g, "\\'")}', '${method}')">
          <i data-lucide="check"></i> Konfirmasi & Kirim
        </button>
      </div>
    `);
    if (window.lucide) lucide.createIcons();
  },

  async executeTransfer(from, to, amount, note, method = 'INTERNAL') {
    const pin = document.getElementById('confirm-pin') ? document.getElementById('confirm-pin').value : '';
    if (!pin || pin.length < 4) {
      this.toast('Silakan masukkan PIN transaksi 6-digit.', 'warning');
      return;
    }

    this.showLoading(true);
    try {
      const res = await BankApi.transfer({
        fromAccount: from,
        toAccount: to,
        amount,
        description: note,
        transferMethod: method
      });
      this.showLoading(false);

      if (res && res.success) {
        this.closeModal();
        this.toast(`Transfer ${this.formatRupiah(amount)} berhasil dikirimkan!`, 'success');
        await this.loadState();
        this.navigateTo('RIWAYAT');
      } else {
        this.toast((res && res.message) || 'Transfer gagal diproses.', 'danger');
      }
    } catch (err) {
      this.showLoading(false);
      console.error('Error transfer:', err);
      this.toast('Terjadi kesalahan koneksi saat transfer.', 'danger');
    }
  },

  /* ==========================================================================
     PEMBAYARAN TAGIHAN VIEW (Dedicated Module)
     ========================================================================== */
  renderPembayaran(container) {
    if (typeof PembayaranModule !== 'undefined') {
      PembayaranModule.render(container, this.state.db);
      return;
    }
    const db = this.state.db;
    const accounts = db.accounts || [];

    container.innerHTML = `
      <div class="grid-2">
        <div class="nusa-card">
          <div class="nusa-card-header">
            <div class="nusa-card-title">
              <i data-lucide="receipt"></i>
              <span>Pembayaran Tagihan & Utilitas</span>
            </div>
            <span class="badge-nusa active">Auto Debit Siap</span>
          </div>

          <form onsubmit="App.handlePaymentSubmit(event)">
            <div class="form-group">
              <label class="form-label">Kategori Tagihan</label>
              <select id="pay-category" class="form-control" onchange="App.onPayCategoryChange(this.value)" required>
                <option value="PLN">Listrik PLN (Pascabayar / Token Prabayar)</option>
                <option value="PDAM">PDAM Air Bersih</option>
                <option value="BPJS">BPJS Kesehatan / Ketenagakerjaan</option>
                <option value="TELKOM">Internet & Telepon (IndiHome / Biznet)</option>
                <option value="PBB">Pajak Daerah & PBB</option>
              </select>
            </div>

            <div class="form-group">
              <label class="form-label" id="pay-id-label">Nomor Meter / ID Pelanggan PLN</label>
              <input type="text" id="pay-customer-id" class="form-control" placeholder="Contoh: 5381 9283 0192" required />
            </div>

            <div class="form-group">
              <label class="form-label">Rekening Sumber Pembayaran</label>
              <select id="pay-src-acc" class="form-control" required>
                ${accounts.map(acc => `
                  <option value="${acc.accountNumber}">${acc.productName} (${acc.accountNumber}) - Saldo: ${App.formatRupiah(acc.balance)}</option>
                `).join('')}
              </select>
            </div>

            <div class="form-group">
              <label class="form-label">Nominal Pembayaran (Rp)</label>
              <input type="number" id="pay-amt" class="form-control" min="20000" step="5000" value="250000" required />
              <div style="display: flex; gap: 8px; margin-top: 6px;">
                <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="document.getElementById('pay-amt').value='100000'">100 Ribu</button>
                <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="document.getElementById('pay-amt').value='250000'">250 Ribu</button>
                <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="document.getElementById('pay-amt').value='500000'">500 Ribu</button>
                <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="document.getElementById('pay-amt').value='1000000'">1 Juta</button>
              </div>
            </div>

            <button type="submit" class="btn-nusa btn-nusa-primary btn-nusa-block" style="padding: 12px; margin-top: 10px;">
              <i data-lucide="check-circle-2"></i> Bayar Tagihan Sekarang
            </button>
          </form>
        </div>

        <div>
          <div class="nusa-card">
            <div class="nusa-card-title" style="margin-bottom: 14px;">
              <i data-lucide="bell-ring"></i> Tagihan Menunggu Pembayaran
            </div>
            <div style="display: flex; flex-direction: column; gap: 10px;">
              <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px; background: #f8fafc; border-radius: var(--radius-sm); border: 1px solid var(--nusa-border);">
                <div>
                  <div style="font-weight: 700; font-size: 0.85rem;">PLN Pasca Bayar (Rumah)</div>
                  <div style="font-size: 0.72rem; color: var(--text-muted);">ID: 5310 9920 1144 • Jatuh Tempo 28 Nov</div>
                </div>
                <div style="text-align: right;">
                  <div style="font-weight: 800; color: var(--nusa-navy-900);">Rp 485.000</div>
                  <span class="badge-nusa warning">Belum Bayar</span>
                </div>
              </div>

              <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px; background: #f8fafc; border-radius: var(--radius-sm); border: 1px solid var(--nusa-border);">
                <div>
                  <div style="font-weight: 700; font-size: 0.85rem;">IndiHome Fiber 100 Mbps</div>
                  <div style="font-size: 0.72rem; color: var(--text-muted);">ID: 1224 8839 0192 • Jatuh Tempo 30 Nov</div>
                </div>
                <div style="text-align: right;">
                  <div style="font-weight: 800; color: var(--nusa-navy-900);">Rp 412.500</div>
                  <span class="badge-nusa warning">Belum Bayar</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  },

  onPayCategoryChange(cat) {
    const label = document.getElementById('pay-id-label');
    if (!label) return;
    if (cat === 'PLN') label.innerText = 'Nomor Meter / ID Pelanggan PLN';
    else if (cat === 'PDAM') label.innerText = 'Nomor Sambungan PDAM';
    else if (cat === 'BPJS') label.innerText = 'Nomor Kartu BPJS / Virtual Account';
    else if (cat === 'TELKOM') label.innerText = 'Nomor Pelanggan IndiHome / Biznet';
    else if (cat === 'PBB') label.innerText = 'Nomor Objek Pajak (NOP)';
  },

  async handlePaymentSubmit(e) {
    e.preventDefault();
    const cat = document.getElementById('pay-category').value;
    const idPel = document.getElementById('pay-customer-id').value.trim();
    const srcAcc = document.getElementById('pay-src-acc').value;
    const amount = parseFloat(document.getElementById('pay-amt').value);

    const acc = (this.state.db.accounts || []).find(a => a.accountNumber === srcAcc);
    if (!acc || acc.balance < amount) {
      this.toast('Saldo rekening Anda tidak mencukupi untuk pembayaran ini.', 'danger');
      return;
    }

    this.showLoading(true);
    try {
      const desc = `Pembayaran Tagihan ${cat} (${idPel})`;
      const res = await BankApi.transfer({ fromAccount: srcAcc, toAccount: 'BIAYA-UTILITAS', amount, category: 'Pembayaran Tagihan', description: desc });
      this.showLoading(false);

      if (res && res.success) {
        this.toast(`Pembayaran ${cat} sebesar ${this.formatRupiah(amount)} sukses!`, 'success');
        await this.loadState();
        this.navigateTo('RIWAYAT');
      } else {
        this.toast((res && res.message) || 'Pembayaran gagal diproses.', 'danger');
      }
    } catch (err) {
      this.showLoading(false);
      console.error('Error saat pembayaran:', err);
      this.toast('Terjadi kesalahan saat memproses pembayaran.', 'danger');
    }
  },

  /* ==========================================================================
     TOP UP E-WALLET VIEW (Dedicated Module)
     ========================================================================== */
  renderTopUp(container) {
    const db = this.state.db;
    const accounts = db.accounts || [];

    container.innerHTML = `
      <div class="grid-2">
        <div class="nusa-card">
          <div class="nusa-card-header">
            <div class="nusa-card-title">
              <i data-lucide="smartphone-charging"></i>
              <span>Top Up Dompet Digital & e-Money</span>
            </div>
            <span class="badge-nusa success">Instan Realtime</span>
          </div>

          <form onsubmit="App.handleTopUpSubmit(event)">
            <div class="form-group">
              <label class="form-label">Pilih Layanan Dompet Digital</label>
              <select id="topup-wallet" class="form-control" required>
                <option value="GoPay">GoPay Indonesia</option>
                <option value="OVO">OVO Cash</option>
                <option value="DANA">DANA Dompet Digital</option>
                <option value="ShopeePay">ShopeePay</option>
                <option value="LinkAja">LinkAja</option>
                <option value="Mandiri e-Money">Mandiri e-Money (NFC)</option>
                <option value="Flazz BCA">Flazz BCA</option>
              </select>
            </div>

            <div class="form-group">
              <label class="form-label">Nomor Handphone Terdaftar / Nomor Kartu</label>
              <input type="text" id="topup-phone" class="form-control" value="0812-8899-7711" required />
            </div>

            <div class="form-group">
              <label class="form-label">Rekening Sumber Dana</label>
              <select id="topup-src-acc" class="form-control" required>
                ${accounts.length > 0 ? accounts.map(acc => `
                  <option value="${acc.accountNumber}">${acc.productName} (${acc.accountNumber}) - Saldo: ${App.formatRupiah(acc.balance)}</option>
                `).join('') : '<option value="">-- Belum ada rekening (Klik Buka Rekening Baru) --</option>'}
              </select>
            </div>

            <div class="form-group">
              <label class="form-label">Pilih Nominal Top Up</label>
              <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 8px;">
                <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="document.getElementById('topup-amt').value='50000'">50.000</button>
                <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="document.getElementById('topup-amt').value='100000'">100.000</button>
                <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="document.getElementById('topup-amt').value='200000'">200.000</button>
                <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="document.getElementById('topup-amt').value='500000'">500.000</button>
                <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="document.getElementById('topup-amt').value='1000000'">1.000.000</button>
                <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="document.getElementById('topup-amt').value='2000000'">2.000.000</button>
              </div>
              <input type="number" id="topup-amt" class="form-control" min="20000" step="5000" value="100000" required />
            </div>

            <button type="submit" class="btn-nusa btn-nusa-primary btn-nusa-block" style="padding: 12px; margin-top: 10px;">
              <i data-lucide="arrow-up-right"></i> Top Up Saldo Sekarang
            </button>
          </form>
        </div>

        <div>
          <div class="nusa-card">
            <div class="nusa-card-title" style="margin-bottom: 14px;">
              <i data-lucide="zap"></i> Riwayat Top Up Terakhir
            </div>
            <div style="font-size: 0.82rem; color: var(--text-muted); line-height: 1.6;">
              Saldo akan langsung masuk ke akun dompet digital Anda dalam waktu kurang dari 5 detik setelah transaksi dikonfirmasi.
            </div>
          </div>
        </div>
      </div>
    `;
  },

  async handleTopUpSubmit(e) {
    e.preventDefault();
    const wallet = document.getElementById('topup-wallet').value;
    const phone = document.getElementById('topup-phone').value.trim();
    const srcAcc = document.getElementById('topup-src-acc').value;
    const amount = parseFloat(document.getElementById('topup-amt').value);
    const fee = 2500;

    const acc = (this.state.db.accounts || []).find(a => a.accountNumber === srcAcc);
    if (!acc || acc.balance - (acc.holdBalance || 0) < amount + fee) {
      this.toast('Saldo efektif tidak mencukupi untuk nominal top up dan biaya admin.', 'danger');
      return;
    }

    this.showModal('Konfirmasi Top Up', `
      <div style="text-align: center; margin-bottom: 18px;">
        <div style="width: 50px; height: 50px; background: var(--nusa-blue-soft); color: var(--nusa-blue); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 1.4rem; margin: 0 auto 10px auto;">
          <i data-lucide="smartphone-charging"></i>
        </div>
        <h4 style="font-size: 1.15rem; color: var(--nusa-navy-900);">Verifikasi Top Up</h4>
        <p style="font-size: 0.8rem; color: var(--text-muted);">Periksa kembali rincian top up Anda di bawah</p>
      </div>

      <div style="background: #f8fafc; border-radius: var(--radius-sm); border: 1px solid var(--nusa-border); padding: 14px; margin-bottom: 16px; font-size: 0.85rem;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
          <span style="color: var(--text-muted);">Layanan:</span>
          <strong id="topup-confirm-wallet"></strong>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
          <span style="color: var(--text-muted);">Nomor Tujuan:</span>
          <strong id="topup-confirm-phone"></strong>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
          <span style="color: var(--text-muted);">Rekening Sumber:</span>
          <strong id="topup-confirm-account"></strong>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
          <span style="color: var(--text-muted);">Nominal Top Up:</span>
          <strong style="color: var(--nusa-navy-900); font-size: 1rem;">${this.formatRupiah(amount)}</strong>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
          <span style="color: var(--text-muted);">Biaya Admin:</span>
          <strong>${this.formatRupiah(fee)}</strong>
        </div>
        <div style="display: flex; justify-content: space-between; padding-top: 6px; border-top: 1px solid var(--nusa-border);">
          <strong>Total Debit:</strong>
          <strong style="color: var(--nusa-navy-900);">${this.formatRupiah(amount + fee)}</strong>
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">Masukkan PIN Transaksi (Simulasi PIN: 123456)</label>
        <input type="password" id="topup-confirm-pin" class="form-control" maxlength="6" placeholder="••••••" style="letter-spacing: 0.25em; text-align: center; font-size: 1.2rem;" required />
      </div>

      <div class="modal-footer" style="margin: 20px -24px -24px -24px;">
        <button type="button" class="btn-nusa btn-nusa-outline" onclick="App.closeModal()">Batal</button>
        <button type="button" class="btn-nusa btn-nusa-primary" onclick="App.executeTopUp()">
          <i data-lucide="check"></i> Konfirmasi & Top Up
        </button>
      </div>
    `);
    document.getElementById('topup-confirm-wallet').textContent = wallet;
    document.getElementById('topup-confirm-phone').textContent = phone;
    document.getElementById('topup-confirm-account').textContent = srcAcc;
    this.pendingTopUp = { wallet, phone, srcAcc, amount };
    if (window.lucide) lucide.createIcons();
  },

  async executeTopUp() {
    const pin = document.getElementById('topup-confirm-pin') ? document.getElementById('topup-confirm-pin').value : '';
    if (!pin || pin.length < 4) {
      this.toast('Silakan masukkan PIN transaksi 6-digit.', 'warning');
      return;
    }

    const pending = this.pendingTopUp;
    if (!pending) {
      this.toast('Rincian top up tidak ditemukan. Silakan ulangi transaksi.', 'danger');
      return;
    }

    this.showLoading(true);
    try {
      const desc = `Top Up ${pending.wallet} (${pending.phone})`;
      const res = await BankApi.transfer({
        fromAccount: pending.srcAcc,
        toAccount: 'TOPUP-GATEWAY',
        amount: pending.amount,
        transferMethod: 'TOPUP',
        category: 'Top Up',
        description: desc
      });
      this.showLoading(false);

      if (res && res.success) {
        this.pendingTopUp = null;
        this.closeModal();
        this.toast(`Top Up ${pending.wallet} sebesar ${this.formatRupiah(pending.amount)} berhasil! Biaya admin ${this.formatRupiah(2500)}.`, 'success');
        await this.loadState();
        this.navigateTo('RIWAYAT');
      } else {
        this.toast((res && res.message) || 'Top up gagal diproses.', 'danger');
      }
    } catch (err) {
      this.showLoading(false);
      console.error('Error top up:', err);
      this.toast('Terjadi kesalahan saat memproses top up.', 'danger');
    }
  },

  /* ==========================================================================
     RIWAYAT TRANSAKSI VIEW (Filterable & Searchable)
     ========================================================================== */
  renderRiwayat(container) {
    const mutations = this.state.db.mutations || [];
    const filter = this.state.activeFilter || 'ALL';

    let list = [...mutations];
    if (filter === 'CR') list = list.filter(m => m.type === 'CR');
    if (filter === 'DB') list = list.filter(m => m.type === 'DB');

    const totalCR = mutations.filter(m => m.type === 'CR').reduce((s, m) => s + m.amount, 0);
    const totalDB = mutations.filter(m => m.type === 'DB').reduce((s, m) => s + m.amount, 0);

    container.innerHTML = `
      <!-- Stats Strip -->
      <div class="grid-3" style="margin-bottom: 24px;">
        <div class="nusa-card" style="margin-bottom: 0;">
          <div style="font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase;">Total Uang Masuk (Kredit)</div>
          <div style="font-size: 1.5rem; font-weight: 800; color: var(--success); margin-top: 4px;">+ ${this.formatBalanceText(totalCR)}</div>
        </div>
        <div class="nusa-card" style="margin-bottom: 0;">
          <div style="font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase;">Total Uang Keluar (Debit)</div>
          <div style="font-size: 1.5rem; font-weight: 800; color: var(--danger); margin-top: 4px;">- ${this.formatBalanceText(totalDB)}</div>
        </div>
        <div class="nusa-card" style="margin-bottom: 0;">
          <div style="font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase;">Frekuensi Transaksi</div>
          <div style="font-size: 1.5rem; font-weight: 800; color: var(--nusa-navy-900); margin-top: 4px;">${mutations.length} Aktivitas</div>
        </div>
      </div>

      <!-- Table Card -->
      <div class="nusa-card">
        <div class="nusa-card-header">
          <div class="nusa-card-title">
            <i data-lucide="history"></i>
            <span>Daftar Mutasi Rekening Lengkap</span>
          </div>
          <div style="display: flex; gap: 8px;">
            <button class="btn-nusa ${filter === 'ALL' ? 'btn-nusa-primary' : 'btn-nusa-outline'} btn-nusa-sm" onclick="App.setHistoryFilter('ALL')">Semua</button>
            <button class="btn-nusa ${filter === 'CR' ? 'btn-nusa-primary' : 'btn-nusa-outline'} btn-nusa-sm" onclick="App.setHistoryFilter('CR')">Uang Masuk (+)</button>
            <button class="btn-nusa ${filter === 'DB' ? 'btn-nusa-primary' : 'btn-nusa-outline'} btn-nusa-sm" onclick="App.setHistoryFilter('DB')">Uang Keluar (-)</button>
            <button class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="window.print()">
              <i data-lucide="printer"></i> Cetak Mutasi
            </button>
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
              ${list.length === 0 ? `
                <tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 32px;">Tidak ditemukan mutasi transaksi untuk filter ini.</td></tr>
              ` : list.map(m => `
                <tr>
                  <td style="font-size: 0.8rem; color: var(--text-muted); white-space: nowrap;">${m.date}</td>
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

  setHistoryFilter(filter) {
    this.state.activeFilter = filter;
    this.refreshCurrentView();
  },

  /* ==========================================================================
     LAPORAN VIEW (e-Statement & Rekap Keuangan)
     ========================================================================== */
  renderLaporan(container) {
    const db = this.state.db;
    const user = db.currentUser || {};

    container.innerHTML = `
      <div class="grid-2" style="margin-bottom: 24px;">
        <div class="nusa-card">
          <div class="nusa-card-header">
            <div class="nusa-card-title">
              <i data-lucide="file-spreadsheet"></i>
              <span>Unduh e-Statement Bulanan</span>
            </div>
            <span class="badge-nusa active">PDF Resmi</span>
          </div>
          <p style="font-size: 0.82rem; color: var(--text-muted); margin-bottom: 16px;">
            Pilih periode bulan rekening koran digital (e-Statement) yang ingin diunduh atau dicetak:
          </p>
          <div style="display: flex; flex-direction: column; gap: 8px;">
            ${['November 2026', 'Oktober 2026', 'September 2026', 'Agustus 2026'].map(m => `
              <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; background: #f8fafc; border: 1px solid var(--nusa-border); border-radius: var(--radius-sm);">
                <div>
                  <div style="font-weight: 700; font-size: 0.85rem;">Periode ${m}</div>
                  <div style="font-size: 0.72rem; color: var(--text-muted);">Tabungan Nusantara Prima • IDR</div>
                </div>
                <button class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="App.printEStatement('${m}')">
                  <i data-lucide="download"></i> Unduh PDF
                </button>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="nusa-card">
          <div class="nusa-card-header">
            <div class="nusa-card-title">
              <i data-lucide="award"></i>
              <span>Surat Keterangan Nasabah Resmi</span>
            </div>
          </div>
          <div style="background: #f8fafc; border: 1px dashed var(--nusa-border); border-radius: var(--radius-md); padding: 20px; font-size: 0.85rem; line-height: 1.6;">
            <div style="text-align: center; margin-bottom: 14px;">
              <strong style="color: var(--nusa-navy-900); font-size: 1rem;">SURAT KETERANGAN BANK</strong><br>
              <span style="font-size: 0.72rem; color: var(--text-muted);">Nomor: 882/SKB-NUSA/XI/2026 (Simulasi)</span>
            </div>
            <p>Menerangkan bahwa nasabah <strong>${user.name}</strong> (CIF: ${user.cif}) adalah pemegang rekening aktif pada PT BANK NUSANTARA INDONESIA dengan reputasi keuangan yang baik.</p>
            <div style="margin-top: 14px; text-align: right;">
              <button class="btn-nusa btn-nusa-primary btn-nusa-sm" onclick="App.printBankCertificate()">
                <i data-lucide="printer"></i> Cetak Surat Keterangan
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  },

  buildPrintableHtml(docTitle, bodyHtml) {
    return `
      <!DOCTYPE html>
      <html lang="id">
      <head>
        <meta charset="UTF-8" />
        <title>${docTitle}</title>
        <style>
          body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 28px; line-height: 1.5; background: #ffffff; }
          .kop { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #061426; padding-bottom: 14px; margin-bottom: 22px; }
          .kop h1 { margin: 0; font-size: 19px; color: #061426; letter-spacing: 0.4px; }
          .kop p { margin: 2px 0 0 0; font-size: 12px; color: #64748b; }
          .badge { background: #fef9e7; color: #b48c28; border: 1px solid #fbbf24; padding: 4px 10px; border-radius: 6px; font-size: 11px; font-weight: 700; white-space: nowrap; }
          .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 24px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; margin-bottom: 20px; font-size: 13px; }
          table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 12.5px; }
          th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
          th { background: #061426; color: #ffffff; font-weight: 600; }
          tr:nth-child(even) td { background: #f8fafc; }
          .text-right { text-align: right; }
          .cr { color: #059669; font-weight: 700; }
          .db { color: #dc2626; font-weight: 700; }
          .footer-note { margin-top: 28px; padding-top: 12px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b; }
          @media print { body { margin: 14mm; } }
        </style>
      </head>
      <body>
        <div class="kop">
          <div style="display:flex; align-items:center; gap:12px;">
            <img src="${window.location.origin}/assets/logo-nusantara.png" alt="Logo" style="width:46px; height:46px; object-fit:contain; border-radius:8px; border:1px solid #e2e8f0; background:#fff; padding:2px;" />
            <div>
              <h1>PT BANK NUSANTARA INDONESIA (Persero)</h1>
              <p>NusaMobile Digital Banking • Simulasi Akademik &amp; Edukasi Perbankan</p>
            </div>
          </div>
          <div class="badge">DOKUMEN RESMI (SIMULASI)</div>
        </div>
        ${bodyHtml}
        <div class="footer-note">
          Dicetak melalui NusaMobile Digital Banking pada ${new Date().toLocaleString('id-ID')}. Dokumen ini sah sebagai bukti simulasi transaksi perbankan.
        </div>
      </body>
      </html>
    `;
  },

  openPrintDocument(docTitle, bodyHtml, fileName) {
    const fullHtml = this.buildPrintableHtml(docTitle, bodyHtml);
    this._pendingPrintHtml = fullHtml;
    this._pendingPrintFileName = fileName || (docTitle.replace(/[^a-z0-9]/gi, '_') + '.html');

    // Tampilkan preview dokumen di modal + tombol Cetak/Simpan PDF (tanpa blokir popup) & Unduh File
    this.showModal(docTitle, `
      <div style="border: 1px solid var(--nusa-border); border-radius: 10px; overflow: hidden; background: #ffffff; margin-bottom: 16px;">
        <iframe id="print-preview-frame" style="width: 100%; height: 380px; border: none; background: #ffffff;"></iframe>
      </div>
      <div style="display: flex; justify-content: flex-end; gap: 10px; flex-wrap: wrap;">
        <button type="button" class="btn-nusa btn-nusa-outline" onclick="App.closeModal()">Tutup</button>
        <button type="button" class="btn-nusa btn-nusa-gold" onclick="App.downloadPendingDocument()">
          <i data-lucide="download"></i> Unduh File (.html)
        </button>
        <button type="button" class="btn-nusa btn-nusa-primary" onclick="App.printPendingIframe()">
          <i data-lucide="printer"></i> Cetak / Simpan PDF
        </button>
      </div>
    `);

    const frame = document.getElementById('print-preview-frame');
    if (frame) {
      frame.srcdoc = fullHtml;
    }
    if (window.lucide) lucide.createIcons();
  },

  printPendingIframe() {
    const frame = document.getElementById('print-preview-frame');
    if (frame && frame.contentWindow) {
      frame.contentWindow.focus();
      frame.contentWindow.print();
    } else {
      this.toast('Pratinjau dokumen belum siap.', 'warning');
    }
  },

  downloadPendingDocument() {
    if (!this._pendingPrintHtml) return;
    const blob = new Blob([this._pendingPrintHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = this._pendingPrintFileName || 'Dokumen-Nusantara-Bank.html';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.toast(`File ${a.download} berhasil diunduh!`, 'success');
  },

  printEStatement(period) {
    const db = this.state.db || {};
    const user = db.currentUser || {};
    const accounts = db.accounts || [];
    const mainAcc = accounts.find(a => a.productType === 'TABUNGAN') || accounts[0] || {};
    const allMutations = db.mutations || [];

    const monthMap = {
      'November 2026': '2026-11',
      'Oktober 2026': '2026-10',
      'September 2026': '2026-09',
      'Agustus 2026': '2026-08'
    };
    const prefix = monthMap[period];
    const mutations = prefix
      ? allMutations.filter(m => String(m.date || '').startsWith(prefix))
      : allMutations;

    const totalCr = mutations.filter(m => m.type === 'CR').reduce((s, m) => s + (m.amount || 0), 0);
    const totalDb = mutations.filter(m => m.type === 'DB').reduce((s, m) => s + (m.amount || 0), 0);

    const rows = mutations.length > 0
      ? mutations.map(m => `
          <tr>
            <td>${m.date || '-'}</td>
            <td>${m.referenceNo || m.id || '-'}</td>
            <td>${m.description || '-'}</td>
            <td>${m.category || '-'}</td>
            <td class="text-right ${m.type === 'CR' ? 'cr' : 'db'}">${m.type === 'CR' ? '+' : '-'} ${this.formatRupiah(m.amount)}</td>
            <td class="text-right">${this.formatRupiah(m.balanceAfter)}</td>
          </tr>
        `).join('')
      : `<tr><td colspan="6" style="text-align:center; color:#64748b; padding: 18px;">Tidak ada transaksi tercatat pada periode ${period}.</td></tr>`;

    const bodyHtml = `
      <h2 style="margin:0 0 12px 0; font-size:17px;">REKENING KORAN ELEKTRONIK (e-STATEMENT) — ${period.toUpperCase()}</h2>
      <div class="meta-grid">
        <div><strong>Nama Nasabah:</strong> ${user.name || '-'}</div>
        <div><strong>Nomor CIF:</strong> ${user.cif || '-'}</div>
        <div><strong>Produk / Rekening:</strong> ${mainAcc.productName || 'Tabungan'} (${mainAcc.accountNumber || '-'})</div>
        <div><strong>Cabang Pembuka:</strong> ${mainAcc.branch || 'KC Jakarta Pusat'}</div>
        <div><strong>Total Dana Masuk (CR):</strong> <span class="cr">${this.formatRupiah(totalCr)}</span></div>
        <div><strong>Total Dana Keluar (DB):</strong> <span class="db">${this.formatRupiah(totalDb)}</span></div>
        <div><strong>Saldo Akhir:</strong> <strong>${this.formatRupiah(mainAcc.balance || 0)}</strong></div>
        <div><strong>Mata Uang:</strong> ${mainAcc.currency || 'IDR'}</div>
      </div>
      <table>
        <thead>
          <tr>
            <th>Tanggal &amp; Waktu</th>
            <th>No. Referensi</th>
            <th>Uraian Transaksi</th>
            <th>Kategori</th>
            <th class="text-right">Mutasi</th>
            <th class="text-right">Saldo</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;

    const safeFile = `e-Statement-${period.replace(/\s+/g, '-')}.html`;
    this.openPrintDocument(`e-Statement ${period} - ${user.name || 'Nasabah'}`, bodyHtml, safeFile);
  },

  printBankCertificate() {
    const db = this.state.db || {};
    const user = db.currentUser || {};
    const accounts = db.accounts || [];
    const today = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

    const accRows = accounts.map(acc => `
      <tr>
        <td>${acc.accountNumber}</td>
        <td>${acc.productName} (${acc.productType})</td>
        <td>${acc.status || 'AKTIF'}</td>
        <td class="text-right">${this.formatRupiah(acc.balance)}</td>
      </tr>
    `).join('');

    const bodyHtml = `
      <div style="text-align:center; margin: 18px 0 24px 0;">
        <h2 style="margin:0; font-size:18px; text-decoration:underline;">SURAT KETERANGAN BANK</h2>
        <div style="font-size:13px; color:#475569; margin-top:4px;">Nomor: 882/SKB-NUSA/XI/2026 (Simulasi)</div>
      </div>
      <p style="font-size:14px;">Yang bertanda tangan di bawah ini, Manajemen <strong>PT BANK NUSANTARA INDONESIA</strong>, dengan ini menerangkan bahwa:</p>
      <div class="meta-grid" style="grid-template-columns: 1fr;">
        <div><strong>Nama Lengkap:</strong> ${user.name || '-'}</div>
        <div><strong>Nomor CIF:</strong> ${user.cif || '-'}</div>
        <div><strong>NIK:</strong> ${user.nik || '-'}</div>
        <div><strong>Alamat:</strong> ${user.address || '-'}</div>
      </div>
      <p style="font-size:14px;">Adalah benar nasabah aktif kami dengan rincian rekening dan saldo sebagai berikut:</p>
      <table>
        <thead>
          <tr>
            <th>Nomor Rekening</th>
            <th>Jenis Produk</th>
            <th>Status</th>
            <th class="text-right">Saldo Terakhir</th>
          </tr>
        </thead>
        <tbody>${accRows || '<tr><td colspan="4" style="text-align:center;">Belum ada rekening</td></tr>'}</tbody>
      </table>
      <p style="font-size:14px; margin-top:18px;">Demikian Surat Keterangan Bank ini diterbitkan untuk dipergunakan sebagaimana mestinya dalam keperluan simulasi perbankan.</p>
      <div style="margin-top:40px; text-align:right; font-size:13.5px;">
        <div>Jakarta, ${today}</div>
        <div style="font-weight:700; margin-top:4px;">PT BANK NUSANTARA INDONESIA</div>
        <div style="height:56px;"></div>
        <div style="font-weight:700; text-decoration:underline;">Kepala Cabang Digital Banking</div>
      </div>
    `;

    this.openPrintDocument(`Surat Keterangan Bank - ${user.name || 'Nasabah'}`, bodyHtml, 'Surat-Keterangan-Bank.html');
  },

  /* ==========================================================================
     PENGATURAN & PROFIL VIEW
     ========================================================================== */
  renderPengaturan(container) {
    const user = this.state.db.currentUser || {};
    const npwpDisplay = user.npwp || user.nik || '-';
    const npwpLabel = user.isNikAsNpwp ? '(NIK KTP sebagai NPWP)' : '(NPWP Terpisah)';

    container.innerHTML = `
      <div class="grid-2">
        <!-- Data Profil Nasabah -->
        <div class="nusa-card">
          <div class="nusa-card-header">
            <div class="nusa-card-title">
              <i data-lucide="user"></i>
              <span>Profil Nasabah ${user.tier || 'Reguler'}</span>
            </div>
            <span class="badge-nusa active">${user.ktpVerified ? 'e-KTP Terpindai & KYC' : 'Terverifikasi KYC'}</span>
          </div>

          <div class="settings-profile-header">
            <div class="settings-profile-avatar">
              ${user.profilePhoto ? `<img src="${user.profilePhoto}" alt="Foto profil ${this.escapeHtml(user.name || 'Nasabah')}" />` : `<span>${this.getUserInitials(user.name)}</span>`}
            </div>
            <div>
              <strong>${user.name || '-'}</strong>
              <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="document.getElementById('settings-profile-photo-input').click()">
                <i data-lucide="camera"></i> ${user.profilePhoto ? 'Ganti Foto Profil' : 'Tambah Foto Profil'}
              </button>
              <input type="file" id="settings-profile-photo-input" accept="image/jpeg,image/png,image/webp" style="display:none;" onchange="App.updateProfilePhoto(event)" />
            </div>
          </div>

          <div style="display: flex; flex-direction: column; gap: 14px; font-size: 0.85rem;">
            <div>
              <span style="color: var(--text-muted); font-size: 0.75rem;">Nama Lengkap:</span>
              <div style="font-weight: 700; color: var(--nusa-navy-900);">${user.name || '-'}</div>
            </div>
            <div>
              <span style="color: var(--text-muted); font-size: 0.75rem;">Nomor Induk Kependudukan (NIK e-KTP):</span>
              <div style="font-weight: 700; color: var(--nusa-navy-900); font-family: monospace;">${user.nik || '-'}</div>
            </div>
            <div>
              <span style="color: var(--text-muted); font-size: 0.75rem;">NPWP ${npwpLabel}:</span>
              <div style="font-weight: 700; color: var(--nusa-navy-900); font-family: monospace;">${npwpDisplay}</div>
            </div>
            <div>
              <span style="color: var(--text-muted); font-size: 0.75rem;">Nomor CIF:</span>
              <div style="font-weight: 700; color: var(--nusa-gold-600);">${user.cif || '-'}</div>
            </div>
            <div>
              <span style="color: var(--text-muted); font-size: 0.75rem;">Email Terdaftar:</span>
              <div style="font-weight: 700;">${user.email || '-'}</div>
            </div>
            <div>
              <span style="color: var(--text-muted); font-size: 0.75rem;">Nomor Telepon:</span>
              <div style="font-weight: 700;">${user.phone || '-'}</div>
            </div>
            <div>
              <span style="color: var(--text-muted); font-size: 0.75rem;">Pekerjaan:</span>
              <div style="font-weight: 700;">${user.occupation || '-'}</div>
            </div>
            <div>
              <span style="color: var(--text-muted); font-size: 0.75rem;">Alamat Domisili:</span>
              <div style="color: #475569;">${user.address || '-'}</div>
            </div>
            ${user.ktpPreview ? `
              <div>
                <span style="color: var(--text-muted); font-size: 0.75rem;">Arsip Scan e-KTP Terverifikasi:</span>
                <div style="margin-top: 6px; border: 1px solid var(--nusa-border); border-radius: 10px; overflow: hidden; max-width: 280px;">
                  <img src="${user.ktpPreview}" alt="Scan e-KTP Terdaftar" style="width: 100%; display: block;" />
                </div>
              </div>
            ` : ''}
          </div>

          <div style="margin-top: 18px; padding-top: 14px; border-top: 1px solid var(--nusa-border); display: flex; flex-direction: column; gap: 10px;">
            <button class="btn-nusa btn-nusa-gold btn-nusa-sm" onclick="App.showRegisterModal()" style="width: 100%;">
              <i data-lucide="user-plus"></i> ${this.hasRegisteredUser() ? 'Daftar Akun Baru / Ganti Pengguna' : 'Buat Akun & Scan e-KTP Sekarang'}
            </button>
            ${this.isLoggedIn() ? `
              <button class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="App.logout()" style="width: 100%; border-color: #ef4444; color: #dc2626;">
                <i data-lucide="log-out"></i> Log Out dari Akun
              </button>
            ` : ''}
          </div>
        </div>

        <!-- Keamanan & Fitur -->
        <div>
          <div class="nusa-card">
            <div class="nusa-card-header">
              <div class="nusa-card-title">
                <i data-lucide="shield"></i>
                <span>Keamanan Akun & PIN</span>
              </div>
            </div>

            <div style="display: flex; flex-direction: column; gap: 12px;">
              <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px; background: #f8fafc; border-radius: var(--radius-sm); border: 1px solid var(--nusa-border);">
                <div>
                  <div style="font-weight: 700; font-size: 0.85rem;">PIN Transaksi 6-Digit</div>
                  <div style="font-size: 0.72rem; color: var(--text-muted);">Digunakan untuk otorisasi transfer & pembayaran</div>
                </div>
                <button class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="App.showChangePinModal()">Ubah PIN</button>
              </div>

              <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px; background: #f8fafc; border-radius: var(--radius-sm); border: 1px solid var(--nusa-border);">
                <div>
                  <div style="font-weight: 700; font-size: 0.85rem;">Biometrik (Fingerprint / Face ID)</div>
                  <div style="font-size: 0.72rem; color: var(--text-muted);">Masuk aplikasi lebih cepat dan aman</div>
                </div>
                <input type="checkbox" checked style="width: 18px; height: 18px;" />
              </div>

              <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px; background: #f8fafc; border-radius: var(--radius-sm); border: 1px solid var(--nusa-border);">
                <div>
                  <div style="font-weight: 700; font-size: 0.85rem;">Notifikasi Transaksi Realtime</div>
                  <div style="font-size: 0.72rem; color: var(--text-muted);">Terima notifikasi untuk setiap uang masuk / keluar</div>
                </div>
                <input type="checkbox" checked style="width: 18px; height: 18px;" />
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  },

  showChangePinModal() {
    this.showModal('Ubah PIN Transaksi', `
      <form onsubmit="event.preventDefault(); App.closeModal(); App.toast('PIN Transaksi Anda berhasil diperbarui!', 'success');">
        <div class="form-group">
          <label class="form-label">PIN Saat Ini</label>
          <input type="password" class="form-control" maxlength="6" placeholder="••••••" required />
        </div>
        <div class="form-group">
          <label class="form-label">PIN Baru (6 Angka)</label>
          <input type="password" class="form-control" maxlength="6" placeholder="••••••" required />
        </div>
        <div class="form-group">
          <label class="form-label">Konfirmasi PIN Baru</label>
          <input type="password" class="form-control" maxlength="6" placeholder="••••••" required />
        </div>
        <div class="modal-footer" style="margin: 20px -24px -24px -24px;">
          <button type="button" class="btn-nusa btn-nusa-outline" onclick="App.closeModal()">Batal</button>
          <button type="submit" class="btn-nusa btn-nusa-primary">Simpan PIN Baru</button>
        </div>
      </form>
    `);
  },

  /* ==========================================================================
     GLOBAL SEARCH HANDLER
     ========================================================================== */
  handleGlobalSearch(event) {
    if (event.key === 'Enter') {
      const q = event.target.value.toLowerCase().trim();
      if (!q) return;

      if (q.includes('tabungan') || q.includes('saldo')) this.navigateTo('TABUNGAN');
      else if (q.includes('giro') || q.includes('cek')) this.navigateTo('GIRO');
      else if (q.includes('deposito')) this.navigateTo('DEPOSITO');
      else if (q.includes('transfer') || q.includes('kirim')) this.navigateTo('TRANSFER');
      else if (q.includes('bayar') || q.includes('tagihan') || q.includes('pln') || q.includes('pdam')) this.navigateTo('PEMBAYARAN');
      else if (q.includes('topup') || q.includes('gopay') || q.includes('ovo') || q.includes('dana')) this.navigateTo('TOPUP');
      else if (q.includes('kartu') || q.includes('debit') || q.includes('kredit')) this.navigateTo('KARTU');
      else if (q.includes('pinjam') || q.includes('kredit') || q.includes('kpr') || q.includes('kta')) this.navigateTo('PINJAMAN');
      else if (q.includes('invest') || q.includes('emas') || q.includes('reksa')) this.navigateTo('INVESTASI');
      else if (q.includes('riwayat') || q.includes('mutasi')) this.navigateTo('RIWAYAT');
      else if (q.includes('laporan') || q.includes('statement')) this.navigateTo('LAPORAN');
      else if (q.includes('pengaturan') || q.includes('profil') || q.includes('pin')) this.navigateTo('PENGATURAN');
      else {
        this.toast(`Pencarian untuk "${q}" ditemukan di Riwayat Mutasi.`, 'info');
        this.navigateTo('RIWAYAT');
      }
    }
  },

  /* ==========================================================================
     MODALS & UTILITIES
     ========================================================================== */
  showModal(title, bodyHtml, isLarge) {
    const overlay = document.getElementById('modal-overlay');
    const titleEl = document.getElementById('modal-title');
    const bodyEl = document.getElementById('modal-body');
    const dialog = overlay ? overlay.querySelector('.modal-dialog') : null;
    if (!overlay || !titleEl || !bodyEl) return;

    titleEl.innerText = title;
    bodyEl.innerHTML = bodyHtml;
    if (dialog) {
      dialog.classList.toggle('modal-lg', !!isLarge);
    }
    overlay.classList.add('active');

    if (window.lucide) {
      lucide.createIcons();
    }
  },

  /* ==========================================================================
     REGISTRASI AKUN BARU / ONBOARDING NASABAH & SCAN e-KTP
     ========================================================================== */
  resetKtpScanState() {
    this.stopKtpCamera();
    this.state.ktpScan = {
      stream: null,
      verified: false,
      previewDataUrl: '',
      thumbDataUrl: '',
      ocrText: ''
    };
    this.state.profilePhoto = '';
  },

  handleProfilePhotoSelect(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      return this.toast('Pilih foto berformat JPG, PNG, atau WebP.', 'danger');
    }
    if (file.size > 8 * 1024 * 1024) {
      return this.toast('Ukuran foto maksimal 8 MB.', 'danger');
    }

    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      const image = new Image();
      image.onload = () => {
        const size = 360;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const context = canvas.getContext('2d');
        const scale = Math.max(size / image.width, size / image.height);
        const sourceWidth = size / scale;
        const sourceHeight = size / scale;
        const sourceX = (image.width - sourceWidth) / 2;
        const sourceY = (image.height - sourceHeight) / 2;
        context.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, size, size);
        this.state.profilePhoto = canvas.toDataURL('image/jpeg', 0.82);

        const preview = document.getElementById('profile-photo-preview');
        if (preview) preview.innerHTML = `<img src="${this.state.profilePhoto}" alt="Preview foto profil" />`;
        const removeButton = document.getElementById('profile-photo-remove');
        if (removeButton) removeButton.style.display = 'inline-flex';
        this.toast('Foto profil berhasil dipilih.', 'success');
      };
      image.src = loadEvent.target.result;
    };
    reader.readAsDataURL(file);
  },

  removeProfilePhoto() {
    this.state.profilePhoto = '';
    const preview = document.getElementById('profile-photo-preview');
    if (preview) preview.innerHTML = '<i data-lucide="user-round" style="width:34px;height:34px;"></i>';
    const input = document.getElementById('profile-photo-input');
    if (input) input.value = '';
    const removeButton = document.getElementById('profile-photo-remove');
    if (removeButton) removeButton.style.display = 'none';
    if (window.lucide) lucide.createIcons();
  },

  getUserInitials(name) {
    const parts = String(name || '').replace(/,.*$/, '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    return (parts[0][0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
  },

  updateProfilePhoto(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      return this.toast('Pilih foto berformat JPG, PNG, atau WebP.', 'danger');
    }
    if (file.size > 8 * 1024 * 1024) {
      return this.toast('Ukuran foto maksimal 8 MB.', 'danger');
    }

    const reader = new FileReader();
    reader.onload = async (loadEvent) => {
      const image = new Image();
      image.onload = async () => {
        const size = 360;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const context = canvas.getContext('2d');
        const scale = Math.max(size / image.width, size / image.height);
        const sourceWidth = size / scale;
        const sourceHeight = size / scale;
        const sourceX = (image.width - sourceWidth) / 2;
        const sourceY = (image.height - sourceHeight) / 2;
        context.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, size, size);

        if (!this.state.db.currentUser) this.state.db.currentUser = {};
        this.state.db.currentUser.profilePhoto = canvas.toDataURL('image/jpeg', 0.82);
        await BankApi.saveDatabase(this.state.db);
        this.updateNavbarUserSummary();
        this.refreshCurrentView();
        this.toast('Foto profil berhasil diperbarui.', 'success');
      };
      image.src = loadEvent.target.result;
    };
    reader.readAsDataURL(file);
  },

  escapeHtml(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  },

  renderOnboardingPage(container) {
    this.resetKtpScanState();
    container.innerHTML = `
      <div class="onboarding-wrapper">
        <div class="onboarding-hero-banner">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 16px;">
            <div>
              <div style="display: inline-flex; align-items: center; gap: 8px; background: rgba(212, 175, 55, 0.16); border: 1px solid rgba(212, 175, 55, 0.35); color: var(--nusa-gold-400); padding: 5px 12px; border-radius: 999px; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.05em; margin-bottom: 12px;">
                <i data-lucide="scan-line" style="width: 14px; height: 14px;"></i>
                PEMBUKAAN REKENING DIGITAL e-KYC
              </div>
              <h2 style="font-size: 1.65rem; font-weight: 800; color: #ffffff; margin-bottom: 6px; letter-spacing: -0.02em;">
                Selamat Datang di NUSANTARA BANK
              </h2>
              <p style="font-size: 0.88rem; color: #cbd5e1; max-width: 620px; line-height: 1.55;">
                Belum ada akun terdaftar pada sesi ini. Scan e-KTP Anda langsung melalui kamera atau unggah foto e-KTP untuk membuka rekening <strong>NusaMobile</strong> dalam hitungan detik.
              </p>
            </div>
          </div>
        </div>

        ${this.getRegistrationFormHtml(true)}
      </div>
    `;
  },

  // ==========================================================================
  // HALAMAN DASHBOARD PENYAMBUTAN (SEBELUM BUAT AKUN — FITUR MASIH TERKUNCI)
  // ==========================================================================
  renderGuestWelcomeDashboard(container) {
    const hour = new Date().getHours();
    let greetingTime = 'Selamat Pagi';
    if (hour >= 11 && hour < 15) greetingTime = 'Selamat Siang';
    else if (hour >= 15 && hour < 18) greetingTime = 'Selamat Sore';
    else if (hour >= 18 || hour < 5) greetingTime = 'Selamat Malam';

    container.innerHTML = `
      <!-- Hero Banner Penyambutan Nusantara Bank -->
      <div class="onboarding-hero-banner" style="margin-bottom: 24px;">
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 20px;">
          <div class="onboarding-hero-content" style="max-width: 640px;">
            <div style="display: inline-flex; align-items: center; gap: 8px; background: rgba(255, 255, 255, 0.14); border: 1px solid rgba(255, 255, 255, 0.25); padding: 6px 14px; border-radius: 999px; font-size: 0.75rem; font-weight: 700; margin-bottom: 14px;">
              <i data-lucide="sparkles" style="width: 15px; height: 15px; color: #fde68a;"></i>
              <span>${greetingTime} • NUSAMOBILE DIGITAL BANKING</span>
            </div>
            <h2 style="font-size: 1.85rem; font-weight: 800; color: #ffffff; line-height: 1.25; margin-bottom: 10px;">
              Selamat Datang di Nusantara Bank
            </h2>
            <p style="font-size: 0.92rem; color: #fef3c7; line-height: 1.6; margin-bottom: 20px;">
              Kelola tabungan, transfer BI-FAST, pembayaran QRIS kamera, deposito berbunga kompetitif, hingga simulasi kredit &amp; investasi dalam satu aplikasi modern. Buat akun nasabah Anda sekarang untuk membuka seluruh fitur perbankan.
            </p>
            <div style="display: flex; gap: 12px; flex-wrap: wrap;">
              <button class="btn-nusa btn-nusa-gold" onclick="App.showRegisterModal()" style="padding: 13px 22px; font-size: 0.95rem; font-weight: 800; box-shadow: 0 8px 20px rgba(0, 0, 0, 0.2);">
                <i data-lucide="user-plus"></i> Buat Akun &amp; Buka Rekening Sekarang
              </button>
            </div>
          </div>

          <div class="onboarding-brand-card" style="background: rgba(255, 255, 255, 0.96); border: 2px solid rgba(253, 230, 138, 0.7); border-radius: 18px; padding: 14px; text-align: center; box-shadow: 0 12px 28px rgba(0,0,0,0.2); min-width: 210px;">
            <img class="onboarding-brand-logo" src="assets/logo-nusantara-full.jpg" alt="Logo Nusantara Bank" style="width: 170px; height: 170px; object-fit: cover; border-radius: 12px; display: block; margin: 0 auto 8px auto;" />
            <div style="font-size: 0.72rem; font-weight: 800; color: #6b4f10;">Terdaftar &amp; Diawasi Simulasi</div>
            <div style="font-size: 0.68rem; color: #8a6616;">Verifikasi e-KTP &amp; NPWP</div>
          </div>
        </div>
      </div>

      <section class="nusa-card" aria-labelledby="guest-vision-mission-title" style="margin-bottom: 24px;">
        <div class="nusa-card-header">
          <div class="nusa-card-title">
            <i data-lucide="compass"></i>
            <span id="guest-vision-mission-title">Visi &amp; Misi Nusantara Bank</span>
          </div>
          <span class="badge-nusa neutral">Tentang Kami</span>
        </div>
        <div class="grid-2" style="gap: 16px;">
          <article style="padding: 18px; background: #fff7ed; border: 1px solid #fed7aa; border-radius: 14px;">
            <h3 style="font-size: 1rem; color: var(--nusa-navy-900); margin-bottom: 8px;">Visi</h3>
            <p style="font-size: 0.84rem; color: var(--text-secondary); line-height: 1.6;">
              Menjadi mitra layanan keuangan digital yang inklusif, aman, dan tepercaya bagi masyarakat Indonesia.
            </p>
          </article>
          <article style="padding: 18px; background: #f8fafc; border: 1px solid var(--nusa-border); border-radius: 14px;">
            <h3 style="font-size: 1rem; color: var(--nusa-navy-900); margin-bottom: 8px;">Misi</h3>
            <ul style="padding-left: 18px; font-size: 0.84rem; color: var(--text-secondary); line-height: 1.7;">
              <li>Menyediakan layanan perbankan digital yang mudah digunakan.</li>
              <li>Menjaga keamanan dan transparansi dalam setiap layanan.</li>
              <li>Mendukung edukasi dan inklusi keuangan masyarakat.</li>
            </ul>
          </article>
        </div>
        <p style="font-size: 0.72rem; color: var(--text-muted); margin-top: 12px;">
          Nusantara Bank pada aplikasi ini merupakan simulasi akademik dan bukan layanan perbankan sungguhan.
        </p>
      </section>

      <!-- Informasi Produk & Fitur yang Akan Aktif Setelah Buat Akun -->
      <div class="nusa-card" style="margin-bottom: 24px;">
        <div class="nusa-card-header">
          <div class="nusa-card-title">
            <i data-lucide="layers"></i>
            <span>Layanan yang Tersedia Setelah Anda Membuat Akun</span>
          </div>
          <span class="badge-nusa warning">Aktif Setelah Daftar</span>
        </div>

        <div class="grid-3" style="gap: 16px;">
          <div style="padding: 16px; background: #f8fafc; border: 1px solid var(--nusa-border); border-radius: 14px;">
            <div style="width: 40px; height: 40px; border-radius: 10px; background: #e0f2fe; color: #0284c7; display: flex; align-items: center; justify-content: center; margin-bottom: 10px;">
              <i data-lucide="wallet"></i>
            </div>
            <div style="font-weight: 800; font-size: 0.95rem; color: var(--nusa-navy-900); margin-bottom: 4px;">Tabungan &amp; Giro Bisnis</div>
            <p style="font-size: 0.78rem; color: var(--text-muted); line-height: 1.5;">Rekening Tabungan Prima (bunga 2.0% p.a.), Giro Bisnis (0.5% p.a.), serta layanan warkat Cek &amp; Bilyet Giro.</p>
          </div>

          <div style="padding: 16px; background: #f8fafc; border: 1px solid var(--nusa-border); border-radius: 14px;">
            <div style="width: 40px; height: 40px; border-radius: 10px; background: #ecfdf5; color: #059669; display: flex; align-items: center; justify-content: center; margin-bottom: 10px;">
              <i data-lucide="qr-code"></i>
            </div>
            <div style="font-weight: 800; font-size: 0.95rem; color: var(--nusa-navy-900); margin-bottom: 4px;">QRIS Pay &amp; Transfer Instan</div>
            <p style="font-size: 0.78rem; color: var(--text-muted); line-height: 1.5;">Scan QRIS kamera langsung, tentukan nominal bayar sendiri, transfer BI-FAST, hingga Top Up e-Wallet.</p>
          </div>

          <div style="padding: 16px; background: #f8fafc; border: 1px solid var(--nusa-border); border-radius: 14px;">
            <div style="width: 40px; height: 40px; border-radius: 10px; background: #fef9e7; color: #b48c28; display: flex; align-items: center; justify-content: center; margin-bottom: 10px;">
              <i data-lucide="vault"></i>
            </div>
            <div style="font-weight: 800; font-size: 0.95rem; color: var(--nusa-navy-900); margin-bottom: 4px;">Deposito, Kredit &amp; Investasi</div>
            <p style="font-size: 0.78rem; color: var(--text-muted); line-height: 1.5;">Buka deposito hingga 5.75% p.a. (hitung PPh 20%), simulasi kredit KPR/KUR, investasi emas &amp; cetak e-Statement PDF.</p>
          </div>
        </div>
      </div>

      <div class="nusa-card" style="margin-bottom: 24px;">
        <div class="nusa-card-header">
          <div class="nusa-card-title">
            <i data-lucide="book-open"></i>
            <span>Kenali Produk Simpanan</span>
          </div>
          <span class="badge-nusa neutral">Informasi Simulasi</span>
        </div>
        <div class="grid-3" style="gap: 16px;">
          <article style="padding: 18px; background: #f8fafc; border: 1px solid var(--nusa-border); border-radius: 14px;">
            <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 10px;">
              <div style="width: 42px; height: 42px; border-radius: 12px; background: #e0f2fe; color: #0284c7; display: flex; align-items: center; justify-content: center;">
                <i data-lucide="wallet"></i>
              </div>
              <div>
                <h3 style="font-size: 1rem; color: var(--nusa-navy-900); margin: 0;">Tabungan Nusantara Prima</h3>
                <span style="font-size: 0.74rem; color: var(--text-muted);">Untuk menyimpan dan mengelola uang harian</span>
              </div>
            </div>
            <p style="font-size: 0.82rem; color: var(--text-secondary); line-height: 1.55; margin: 0 0 12px;">
              Bunga simulasi 2% per tahun, saldo minimum Rp50.000, dan biaya administrasi simulasi Rp7.500 per bulan.
            </p>
            <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="App.navigateTo('TABUNGAN')">Lihat Rincian</button>
          </article>
          <article style="padding: 18px; background: #f8fafc; border: 1px solid var(--nusa-border); border-radius: 14px;">
            <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 10px;">
              <div style="width: 42px; height: 42px; border-radius: 12px; background: #fef3c7; color: #a16207; display: flex; align-items: center; justify-content: center;">
                <i data-lucide="briefcase-business"></i>
              </div>
              <div>
                <h3 style="font-size: 1rem; color: var(--nusa-navy-900); margin: 0;">Giro Nusantara Bisnis</h3>
                <span style="font-size: 0.74rem; color: var(--text-muted);">Untuk transaksi rutin usaha</span>
              </div>
            </div>
            <p style="font-size: 0.82rem; color: var(--text-secondary); line-height: 1.55; margin: 0 0 12px;">
              Setoran awal minimum Rp500.000, saldo minimum ditahan Rp500.000, dan biaya administrasi simulasi Rp25.000 per bulan. Mendukung transaksi cek dan bilyet giro.
            </p>
            <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="GiroModule.showProductDetails()">Lihat Rincian</button>
          </article>
          <article style="padding: 18px; background: #f8fafc; border: 1px solid var(--nusa-border); border-radius: 14px;">
            <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 10px;">
              <div style="width: 42px; height: 42px; border-radius: 12px; background: #e0f2fe; color: #0284c7; display: flex; align-items: center; justify-content: center;">
                <i data-lucide="vault"></i>
              </div>
              <div>
                <h3 style="font-size: 1rem; color: var(--nusa-navy-900); margin: 0;">Deposito Berjangka</h3>
                <span style="font-size: 0.74rem; color: var(--text-muted);">Untuk menyimpan dana sesuai tenor</span>
              </div>
            </div>
            <p style="font-size: 0.82rem; color: var(--text-secondary); line-height: 1.55; margin: 0 0 12px;">
              Minimum penempatan Rp5.000.000. Pilih tenor 1–24 bulan dengan bunga simulasi 3,50%–5,75% per tahun dan pajak bunga simulasi 20%.
            </p>
            <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="DepositoModule.showProductDetails()">Lihat Rincian</button>
          </article>
        </div>
        <p style="font-size: 0.74rem; color: var(--text-muted); line-height: 1.5; margin: 14px 0 0;">
          Seluruh angka dan fitur merupakan simulasi akademik. Biaya administrasi Giro hanya informasi simulasi dan tidak dipotong otomatis.
        </p>
      </div>

      <!-- Panduan 3 Langkah Aktivasi Akun -->
      <div class="nusa-card">
        <div class="nusa-card-header">
          <div class="nusa-card-title">
            <i data-lucide="check-circle-2"></i>
            <span>Cara Mengaktifkan Seluruh Fitur (3 Langkah Mudah)</span>
          </div>
        </div>
        <div class="grid-3" style="gap: 14px; margin-bottom: 18px;">
          <div style="display: flex; align-items: flex-start; gap: 12px; padding: 12px; background: #fffbeb; border: 1px solid #fde68a; border-radius: 12px;">
            <span class="reg-step-badge">1</span>
            <div>
              <div style="font-weight: 800; font-size: 0.86rem; color: var(--nusa-navy-900);">Foto / Scan e-KTP</div>
              <div style="font-size: 0.75rem; color: #78350f;">Gunakan kamera HP/laptop atau unggah foto e-KTP Anda.</div>
            </div>
          </div>
          <div style="display: flex; align-items: flex-start; gap: 12px; padding: 12px; background: #fffbeb; border: 1px solid #fde68a; border-radius: 12px;">
            <span class="reg-step-badge">2</span>
            <div>
              <div style="font-weight: 800; font-size: 0.86rem; color: var(--nusa-navy-900);">Data Diri &amp; NPWP</div>
              <div style="font-size: 0.75rem; color: #78350f;">Isi data nasabah &amp; NPWP (bisa otomatis pakai NIK e-KTP).</div>
            </div>
          </div>
          <div style="display: flex; align-items: flex-start; gap: 12px; padding: 12px; background: #fffbeb; border: 1px solid #fde68a; border-radius: 12px;">
            <span class="reg-step-badge">3</span>
            <div>
              <div style="font-weight: 800; font-size: 0.86rem; color: var(--nusa-navy-900);">Semua Fitur Langsung Aktif</div>
              <div style="font-size: 0.75rem; color: #78350f;">Menu transaksi, QRIS, rekening, &amp; laporan langsung terbuka.</div>
            </div>
          </div>
        </div>
        <div style="text-align: center;">
          <button class="btn-nusa btn-nusa-primary" onclick="App.showRegisterModal()" style="padding: 12px 26px; font-weight: 800;">
            <i data-lucide="arrow-right-circle"></i> Buat Akun Sekarang untuk Membuka Semua Fitur
          </button>
        </div>
      </div>
    `;
  },

  // ==========================================================================
  // HALAMAN LOGIN (SETELAH LOG OUT) & FUNGSI LOG OUT
  // ==========================================================================
  renderLoginPage(container) {
    const user = (this.state.db && this.state.db.currentUser) || {};
    const parts = (user.name || 'NB').replace(/,.*$/, '').trim().split(/\s+/);
    const initials = (parts[0][0] + (parts[1] ? parts[1][0] : '')).toUpperCase();

    container.innerHTML = `
      <div style="max-width: 460px; margin: 24px auto;">
        <div class="nusa-card" style="padding: 28px; text-align: center;">
          <div style="width: 68px; height: 68px; border-radius: 50%; background: linear-gradient(135deg, var(--nusa-navy-700), var(--nusa-navy-900)); color: var(--nusa-gold-400); border: 3px solid var(--nusa-gold-500); display: flex; align-items: center; justify-content: center; font-size: 1.4rem; font-weight: 800; margin: 0 auto 14px auto;">
            ${initials}
          </div>
          <h2 style="font-size: 1.25rem; font-weight: 800; color: var(--nusa-navy-900); margin-bottom: 4px;">Selamat Datang Kembali</h2>
          <div style="font-weight: 700; font-size: 1rem; color: var(--text-main);">${user.name || 'Nasabah'}</div>
          <div style="font-size: 0.78rem; color: var(--nusa-gold-600); font-weight: 600; margin-bottom: 20px;">${user.cif || 'CIF-BARU'} • ${user.tier || 'Nasabah'}</div>

          <form onsubmit="App.submitPinLogin(event)" style="text-align: left;">
            <div class="form-group">
              <label class="form-label">Masukkan PIN Transaksi Anda (6 Digit)</label>
              <input type="password" id="login-pin-input" class="form-control" maxlength="6" inputmode="numeric" placeholder="••••••" required autofocus style="text-align: center; font-size: 1.35rem; letter-spacing: 0.35em; font-weight: 800;" />
              <div style="font-size: 0.72rem; color: var(--text-muted); margin-top: 6px; text-align: center;">
                Gunakan PIN yang Anda buat saat daftar (default simulasi: 123456)
              </div>
            </div>

            <button type="submit" class="btn-nusa btn-nusa-primary btn-nusa-block" style="padding: 12px; font-size: 0.95rem; font-weight: 800; margin-top: 10px;">
              <i data-lucide="log-in"></i> Masuk ke Akun
            </button>
          </form>

          <div style="margin-top: 18px; padding-top: 14px; border-top: 1px solid var(--nusa-border);">
            <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="App.switchToNewAccount()" style="width: 100%;">
              <i data-lucide="user-plus"></i> Buat Akun Baru / Ganti Nasabah
            </button>
          </div>
        </div>
      </div>
    `;
  },

  async submitPinLogin(e) {
    e.preventDefault();
    const input = document.getElementById('login-pin-input');
    const enteredPin = input ? input.value.trim() : '';
    const user = (this.state.db && this.state.db.currentUser) || {};
    const expectedPin = String(user.pin || '123456').trim();

    if (!enteredPin || enteredPin !== expectedPin) {
      this.toast('PIN yang Anda masukkan salah. Silakan coba lagi.', 'danger');
      if (input) { input.value = ''; input.focus(); }
      return;
    }

    this.state.db.isLoggedOut = false;
    await BankApi.saveDatabase(this.state.db);
    this.updateNavbarUserSummary();
    this.updateBackButtonVisibility();
    this.toast(`Selamat datang kembali, ${user.name}!`, 'success');
    this.navigateTo('OVERVIEW', true);
  },

  switchToNewAccount() {
    this.showModal('Buat Akun Nasabah Baru', `
      <div style="text-align: center; padding: 8px 4px;">
        <div style="width: 58px; height: 58px; border-radius: 50%; background: #fef9e7; color: #b48c28; border: 2px solid #fde68a; display: flex; align-items: center; justify-content: center; margin: 0 auto 14px auto;">
          <i data-lucide="user-plus" style="width: 28px; height: 28px;"></i>
        </div>
        <h3 style="font-size: 1.15rem; font-weight: 800; color: var(--nusa-navy-900); margin-bottom: 8px;">Ganti ke Akun Nasabah Baru?</h3>
        <p style="font-size: 0.84rem; color: var(--text-muted); line-height: 1.5; margin-bottom: 20px;">
          Data akun sebelumnya di perangkat ini akan diganti dengan pendaftaran akun baru (scan e-KTP &amp; NPWP).
        </p>
        <div style="display: flex; gap: 10px; justify-content: center;">
          <button type="button" class="btn-nusa btn-nusa-outline" onclick="App.closeModal()" style="flex: 1;">Batal</button>
          <button type="button" class="btn-nusa btn-nusa-gold" onclick="App.confirmSwitchToNewAccount()" style="flex: 1;">
            <i data-lucide="check"></i> Ya, Buat Akun Baru
          </button>
        </div>
      </div>
    `);
    if (window.lucide) lucide.createIcons();
  },

  async confirmSwitchToNewAccount() {
    this.closeModal();
    await BankApi.resetDatabase();
    this.state.currentRole = 'USER';
    this.state.currentModule = 'OVERVIEW';
    this.state.navHistory = [];
    await this.loadState();
    this.toast('Silakan scan e-KTP dan isi formulir untuk membuat akun baru.', 'info');
  },

  logout() {
    const user = (this.state.db && this.state.db.currentUser) || {};
    this.showModal('Konfirmasi Log Out', `
      <div style="text-align: center; padding: 8px 4px;">
        <div style="width: 58px; height: 58px; border-radius: 50%; background: #fef2f2; color: #dc2626; border: 2px solid #fecaca; display: flex; align-items: center; justify-content: center; margin: 0 auto 14px auto;">
          <i data-lucide="log-out" style="width: 28px; height: 28px;"></i>
        </div>
        <h3 style="font-size: 1.15rem; font-weight: 800; color: var(--nusa-navy-900); margin-bottom: 6px;">Keluar dari NusaMobile?</h3>
        <p style="font-size: 0.84rem; color: var(--text-muted); line-height: 1.5; margin-bottom: 20px;">
          Sesi akun <strong>${user.name || 'Nasabah'}</strong> akan dikunci. Saldo dan riwayat transaksi Anda tetap aman tersimpan dan bisa dibuka kembali dengan PIN.
        </p>
        <div style="display: flex; gap: 10px; justify-content: center;">
          <button type="button" class="btn-nusa btn-nusa-outline" onclick="App.closeModal()" style="flex: 1;">Batal</button>
          <button type="button" class="btn-nusa" onclick="App.confirmLogout()" style="flex: 1; background: #dc2626; color: #ffffff; border: none;">
            <i data-lucide="log-out"></i> Ya, Log Out
          </button>
        </div>
      </div>
    `);
    if (window.lucide) lucide.createIcons();
  },

  async confirmLogout() {
    this.closeModal();
    this.stopKtpCamera();
    if (window.PembayaranModule) PembayaranModule.stopCamera();

    if (this.state.db) {
      this.state.db.isLoggedOut = true;
      await BankApi.saveDatabase(this.state.db);
    }

    this.state.currentRole = 'USER';
    this.state.currentModule = 'OVERVIEW';
    this.state.navHistory = [];
    const btnText = document.getElementById('officer-btn-text');
    if (btnText) btnText.innerText = 'Portal Petugas Bank';

    this.toggleMobileSidebar(false);
    this.updateNavbarUserSummary();
    this.updateBackButtonVisibility();
    this.refreshCurrentView();
    this.toast('Anda berhasil Log Out. Masukkan PIN jika ingin masuk kembali.', 'info');
  },

  showRegisterModal() {
    this.resetKtpScanState();
    const formHtml = `
      <div style="background: linear-gradient(135deg, #9a3412 0%, #d97706 55%, #d4af37 100%); color: #fff; padding: 18px 24px; margin: -24px -24px 20px -24px; border-radius: 12px 12px 0 0;">
        <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 4px;">
          <img src="assets/logo-nusantara.png" alt="Logo Nusantara Bank" style="width: 28px; height: 28px; object-fit: contain; background: #fff; border-radius: 6px; padding: 2px;" />
          <span style="font-weight: 800; font-size: 1rem; letter-spacing: 0.03em;">NUSANTARA BANK</span>
        </div>
        <div style="font-size: 0.78rem; color: #fef3c7;">Pembukaan Rekening Baru &amp; Verifikasi Scan e-KTP</div>
      </div>
      ${this.getRegistrationFormHtml(false)}
    `;
    this.showModal('Pembukaan Rekening Baru — Scan e-KTP', formHtml, true);
  },

  getRegistrationFormHtml(isInline) {
    return `
      <form id="register-form" onsubmit="App.submitRegistration(event)" autocomplete="off">
        <div class="${isInline ? 'reg-step-card' : ''} profile-photo-registration">
          <div class="reg-step-title">
            <span class="reg-step-badge"><i data-lucide="camera" style="width:14px;height:14px;"></i></span>
            <span>Foto Profil Nasabah</span>
          </div>
          <div class="profile-photo-picker">
            <div class="profile-photo-preview" id="profile-photo-preview">
              <i data-lucide="user-round" style="width:34px;height:34px;"></i>
            </div>
            <div>
              <strong style="display:block;margin-bottom:4px;">Tambahkan foto profil</strong>
              <span style="font-size:0.76rem;color:var(--text-muted);">Opsional, format JPG atau PNG.</span>
              <div style="margin-top:10px;">
                <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="document.getElementById('profile-photo-input').click()">
                  <i data-lucide="upload"></i> Pilih Foto
                </button>
                <button type="button" id="profile-photo-remove" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="App.removeProfilePhoto()" style="display:none;color:var(--danger);">
                  <i data-lucide="trash-2"></i> Hapus
                </button>
              </div>
            </div>
            <input type="file" id="profile-photo-input" accept="image/jpeg,image/png,image/webp" style="display:none;" onchange="App.handleProfilePhotoSelect(event)" />
          </div>
        </div>

        <!-- Step 1: Scan e-KTP Langsung -->
        <div class="${isInline ? 'reg-step-card' : ''}" style="${isInline ? '' : 'margin-bottom: 22px;'}">
          <div class="reg-step-title">
            <span class="reg-step-badge">1</span>
            <span>Scan e-KTP Anda (Wajib Kamera / Foto e-KTP)</span>
          </div>

          <div class="ktp-scanner-frame" id="ktp-scanner-frame">
            <div class="ktp-reticle-corner tl"></div>
            <div class="ktp-reticle-corner tr"></div>
            <div class="ktp-reticle-corner bl"></div>
            <div class="ktp-reticle-corner br"></div>

            <!-- Placeholder awal -->
            <div id="ktp-placeholder" style="text-align: center; padding: 20px; z-index: 2;">
              <div style="width: 56px; height: 56px; border-radius: 50%; background: rgba(212, 175, 55, 0.14); color: #e5c158; display: flex; align-items: center; justify-content: center; margin: 0 auto 12px auto;">
                <i data-lucide="credit-card" style="width: 28px; height: 28px;"></i>
              </div>
              <div style="font-weight: 700; color: #ffffff; font-size: 0.92rem; margin-bottom: 4px;">Posisikan e-KTP di Dalam Bingkai</div>
              <div style="font-size: 0.76rem; color: #94a3b8; max-width: 300px; margin: 0 auto;">
                Gunakan kamera langsung atau unggah foto e-KTP. Data NIK, Nama &amp; Alamat akan dipindai otomatis.
              </div>
            </div>

            <!-- Live Camera Video -->
            <video id="ktp-video" autoplay playsinline muted style="display: none;"></video>
            <div class="ktp-scan-beam" id="ktp-scan-beam" style="display: none;"></div>

            <!-- Captured Preview Image -->
            <img id="ktp-preview-img" class="ktp-preview-img" alt="Preview e-KTP" style="display: none;" />

            <!-- OCR Scanning Progress Overlay -->
            <div class="ktp-ocr-overlay" id="ktp-ocr-overlay" style="display: none;">
              <i class="fas fa-circle-notch fa-spin" style="font-size: 1.8rem; color: #e5c158;"></i>
              <div style="font-weight: 700; font-size: 0.9rem;" id="ktp-ocr-status-text">Memindai e-KTP...</div>
              <div class="ktp-progress-track">
                <div class="ktp-progress-fill" id="ktp-ocr-progress-fill"></div>
              </div>
              <div style="font-size: 0.74rem; color: #cbd5e1;" id="ktp-ocr-progress-pct">0%</div>
            </div>
          </div>

          <canvas id="ktp-canvas" style="display: none;"></canvas>
          <input type="file" id="ktp-file-input" accept="image/*" capture="environment" style="display: none;" onchange="App.handleKtpFileSelect(event)" />

          <div class="ktp-action-row" id="ktp-controls-idle">
            <button type="button" class="btn-nusa btn-nusa-primary btn-nusa-sm" onclick="App.startKtpCamera()">
              <i data-lucide="camera"></i> Buka Kamera Scan e-KTP
            </button>
            <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="document.getElementById('ktp-file-input').click()">
              <i data-lucide="upload"></i> Upload Foto e-KTP
            </button>
          </div>

          <div class="ktp-action-row" id="ktp-controls-camera" style="display: none;">
            <button type="button" class="btn-nusa btn-nusa-gold btn-nusa-sm" onclick="App.captureKtpFromCamera()">
              <i data-lucide="scan-line"></i> Ambil Foto &amp; Scan e-KTP
            </button>
            <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="App.stopKtpCamera()">
              <i data-lucide="x"></i> Tutup Kamera
            </button>
          </div>

          <div class="ktp-action-row" id="ktp-controls-captured" style="display: none;">
            <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="App.resetKtpScan()">
              <i data-lucide="rotate-ccw"></i> Scan Ulang e-KTP
            </button>
          </div>

          <div class="ktp-status-pill pending" id="ktp-status-pill">
            <i data-lucide="alert-circle" style="width: 18px; height: 18px; flex-shrink: 0;"></i>
            <span>Belum ada e-KTP yang dipindai. Harap scan atau upload foto e-KTP terlebih dahulu.</span>
          </div>
        </div>

        <!-- Step 2: Data Identitas & NPWP -->
        <div class="${isInline ? 'reg-step-card' : ''}" style="${isInline ? '' : 'margin-bottom: 22px;'}">
          <div class="reg-step-title">
            <span class="reg-step-badge">2</span>
            <span>Verifikasi Data KTP &amp; NPWP</span>
          </div>

          <div class="reg-grid-2">
            <div class="form-group">
              <label class="form-label">Nomor Induk Kependudukan (NIK KTP) <span style="color: #ef4444;">*</span></label>
              <input type="text" id="reg-nik" class="form-control" placeholder="16 digit NIK (otomatis dari scan e-KTP)" required pattern="[0-9]{16}" maxlength="16" oninput="App.syncNikToNpwp()" style="font-family: monospace; letter-spacing: 0.08em;" />
              <div style="font-size: 0.72rem; color: var(--text-muted); margin-top: 4px;">Terisi otomatis saat scan KTP — periksa jika ada koreksi</div>
            </div>
            <div class="form-group">
              <label class="form-label">Nama Lengkap (sesuai e-KTP) <span style="color: #ef4444;">*</span></label>
              <input type="text" id="reg-name" class="form-control" placeholder="Nama lengkap sesuai e-KTP" required minlength="3" />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Tempat / Tanggal Lahir (dari e-KTP)</label>
            <input type="text" id="reg-birth" class="form-control" placeholder="Contoh: JAKARTA, 17-08-1995" />
          </div>

          <div style="background: #f8fafc; border: 1px solid var(--nusa-border); border-radius: 10px; padding: 14px 16px;">
            <label class="form-label" style="margin-bottom: 8px;">NPWP (Nomor Pokok Wajib Pajak) <span style="color: #ef4444;">*</span></label>
            <div style="display: flex; align-items: flex-start; gap: 10px; margin-bottom: 10px;">
              <input type="checkbox" id="reg-nik-as-npwp" checked onchange="App.toggleNpwpField()" style="width: 18px; height: 18px; margin-top: 2px; accent-color: var(--nusa-navy-700);" />
              <label for="reg-nik-as-npwp" style="font-size: 0.82rem; color: #334155; cursor: pointer; line-height: 1.45;">
                Saya belum memiliki kartu NPWP fisik terpisah — <strong>gunakan NIK KTP sebagai NPWP</strong> (sesuai UU HPP &amp; PMK 112/PMK.03/2022)
              </label>
            </div>
            <input type="text" id="reg-npwp" class="form-control" placeholder="Otomatis mengikuti 16 digit NIK KTP" maxlength="16" readonly style="font-family: monospace; letter-spacing: 0.08em; background: #e2e8f0;" />
            <div style="font-size: 0.72rem; color: var(--text-muted); margin-top: 6px;">
              Jika Anda memiliki nomor NPWP fisik tersendiri, hapus centang di atas lalu masukkan 15–16 digit NPWP Anda.
            </div>
          </div>
        </div>

        <!-- Step 3: Kontak & Domisili -->
        <div class="${isInline ? 'reg-step-card' : ''}" style="${isInline ? '' : 'margin-bottom: 22px;'}">
          <div class="reg-step-title">
            <span class="reg-step-badge">3</span>
            <span>Kontak &amp; Alamat Domisili</span>
          </div>
          <div class="reg-grid-2">
            <div class="form-group">
              <label class="form-label">No. Handphone Aktif <span style="color: #ef4444;">*</span></label>
              <input type="tel" id="reg-phone" class="form-control" placeholder="08xx-xxxx-xxxx" required />
            </div>
            <div class="form-group">
              <label class="form-label">Email Aktif</label>
              <input type="email" id="reg-email" class="form-control" placeholder="email@domain.com" />
            </div>
          </div>
          <div class="form-group" style="margin-bottom: 0;">
            <label class="form-label">Alamat Domisili Lengkap <span style="color: #ef4444;">*</span></label>
            <textarea id="reg-address" class="form-control" rows="2" placeholder="Alamat sesuai KTP / domisili saat ini" required style="resize: vertical;"></textarea>
          </div>
        </div>

        <!-- Step 4: Pekerjaan, Rekening & PIN -->
        <div class="${isInline ? 'reg-step-card' : ''}" style="${isInline ? '' : 'margin-bottom: 20px;'}">
          <div class="reg-step-title">
            <span class="reg-step-badge">4</span>
            <span>Pekerjaan, Rekening, Kartu &amp; PIN Transaksi</span>
          </div>
          <div class="reg-grid-2">
            <div class="form-group">
              <label class="form-label">Pekerjaan / Profesi</label>
              <select id="reg-occupation" class="form-control">
                <option value="Karyawan Swasta">Karyawan Swasta</option>
                <option value="PNS / ASN">PNS / ASN</option>
                <option value="Wiraswasta / Pengusaha">Wiraswasta / Pengusaha</option>
                <option value="Profesional">Profesional</option>
                <option value="Mahasiswa / Pelajar">Mahasiswa / Pelajar</option>
                <option value="Ibu Rumah Tangga">Ibu Rumah Tangga</option>
                <option value="Freelancer">Freelancer</option>
                <option value="Pensiunan">Pensiunan</option>
                <option value="Lainnya">Lainnya</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Estimasi Penghasilan Bulanan</label>
              <select id="reg-income" class="form-control">
                <option value="3000000">&lt; Rp 5.000.000</option>
                <option value="7500000" selected>Rp 5.000.000 - Rp 10.000.000</option>
                <option value="15000000">Rp 10.000.000 - Rp 25.000.000</option>
                <option value="35000000">Rp 25.000.000 - Rp 50.000.000</option>
                <option value="75000000">&gt; Rp 50.000.000</option>
              </select>
            </div>
          </div>

          <div class="reg-grid-2">
            <div class="form-group">
              <label class="form-label">Jenis Tabungan</label>
              <select id="reg-product" class="form-control">
                <option value="Tabungan Nusantara Prima">Tabungan Nusantara Prima</option>
                <option value="Tabungan Nusantara Bisnis">Tabungan Nusantara Bisnis</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Setoran Awal sesuai Kartu <span style="color: #ef4444;">*</span></label>
              <input type="number" id="reg-deposit" class="form-control" min="50000" step="50000" value="500000" aria-describedby="reg-card-deposit-requirement" required />
              <small id="reg-card-deposit-requirement" style="display: block; color: var(--text-muted); margin-top: 5px;">
                Minimum setoran awal kartu Gold: Rp 500.000.
              </small>
            </div>
          </div>

          <fieldset class="form-group" style="border: 0; padding: 0; margin-top: 16px;">
            <legend class="form-label">Pilih Kartu Debit</legend>
            <div class="reg-card-tier-options">
              <label class="reg-card-tier-option">
                <input type="radio" name="reg-card-tier" value="SILVER" onchange="App.updateCardDepositRequirement()" />
                <span class="reg-card-tier-content">
                  <span class="reg-card-tier-preview silver">NUSANTARA BANK <strong>SILVER</strong></span>
                  <strong>Silver</strong>
                  <small>Setoran awal min. Rp50 ribu. Limit simulasi: tarik Rp5 jt, transfer Rp25 jt, belanja Rp10 jt/hari.</small>
                </span>
              </label>
              <label class="reg-card-tier-option">
                <input type="radio" name="reg-card-tier" value="GOLD" checked onchange="App.updateCardDepositRequirement()" />
                <span class="reg-card-tier-content">
                  <span class="reg-card-tier-preview gold">NUSANTARA BANK <strong>GOLD</strong></span>
                  <strong>Gold</strong>
                  <small>Setoran awal min. Rp500 ribu. Limit simulasi: tarik Rp15 jt, transfer Rp50 jt, belanja Rp30 jt/hari.</small>
                </span>
              </label>
              <label class="reg-card-tier-option">
                <input type="radio" name="reg-card-tier" value="PLATINUM" onchange="App.updateCardDepositRequirement()" />
                <span class="reg-card-tier-content">
                  <span class="reg-card-tier-preview platinum">NUSANTARA BANK <strong>PLATINUM</strong></span>
                  <strong>Platinum</strong>
                  <small>Setoran awal min. Rp5 jt. Limit simulasi: tarik Rp25 jt, transfer Rp100 jt, belanja Rp75 jt/hari.</small>
                </span>
              </label>
              <label class="reg-card-tier-option">
                <input type="radio" name="reg-card-tier" value="BLACK" onchange="App.updateCardDepositRequirement()" />
                <span class="reg-card-tier-content">
                  <span class="reg-card-tier-preview black">NUSANTARA BANK <strong>BLACK</strong></span>
                  <strong>Black</strong>
                  <small>Setoran awal min. Rp25 jt. Desain eksklusif; limit simulasi mengikuti Platinum.</small>
                </span>
              </label>
            </div>
            <small style="display: block; color: var(--text-muted); margin-top: 8px;">Pilihan kartu dan limit merupakan simulasi akademik.</small>
          </fieldset>

          <div class="form-group">
            <label class="form-label">Kantor Cabang Pembuka</label>
            <select id="reg-branch" class="form-control">
              ${BankApi.getBranchOptionsHtml()}
            </select>
          </div>

          <div class="reg-grid-2">
            <div class="form-group" style="margin-bottom: 0;">
              <label class="form-label">Buat PIN Transaksi (6 digit angka) <span style="color: #ef4444;">*</span></label>
              <input type="password" id="reg-pin" class="form-control" maxlength="6" minlength="6" pattern="[0-9]{6}" placeholder="••••••" required style="font-family: monospace; letter-spacing: 0.15em;" />
            </div>
            <div class="form-group" style="margin-bottom: 0;">
              <label class="form-label">Konfirmasi PIN Transaksi <span style="color: #ef4444;">*</span></label>
              <input type="password" id="reg-pin-confirm" class="form-control" maxlength="6" minlength="6" pattern="[0-9]{6}" placeholder="••••••" required style="font-family: monospace; letter-spacing: 0.15em;" />
            </div>
          </div>
        </div>

        <!-- Persetujuan -->
        <div style="background: #ffffff; border: 1px solid var(--nusa-border); border-radius: 10px; padding: 14px 16px; margin-bottom: 18px; font-size: 0.8rem; color: #475569; line-height: 1.55;">
          <div style="display: flex; align-items: flex-start; gap: 10px;">
            <input type="checkbox" id="reg-agree" required style="width: 18px; height: 18px; margin-top: 2px; accent-color: var(--nusa-navy-700);" />
            <label for="reg-agree" style="cursor: pointer;">
              Saya menyatakan foto e-KTP dan seluruh data diri di atas adalah <strong>benar dan sesuai identitas resmi</strong>, serta menyetujui <strong>Syarat &amp; Ketentuan</strong> PT Bank Nusantara Indonesia. <em>(Simulasi Akademik)</em>
            </label>
          </div>
        </div>

        ${isInline ? `
          <div style="display: flex; justify-content: flex-end; gap: 12px;">
            <button type="submit" class="btn-nusa btn-nusa-primary" style="padding: 13px 28px; font-size: 0.95rem;">
              <i data-lucide="user-check"></i> Buat Akun &amp; Aktifkan Rekening
            </button>
          </div>
        ` : `
          <div class="modal-footer" style="margin: 20px -24px -24px -24px;">
            <button type="button" class="btn-nusa btn-nusa-outline" onclick="App.closeModal()">Batal</button>
            <button type="submit" class="btn-nusa btn-nusa-primary" style="min-width: 210px;">
              <i data-lucide="user-check"></i> Daftar &amp; Buka Rekening
            </button>
          </div>
        `}
      </form>
    `;
  },

  async startKtpCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.toast('Kamera browser tidak tersedia di perangkat/mode ini. Silakan gunakan Upload Foto e-KTP.', 'info');
      const fileInput = document.getElementById('ktp-file-input');
      if (fileInput) fileInput.click();
      return;
    }

    try {
      this.stopKtpCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });
      this.state.ktpScan.stream = stream;

      const video = document.getElementById('ktp-video');
      const placeholder = document.getElementById('ktp-placeholder');
      const preview = document.getElementById('ktp-preview-img');
      const beam = document.getElementById('ktp-scan-beam');
      const frame = document.getElementById('ktp-scanner-frame');

      if (video) {
        video.srcObject = stream;
        video.style.display = 'block';
        await video.play();
      }
      if (placeholder) placeholder.style.display = 'none';
      if (preview) preview.style.display = 'none';
      if (beam) beam.style.display = 'block';
      if (frame) frame.classList.add('has-media');

      document.getElementById('ktp-controls-idle').style.display = 'none';
      document.getElementById('ktp-controls-camera').style.display = 'flex';
      document.getElementById('ktp-controls-captured').style.display = 'none';
      this.toast('Kamera aktif. Arahkan e-KTP ke dalam bingkai lalu klik Ambil Foto.', 'info');
    } catch (err) {
      console.warn('Akses kamera ditolak/tidak ditemukan:', err);
      this.toast('Izin kamera tidak aktif atau kamera tidak ditemukan. Gunakan tombol Upload Foto e-KTP.', 'danger');
    }
  },

  stopKtpCamera() {
    const stream = this.state.ktpScan && this.state.ktpScan.stream;
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      this.state.ktpScan.stream = null;
    }
    const video = document.getElementById('ktp-video');
    const beam = document.getElementById('ktp-scan-beam');
    if (video) {
      video.srcObject = null;
      video.style.display = 'none';
    }
    if (beam) beam.style.display = 'none';

    const idleCtrl = document.getElementById('ktp-controls-idle');
    const camCtrl = document.getElementById('ktp-controls-camera');
    if (camCtrl && camCtrl.style.display !== 'none') {
      camCtrl.style.display = 'none';
      if (idleCtrl && !this.state.ktpScan.verified) {
        idleCtrl.style.display = 'flex';
        const placeholder = document.getElementById('ktp-placeholder');
        const frame = document.getElementById('ktp-scanner-frame');
        if (placeholder) placeholder.style.display = 'block';
        if (frame) frame.classList.remove('has-media');
      }
    }
  },

  captureKtpFromCamera() {
    const video = document.getElementById('ktp-video');
    const canvas = document.getElementById('ktp-canvas');
    if (!video || !canvas || !video.videoWidth) {
      return this.toast('Kamera belum siap, tunggu sebentar.', 'danger');
    }

    const maxW = 1000;
    const scale = Math.min(1, maxW / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    const thumbUrl = this.createKtpThumbnail(canvas);
    this.stopKtpCamera();
    this.processKtpImageDataUrl(dataUrl, thumbUrl);
  },

  handleKtpFileSelect(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      return this.toast('Mohon pilih berkas gambar foto e-KTP (JPG/PNG).', 'danger');
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.getElementById('ktp-canvas') || document.createElement('canvas');
        const maxW = 1000;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        const thumbUrl = this.createKtpThumbnail(canvas);
        this.processKtpImageDataUrl(dataUrl, thumbUrl);
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  },

  createKtpThumbnail(sourceCanvas) {
    const thumbCanvas = document.createElement('canvas');
    const maxW = 340;
    const scale = Math.min(1, maxW / sourceCanvas.width);
    thumbCanvas.width = Math.round(sourceCanvas.width * scale);
    thumbCanvas.height = Math.round(sourceCanvas.height * scale);
    thumbCanvas.getContext('2d').drawImage(sourceCanvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
    return thumbCanvas.toDataURL('image/jpeg', 0.65);
  },

  async processKtpImageDataUrl(dataUrl, thumbUrl) {
    this.state.ktpScan.previewDataUrl = dataUrl;
    this.state.ktpScan.thumbDataUrl = thumbUrl;
    this.state.ktpScan.verified = true;

    const preview = document.getElementById('ktp-preview-img');
    const placeholder = document.getElementById('ktp-placeholder');
    const frame = document.getElementById('ktp-scanner-frame');
    const overlay = document.getElementById('ktp-ocr-overlay');
    const fill = document.getElementById('ktp-ocr-progress-fill');
    const pct = document.getElementById('ktp-ocr-progress-pct');
    const statusText = document.getElementById('ktp-ocr-status-text');

    if (preview) {
      preview.src = dataUrl;
      preview.style.display = 'block';
    }
    if (placeholder) placeholder.style.display = 'none';
    if (frame) frame.classList.add('has-media');

    document.getElementById('ktp-controls-idle').style.display = 'none';
    document.getElementById('ktp-controls-camera').style.display = 'none';
    document.getElementById('ktp-controls-captured').style.display = 'flex';

    // Run OCR if Tesseract is available
    let detectedCount = 0;
    if (window.Tesseract && typeof window.Tesseract.recognize === 'function') {
      if (overlay) overlay.style.display = 'flex';
      if (statusText) statusText.innerText = 'Memindai teks pada e-KTP...';
      try {
        const res = await window.Tesseract.recognize(dataUrl, 'ind+eng', {
          logger: (m) => {
            if (m.status === 'recognizing text' && typeof m.progress === 'number') {
              const p = Math.round(m.progress * 100);
              if (fill) fill.style.width = p + '%';
              if (pct) pct.innerText = p + '%';
            }
          }
        });
        const text = res && res.data && res.data.text ? res.data.text : '';
        this.state.ktpScan.ocrText = text;
        detectedCount = this.applyKtpOcrToForm(text);
      } catch (ocrErr) {
        console.warn('OCR e-KTP fallback:', ocrErr);
      } finally {
        if (overlay) overlay.style.display = 'none';
      }
    }

    const pill = document.getElementById('ktp-status-pill');
    if (pill) {
      pill.className = 'ktp-status-pill verified';
      if (detectedCount > 0) {
        pill.innerHTML = `
          <i data-lucide="check-circle-2" style="width: 18px; height: 18px; flex-shrink: 0;"></i>
          <span>e-KTP berhasil dipindai! ${detectedCount} kolom identitas terisi otomatis. Silakan periksa kembali kelengkapan data di bawah.</span>
        `;
        this.toast('Scan e-KTP selesai! Data berhasil diekstrak otomatis.', 'success');
      } else {
        pill.innerHTML = `
          <i data-lucide="check-circle-2" style="width: 18px; height: 18px; flex-shrink: 0;"></i>
          <span>Foto e-KTP berhasil dipindai &amp; dilampirkan. Silakan lengkapi/verifikasi NIK 16 digit dan data sesuai e-KTP Anda.</span>
        `;
        this.toast('Foto e-KTP berhasil dilampirkan. Silakan lengkapi data sesuai KTP Anda.', 'info');
      }
      if (window.lucide) lucide.createIcons();
    }
  },

  applyKtpOcrToForm(rawText) {
    if (!rawText) return 0;
    let filled = 0;
    const lines = rawText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

    // 1. Cari NIK (16 digit) - koreksi karakter OCR mirip angka pada baris yang mengandung NIK atau deretan panjang
    let detectedNik = '';
    for (const line of lines) {
      const normalized = line
        .replace(/[OoQqDd]/g, '0')
        .replace(/[IiLl|!]/g, '1')
        .replace(/[Zz]/g, '2')
        .replace(/[Ss]/g, '5')
        .replace(/[Bb]/g, '8')
        .replace(/[^0-9]/g, '');
      const m = normalized.match(/\d{16}/);
      if (m) {
        detectedNik = m[0];
        break;
      }
    }
    if (detectedNik) {
      const nikEl = document.getElementById('reg-nik');
      if (nikEl) {
        nikEl.value = detectedNik;
        this.syncNikToNpwp();
        filled++;
      }
    }

    // 2. Cari Nama
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      const match = l.match(/nama\s*[:;.]?\s*(.+)/i);
      if (match && match[1]) {
        const cleanName = match[1].replace(/[^A-Za-z\s.,']/g, '').trim();
        if (cleanName.length >= 3) {
          const nameEl = document.getElementById('reg-name');
          if (nameEl && !nameEl.value) {
            nameEl.value = cleanName;
            filled++;
          }
          break;
        }
      }
    }

    // 3. Cari Tempat/Tgl Lahir
    for (const l of lines) {
      const mBirth = l.match(/(?:tempat.*lahir|lahir)\s*[:;.]?\s*(.+)/i) || l.match(/([A-Z\s]{3,20},?\s*\d{2}[-/]\d{2}[-/]\d{4})/);
      if (mBirth && mBirth[1]) {
        const birthEl = document.getElementById('reg-birth');
        if (birthEl && !birthEl.value) {
          birthEl.value = mBirth[1].trim();
          filled++;
        }
        break;
      }
    }

    // 4. Cari Alamat
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      const mAddr = l.match(/alamat\s*[:;.]?\s*(.+)/i);
      if (mAddr && mAddr[1]) {
        let addrParts = [mAddr[1].trim()];
        for (let j = i + 1; j < Math.min(i + 4, lines.length); j++) {
          if (/^(rt|kel|desa|kec)/i.test(lines[j])) {
            addrParts.push(lines[j].replace(/^.*[:;]\s*/, '').trim());
          }
        }
        const addrEl = document.getElementById('reg-address');
        if (addrEl && !addrEl.value) {
          addrEl.value = addrParts.join(', ');
          filled++;
        }
        break;
      }
    }

    return filled;
  },

  resetKtpScan() {
    this.resetKtpScanState();
    const preview = document.getElementById('ktp-preview-img');
    const placeholder = document.getElementById('ktp-placeholder');
    const frame = document.getElementById('ktp-scanner-frame');
    const fileInput = document.getElementById('ktp-file-input');
    const pill = document.getElementById('ktp-status-pill');

    if (preview) { preview.src = ''; preview.style.display = 'none'; }
    if (placeholder) placeholder.style.display = 'block';
    if (frame) frame.classList.remove('has-media');
    if (fileInput) fileInput.value = '';

    document.getElementById('ktp-controls-idle').style.display = 'flex';
    document.getElementById('ktp-controls-camera').style.display = 'none';
    document.getElementById('ktp-controls-captured').style.display = 'none';

    if (pill) {
      pill.className = 'ktp-status-pill pending';
      pill.innerHTML = `
        <i data-lucide="alert-circle" style="width: 18px; height: 18px; flex-shrink: 0;"></i>
        <span>Belum ada e-KTP yang dipindai. Harap scan atau upload foto e-KTP terlebih dahulu.</span>
      `;
      if (window.lucide) lucide.createIcons();
    }
  },

  syncNikToNpwp() {
    const nikInput = document.getElementById('reg-nik');
    const cb = document.getElementById('reg-nik-as-npwp');
    const npwpInput = document.getElementById('reg-npwp');
    if (!nikInput || !npwpInput || !cb) return;
    nikInput.value = nikInput.value.replace(/[^0-9]/g, '');
    if (cb.checked) {
      npwpInput.value = nikInput.value;
    }
  },

  toggleNpwpField() {
    const cb = document.getElementById('reg-nik-as-npwp');
    const nikInput = document.getElementById('reg-nik');
    const npwpInput = document.getElementById('reg-npwp');
    if (!cb || !npwpInput) return;
    if (cb.checked) {
      npwpInput.readOnly = true;
      npwpInput.value = nikInput ? nikInput.value : '';
      npwpInput.style.background = '#e2e8f0';
    } else {
      npwpInput.readOnly = false;
      npwpInput.value = '';
      npwpInput.placeholder = 'Masukkan 15-16 digit nomor NPWP';
      npwpInput.style.background = '#ffffff';
      npwpInput.focus();
    }
  },

  updateCardDepositRequirement() {
    const selectedTier = document.querySelector('input[name="reg-card-tier"]:checked')?.value || 'GOLD';
    const profile = BankApi.getCardProfile(selectedTier);
    const requirement = document.getElementById('reg-card-deposit-requirement');
    if (requirement) {
      requirement.innerText = `Minimum setoran awal kartu ${profile.tier}: ${this.formatRupiah(profile.minimumInitialDeposit)}.`;
    }
  },

  async submitRegistration(e) {
    e.preventDefault();

    if (!this.state.ktpScan || !this.state.ktpScan.verified) {
      const frame = document.getElementById('ktp-scanner-frame');
      if (frame) frame.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return this.toast('Harap scan atau upload foto e-KTP Anda terlebih dahulu!', 'danger');
    }

    const name = (document.getElementById('reg-name')?.value || '').trim();
    const nik = (document.getElementById('reg-nik')?.value || '').trim();
    const birthInfo = (document.getElementById('reg-birth')?.value || '').trim();
    const isNikAsNpwp = document.getElementById('reg-nik-as-npwp')?.checked ?? true;
    const npwpRaw = (document.getElementById('reg-npwp')?.value || '').trim();
    const npwp = isNikAsNpwp ? nik : npwpRaw;
    const phone = (document.getElementById('reg-phone')?.value || '').trim();
    const email = (document.getElementById('reg-email')?.value || '').trim();
    const address = (document.getElementById('reg-address')?.value || '').trim();
    const occupation = document.getElementById('reg-occupation')?.value || 'Wiraswasta';
    const monthlyIncome = parseFloat(document.getElementById('reg-income')?.value) || 7500000;
    const initialDeposit = parseFloat(document.getElementById('reg-deposit')?.value);
    const productName = document.getElementById('reg-product')?.value || 'Tabungan Nusantara Prima';
    const cardTier = document.querySelector('input[name="reg-card-tier"]:checked')?.value || 'GOLD';
    const branch = (document.getElementById('reg-branch')?.value || 'KC Jakarta Sudirman').trim();
    const pin = (document.getElementById('reg-pin')?.value || '').trim();
    const pinConfirm = (document.getElementById('reg-pin-confirm')?.value || '').trim();

    // Validasi
    if (!name || name.length < 3) {
      return this.toast('Nama lengkap minimal 3 karakter.', 'danger');
    }
    if (!/^[0-9]{16}$/.test(nik)) {
      return this.toast('NIK KTP harus tepat 16 digit angka.', 'danger');
    }
    if (!isNikAsNpwp && !/^[0-9]{15,16}$/.test(npwpRaw)) {
      return this.toast('NPWP terpisah harus 15-16 digit angka (atau centang Gunakan NIK KTP).', 'danger');
    }
    if (!phone) {
      return this.toast('Nomor handphone wajib diisi.', 'danger');
    }
    if (!address) {
      return this.toast('Alamat domisili wajib diisi.', 'danger');
    }
    if (!Number.isFinite(initialDeposit) || initialDeposit < 50000) {
      return this.toast('Setoran awal minimal Rp 50.000.', 'danger');
    }
    const cardProfile = BankApi.getCardProfile(cardTier);
    if (initialDeposit < cardProfile.minimumInitialDeposit) {
      this.updateCardDepositRequirement();
      return this.toast(`Setoran awal minimum kartu ${cardTier} adalah ${this.formatRupiah(cardProfile.minimumInitialDeposit)}.`, 'danger');
    }
    if (!/^[0-9]{6}$/.test(pin)) {
      return this.toast('PIN transaksi harus tepat 6 digit angka.', 'danger');
    }
    if (pin !== pinConfirm) {
      return this.toast('Konfirmasi PIN tidak cocok. Harap ulangi.', 'danger');
    }

    this.stopKtpCamera();
    this.showLoading(true);
    this.closeModal();

    try {
      const result = await BankApi.registerAccount({
        name, nik, npwp, isNikAsNpwp, birthInfo,
        phone, email, address, occupation,
        monthlyIncome, initialDeposit, productName, cardTier, branch, pin,
        ktpVerified: true,
        ktpPreview: this.state.ktpScan.thumbDataUrl || '',
        profilePhoto: this.state.profilePhoto || ''
      });

      if (result && result.success) {
        if (result.database) {
          this.state.db = result.database;
        } else {
          this.state.db = await BankApi.getDatabase();
        }
        if (this.state.db) {
          this.state.db.isLoggedOut = false;
          await BankApi.saveDatabase(this.state.db);
        }
        this.state.currentModule = 'OVERVIEW';
        this.updateNavbarUserSummary();
        this.updateNotificationBadge();
        this.navigateTo('OVERVIEW', true);
        this.toast(`Selamat datang, ${name}! Seluruh fitur Nusantara Bank kini aktif.`, 'success');
      } else {
        this.toast(result?.message || 'Terjadi kesalahan saat registrasi.', 'danger');
      }
    } catch (err) {
      console.error('Registrasi error:', err);
      this.toast('Gagal mendaftarkan akun. Silakan coba lagi.', 'danger');
    } finally {
      this.showLoading(false);
    }
  },

  closeModal() {
    this.stopKtpCamera();
    const overlay = document.getElementById('modal-overlay');
    if (overlay) overlay.classList.remove('active');
    if (typeof this.state.dialogResolve === 'function') {
      const resolve = this.state.dialogResolve;
      this.state.dialogResolve = null;
      const kind = this.state.dialogKind;
      this.state.dialogKind = null;
      resolve(kind === 'prompt' ? null : false);
    }
  },

  resolveDialog(value) {
    const overlay = document.getElementById('modal-overlay');
    if (overlay) overlay.classList.remove('active');
    if (typeof this.state.dialogResolve === 'function') {
      const resolve = this.state.dialogResolve;
      this.state.dialogResolve = null;
      this.state.dialogKind = null;
      resolve(value);
    }
  },

  showConfirm(title, message, options = {}) {
    const confirmLabel = options.confirmLabel || 'Ya, Lanjutkan';
    const cancelLabel = options.cancelLabel || 'Batal';
    const tone = options.tone || 'gold';
    const icon = options.icon || 'circle-help';

    return new Promise(resolve => {
      this.state.dialogResolve = resolve;
      this.state.dialogKind = 'confirm';
      this.showModal(title, `
        <div class="app-confirm">
          <div class="app-confirm-icon ${tone}">
            <i data-lucide="${icon}"></i>
          </div>
          <p>${message}</p>
        </div>
        <div class="modal-footer" style="margin: 24px -24px -24px -24px;">
          <button type="button" class="btn-nusa btn-nusa-outline" onclick="App.resolveDialog(false)">${cancelLabel}</button>
          <button type="button" class="btn-nusa ${tone === 'danger' ? 'btn-nusa-danger' : 'btn-nusa-gold'}" onclick="App.resolveDialog(true)">
            ${confirmLabel}
          </button>
        </div>
      `);
    });
  },

  showPrompt(title, message, defaultValue = '', options = {}) {
    const confirmLabel = options.confirmLabel || 'Simpan';
    const cancelLabel = options.cancelLabel || 'Batal';
    const tone = options.tone || 'gold';

    return new Promise(resolve => {
      this.state.dialogResolve = resolve;
      this.state.dialogKind = 'prompt';
      this.showModal(title, `
        <form onsubmit="event.preventDefault(); App.resolveDialog(document.getElementById('app-dialog-input').value);">
          <div class="app-confirm app-confirm-start">
            <div class="app-confirm-icon ${tone}">
              <i data-lucide="${options.icon || 'file-check-2'}"></i>
            </div>
            <div>
              <strong>${message}</strong>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label" for="app-dialog-input">Catatan</label>
            <textarea id="app-dialog-input" class="form-control" rows="4" maxlength="500" required>${defaultValue.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</textarea>
          </div>
          <div class="modal-footer" style="margin: 24px -24px -24px -24px;">
            <button type="button" class="btn-nusa btn-nusa-outline" onclick="App.resolveDialog(null)">${cancelLabel}</button>
            <button type="submit" class="btn-nusa ${tone === 'danger' ? 'btn-nusa-danger' : 'btn-nusa-gold'}">${confirmLabel}</button>
          </div>
        </form>
      `);
      setTimeout(() => {
        const input = document.getElementById('app-dialog-input');
        if (input) { input.focus(); input.select(); }
      }, 50);
    });
  },

  toast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    const icon = type === 'success' ? 'check-circle' : type === 'danger' ? 'x-circle' : 'info';
    toast.innerHTML = `<i data-lucide="${icon}"></i> <span>${message}</span>`;

    container.appendChild(toast);
    if (window.lucide) lucide.createIcons();

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  },

  showLoading(isLoading) {
    const loader = document.getElementById('global-loader');
    if (loader) loader.style.display = isLoading ? 'flex' : 'none';
  },

  async confirmResetDemo() {
    const confirmed = await this.showConfirm(
      'Reset Data Simulasi',
      'Seluruh data akun, rekening, dan transaksi pada perangkat ini akan dihapus dan dikembalikan ke kondisi awal.',
      { confirmLabel: 'Ya, Reset Semua', cancelLabel: 'Batal', tone: 'danger', icon: 'rotate-ccw' }
    );
    if (!confirmed) return;
    this.showLoading(true);
    this.state.currentRole = 'USER';
    this.state.currentModule = 'OVERVIEW';
    const btnText = document.getElementById('officer-btn-text');
    if (btnText) btnText.innerText = 'Portal Petugas Bank';
    await BankApi.resetDatabase();
    this.toast('Data dikosongkan. Silakan buat akun baru dengan scan e-KTP.', 'info');
    await this.loadState();
    this.showLoading(false);
  },

  formatRupiah(amount) {
    if (isNaN(amount) || amount === null) return 'Rp 0';
    return 'Rp ' + Math.round(amount).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }
};

window.addEventListener('DOMContentLoaded', () => {
  App.init();
});
