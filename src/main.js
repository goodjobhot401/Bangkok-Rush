import {
  hotelInfo,
  spaBookingInfo,
  diningBookingInfo,
  michelinList,
  michelinWarning,
  cannabisList,
  cannabisWarning,
  extendedSections
} from './data/bangkokData.js';

const STORAGE_KEY = 'bangkok_sukhumvit11_saved_ids_v1';

const state = {
  activeTab: 'tab-hotel',
  hotelPhotoIndex: 0,
  hotelGalleryFilter: 'all',
  spaPhotoIndex: 0,
  diningMenuIndex: 5, // 預設顯示 P.06 米其林推薦招牌名菜頁
  diningMenuFilter: 'all',
  filters: {
    michelin: 'all',
    cannabis: 'all',
    extended: 'all'
  },
  spotlightIndex: {
    michelin: 0,
    cannabis: 0,
    extended: 0
  },
  spotlightPhotoIdx: {
    michelin: 0,
    cannabis: 0,
    extended: 0
  },
  showFullGrid: {
    michelin: false,
    cannabis: false,
    extended: false
  },
  filteredLists: {
    michelin: [],
    cannabis: [],
    extended: []
  },
  searchQuery: '',
  savedIds: loadSavedIds()
};

const preloadedUrlSet = new Set();
function preloadImages(urls = []) {
  for (const url of urls) {
    if (!url || preloadedUrlSet.has(url)) continue;
    preloadedUrlSet.add(url);
    const img = new Image();
    img.src = url;
  }
}

/**
 * 智慧型橫向滑動條定位：
 * 只有當目標項目「超出目前橫向滑動條的可視範圍」時，才滾動一次（翻頁對齊），
 * 若目標項目已經在可視範圍內，完全不重算、不觸發滾動！
 */
function scrollItemIntoViewIfOut(container, item, pad = 16) {
  if (!container || !item) return;
  const itemLeft = item.offsetLeft;
  const itemRight = itemLeft + item.offsetWidth;
  const viewLeft = container.scrollLeft;
  const viewRight = viewLeft + container.clientWidth;

  // 已在目前可視範圍內 -> 保持原位不動
  if (itemLeft >= viewLeft + 4 && itemRight <= viewRight - 4) {
    return;
  }

  const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);

  // 超出右側可視邊界 -> 向右翻動一頁（讓該項目靠左對齊，後續數次點擊皆在可視範圍內）
  if (itemRight > viewRight - 4) {
    container.scrollTo({
      left: Math.min(maxScroll, Math.max(0, itemLeft - pad)),
      behavior: 'smooth'
    });
    return;
  }

  // 超出左側可視邊界 -> 向左翻動一頁（讓該項目靠右對齊）
  if (itemLeft < viewLeft + 4) {
    container.scrollTo({
      left: Math.max(0, itemRight - container.clientWidth + pad),
      behavior: 'smooth'
    });
  }
}

function loadSavedIds() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : ['food-1', 'food-8', 'can-1'];
  } catch {
    return ['food-1', 'food-8', 'can-1'];
  }
}

function persistSavedIds() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.savedIds));
  } catch {
    // ignore storage quota errors
  }
  updateSavedCountBadge();
}

function updateSavedCountBadge() {
  const badge = document.getElementById('saved-count-badge');
  if (badge) {
    badge.textContent = String(state.savedIds.length);
  }
}

function getAllExtendedVenues() {
  const result = [];
  let counter = 1;
  for (const group of extendedSections) {
    for (const it of group.items) {
      result.push({
        ...it,
        number: counter++,
        category: 'extended',
        badge: group.groupTitle,
        subName: group.groupSubtitle,
        distanceDetail: `${it.distanceBadge}（位於 ${it.area}）`,
        highlight: it.desc,
        fallbackImage: it.image,
        gallery: [it.image],
        websiteLabel: '官方網站 / 店家資訊',
        grabSearch: it.name
      });
    }
  }
  return result;
}

function getAllPrimaryVenues() {
  return [...michelinList, ...cannabisList, ...getAllExtendedVenues()];
}

function sanitizeSavedIds() {
  const validIds = new Set(getAllPrimaryVenues().map((v) => v.id));
  const cleaned = state.savedIds.filter((id) => validIds.has(id));
  if (cleaned.length !== state.savedIds.length) {
    state.savedIds = cleaned;
    persistSavedIds();
  }
}

// =========================================
// 1. 渲染 TAB 1: Travelodge Sukhumvit 11 住宿與房型專區
// =========================================
function updateHotelPhotoInPlace() {
  const totalPhotos = hotelInfo.gallery.length;
  const idx = state.hotelPhotoIndex;
  const currentPhoto = hotelInfo.gallery[idx] || hotelInfo.gallery[0];

  const mainImg = document.getElementById('hotel-main-img');
  if (mainImg) {
    mainImg.src = currentPhoto.url;
    mainImg.alt = currentPhoto.caption;
    mainImg.setAttribute('data-open-hotel-lightbox', String(idx));
  }

  const passThumb = document.getElementById('stay-pass-thumb-box');
  const passImg = document.getElementById('stay-pass-thumb-img');
  if (passThumb) passThumb.setAttribute('data-open-hotel-lightbox', String(idx));
  if (passImg) passImg.src = currentPhoto.url;

  const mainTag = document.getElementById('hotel-main-tag');
  if (mainTag) {
    mainTag.textContent = `📸 ${currentPhoto.tag} (${idx + 1} / ${totalPhotos})`;
  }

  const mainCaption = document.getElementById('hotel-main-caption');
  if (mainCaption) {
    mainCaption.textContent = currentPhoto.caption;
  }

  const thumbStrip = document.getElementById('hotel-thumb-strip');
  if (thumbStrip) {
    thumbStrip.querySelectorAll('.hotel-thumb-item').forEach((el, i) => {
      el.classList.toggle('active', i === idx);
    });
    const activeThumb = thumbStrip.querySelector('.hotel-thumb-item.active');
    scrollItemIntoViewIfOut(thumbStrip, activeThumb, 16);
  }

  // 預載前後相鄰照片確保切換零延遲
  const prevUrl = hotelInfo.gallery[(idx - 1 + totalPhotos) % totalPhotos]?.url;
  const nextUrl = hotelInfo.gallery[(idx + 1) % totalPhotos]?.url;
  preloadImages([prevUrl, nextUrl]);
}

