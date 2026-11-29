// Thẻ hiển thị thông tin từng chi nhánh
(function (window) {
  'use strict';

  const BranchCard = {
    // Chuẩn hoá trạng thái mở cửa theo thời gian thực và trạng thái hoạt động
    getOperatingStatus(hoursString, branchStatus) {
      const rawStatusStr = String(branchStatus || '').trim().toLowerCase();
      if (rawStatusStr.includes('nghỉ') || rawStatusStr.includes('đóng') || rawStatusStr.includes('ngưng') || rawStatusStr.includes('closed') || rawStatusStr.includes('tam_nghi')) {
        return {
          isOpen: false,
          isSuspended: true,
          label: 'Tạm nghỉ',
          subtext: 'Ngưng nhận lịch hẹn',
          badgeClass: 'status-closed'
        };
      }

      // Mặc định: 08:30 - 21:30
      let openHour = 8, openMin = 30;
      let closeHour = 21, closeMin = 30;

      if (hoursString && typeof hoursString === 'string' && hoursString.includes('-')) {
        const parts = hoursString.split('-').map(s => s.trim());
        if (parts[0]) {
          const [h, m] = parts[0].split(':').map(Number);
          if (!isNaN(h)) openHour = h;
          if (!isNaN(m)) openMin = m;
        }
        if (parts[1]) {
          const [h, m] = parts[1].split(':').map(Number);
          if (!isNaN(h)) closeHour = h;
          if (!isNaN(m)) closeMin = m;
        }
      }

      const now = new Date();
      const curMinutes = now.getHours() * 60 + now.getMinutes();
      const openTotal = openHour * 60 + openMin;
      const closeTotal = closeHour * 60 + closeMin;

      const pad = n => String(n).padStart(2, '0');
      const closeTimeFormatted = `${pad(closeHour)}:${pad(closeMin)}`;
      const openTimeFormatted = `${pad(openHour)}:${pad(openMin)}`;

      if (curMinutes >= openTotal && curMinutes < closeTotal) {
        return {
          isOpen: true,
          label: 'Đang mở cửa',
          subtext: `Đóng lúc ${closeTimeFormatted}`,
          badgeClass: 'status-open'
        };
      } else {
        return {
          isOpen: false,
          label: 'Tạm nghỉ',
          subtext: `Mở lúc ${openTimeFormatted}`,
          badgeClass: 'status-closed'
        };
      }
    },

    // Chuẩn hoá dữ liệu đầu vào
    normalize(b) {
      if (!b) return null;

      const id = String(b.id || b.MaChiNhanh || '');
      const rawFullName = b.TenChiNhanh || b.name || 'Chi Nhánh Omni Salon';
      const parts = rawFullName.split('—');
      const shortName = (parts[0] || rawFullName).trim();
      const subtitle = parts[1] ? parts[1].trim() : '';

      const address = b.DiaChi || b.address || 'TP. Hồ Chí Minh';
      const phone = String(b.SoDienThoai || b.phone || '0901111222');
      const extractHHMM = (val) => {
        if (!val) return '';
        const s = String(val).trim();
        if (/^\d{1,2}:\d{2}\s*(AM|PM)$/i.test(s)) {
          const parts = s.split(/[:\s]+/);
          let h = parseInt(parts[0], 10);
          const m = parseInt(parts[1], 10);
          const ampm = (parts[2] || '').toUpperCase();
          if (ampm === 'PM' && h < 12) h += 12;
          if (ampm === 'AM' && h === 12) h = 0;
          return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
        }
        return s.substring(0, 5);
      };

      let hours = '08:30 - 21:30';
      const openVal = b.openTime || b.GioMoCua;
      const closeVal = b.closeTime || b.GioDongCua;
      if (openVal && closeVal) {
        hours = `${extractHHMM(openVal)} - ${extractHHMM(closeVal)}`;
      } else if (b.openHours && typeof b.openHours === 'string' && b.openHours.includes('-')) {
        hours = b.openHours;
      } else if (b.hours && typeof b.hours === 'string' && b.hours.includes('-')) {
        hours = b.hours;
      }
      const totalChairs = Number(b.totalChairs || 16);
      const isFlagship = Boolean(
        (b.group && (b.group.includes('FLAGSHIP') || b.group.includes('PRESIDENTIAL'))) ||
        id === 'CN01'
      );

      // Trích xuất quận
      let district = 'TP.HCM';
      if (typeof window.BranchesPage !== 'undefined' && typeof window.BranchesPage.getBranchDistrict === 'function') {
        district = window.BranchesPage.getBranchDistrict(b);
      } else {
        const m = address.match(/Quận\s*\d+|TP\.\s*Thủ\s*Đức|Bình\s*Thạnh|Gò\s*Vấp|Tân\s*Bình|Phú\s*Nhuận/i);
        if (m) district = m[0];
      }

      // Hình ảnh
      const rawImage = b.image || b.HinhAnh || '';
      const image = (typeof window.SalonUtils !== 'undefined' && typeof window.SalonUtils.formatImageUrl === 'function')
        ? window.SalonUtils.formatImageUrl(rawImage)
        : (rawImage || '/DataPicture/ChiNhanh_Omni/CN1.jpg');

      const rawStatus = b.status || b.TrangThai || 'Hoạt động';
      const opStatus = this.getOperatingStatus(hours, rawStatus);

      // URL Google Maps tìm kiếm trực tiếp địa chỉ chính xác
      const mapQuery = `${shortName}, ${address}`;
      const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`;

      const cleanSubtitle = (subtitle && !subtitle.toLowerCase().includes('khu vực'))
        ? subtitle
        : 'Cơ Sở Barbershop';

      return {
        id,
        shortName,
        subtitle: cleanSubtitle,
        address,
        district,
        phone,
        hours,
        status: rawStatus,
        totalChairs,
        isFlagship,
        image,
        imagePosition: b.imagePosition || 'center',
        imageZoom: Number(b.imageZoom || 1),
        imageFit: b.imageFit || 'cover',
        opStatus,
        mapUrl
      };
    },

    // Render branch card
    render(rawBranch, options = {}) {
      const data = this.normalize(rawBranch);
      if (!data) return '';

      const {
        onBookClick = `BranchesPage.selectBranchAndBook ? BranchesPage.selectBranchAndBook('${data.id}') : null`,
        showAdminControls = false
      } = options;

      const adminFloatBarHtml = showAdminControls ? `
        <div class="branch-photo-float-bar">
          <button type="button" class="btn-float-ctrl" onclick="AdminWeb.nudgeBranchImage('left')" title="Dịch trái (X -5%)">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M15 18l-6-6 6-6"/></svg>
          </button>
          <button type="button" class="btn-float-ctrl" onclick="AdminWeb.nudgeBranchImage('up')" title="Dịch lên (Y -5%)">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 15l-6-6-6 6"/></svg>
          </button>
          <button type="button" class="btn-float-ctrl" onclick="AdminWeb.nudgeBranchImage('down')" title="Dịch xuống (Y +5%)">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M6 9l6 6 6-6"/></svg>
          </button>
          <button type="button" class="btn-float-ctrl" onclick="AdminWeb.nudgeBranchImage('right')" title="Dịch phải (X +5%)">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M9 18l6-6-6-6"/></svg>
          </button>

          <span class="float-ctrl-sep"></span>

          <button type="button" class="btn-float-ctrl" onclick="AdminWeb.stepBranchZoom(-0.1)" title="Thu nhỏ (-10%)">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="5" y1="12" x2="19" y2="12"/></svg>
          </button>
          <button type="button" class="btn-float-ctrl" onclick="AdminWeb.stepBranchZoom(0.1)" title="Phóng to (+10%)">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          </button>

          <span class="float-ctrl-sep"></span>

          <button type="button" class="btn-float-ctrl" onclick="AdminWeb.resetBranchImageAdjustments()" title="Đặt lại mặc định">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
          </button>
        </div>
      ` : '';

      return `
        <article class="branch-clean-card branch-card-container branch-card branch-item" id="branchCard_${data.id}" data-branch-id="${data.id}" style="width: 100% !important; display: flex !important; flex-direction: column !important; justify-content: space-between !important; border-radius: 14px !important; overflow: hidden !important; background: var(--surface-card, #FFFFFF) !important; box-shadow: 0 4px 16px rgba(0,0,0,0.06) !important; box-sizing: border-box !important;">
          
          <!-- HINH ANH MAT TIEN SALON O TREN -->
          <div class="branch-media-box branch-banner-wrap" style="width: 100% !important; max-width: 100% !important; height: 190px !important; max-height: 220px !important; overflow: hidden !important; position: relative !important; background: var(--surface-elevated, #141412) !important;">
            <img src="${data.image}" 
                 alt="${data.shortName}" 
                 loading="lazy" 
                 class="branch-cover-img branch-img"
                 style="width: 100% !important; height: 100% !important; max-height: 220px !important; object-fit: cover !important; display: block !important; object-position: ${data.imagePosition || 'center'}; transform-origin: ${data.imagePosition || '50% 50%'}; ${data.imageZoom && data.imageZoom !== 1 ? 'transform: scale(' + data.imageZoom + ') !important;' : ''} transition: transform 0.12s ease-out, object-position 0.12s ease-out;"
                 onerror="typeof SalonUtils !== 'undefined' && SalonUtils.handleImgError ? SalonUtils.handleImgError(this) : (this.onerror=null, this.src='/DataPicture/ChiNhanh_Omni/CN1.jpg');">
            
            <!-- Huy hieu quan -->
            <div class="branch-badges-top">
              <span class="branch-district-tag">${data.district}</span>
            </div>

            <!-- Trang thai hoat dong thoi gian thuc -->
            <div class="branch-status-floating ${data.opStatus.badgeClass}">
              <span class="status-indicator-dot"></span>
              <span>${data.opStatus.label} • ${data.opStatus.subtext}</span>
            </div>

            ${adminFloatBarHtml}
          </div>

          <!-- NOI DUNG CHI TIET CHI NHANH O DUOI (CHUAN TASTE-SKILL, KHONG DUNG ICON AI) -->
          <div class="branch-content-body">
            <div>
              <h3 class="branch-name-title font-serif tracking-tight leading-tight" title="${data.shortName}">
                ${data.shortName}
              </h3>

              <div class="branch-meta-specs">
                <div class="branch-meta-item">
                  <span class="meta-label">Địa chỉ</span>
                  <span class="meta-value branch-address-val">${data.address}</span>
                </div>

                <div class="branch-meta-item">
                  <span class="meta-label">Giờ mở cửa</span>
                  <span class="meta-value"><strong>${data.hours}</strong></span>
                </div>

                <div class="branch-meta-item">
                  <span class="meta-label">Hotline</span>
                  <span class="meta-value">
                    <a href="tel:${data.phone}" class="branch-phone-link">${data.phone}</a>
                  </span>
                </div>
              </div>
            </div>

            <!-- HANH DONG THUC TE: DAT LICH HEN & CHI DUONG (KHONG ICON AI THUA THAI) -->
            <div class="branch-actions-row">
              ${data.opStatus && data.opStatus.isSuspended ? `
                <button type="button"
                        class="branch-book-btn branch-book-btn-disabled"
                        disabled
                        style="background: rgba(255,255,255,0.08) !important; color: var(--text-muted, #71717A) !important; border: 1px solid var(--border-color, #27272a) !important; cursor: not-allowed !important; opacity: 0.6 !important;"
                        title="Chi nhánh này hiện đang tạm nghỉ, không nhận đặt lịch hẹn"
                        onclick="event.stopPropagation(); if (window.UICommon && window.UICommon.showToast) { window.UICommon.showToast('Chi nhánh [${data.shortName}] hiện đang tạm nghỉ, quý khách vui lòng chọn chi nhánh khác!', 'warning'); }">
                  Tạm nghỉ
                </button>
              ` : `
                <button type="button"
                        class="branch-book-btn"
                        onclick="${onBookClick}">
                  Đặt lịch hẹn
                </button>
              `}

              <a href="${data.mapUrl}" 
                 target="_blank" 
                 rel="noopener noreferrer" 
                 class="branch-map-btn" 
                 title="Mở bản đồ Google Maps chỉ đường đến chi nhánh này">
                Chỉ đường
              </a>
            </div>

          </div>

        </article>
      `;
    },

    // Skeleton loading state
    renderSkeleton(count = 3) {
      const items = Array.from({ length: count });
      return items.map(() => `
        <div class="branch-clean-card skeleton-card" aria-hidden="true">
          <div class="branch-media-box skeleton-box" style="aspect-ratio: 16 / 10; height: auto;"></div>
          <div class="branch-content-body" style="gap: 12px;">
            <div class="skeleton-box" style="width: 80%; height: 22px; border-radius: 4px;"></div>
            <div style="display: flex; flex-direction: column; gap: 8px; margin: 8px 0 16px;">
              <div class="skeleton-box" style="width: 95%; height: 14px; border-radius: 4px;"></div>
              <div class="skeleton-box" style="width: 60%; height: 14px; border-radius: 4px;"></div>
              <div class="skeleton-box" style="width: 50%; height: 14px; border-radius: 4px;"></div>
            </div>
            <div class="branch-actions-row">
              <div class="skeleton-box" style="height: 42px; border-radius: 8px;"></div>
              <div class="skeleton-box" style="height: 42px; border-radius: 8px;"></div>
            </div>
          </div>
        </div>
      `).join('');
    },

    // Empty state
    renderEmptyState(options = {}) {
      const {
        title = 'Không tìm thấy chi nhánh phù hợp',
        description = 'Quý khách vui lòng thử tìm kiếm theo tên Quận khác (VD: Q.1, Bình Thạnh, Gò Vấp, Thủ Đức...) hoặc bấm "Tất Cả".',
        onReset = 'BranchesPage.setDistrict ? BranchesPage.setDistrict("all") : null'
      } = options;

      return `
        <div class="catalog-empty-state" style="grid-column: 1 / -1;">
          <div class="empty-state-icon-box">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
              <circle cx="12" cy="10" r="3"></circle>
            </svg>
          </div>
          <h3 class="empty-state-title">${title}</h3>
          <p class="empty-state-desc">${description}</p>
          <button type="button" class="btn-flat-cta btn-flat-primary" onclick="${onReset}">
            Xem Tất Cả Chi Nhánh
          </button>
        </div>
      `;
    }
  };

  // Xuất ra toàn cục
  window.BranchCard = BranchCard;

})(typeof window !== 'undefined' ? window : this);
