/**
 * ==========================================================================
 * NUSANTARA BANK - NusaMobile
 * Modul QRIS Digital: Scan Barcode Terlebih Dahulu -> Tentukan Nominal Bayar
 * Menggunakan HD Camera + BarcodeDetector + jsQR + Html5Qrcode
 * ==========================================================================
 */

const PembayaranModule = {
  stream: null,
  isScanning: false,
  scanTimer: null,
  isHandlingScan: false,
  currentDb: null,
  activeMode: 'SCAN', // 'SCAN' or 'MY_QR'
  scannedMerchant: null,
  selectedDeviceId: null,

  render(container, db) {
    this.currentDb = db;
    this.scannedMerchant = null;
    this.isHandlingScan = false;
    const accounts = (db && db.accounts) || [];
    const user = (db && db.currentUser) || {};
    const mainAcc = accounts[0] || {};

    container.innerHTML = `
      <!-- Header Banner Fitur QRIS -->
      <div style="background: linear-gradient(135deg, #431407 0%, #9a3412 50%, #f97316 100%); border-radius: var(--radius-lg); padding: 22px 26px; color: #ffffff; margin-bottom: 22px; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 10px 25px rgba(107, 79, 16, 0.25); flex-wrap: wrap; gap: 16px;">
        <div style="display: flex; align-items: center; gap: 16px;">
          <div style="width: 52px; height: 52px; border-radius: 50%; background: rgba(255, 255, 255, 0.15); backdrop-filter: blur(8px); display: flex; align-items: center; justify-content: center; font-size: 1.6rem; color: #ffffff; border: 2px solid rgba(255, 255, 255, 0.3);">
            <i data-lucide="qr-code"></i>
          </div>
          <div>
            <div style="display: flex; align-items: center; gap: 8px;">
              <h2 style="font-size: 1.35rem; font-weight: 800; color: #ffffff; margin: 0;">QRIS Nusantara Pay</h2>
              <span style="background: #ef4444; color: #ffffff; font-size: 0.65rem; font-weight: 800; padding: 2px 8px; border-radius: 4px; letter-spacing: 0.05em;">GPN RESMI</span>
            </div>
            <p style="font-size: 0.8rem; color: #e0f2fe; margin-top: 4px; opacity: 0.9;">
              Scan barcode QRIS terlebih dahulu, lalu masukkan nominal pembayaran Anda sendiri
            </p>
          </div>
        </div>

        <div style="display: flex; gap: 8px;">
          <button id="btn-toggle-scan" class="btn-nusa ${this.activeMode === 'SCAN' ? 'btn-nusa-gold' : 'btn-nusa-outline'} btn-nusa-sm"
                  onclick="PembayaranModule.setMode('SCAN')" style="display: flex; align-items: center; gap: 6px;">
            <i data-lucide="camera"></i>
            <span>Scan QRIS Toko</span>
          </button>
          <button id="btn-toggle-myqr" class="btn-nusa ${this.activeMode === 'MY_QR' ? 'btn-nusa-gold' : 'btn-nusa-outline'} btn-nusa-sm"
                  onclick="PembayaranModule.setMode('MY_QR')" style="display: flex; align-items: center; gap: 6px;">
            <i data-lucide="qr-code"></i>
            <span>Barcode QRIS Saya</span>
          </button>
        </div>
      </div>

      <!-- Main Layout 2 Kolom -->
      <div class="grid-2" id="qris-main-grid">
        <!-- Kolom Kiri: Layar Pemindai Kamera Langsung Aktif -->
        <div class="nusa-card" id="qris-scanner-card" style="display: flex; flex-direction: column;">
          <div class="nusa-card-header">
            <div class="nusa-card-title">
              <i data-lucide="scan-line"></i>
              <span>1. Kamera Pemindai QRIS</span>
            </div>
            <span class="badge-nusa active" id="qris-camera-badge">Membuka Kamera...</span>
          </div>

          <!-- Pilihan Kamera (muncul otomatis jika lebih dari 1 kamera) -->
          <div id="qris-camera-select-wrap" style="display: none; margin-bottom: 10px;">
            <select id="qris-camera-select" class="form-control" style="font-size: 0.78rem; padding: 6px 10px;" onchange="PembayaranModule.onCameraChange(this.value)"></select>
          </div>

          <!-- Viewfinder Frame -->
          <div id="qris-viewfinder-box" style="position: relative; width: 100%; height: 310px; background: #061426; border-radius: var(--radius-md); overflow: hidden; display: flex; align-items: center; justify-content: center; border: 2px solid #1e293b;">
            <video id="qris-video" autoplay playsinline muted style="width: 100%; height: 100%; object-fit: cover; display: none;"></video>
            <canvas id="qris-offscreen-canvas" style="display: none;"></canvas>

            <!-- Placeholder Saat Kamera Belum Nyala / Ditutup -->
            <div id="qris-placeholder" style="text-align: center; color: #94a3b8; padding: 24px;">
              <div style="width: 64px; height: 64px; border-radius: 50%; background: rgba(255,255,255,0.06); display: flex; align-items: center; justify-content: center; margin: 0 auto 12px auto; font-size: 1.8rem; color: var(--nusa-gold-400);">
                <i data-lucide="camera"></i>
              </div>
              <p style="font-weight: 700; font-size: 0.92rem; color: #ffffff; margin-bottom: 4px;">Arahkan Kamera ke Barcode QRIS</p>
              <p style="font-size: 0.75rem; color: #64748b; max-width: 270px; margin: 0 auto;">Klik tombol Buka Kamera, unggah gambar/screenshot QR, atau pilih contoh QR di bawah</p>
            </div>

            <!-- Bingkai Laser Pemindai QRIS -->
            <div id="qris-laser-frame" style="display: none; position: absolute; width: 220px; height: 220px; border: 2px solid rgba(16, 185, 129, 0.7); border-radius: 16px; box-shadow: 0 0 20px rgba(16, 185, 129, 0.35); pointer-events: none;">
              <div style="position: absolute; top: -3px; left: -3px; width: 20px; height: 20px; border-top: 4px solid #10b981; border-left: 4px solid #10b981; border-top-left-radius: 12px;"></div>
              <div style="position: absolute; top: -3px; right: -3px; width: 20px; height: 20px; border-top: 4px solid #10b981; border-right: 4px solid #10b981; border-top-right-radius: 12px;"></div>
              <div style="position: absolute; bottom: -3px; left: -3px; width: 20px; height: 20px; border-bottom: 4px solid #10b981; border-left: 4px solid #10b981; border-bottom-left-radius: 12px;"></div>
              <div style="position: absolute; bottom: -3px; right: -3px; width: 20px; height: 20px; border-bottom: 4px solid #10b981; border-right: 4px solid #10b981; border-bottom-right-radius: 12px;"></div>
              <div style="width: 100%; height: 3px; background: linear-gradient(90deg, transparent, #10b981, #34d399, #10b981, transparent); box-shadow: 0 0 10px #10b981; animation: qrisLaserAnim 1.8s ease-in-out infinite alternate;"></div>
            </div>
          </div>

          <!-- Hidden div untuk scan file gambar Html5Qrcode -->
          <div id="qris-file-reader-tmp" style="display: none;"></div>

          <!-- Bar Kontrol Kamera di Bawah Viewfinder -->
          <div style="display: flex; gap: 8px; margin-top: 14px; align-items: center; flex-wrap: wrap;">
            <button id="btn-cam-toggle" class="btn-nusa btn-nusa-gold" onclick="PembayaranModule.toggleCamera()" style="flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px; padding: 10px 14px;">
              <i data-lucide="video" id="cam-toggle-icon"></i>
              <span id="cam-toggle-text">Buka Kamera</span>
            </button>

            <button id="btn-snap-scan" class="btn-nusa btn-nusa-primary" onclick="PembayaranModule.captureAndDecodeNow()" style="display: none; align-items: center; gap: 6px; padding: 10px 14px;" title="Ambil foto frame kamera sekarang untuk memindai">
              <i data-lucide="aperture"></i>
              <span>Tangkap &amp; Scan</span>
            </button>

            <!-- Tombol Pilih Gambar QR dari Galeri/File -->
            <label class="btn-nusa btn-nusa-outline" style="cursor: pointer; display: flex; align-items: center; gap: 6px; padding: 10px 14px;" title="Unggah foto atau screenshot barcode QRIS">
              <i data-lucide="image"></i>
              <span>Pilih Gambar QR</span>
              <input type="file" id="qris-file-input" accept="image/*" style="display: none;" onchange="PembayaranModule.handleImagePick(event)" />
            </label>
          </div>

          <div style="font-size: 0.72rem; color: var(--text-muted); margin-top: 8px;">
            Tips kamera laptop: Pastikan barcode terang, tidak silau pantulan layar HP, dan isi seluruh kotak hijau. Jika kamera laptop buram, gunakan tombol <strong>Pilih Gambar QR</strong> untuk mengunggah screenshot QRIS.
          </div>

          <!-- Contoh Barcode Toko (Simulasi Scan Tanpa Nominal) -->
          <div style="margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--nusa-border);">
            <div style="font-size: 0.74rem; font-weight: 700; color: var(--text-muted); margin-bottom: 8px; display: flex; align-items: center; gap: 6px;">
              <i data-lucide="sparkles" style="color: var(--nusa-gold-500); width: 14px; height: 14px;"></i>
              <span>SIMULASI SCAN BARCODE MERCHANT (NOMINAL DIISI SENDIRI):</span>
            </div>

            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
              <div class="qris-preset-card" onclick="PembayaranModule.onQrDetected(JSON.stringify({ merchantName: 'Kopi Kenangan Sudirman', ref: 'NUSA-QR-KOP88' }))" style="border: 1px solid var(--nusa-border); border-radius: var(--radius-sm); padding: 8px 10px; cursor: pointer; transition: var(--transition); background: #f8fafc; display: flex; align-items: center; gap: 8px;">
                <span style="font-size: 1.2rem;">☕</span>
                <div>
                  <div style="font-weight: 700; font-size: 0.78rem; color: var(--nusa-navy-900);">Kopi Kenangan</div>
                  <div style="font-size: 0.68rem; color: var(--nusa-blue); font-weight: 600;">Scan QR Merchant</div>
                </div>
              </div>

              <div class="qris-preset-card" onclick="PembayaranModule.onQrDetected(JSON.stringify({ merchantName: 'Supermarket Prima Mart', ref: 'NUSA-QR-SPM12' }))" style="border: 1px solid var(--nusa-border); border-radius: var(--radius-sm); padding: 8px 10px; cursor: pointer; transition: var(--transition); background: #f8fafc; display: flex; align-items: center; gap: 8px;">
                <span style="font-size: 1.2rem;">🛒</span>
                <div>
                  <div style="font-weight: 700; font-size: 0.78rem; color: var(--nusa-navy-900);">Prima Mart</div>
                  <div style="font-size: 0.68rem; color: var(--nusa-blue); font-weight: 600;">Scan QR Merchant</div>
                </div>
              </div>

              <div class="qris-preset-card" onclick="PembayaranModule.onQrDetected(JSON.stringify({ merchantName: 'Resto Padang Sederhana', ref: 'NUSA-QR-RST99' }))" style="border: 1px solid var(--nusa-border); border-radius: var(--radius-sm); padding: 8px 10px; cursor: pointer; transition: var(--transition); background: #f8fafc; display: flex; align-items: center; gap: 8px;">
                <span style="font-size: 1.2rem;">🍱</span>
                <div>
                  <div style="font-weight: 700; font-size: 0.78rem; color: var(--nusa-navy-900);">Resto Sederhana</div>
                  <div style="font-size: 0.68rem; color: var(--nusa-blue); font-weight: 600;">Scan QR Merchant</div>
                </div>
              </div>

              <div class="qris-preset-card" onclick="PembayaranModule.onQrDetected(JSON.stringify({ merchantName: 'SPBU Pertamina Mandiri', ref: 'NUSA-QR-SPB55' }))" style="border: 1px solid var(--nusa-border); border-radius: var(--radius-sm); padding: 8px 10px; cursor: pointer; transition: var(--transition); background: #f8fafc; display: flex; align-items: center; gap: 8px;">
                <span style="font-size: 1.2rem;">⛽</span>
                <div>
                  <div style="font-weight: 700; font-size: 0.78rem; color: var(--nusa-navy-900);">SPBU Pertamina</div>
                  <div style="font-size: 0.68rem; color: var(--nusa-blue); font-weight: 600;">Scan QR Merchant</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Kolom Kanan: Rincian Pembayaran / Barcode Saya -->
        <div class="nusa-card" id="qris-right-card">
          <!-- Mode 1A: Menunggu Scan Barcode Terlebih Dahulu -->
          <div id="qris-waiting-section" style="text-align: center; padding: 36px 20px;">
            <div style="width: 72px; height: 72px; border-radius: 50%; background: #f0f9ff; color: var(--nusa-blue); display: flex; align-items: center; justify-content: center; margin: 0 auto 16px auto; border: 2px dashed #bae6fd;">
              <i data-lucide="qr-code" style="width: 34px; height: 34px;"></i>
            </div>
            <h3 style="font-size: 1.1rem; font-weight: 800; color: var(--nusa-navy-900); margin-bottom: 8px;">
              2. Menunggu Hasil Scan Barcode
            </h3>
            <p style="font-size: 0.82rem; color: var(--text-muted); max-width: 320px; margin: 0 auto 18px auto; line-height: 1.5;">
              Silakan <strong>scan barcode QRIS</strong> menggunakan kamera di sebelah kiri (atau unggah gambar QR). Setelah barcode terbaca, Anda dapat menentukan sendiri nominal yang akan dibayar.
            </p>
            <div style="display: inline-flex; align-items: center; gap: 8px; background: #fef9e7; color: #92400e; padding: 8px 14px; border-radius: 999px; font-size: 0.75rem; font-weight: 700; border: 1px solid #fde68a;">
              <i data-lucide="scan" style="width: 15px; height: 15px;"></i>
              <span>Langkah 1: Pindai Barcode &rarr; Langkah 2: Isi Nominal</span>
            </div>
          </div>

          <!-- Mode 1B: Form Pembayaran Hasil Scan (Muncul setelah barcode terbaca) -->
          <div id="qris-pay-form-section" style="display: none;">
            <div class="nusa-card-header">
              <div class="nusa-card-title">
                <i data-lucide="receipt"></i>
                <span>2. Tentukan Nominal &amp; Bayar</span>
              </div>
              <span class="badge-nusa active" id="qris-detected-pill">Barcode Terbaca</span>
            </div>

            <!-- Info Merchant Hasil Scan -->
            <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: var(--radius-sm); padding: 12px 14px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: center; gap: 10px;">
              <div style="min-width: 0;">
                <div style="font-size: 0.68rem; font-weight: 700; color: #15803d; text-transform: uppercase; letter-spacing: 0.04em;">Merchant / Tujuan Terdeteksi</div>
                <div id="qris-scanned-merchant-display" style="font-size: 1rem; font-weight: 800; color: var(--nusa-navy-900); margin-top: 2px; word-break: break-word;">-</div>
                <div id="qris-scanned-raw-display" style="font-size: 0.72rem; color: #475569; font-family: monospace; margin-top: 2px; word-break: break-all;">-</div>
              </div>
              <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="PembayaranModule.resetScan()" style="flex-shrink: 0;" title="Scan ulang barcode lain">
                <i data-lucide="refresh-cw"></i> Scan Ulang
              </button>
            </div>

            <form onsubmit="PembayaranModule.executeQrisPay(event)">
              <input type="hidden" id="qris-input-merchant" />
              <input type="hidden" id="qris-input-ref" />

              <div class="form-group">
                <label class="form-label">Rekening Sumber Pembayaran</label>
                <select id="qris-input-account" class="form-control" required>
                  ${accounts.length > 0 ? accounts.map(acc => `
                    <option value="${acc.accountNumber}">${acc.productName} (${acc.accountNumber}) - Saldo: ${App.formatRupiah(acc.balance)}</option>
                  `).join('') : '<option value="">-- Belum ada rekening (Klik Buka Rekening Baru) --</option>'}
                </select>
              </div>

              <div class="form-group">
                <label class="form-label">Masukkan Nominal Pembayaran Anda (Rp)</label>
                <input type="number" id="qris-input-amount" class="form-control" min="1000" step="500" placeholder="Ketik nominal bayar, misal: 25000" required style="font-size: 1.15rem; font-weight: 800; color: var(--nusa-navy-900);" />
                <div style="display: flex; gap: 6px; margin-top: 8px; flex-wrap: wrap;">
                  <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="PembayaranModule.setQuickAmount(10000)">Rp 10.000</button>
                  <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="PembayaranModule.setQuickAmount(25000)">Rp 25.000</button>
                  <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="PembayaranModule.setQuickAmount(50000)">Rp 50.000</button>
                  <button type="button" class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="PembayaranModule.setQuickAmount(100000)">Rp 100.000</button>
                </div>
              </div>

              <div class="form-group">
                <label class="form-label">Catatan Transaksi (Opsional)</label>
                <input type="text" id="qris-input-notes" class="form-control" placeholder="Contoh: Beli makan siang" />
              </div>

              <button type="submit" id="btn-bayar-qris-submit" class="btn-nusa btn-nusa-primary btn-nusa-block" style="padding: 13px; font-size: 1rem; font-weight: 800; margin-top: 14px; display: flex; align-items: center; justify-content: center; gap: 8px;">
                <i data-lucide="shield-check"></i>
                <span>Konfirmasi &amp; Bayar via QRIS</span>
              </button>
            </form>
          </div>

          <!-- Mode 2: Tampilan Barcode QRIS Milik Nasabah (Hidden Default) -->
          <div id="qris-my-code-section" style="display: none; text-align: center;">
            <div class="nusa-card-header" style="justify-content: center;">
              <div class="nusa-card-title">
                <i data-lucide="qr-code"></i>
                <span>Kode Barcode QRIS Saya</span>
              </div>
            </div>

            <!-- Tampilan Kartu QRIS Fisik GPN -->
            <div style="background: #ffffff; border: 2px solid var(--nusa-border); border-radius: 16px; padding: 20px; display: inline-block; box-shadow: 0 4px 18px rgba(0,0,0,0.06); margin: 6px auto 14px auto; max-width: 260px; width: 100%;">
              <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #ef4444; padding-bottom: 6px; margin-bottom: 12px;">
                <span style="font-weight: 900; font-size: 1.15rem; color: #dc2626; letter-spacing: 0.04em;">QRIS</span>
                <span style="font-size: 0.65rem; color: var(--nusa-navy-900); font-weight: 700;">NUSANTARA BANK</span>
              </div>

              <div id="my-qris-display-area" style="display: flex; justify-content: center; align-items: center; min-height: 180px;">
                <!-- Barcode rendered dynamically -->
              </div>

              <div style="margin-top: 10px; border-top: 1px solid #f1f5f9; padding-top: 8px;">
                <div style="font-weight: 800; font-size: 0.88rem; color: var(--nusa-navy-900);">${user.name || 'Nasabah Nusantara Bank'}</div>
                <div style="font-size: 0.7rem; color: #64748b;">NMID: ID102008${Math.floor(1000000 + Math.random() * 9000000)}</div>
                <div style="font-size: 0.68rem; color: var(--nusa-gold-600); font-weight: 600; margin-top: 2px;">No. Rek: ${mainAcc.accountNumber || '-'}</div>
              </div>
            </div>

            <div style="display: flex; gap: 8px; justify-content: center; margin-top: 8px;">
              <button class="btn-nusa btn-nusa-outline btn-nusa-sm" onclick="PembayaranModule.copyMyQrisInfo()">
                <i data-lucide="copy"></i> Salin Data
              </button>
              <button class="btn-nusa btn-nusa-gold btn-nusa-sm" onclick="App.toast('Barcode QRIS berhasil dibagikan!', 'success')">
                <i data-lucide="share-2"></i> Bagikan QR
              </button>
            </div>
          </div>
        </div>
      </div>

      <style>
        @keyframes qrisLaserAnim {
          0% { transform: translateY(0); }
          100% { transform: translateY(215px); }
        }
        .qris-preset-card:hover {
          border-color: var(--nusa-blue) !important;
          background: #f0f9ff !important;
          transform: translateY(-2px);
        }
      </style>
    `;

    if (window.lucide) lucide.createIcons();

    if (this.activeMode === 'SCAN') {
      setTimeout(() => {
        this.startCameraAuto();
      }, 200);
    } else {
      this.setMode('MY_QR');
    }
  },

  setMode(mode) {
    this.activeMode = mode;
    const btnScan = document.getElementById('btn-toggle-scan');
    const btnMyQr = document.getElementById('btn-toggle-myqr');
    const waitSection = document.getElementById('qris-waiting-section');
    const formSection = document.getElementById('qris-pay-form-section');
    const myQrSection = document.getElementById('qris-my-code-section');

    if (mode === 'SCAN') {
      if (btnScan) btnScan.className = 'btn-nusa btn-nusa-gold btn-nusa-sm';
      if (btnMyQr) btnMyQr.className = 'btn-nusa btn-nusa-outline btn-nusa-sm';
      if (myQrSection) myQrSection.style.display = 'none';
      if (this.scannedMerchant) {
        if (waitSection) waitSection.style.display = 'none';
        if (formSection) formSection.style.display = 'block';
      } else {
        if (waitSection) waitSection.style.display = 'block';
        if (formSection) formSection.style.display = 'none';
        this.startCameraAuto();
      }
    } else {
      if (btnScan) btnScan.className = 'btn-nusa btn-nusa-outline btn-nusa-sm';
      if (btnMyQr) btnMyQr.className = 'btn-nusa btn-nusa-gold btn-nusa-sm';
      if (waitSection) waitSection.style.display = 'none';
      if (formSection) formSection.style.display = 'none';
      if (myQrSection) myQrSection.style.display = 'block';
      this.stopCamera();
      this.renderMyQrisBarcode();
    }
    if (window.lucide) lucide.createIcons();
  },

  // -------------------------------------------------------------
  // KAMERA HD + MULTI-ENGINE QR DECODER (BarcodeDetector + jsQR)
  // -------------------------------------------------------------
  async populateCameraList() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cams = devices.filter(d => d.kind === 'videoinput');
      const wrap = document.getElementById('qris-camera-select-wrap');
      const select = document.getElementById('qris-camera-select');
      if (wrap && select && cams.length > 1) {
        select.innerHTML = cams.map((c, idx) => `
          <option value="${c.deviceId}" ${this.selectedDeviceId === c.deviceId ? 'selected' : ''}>
            ${c.label || `Kamera ${idx + 1}`}
          </option>
        `).join('');
        wrap.style.display = 'block';
      }
    } catch (e) {}
  },

  onCameraChange(deviceId) {
    this.selectedDeviceId = deviceId;
    this.startCameraAuto();
  },

  async startCameraAuto() {
    await this.stopCamera();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.updateCamUIState(false, 'Kamera Tidak Tersedia');
      return;
    }

    const video = document.getElementById('qris-video');
    const placeholder = document.getElementById('qris-placeholder');
    const laser = document.getElementById('qris-laser-frame');

    try {
      const videoConstraints = this.selectedDeviceId
        ? { deviceId: { exact: this.selectedDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
        : { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } };

      const stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints,
        audio: false
      });

      this.stream = stream;
      this.isScanning = true;
      this.isHandlingScan = false;

      await this.populateCameraList();

      if (video) {
        video.srcObject = stream;
        video.style.display = 'block';
        await video.play();
      }
      if (placeholder) placeholder.style.display = 'none';
      if (laser) laser.style.display = 'block';

      this.updateCamUIState(true, 'Kamera Aktif & Memindai');

      // Jalankan loop pemindaian penuh setiap 180ms
      const detector = ('BarcodeDetector' in window)
        ? new window.BarcodeDetector({ formats: ['qr_code'] })
        : null;

      this.scanTimer = setInterval(async () => {
        if (!this.isScanning || this.isHandlingScan || !video || video.readyState < 2) return;
        const decoded = await this.decodeVideoFrame(video, detector);
        if (decoded && !this.isHandlingScan) {
          this.isHandlingScan = true;
          this.onQrDetected(decoded);
        }
      }, 180);
    } catch (err) {
      console.warn('Akses kamera tidak diizinkan atau kamera tidak ada:', err);
      this.isScanning = false;
      if (placeholder) placeholder.style.display = 'block';
      this.updateCamUIState(false, 'Kamera Standby');
    }
  },

  async decodeVideoFrame(video, detector) {
    // 1. Native BarcodeDetector (sangat akurat untuk QRIS padat)
    if (detector) {
      try {
        const codes = await detector.detect(video);
        if (codes && codes.length > 0 && codes[0].rawValue) {
          return codes[0].rawValue;
        }
      } catch (e) {}
    }

    // 2. Pure-JS jsQR pada frame HD penuh
    if (window.jsQR) {
      try {
        const canvas = document.getElementById('qris-offscreen-canvas');
        if (!canvas) return null;
        const w = video.videoWidth || 640;
        const h = video.videoHeight || 480;
        if (w === 0 || h === 0) return null;
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(video, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h);
        const code = window.jsQR(imgData.data, w, h, { inversionAttempts: 'attemptBoth' });
        if (code && code.data) {
          return code.data;
        }
      } catch (e) {}
    }

    return null;
  },

  async captureAndDecodeNow() {
    const video = document.getElementById('qris-video');
    if (!video || video.readyState < 2) {
      App.toast('Kamera belum siap. Nyalakan kamera terlebih dahulu.', 'warning');
      return;
    }

    const detector = ('BarcodeDetector' in window)
      ? new window.BarcodeDetector({ formats: ['qr_code'] })
      : null;

    let decoded = await this.decodeVideoFrame(video, detector);

    // Fallback ke Html5Qrcode.scanFile dari snapshot blob jika tersedia
    if (!decoded && window.Html5Qrcode) {
      try {
        const canvas = document.getElementById('qris-offscreen-canvas');
        if (canvas && canvas.width > 0) {
          const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
          if (blob) {
            const file = new File([blob], 'frame.png', { type: 'image/png' });
            const fileScanner = new Html5Qrcode('qris-file-reader-tmp');
            try {
              decoded = await fileScanner.scanFile(file, false);
            } catch (e) {}
            try { fileScanner.clear(); } catch (e) {}
          }
        }
      } catch (e) {}
    }

    if (decoded) {
      this.isHandlingScan = true;
      this.onQrDetected(decoded);
    } else {
      App.toast('QR belum terbaca di frame kamera. Dekatkan / ratakan barcode atau gunakan Pilih Gambar QR.', 'warning');
    }
  },

  async stopCamera() {
    this.isScanning = false;

    if (this.scanTimer) {
      clearInterval(this.scanTimer);
      this.scanTimer = null;
    }

    if (this.stream) {
      this.stream.getTracks().forEach(t => t.stop());
      this.stream = null;
    }

    const video = document.getElementById('qris-video');
    const placeholder = document.getElementById('qris-placeholder');
    const laser = document.getElementById('qris-laser-frame');

    if (video) {
      video.srcObject = null;
      video.style.display = 'none';
    }
    if (placeholder) placeholder.style.display = 'block';
    if (laser) laser.style.display = 'none';

    this.updateCamUIState(false, 'Kamera Ditutup');
  },

  toggleCamera() {
    if (this.isScanning) {
      this.stopCamera();
    } else {
      this.startCameraAuto();
    }
  },

  updateCamUIState(isActive, badgeText) {
    const badge = document.getElementById('qris-camera-badge');
    const btnText = document.getElementById('cam-toggle-text');
    const btnIcon = document.getElementById('cam-toggle-icon');
    const btnSnap = document.getElementById('btn-snap-scan');

    if (badge) {
      badge.className = isActive ? 'badge-nusa active' : 'badge-nusa';
      badge.innerText = badgeText;
    }
    if (btnText) {
      btnText.innerText = isActive ? 'Tutup Kamera' : 'Buka Kamera';
    }
    if (btnSnap) {
      btnSnap.style.display = isActive ? 'flex' : 'none';
    }
    if (btnIcon) {
      btnIcon.setAttribute('data-lucide', isActive ? 'video-off' : 'video');
      if (window.lucide) lucide.createIcons();
    }
  },

  // -------------------------------------------------------------
  // BACA BARCODE DARI GAMBAR GALERI
  // -------------------------------------------------------------
  async handleImagePick(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    App.showLoading(true);
    try {
      let decodedText = null;

      // 1. Native BarcodeDetector
      if ('BarcodeDetector' in window) {
        try {
          const bitmap = await createImageBitmap(file);
          const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
          const codes = await detector.detect(bitmap);
          if (codes && codes.length > 0 && codes[0].rawValue) {
            decodedText = codes[0].rawValue;
          }
        } catch (e) {}
      }

      // 2. jsQR pada gambar
      if (!decodedText && window.jsQR) {
        try {
          const bitmap = await createImageBitmap(file);
          const canvas = document.getElementById('qris-offscreen-canvas') || document.createElement('canvas');
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(bitmap, 0, 0);
          const imgData = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
          const code = window.jsQR(imgData.data, bitmap.width, bitmap.height, { inversionAttempts: 'attemptBoth' });
          if (code && code.data) decodedText = code.data;
        } catch (e) {}
      }

      // 3. Html5Qrcode scanFile
      if (!decodedText && window.Html5Qrcode) {
        const fileScanner = new Html5Qrcode('qris-file-reader-tmp');
        try {
          decodedText = await fileScanner.scanFile(file, false);
        } catch (e) {
          decodedText = null;
        }
        try { fileScanner.clear(); } catch (e) {}
      }

      App.showLoading(false);

      if (decodedText) {
        this.onQrDetected(decodedText);
      } else {
        App.toast('Barcode QR tidak terdeteksi pada gambar tersebut. Pastikan gambar jelas & tidak terpotong.', 'warning');
      }
    } catch (err) {
      App.showLoading(false);
      App.toast('Gagal membaca file gambar QR.', 'danger');
    } finally {
      event.target.value = '';
    }
  },

  // -------------------------------------------------------------
  // PARSING & PENANGANAN BARCODE YANG BERHASIL TER-SCAN
  // -------------------------------------------------------------
  parseQrPayload(rawText) {
    const text = String(rawText || '').trim();
    const defaultRef = `QRIS-${Date.now().toString().slice(-6)}`;

    // 1. Format JSON (QR Nusantara Bank)
    if (text.startsWith('{')) {
      try {
        const obj = JSON.parse(text);
        return {
          merchant: obj.merchantName || obj.name || obj.payerName || 'Merchant QRIS Nusantara',
          ref: obj.ref || obj.account || obj.cif || defaultRef,
          raw: obj.account ? `Rek: ${obj.account}` : (obj.ref || text)
        };
      } catch (e) {}
    }

    // 2. Format EMVCo QRIS Indonesia (Tag 59 = Merchant Name)
    if (text.startsWith('000201')) {
      const emvName = this.extractEmvTag(text, '59');
      const emvCity = this.extractEmvTag(text, '60');
      return {
        merchant: emvName ? (emvCity ? `${emvName} (${emvCity})` : emvName) : 'Merchant QRIS Resmi',
        ref: defaultRef,
        raw: `EMV QRIS (${text.slice(0, 22)}...)`
      };
    }

    // 3. Teks / URL umum
    return {
      merchant: text.length > 48 ? text.slice(0, 48) + '...' : text,
      ref: defaultRef,
      raw: text
    };
  },

  extractEmvTag(emv, targetTag) {
    try {
      let i = 0;
      while (i + 4 <= emv.length) {
        const tag = emv.slice(i, i + 2);
        const len = parseInt(emv.slice(i + 2, i + 4), 10);
        if (isNaN(len) || i + 4 + len > emv.length) break;
        const val = emv.slice(i + 4, i + 4 + len);
        if (tag === targetTag) return val;
        i += 4 + len;
      }
    } catch (e) {}
    return null;
  },

  async onQrDetected(rawText) {
    const parsed = this.parseQrPayload(rawText);
    this.scannedMerchant = parsed;

    await this.stopCamera();

    const waitSection = document.getElementById('qris-waiting-section');
    const formSection = document.getElementById('qris-pay-form-section');
    const elMerchantDisplay = document.getElementById('qris-scanned-merchant-display');
    const elRawDisplay = document.getElementById('qris-scanned-raw-display');
    const elMerchantInput = document.getElementById('qris-input-merchant');
    const elRefInput = document.getElementById('qris-input-ref');
    const elAmountInput = document.getElementById('qris-input-amount');
    const elNotesInput = document.getElementById('qris-input-notes');

    if (waitSection) waitSection.style.display = 'none';
    if (formSection) formSection.style.display = 'block';
    if (elMerchantDisplay) elMerchantDisplay.innerText = parsed.merchant;
    if (elRawDisplay) elRawDisplay.innerText = `Ref: ${parsed.ref} • ${parsed.raw}`;
    if (elMerchantInput) elMerchantInput.value = parsed.merchant;
    if (elRefInput) elRefInput.value = parsed.ref;
    if (elAmountInput) {
      elAmountInput.value = '';
      setTimeout(() => elAmountInput.focus(), 100);
    }
    if (elNotesInput) elNotesInput.value = `Pembayaran QRIS ${parsed.merchant}`;

    if (window.lucide) lucide.createIcons();
    App.toast(`Barcode "${parsed.merchant}" terbaca! Silakan masukkan nominal yang ingin dibayar.`, 'success');
  },

  setQuickAmount(amount) {
    const elAmount = document.getElementById('qris-input-amount');
    if (elAmount) {
      elAmount.value = amount;
      elAmount.focus();
    }
  },

  resetScan() {
    this.scannedMerchant = null;
    this.isHandlingScan = false;
    const waitSection = document.getElementById('qris-waiting-section');
    const formSection = document.getElementById('qris-pay-form-section');
    if (waitSection) waitSection.style.display = 'block';
    if (formSection) formSection.style.display = 'none';
    this.startCameraAuto();
  },

  // -------------------------------------------------------------
  // EKSEKUSI PEMBAYARAN QRIS
  // -------------------------------------------------------------
  async executeQrisPay(e) {
    e.preventDefault();
    if (!this.scannedMerchant) {
      App.toast('Silakan scan barcode QRIS terlebih dahulu!', 'warning');
      return;
    }

    const srcAcc = document.getElementById('qris-input-account').value;
    const merchant = document.getElementById('qris-input-merchant').value.trim();
    const amount = parseFloat(document.getElementById('qris-input-amount').value);
    const refNo = document.getElementById('qris-input-ref').value.trim();
    const notes = document.getElementById('qris-input-notes').value.trim();

    if (!merchant || isNaN(amount) || amount < 1000) {
      App.toast('Masukkan nominal pembayaran minimal Rp 1.000.', 'warning');
      return;
    }

    const acc = (this.currentDb.accounts || []).find(a => a.accountNumber === srcAcc);
    if (!acc) {
      App.toast('Anda belum memiliki rekening. Silakan buat akun terlebih dahulu untuk membayar QRIS.', 'info');
      App.showRegisterModal();
      return;
    }
    if (acc.balance < amount) {
      App.toast('Saldo rekening Anda tidak mencukupi untuk pembayaran ini.', 'danger');
      return;
    }

    App.showLoading(true);
    try {
      const desc = notes ? `${notes} [${refNo}]` : `Pembayaran QRIS: ${merchant} [${refNo}]`;
      const res = await BankApi.transfer({
        fromAccount: srcAcc,
        toAccount: 'QRIS-MERCHANT',
        amount: amount,
        category: 'Pembayaran QRIS',
        description: desc
      });
      App.showLoading(false);

      if (res && res.success) {
        await this.stopCamera();
        this.scannedMerchant = null;
        App.toast(`Pembayaran QRIS ke ${merchant} sebesar ${App.formatRupiah(amount)} Berhasil!`, 'success');

        App.showModal('Struk Pembayaran QRIS', `
          <div style="text-align: center; margin-bottom: 20px;">
            <div style="width: 58px; height: 58px; border-radius: 50%; background: #ecfdf5; color: #10b981; display: flex; align-items: center; justify-content: center; font-size: 1.8rem; margin: 0 auto 12px auto; box-shadow: 0 4px 14px rgba(16, 185, 129, 0.25);">
              <i data-lucide="check-circle-2"></i>
            </div>
            <h3 style="color: var(--nusa-navy-900); font-weight: 800; font-size: 1.3rem;">Transaksi Berhasil!</h3>
            <p style="font-size: 0.8rem; color: #64748b;">Pembayaran QRIS telah dibukukan secara real-time</p>
          </div>

          <div style="background: #f8fafc; border-radius: 14px; padding: 18px; border: 1px solid var(--nusa-border); margin-bottom: 18px; font-size: 0.82rem;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
              <span style="color: #64748b;">Merchant:</span>
              <strong style="color: var(--nusa-navy-900); font-size: 0.95rem;">${merchant}</strong>
            </div>
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px; align-items: center;">
              <span style="color: #64748b;">Nominal:</span>
              <strong style="color: #10b981; font-size: 1.15rem;">${App.formatRupiah(amount)}</strong>
            </div>
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
              <span style="color: #64748b;">Sumber Dana:</span>
              <span>${srcAcc}</span>
            </div>
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
              <span style="color: #64748b;">No. Referensi:</span>
              <span style="font-family: monospace; font-weight: 700;">${res.referenceNo || refNo}</span>
            </div>
            <div style="display: flex; justify-content: space-between;">
              <span style="color: #64748b;">Waktu:</span>
              <span>${new Date().toLocaleString('id-ID')}</span>
            </div>
          </div>

          <div class="modal-footer" style="margin: 20px -24px -24px -24px;">
            <button class="btn-nusa btn-nusa-outline" onclick="App.closeModal(); App.navigateTo('RIWAYAT');">Lihat Mutasi</button>
            <button class="btn-nusa btn-nusa-primary" onclick="App.closeModal(); App.navigateTo('OVERVIEW');">Kembali ke Beranda</button>
          </div>
        `);
        if (window.lucide) lucide.createIcons();

        await App.loadState();
      } else {
        App.toast((res && res.message) || 'Pembayaran gagal diproses.', 'danger');
      }
    } catch (err) {
      App.showLoading(false);
      console.error('Error QRIS pay:', err);
      App.toast('Terjadi kendala saat memproses QRIS.', 'danger');
    }
  },

  // -------------------------------------------------------------
  // RENDER BARCODE QRIS NASABAH
  // -------------------------------------------------------------
  renderMyQrisBarcode() {
    const area = document.getElementById('my-qris-display-area');
    if (!area) return;

    area.innerHTML = '';
    const user = (this.currentDb && this.currentDb.currentUser) || {};
    const acc = (this.currentDb && this.currentDb.accounts && this.currentDb.accounts[0]) || {};

    const data = JSON.stringify({
      bank: 'NUSANTARA_BANK',
      cif: user.cif || 'CIF-NUSA',
      name: user.name || 'Nasabah',
      account: acc.accountNumber || '108-09-000000-1',
      date: Date.now()
    });

    if (window.QRCode) {
      try {
        new QRCode(area, {
          text: data,
          width: 180,
          height: 180,
          colorDark: '#061426',
          colorLight: '#ffffff',
          correctLevel: QRCode.CorrectLevel.M
        });
        return;
      } catch (e) {}
    }

    // Fallback SVG QRIS
    area.innerHTML = `
      <svg width="180" height="180" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" style="border-radius: 8px;">
        <rect width="100" height="100" fill="#ffffff"/>
        <rect x="5" y="5" width="26" height="26" rx="4" fill="#061426"/>
        <rect x="9" y="9" width="18" height="18" rx="2" fill="#ffffff"/>
        <rect x="13" y="13" width="10" height="10" rx="1" fill="#061426"/>
        <rect x="69" y="5" width="26" height="26" rx="4" fill="#061426"/>
        <rect x="73" y="9" width="18" height="18" rx="2" fill="#ffffff"/>
        <rect x="77" y="13" width="10" height="10" rx="1" fill="#061426"/>
        <rect x="5" y="69" width="26" height="26" rx="4" fill="#061426"/>
        <rect x="9" y="73" width="18" height="18" rx="2" fill="#ffffff"/>
        <rect x="13" y="77" width="10" height="10" rx="1" fill="#061426"/>
        <rect x="36" y="8" width="8" height="8" fill="#061426"/>
        <rect x="48" y="12" width="6" height="14" fill="#061426"/>
        <rect x="36" y="36" width="28" height="28" rx="4" fill="#f97316"/>
        <circle cx="50" cy="50" r="8" fill="#061426"/>
        <rect x="69" y="36" width="8" height="14" fill="#061426"/>
        <rect x="36" y="69" width="12" height="8" fill="#061426"/>
        <rect x="52" y="69" width="8" height="14" fill="#061426"/>
        <rect x="66" y="69" width="26" height="8" fill="#061426"/>
        <rect x="36" y="82" width="18" height="10" fill="#061426"/>
      </svg>
    `;
  },

  copyMyQrisInfo() {
    const acc = (this.currentDb && this.currentDb.accounts && this.currentDb.accounts[0]) || {};
    const user = (this.currentDb && this.currentDb.currentUser) || {};
    const text = `QRIS Nusantara Bank: ${user.name || 'Nasabah'}\nNo. Rek: ${acc.accountNumber || '-'}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      App.toast('Data rekening QRIS disalin!', 'success');
    }
  }
};

window.PembayaranModule = PembayaranModule;