function renderHotelSection() {
  const mount = document.getElementById('hotel-section-mount');
  if (!mount) return;

  const totalPhotos = hotelInfo.gallery.length;
  const currentPhoto = hotelInfo.gallery[state.hotelPhotoIndex] || hotelInfo.gallery[0];

  const filteredGallery = hotelInfo.gallery
    .map((item, index) => ({ ...item, originalIndex: index }))
    .filter((item) => state.hotelGalleryFilter === 'all' || item.group === state.hotelGalleryFilter);

  mount.innerHTML = `
    <div class="section-intro-bar">
      <div>
        <span class="section-eyebrow">ACCOMMODATION DETAILS・12/18 – 12/20</span>
        <h2 class="section-heading">🏨 住宿資訊：Travelodge Sukhumvit 11</h2>
        <p class="section-desc">本次曼谷行下榻飯店、入住房型（Superior Premium Room 雙人房）與 25 張官方實景照片總覽。</p>
      </div>
    </div>

    <!-- 專屬住宿憑證卡 (僅顯示於住宿資訊 Tab) -->
    <div class="stay-pass-banner" style="margin-bottom: 26px;">
      <div class="stay-pass-left">
        <div class="stay-pass-thumb" id="stay-pass-thumb-box" data-open-hotel-lightbox="${state.hotelPhotoIndex}">
          <img id="stay-pass-thumb-img" src="${currentPhoto.url}" alt="Travelodge Sukhumvit 11 Superior Premium Room" />
          <span class="thumb-badge">入住房型</span>
        </div>
        <div class="stay-pass-info">
          <div class="stay-pass-label">BOOKING CONFIRMATION・住宿憑證</div>
          <h3 class="stay-pass-hotel">${hotelInfo.name}</h3>
          <div class="stay-pass-room">
            <span class="room-highlight">${hotelInfo.roomType}</span>
            <span class="room-divider">｜</span>
            <span>${hotelInfo.roomTypeZh}</span>
          </div>
        </div>
      </div>

      <div class="stay-pass-dates">
        <div class="date-box">
          <span class="date-label">CHECK-IN 入住</span>
          <strong class="date-value">${hotelInfo.checkInDate} <small>(五)</small></strong>
          <span class="date-sub">${hotelInfo.checkInTime}</span>
        </div>
        <div class="date-arrow">
          <span class="nights-pill">2 NIGHTS・雙人房</span>
          <div class="arrow-line"></div>
        </div>
        <div class="date-box">
          <span class="date-label">CHECK-OUT 退房</span>
          <strong class="date-value">${hotelInfo.checkOutDate} <small>(日)</small></strong>
          <span class="date-sub">${hotelInfo.checkOutTime}</span>
        </div>
      </div>

      <div class="stay-pass-actions">
        <a href="${hotelInfo.officialWebsite}" target="_blank" rel="noopener noreferrer" class="btn btn-gold btn-sm">
          🌐 飯店官網
        </a>
        <a href="${hotelInfo.googleMapsUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-glass btn-sm">
          📍 Google Maps
        </a>
      </div>
    </div>

    <div class="hotel-showcase-card">
      <div class="hotel-hero-grid">
        <!-- 左側：Superior Premium Room 與飯店實景互動畫廊 (25 張) -->
        <div class="hotel-gallery-stage">
          <div class="hotel-main-photo-wrap">
            <img
              id="hotel-main-img"
              src="${currentPhoto.url}"
              alt="${currentPhoto.caption}"
              data-open-hotel-lightbox="${state.hotelPhotoIndex}"
              style="cursor: zoom-in;"
              title="點擊放大檢視高畫質原圖"
            />
            <span class="hotel-photo-tag" id="hotel-main-tag">📸 ${currentPhoto.tag} (${state.hotelPhotoIndex + 1} / ${totalPhotos})</span>
            <button type="button" class="hotel-nav-arrow prev" id="hotel-prev-btn" aria-label="上一張照片">‹</button>
            <button type="button" class="hotel-nav-arrow next" id="hotel-next-btn" aria-label="下一張照片">›</button>
            <div class="hotel-photo-caption" id="hotel-main-caption">${currentPhoto.caption}</div>
          </div>
          <div class="hotel-thumb-strip" id="hotel-thumb-strip">
            ${hotelInfo.gallery
              .map(
                (item, idx) => `
              <div class="hotel-thumb-item ${idx === state.hotelPhotoIndex ? 'active' : ''}" data-photo-idx="${idx}" title="${item.caption}">
                <img src="${item.url}" alt="${item.tag}" loading="lazy" />
              </div>
            `
              )
              .join('')}
          </div>
        </div>

        <!-- 右側：住宿資訊與房型重點 -->
        <div class="hotel-details-pane">
          <div>
            <span class="hotel-pane-eyebrow">🏨 ACCOMMODATION CENTER・住宿中心點</span>
            <h2 class="hotel-pane-title">${hotelInfo.name}</h2>
            <p class="hotel-pane-thai">${hotelInfo.thaiName}｜BTS Nana 站步行約 7–8 分鐘（附免費嘟嘟車接駁）</p>

            <div class="room-spotlight-box">
              <div class="room-spotlight-header">
                <span class="room-spotlight-name">🛏️ ${hotelInfo.roomType}</span>
                <span class="room-spotlight-badge">雙人房・${hotelInfo.duration}</span>
              </div>
              <div class="room-spotlight-meta">
                <span>📅 入住：<strong>${hotelInfo.checkInDate} (${hotelInfo.checkInTime})</strong></span>
                <span>📅 退房：<strong>${hotelInfo.checkOutDate} (${hotelInfo.checkOutTime})</strong></span>
                <span>👥 房型：<strong>${hotelInfo.roomTypeZh}</strong></span>
              </div>
            </div>

            <p class="hotel-desc-text">${hotelInfo.description}</p>

            <div class="hotel-address-box">
              <strong>📍 飯店地址：</strong>${hotelInfo.address}<br/>
              <strong>🚕 攻略交通設定：</strong>步行（15～20 分鐘內）或搭乘 Grab / 計程車 / 嘟嘟車（車程 20 分鐘內）
            </div>
          </div>

          <div class="hotel-action-row">
            <a href="${hotelInfo.officialWebsite}" target="_blank" rel="noopener noreferrer" class="btn btn-emerald">
              🌐 Travelodge 官方網站
            </a>
            <a href="${hotelInfo.googleMapsUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-gold">
              📍 Google Maps 導航
            </a>
            <a href="${hotelInfo.agodaUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-outline">
              🏨 Agoda 房型頁
            </a>
            <a href="${hotelInfo.bookingUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-outline">
              📘 Booking.com
            </a>
            <button class="btn btn-outline" data-copy-text="${hotelInfo.name}">
              📋 複製飯店名稱叫 Grab
            </button>
          </div>
        </div>
      </div>

      <!-- 下方：Superior Premium Room 房型規格與飯店公共設施 -->
      <div class="hotel-specs-section">
        <h3 class="specs-section-title">✨ Superior Premium Room 雙人房專屬配置</h3>
        <div class="room-specs-grid">
          ${hotelInfo.roomSpecs
            .map(
              (spec) => `
            <div class="spec-item-card">
              <div class="spec-icon">${spec.icon}</div>
              <div>
                <div class="spec-label">${spec.label}</div>
                <div class="spec-value">${spec.value}</div>
              </div>
            </div>
          `
            )
            .join('')}
        </div>

        <h3 class="specs-section-title">🏊 飯店設施與周邊生活機能</h3>
        <div class="facilities-grid">
          ${hotelInfo.hotelFacilities
            .map(
              (fac) => `
            <div class="facility-card">
              <h4>${fac.title}</h4>
              <p>${fac.desc}</p>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    </div>

    <!-- 25 張完整房型與飯店實景圖輯專區 -->
    <div class="section-intro-bar" style="margin-top: 36px;">
      <div>
        <span class="section-eyebrow">OFFICIAL PHOTO GALLERY・25 PHOTOS</span>
        <h2 class="section-heading">📸 Superior Premium Room ＆ 飯店實景圖輯（共 ${totalPhotos} 張）</h2>
        <p class="section-desc">完整收錄 Travelodge Sukhumvit 11 的 Superior Premium Room 房內實景、乾濕分離花灑衛浴、頂樓泳池、健身房、大廳與 The Lodge 餐廳（點擊任一照片可放大檢視）。</p>
      </div>
      <div class="filter-pills" id="hotel-gallery-filter-pills">
        <button class="filter-pill ${state.hotelGalleryFilter === 'all' ? 'active' : ''}" data-hfilter="all">全部照片 (${totalPhotos})</button>
        <button class="filter-pill ${state.hotelGalleryFilter === 'room' ? 'active' : ''}" data-hfilter="room">🛏️ Superior Premium 房型 (12)</button>
        <button class="filter-pill ${state.hotelGalleryFilter === 'bathroom' ? 'active' : ''}" data-hfilter="bathroom">🚿 乾濕分離衛浴 (3)</button>
        <button class="filter-pill ${state.hotelGalleryFilter === 'pool' ? 'active' : ''}" data-hfilter="pool">🏊 頂樓泳池與健身房 (4)</button>
        <button class="filter-pill ${state.hotelGalleryFilter === 'hotel' ? 'active' : ''}" data-hfilter="hotel">🏨 外觀・大廳・餐廳 (6)</button>
      </div>
    </div>

    <div class="hotel-full-gallery-grid" id="hotel-full-gallery-grid">
      ${filteredGallery
        .map(
          (item) => `
        <div class="hotel-gallery-card" data-open-hotel-lightbox="${item.originalIndex}">
          <div class="hotel-gallery-img-wrap">
            <img src="${item.url}" alt="${item.caption}" loading="lazy" />
            <span class="hotel-gallery-num">#${String(item.originalIndex + 1).padStart(2, '0')}</span>
            <span class="hotel-gallery-tag">${item.tag}</span>
          </div>
          <div class="hotel-gallery-card-caption">${item.caption}</div>
        </div>
      `
        )
        .join('')}
    </div>

      <!-- 四大主題攻略快速傳送門 -->
    <div class="section-intro-bar" style="margin-top: 42px;">
      <div>
        <span class="section-eyebrow">CONFIRMED BOOKINGS & EXPLORE SUKHUMVIT 11</span>
        <h2 class="section-heading">已預約行程 ＆ 周邊主題攻略快速導覽</h2>
        <p class="section-desc">點擊下方卡片或頂部 Tab 分頁，立即查看已確認的 SPA 與米其林餐廳預約憑證、完整菜單圖輯與周邊口袋名單。</p>
      </div>
    </div>

    <div class="quick-category-cards">
      <div class="quick-cat-card" data-jump-tab="tab-spa">
        <div>
          <div class="quick-cat-top">
            <span class="quick-cat-icon">💆‍♀️</span>
            <span class="quick-cat-badge">已預約・12/19 11:00</span>
          </div>
          <h3>SPA 預約：Let's Relax Sukhumvit 13</h3>
          <p>雙人預約「天堂放鬆」165 分鐘套餐（Booking No: BLR2612190298），從飯店步行 5～7 分鐘即達 The Allez 3 樓。</p>
        </div>
        <span class="quick-cat-link">查看 SPA 預約憑證與套餐 →</span>
      </div>

      <div class="quick-cat-card" data-jump-tab="tab-dining">
        <div>
          <div class="quick-cat-top">
            <span class="quick-cat-icon">🍴</span>
            <span class="quick-cat-badge">已預約・12/19 14:00</span>
          </div>
          <h3>餐廳預約：Supanniga Thonglor</h3>
          <p>米其林指南入選泰東與孔敬家傳名菜（週六 2:00 PM），內建 2026 官方完整 40 頁高畫質菜單圖輯。</p>
        </div>
        <span class="quick-cat-link">查看餐廳預約與 40 頁菜單 →</span>
      </div>

      <div class="quick-cat-card" data-jump-tab="tab-michelin">
        <div>
          <div class="quick-cat-top">
            <span class="quick-cat-icon">🍽️</span>
            <span class="quick-cat-badge">7 間星級/必比登</span>
          </div>
          <h3>米其林星級與必比登候選美食</h3>
          <p>精選米其林一星 KHAO、榮泰豬肉米粉湯、Here Hai 瘋狂蟹肉炒飯、紅大哥水門雞飯、波羅炸雞與 Sri Trat 泰東餐酒館。</p>
        </div>
        <span class="quick-cat-link">前往米其林美食分頁 →</span>
      </div>

      <div class="quick-cat-card" data-jump-tab="tab-cannabis">
        <div>
          <div class="quick-cat-top">
            <span class="quick-cat-icon">🌿</span>
            <span class="quick-cat-badge">步行 2～15 分鐘</span>
          </div>
          <h3>台灣人經營與中文友善大麻店</h3>
          <p>鎖定正宗台灣老闆主理「餐麻館」GOLDEN HOUR BKK（鹽酥雞+飛行甜點），以及飯店旁步行 2 分鐘 KANA PURE。</p>
        </div>
        <span class="quick-cat-link">前往中文友善大麻店分頁 →</span>
      </div>

      <div class="quick-cat-card" data-jump-tab="tab-extended">
        <div>
          <div class="quick-cat-top">
            <span class="quick-cat-icon">🧭</span>
            <span class="quick-cat-badge">10 間延伸口袋名單</span>
          </div>
          <h3>周邊其他補充選項（延伸備案）</h3>
          <p>收錄 Phed Mark 打拋豬、Taling Pling 溫室泰菜、凌晨 4 點宵夜泰菜與 24H 烘焙飛行甜點店。</p>
        </div>
        <span class="quick-cat-link">前往延伸備案分頁 →</span>
      </div>
    </div>
  `;

  // 綁定飯店主圖左右切換按鈕（就地更新 DOM，不重繪整塊、不重置橫向滾動條）
  document.getElementById('hotel-prev-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    state.hotelPhotoIndex = (state.hotelPhotoIndex - 1 + totalPhotos) % totalPhotos;
    updateHotelPhotoInPlace();
  });

  document.getElementById('hotel-next-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    state.hotelPhotoIndex = (state.hotelPhotoIndex + 1) % totalPhotos;
    updateHotelPhotoInPlace();
  });

  // 綁定飯店縮圖點擊切換（就地更新 DOM）
  mount.querySelectorAll('[data-photo-idx]').forEach((thumb) => {
    thumb.addEventListener('click', () => {
      state.hotelPhotoIndex = Number(thumb.getAttribute('data-photo-idx'));
      updateHotelPhotoInPlace();
    });
  });

  // 綁定 25 張圖輯分類篩選按鈕（僅更新下方 25 張圖輯網格，不影響上方預覽區）
  mount.querySelectorAll('[data-hfilter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.hotelGalleryFilter = btn.getAttribute('data-hfilter') || 'all';
      mount.querySelectorAll('[data-hfilter]').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-hfilter') === state.hotelGalleryFilter);
      });
      const gridEl = document.getElementById('hotel-full-gallery-grid');
      if (gridEl) {
        const nextFiltered = hotelInfo.gallery
          .map((item, index) => ({ ...item, originalIndex: index }))
          .filter((item) => state.hotelGalleryFilter === 'all' || item.group === state.hotelGalleryFilter);
        gridEl.innerHTML = nextFiltered
          .map(
            (item) => `
          <div class="hotel-gallery-card" data-open-hotel-lightbox="${item.originalIndex}">
            <div class="hotel-gallery-img-wrap">
              <img src="${item.url}" alt="${item.caption}" loading="lazy" />
              <span class="hotel-gallery-num">#${String(item.originalIndex + 1).padStart(2, '0')}</span>
              <span class="hotel-gallery-tag">${item.tag}</span>
            </div>
            <div class="hotel-gallery-card-caption">${item.caption}</div>
          </div>
        `
          )
          .join('');
      }
    });
  });

  // 綁定點擊飯店照片開啟全螢幕燈箱 Modal（事件委派於 mount）
  mount.addEventListener('click', (e) => {
    const lightboxTrigger = e.target.closest('[data-open-hotel-lightbox]');
    if (lightboxTrigger) {
      const idx = Number(lightboxTrigger.getAttribute('data-open-hotel-lightbox'));
      openHotelLightboxModal(idx);
      return;
    }
    const jumpCard = e.target.closest('[data-jump-tab]');
    if (jumpCard) {
      switchTab(jumpCard.getAttribute('data-jump-tab'));
      window.scrollTo({ top: document.getElementById('sticky-nav').offsetTop - 10, behavior: 'smooth' });
    }
  });
}

function openHotelLightboxModal(startIndex = 0) {
  let currentIdx = startIndex;
  const total = hotelInfo.gallery.length;
  const modal = document.getElementById('detail-modal');
  const mount = document.getElementById('modal-body-mount');
  if (!modal || !mount) return;

  const photo = hotelInfo.gallery[currentIdx] || hotelInfo.gallery[0];
  mount.innerHTML = `
    <div class="modal-gallery-main">
      <img id="modal-hotel-img" src="${photo.url}" alt="${photo.caption}" />
      <button type="button" class="hotel-nav-arrow prev" id="modal-hotel-prev" aria-label="上一張">‹</button>
      <button type="button" class="hotel-nav-arrow next" id="modal-hotel-next" aria-label="下一張">›</button>
      <span class="hotel-photo-tag" id="modal-hotel-tag">📸 ${photo.tag} (${currentIdx + 1} / ${total})</span>
    </div>
    <div class="modal-thumbs" id="modal-hotel-thumbs">
      ${hotelInfo.gallery
        .map(
          (item, idx) => `
        <div class="modal-thumb ${idx === currentIdx ? 'active' : ''}" data-modal-hidx="${idx}" style="flex-shrink:0;">
          <img src="${item.url}" alt="${item.tag}" loading="lazy" />
        </div>
      `
        )
        .join('')}
    </div>
    <div class="modal-content-pad">
      <h3 id="modal-title" class="venue-title" style="font-size:1.25rem;margin-bottom:6px;">${photo.caption}</h3>
      <p class="venue-subtitle" style="margin-bottom:0;">Travelodge Sukhumvit 11 — Superior Premium Room（12/18 - 12/20 雙人房）</p>
    </div>
  `;

  const updateModalInPlace = () => {
    const p = hotelInfo.gallery[currentIdx] || hotelInfo.gallery[0];
    const imgEl = document.getElementById('modal-hotel-img');
    const tagEl = document.getElementById('modal-hotel-tag');
    const titleEl = document.getElementById('modal-title');
    const thumbsEl = document.getElementById('modal-hotel-thumbs');
    if (imgEl) {
      imgEl.src = p.url;
      imgEl.alt = p.caption;
    }
    if (tagEl) tagEl.textContent = `📸 ${p.tag} (${currentIdx + 1} / ${total})`;
    if (titleEl) titleEl.textContent = p.caption;
    if (thumbsEl) {
      thumbsEl.querySelectorAll('.modal-thumb').forEach((t, i) => {
        t.classList.toggle('active', i === currentIdx);
      });
      const activeThumb = thumbsEl.querySelector('.modal-thumb.active');
      scrollItemIntoViewIfOut(thumbsEl, activeThumb, 16);
    }
    state.hotelPhotoIndex = currentIdx;
    updateHotelPhotoInPlace();
  };

  mount.querySelector('#modal-hotel-prev')?.addEventListener('click', () => {
    currentIdx = (currentIdx - 1 + total) % total;
    updateModalInPlace();
  });

  mount.querySelector('#modal-hotel-next')?.addEventListener('click', () => {
    currentIdx = (currentIdx + 1) % total;
    updateModalInPlace();
  });

  mount.querySelectorAll('[data-modal-hidx]').forEach((t) => {
    t.addEventListener('click', () => {
      currentIdx = Number(t.getAttribute('data-modal-hidx'));
      updateModalInPlace();
    });
  });

  const thumbsEl = document.getElementById('modal-hotel-thumbs');
  const activeModalThumb = thumbsEl?.querySelector('.modal-thumb.active');
  scrollItemIntoViewIfOut(thumbsEl, activeModalThumb, 16);
  modal.classList.remove('hidden');
  modal.setAttribute('aria-hidden', 'false');
}

// =========================================
// 1B. 渲染 TAB 2: Let's Relax Bangkok The Allez Sukhumvit 13 預約與套餐專區
// =========================================
function updateSpaPhotoInPlace() {
  const totalPhotos = spaBookingInfo.gallery.length;
  const idx = state.spaPhotoIndex;
  const currentPhoto = spaBookingInfo.gallery[idx] || spaBookingInfo.gallery[0];

  const mainImg = document.getElementById('spa-main-img');
  if (mainImg) {
    mainImg.src = currentPhoto.url;
    mainImg.alt = currentPhoto.caption;
    mainImg.setAttribute('data-open-spa-lightbox', String(idx));
  }

  const passThumb = document.getElementById('spa-pass-thumb-box');
  const passImg = document.getElementById('spa-pass-thumb-img');
  if (passThumb) passThumb.setAttribute('data-open-spa-lightbox', String(idx));
  if (passImg) passImg.src = currentPhoto.url;

  const mainTag = document.getElementById('spa-main-tag');
  if (mainTag) {
    mainTag.textContent = `📸 ${currentPhoto.tag} (${idx + 1} / ${totalPhotos})`;
  }

  const mainCaption = document.getElementById('spa-main-caption');
  if (mainCaption) {
    mainCaption.textContent = currentPhoto.caption;
  }

  const thumbStrip = document.getElementById('spa-thumb-strip');
  if (thumbStrip) {
    thumbStrip.querySelectorAll('.hotel-thumb-item').forEach((el, i) => {
      el.classList.toggle('active', i === idx);
    });
    const activeThumb = thumbStrip.querySelector('.hotel-thumb-item.active');
    scrollItemIntoViewIfOut(thumbStrip, activeThumb, 16);
  }

  const prevUrl = spaBookingInfo.gallery[(idx - 1 + totalPhotos) % totalPhotos]?.url;
  const nextUrl = spaBookingInfo.gallery[(idx + 1) % totalPhotos]?.url;
  preloadImages([prevUrl, nextUrl]);
}

function renderSpaBookingSection() {
  const mount = document.getElementById('spa-booking-mount');
  if (!mount) return;

  const totalPhotos = spaBookingInfo.gallery.length;
  const currentPhoto = spaBookingInfo.gallery[state.spaPhotoIndex] || spaBookingInfo.gallery[0];

  mount.innerHTML = `
    <div class="section-intro-bar">
      <div>
        <span class="section-eyebrow">SPA RESERVATION CONFIRMED・12/19 (SAT) AT 11:00</span>
        <h2 class="section-heading">💆‍♀️ SPA 預約資訊：${spaBookingInfo.branchName}</h2>
        <p class="section-desc">已完成雙人訂位與套餐選擇！預約「${spaBookingInfo.packageName}（${spaBookingInfo.packageNameEn}）」165 分鐘頂級舒筋草本熱敷套餐，從下榻飯店步行 5～7 分鐘即達。</p>
      </div>
    </div>

    <!-- 專屬 SPA 訂位憑證卡 -->
    <div class="stay-pass-banner" style="margin-bottom: 26px;">
      <div class="stay-pass-left">
        <div class="stay-pass-thumb" id="spa-pass-thumb-box" data-open-spa-lightbox="${state.spaPhotoIndex}">
          <img id="spa-pass-thumb-img" src="${currentPhoto.url}" alt="${spaBookingInfo.branchName}" />
          <span class="thumb-badge">已確認預約</span>
        </div>
        <div class="stay-pass-info">
          <div class="stay-pass-label">SPA BOOKING CONFIRMATION・雙人預約憑證</div>
          <h3 class="stay-pass-hotel">${spaBookingInfo.branchName}</h3>
          <div class="stay-pass-room">
            <span class="room-highlight">🌿 ${spaBookingInfo.packageName} (${spaBookingInfo.packageNameEn})・2 位</span>
            <span class="room-divider">｜</span>
            <button type="button" class="booking-no-chip" data-copy-text="${spaBookingInfo.bookingNo}" title="點擊複製訂位編號">
              Booking No: ${spaBookingInfo.bookingNo} 📋
            </button>
          </div>
        </div>
      </div>

      <div class="stay-pass-dates">
        <div class="date-box">
          <span class="date-label">DATE 預約日期</span>
          <strong class="date-value">${spaBookingInfo.bookingDate} <small>(${spaBookingInfo.bookingDay})</small></strong>
          <span class="date-sub">建議 10:45 報到</span>
        </div>
        <div class="date-arrow">
          <span class="nights-pill">165 MINS・雙人套餐</span>
          <div class="arrow-line"></div>
        </div>
        <div class="date-box">
          <span class="date-label">TIME 預約時段</span>
          <strong class="date-value">11:00 <small>AM</small></strong>
          <span class="date-sub">預計 13:45 結束</span>
        </div>
      </div>

      <div class="stay-pass-actions">
        <button type="button" class="btn btn-gold btn-sm" data-copy-text="${spaBookingInfo.bookingNo}">
          📋 複製訂位編號
        </button>
        <a href="${spaBookingInfo.googleMapsUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-glass btn-sm">
          📍 Google Maps
        </a>
      </div>
    </div>

    <!-- 分店與「天堂放鬆」套餐主展示卡 -->
    <div class="hotel-showcase-card">
      <div class="hotel-hero-grid">
        <!-- 左側：分店意境與療程步驟互動畫廊 -->
        <div class="hotel-gallery-stage">
          <div class="hotel-main-photo-wrap">
            <img
              id="spa-main-img"
              src="${currentPhoto.url}"
              alt="${currentPhoto.caption}"
              data-open-spa-lightbox="${state.spaPhotoIndex}"
              style="cursor: zoom-in;"
              title="點擊放大檢視照片"
            />
            <span class="hotel-photo-tag" id="spa-main-tag">📸 ${currentPhoto.tag} (${state.spaPhotoIndex + 1} / ${totalPhotos})</span>
            <button type="button" class="hotel-nav-arrow prev" id="spa-prev-btn" aria-label="上一張照片">‹</button>
            <button type="button" class="hotel-nav-arrow next" id="spa-next-btn" aria-label="下一張照片">›</button>
            <div class="hotel-photo-caption" id="spa-main-caption">${currentPhoto.caption}</div>
          </div>
          <div class="hotel-thumb-strip" id="spa-thumb-strip">
            ${spaBookingInfo.gallery
              .map(
                (item, idx) => `
              <div class="hotel-thumb-item ${idx === state.spaPhotoIndex ? 'active' : ''}" data-spa-photo-idx="${idx}" title="${item.caption}">
                <img src="${item.url}" alt="${item.tag}" loading="lazy" />
              </div>
            `
              )
              .join('')}
          </div>
        </div>

        <!-- 右側：分店與「天堂放鬆」套餐完整介紹 -->
        <div class="hotel-details-pane">
          <div>
            <span class="hotel-pane-eyebrow">✨ CONFIRMED SPA & PACKAGE・分店與套餐介紹</span>
            <h2 class="hotel-pane-title">${spaBookingInfo.branchName}</h2>
            <p class="hotel-pane-thai">${spaBookingInfo.branchNameZh}｜${spaBookingInfo.btsAccess}</p>

            <div class="room-spotlight-box">
              <div class="room-spotlight-header">
                <span class="room-spotlight-name">🌿 「${spaBookingInfo.packageName}」套餐 (${spaBookingInfo.packageNameEn})</span>
                <span class="room-spotlight-badge">Booking No: ${spaBookingInfo.bookingNo}</span>
              </div>
              <div class="room-spotlight-meta">
                <span>📅 訂位時間：<strong>${spaBookingInfo.bookingDate} (${spaBookingInfo.bookingDay}) 上午 ${spaBookingInfo.bookingTime}</strong></span>
                <span>👥 預約人數：<strong>${spaBookingInfo.guests}</strong></span>
                <span>⏱️ 套餐時長：<strong>${spaBookingInfo.packageDuration}</strong></span>
                <span>💆 療程內容：<strong>45 分鐘足底穴位 ＋ 120 分鐘無油泰式舒筋＆草本球熱敷</strong></span>
              </div>
            </div>

            <p class="hotel-desc-text">${spaBookingInfo.description}</p>

            <div class="hotel-address-box">
              <strong>📍 分店地址：</strong>${spaBookingInfo.address}<br/>
              <strong>🏢 所在樓層：</strong>${spaBookingInfo.landmarkNote}<br/>
              <strong>🚶 飯店出發交通：</strong>${spaBookingInfo.distanceFromHotel}<br/>
              <strong>🕒 營業時間：</strong>${spaBookingInfo.openingHours}｜<strong>☎️ 電話：</strong>${spaBookingInfo.phone}
            </div>
          </div>

          <div class="hotel-action-row">
            <a href="${spaBookingInfo.branchWebsiteUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-emerald">
              🌐 The Allez 分店官網
            </a>
            <a href="${spaBookingInfo.packageReferenceUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-outline">
              📜 天堂放鬆套餐參考頁
            </a>
            <a href="${spaBookingInfo.googleMapsUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-gold">
              📍 Google Maps 導航
            </a>
            <button type="button" class="btn btn-outline" data-copy-text="${spaBookingInfo.bookingNo}">
              📋 複製訂位編號 (${spaBookingInfo.bookingNo})
            </button>
            <button type="button" class="btn btn-outline" data-copy-text="${spaBookingInfo.grabSearch}">
              🚕 複製店名叫 Grab
            </button>
          </div>
        </div>
      </div>

      <!-- 下方：「天堂放鬆」套餐規格與當日 165 分鐘體驗時間軸 -->
      <div class="hotel-specs-section">
        <h3 class="specs-section-title">✨ 「${spaBookingInfo.packageName} (${spaBookingInfo.packageNameEn})」雙人套餐規格總覽</h3>
        <div class="room-specs-grid">
          ${spaBookingInfo.packageSpecs
            .map(
              (spec) => `
            <div class="spec-item-card">
              <div class="spec-icon">${spec.icon}</div>
              <div>
                <div class="spec-label">${spec.label}</div>
                <div class="spec-value">${spec.value}</div>
              </div>
            </div>
          `
            )
            .join('')}
        </div>

        <h3 class="specs-section-title">🕚 12/19 (六) 當日體驗流程與行前提醒</h3>
        <div class="facilities-grid">
          ${spaBookingInfo.timelineSteps
            .map(
              (step) => `
            <div class="facility-card">
              <h4>${step.title}</h4>
              <p>${step.desc}</p>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    </div>
  `;

  document.getElementById('spa-prev-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    state.spaPhotoIndex = (state.spaPhotoIndex - 1 + totalPhotos) % totalPhotos;
    updateSpaPhotoInPlace();
  });

  document.getElementById('spa-next-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    state.spaPhotoIndex = (state.spaPhotoIndex + 1) % totalPhotos;
    updateSpaPhotoInPlace();
  });

  mount.querySelectorAll('[data-spa-photo-idx]').forEach((thumb) => {
    thumb.addEventListener('click', () => {
      state.spaPhotoIndex = Number(thumb.getAttribute('data-spa-photo-idx'));
      updateSpaPhotoInPlace();
    });
  });

  mount.addEventListener('click', (e) => {
    const lightboxTrigger = e.target.closest('[data-open-spa-lightbox]');
    if (lightboxTrigger) {
      const idx = Number(lightboxTrigger.getAttribute('data-open-spa-lightbox'));
      openSpaLightboxModal(idx);
    }
  });
}

