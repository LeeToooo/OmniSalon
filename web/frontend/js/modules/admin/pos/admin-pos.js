(function (window) {
  'use strict';

  if (!window.AdminWeb) window.AdminWeb = {};

  // Cấu hình thông tin thanh toán VietQR chuyển khoản ngân hàng tập trung
  const VIETQR_CONFIG = Object.freeze({
    bin: '970422',
    bankName: 'MB BANK (Quân Đội)',
    accountNo: '0925898974',
    accountName: 'DO DINH DO',
    napasText: 'VIETQR 24/7 CHUYỂN NHANH NAPAS'
  });

  window.AdminWeb.VIETQR_CONFIG = VIETQR_CONFIG;

  Object.assign(window.AdminWeb, {
    _buildVietQrUrl(amount, memo) {
      const cleanAmount = encodeURIComponent(Number(amount) || 0);
      const cleanMemo = encodeURIComponent(String(memo || '').trim());
      const cleanAccountName = encodeURIComponent(VIETQR_CONFIG.accountName);
      return `https://api.vietqr.io/image/${VIETQR_CONFIG.bin}-${VIETQR_CONFIG.accountNo}-compact.jpg?amount=${cleanAmount}&addInfo=${cleanMemo}&accountName=${cleanAccountName}`;
    },

    renderPosTab(user, services, combos, products, branches, stylists, branchMap = null) {
      const bMap = branchMap || new Map(branches.map(b => [b.id, b]));
      const pos = this.posState;

      // Đặt mặc định branchId và stylistId nếu chưa có
      if ((this.isBranchManager(user) || this.isCashier(user)) && user?.branchId && user.branchId !== 'ALL') {
        pos.branchId = user.branchId;
      } else if (!pos.branchId && branches.length > 0) {
        pos.branchId = branches[0].id;
      }

      let branchStylists = (window.store && typeof window.store.getStylists === 'function')
        ? window.store.getStylists(pos.branchId)
        : [];
      if (!branchStylists || branchStylists.length === 0) {
        branchStylists = stylists.filter(s => (s.branchId === pos.branchId || s.MaChiNhanh === pos.branchId));
      }
      if (!branchStylists || branchStylists.length === 0) {
        branchStylists = stylists.filter(s => s.role !== 'Thu ngân' && s.ChucVu !== 'Thu ngân');
      }
      if (!pos.selectedStylistId || !branchStylists.some(s => s.id === pos.selectedStylistId)) {
        pos.selectedStylistId = branchStylists[0]?.id || (stylists[0]?.id || '');
      }

      // Lấy danh sách dịch vụ và sản phẩm theo bộ lọc
      const allOfferings = this._getPosOfferings(pos.activeCategory || 'all', pos.searchQuery || '');

      // Tính toán tổng tiền hóa đơn
      const summary = this._calculatePosSummary(pos);
      pos.discountAmount = summary.discountAmount;

      // Danh sách lịch hẹn tại chi nhánh để nạp thanh toán nhanh
      const allBranchBookings = (window.store && typeof window.store.getBookings === 'function')
        ? window.store.getBookings(pos.branchId)
        : (window.store?.state?.bookings || []).filter(b => (b.branchId === pos.branchId || b.MaChiNhanh === pos.branchId));

      const validBookings = (allBranchBookings || []).filter(b => {
        const st = (b.status || b.TrangThai || '').toLowerCase();
        return !st.includes('hủy') && st !== 'cancelled';
      }).sort((a, b) => {
        const priority = st => {
          const s = (st || '').toLowerCase();
          if (s.includes('in_progress') || s.includes('đang')) return 1;
          if (s.includes('waiting') || s.includes('chờ')) return 2;
          if (s.includes('confirmed') || s.includes('xác nhận')) return 3;
          if (s.includes('completed') || s.includes('hoàn thành')) return 4;
          return 5;
        };
        return priority(a.status || a.TrangThai) - priority(b.status || b.TrangThai);
      });

      const selectedBooking = pos.selectedBookingId
        ? ((allBranchBookings || []).find(b => b.id === pos.selectedBookingId || b.bookingCode === pos.selectedBookingId) ||
          (window.store?.state?.bookings || []).find(b => b.id === pos.selectedBookingId || b.bookingCode === pos.selectedBookingId))
        : null;

      return `
        <div class="pos-cashier-grid">
          <!-- CỘT TRÁI: PICKER DỊCH VỤ & SẢN PHẨM SÁP -->
          <div class="pos-panel pos-catalog-panel">
            <div class="pos-panel-header">
              <div>
                <h3 style="font-size: 16px; font-weight: 800; color: var(--text-primary); margin: 0;">Danh Mục Dịch Vụ & Sản Phẩm Sáp</h3>
                <p style="font-size: 12px; color: var(--text-secondary); margin-top: 2px;">Nhấp vào thẻ để đưa vào hóa đơn quầy thu ngân</p>
              </div>
              <input type="text" id="posCatalogSearchInput" class="table-search-input" placeholder="Tìm dịch vụ / sáp..." 
                     value="${this.escapeHtml(pos.searchQuery || '')}" 
                     oninput="AdminWeb.handlePosSearch(this.value)">
            </div>

            <!-- Filter Pills -->
            <div style="display: flex; gap: 6px; margin-bottom: 14px; flex-wrap: wrap;">
              <button type="button" class="admin-tab-btn pos-cat-btn ${pos.activeCategory === 'all' || !pos.activeCategory ? 'active' : ''}" data-cat="all"
                      style="padding: 4px 10px; font-size: 11px;" onclick="AdminWeb.setPosCategory('all')">Tất Cả</button>
              <button type="button" class="admin-tab-btn pos-cat-btn ${pos.activeCategory === 'services' ? 'active' : ''}" data-cat="services"
                      style="padding: 4px 10px; font-size: 11px;" onclick="AdminWeb.setPosCategory('services')">Dịch Vụ Cắt</button>
              <button type="button" class="admin-tab-btn pos-cat-btn ${pos.activeCategory === 'combos' ? 'active' : ''}" data-cat="combos"
                      style="padding: 4px 10px; font-size: 11px;" onclick="AdminWeb.setPosCategory('combos')">Gói Combo VIP</button>
              <button type="button" class="admin-tab-btn pos-cat-btn ${pos.activeCategory === 'products' ? 'active' : ''}" data-cat="products"
                      style="padding: 4px 10px; font-size: 11px;" onclick="AdminWeb.setPosCategory('products')">Sáp & Mỹ Phẩm</button>
            </div>

            <!-- Grid Items (Targeted DOM update không làm mất focus input tìm kiếm) -->
            <div class="pos-catalog-grid" id="posCatalogGrid">
              ${this._renderPosCatalogItems(allOfferings)}
            </div>
          </div>

          <!-- CỘT PHẢI: HÓA ĐƠN QUẦY POS & THANH TOÁN -->
          <div class="pos-panel pos-receipt-panel">
            <div class="pos-panel-header">
              <div>
                <div class="badge-terracotta" style="font-size: 10px;">QUẦY THU NGÂN TẠI CHỖ</div>
                <h3 style="font-size: 17px; font-weight: 900; color: var(--text-primary); margin-top: 4px;">HÓA ĐƠN POS TẠM TÍNH</h3>
              </div>
              <button type="button" class="pill-btn-outline" style="font-size: 11px; padding: 4px 8px; color: #b91c1c; border-color: #fca5a5;" onclick="AdminWeb.resetPosBill()">
                Làm Mới Bill
              </button>
            </div>

            <!-- Khối chọn nạp từ Lịch Hẹn đã đặt -->
            ${selectedBooking ? `
              <div style="background: rgba(16, 185, 129, 0.12); border: 1.5px solid #10b981; border-radius: 10px; padding: 10px 12px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center; gap: 8px;">
                <div style="min-width: 0;">
                  <div style="font-size: 11px; font-weight: 800; color: #10b981; text-transform: uppercase; display: flex; align-items: center; gap: 6px;">
                    <span style="display:inline-block; width:8px; height:8px; background:#10b981; border-radius:50%;"></span>
                    Đang liên kết Lịch Hẹn: #${this.escapeHtml(selectedBooking.bookingCode || selectedBooking.id)}
                  </div>
                  <div style="font-size: 13.5px; font-weight: 800; color: var(--text-primary); margin-top: 2px;">
                    ${this.escapeHtml(selectedBooking.customerName)} • ${this.escapeHtml(selectedBooking.customerPhone)}
                  </div>
                  <div style="font-size: 11.5px; color: var(--text-secondary); margin-top: 1px;">
                    Giờ hẹn: <strong>${this.escapeHtml(selectedBooking.timeSlot || 'Hôm nay')}</strong> • Barber: <strong>${this.escapeHtml(selectedBooking.stylistName || 'Đã xếp')}</strong>
                  </div>
                </div>
                <button type="button" class="pill-btn-outline" style="font-size: 11px; padding: 4px 8px; color: #ef4444; border-color: #fca5a5; white-space: nowrap; flex-shrink: 0;" 
                        onclick="AdminWeb.clearPosBookingSelection()" title="Bỏ liên kết lịch hẹn này và chuyển sang khách vãng lai">
                  ✕ Bỏ chọn
                </button>
              </div>
            ` : `
              <div style="margin-bottom: 12px; background: rgba(245, 158, 11, 0.08); border: 1.5px dashed #f59e0b; border-radius: 10px; padding: 8px 10px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 5px;">
                  <label class="sub-label" style="color: #f59e0b; font-weight: 800; margin: 0; font-size: 11.5px;">
                    📅 Nạp Từ Lịch Hẹn Đã Đặt:
                  </label>
                  <span style="font-size: 11px; color: var(--text-secondary); font-weight: 700;">
                    ${validBookings.length} lịch tại cơ sở
                  </span>
                </div>
                <select class="form-control-custom" style="font-size: 12px; padding: 6px 8px; border-color: #f59e0b; font-weight: 600; cursor: pointer;" 
                        onchange="AdminWeb.selectBookingForPos(this.value)">
                  <option value="">-- Chọn lịch hẹn để nạp bill nhanh (hoặc nhập khách vãng lai) --</option>
                  ${validBookings.map(b => {
        const st = (b.status || b.TrangThai || '');
        const isProg = st.toLowerCase().includes('in_progress') || st.toLowerCase().includes('đang');
        const tag = isProg ? ' [⚡ Đang cắt]' : '';
        return `<option value="${b.id}">[${this.escapeHtml(b.bookingCode || b.id)}] ${this.escapeHtml(b.timeSlot || '')} - ${this.escapeHtml(b.customerName)} (${this.escapeHtml(b.customerPhone)})${tag} - ${SalonUtils.formatCurrency(b.totalPrice)}</option>`;
      }).join('')}
                </select>
              </div>
            `}

            <!-- Chi nhánh & Barber phục vụ -->
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 12px;">
              <div>
                <label class="sub-label">Cơ Sở Phục Vụ:</label>
                ${(this.isBranchManager(user) || this.isCashier(user)) ? `
                  <div style="font-size: 12px; font-weight: 800; color: var(--text-primary, #333); padding: 6px 8px; background: var(--surface-elevated, #f4f4f7); border: 1px solid var(--border-color, rgba(255,255,255,0.1)); border-radius: 6px;">
                    ${this.escapeHtml(this._getBranchShortName((user?.branchId && user.branchId !== 'ALL') ? user.branchId : (pos.branchId || 'CN01'), bMap))}
                  </div>
                ` : `
                  <select class="form-control-custom" style="font-size: 12px; padding: 6px 8px;" 
                          onchange="AdminWeb.posState.branchId = this.value; AdminWeb.refreshPosView();">
                    ${branches.map(b => `<option value="${b.id}" ${b.id === pos.branchId ? 'selected' : ''}>${this.escapeHtml(this._getBranchShortName(b))}</option>`).join('')}
                  </select>
                `}
              </div>
              <div>
                <label class="sub-label">Barber Phục Vụ:</label>
                <select class="form-control-custom" style="font-size: 12px; padding: 6px 8px;" onchange="AdminWeb.posState.selectedStylistId = this.value">
                  ${branchStylists.map(s => `<option value="${s.id}" ${s.id === pos.selectedStylistId ? 'selected' : ''}>${this.escapeHtml(s.name)} (${this.escapeHtml(s.role)})</option>`).join('')}
                </select>
              </div>
            </div>

            <!-- Khách hàng -->
            <div style="display: grid; grid-template-columns: 1.2fr 1fr; gap: 8px; margin-bottom: 12px;">
              <div>
                <label class="sub-label">Tên Khách Hàng:</label>
                <input type="text" class="form-control-custom" style="font-size: 12px; padding: 6px 8px;" 
                       value="${this.escapeHtml(pos.customerName)}" oninput="AdminWeb.posState.customerName = this.value">
              </div>
              <div>
                <label class="sub-label">Số Điện Thoại:</label>
                <input type="tel" class="form-control-custom" style="font-size: 12px; padding: 6px 8px;" 
                       value="${this.escapeHtml(pos.customerPhone)}" oninput="AdminWeb.posState.customerPhone = this.value">
              </div>
            </div>

            <!-- Chi tiết bill -->
            <div style="font-size: 12px; font-weight: 800; color: var(--text-secondary); text-transform: uppercase; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: center;">
              <span>Danh Sách Dịch Vụ &amp; Sản Phẩm Trong Bill (${pos.billServices.length + pos.billProducts.length}):</span>
              <span style="background: rgba(245, 158, 11, 0.15); color: #f59e0b; padding: 2px 8px; border-radius: 9999px; font-size: 11px; font-weight: 700;">${pos.billServices.length + pos.billProducts.length} mục</span>
            </div>
            <div class="pos-bill-list" style="min-height: 220px; max-height: 380px; overflow-y: auto; padding: 10px; margin-bottom: 14px;">
              ${pos.billServices.length === 0 && pos.billProducts.length === 0 ? `
                <div style="text-align: center; padding: 32px 16px; color: var(--text-secondary); font-size: 12.5px; line-height: 1.6;">
                  <div style="font-size: 24px; margin-bottom: 6px; opacity: 0.6;">🧾</div>
                  Chưa có dịch vụ hoặc sản phẩm nào trong bill.<br>Vui lòng nhấp chọn từ danh mục bên trái!
                </div>
              ` : ''}

              <!-- Dịch vụ cắt -->
              ${pos.billServices.map((s, idx) => `
                <div class="pos-bill-row" style="display: flex; justify-content: space-between; align-items: center; padding: 10px 12px; gap: 10px;">
                  <div style="flex: 1; min-width: 0;">
                    <strong style="color: var(--text-primary); font-size: 13.5px; display: block; line-height: 1.35; margin-bottom: 3px; word-break: break-word;">${this.escapeHtml(s.name)}</strong>
                    <div style="font-size: 11.5px; color: var(--text-secondary); display: flex; align-items: center; gap: 4px;">
                      <span style="opacity: 0.85;">Thời lượng:</span>
                      <span style="color: var(--brand-accent, #F59E0B); font-weight: 700;">${parseInt(String(s.duration || 45).replace(/\s*phút/gi, ''), 10) || 45} phút</span>
                    </div>
                  </div>
                  <div style="display: flex; gap: 8px; align-items: center; flex-shrink: 0;">
                    <strong style="color: var(--brand-accent, #F59E0B); font-size: 13.5px;">${SalonUtils.formatCurrency(s.price)}</strong>
                    <button type="button" style="color: #ef4444; border:none; background:none; cursor:pointer; font-weight:800; font-size: 15px; padding: 2px 6px;" title="Xóa" onclick="AdminWeb.removePosService(${idx})">✕</button>
                  </div>
                </div>
              `).join('')}

              <!-- Sản phẩm retail -->
              ${pos.billProducts.map(p => `
                <div class="pos-bill-row" style="display: flex; justify-content: space-between; align-items: center; padding: 10px 12px; gap: 10px;">
                  <div style="flex: 1; min-width: 0;">
                    <strong style="color: var(--text-primary); font-size: 13.5px; display: block; line-height: 1.35; margin-bottom: 3px; word-break: break-word;">${this.escapeHtml(p.name)}</strong>
                    <div style="font-size: 11.5px; color: var(--text-secondary);">${SalonUtils.formatCurrency(p.price)} / hộp</div>
                  </div>
                  <div style="display: flex; gap: 6px; align-items: center; flex-shrink: 0;">
                    <button type="button" class="qty-btn" style="width:22px; height:22px; font-size:11px; font-weight:700;" onclick="AdminWeb.changePosProductQty('${p.id}', ${p.qty - 1})">-</button>
                    <span style="font-weight: 800; font-size: 12px; min-width: 18px; text-align: center; color: var(--text-primary);">${p.qty}</span>
                    <button type="button" class="qty-btn" style="width:22px; height:22px; font-size:11px; font-weight:700;" onclick="AdminWeb.changePosProductQty('${p.id}', ${p.qty + 1})">+</button>
                    <strong style="color: var(--brand-accent, #F59E0B); margin-left: 4px; font-size: 13.5px;">${SalonUtils.formatCurrency(p.price * p.qty)}</strong>
                    <button type="button" style="color: #ef4444; border:none; background:none; cursor:pointer; font-weight:800; font-size: 15px; padding: 2px 6px; margin-left: 2px;" title="Xóa" onclick="AdminWeb.changePosProductQty('${p.id}', 0)">✕</button>
                  </div>
                </div>
              `).join('')}
            </div>

            <!-- Mã Giảm Giá Voucher -->
            <div style="display: flex; gap: 6px; margin-bottom: 12px;">
              <input type="text" id="adminPosVoucherInput" class="form-control-custom" placeholder="Mã ưu đãi (VD: KM2026)" 
                     style="font-size: 12px; padding: 6px 10px; text-transform: uppercase;" value="${this.escapeHtml(pos.voucherCode)}">
              <button type="button" class="btn-submit-terracotta" style="padding: 6px 14px; font-size: 11px; white-space: nowrap;" onclick="AdminWeb.applyPosVoucher()">
                Áp Mã
              </button>
            </div>

            <!-- Bảng Tổng Kết Thanh Toán (Từ summary tập trung) -->
            <div class="pos-summary-table">
              <div class="pos-summary-row">
                <span>Tổng tiền dịch vụ:</span>
                <span>${SalonUtils.formatCurrency(summary.servicesTotal)}</span>
              </div>
              <div class="pos-summary-row">
                <span>Tổng tiền sản phẩm:</span>
                <span>${SalonUtils.formatCurrency(summary.productsTotal)}</span>
              </div>
              ${summary.discountAmount > 0 ? `
                <div class="pos-summary-row" style="color: #10b981; font-weight: 700;">
                  <span>Giảm giá Voucher [${this.escapeHtml(pos.voucherCode)}]:</span>
                  <span>-${SalonUtils.formatCurrency(summary.discountAmount)}</span>
                </div>
              ` : ''}
              <div class="pos-summary-row total-row">
                <span>KHÁCH CẦN THANH TOÁN:</span>
                <span>${SalonUtils.formatCurrency(summary.finalTotal)}</span>
              </div>
            </div>

            <!-- Phương Thức Thu Tiền -->
            <div style="margin-bottom: 14px;">
              <div style="font-size: 11px; font-weight: 800; color: var(--text-secondary); text-transform: uppercase; margin-bottom: 6px;">Phương Thức Thu Tiền:</div>
              <div style="display: flex; gap: 8px;">
                <button type="button" 
                        class="pos-pay-btn ${pos.paymentMethod === 'VietQR' ? 'active' : ''}"
                        onclick="AdminWeb.posState.paymentMethod = 'VietQR'; AdminWeb.refreshPosView();">
                  Quét Mã VietQR
                </button>
                <button type="button" 
                        class="pos-pay-btn ${pos.paymentMethod === 'Cash' ? 'active' : ''}"
                        onclick="AdminWeb.posState.paymentMethod = 'Cash'; AdminWeb.refreshPosView();">
                  Tiền Mặt Tại Quầy
                </button>
              </div>

              ${pos.paymentMethod === 'VietQR' && summary.finalTotal > 0 ? `
                <!-- Khối Preview VietQR Thu Nhỏ Cho Khách Quét Tại Quầy -->
                <div class="pos-qr-preview-card" style="margin-top: 10px; padding: 12px; background: var(--surface-card, #ffffff); border: 1px solid var(--border-color, #e2e8f0); border-radius: 10px; text-align: center; box-shadow: 0 2px 8px rgba(0,0,0,0.05);">
                  <div style="display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px; border-radius: 4px; background: rgba(2, 132, 199, 0.12); color: #0284c7; font-size: 11px; font-weight: 800; text-transform: uppercase; margin-bottom: 8px;">
                    <span>📱</span> Khách quét mã VietQR để thanh toán
                  </div>
                  <div style="background: #ffffff; padding: 10px; border-radius: 8px; display: inline-block; border: 1px solid #e2e8f0; margin-bottom: 8px; box-shadow: 0 2px 6px rgba(0,0,0,0.06);">
                    <img src="${this._buildVietQrUrl(summary.finalTotal, 'THANHTOAN POS' + (pos.customerPhone ? (' ' + pos.customerPhone.slice(-4)) : ''))}" 
                         alt="Mã VietQR POS" 
                         style="width: 160px; height: 160px; border-radius: 6px; margin: 0 auto; display: block; object-fit: contain;">
                    <div style="font-size: 9.5px; font-weight: 700; color: #0369a1; margin-top: 4px; letter-spacing: 0.3px;">${VIETQR_CONFIG.napasText}</div>
                  </div>
                  <div class="pos-qr-preview-info" style="background: var(--surface-elevated, #f8fafc); border: 1px solid var(--border-color, #e2e8f0); border-radius: 8px; padding: 8px 10px; text-align: left; font-size: 11.5px; line-height: 1.5; color: var(--text-primary);">
                    <div style="display: flex; justify-content: space-between;"><span style="color: var(--text-secondary);">Ngân hàng:</span><strong>${VIETQR_CONFIG.bankName}</strong></div>
                    <div style="display: flex; justify-content: space-between;"><span style="color: var(--text-secondary);">Số TK:</span><strong class="pos-qr-val-blue" style="color: #0284c7;">${VIETQR_CONFIG.accountNo}</strong></div>
                    <div style="display: flex; justify-content: space-between;"><span style="color: var(--text-secondary);">Chủ TK:</span><strong>${VIETQR_CONFIG.accountName}</strong></div>
                    <div style="display: flex; justify-content: space-between;"><span style="color: var(--text-secondary);">Số tiền:</span><strong class="pos-qr-val-accent" style="color: var(--brand-accent, #C59B27); font-size: 13px;">${SalonUtils.formatCurrency(summary.finalTotal)}</strong></div>
                    <div style="display: flex; justify-content: space-between;"><span style="color: var(--text-secondary);">Nội dung CK:</span><strong class="pos-qr-val-gold" style="color: #b48312;">THANHTOAN POS${pos.customerPhone ? ' ' + this.escapeHtml(pos.customerPhone.slice(-4)) : ''}</strong></div>
                  </div>
                  <div style="font-size: 11px; color: #0284c7; margin-top: 8px; font-weight: 600;">
                    💡 Khách chuyển khoản xong, Thu ngân bấm nút bên dưới để xuất hóa đơn
                  </div>
                </div>
              ` : ''}
            </div>

            <!-- Nút Thanh Toán -->
            <button type="button" class="btn-submit-terracotta" style="width: 100%; padding: 12px; font-size: 14px; font-weight: 900;" 
                    onclick="AdminWeb.checkoutPosBill()">
              Thanh Toán & Xuất Hóa Đơn (${SalonUtils.formatCurrency(summary.finalTotal)})
            </button>
          </div>
        </div>
      `;
    },

    addPosService(serviceId) {
      const srv = window.store.getServiceById(serviceId) || window.store.getComboById(serviceId);
      if (!srv) return;
      this.posState.billServices.push({
        id: srv.id,
        name: srv.name,
        price: Number(srv.price),
        duration: srv.duration || 45
      });
      if (window.UICommon) window.UICommon.showToast(`Đã thêm [${srv.name}] vào bill!`);
      this.refreshPosView();
    },

    addPosProduct(productId) {
      const prod = window.store.getProductById(productId);
      if (!prod) return;
      const existing = this.posState.billProducts.find(p => p.id === productId);
      if (existing) {
        existing.qty += 1;
      } else {
        this.posState.billProducts.push({
          id: prod.id,
          name: prod.name,
          price: Number(prod.price),
          qty: 1,
          image: prod.image
        });
      }
      if (window.UICommon) window.UICommon.showToast(`Đã thêm sáp [${prod.name}] vào bill!`);
      this.refreshPosView();
    },

    changePosProductQty(productId, newQty) {
      if (newQty <= 0) {
        this.posState.billProducts = this.posState.billProducts.filter(p => p.id !== productId);
      } else {
        const it = this.posState.billProducts.find(p => p.id === productId);
        if (it) it.qty = newQty;
      }
      this.refreshPosView();
    },

    removePosService(index) {
      this.posState.billServices.splice(index, 1);
      this.refreshPosView();
    },

    applyPosVoucher(optionalCode = null) {
      const input = document.getElementById('adminPosVoucherInput');
      const code = (optionalCode || (input ? input.value : '')).trim().toUpperCase();
      if (!code) {
        if (window.UICommon) window.UICommon.showToast('Vui lòng nhập mã ưu đãi!', 'warning');
        return;
      }
      if (input && !input.value) {
        input.value = code;
      }
      const promos = window.store.getPromotions ? window.store.getPromotions() : [];
      // DRY: Validate against actual bill subtotal
      const currentSubtotal = this.posState.billServices.reduce((sum, s) => sum + Number(s.price || 0), 0) +
        this.posState.billProducts.reduce((sum, p) => sum + (Number(p.price || 0) * (p.qty || 1)), 0);

      const vRes = window.PricingService ? window.PricingService.processVoucherCode(code, currentSubtotal || 1000000, promos) : null;
      if (!vRes || !vRes.isValid) {
        if (window.UICommon) window.UICommon.showToast(vRes?.message || `Mã [${code}] không hợp lệ!`, 'error');
        return;
      }
      this.posState.voucherCode = code;
      if (window.UICommon) window.UICommon.showToast(`Đã áp dụng mã ưu đãi [${code}]!`);
      this.refreshPosView();
    },

    resetPosBill() {
      this.posState.selectedBookingId = null;
      this.posState.customerName = '';
      this.posState.customerPhone = '';
      this.posState.billServices = [];
      this.posState.billProducts = [];
      this.posState.voucherCode = '';
      this.posState.discountAmount = 0;
      this.refreshPosView();
    },

    clearPosBookingSelection() {
      this.posState.selectedBookingId = null;
      this.posState.customerName = '';
      this.posState.customerPhone = '';
      this.posState.billServices = [];
      this.refreshPosView();
      if (window.UICommon) window.UICommon.showToast('Đã bỏ chọn lịch hẹn, chuyển sang chế độ Khách Vãng Lai!', 'info');
    },

    selectBookingForPos(bookingId, shouldRefresh = true) {
      if (!bookingId) {
        this.clearPosBookingSelection();
        return;
      }

      const allBookings = (window.store && typeof window.store.getBookings === 'function')
        ? window.store.getBookings()
        : (window.store?.state?.bookings || []);
      const b = allBookings.find(x => x.id === bookingId || x.bookingCode === bookingId) ||
        (window.store && typeof window.store.getBookingByPhoneOrId === 'function' ? window.store.getBookingByPhoneOrId(bookingId) : null);

      if (!b) {
        if (window.UICommon) window.UICommon.showToast('Không tìm thấy thông tin lịch hẹn #' + bookingId, 'error');
        return;
      }

      const pos = this.posState;
      pos.selectedBookingId = b.id;
      pos.customerName = b.customerName || '';
      pos.customerPhone = b.customerPhone || '';
      if (b.branchId) pos.branchId = b.branchId;
      if (b.stylistId) pos.selectedStylistId = b.stylistId;

      // Nạp danh sách dịch vụ / combo từ lịch hẹn vào bill
      const allServices = (window.store && window.store.getServices ? window.store.getServices() : []) || [];
      const allCombos = (window.store && window.store.getCombos ? window.store.getCombos() : []) || [];
      const allOfferings = (window.store && window.store.getAllOfferings ? window.store.getAllOfferings() : []).concat(allServices).concat(allCombos);

      const findOffering = (idOrName) => {
        if (!idOrName) return null;
        const clean = String(idOrName).trim().toLowerCase();
        return allOfferings.find(item => (item.id && item.id.toLowerCase() === clean) ||
          (item.name && item.name.toLowerCase() === clean) ||
          (item.TenDichVu && item.TenDichVu.toLowerCase() === clean) ||
          (item.TenCombo && item.TenCombo.toLowerCase() === clean));
      };

      let loadedServices = [];
      if (Array.isArray(b.servicesList) && b.servicesList.length > 0) {
        b.servicesList.forEach(sItem => {
          const rawId = typeof sItem === 'object' ? (sItem.id || sItem.serviceId || sItem.comboId || sItem.name) : sItem;
          const matched = findOffering(rawId);
          if (matched) {
            loadedServices.push({
              id: matched.id,
              serviceId: matched.comboId ? null : matched.id,
              comboId: matched.comboId || null,
              name: matched.name || matched.TenDichVu || matched.TenCombo,
              price: Number(matched.price || (typeof sItem === 'object' ? sItem.price : 0) || 0),
              duration: matched.duration || 45
            });
          } else {
            const sName = typeof sItem === 'string' ? sItem : (sItem.name || sItem.TenDichVu || 'Dịch vụ');
            const sPrice = typeof sItem === 'object' && sItem.price ? Number(sItem.price) : (Number(b.totalPrice || 100000) / b.servicesList.length);
            loadedServices.push({
              id: (typeof sItem === 'object' && sItem.id) ? sItem.id : 'DV01',
              name: sName,
              price: Math.round(sPrice || 100000),
              duration: 45
            });
          }
        });
      } else if (Array.isArray(b.serviceIds) && b.serviceIds.length > 0) {
        b.serviceIds.forEach(sid => {
          const matched = findOffering(sid);
          if (matched) {
            loadedServices.push({
              id: matched.id,
              serviceId: matched.comboId ? null : matched.id,
              comboId: matched.comboId || null,
              name: matched.name || matched.TenDichVu || matched.TenCombo,
              price: Number(matched.price || 0),
              duration: matched.duration || 45
            });
          }
        });
      } else if (b.comboId) {
        const matched = findOffering(b.comboId);
        loadedServices.push({
          id: matched ? matched.id : b.comboId,
          comboId: b.comboId,
          name: matched ? (matched.name || matched.TenCombo) : (b.serviceName || 'Gói Combo VIP'),
          price: matched ? Number(matched.price || 0) : Number(b.totalPrice || 250000),
          duration: 60
        });
      } else if (b.serviceId) {
        const matched = findOffering(b.serviceId);
        loadedServices.push({
          id: matched ? matched.id : b.serviceId,
          serviceId: b.serviceId,
          name: matched ? (matched.name || matched.TenDichVu) : (b.serviceName || 'Dịch vụ làm tóc'),
          price: matched ? Number(matched.price || 0) : Number(b.totalPrice || 100000),
          duration: 45
        });
      } else if (b.serviceName) {
        const matched = findOffering(b.serviceName);
        loadedServices.push({
          id: matched ? matched.id : 'DV01',
          name: matched ? (matched.name || matched.TenDichVu) : b.serviceName,
          price: matched ? Number(matched.price || 0) : Number(b.totalPrice || 100000),
          duration: 45
        });
      }

      pos.billServices = loadedServices;

      if (shouldRefresh) {
        this.refreshPosView();
        if (window.UICommon) window.UICommon.showToast(`Đã nạp lịch hẹn #${b.bookingCode || b.id} của khách ${b.customerName} vào Quầy POS!`, 'success');
      }
    },

    loadBookingToPos(bookingId) {
      if (!bookingId) return;
      this.selectBookingForPos(bookingId, false);
      this.switchAdminSubTab('pos');
    },

    removePosVoucher() {
      this.posState.voucherCode = '';
      this.posState.discountAmount = 0;
      this.refreshPosView();
    },

    refreshPosView() {
      const content = document.getElementById('adminSubTabContent');
      if (content && this.adminSubTab === 'pos') {
        const input = document.getElementById('posCatalogSearchInput');
        const hadFocus = input && document.activeElement === input;
        const caret = input ? input.selectionStart : null;

        const user = this.getCurrentUser();
        const services = window.store.getServices();
        const combos = window.store.getCombos();
        const products = window.store.getProducts();
        const branches = window.store.getBranches();
        const stylists = window.store.getStylists();
        content.innerHTML = this.renderPosTab(user, services, combos, products, branches, stylists);

        if (hadFocus) {
          const newInput = document.getElementById('posCatalogSearchInput');
          if (newInput) {
            newInput.focus();
            if (caret !== null) {
              newInput.setSelectionRange(caret, caret);
            }
          }
        }
      }
    },

    _getPosOfferings(category = 'all', searchQuery = '') {
      const services = (window.store && typeof window.store.getServices === 'function') ? window.store.getServices() : [];
      const combos = (window.store && typeof window.store.getCombos === 'function') ? window.store.getCombos() : [];
      const products = (window.store && typeof window.store.getProducts === 'function') ? window.store.getProducts() : [];

      let list = [];
      if (category === 'all' || category === 'services') {
        services.forEach(s => list.push({ ...s, itemType: 'service' }));
      }
      if (category === 'all' || category === 'combos') {
        combos.forEach(c => list.push({ ...c, itemType: 'service' }));
      }
      if (category === 'all' || category === 'products') {
        products.forEach(p => list.push({ ...p, itemType: 'product' }));
      }

      if (searchQuery && searchQuery.trim()) {
        const norm = str => (str || '')
          .toString()
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/đ/g, 'd')
          .trim();
        const normQ = norm(searchQuery);
        list = list.filter(it => {
          const normName = norm(it.name || it.TenSanPham || it.TenDichVu);
          const normBrand = norm(it.brand || it.ThuongHieu || '');
          const normCode = norm(it.id || it.MaSanPham || it.MaDichVu || '');
          return normName.includes(normQ) || normBrand.includes(normQ) || normCode.includes(normQ);
        });
      }
      return list;
    },

    _renderPosCatalogItems(allOfferings) {
      if (!allOfferings || allOfferings.length === 0) {
        return `
          <div style="grid-column: 1 / -1; text-align: center; padding: 36px 16px; color: var(--text-secondary); background: var(--surface-elevated, rgba(0,0,0,0.03)); border-radius: 10px;">
            <p style="margin: 0; font-size: 13px;">Không tìm thấy dịch vụ hoặc sáp nào khớp với bộ lọc.</p>
          </div>
        `;
      }
      return allOfferings.map(item => `
        <div class="pos-item-card" onclick="${item.itemType === 'service' ? `AdminWeb.addPosService('${item.id}')` : `AdminWeb.addPosProduct('${item.id}')`}">
          <div>
            <img src="${SalonUtils.formatImageUrl(item.image || item.HinhAnh)}" 
                 class="pos-item-card-img" alt="${this.escapeHtml(item.name)}"
                 onerror="typeof SalonUtils !== 'undefined' && SalonUtils.handleImgError ? SalonUtils.handleImgError(this) : (this.onerror=null, this.src='/DataPicture/01_Sap_Vuot_Toc_Clay_Wax/Apestomen/Apestomen_Volcanic_Clay.jpg');">
            <div style="font-size: 11px; color: var(--brand-accent, #F59E0B); font-weight: 700;">${item.itemType === 'service' ? 'Dịch Vụ' : 'Sản Phẩm'}</div>
            <div style="font-size: 13px; font-weight: 800; color: var(--text-primary); line-height: 1.3; margin: 2px 0 4px; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; min-height: 34px;">${this.escapeHtml(item.name)}</div>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 10px; gap: 8px;">
            <strong style="font-size: 13px; color: var(--brand-accent, #F59E0B); font-weight: 800; white-space: nowrap !important; display: inline-block;">${SalonUtils.formatCurrency(item.price)}</strong>
            <button type="button" class="pos-item-add-btn">+ Thêm</button>
          </div>
        </div>
      `).join('');
    },

    handlePosSearch(value) {
      this.posState.searchQuery = value || '';
      const grid = document.getElementById('posCatalogGrid');
      if (grid) {
        const offerings = this._getPosOfferings(this.posState.activeCategory || 'all', this.posState.searchQuery);
        grid.innerHTML = this._renderPosCatalogItems(offerings);
      }
    },

    setPosCategory(cat) {
      this.posState.activeCategory = cat || 'all';
      const buttons = document.querySelectorAll('.pos-cat-btn');
      buttons.forEach(b => {
        if (b.dataset.cat === this.posState.activeCategory) b.classList.add('active');
        else b.classList.remove('active');
      });
      const grid = document.getElementById('posCatalogGrid');
      if (grid) {
        const offerings = this._getPosOfferings(this.posState.activeCategory, this.posState.searchQuery);
        grid.innerHTML = this._renderPosCatalogItems(offerings);
      }
    },

    async checkoutPosBill() {
      const pos = this.posState;
      if (pos.billServices.length === 0 && pos.billProducts.length === 0) {
        if (window.UICommon) window.UICommon.showToast('Hóa đơn chưa có dịch vụ hoặc sản phẩm nào!', 'warning');
        return;
      }

      try {
        const chosenStylist = (window.store && typeof window.store.getStylistById === 'function')
          ? window.store.getStylistById(pos.selectedStylistId)
          : null;
        const stylistName = chosenStylist ? chosenStylist.name : 'Master Barber Chuyên Nghiệp';

        const posOrder = await window.store.createPosOrder({
          bookingId: pos.selectedBookingId || null,
          branchId: pos.branchId,
          stylistId: pos.selectedStylistId || null,
          stylistName: stylistName,
          customerName: pos.customerName || 'Khách Cắt Quầy',
          customerPhone: pos.customerPhone || '0900000000',
          services: pos.billServices,
          items: pos.billProducts.map(p => ({ productId: p.id, name: p.name, price: p.price, qty: p.qty })),
          voucherCode: pos.voucherCode || null,
          paymentMethod: pos.paymentMethod === 'VietQR' ? 'VietQR_Transfer' : 'Cash_Counter'
        });

        this.resetPosBill();
        this.openPosReceiptModal(posOrder);
      } catch (err) {
        if (window.UICommon) window.UICommon.showToast(`${err.message || 'Lỗi xử lý hóa đơn POS'}`, 'error');
      }
    },

    openPosReceiptModal(order) {
      if (!order) return;
      const realCode = order.orderCode || order.id || 'POS';
      const orderTotal = Number(order.totalAmount) || 0;
      const isVietQR = order.paymentMethod === 'VietQR_Transfer' ||
        order.paymentMethod === 'VietQR' ||
        String(order.paymentMethod || '').toLowerCase().includes('qr') ||
        String(order.paymentMethod || '').toLowerCase().includes('vietqr');
      const vietQrUrl = this._buildVietQrUrl(orderTotal, 'THANHTOAN ' + realCode);
      const paymentDisplay = isVietQR ? 'Quét Mã VietQR (Chuyển khoản Napas)' : 'Tiền Mặt Tại Quầy';

      this._openModal(`
        <div class="booking-success-box" style="max-width: 500px; margin: 0 auto; text-align: center;">
          <div class="success-icon" style="background:#10b981; margin: 0 auto 12px;">✓</div>
          <h2 style="font-size: 22px; font-weight: 900; margin-bottom: 4px;">THANH TOÁN POS THÀNH CÔNG!</h2>
          <p style="color: var(--text-secondary, #666); font-size: 13px; margin-bottom: 16px;">
            Mã hóa đơn quầy: <strong style="color: var(--brand-accent, #c85a44);">${this.escapeHtml(realCode)}</strong> • Trạng thái: <strong style="color: #10b981;">ĐÃ THANH TOÁN</strong>
          </p>

          <div class="booking-invoice-card" style="text-align: left; background: var(--surface-elevated); border-radius: 10px; padding: 14px; border: 1px solid var(--border-color); color: var(--text-primary);">
            <div class="invoice-item"><span>Cơ sở phục vụ:</span><strong>${this.escapeHtml(this._getBranchShortName(order.branchId))}</strong></div>
            <div class="invoice-item"><span>Barber phục vụ:</span><strong>${this.escapeHtml(order.stylistName || (window.store && window.store.getStylistById(order.stylistId)?.name) || 'Master Barber')}</strong></div>
            <div class="invoice-item"><span>Khách hàng:</span><span>${this.escapeHtml(order.customerName || 'Khách vãng lai')}${order.customerPhone ? ` (${this.escapeHtml(order.customerPhone)})` : ''}</span></div>
            <div class="invoice-item"><span>Hình thức thanh toán:</span><strong style="color: ${isVietQR ? '#0284c7' : '#10b981'};">${this.escapeHtml(paymentDisplay)}</strong></div>

            ${order.services && order.services.length > 0 ? `
              <div style="margin: 8px 0; border-top: 1px dashed var(--border-color); padding-top: 6px;">
                <div style="font-size: 11px; font-weight: 700; color: var(--text-secondary);">DỊCH VỤ:</div>
                ${order.services.map(s => `<div class="invoice-item"><span>${this.escapeHtml(s.name)}</span><strong>${SalonUtils.formatCurrency(s.price)}</strong></div>`).join('')}
              </div>
            ` : ''}

            ${order.items && order.items.length > 0 ? `
              <div style="margin: 8px 0; border-top: 1px dashed var(--border-color); padding-top: 6px;">
                <div style="font-size: 11px; font-weight: 700; color: var(--text-secondary);">SẢN PHẨM:</div>
                ${order.items.map(it => `<div class="invoice-item"><span>${this.escapeHtml(it.name)} (x${it.qty || 1})</span><strong>${SalonUtils.formatCurrency(it.price * (it.qty || 1))}</strong></div>`).join('')}
              </div>
            ` : ''}

            ${order.discountAmount > 0 ? `
              <div class="invoice-item" style="color: #059669;">
                <span>Voucher giảm giá:</span>
                <strong>-${SalonUtils.formatCurrency(order.discountAmount)}</strong>
              </div>
            ` : ''}

            <div class="invoice-item price-row" style="border-top: 2px solid var(--border-color); padding-top: 8px; margin-top: 8px; display: flex; justify-content: space-between;">
              <span style="font-weight: 800;">Tổng thực thu:</span>
              <strong style="color: var(--brand-accent, #c85a44); font-size: 18px;">${SalonUtils.formatCurrency(orderTotal)}</strong>
            </div>
          </div>

          ${isVietQR ? `
            <!-- Thẻ VietQR Chuyển Khoản Thanh Toán Chuẩn Ngân Hàng (Hình 2) -->
            <div class="pos-vietqr-card" style="margin-top: 16px; padding: 18px 16px; background: var(--surface-elevated, #fafafa); border-radius: 12px; text-align: center; border: 1px solid var(--border-color, #e2e8f0); color: var(--text-primary);">
              <div style="display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 4px; background: rgba(2, 132, 199, 0.12); color: #0284c7; font-size: 11.5px; font-weight: 800; text-transform: uppercase; margin-bottom: 10px;">
                MÃ VIETQR CHUYỂN KHOẢN THANH TOÁN
              </div>
              <p style="font-size: 13px; color: var(--text-secondary); margin: 0 0 12px;">
                Quét mã VietQR bằng app ngân hàng bất kỳ để hoàn tất thanh toán:
              </p>
              <div style="background: #ffffff; padding: 14px; border-radius: 12px; display: inline-block; box-shadow: 0 4px 14px rgba(0,0,0,0.08); margin-bottom: 12px; border: 1px solid #e2e8f0;">
                <img src="${vietQrUrl}" alt="Mã VietQR" style="width: 200px; height: 200px; border-radius: 8px; margin: 0 auto; display: block; object-fit: contain;">
                <div style="font-size: 10.5px; font-weight: 700; color: #0369a1; margin-top: 6px; letter-spacing: 0.5px;">${VIETQR_CONFIG.napasText}</div>
              </div>

              <div class="pos-vietqr-info" style="background: var(--surface-card, #ffffff); border: 1px solid var(--border-color, #e2e8f0); border-radius: 10px; padding: 10px 14px; text-align: left; font-size: 12.5px; line-height: 1.6; max-width: 380px; margin: 0 auto;">
                <div style="display: flex; justify-content: space-between;"><span style="color: var(--text-secondary);">Ngân hàng:</span><strong>${VIETQR_CONFIG.bankName}</strong></div>
                <div style="display: flex; justify-content: space-between;"><span style="color: var(--text-secondary);">Số tài khoản:</span><strong class="pos-qr-val-blue" style="color: #0284c7; font-size: 13.5px;">${VIETQR_CONFIG.accountNo}</strong></div>
                <div style="display: flex; justify-content: space-between;"><span style="color: var(--text-secondary);">Chủ tài khoản:</span><strong>${VIETQR_CONFIG.accountName}</strong></div>
                <div style="display: flex; justify-content: space-between;"><span style="color: var(--text-secondary);">Số tiền cần trả:</span><strong class="pos-qr-val-accent" style="color: var(--brand-accent, #C59B27); font-size: 14.5px;">${SalonUtils.formatCurrency(orderTotal)}</strong></div>
                <div style="display: flex; justify-content: space-between;"><span style="color: var(--text-secondary);">Nội dung chuyển khoản:</span><strong class="pos-qr-val-gold" style="color: #b48312;">THANHTOAN ${this.escapeHtml(realCode)}</strong></div>
              </div>
            </div>
          ` : `
            <!-- Thanh Toán Tiền Mặt Tại Quầy -->
            <div style="margin-top: 16px; padding: 14px; background: rgba(16, 185, 129, 0.08); border-radius: 10px; border: 1px dashed rgba(16, 185, 129, 0.3); text-align: center;">
              <div style="display: inline-flex; align-items: center; gap: 6px; color: #10b981; font-weight: 800; font-size: 13px;">
                <span>✓</span> ĐÃ THU TIỀN MẶT TẠI QUẦY
              </div>
              <div style="font-size: 12px; color: var(--text-secondary); margin-top: 4px;">
                Thu ngân đã nhận đủ <strong>${SalonUtils.formatCurrency(orderTotal)}</strong>. Hóa đơn đã được lưu vào hệ thống.
              </div>
            </div>
          `}

          <div style="display: flex; gap: 10px; margin-top: 18px;">
            <button class="pill-btn-outline" style="flex: 1;" onclick="window.print()">In Hóa Đơn</button>
            <button class="btn-submit-terracotta" style="flex: 1;" onclick="AdminWeb._closeModal(); AdminWeb.refreshPosView();">Hoàn Tất & Tạo Đơn Mới</button>
          </div>
        </div>
      `);
    },
  });

})(typeof window !== 'undefined' ? window : this);