function openSpaLightboxModal(startIndex = 0) {
  let currentIdx = startIndex;
  const total = spaBookingInfo.gallery.length;
  const modal = document.getElementById('detail-modal');
  const mount = document.getElementById('modal-body-mount');
  if (!modal || !mount) return;

  const photo = spaBookingInfo.gallery[currentIdx] || spaBookingInfo.gallery[0];
  mount.innerHTML = `
    <div class="modal-gallery-main">
      <img id="modal-spa-img" src="${photo.url}" alt="${photo.caption}" />
      <button type="button" class="hotel-nav-arrow prev" id="modal-spa-prev" aria-label="上一張">‹</button>
      <button type="button" class="hotel-nav-arrow next" id="modal-spa-next" aria-label="下一張">›</button>
      <span class="hotel-photo-tag" id="modal-spa-tag">📸 ${photo.tag} (${currentIdx + 1} / ${total})</span>
    </div>
    <div class="modal-thumbs" id="modal-spa-thumbs">
      ${spaBookingInfo.gallery
        .map(
          (item, idx) => `
        <div class="modal-thumb ${idx === currentIdx ? 'active' : ''}" data-modal-sidx="${idx}" style="flex-shrink:0;">
          <img src="${item.url}" alt="${item.tag}" loading="lazy" />
        </div>
      `
        )
        .join('')}
    </div>
    <div class="modal-content-pad">
      <h3 id="modal-title" class="venue-title" style="font-size:1.25rem;margin-bottom:6px;">${photo.caption}</h3>
      <p class="venue-subtitle" style="margin-bottom:0;">${spaBookingInfo.branchName} — 雙人「${spaBookingInfo.packageName}」套餐（12/19 11:00｜Booking No: ${spaBookingInfo.bookingNo}）</p>
    </div>
  `;

  const updateModalInPlace = () => {
    const p = spaBookingInfo.gallery[currentIdx] || spaBookingInfo.gallery[0];
    const imgEl = document.getElementById('modal-spa-img');
    const tagEl = document.getElementById('modal-spa-tag');
    const titleEl = document.getElementById('modal-title');
    const thumbsEl = document.getElementById('modal-spa-thumbs');
    if (imgEl) {
      imgEl.src = p.url;
      imgEl.alt = p.caption;
    }
    if (tagEl) tagEl.textContent = `📸 ${p.tag} (${currentIdx + 1} / ${total})`;
    if (titleEl) titleEl.textContent = p.caption;
    if (thumbsEl) {
      thumbsEl.querySelectorAll('.modal-thumb').forEach((t, i) => {
        t.classList.toggle('active', i === currentIdx);
      });
      const activeThumb = thumbsEl.querySelector('.modal-thumb.active');
      scrollItemIntoViewIfOut(thumbsEl, activeThumb, 16);
    }
    state.spaPhotoIndex = currentIdx;
    updateSpaPhotoInPlace();
  };

  mount.querySelector('#modal-spa-prev')?.addEventListener('click', () => {
    currentIdx = (currentIdx - 1 + total) % total;
    updateModalInPlace();
  });

  mount.querySelector('#modal-spa-next')?.addEventListener('click', () => {
    currentIdx = (currentIdx + 1) % total;
    updateModalInPlace();
  });

  mount.querySelectorAll('[data-modal-sidx]').forEach((t) => {
    t.addEventListener('click', () => {
      currentIdx = Number(t.getAttribute('data-modal-sidx'));
      updateModalInPlace();
    });
  });

  const thumbsEl = document.getElementById('modal-spa-thumbs');
  const activeModalThumb = thumbsEl?.querySelector('.modal-thumb.active');
  scrollItemIntoViewIfOut(thumbsEl, activeModalThumb, 16);
  modal.classList.remove('hidden');
  modal.setAttribute('aria-hidden', 'false');
}

// =========================================
// 1C. 渲染 TAB 3: Supanniga Eating Room Thonglor 餐廳預約與 2026 完整菜單專區
// =========================================
function updateDiningMenuInPlace() {
  const pages = diningBookingInfo.menuPages;
  const totalPages = pages.length;
  const idx = state.diningMenuIndex;
  const current = pages[idx] || pages[0];

  const mainImg = document.getElementById('dining-main-img');
  if (mainImg) {
    mainImg.src = current.url;
    mainImg.alt = current.caption;
    mainImg.setAttribute('data-open-dining-lightbox', String(idx));
  }

  const passThumb = document.getElementById('dining-pass-thumb-box');
  const passImg = document.getElementById('dining-pass-thumb-img');
  if (passThumb) passThumb.setAttribute('data-open-dining-lightbox', String(idx));
  if (passImg) passImg.src = current.url;

  const mainTag = document.getElementById('dining-main-tag');
  if (mainTag) {
    mainTag.textContent = `📖 ${current.tag} (${idx + 1} / ${totalPages})`;
  }

  const mainCaption = document.getElementById('dining-main-caption');
  if (mainCaption) {
    mainCaption.textContent = current.caption;
  }

  const thumbStrip = document.getElementById('dining-thumb-strip');
  if (thumbStrip) {
    thumbStrip.querySelectorAll('.hotel-thumb-item').forEach((el, i) => {
      el.classList.toggle('active', i === idx);
    });
    const activeThumb = thumbStrip.querySelector('.hotel-thumb-item.active');
    scrollItemIntoViewIfOut(thumbStrip, activeThumb, 16);
  }

  const prevUrl = pages[(idx - 1 + totalPages) % totalPages]?.url;
  const nextUrl = pages[(idx + 1) % totalPages]?.url;
  preloadImages([prevUrl, nextUrl]);
}

function renderDiningBookingSection() {
  const mount = document.getElementById('dining-booking-mount');
  if (!mount) return;

  const pages = diningBookingInfo.menuPages;
  const totalPages = pages.length;
  const current = pages[state.diningMenuIndex] || pages[0];

  const filteredMenuPages = pages
    .map((item, index) => ({ ...item, originalIndex: index }))
    .filter((item) => state.diningMenuFilter === 'all' || item.group === state.diningMenuFilter);

  mount.innerHTML = `
    <div class="section-intro-bar">
      <div>
        <span class="section-eyebrow">DINING RESERVATION CONFIRMED・SAT, DEC 19, 2026 AT 2:00 PM</span>
        <h2 class="section-heading">🍴 餐廳預約資訊：${diningBookingInfo.restaurantName}</h2>
        <p class="section-desc">已完成 12/19 (六) 下午 2:00 PM 米其林午宴訂位！完美銜接 13:45 結束的 Let's Relax SPA，下方已完整擷取內建 2026 最新 40 頁官方高畫質菜單圖輯。</p>
      </div>
    </div>

    <!-- 專屬餐廳訂位憑證卡 -->
    <div class="stay-pass-banner" style="margin-bottom: 26px;">
      <div class="stay-pass-left">
        <div class="stay-pass-thumb" id="dining-pass-thumb-box" data-open-dining-lightbox="${state.diningMenuIndex}">
          <img id="dining-pass-thumb-img" src="${current.url}" alt="${diningBookingInfo.restaurantName}" />
          <span class="thumb-badge">已預約餐廳</span>
        </div>
        <div class="stay-pass-info">
          <div class="stay-pass-label">RESTAURANT RESERVATION・餐廳訂位憑證</div>
          <h3 class="stay-pass-hotel">${diningBookingInfo.restaurantName}</h3>
          <div class="stay-pass-room">
            <span class="room-highlight">${diningBookingInfo.awardBadge}</span>
            <span class="room-divider">｜</span>
            <span>📍 ${diningBookingInfo.area}</span>
          </div>
        </div>
      </div>

      <div class="stay-pass-dates">
        <div class="date-box">
          <span class="date-label">DATE 預約日期</span>
          <strong class="date-value">${diningBookingInfo.bookingDate} <small>(${diningBookingInfo.bookingDay})</small></strong>
          <span class="date-sub">Dec 19, 2026</span>
        </div>
        <div class="date-arrow">
          <span class="nights-pill">SPA 後無縫銜接</span>
          <div class="arrow-line"></div>
        </div>
        <div class="date-box">
          <span class="date-label">TIME 訂位時間</span>
          <strong class="date-value">2:00 <small>PM</small></strong>
          <span class="date-sub">14:00 午宴時段</span>
        </div>
      </div>

      <div class="stay-pass-actions">
        <a href="${diningBookingInfo.menuPdfUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-gold btn-sm">
          📄 官方菜單 PDF
        </a>
        <a href="${diningBookingInfo.googleMapsUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-glass btn-sm">
          📍 Google Maps
        </a>
      </div>
    </div>

    <!-- 餐廳資訊 ＆ 2026 官方菜單即時翻頁器 -->
    <div class="hotel-showcase-card">
      <div class="hotel-hero-grid">
        <!-- 左側：A4 直式無裁切高畫質菜單翻頁舞台 -->
        <div class="hotel-gallery-stage">
          <div class="hotel-main-photo-wrap menu-portrait-stage">
            <img
              id="dining-main-img"
              src="${current.url}"
              alt="${current.caption}"
              data-open-dining-lightbox="${state.diningMenuIndex}"
              style="cursor: zoom-in;"
              title="點擊開啟全螢幕高畫質菜單放大檢視"
            />
            <span class="hotel-photo-tag" id="dining-main-tag">📖 ${current.tag} (${state.diningMenuIndex + 1} / ${totalPages})</span>
            <button type="button" class="hotel-nav-arrow prev" id="dining-prev-btn" aria-label="上一頁菜單">‹</button>
            <button type="button" class="hotel-nav-arrow next" id="dining-next-btn" aria-label="下一頁菜單">›</button>
            <div class="hotel-photo-caption" id="dining-main-caption">${current.caption}</div>
          </div>
          <div class="hotel-thumb-strip" id="dining-thumb-strip">
            ${pages
              .map(
                (item, idx) => `
              <div class="hotel-thumb-item menu-thumb-portrait ${idx === state.diningMenuIndex ? 'active' : ''}" data-dining-menu-idx="${idx}" title="${item.caption}">
                <img src="${item.url}" alt="${item.tag}" loading="lazy" />
              </div>
            `
              )
              .join('')}
          </div>
        </div>

        <!-- 右側：餐廳預約詳情與必點推薦 -->
        <div class="hotel-details-pane">
          <div>
            <span class="hotel-pane-eyebrow">📕 MICHELIN SELECTED DINING・米其林入選預約午宴</span>
            <h2 class="hotel-pane-title">${diningBookingInfo.restaurantName}</h2>
            <p class="hotel-pane-thai">${diningBookingInfo.restaurantNameZh}</p>

            <div class="room-spotlight-box">
              <div class="room-spotlight-header">
                <span class="room-spotlight-name">🗓️ ${diningBookingInfo.bookingDateFull}・${diningBookingInfo.bookingTime}</span>
                <span class="room-spotlight-badge">14:00 已預約席次</span>
              </div>
              <div class="room-spotlight-meta">
                <span>🚕 動線銜接：<strong>13:45 SPA 結束後搭 Grab 約 12–15 分鐘直達</strong></span>
                <span>📖 內建菜單：<strong>2026 通羅店官方完整 40 頁高畫質菜單（點擊左圖可放大）</strong></span>
                <span>💳 計價備註：<strong>${diningBookingInfo.priceNote}</strong></span>
              </div>
            </div>

            <p class="hotel-desc-text">${diningBookingInfo.description}</p>

            <div class="hotel-address-box">
              <strong>📍 餐廳地址：</strong>${diningBookingInfo.address}<br/>
              <strong>🚆 空鐵交通：</strong>${diningBookingInfo.btsAccess}<br/>
              <strong>🚕 前一站出發：</strong>${diningBookingInfo.distanceFromSpa}<br/>
              <strong>🕒 營業時間：</strong>${diningBookingInfo.openingHours}｜<strong>☎️ 電話：</strong>${diningBookingInfo.phone}
            </div>
          </div>

          <div class="hotel-action-row">
            <a href="${diningBookingInfo.officialWebsiteUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-emerald">
              🌐 Supanniga 官方網站
            </a>
            <a href="${diningBookingInfo.menuPdfUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-outline">
              📄 開啟 2026 菜單 PDF 原檔
            </a>
            <a href="${diningBookingInfo.googleMapsUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-gold">
              📍 Google Maps 導航
            </a>
            <button type="button" class="btn btn-outline" data-copy-text="${diningBookingInfo.grabSearch}">
              🚕 複製店名叫 Grab
            </button>
          </div>
        </div>
      </div>

      <!-- 下方：2026 菜單必點招牌菜色（含頁碼與價格）＆ 用餐攻略 -->
      <div class="hotel-specs-section">
        <h3 class="specs-section-title">✨ 2026 通羅店菜單必點招牌推薦（附對應頁碼與價格）</h3>
        <div class="room-specs-grid">
          ${diningBookingInfo.signatureDishes
            .map(
              (dish) => `
            <div class="spec-item-card">
              <div class="spec-icon">${dish.icon}</div>
              <div>
                <div class="spec-label">${dish.label}</div>
                <div class="spec-value">${dish.value}</div>
              </div>
            </div>
          `
            )
            .join('')}
        </div>

        <h3 class="specs-section-title">🍽️ 12/19 (六) 交通銜接與點餐黃金組合建議</h3>
        <div class="facilities-grid">
          ${diningBookingInfo.diningTips
            .map(
              (tip) => `
            <div class="facility-card">
              <h4>${tip.title}</h4>
              <p>${tip.desc}</p>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    </div>

    <!-- 40 頁完整 2026 官方菜單截圖總覽專區（支援分類快選與點擊全螢幕放大） -->
    <div class="section-intro-bar" style="margin-top: 36px;">
      <div>
        <span class="section-eyebrow">OFFICIAL 2026 MENU GALLERY・40 HIGH-RES PAGES</span>
        <h2 class="section-heading">📖 Supanniga Thonglor 2026 官方完整菜單圖輯（共 ${totalPages} 頁）</h2>
        <p class="section-desc">已將官方 PDF 完整轉為高解析無裁切圖片！可依料理類別快速篩選，點擊任一頁菜單即可開啟大圖燈箱看清楚每道菜色照片與泰銖價格。</p>
      </div>
      <div class="filter-pills" id="dining-menu-filter-pills">
        <button class="filter-pill ${state.diningMenuFilter === 'all' ? 'active' : ''}" data-mfilter="all">全部菜單 (${totalPages})</button>
        <button class="filter-pill ${state.diningMenuFilter === 'signature' ? 'active' : ''}" data-mfilter="signature">⭐ 米其林招牌＆蟹蝦海鮮 (6)</button>
        <button class="filter-pill ${state.diningMenuFilter === 'appetizer' ? 'active' : ''}" data-mfilter="appetizer">🍊 開胃前菜・沙拉・沾醬 (6)</button>
        <button class="filter-pill ${state.diningMenuFilter === 'main' ? 'active' : ''}" data-mfilter="main">🥘 咖哩・炭烤和牛・熱炒主食 (10)</button>
        <button class="filter-pill ${state.diningMenuFilter === 'dessert_drink' ? 'active' : ''}" data-mfilter="dessert_drink">🥥 甜點・創意調酒・茶飲 (12)</button>
        <button class="filter-pill ${state.diningMenuFilter === 'story' ? 'active' : ''}" data-mfilter="story">📖 封面與品牌故事 (6)</button>
      </div>
    </div>

    <div class="menu-full-gallery-grid" id="dining-full-menu-grid">
      ${filteredMenuPages
        .map(
          (item) => `
        <div class="hotel-gallery-card" data-open-dining-lightbox="${item.originalIndex}">
          <div class="hotel-gallery-img-wrap menu-card-img-wrap">
            <img src="${item.url}" alt="${item.caption}" loading="lazy" />
            <span class="hotel-gallery-num">P.${String(item.page).padStart(2, '0')}</span>
            <span class="hotel-gallery-tag">${item.tag}</span>
          </div>
          <div class="hotel-gallery-card-caption">${item.caption}</div>
        </div>
      `
        )
        .join('')}
    </div>
  `;

  document.getElementById('dining-prev-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    state.diningMenuIndex = (state.diningMenuIndex - 1 + totalPages) % totalPages;
    updateDiningMenuInPlace();
  });

  document.getElementById('dining-next-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    state.diningMenuIndex = (state.diningMenuIndex + 1) % totalPages;
    updateDiningMenuInPlace();
  });

  mount.querySelectorAll('[data-dining-menu-idx]').forEach((thumb) => {
    thumb.addEventListener('click', () => {
      state.diningMenuIndex = Number(thumb.getAttribute('data-dining-menu-idx'));
      updateDiningMenuInPlace();
    });
  });

  mount.querySelectorAll('[data-mfilter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.diningMenuFilter = btn.getAttribute('data-mfilter') || 'all';
      mount.querySelectorAll('[data-mfilter]').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-mfilter') === state.diningMenuFilter);
      });
      const gridEl = document.getElementById('dining-full-menu-grid');
      if (gridEl) {
        const nextFiltered = pages
          .map((item, index) => ({ ...item, originalIndex: index }))
          .filter((item) => state.diningMenuFilter === 'all' || item.group === state.diningMenuFilter);
        gridEl.innerHTML = nextFiltered
          .map(
            (item) => `
          <div class="hotel-gallery-card" data-open-dining-lightbox="${item.originalIndex}">
            <div class="hotel-gallery-img-wrap menu-card-img-wrap">
              <img src="${item.url}" alt="${item.caption}" loading="lazy" />
              <span class="hotel-gallery-num">P.${String(item.page).padStart(2, '0')}</span>
              <span class="hotel-gallery-tag">${item.tag}</span>
            </div>
            <div class="hotel-gallery-card-caption">${item.caption}</div>
          </div>
        `
          )
          .join('');
      }
    });
  });

  mount.addEventListener('click', (e) => {
    const lightboxTrigger = e.target.closest('[data-open-dining-lightbox]');
    if (lightboxTrigger) {
      const idx = Number(lightboxTrigger.getAttribute('data-open-dining-lightbox'));
      openDiningMenuLightboxModal(idx);
    }
  });
}

function openDiningMenuLightboxModal(startIndex = 0) {
  let currentIdx = startIndex;
  const pages = diningBookingInfo.menuPages;
  const total = pages.length;
  const modal = document.getElementById('detail-modal');
  const mount = document.getElementById('modal-body-mount');
  if (!modal || !mount) return;

  const pageItem = pages[currentIdx] || pages[0];
  mount.innerHTML = `
    <div class="modal-gallery-main modal-menu-portrait">
      <img id="modal-dining-img" src="${pageItem.url}" alt="${pageItem.caption}" />
      <button type="button" class="hotel-nav-arrow prev" id="modal-dining-prev" aria-label="上一頁">‹</button>
      <button type="button" class="hotel-nav-arrow next" id="modal-dining-next" aria-label="下一頁">›</button>
      <span class="hotel-photo-tag" id="modal-dining-tag">📖 ${pageItem.tag} (${currentIdx + 1} / ${total})</span>
    </div>
    <div class="modal-thumbs" id="modal-dining-thumbs">
      ${pages
        .map(
          (item, idx) => `
        <div class="modal-thumb ${idx === currentIdx ? 'active' : ''}" data-modal-didx="${idx}" style="flex-shrink:0;width:50px;height:70px;">
          <img src="${item.url}" alt="${item.tag}" loading="lazy" />
        </div>
      `
        )
        .join('')}
    </div>
    <div class="modal-content-pad">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
        <div>
          <h3 id="modal-title" class="venue-title" style="font-size:1.18rem;margin-bottom:4px;">${pageItem.caption}</h3>
          <p class="venue-subtitle" style="margin-bottom:0;">${diningBookingInfo.restaurantName} — 預約時段：${diningBookingInfo.bookingDateFull}, ${diningBookingInfo.bookingTime}</p>
        </div>
        <a href="${diningBookingInfo.menuPdfUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">
          📄 開啟原始 PDF
        </a>
      </div>
    </div>
  `;

  const updateModalInPlace = () => {
    const p = pages[currentIdx] || pages[0];
    const imgEl = document.getElementById('modal-dining-img');
    const tagEl = document.getElementById('modal-dining-tag');
    const titleEl = document.getElementById('modal-title');
    const thumbsEl = document.getElementById('modal-dining-thumbs');
    if (imgEl) {
      imgEl.src = p.url;
      imgEl.alt = p.caption;
    }
    if (tagEl) tagEl.textContent = `📖 ${p.tag} (${currentIdx + 1} / ${total})`;
    if (titleEl) titleEl.textContent = p.caption;
    if (thumbsEl) {
      thumbsEl.querySelectorAll('.modal-thumb').forEach((t, i) => {
        t.classList.toggle('active', i === currentIdx);
      });
      const activeThumb = thumbsEl.querySelector('.modal-thumb.active');
      scrollItemIntoViewIfOut(thumbsEl, activeThumb, 16);
    }
    state.diningMenuIndex = currentIdx;
    updateDiningMenuInPlace();
  };

  mount.querySelector('#modal-dining-prev')?.addEventListener('click', () => {
    currentIdx = (currentIdx - 1 + total) % total;
    updateModalInPlace();
  });

  mount.querySelector('#modal-dining-next')?.addEventListener('click', () => {
    currentIdx = (currentIdx + 1 + total) % total;
    updateModalInPlace();
  });

  mount.querySelectorAll('[data-modal-didx]').forEach((t) => {
    t.addEventListener('click', () => {
      currentIdx = Number(t.getAttribute('data-modal-didx'));
      updateModalInPlace();
    });
  });

  const thumbsEl = document.getElementById('modal-dining-thumbs');
  const activeModalThumb = thumbsEl?.querySelector('.modal-thumb.active');
  scrollItemIntoViewIfOut(thumbsEl, activeModalThumb, 16);
  modal.classList.remove('hidden');
  modal.setAttribute('aria-hidden', 'false');
}

// =========================================
// 2. 渲染警告橫幅 (歇業與避雷提醒)
// =========================================
function renderWarnings() {
  const michelinWarnMount = document.getElementById('michelin-warning-mount');
  if (michelinWarnMount) {
    michelinWarnMount.innerHTML = `
      <div class="warning-callout">
        <div class="warning-icon">⚠️</div>
        <div class="warning-body">
          <h4>${michelinWarning.title}</h4>
          <ul>
            ${michelinWarning.items.map((item) => `<li>${item}</li>`).join('')}
          </ul>
        </div>
      </div>
    `;
  }

  const cannabisWarnMount = document.getElementById('cannabis-warning-mount');
  if (cannabisWarnMount) {
    cannabisWarnMount.innerHTML = `
      <div class="warning-callout">
        <div class="warning-icon">⚠️</div>
        <div class="warning-body">
          <h4>${cannabisWarning.title}</h4>
          <p>${cannabisWarning.content}</p>
        </div>
      </div>
    `;
  }
}

// =========================================
// 3. 通用店家卡片 HTML 生成器
// =========================================
function createVenueCardHTML(item) {
  const isSaved = state.savedIds.includes(item.id);

  let awardBadgeHTML = '';
  if (item.category === 'michelin') {
    const awardClass =
      item.awardType === 'star' ? 'award-star' : item.awardType === 'bib' ? 'award-bib' : 'award-selected';
    awardBadgeHTML = `<div class="venue-award-banner ${awardClass}">🏆 ${item.award}</div>`;
  } else if (item.category === 'cannabis' && item.badge) {
    awardBadgeHTML = `<div class="venue-award-banner award-cannabis">${item.badge}</div>`;
  }

  const subTitleHTML = item.subName ? `<div class="venue-subtitle">${item.subName}</div>` : '';

  const firstRowLabel =
    item.category === 'michelin' ? '🍴 必點招牌 / 料理特色' : item.category === 'cannabis' ? '🌿 經營背景與特色優勢' : '✨ 主打特色';

  return `
    <article class="venue-card" data-venue-id="${item.id}">
      <div>
        <div class="venue-media" data-open-modal="${item.id}" title="點擊查看大圖與完整資訊">
          <img
            src="${item.image}"
            alt="${item.name}"
            loading="lazy"
            onerror="this.onerror=null;this.src='${item.fallbackImage}';"
          />
          <div class="venue-media-overlay"></div>
          <span class="venue-num-badge">#${String(item.number).padStart(2, '0')}</span>
          <button
            type="button"
            class="venue-save-btn ${isSaved ? 'saved' : ''}"
            data-toggle-save="${item.id}"
            title="${isSaved ? '從收藏移除' : '加入我的行程收藏'}"
          >
            ${isSaved ? '♥ 已收藏' : '♡ 收藏'}
          </button>
          <span class="venue-distance-pill">${item.distanceBadge}</span>
          <span class="venue-area-pill">📍 ${item.area}</span>
        </div>

        <div class="venue-content">
          ${awardBadgeHTML}
          <h3 class="venue-title">${item.name}</h3>
          ${subTitleHTML}

          <div class="venue-tags">
            ${(item.tags || []).map((t) => `<span class="venue-tag">${t}</span>`).join('')}
          </div>

          <div class="venue-info-list">
            <div class="info-row">
              <strong>🚕 距離與交通</strong>
              <span>${item.distanceDetail}</span>
            </div>
            <div class="info-row">
              <strong>${firstRowLabel}</strong>
              <span>${item.highlight}</span>
            </div>
            ${
              item.noteText
                ? `
            <div class="info-row">
              <strong>💡 ${item.noteLabel || '重點提示'}</strong>
              <span>${item.noteText}</span>
            </div>
            `
                : ''
            }
          </div>
        </div>
      </div>

      <div class="venue-footer">
        <div class="venue-links">
          <a href="${item.websiteUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-emerald btn-sm btn-flex">
            🌐 ${item.websiteLabel || '官方網站'}
          </a>
          <a href="${item.mapsUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-gold btn-sm btn-flex">
            📍 Google Maps
          </a>
        </div>
        <div class="venue-links">
          <button type="button" class="btn btn-outline btn-sm btn-flex" data-open-modal="${item.id}">
            🖼️ 查看圖輯與詳情
          </button>
          <button type="button" class="btn btn-outline btn-sm btn-flex" data-copy-text="${item.grabSearch || item.name}">
            🚕 複製店名叫 Grab
          </button>
        </div>
      </div>
    </article>
  `;
}

// =========================================
// 4. 互動式分類主視窗舞台 (左右滑動選店 & 店內多圖流暢切換)
// =========================================
function getShortVenueName(itemOrName) {
  if (!itemOrName) return '';
  if (typeof itemOrName === 'object') {
    if (itemOrName.shortName) return itemOrName.shortName;
    return getShortVenueName(itemOrName.name || '');
  }
  return String(itemOrName).split(' – ')[0].split(' - ')[0].split('（')[0].trim();
}

function buildSpotlightStageHTML(categoryKey, items, currentIdx) {
  const item = items[currentIdx];
  const photos = item.gallery && item.gallery.length ? item.gallery : [item.image];
  let photoIdx = state.spotlightPhotoIdx[categoryKey] || 0;
  if (photoIdx >= photos.length || photoIdx < 0) {
    photoIdx = 0;
    state.spotlightPhotoIdx[categoryKey] = 0;
  }
  const activePhoto = photos[photoIdx] || item.image;
  const isSaved = state.savedIds.includes(item.id);

  const prevIdx = (currentIdx - 1 + items.length) % items.length;
  const nextIdx = (currentIdx + 1) % items.length;
  const prevItem = items[prevIdx];
  const nextItem = items[nextIdx];

  let badgeBannerHTML = '';
  if (item.category === 'michelin') {
    const awardClass =
      item.awardType === 'star' ? 'award-star' : item.awardType === 'bib' ? 'award-bib' : 'award-selected';
    badgeBannerHTML = `<span class="venue-award-banner ${awardClass}">🏆 ${item.award}</span>`;
  } else if (item.badge) {
    badgeBannerHTML = `<span class="venue-award-banner award-cannabis">${item.badge}</span>`;
  } else {
    badgeBannerHTML = `<span class="venue-award-banner award-cannabis">💆‍♀️ 精選頂級 SPA 名店 #${String(item.number).padStart(2, '0')}</span>`;
  }

  const firstRowLabel =
    item.category === 'michelin'
      ? '🍴 必點招牌與料理特色'
      : item.category === 'cannabis'
      ? '🌿 經營背景與特色優勢'
      : '✨ 主打特色與必去亮點';

  const hasMultiPhotos = photos.length > 1;

  return `
    <div class="hotel-gallery-stage">
      <div class="hotel-main-photo-wrap">
        <img
          id="spot-main-img-${categoryKey}"
          src="${activePhoto}"
          alt="${item.name}"
          data-open-modal="${item.id}"
          style="cursor: zoom-in;"
          title="點擊放大檢視高畫質大圖"
          onerror="this.onerror=null;this.src='${item.fallbackImage || item.image}';"
        />
        <span class="hotel-photo-tag" id="spot-photo-badge-${categoryKey}">
          📸 實景 ${photoIdx + 1} / ${photos.length}｜#${String(currentIdx + 1).padStart(2, '0')} ${getShortVenueName(item)}
        </span>
        <button
          type="button"
          class="venue-save-btn ${isSaved ? 'saved' : ''}"
          data-toggle-save="${item.id}"
          style="top: 14px; right: 14px; z-index: 6;"
        >
          ${isSaved ? '♥ 已收藏' : '♡ 收藏'}
        </button>
        <button
          type="button"
          class="hotel-nav-arrow prev"
          ${hasMultiPhotos ? `data-spot-photo-prev="${categoryKey}" title="上一張店內實景照片"` : `data-spot-prev="${categoryKey}" title="上一間店：${prevItem.name}"`}
          aria-label="上一張照片"
        >‹</button>
        <button
          type="button"
          class="hotel-nav-arrow next"
          ${hasMultiPhotos ? `data-spot-photo-next="${categoryKey}" title="下一張店內實景照片"` : `data-spot-next="${categoryKey}" title="下一間店：${nextItem.name}"`}
          aria-label="下一張照片"
        >›</button>
        <div class="hotel-photo-caption" id="spot-photo-caption-${categoryKey}">
          <span>${item.distanceBadge} — ${getShortVenueName(item)}（照片 ${photoIdx + 1} / ${photos.length}）</span>
        </div>
      </div>

      <!-- 底部：該店每一張照片縮圖切換列 + 快速跳店/放大按鈕 -->
      <div class="spotlight-subbar">
        <div class="spotlight-subphotos" id="spot-subphotos-${categoryKey}">
          ${photos
            .map(
              (pUrl, pIdx) => `
            <div
              class="hotel-thumb-item ${pIdx === photoIdx ? 'active' : ''}"
              data-spot-photo-cat="${categoryKey}"
              data-spot-photo-idx="${pIdx}"
              title="查看第 ${pIdx + 1} 張實景照片"
            >
              <img src="${pUrl}" alt="${item.name} 照片 ${pIdx + 1}" onerror="this.onerror=null;this.src='${item.fallbackImage || item.image}';" />
            </div>
          `
            )
            .join('')}
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
          <button type="button" class="spotlight-zoom-btn" data-spot-prev="${categoryKey}" title="切換至上一間：${getShortVenueName(prevItem)}">
            ⏮ 上一間
          </button>
          <button type="button" class="spotlight-zoom-btn" data-spot-next="${categoryKey}" title="切換至下一間：${getShortVenueName(nextItem)}">
            下一間 ⏭
          </button>
          <button type="button" class="spotlight-zoom-btn" data-open-modal="${item.id}">
            🔍 放大 (${photos.length})
          </button>
        </div>
      </div>
    </div>

    <!-- 右側：選中店家的完整攻略資訊 -->
    <div class="hotel-details-pane spotlight-details-pane">
      <div>
        <div class="spotlight-badge-row">
          ${badgeBannerHTML}
          <span class="spotlight-distance-chip">${item.distanceBadge}</span>
        </div>

        <h2 class="hotel-pane-title" style="font-size: 1.65rem; margin-bottom: 4px;">${item.name}</h2>
        <p class="hotel-pane-thai">${item.subName ? `${item.subName}｜📍 ${item.area}` : `📍 所在區域：${item.area}`}</p>

        ${
          item.tags && item.tags.length
            ? `
          <div class="venue-tags" style="margin-bottom: 16px;">
            ${item.tags.map((t) => `<span class="venue-tag">${t}</span>`).join('')}
          </div>
        `
            : ''
        }

        <div class="venue-info-list" style="margin-bottom: 18px;">
          <div class="info-row">
            <strong>🚕 距離與交通（從 Travelodge Sukhumvit 11 出發）</strong>
            <span>${item.distanceDetail}</span>
          </div>
          <div class="info-row">
            <strong>${firstRowLabel}</strong>
            <span>${item.highlight}</span>
          </div>
          ${
            item.noteText
              ? `
          <div class="info-row">
            <strong>💡 ${item.noteLabel || '重點提示'}</strong>
            <span>${item.noteText}</span>
          </div>
          `
              : ''
          }
        </div>
      </div>

      <div>
        <div class="hotel-action-row" style="margin-bottom: 16px;">
          <a href="${item.websiteUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-emerald">
            🌐 ${item.websiteLabel || '官方網站'}
          </a>
          <a href="${item.mapsUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-gold">
            📍 Google Maps 導航
          </a>
          <button type="button" class="btn btn-outline" data-copy-text="${item.grabSearch || item.name}">
            🚕 複製店名叫 Grab
          </button>
        </div>

        <!-- 底部快速前後切換店家導覽列 -->
        <div class="spotlight-bottom-pager">
          <button type="button" class="pager-nav-btn" data-spot-prev="${categoryKey}">
            <span class="pager-dir">← 上一間店</span>
            <strong class="pager-venue-name">${getShortVenueName(prevItem)}</strong>
          </button>
          <div class="pager-indicator">
            第 ${currentIdx + 1} / ${items.length} 間
          </div>
          <button type="button" class="pager-nav-btn align-right" data-spot-next="${categoryKey}">
            <span class="pager-dir">下一間店 →</span>
            <strong class="pager-venue-name">${getShortVenueName(nextItem)}</strong>
          </button>
        </div>
      </div>
    </div>
  `;
}

/**
 * 就地切換「該間店的每一張照片」（不重繪卡片、完全不動頂部店家橫向滑動條！）
 */
function updateSpotlightPhotoInPlace(categoryKey) {
  const items = state.filteredLists[categoryKey] || [];
  const currentIdx = state.spotlightIndex[categoryKey] || 0;
  const item = items[currentIdx];
  if (!item) return;

  const photos = item.gallery && item.gallery.length ? item.gallery : [item.image];
  let photoIdx = state.spotlightPhotoIdx[categoryKey] || 0;
  if (photoIdx >= photos.length || photoIdx < 0) {
    photoIdx = 0;
    state.spotlightPhotoIdx[categoryKey] = 0;
  }

  const activePhoto = photos[photoIdx] || item.image;
  const imgEl = document.getElementById(`spot-main-img-${categoryKey}`);
  const badgeEl = document.getElementById(`spot-photo-badge-${categoryKey}`);
  const capEl = document.getElementById(`spot-photo-caption-${categoryKey}`);
  const subPhotosEl = document.getElementById(`spot-subphotos-${categoryKey}`);

  if (imgEl) {
    imgEl.src = activePhoto;
  }
  if (badgeEl) {
    badgeEl.textContent = `📸 實景 ${photoIdx + 1} / ${photos.length}｜#${String(currentIdx + 1).padStart(2, '0')} ${getShortVenueName(item)}`;
  }
  if (capEl) {
    capEl.innerHTML = `<span>${item.distanceBadge} — ${getShortVenueName(item)}（照片 ${photoIdx + 1} / ${photos.length}）</span>`;
  }
  if (subPhotosEl) {
    subPhotosEl.querySelectorAll('.hotel-thumb-item').forEach((t, i) => {
      t.classList.toggle('active', i === photoIdx);
    });
    const activeThumb = subPhotosEl.querySelector('.hotel-thumb-item.active');
    scrollItemIntoViewIfOut(subPhotosEl, activeThumb, 12);
  }

  // 預載同店其他照片
  preloadImages(photos);
}

/**
 * 就地切換「每一間店」（保留頂部橫向店家滑動條 DOM，僅在超出可視範圍時滾動一次！）
 */
function updateSpotlightVenueInPlace(categoryKey) {
  const items = state.filteredLists[categoryKey] || [];
  if (!items.length) return;

  let currentIdx = state.spotlightIndex[categoryKey] || 0;
  if (currentIdx >= items.length || currentIdx < 0) {
    currentIdx = 0;
    state.spotlightIndex[categoryKey] = 0;
  }

  const counterEl = document.getElementById(`spot-counter-${categoryKey}`);
  if (counterEl) {
    counterEl.textContent = `第 ${currentIdx + 1} / ${items.length} 間`;
  }

  const railEl = document.getElementById(`spot-rail-${categoryKey}`);
  if (railEl) {
    railEl.querySelectorAll('.spotlight-shop-pill').forEach((pill, idx) => {
      pill.classList.toggle('active', idx === currentIdx);
    });
    const activePill = railEl.querySelector('.spotlight-shop-pill.active');
    scrollItemIntoViewIfOut(railEl, activePill, 16);
  }

  const stageEl = document.getElementById(`spot-touch-zone-${categoryKey}`);
  if (stageEl) {
    stageEl.innerHTML = buildSpotlightStageHTML(categoryKey, items, currentIdx);
  }

  // 預載目前店家的所有實景圖與前後相鄰店家照片，確保切換零卡頓
  const curItem = items[currentIdx];
  const prevItem = items[(currentIdx - 1 + items.length) % items.length];
  const nextItem = items[(currentIdx + 1) % items.length];
  preloadImages([
    ...(curItem?.gallery || []),
    ...(prevItem?.gallery || []),
    ...(nextItem?.gallery || [])
  ]);
}

function renderCategorySpotlight(categoryKey, items, spotlightMountId, gridMountId) {
  const spotMount = document.getElementById(spotlightMountId);
  const gridMount = document.getElementById(gridMountId);
  if (!spotMount) return;

  state.filteredLists[categoryKey] = items;

  if (!items.length) {
    spotMount.innerHTML = `<div class="empty-state-box" style="margin-bottom:24px;"><h3>找不到符合條件的店家</h3><p>請嘗試切換右上角篩選條件或清除搜尋關鍵字。</p></div>`;
    if (gridMount) gridMount.classList.add('hidden');
    return;
  }

  let currentIdx = state.spotlightIndex[categoryKey] || 0;
  if (currentIdx >= items.length || currentIdx < 0) {
    currentIdx = 0;
    state.spotlightIndex[categoryKey] = 0;
  }

  const isGridOpen = Boolean(state.showFullGrid[categoryKey]) || Boolean(state.searchQuery.trim());
  const prevIdx = (currentIdx - 1 + items.length) % items.length;
  const nextIdx = (currentIdx + 1) % items.length;
  const prevItem = items[prevIdx];
  const nextItem = items[nextIdx];

  spotMount.innerHTML = `
    <div class="venue-spotlight-card" data-spot-category="${categoryKey}">
      <!-- 頂部：可左右滑動選店導覽列 -->
      <div class="spotlight-rail-header">
        <div class="spotlight-rail-title">
          <span class="rail-pulse-dot"></span>
          <span>👆 頂部切換「每一間店」・左下圖片箭頭切換「該店每一張實景照片」</span>
          <strong class="rail-counter-pill" id="spot-counter-${categoryKey}">第 ${currentIdx + 1} / ${items.length} 間</strong>
        </div>
        <div class="spotlight-rail-controls">
          <button type="button" class="rail-step-btn" data-spot-prev="${categoryKey}" title="上一間：${prevItem.name}">
            ‹ 上一間店
          </button>
          <button type="button" class="rail-step-btn" data-spot-next="${categoryKey}" title="下一間：${nextItem.name}">
            下一間店 ›
          </button>
          <button type="button" class="rail-toggle-grid-btn ${isGridOpen ? 'active' : ''}" data-toggle-grid="${categoryKey}">
            ${isGridOpen ? '🔼 收合下方全店列表' : `📋 展開全店卡片總覽 (${items.length})`}
          </button>
        </div>
      </div>

      <!-- 店家水平滑動快選膠囊軌道 -->
      <div class="spotlight-rail-track" id="spot-rail-${categoryKey}">
        ${items
          .map(
            (v, idx) => `
          <button
            type="button"
            class="spotlight-shop-pill ${idx === currentIdx ? 'active' : ''}"
            data-spot-select="${categoryKey}"
            data-spot-idx="${idx}"
          >
            <div class="shop-pill-thumb">
              <img src="${v.image}" alt="${v.name}" loading="lazy" onerror="this.onerror=null;this.src='${v.fallbackImage || v.image}';" />
            </div>
            <div class="shop-pill-meta">
              <div class="shop-pill-top">
                <span class="shop-pill-num">#${String(idx + 1).padStart(2, '0')}</span>
                <span class="shop-pill-dist">${v.distanceBadge}</span>
              </div>
              <div class="shop-pill-name">${getShortVenueName(v)}</div>
            </div>
          </button>
        `
          )
          .join('')}
      </div>

      <!-- 主視窗雙欄舞台 (左：3:2 零出血互動畫框 / 右：完整店家攻略) -->
      <div class="hotel-hero-grid spotlight-stage-grid" id="spot-touch-zone-${categoryKey}">
        ${buildSpotlightStageHTML(categoryKey, items, currentIdx)}
      </div>
    </div>
  `;

  if (gridMount) {
    gridMount.classList.toggle('hidden', !isGridOpen);
  }

  // 初次渲染時預載首店與相鄰店家圖片
  const curItem = items[currentIdx];
  preloadImages([...(curItem?.gallery || []), ...(nextItem?.gallery || [])]);

  // 綁定觸控左右滑動手勢
  const touchZone = document.getElementById(`spot-touch-zone-${categoryKey}`);
  if (touchZone) {
    let startX = 0;
    let startY = 0;
    touchZone.addEventListener(
      'touchstart',
      (e) => {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
      },
      { passive: true }
    );
    touchZone.addEventListener(
      'touchend',
      (e) => {
        const dx = e.changedTouches[0].clientX - startX;
        const dy = e.changedTouches[0].clientY - startY;
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          const list = state.filteredLists[categoryKey] || [];
          if (!list.length) return;
          const cur = state.spotlightIndex[categoryKey] || 0;
          state.spotlightIndex[categoryKey] = dx < 0 ? (cur + 1) % list.length : (cur - 1 + list.length) % list.length;
          state.spotlightPhotoIdx[categoryKey] = 0;
          updateSpotlightVenueInPlace(categoryKey);
        }
      },
      { passive: true }
    );
  }
}

function matchesQuery(item, q) {
  if (!q) return true;
  const hay = [
    item.name,
    item.shortName,
    item.subName,
    item.area,
    item.award,
    item.badge,
    item.distanceDetail,
    item.highlight,
    item.noteText,
    ...(item.tags || [])
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return hay.includes(q.toLowerCase());
}

function matchesDiningBooking(q) {
  if (!q) return false;
  const hay = [
    diningBookingInfo.restaurantName,
    diningBookingInfo.restaurantNameZh,
    diningBookingInfo.awardBadge,
    diningBookingInfo.bookingDateFull,
    diningBookingInfo.bookingTime,
    diningBookingInfo.area,
    diningBookingInfo.description,
    ...diningBookingInfo.signatureDishes.map((d) => `${d.label} ${d.value}`),
    ...diningBookingInfo.menuPages.map((p) => `${p.tag} ${p.caption}`)
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return hay.includes(q.toLowerCase());
}
function matchesSpaBooking(q) {
  if (!q) return false;
  const hay = [
    spaBookingInfo.branchName,
    spaBookingInfo.branchNameZh,
    spaBookingInfo.bookingNo,
    spaBookingInfo.packageName,
    spaBookingInfo.packageNameEn,
    spaBookingInfo.packageType,
    spaBookingInfo.description,
    spaBookingInfo.address,
    '按摩',
    'spa',
    '芒果糯米飯',
    '草本',
    '足底'
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return hay.includes(q.toLowerCase());
}

function renderMichelinGrid() {
  const mount = document.getElementById('michelin-grid-mount');
  if (!mount) return;

  const filter = state.filters.michelin;
  const q = state.searchQuery.trim();

  const filtered = michelinList.filter((item) => {
    if (!matchesQuery(item, q)) return false;
    if (filter !== 'all') return item.awardType === filter;
    return true;
  });

  renderCategorySpotlight('michelin', filtered, 'michelin-spotlight-mount', 'michelin-grid-mount');

  mount.innerHTML = filtered.length
    ? filtered.map(createVenueCardHTML).join('')
    : `<div class="empty-state-box"><h3>找不到符合條件的米其林餐廳</h3><p>請嘗試切換評鑑等級或清除搜尋關鍵字。</p></div>`;
}

function renderCannabisGrid() {
  const mount = document.getElementById('cannabis-grid-mount');
  if (!mount) return;

  const filter = state.filters.cannabis;
  const q = state.searchQuery.trim();

  const filtered = cannabisList.filter((item) => {
    if (!matchesQuery(item, q)) return false;
    if (filter === 'soi11') return item.area.includes('Sukhumvit 11');
    if (filter === 'lounge') return ['can-1', 'can-4', 'can-5'].includes(item.id);
    return true;
  });

  renderCategorySpotlight('cannabis', filtered, 'cannabis-spotlight-mount', 'cannabis-grid-mount');

  mount.innerHTML = filtered.length
    ? filtered.map(createVenueCardHTML).join('')
    : `<div class="empty-state-box"><h3>找不到符合條件的大麻店</h3><p>請嘗試切換篩選條件或清除搜尋關鍵字。</p></div>`;
}

function renderExtendedSections() {
  const mount = document.getElementById('extended-sections-mount');
  if (!mount) return;

  const filter = state.filters.extended;
  const q = state.searchQuery.trim().toLowerCase();

  const flatFiltered = [];
  let num = 1;
  extendedSections
    .filter((group) => filter === 'all' || group.groupId === filter)
    .forEach((group) => {
      group.items.forEach((it) => {
        if (q && ![it.name, it.area, it.desc, it.distanceBadge].join(' ').toLowerCase().includes(q)) {
          return;
        }
        flatFiltered.push({
          ...it,
          number: num++,
          category: 'extended',
          badge: group.groupTitle,
          subName: group.groupSubtitle,
          distanceDetail: `${it.distanceBadge}（位於 ${it.area}）`,
          highlight: it.desc,
          fallbackImage: it.image,
          gallery: [it.image],
          websiteLabel: '官方網站 / 店家資訊',
          grabSearch: it.name
        });
      });
    });

  renderCategorySpotlight('extended', flatFiltered, 'extended-spotlight-mount', 'extended-sections-mount');

  const blocksHTML = extendedSections
    .filter((group) => filter === 'all' || group.groupId === filter)
    .map((group) => {
      const items = group.items.filter((it) => {
        if (!q) return true;
        return [it.name, it.area, it.desc, it.distanceBadge].join(' ').toLowerCase().includes(q);
      });

      if (!items.length) return '';

      return `
        <div class="extended-group-block">
          <div class="extended-group-header">
            <h3>${group.groupTitle}</h3>
            <p>${group.groupSubtitle}</p>
          </div>
          <div class="extended-grid">
            ${items
              .map(
                (it) => `
              <div class="ext-card">
                <div class="ext-card-top">
                  <div class="ext-thumb">
                    <img src="${it.image}" alt="${it.name}" loading="lazy" />
                  </div>
                  <div class="ext-info">
                    <div class="ext-meta">${it.distanceBadge}｜${it.area}</div>
                    <h4>${it.name}</h4>
                    <p class="ext-desc">${it.desc}</p>
                  </div>
                </div>
                <div class="ext-actions">
                  <a href="${it.websiteUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-emerald btn-sm btn-flex">
                    🌐 網站 / 資訊
                  </a>
                  <a href="${it.mapsUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-gold btn-sm btn-flex">
                    📍 Google Maps
                  </a>
                  <button type="button" class="btn btn-outline btn-sm" data-copy-text="${it.name}" title="複製店名">
                    📋
                  </button>
                </div>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      `;
    })
    .filter(Boolean)
    .join('');

  mount.innerHTML =
    blocksHTML ||
    `<div class="empty-state-box"><h3>找不到符合條件的延伸備案</h3><p>請嘗試切換篩選條件或清除搜尋關鍵字。</p></div>`;
}

function renderSavedGrid() {
  const mount = document.getElementById('saved-grid-mount');
  if (!mount) return;

  const allVenues = getAllPrimaryVenues();
  const savedItems = allVenues.filter((v) => state.savedIds.includes(v.id));

  if (!savedItems.length) {
    mount.innerHTML = `
      <div class="empty-state-box">
        <h3>尚未收藏任何店家</h3>
        <p>瀏覽「米其林必比登」、「中文友善大麻店」或「延伸備案全集」分頁時，點擊照片右上角的「♡ 收藏」即可建立你的 12/18–12/20 專屬清單！</p>
      </div>
    `;
    return;
  }

  mount.innerHTML = savedItems.map(createVenueCardHTML).join('');
}

function renderAllGrids() {
  renderMichelinGrid();
  renderCannabisGrid();
  renderExtendedSections();
  renderSavedGrid();
  updateSavedCountBadge();
}

// =========================================
// 5. Tab 切換與跨分頁搜尋處理
// =========================================
function switchTab(tabId) {
  state.activeTab = tabId;

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    const isMatch = btn.getAttribute('data-tab') === tabId;
    btn.classList.toggle('active', isMatch);
    btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
  });

  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === tabId);
  });
}

function handleGlobalSearch(query) {
  state.searchQuery = query;
  const clearBtn = document.getElementById('clear-search-btn');
  const statusBar = document.getElementById('search-status-bar');
  const keywordDisplay = document.getElementById('search-keyword-display');
  const countDisplay = document.getElementById('search-count-display');

  const trimmed = query.trim();
  clearBtn?.classList.toggle('hidden', !trimmed);

  renderAllGrids();

  if (trimmed) {
    const venueMatches = getAllPrimaryVenues().filter((v) => matchesQuery(v, trimmed)).length;
    const spaMatched = matchesSpaBooking(trimmed);
    const diningMatched = matchesDiningBooking(trimmed);
    const total = venueMatches + (spaMatched ? 1 : 0) + (diningMatched ? 1 : 0);

    statusBar?.classList.remove('hidden');
    if (keywordDisplay) keywordDisplay.textContent = trimmed;
    if (countDisplay) countDisplay.textContent = String(total);

    document.getElementById('tab-hotel')?.classList.remove('active');
    document.getElementById('tab-spa')?.classList.toggle('active', spaMatched);
    document.getElementById('tab-dining')?.classList.toggle('active', diningMatched);
    document.getElementById('tab-michelin')?.classList.add('active');
    document.getElementById('tab-cannabis')?.classList.add('active');
    document.getElementById('tab-extended')?.classList.add('active');
    document.getElementById('tab-saved')?.classList.remove('active');
  } else {
    statusBar?.classList.add('hidden');
    switchTab(state.activeTab);
  }
}

// =========================================
// 6. 店家圖輯與詳情 Modal
// =========================================
function openVenueModal(venueId) {
  const venue = getAllPrimaryVenues().find((v) => v.id === venueId);
  if (!venue) return;

  const modal = document.getElementById('detail-modal');
  const mount = document.getElementById('modal-body-mount');
  if (!modal || !mount) return;

  const photos = venue.gallery && venue.gallery.length ? venue.gallery : [venue.image];
  let modalPhotoIdx = 0;

  mount.innerHTML = `
    <div class="modal-gallery-main">
      <img id="modal-active-img" src="${photos[0]}" alt="${venue.name}" onerror="this.onerror=null;this.src='${venue.fallbackImage}';" />
      ${
        photos.length > 1
          ? `
        <button type="button" class="hotel-nav-arrow prev" id="modal-venue-prev" aria-label="上一張">‹</button>
        <button type="button" class="hotel-nav-arrow next" id="modal-venue-next" aria-label="下一張">›</button>
        <span class="hotel-photo-tag" id="modal-venue-tag">📸 實景圖 (1 / ${photos.length})</span>
      `
          : ''
      }
    </div>
    ${
      photos.length > 1
        ? `
      <div class="modal-thumbs" id="modal-venue-thumbs">
        ${photos
          .map(
            (url, idx) => `
          <div class="modal-thumb ${idx === 0 ? 'active' : ''}" data-modal-photo-idx="${idx}" style="flex-shrink:0;">
            <img src="${url}" alt="${venue.name} 圖輯 ${idx + 1}" onerror="this.onerror=null;this.src='${venue.fallbackImage}';" />
          </div>
        `
          )
          .join('')}
      </div>
    `
        : ''
    }
    <div class="modal-content-pad">
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
        <span class="venue-tag">📍 ${venue.area}</span>
        <span class="venue-tag">${venue.distanceBadge}</span>
        ${venue.award ? `<span class="venue-tag">🏆 ${venue.award}</span>` : ''}
      </div>
      <h2 id="modal-title" class="venue-title" style="font-size:1.5rem;margin-bottom:6px;">${venue.name}</h2>
      ${venue.subName ? `<p class="venue-subtitle">${venue.subName}</p>` : ''}

      <div class="venue-info-list" style="margin: 18px 0;">
        <div class="info-row">
          <strong>🚕 距離與交通（從 Travelodge Sukhumvit 11 出發）</strong>
          <span>${venue.distanceDetail}</span>
        </div>
        <div class="info-row">
          <strong>✨ 主打特色與必點推薦</strong>
          <span>${venue.highlight}</span>
        </div>
        ${
          venue.noteText
            ? `
          <div class="info-row">
            <strong>💡 ${venue.noteLabel || '行前須知'}</strong>
            <span>${venue.noteText}</span>
          </div>
        `
            : ''
        }
      </div>

      <div style="display:flex;flex-wrap:wrap;gap:10px;">
        <a href="${venue.websiteUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-emerald">
          🌐 前往${venue.websiteLabel || '官方網站'}
        </a>
        <a href="${venue.mapsUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-gold">
          📍 開啟 Google Maps 導航
        </a>
        <button type="button" class="btn btn-outline" data-copy-text="${venue.grabSearch || venue.name}">
          🚕 複製店名叫 Grab (${venue.grabSearch || venue.name})
        </button>
      </div>
    </div>
  `;

  const updateVenueModalPhoto = () => {
    const mainImg = document.getElementById('modal-active-img');
    const tagEl = document.getElementById('modal-venue-tag');
    const thumbsEl = document.getElementById('modal-venue-thumbs');
    if (mainImg) mainImg.src = photos[modalPhotoIdx];
    if (tagEl) tagEl.textContent = `📸 實景圖 (${modalPhotoIdx + 1} / ${photos.length})`;
    if (thumbsEl) {
      thumbsEl.querySelectorAll('.modal-thumb').forEach((t, i) => {
        t.classList.toggle('active', i === modalPhotoIdx);
      });
      const activeThumb = thumbsEl.querySelector('.modal-thumb.active');
      scrollItemIntoViewIfOut(thumbsEl, activeThumb, 12);
    }
  };

  mount.querySelector('#modal-venue-prev')?.addEventListener('click', () => {
    modalPhotoIdx = (modalPhotoIdx - 1 + photos.length) % photos.length;
    updateVenueModalPhoto();
  });

  mount.querySelector('#modal-venue-next')?.addEventListener('click', () => {
    modalPhotoIdx = (modalPhotoIdx + 1) % photos.length;
    updateVenueModalPhoto();
  });

  mount.querySelectorAll('[data-modal-photo-idx]').forEach((thumb) => {
    thumb.addEventListener('click', () => {
      modalPhotoIdx = Number(thumb.getAttribute('data-modal-photo-idx'));
      updateVenueModalPhoto();
    });
  });

  modal.classList.remove('hidden');
  modal.setAttribute('aria-hidden', 'false');
}

function closeVenueModal() {
  const modal = document.getElementById('detail-modal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.setAttribute('aria-hidden', 'true');
}

// =========================================
// 7. Toast 提示與剪貼簿複製
// =========================================
let toastTimer = null;
function showToast(message) {
  const toast = document.getElementById('toast-notification');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.remove('hidden');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.add('hidden');
  }, 2600);
}

async function copyTextToClipboard(text) {
  const isBookingNo = text === spaBookingInfo.bookingNo;
  try {
    await navigator.clipboard.writeText(text);
    showToast(
      isBookingNo
        ? `✅ 已複製訂位編號「${text}」，報到時可直接出示！`
        : `✅ 已複製「${text}」，可直接貼上 Grab 或 Google Maps！`
    );
  } catch {
    showToast(`📋 ${isBookingNo ? '訂位編號' : '店名'}：${text}`);
  }
}

// =========================================
// 8. 初始化與事件委派
// =========================================
function initApp() {
  sanitizeSavedIds();
  renderHotelSection();
  renderSpaBookingSection();
  renderDiningBookingSection();
  renderWarnings();
  renderAllGrids();

  const initialHash = window.location.hash.replace('#', '');
  if (
    ['tab-hotel', 'tab-spa', 'tab-dining', 'tab-michelin', 'tab-cannabis', 'tab-extended', 'tab-saved'].includes(
      initialHash
    )
  ) {
    switchTab(initialHash);
  }

  // 頂部 Tab 點擊事件
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetTab = btn.getAttribute('data-tab');
      if (state.searchQuery) {
        const input = document.getElementById('global-search-input');
        if (input) input.value = '';
        state.searchQuery = '';
        document.getElementById('clear-search-btn')?.classList.add('hidden');
        document.getElementById('search-status-bar')?.classList.add('hidden');
        renderAllGrids();
      }
      if (targetTab) switchTab(targetTab);
    });
  });

  // Hero 房型縮圖點擊跳轉住宿分頁
  document.getElementById('hero-room-thumb')?.addEventListener('click', () => {
    switchTab('tab-hotel');
    window.scrollTo({ top: document.getElementById('sticky-nav').offsetTop - 10, behavior: 'smooth' });
  });

  // 子分類 Filter Pills 點擊事件
  document.querySelectorAll('[data-filter-group]').forEach((groupEl) => {
    const groupName = groupEl.getAttribute('data-filter-group');
    groupEl.querySelectorAll('.filter-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        const filterVal = pill.getAttribute('data-filter') || 'all';
        state.filters[groupName] = filterVal;
        state.spotlightIndex[groupName] = 0;
        state.spotlightPhotoIdx[groupName] = 0;
        groupEl.querySelectorAll('.filter-pill').forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        renderAllGrids();
      });
    });
  });

  // 全站搜尋框事件
  const searchInput = document.getElementById('global-search-input');
  searchInput?.addEventListener('input', (e) => {
    handleGlobalSearch(e.target.value);
  });

  const clearSearch = () => {
    if (searchInput) searchInput.value = '';
    handleGlobalSearch('');
  };
  document.getElementById('clear-search-btn')?.addEventListener('click', clearSearch);
  document.getElementById('reset-search-btn')?.addEventListener('click', clearSearch);

  // 清空收藏按鈕
  document.getElementById('clear-saved-btn')?.addEventListener('click', () => {
    state.savedIds = [];
    persistSavedIds();
    renderAllGrids();
    showToast('🗑️ 已清空收藏清單');
  });

  // 全域事件委派：收藏切換、切換店家、切換店內照片、開啟圖輯 Modal、複製店名
  document.addEventListener('click', (e) => {
    const saveBtn = e.target.closest('[data-toggle-save]');
    if (saveBtn) {
      e.stopPropagation();
      const id = saveBtn.getAttribute('data-toggle-save');
      if (state.savedIds.includes(id)) {
        state.savedIds = state.savedIds.filter((item) => item !== id);
        showToast('已從收藏清單移除');
      } else {
        state.savedIds.push(id);
        showToast('❤️ 已加入「我的收藏」清單！');
      }
      persistSavedIds();
      document.querySelectorAll(`[data-toggle-save="${id}"]`).forEach((btnEl) => {
        const savedNow = state.savedIds.includes(id);
        btnEl.classList.toggle('saved', savedNow);
        btnEl.textContent = savedNow ? '♥ 已收藏' : '♡ 收藏';
      });
      renderSavedGrid();
      return;
    }

    // 1. 切換「每一間店」：點擊頂部水平軌道店家卡片
    const spotSelect = e.target.closest('[data-spot-select]');
    if (spotSelect) {
      e.stopPropagation();
      const cat = spotSelect.getAttribute('data-spot-select');
      const idx = Number(spotSelect.getAttribute('data-spot-idx'));
      if (cat && !Number.isNaN(idx)) {
        state.spotlightIndex[cat] = idx;
        state.spotlightPhotoIdx[cat] = 0;
        updateSpotlightVenueInPlace(cat);
      }
      return;
    }

    // 2. 切換「每一間店」：上一間店按鈕
    const spotPrev = e.target.closest('[data-spot-prev]');
    if (spotPrev) {
      e.stopPropagation();
      const cat = spotPrev.getAttribute('data-spot-prev');
      if (cat) {
        const list = state.filteredLists[cat] || [];
        const count = Math.max(1, list.length);
        state.spotlightIndex[cat] = ((state.spotlightIndex[cat] || 0) - 1 + count) % count;
        state.spotlightPhotoIdx[cat] = 0;
        updateSpotlightVenueInPlace(cat);
      }
      return;
    }

    // 3. 切換「每一間店」：下一間店按鈕
    const spotNext = e.target.closest('[data-spot-next]');
    if (spotNext) {
      e.stopPropagation();
      const cat = spotNext.getAttribute('data-spot-next');
      if (cat) {
        const list = state.filteredLists[cat] || [];
        const count = Math.max(1, list.length);
        state.spotlightIndex[cat] = ((state.spotlightIndex[cat] || 0) + 1) % count;
        state.spotlightPhotoIdx[cat] = 0;
        updateSpotlightVenueInPlace(cat);
      }
      return;
    }

    // 4. 切換「該間店的每一張照片」：圖片左側上一張箭頭
    const spotPhotoPrev = e.target.closest('[data-spot-photo-prev]');
    if (spotPhotoPrev) {
      e.stopPropagation();
      const cat = spotPhotoPrev.getAttribute('data-spot-photo-prev');
      if (cat) {
        const list = state.filteredLists[cat] || [];
        const curItem = list[state.spotlightIndex[cat] || 0];
        const pCount = Math.max(1, curItem?.gallery?.length || 1);
        state.spotlightPhotoIdx[cat] = ((state.spotlightPhotoIdx[cat] || 0) - 1 + pCount) % pCount;
        updateSpotlightPhotoInPlace(cat);
      }
      return;
    }

    // 5. 切換「該間店的每一張照片」：圖片右側下一張箭頭
    const spotPhotoNext = e.target.closest('[data-spot-photo-next]');
    if (spotPhotoNext) {
      e.stopPropagation();
      const cat = spotPhotoNext.getAttribute('data-spot-photo-next');
      if (cat) {
        const list = state.filteredLists[cat] || [];
        const curItem = list[state.spotlightIndex[cat] || 0];
        const pCount = Math.max(1, curItem?.gallery?.length || 1);
        state.spotlightPhotoIdx[cat] = ((state.spotlightPhotoIdx[cat] || 0) + 1) % pCount;
        updateSpotlightPhotoInPlace(cat);
      }
      return;
    }

    // 6. 切換「該間店的每一張照片」：點擊下方縮圖
    const spotPhotoThumb = e.target.closest('[data-spot-photo-cat]');
    if (spotPhotoThumb) {
      e.stopPropagation();
      const cat = spotPhotoThumb.getAttribute('data-spot-photo-cat');
      const pIdx = Number(spotPhotoThumb.getAttribute('data-spot-photo-idx'));
      if (cat && !Number.isNaN(pIdx)) {
        state.spotlightPhotoIdx[cat] = pIdx;
        updateSpotlightPhotoInPlace(cat);
      }
      return;
    }

    // 7. 展開 / 收合下方全店網格列表
    const toggleGridBtn = e.target.closest('[data-toggle-grid]');
    if (toggleGridBtn) {
      e.stopPropagation();
      const cat = toggleGridBtn.getAttribute('data-toggle-grid');
      if (cat) {
        state.showFullGrid[cat] = !state.showFullGrid[cat];
        const isOpen = Boolean(state.showFullGrid[cat]);
        toggleGridBtn.classList.toggle('active', isOpen);
        const count = (state.filteredLists[cat] || []).length;
        toggleGridBtn.textContent = isOpen ? '🔼 收合下方全店列表' : `📋 展開全店卡片總覽 (${count})`;
        const gridMap = {
          michelin: 'michelin-grid-mount',
          cannabis: 'cannabis-grid-mount',
          extended: 'extended-sections-mount'
        };
        document.getElementById(gridMap[cat])?.classList.toggle('hidden', !isOpen);
      }
      return;
    }

    const copyBtn = e.target.closest('[data-copy-text]');
    if (copyBtn) {
      e.stopPropagation();
      const text = copyBtn.getAttribute('data-copy-text');
      if (text) copyTextToClipboard(text);
      return;
    }

    const modalTrigger = e.target.closest('[data-open-modal]');
    if (modalTrigger) {
      const id = modalTrigger.getAttribute('data-open-modal');
      if (id) openVenueModal(id);
      return;
    }
  });

  // 關閉 Modal 與鍵盤左右鍵快速切換事件
  document.getElementById('modal-close-btn')?.addEventListener('click', closeVenueModal);
  document.getElementById('detail-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'detail-modal') closeVenueModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeVenueModal();
      return;
    }
    const modalOpen = !document.getElementById('detail-modal')?.classList.contains('hidden');
    const activeInput = document.activeElement?.tagName === 'INPUT';
    if (modalOpen || activeInput) return;

    if (state.activeTab === 'tab-hotel') {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const total = hotelInfo.gallery.length;
        const delta = e.key === 'ArrowRight' ? 1 : -1;
        state.hotelPhotoIndex = (state.hotelPhotoIndex + delta + total) % total;
        updateHotelPhotoInPlace();
      }
      return;
    }

    if (state.activeTab === 'tab-spa') {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const total = spaBookingInfo.gallery.length;
        const delta = e.key === 'ArrowRight' ? 1 : -1;
        state.spaPhotoIndex = (state.spaPhotoIndex + delta + total) % total;
        updateSpaPhotoInPlace();
      }
      return;
    }

    if (state.activeTab === 'tab-dining') {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const total = diningBookingInfo.menuPages.length;
        const delta = e.key === 'ArrowRight' ? 1 : -1;
        state.diningMenuIndex = (state.diningMenuIndex + delta + total) % total;
        updateDiningMenuInPlace();
      }
      return;
    }

    const tabToCat = {
      'tab-michelin': 'michelin',
      'tab-cannabis': 'cannabis',
      'tab-extended': 'extended'
    };
    const cat = tabToCat[state.activeTab];
    if (!cat) return;

    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const list = state.filteredLists[cat] || [];
      if (list.length > 1) {
        const delta = e.key === 'ArrowRight' ? 1 : -1;
        state.spotlightIndex[cat] = ((state.spotlightIndex[cat] || 0) + delta + list.length) % list.length;
        state.spotlightPhotoIdx[cat] = 0;
        updateSpotlightVenueInPlace(cat);
      }
    }
  });
}

document.addEventListener('DOMContentLoaded', initApp);
