/**
 * ==============================================================
 * HỆ THỐNG QUẢN LÝ BẾN XE KHÁCH - FRONTEND APP JAVASCRIPT
 * ==============================================================
 */

// Global State
const state = {
    currentRole: 'GUEST', // GUEST (chưa đăng nhập), ADMIN, NHA_XE, KHACH_HANG - do server quyết định
    currentUserId: null,
    currentNhaXeId: null, // ID của Nhà xe đang thao tác (NHA_XE: luôn là chính mình; ADMIN: tự chọn)
    currentUser: null,  // Thông tin user đăng nhập từ Auth API
    currentProfile: null, // Thông tin hồ sơ khách hàng đã tải
    selectedTrip: null,
    selectedSeats: [],
    trips: [],
    vehicles: [],
    drivers: [],
    nhaxes: [],
    routes: []
};

// ==============================================================
// 1. UTILITY FUNCTIONS & TOASTS
// ==============================================================

function formatVND(amount) {
    if (!amount) return '0 ₫';
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
}

function formatDateTime(dtStr) {
    if (!dtStr) return 'N/A';
    const d = new Date(dtStr);
    if (isNaN(d)) return dtStr;
    const hours = String(d.getHours()).padStart(2, '0');
    const mins = String(d.getMinutes()).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${hours}:${mins} - ${day}/${month}/${year}`;
}

function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `custom-toast toast-${type}`;
    
    let icon = 'fa-circle-check';
    if (type === 'error') icon = 'fa-circle-xmark';
    if (type === 'info') icon = 'fa-circle-info';

    toast.innerHTML = `<i class="fa-solid ${icon} fs-5"></i> <span>${message}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(100%)';
        toast.style.transition = 'all 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 3500);
}

// ==============================================================
// PHÂN QUYỀN GIAO DIỆN THEO VAI TRÒ (vai trò lấy từ server qua /api/auth/me)
//   - GUEST      : chỉ xem tra cứu chuyến xe (muốn đặt vé phải đăng nhập)
//   - KHACH_HANG : giao diện Hành khách (Tra cứu & Đặt vé, Tra cứu vé & Đánh giá)
//   - NHA_XE     : giao diện Quản trị Nhà xe (chỉ dữ liệu của chính nhà xe đó)
//   - ADMIN      : xem toàn bộ các giao diện và chỉnh sửa dữ liệu của 2 vai trò còn lại
// Lưu ý: ẩn/hiện ở đây chỉ để giao diện gọn; quyền thật sự được server kiểm tra ở mọi API.
// ==============================================================

const ROLE_LABELS = {
    ADMIN: 'Quản trị viên (Admin)',
    NHA_XE: 'Nhà xe',
    KHACH_HANG: 'Hành khách',
    GUEST: 'Khách (chưa đăng nhập)'
};

const ROLE_DEFAULT_TAB = {
    ADMIN: 'tab-admin-btn',
    NHA_XE: 'tab-nhaxe-btn',
    KHACH_HANG: 'tab-home-btn',
    GUEST: 'tab-home-btn'
};

function escapeHtml(str) {
    return String(str == null ? '' : str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function applyRoleUI(user) {
    const role = user && user.vaiTro ? user.vaiTro : 'GUEST';
    state.currentUser = user || null;
    state.currentRole = role;
    state.currentUserId = user ? user.maUser : null;
    if (role === 'NHA_XE') state.currentNhaXeId = user.maUser;
    else if (role !== 'ADMIN') state.currentNhaXeId = null;

    // Ẩn/hiện các thành phần theo data-roles
    document.querySelectorAll('[data-roles]').forEach(el => {
        const allowed = el.dataset.roles.split(',').map(r => r.trim());
        el.classList.toggle('d-none', !allowed.includes(role));
    });

    // Chỉ Admin mới được chọn nhà xe để quản lý
    const picker = document.getElementById('operator-nhaxe-picker');
    if (picker) picker.classList.toggle('d-none', role !== 'ADMIN');

    // Nhãn vai trò trên header
    const label = document.getElementById('current-user-display');
    if (label) {
        const name = user ? (user.hoTen || user.username) : '';
        label.textContent = user ? `${ROLE_LABELS[role] || role} - ${name}` : ROLE_LABELS.GUEST;
    }

    // Thông tin trong form đặt vé / đánh giá do hành khách tự nhập (không điền sẵn)
    resetPassengerForms();
    state.myTickets = [];
    renderMyReviewTrips([]);
    const reviewBox = document.getElementById('recent-reviews-container');
    if (reviewBox) reviewBox.innerHTML = '';
    const ticketBox = document.getElementById('ticket-search-results');
    if (ticketBox) ticketBox.innerHTML = '';

    updateAuthHeader(user || null);

    // Chuyển về tab mặc định của vai trò
    const btn = document.getElementById(ROLE_DEFAULT_TAB[role]);
    if (btn && typeof bootstrap !== 'undefined') bootstrap.Tab.getOrCreateInstance(btn).show();
}

/** Tải dữ liệu theo vai trò hiện tại (chỉ gọi những API mà vai trò đó được phép). */
async function loadRoleData() {
    loadAllTrips();
    if (state.currentRole === 'KHACH_HANG' || state.currentRole === 'ADMIN') loadRecentReviews();
    if (state.currentRole === 'KHACH_HANG') {
        await loadMyTickets();
    }
    if (state.currentRole === 'ADMIN') {
        await loadAdminDashboard();
        loadOperatorPortal();
        loadAdminUsers();
    } else if (state.currentRole === 'NHA_XE') {
        await loadAdminNhaXes(); // chỉ để lấy tên nhà xe cho ô chọn (dữ liệu công khai)
        loadOperatorPortal();
    }
}

function requirePassengerLogin() {
    if (state.currentRole === 'KHACH_HANG' || state.currentRole === 'ADMIN') return true;
    if (state.currentRole === 'NHA_XE') {
        showToast('Tài khoản Nhà xe không thể đặt vé. Hãy dùng tài khoản Hành khách.', 'warning');
    } else {
        showToast('Vui lòng đăng nhập tài khoản Hành khách để tiếp tục.', 'warning');
        openLoginModal();
    }
    return false;
}

// Xử lý chung khi server từ chối: 401 (chưa đăng nhập / hết phiên), 403 (không đủ quyền)
(function installAuthFetchGuard() {
    const nativeFetch = window.fetch.bind(window);
    let lastToast = 0;
    window.fetch = async function (input, init) {
        const res = await nativeFetch(input, init);
        const url = typeof input === 'string' ? input : (input && input.url) || '';
        if ((res.status === 401 || res.status === 403) && url.startsWith('/api/') && !url.startsWith('/api/auth/')) {
            const now = Date.now();
            if (now - lastToast > 2500) {
                lastToast = now;
                if (res.status === 401) {
                    if (state.currentUser) {
                        showToast('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.', 'warning');
                        applyRoleUI(null);
                    } else {
                        showToast('Bạn cần đăng nhập để thực hiện thao tác này.', 'warning');
                    }
                } else {
                    showToast('Bạn không có quyền thực hiện thao tác này.', 'error');
                }
            }
        }
        return res;
    };
})();

// ==============================================================
// 2. TAB 1: KHÁCH HÀNG - TÌM KIẾM & ĐẶT VÉ
// ==============================================================

async function loadAllTrips() {
    try {
        const res = await fetch('/api/chuyen-xe');
        const data = await res.json();
        state.trips = data;
        renderTripsList(data);
    } catch (err) {
        console.error('Lỗi tải danh sách chuyến xe:', err);
    }
}

async function handleSearchTrips(e) {
    if (e) e.preventDefault();
    const diemDi = document.getElementById('search-diem-di').value;
    const diemDen = document.getElementById('search-diem-den').value;
    const ngayDi = document.getElementById('search-ngay-di').value;

    const params = new URLSearchParams();
    if (diemDi) params.append('diemDi', diemDi);
    if (diemDen) params.append('diemDen', diemDen);
    if (ngayDi) params.append('ngayDi', ngayDi);

    try {
        const res = await fetch(`/api/chuyen-xe/search?${params.toString()}`);
        const data = await res.json();
        renderTripsList(data);
        showToast(`Tìm thấy ${data.length} chuyến xe phù hợp`, 'info');
    } catch (err) {
        showToast('Lỗi khi tra cứu chuyến xe', 'error');
    }
}

function renderTripsList(trips) {
    const container = document.getElementById('trips-container');
    document.getElementById('total-trips-count').textContent = `${trips.length} chuyến`;

    if (trips.length === 0) {
        container.innerHTML = `
            <div class="col-12 text-center py-5">
                <i class="fa-solid fa-bus-simple fa-3x text-muted mb-3 opacity-50"></i>
                <h5 class="text-muted">Không tìm thấy chuyến xe nào phù hợp với điều kiện lọc.</h5>
                <p class="small text-muted">Vui lòng thử lại với ngày khởi hành hoặc địa điểm khác.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = trips.map(t => {
        let statusBadge = `<span class="badge bg-success">Sắp khởi hành</span>`;
        if (t.trangThai === 'DANG_CHAY') statusBadge = `<span class="badge bg-primary">Đang di chuyển</span>`;
        if (t.trangThai === 'HOAN_THANH') statusBadge = `<span class="badge bg-secondary">Đã hoàn thành</span>`;
        if (t.trangThai === 'DA_HUY') statusBadge = `<span class="badge bg-danger">Đã hủy chuyến</span>`;

        const canBook = t.trangThai === 'SAP_KHOI_HANH' && (t.soGheTrong > 0);

        return `
            <div class="col-lg-6">
                <div class="custom-card p-4 h-100 d-flex flex-column justify-content-between position-relative">
                    <div class="d-flex justify-content-between align-items-start mb-2">
                        <div>
                            <span class="badge bg-primary bg-opacity-10 text-primary fw-bold px-2 py-1 mb-1">
                                <i class="fa-solid fa-building me-1"></i> ${t.tenNhaXe || 'Nhà xe đối tác'}
                            </span>
                            <h5 class="fw-bold m-0 text-dark">${t.tenTuyen || 'Tuyến liên tỉnh'}</h5>
                        </div>
                        <div class="text-end">
                            <div class="fs-4 fw-bold text-danger">${formatVND(t.giaVe)}</div>
                            <div class="small text-muted">/ vé / ghế</div>
                        </div>
                    </div>

                    <div class="my-3 p-3 bg-light rounded-3">
                        <div class="row g-2 align-items-center">
                            <div class="col-5">
                                <div class="small text-muted">Xuất bến:</div>
                                <div class="fw-bold fs-6 text-dark">${formatDateTime(t.khoiHanh)}</div>
                                <div class="small text-primary"><i class="fa-solid fa-location-dot me-1"></i>${t.diemDi || 'Bến xe'}</div>
                            </div>
                            <div class="col-2 text-center text-muted">
                                <i class="fa-solid fa-arrow-right-long fs-5"></i>
                            </div>
                            <div class="col-5 text-end">
                                <div class="small text-muted">Dự kiến đến:</div>
                                <div class="fw-bold fs-6 text-dark">${formatDateTime(t.duKienDen)}</div>
                                <div class="small text-danger"><i class="fa-solid fa-location-crosshairs me-1"></i>${t.diemDen || 'Đích đến'}</div>
                            </div>
                        </div>
                    </div>

                    <div class="d-flex justify-content-between align-items-center pt-2 border-top">
                        <div class="small">
                            <span class="text-muted"><i class="fa-solid fa-van-shuttle me-1"></i>${t.bienSoXe || 'Xe'} (${t.loaiXe || 'Tiêu chuẩn'})</span>
                            <br>
                            <span class="fw-semibold text-success"><i class="fa-solid fa-chair me-1"></i>Còn ${t.soGheTrong ?? t.soCho ?? 0} ghế trống</span>
                        </div>
                        <div>
                            ${canBook ? `
                                <button class="btn btn-primary fw-bold px-3 py-2" onclick="openSeatMapModal(${t.maChuyen})">
                                    <i class="fa-solid fa-ticket me-1"></i> Chọn Ghế &amp; Đặt Vé
                                </button>
                            ` : `
                                <button class="btn btn-secondary disabled fw-bold px-3 py-2">
                                    Hết Chỗ / Đã Chạy
                                </button>
                            `}
                        </div>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// Sơ Đồ Chọn Ghế (Interactive Seat Map)
async function openSeatMapModal(tripId) {
    if (!requirePassengerLogin()) return;
    try {
        const res = await fetch(`/api/ve-xe/so-do-ghe/${tripId}`);
        const data = await res.json();
        state.selectedTrip = data;
        state.selectedSeats = [];
        resetPassengerForms();

        document.getElementById('seatmap-trip-title').textContent = `Chuyến xe #${data.maChuyen}`;
        document.getElementById('seatmap-bus-info').textContent = `Xe: ${data.bienSo} | ${data.loaiXe} (${data.soCho} chỗ)`;
        document.getElementById('ticket-unit-price').textContent = formatVND(data.giaVe);
        updateSelectedSeatsDisplay();

        // Render ghế dựa theo số chỗ của xe
        const grid = document.getElementById('bus-seat-grid');
        grid.innerHTML = '';
        const totalSeats = data.soCho || 40;
        const booked = data.danhSachGheDaDat || [];

        for (let i = 1; i <= totalSeats; i++) {
            const seatCode = (i <= 20 ? 'A' : 'B') + String((i - 1) % 20 + 1).padStart(2, '0');
            const isBooked = booked.includes(seatCode);

            const seatEl = document.createElement('div');
            seatEl.className = `bus-seat ${isBooked ? 'booked' : 'available'}`;
            seatEl.id = `seat-${seatCode}`;
            seatEl.innerHTML = `<i class="fa-solid fa-couch"></i><span>${seatCode}</span>`;

            if (!isBooked) {
                seatEl.onclick = () => toggleSeatSelection(seatCode);
            } else {
                seatEl.title = `Ghế ${seatCode} đã có khách mua`;
            }

            grid.appendChild(seatEl);
        }

        const modal = new bootstrap.Modal(document.getElementById('seatMapModal'));
        modal.show();
    } catch (err) {
        showToast('Không thể mở sơ đồ ghế: ' + err.message, 'error');
    }
}

function toggleSeatSelection(seatCode) {
    const seatEl = document.getElementById(`seat-${seatCode}`);
    if (!seatEl) return;

    if (state.selectedSeats.includes(seatCode)) {
        state.selectedSeats = state.selectedSeats.filter(s => s !== seatCode);
        seatEl.classList.remove('selected');
        seatEl.classList.add('available');
    } else {
        state.selectedSeats.push(seatCode);
        seatEl.classList.remove('available');
        seatEl.classList.add('selected');
    }
    updateSelectedSeatsDisplay();
}

function updateSelectedSeatsDisplay() {
    const textEl = document.getElementById('selected-seats-text');
    const totalEl = document.getElementById('ticket-total-price');

    if (state.selectedSeats.length === 0) {
        textEl.textContent = 'Chưa chọn ghế';
        totalEl.textContent = '0 ₫';
    } else {
        textEl.textContent = state.selectedSeats.join(', ');
        const total = state.selectedSeats.length * (state.selectedTrip?.giaVe || 0);
        totalEl.textContent = formatVND(total);
    }
}

/** Xóa trắng các ô thông tin hành khách để người dùng tự điền. */
function resetPassengerForms() {
    ['book-passenger-name', 'book-passenger-phone', 'book-passenger-email', 'review-ten-kh'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
}

async function handleConfirmBooking(e) {
    e.preventDefault();
    if (state.selectedSeats.length === 0) {
        showToast('Vui lòng chọn ít nhất 1 ghế trống trên sơ đồ xe!', 'error');
        return;
    }

    const name = document.getElementById('book-passenger-name').value;
    const phone = document.getElementById('book-passenger-phone').value;
    const email = document.getElementById('book-passenger-email').value;

    const payload = {
        maChuyen: state.selectedTrip.maChuyen,
        maKhachHang: state.currentUserId,
        tenKhachHang: name,
        soDienThoai: phone,
        email: email,
        soGhe: state.selectedSeats.join(', ')
    };

    try {
        const res = await fetch('/api/ve-xe/dat-ve', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const result = await res.json();
        if (!res.ok) {
            throw new Error(result.message || 'Lỗi khi đặt vé');
        }

        // Xóa trắng form & đóng modal sơ đồ ghế
        resetPassengerForms();
        bootstrap.Modal.getInstance(document.getElementById('seatMapModal')).hide();
        showToast('Đặt vé thành công! Đang xuất phiếu vé điện tử...', 'success');

        // Hiển thị phiếu vé điện tử
        displayETicket(result.data);

        // Tải lại danh sách chuyến xe và danh sách vé của tôi
        loadAllTrips();
        if (state.currentRole === 'KHACH_HANG') loadMyTickets();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function displayETicket(tickets) {
    if (!tickets || tickets.length === 0) return;
    const firstTicket = tickets[0];
    const trip = firstTicket.chuyenXe || {};
    const seatsList = tickets.map(t => t.soGhe).join(', ');
    const totalAmount = tickets.reduce((acc, t) => acc + (t.giaVe || 0), 0);

    const ticketHtml = `
        <div class="ticket-header text-center">
            <h4 class="fw-bold text-success mb-1"><i class="fa-solid fa-qrcode me-2"></i>PHIẾU VÉ XE ĐIỆN TỬ</h4>
            <div class="text-muted small">HỆ THỐNG ĐẶT VÉ XE KHÁCH BusTrack</div>
            <div class="badge bg-success fs-6 mt-2">${escapeHtml(firstTicket.maVeCode)}</div>
        </div>
        <div class="row g-2 mb-3">
            <div class="col-6">
                <span class="text-muted small">Hành khách:</span>
                <div class="fw-bold">${escapeHtml(firstTicket.tenKhachHang)}</div>
            </div>
            <div class="col-6 text-end">
                <span class="text-muted small">Số điện thoại:</span>
                <div class="fw-bold">${escapeHtml(firstTicket.soDienThoai)}</div>
            </div>
            <div class="col-6">
                <span class="text-muted small">Nhà xe:</span>
                <div class="fw-bold text-dark">${escapeHtml(trip.tenNhaXe || 'Nhà xe đối tác')}</div>
            </div>
            <div class="col-6 text-end">
                <span class="text-muted small">Tuyến đường:</span>
                <div class="fw-bold text-primary">${escapeHtml(trip.tenTuyen || 'Tuyến liên tỉnh')}</div>
            </div>
            <div class="col-6">
                <span class="text-muted small">Giờ xuất bến:</span>
                <div class="fw-bold">${formatDateTime(trip.khoiHanh)}</div>
            </div>
            <div class="col-6 text-end">
                <span class="text-muted small">Số ghế giữ chỗ:</span>
                <div class="fw-bold text-danger fs-5">${seatsList}</div>
            </div>
            <div class="col-6">
                <span class="text-muted small">Phương tiện:</span>
                <div>${trip.bienSoXe || 'Xe khách'} (${trip.loaiXe || ''})</div>
            </div>
            <div class="col-6 text-end">
                <span class="text-muted small">Tổng tiền đã thanh toán:</span>
                <div class="fw-bold text-success fs-5">${formatVND(totalAmount)}</div>
            </div>
        </div>
        <div class="alert alert-light border small text-muted mb-0">
            <i class="fa-solid fa-circle-info text-info me-1"></i> Quý khách vui lòng có mặt tại bến xe trước giờ xuất bến 15 phút và xuất trình mã vé này cho tài xế hoặc ban quản lý bến.
        </div>
    `;

    document.getElementById('e-ticket-content').innerHTML = ticketHtml;
    const modal = new bootstrap.Modal(document.getElementById('eTicketModal'));
    modal.show();
}

// ==============================================================
// 3. TAB 2: BAN QUẢN LÝ BẾN XE (ADMIN DASHBOARD)
// ==============================================================

async function loadAdminDashboard() {
    try {
        // Tải số liệu KPI
        const resStats = await fetch('/api/thong-ke/ben-xe');
        const stats = await resStats.json();

        document.getElementById('kpi-tong-xe').textContent = stats.tongSoXe;
        document.getElementById('kpi-con-o-ben').textContent = stats.conOBen;
        document.getElementById('kpi-xe-den').textContent = stats.xeDen;
        document.getElementById('kpi-xe-di').textContent = stats.xeDi;
        document.getElementById('kpi-tong-nha-xe').textContent = stats.tongNhaXe;
        document.getElementById('kpi-tong-ve').textContent = stats.tongVeDaBan;
        document.getElementById('kpi-tong-doanh-thu').textContent = formatVND(stats.tongDoanhThu);

        // Tải danh sách xe bến bãi
        loadAdminVehicles();

        // Tải danh sách nhà xe
        loadAdminNhaXes();
    } catch (err) {
        console.error('Lỗi tải Admin dashboard:', err);
    }
}

async function loadAdminVehicles() {
    try {
        const res = await fetch('/api/xe');
        const data = await res.json();
        state.vehicles = data;
        renderAdminVehiclesTable(data);
    } catch (err) {
        console.error(err);
    }
}

function filterAdminVehicles() {
    const status = document.getElementById('admin-filter-xe-status').value;
    const filtered = status ? state.vehicles.filter(v => v.trangThai === status) : state.vehicles;
    renderAdminVehiclesTable(filtered);
}

function renderAdminVehiclesTable(vehicles) {
    const tbody = document.getElementById('admin-vehicles-table');
    if (!tbody) return;

    if (vehicles.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted py-4">Không có phương tiện nào trong danh sách.</td></tr>`;
        return;
    }

    tbody.innerHTML = vehicles.map(v => {
        let badgeClass = 'badge-con-o-ben';
        let label = 'Còn ở bến';
        if (v.trangThai === 'XE_DEN') { badgeClass = 'badge-xe-den'; label = 'Xe đến bến'; }
        if (v.trangThai === 'XE_DI') { badgeClass = 'badge-xe-di'; label = 'Xe xuất bến'; }
        if (v.trangThai === 'BAO_TRI') { badgeClass = 'badge-bao-tri'; label = 'Bảo trì kỹ thuật'; }

        // Tìm tên nhà xe
        const nx = state.nhaxes.find(n => n.maUser === v.maNhaXe);
        const tenNx = nx ? nx.tenNhaXe : `Nhà xe #${v.maNhaXe}`;

        return `
            <tr>
                <td class="fw-bold">#${v.maXe}</td>
                <td><span class="badge bg-dark fs-6 font-monospace">${v.bienSo}</span></td>
                <td>${v.loaiXe}</td>
                <td>${v.soCho} chỗ</td>
                <td><span class="fw-semibold text-primary">${tenNx}</span></td>
                <td><span class="badge-status ${badgeClass}"><i class="fa-solid fa-circle fa-2xs"></i> ${label}</span></td>
                <td>
                    <div class="dropdown">
                        <button class="btn btn-outline-secondary btn-sm dropdown-toggle py-1 px-2" type="button" data-bs-toggle="dropdown">
                            Điều độ trạng thái
                        </button>
                        <ul class="dropdown-menu shadow-sm">
                            <li><a class="dropdown-item" href="javascript:void(0)" onclick="quickUpdateXeStatus(${v.maXe}, 'CON_O_BEN')"><i class="fa-solid fa-square-parking me-2 text-info"></i>Còn ở bến (Lưu bến)</a></li>
                            <li><a class="dropdown-item" href="javascript:void(0)" onclick="quickUpdateXeStatus(${v.maXe}, 'XE_DEN')"><i class="fa-solid fa-arrow-right-to-bracket me-2 text-success"></i>Cập bến (Xe đến)</a></li>
                            <li><a class="dropdown-item" href="javascript:void(0)" onclick="quickUpdateXeStatus(${v.maXe}, 'XE_DI')"><i class="fa-solid fa-arrow-right-from-bracket me-2 text-warning"></i>Xuất bến (Xe đi)</a></li>
                            <li><a class="dropdown-item" href="javascript:void(0)" onclick="quickUpdateXeStatus(${v.maXe}, 'BAO_TRI')"><i class="fa-solid fa-wrench me-2 text-danger"></i>Đưa vào bảo dưỡng</a></li>
                        </ul>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

async function quickUpdateXeStatus(xeId, newStatus) {
    try {
        const res = await fetch(`/api/xe/${xeId}/trang-thai`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ trangThai: newStatus })
        });
        if (!res.ok) throw new Error('Không thể cập nhật trạng thái xe');
        showToast('Cập nhật trạng thái điều độ xe thành công!', 'success');
        loadAdminDashboard();
        if (state.currentRole === 'NHA_XE') loadOperatorPortal();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function loadAdminNhaXes() {
    try {
        const res = await fetch('/api/nha-xe');
        const data = await res.json();
        state.nhaxes = data;
        renderAdminNhaXeTable(data);
        populateOperatorNhaXeSelect(data);
    } catch (err) {
        console.error(err);
    }
}

// ---- Admin: quản lý tài khoản Nhà xe & Hành khách ----
async function loadAdminUsers() {
    const tbody = document.getElementById('admin-users-table');
    if (!tbody) return;
    const roleSel = document.getElementById('admin-users-role');
    const role = roleSel ? roleSel.value : '';
    try {
        const res = await fetch('/api/admin/users' + (role ? `?vaiTro=${encodeURIComponent(role)}` : ''));
        if (!res.ok) return;
        const list = await res.json();
        if (!list.length) {
            tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-3">Chưa có tài khoản nào.</td></tr>';
            return;
        }
        tbody.innerHTML = list.map(u => {
            const locked = u.trangThai === 'KHOA';
            const roleBadge = u.vaiTro === 'NHA_XE'
                ? '<span class="badge bg-primary">Nhà xe</span>'
                : '<span class="badge bg-success">Hành khách</span>';
            const statusBadge = locked
                ? '<span class="badge bg-danger">Đã khóa</span>'
                : '<span class="badge bg-success">Hoạt động</span>';
            return `
                <tr>
                    <td>#${u.maUser}</td>
                    <td class="fw-semibold">${escapeHtml(u.username)}</td>
                    <td>${escapeHtml(u.hoTen)}</td>
                    <td class="small">${escapeHtml(u.email || '')}<br>${escapeHtml(u.soDienThoai || '')}</td>
                    <td>${roleBadge}</td>
                    <td>${statusBadge}</td>
                    <td>
                        <button class="btn btn-sm ${locked ? 'btn-outline-success' : 'btn-outline-danger'}"
                                onclick="toggleUserStatus(${u.maUser}, '${locked ? 'HOAT_DONG' : 'KHOA'}')">
                            <i class="fa-solid ${locked ? 'fa-lock-open' : 'fa-lock'} me-1"></i>${locked ? 'Mở khóa' : 'Khóa'}
                        </button>
                        <button class="btn btn-sm btn-outline-secondary" onclick="resetUserPassword(${u.maUser})">
                            <i class="fa-solid fa-key me-1"></i>Đặt lại MK
                        </button>
                    </td>
                </tr>`;
        }).join('');
    } catch (err) {
        console.error('Lỗi tải danh sách tài khoản:', err);
    }
}

async function toggleUserStatus(id, trangThai) {
    const text = trangThai === 'KHOA' ? 'khóa' : 'mở khóa';
    if (!confirm(`Bạn có chắc chắn muốn ${text} tài khoản này?`)) return;
    try {
        const res = await fetch(`/api/admin/users/${id}/status`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ trangThai })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Không thể cập nhật trạng thái tài khoản');
        showToast(data.message || 'Đã cập nhật tài khoản.', 'success');
        loadAdminUsers();
        loadAdminNhaXes();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function resetUserPassword(id) {
    const pw = prompt('Nhập mật khẩu mới (6-64 ký tự) cho tài khoản #' + id + ':');
    if (pw === null) return;
    try {
        const res = await fetch(`/api/admin/users/${id}/password`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ matKhau: pw })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Không thể đặt lại mật khẩu');
        showToast('Đã đặt lại mật khẩu.', 'success');
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function renderAdminNhaXeTable(nhaxes) {
    const tbody = document.getElementById('admin-nhaxe-table');
    if (!tbody) return;

    tbody.innerHTML = nhaxes.map(n => {
        const isLocked = n.trangThai === 'KHOA';
        return `
            <tr>
                <td class="fw-bold">#${n.maUser}</td>
                <td><div class="fw-bold text-primary">${n.tenNhaXe}</div><div class="small text-muted">${n.moTa || ''}</div></td>
                <td>${n.soDienThoai || 'N/A'}</td>
                <td>${n.diaChi || 'N/A'}</td>
                <td>
                    <span class="badge ${isLocked ? 'bg-danger' : 'bg-success'}">
                        ${isLocked ? 'Đã khóa' : 'Hoạt động'}
                    </span>
                </td>
                <td>
                    <div class="d-flex gap-1">
                        <button class="btn btn-outline-warning btn-sm" onclick="toggleLockNhaXe(${n.maUser}, '${n.trangThai}')" title="${isLocked ? 'Mở khóa' : 'Khóa'}">
                            <i class="fa-solid ${isLocked ? 'fa-lock-open' : 'fa-lock'}"></i>
                        </button>
                        <button class="btn btn-outline-danger btn-sm" onclick="handleDeleteNhaXe(${n.maUser})" title="Xóa nhà xe">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function openCreateNhaXeModal() {
    document.getElementById('nhaxeModalTitle').textContent = 'Đăng Ký Nhà Xe Mới';
    document.getElementById('nhaxe-form-id').value = '';
    document.getElementById('nhaxe-account-group').style.display = 'block';
    document.getElementById('nhaxe-pass-group').style.display = 'block';
    document.getElementById('nhaxe-username').value = '';
    document.getElementById('nhaxe-password').value = '';
    document.getElementById('nhaxe-ten').value = '';
    document.getElementById('nhaxe-sdt').value = '';
    document.getElementById('nhaxe-diachi').value = '';
    document.getElementById('nhaxe-mota').value = '';

    new bootstrap.Modal(document.getElementById('nhaxeModal')).show();
}

async function handleSaveNhaXe(e) {
    e.preventDefault();
    const id = document.getElementById('nhaxe-form-id').value;
    const username = document.getElementById('nhaxe-username').value;
    const password = document.getElementById('nhaxe-password').value;
    const tenNhaXe = document.getElementById('nhaxe-ten').value;
    const soDienThoai = document.getElementById('nhaxe-sdt').value;
    const diaChi = document.getElementById('nhaxe-diachi').value;
    const moTa = document.getElementById('nhaxe-mota').value;

    try {
        if (!id) {
            // Đăng ký mới qua Auth API để tạo đồng bộ cả User và Nhà xe
            const res = await fetch('/api/auth/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    username,
                    password,
                    tenNhaXe,
                    soDienThoai,
                    diaChi,
                    vaiTro: 'NHA_XE'
                })
            });
            const resData = await res.json();
            if (!res.ok) throw new Error(resData.message || 'Lỗi khi đăng ký nhà xe');
            showToast('Đăng ký nhà xe mới thành công!', 'success');
        } else {
            // Cập nhật nhà xe hiện tại
            const res = await fetch(`/api/nha-xe/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ tenNhaXe, soDienThoai, diaChi, moTa })
            });
            if (!res.ok) throw new Error('Lỗi khi cập nhật nhà xe');
            showToast('Cập nhật thông tin nhà xe thành công!', 'success');
        }

        bootstrap.Modal.getInstance(document.getElementById('nhaxeModal')).hide();
        loadAdminNhaXes();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function toggleLockNhaXe(id, currentStatus) {
    const newStatus = currentStatus === 'KHOA' ? 'HOAT_DONG' : 'KHOA';
    try {
        const res = await fetch(`/api/nha-xe/${id}/status`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: newStatus })
        });
        if (!res.ok) throw new Error('Không thể thay đổi trạng thái');
        showToast(`Đã ${newStatus === 'KHOA' ? 'khóa' : 'mở khóa'} nhà xe!`, 'success');
        loadAdminNhaXes();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function handleDeleteNhaXe(id) {
    if (!confirm('Bạn có chắc chắn muốn xóa nhà xe này?')) return;
    try {
        const res = await fetch(`/api/nha-xe/${id}`, { method: 'DELETE' });
        if (!res.ok) {
            const data = await res.json();
            throw new Error(data.message || 'Không thể xóa nhà xe (hãy kiểm tra xe và tài xế)');
        }
        showToast('Xóa nhà xe thành công!', 'success');
        loadAdminNhaXes();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// ==============================================================
// 4. TAB 3: QUẢN TRỊ NHÀ XE (OPERATOR PORTAL)
// ==============================================================

function populateOperatorNhaXeSelect(nhaxes) {
    const select = document.getElementById('operator-nhaxe-select');
    if (!select) return;

    if (state.currentRole === 'ADMIN' && nhaxes.length && !nhaxes.some(n => n.maUser === state.currentNhaXeId)) {
        state.currentNhaXeId = nhaxes[0].maUser;
    }
    if (state.currentRole === 'NHA_XE') {
        nhaxes = nhaxes.filter(n => n.maUser === state.currentNhaXeId);
    }

    select.innerHTML = nhaxes.map(n => `
        <option value="${n.maUser}" ${n.maUser === state.currentNhaXeId ? 'selected' : ''}>
            ${n.tenNhaXe} (#${n.maUser})
        </option>
    `).join('');
}

async function loadOperatorPortal() {
    const select = document.getElementById('operator-nhaxe-select');
    // Nhà xe luôn làm việc với dữ liệu của chính mình; chỉ Admin mới được đổi nhà xe.
    if (state.currentRole === 'ADMIN' && select && select.value) {
        state.currentNhaXeId = parseInt(select.value) || state.currentNhaXeId;
    }

    const nxId = state.currentNhaXeId;
    if (!nxId) return;

    try {
        // 1. Tải danh sách xe của nhà xe này
        const resXe = await fetch(`/api/xe?maNhaXe=${nxId}`);
        const listXe = await resXe.json();
        renderOperatorVehicles(listXe);

        // 2. Tải danh sách tài xế
        const resTx = await fetch(`/api/tai-xe?maNhaXe=${nxId}`);
        const listTx = await resTx.json();
        renderOperatorDrivers(listTx);

        // 3. Tải danh sách chuyến xe
        const resCx = await fetch(`/api/chuyen-xe?maNhaXe=${nxId}`);
        const listCx = await resCx.json();
        renderOperatorTrips(listCx);

        // Cập nhật mini KPIs
        document.getElementById('op-tong-xe').textContent = listXe.length;
        document.getElementById('op-xe-ben').textContent = listXe.filter(x => x.trangThai === 'CON_O_BEN').length;
        document.getElementById('op-taixe-ranh').textContent = listTx.filter(t => t.trangThai === 'RANH').length;
        document.getElementById('op-chuyen-chay').textContent = listCx.filter(c => c.trangThai === 'DANG_CHAY').length;
    } catch (err) {
        console.error('Lỗi nạp cổng nhà xe:', err);
    }
}

function renderOperatorVehicles(vehicles) {
    const tbody = document.getElementById('op-vehicles-table');
    if (!tbody) return;

    if (vehicles.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted py-4">Nhà xe chưa đăng ký phương tiện nào.</td></tr>`;
        return;
    }

    tbody.innerHTML = vehicles.map(v => {
        let badgeClass = 'badge-con-o-ben';
        let label = 'Còn ở bến';
        if (v.trangThai === 'XE_DEN') { badgeClass = 'badge-xe-den'; label = 'Xe đến'; }
        if (v.trangThai === 'XE_DI') { badgeClass = 'badge-xe-di'; label = 'Xe đi'; }
        if (v.trangThai === 'BAO_TRI') { badgeClass = 'badge-bao-tri'; label = 'Bảo trì'; }

        return `
            <tr>
                <td class="fw-bold">#${v.maXe}</td>
                <td><span class="badge bg-dark font-monospace">${v.bienSo}</span></td>
                <td>${v.loaiXe}</td>
                <td>${v.soCho} chỗ</td>
                <td><span class="badge-status ${badgeClass}"><i class="fa-solid fa-circle fa-2xs"></i> ${label}</span></td>
                <td>
                    <div class="d-flex gap-1">
                        <button class="btn btn-outline-danger btn-sm" onclick="handleDeleteXe(${v.maXe})" title="Xóa xe">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function renderOperatorDrivers(drivers) {
    const tbody = document.getElementById('op-drivers-table');
    if (!tbody) return;

    if (drivers.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted py-4">Nhà xe chưa có tài xế nào.</td></tr>`;
        return;
    }

    tbody.innerHTML = drivers.map(d => {
        let badgeClass = 'badge-ranh';
        let label = 'Rảnh';
        if (d.trangThai === 'DANG_LAI') { badgeClass = 'badge-dang-lai'; label = 'Đang lái xe'; }
        if (d.trangThai === 'NGHI') { badgeClass = 'badge-nghi'; label = 'Nghỉ phép'; }

        return `
            <tr>
                <td class="fw-bold">#${d.maTaiXe}</td>
                <td class="fw-semibold">${d.hoTen}</td>
                <td>${d.soDienThoai || 'N/A'}</td>
                <td><span class="font-monospace">${d.soGPLX}</span></td>
                <td><span class="badge bg-info text-white">Hạng ${d.loaiBang || 'D'}</span></td>
                <td><span class="badge-status ${badgeClass}"><i class="fa-solid fa-circle fa-2xs"></i> ${label}</span></td>
                <td>
                    <div class="d-flex gap-1">
                        <button class="btn btn-outline-danger btn-sm" onclick="handleDeleteTaiXe(${d.maTaiXe})" title="Xóa tài xế">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function renderOperatorTrips(trips) {
    const tbody = document.getElementById('op-trips-table');
    if (!tbody) return;

    if (trips.length === 0) {
        tbody.innerHTML = `<tr><td colspan="9" class="text-center text-muted py-4">Chưa có chuyến xe nào được lập lịch.</td></tr>`;
        return;
    }

    tbody.innerHTML = trips.map(t => {
        let badge = `<span class="badge bg-success">Sắp khởi hành</span>`;
        if (t.trangThai === 'DANG_CHAY') badge = `<span class="badge bg-primary">Đang chạy</span>`;
        if (t.trangThai === 'HOAN_THANH') badge = `<span class="badge bg-secondary">Hoàn thành</span>`;
        if (t.trangThai === 'DA_HUY') badge = `<span class="badge bg-danger">Đã hủy</span>`;

        return `
            <tr>
                <td class="fw-bold">#${t.maChuyen}</td>
                <td class="fw-semibold text-primary">${t.tenTuyen || 'Tuyến'}</td>
                <td>${t.bienSoXe || 'Xe'}</td>
                <td>${t.tenTaiXe || 'Tài xế'}</td>
                <td>${formatDateTime(t.khoiHanh)}</td>
                <td class="fw-bold text-danger">${formatVND(t.giaVe)}</td>
                <td><span class="badge bg-light text-dark border">${t.soGheTrong} chỗ</span></td>
                <td>${badge}</td>
                <td>
                    <div class="d-flex gap-1">
                    <button class="btn btn-sm btn-outline-info" onclick="openTripSeatsModal(${t.maChuyen})" title="Xem ghế &amp; hành khách"><i class="fa-solid fa-chair"></i> Ghế</button>
                    <div class="dropdown">
                        <button class="btn btn-sm btn-outline-secondary dropdown-toggle" data-bs-toggle="dropdown">
                            Thao tác
                        </button>
                        <ul class="dropdown-menu shadow-sm">
                            <li><a class="dropdown-item" href="javascript:void(0)" onclick="openTripSeatsModal(${t.maChuyen})"><i class="fa-solid fa-chair me-2 text-info"></i>Xem ghế &amp; hành khách</a></li>
                            <li><hr class="dropdown-divider"></li>
                            <li><a class="dropdown-item" href="javascript:void(0)" onclick="updateTripStatus(${t.maChuyen}, 'DANG_CHAY')"><i class="fa-solid fa-play me-2 text-primary"></i>Bắt đầu chạy</a></li>
                            <li><a class="dropdown-item" href="javascript:void(0)" onclick="updateTripStatus(${t.maChuyen}, 'HOAN_THANH')"><i class="fa-solid fa-flag-checkered me-2 text-success"></i>Hoàn thành chuyến</a></li>
                            <li><a class="dropdown-item" href="javascript:void(0)" onclick="updateTripStatus(${t.maChuyen}, 'DA_HUY')"><i class="fa-solid fa-ban me-2 text-danger"></i>Hủy chuyến</a></li>
                            <li><hr class="dropdown-divider"></li>
                            <li><a class="dropdown-item text-danger" href="javascript:void(0)" onclick="handleDeleteChuyenXe(${t.maChuyen})"><i class="fa-solid fa-trash me-2"></i>Xóa chuyến xe</a></li>
                        </ul>
                    </div>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

// ---- Nhà xe / Admin: xem toàn bộ ghế của chuyến và thông tin hành khách ----
async function openTripSeatsModal(maChuyen) {
    try {
        const res = await fetch(`/api/ve-xe/chuyen/${maChuyen}/ghe`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Không thể tải sơ đồ ghế');
        state.tripSeats = data;

        document.getElementById('tripseats-title').textContent =
            `Chuyến #${data.maChuyen}${data.tenTuyen ? ' - ' + data.tenTuyen : ''}`;
        document.getElementById('tripseats-bus-info').textContent =
            `Xe: ${data.bienSo} | ${data.loaiXe} (${data.soCho} chỗ)`;
        document.getElementById('tripseats-free').textContent = `${data.soGheTrong} ghế trống`;
        document.getElementById('tripseats-booked').textContent = `${data.soGheDaDat} ghế có khách`;
        document.getElementById('tripseats-detail').innerHTML =
            'Bấm vào một ghế có khách để xem thông tin hành khách.';
        document.getElementById('tripseats-detail').className = 'p-3 bg-light rounded-3 mb-3 small text-muted';

        const grid = document.getElementById('tripseats-grid');
        grid.innerHTML = '';
        data.danhSachGhe.forEach(g => {
            const el = document.createElement('div');
            el.className = `bus-seat ${g.daDat ? 'booked' : 'available'}`;
            el.id = `tripseat-${g.soGhe}`;
            el.innerHTML = `<i class="fa-solid fa-couch"></i><span>${escapeHtml(g.soGhe)}</span>`;
            el.style.cursor = g.daDat ? 'pointer' : 'default';
            el.title = g.daDat ? `${g.tenKhachHang} - ${g.soDienThoai}` : `Ghế ${g.soGhe} còn trống`;
            el.onclick = () => showTripSeatPassenger(g.soGhe);
            grid.appendChild(el);
        });

        const tbody = document.getElementById('tripseats-passengers');
        const booked = data.danhSachGhe.filter(g => g.daDat);
        tbody.innerHTML = booked.length === 0
            ? '<tr><td colspan="4" class="text-center text-muted py-3">Chưa có hành khách nào đặt chuyến này.</td></tr>'
            : booked.map(g => `
                <tr style="cursor:pointer" onclick="showTripSeatPassenger('${escapeHtml(g.soGhe)}')">
                    <td><span class="badge bg-danger">${escapeHtml(g.soGhe)}</span></td>
                    <td>${escapeHtml(g.tenKhachHang)}</td>
                    <td>${escapeHtml(g.soDienThoai)}</td>
                    <td class="font-monospace small">${escapeHtml(g.maVeCode)}</td>
                </tr>`).join('');

        bootstrap.Modal.getOrCreateInstance(document.getElementById('tripSeatsModal')).show();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function showTripSeatPassenger(soGhe) {
    const data = state.tripSeats;
    if (!data) return;
    const g = data.danhSachGhe.find(x => x.soGhe === soGhe);
    if (!g) return;

    // Đánh dấu ghế đang xem
    document.querySelectorAll('#tripseats-grid .bus-seat.selected').forEach(el => {
        el.classList.remove('selected');
        const was = data.danhSachGhe.find(x => `tripseat-${x.soGhe}` === el.id);
        el.classList.add(was && was.daDat ? 'booked' : 'available');
    });
    const seatEl = document.getElementById(`tripseat-${soGhe}`);
    if (seatEl) {
        seatEl.classList.remove('booked', 'available');
        seatEl.classList.add('selected');
    }

    const box = document.getElementById('tripseats-detail');
    if (!g.daDat) {
        box.className = 'p-3 bg-light rounded-3 mb-3 small';
        box.innerHTML = `<span class="badge bg-success me-2">Ghế ${escapeHtml(g.soGhe)}</span>Ghế này còn trống.`;
        return;
    }
    box.className = 'p-3 bg-light rounded-3 mb-3 small border border-danger-subtle';
    box.innerHTML = `
        <div class="mb-2"><span class="badge bg-danger me-2">Ghế ${escapeHtml(g.soGhe)}</span><span class="fw-bold">Có khách</span></div>
        <div class="row g-2">
            <div class="col-6"><div class="text-muted">Hành khách</div><div class="fw-bold">${escapeHtml(g.tenKhachHang)}</div></div>
            <div class="col-6"><div class="text-muted">Số điện thoại</div><div class="fw-bold">${escapeHtml(g.soDienThoai)}</div></div>
            <div class="col-6"><div class="text-muted">Email</div><div class="fw-bold">${escapeHtml(g.email || 'Không có')}</div></div>
            <div class="col-6"><div class="text-muted">Mã vé</div><div class="fw-bold font-monospace">${escapeHtml(g.maVeCode)}</div></div>
            <div class="col-6"><div class="text-muted">Giá vé</div><div class="fw-bold text-danger">${formatVND(g.giaVe)}</div></div>
            <div class="col-6"><div class="text-muted">Ngày đặt</div><div class="fw-bold">${formatDateTime(g.ngayDat)}</div></div>
            <div class="col-6"><div class="text-muted">Mã tài khoản</div><div class="fw-bold">${g.maKhachHang ? '#' + g.maKhachHang : 'Khách vãng lai'}</div></div>
        </div>`;
}

// Modal Thêm Xe Mới
function openCreateXeModal() {
    document.getElementById('xe-form-id').value = '';
    document.getElementById('xe-bienso').value = '';
    document.getElementById('xe-socho').value = '40';
    document.getElementById('xe-trangthai').value = 'CON_O_BEN';
    new bootstrap.Modal(document.getElementById('xeModal')).show();
}

async function handleSaveXe(e) {
    e.preventDefault();
    const bienSo = document.getElementById('xe-bienso').value;
    const loaiXe = document.getElementById('xe-loaixe').value;
    const soCho = parseInt(document.getElementById('xe-socho').value);
    const trangThai = document.getElementById('xe-trangthai').value;

    const payload = {
        bienSo,
        loaiXe,
        soCho,
        trangThai,
        maNhaXe: state.currentNhaXeId
    };

    try {
        const res = await fetch('/api/xe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Lỗi thêm xe');

        showToast('Thêm phương tiện mới thành công!', 'success');
        bootstrap.Modal.getInstance(document.getElementById('xeModal')).hide();
        loadOperatorPortal();
        loadAdminDashboard();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function handleDeleteXe(id) {
    if (!confirm('Bạn có chắc chắn muốn xóa xe này khỏi đội xe?')) return;
    try {
        const res = await fetch(`/api/xe/${id}`, { method: 'DELETE' });
        if (!res.ok) {
            const data = await res.json();
            throw new Error(data.message || 'Không thể xóa xe');
        }
        showToast('Xóa xe thành công!', 'success');
        loadOperatorPortal();
        loadAdminDashboard();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// Modal Thêm Tài Xế Mới
function openCreateTaiXeModal() {
    document.getElementById('taixe-form-id').value = '';
    document.getElementById('taixe-hoten').value = '';
    document.getElementById('taixe-sdt').value = '';
    document.getElementById('taixe-gplx').value = '';
    document.getElementById('taixe-hangbang').value = 'E';
    document.getElementById('taixe-trangthai').value = 'RANH';
    new bootstrap.Modal(document.getElementById('taiXeModal')).show();
}

async function handleSaveTaiXe(e) {
    e.preventDefault();
    const hoTen = document.getElementById('taixe-hoten').value;
    const soDienThoai = document.getElementById('taixe-sdt').value;
    const soGPLX = document.getElementById('taixe-gplx').value;
    const loaiBang = document.getElementById('taixe-hangbang').value;
    const trangThai = document.getElementById('taixe-trangthai').value;

    const payload = {
        hoTen,
        soDienThoai,
        soGPLX,
        loaiBang,
        trangThai,
        maNhaXe: state.currentNhaXeId
    };

    try {
        const res = await fetch('/api/tai-xe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Lỗi thêm tài xế');

        showToast('Thêm hồ sơ tài xế thành công!', 'success');
        bootstrap.Modal.getInstance(document.getElementById('taiXeModal')).hide();
        loadOperatorPortal();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function handleDeleteTaiXe(id) {
    if (!confirm('Bạn có chắc chắn muốn xóa hồ sơ tài xế này?')) return;
    try {
        const res = await fetch(`/api/tai-xe/${id}`, { method: 'DELETE' });
        if (!res.ok) {
            const data = await res.json();
            throw new Error(data.message || 'Không thể xóa tài xế');
        }
        showToast('Xóa tài xế thành công!', 'success');
        loadOperatorPortal();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// Modal Tạo Chuyến Xe Mới
async function openCreateChuyenXeModal() {
    try {
        // Tải tuyến đường
        const resTuyen = await fetch('/api/tuyen-xe');
        const tuyenList = await resTuyen.json();
        document.getElementById('cx-form-tuyen').innerHTML = tuyenList.map(t => `
            <option value="${t.maTuyen}">${t.tenTuyen} (${t.khoangCachKm} km)</option>
        `).join('');

        // Tải danh sách xe của nhà xe
        const resXe = await fetch(`/api/xe?maNhaXe=${state.currentNhaXeId}`);
        const xeList = await resXe.json();
        document.getElementById('cx-form-xe').innerHTML = xeList.map(x => `
            <option value="${x.maXe}">${x.bienSo} - ${x.loaiXe} (${x.trangThai === 'CON_O_BEN' ? 'Tại bến' : x.trangThai})</option>
        `).join('');

        // Tải danh sách tài xế của nhà xe
        const resTx = await fetch(`/api/tai-xe?maNhaXe=${state.currentNhaXeId}`);
        const txList = await resTx.json();
        document.getElementById('cx-form-taixe').innerHTML = txList.map(t => `
            <option value="${t.maTaiXe}">${t.hoTen} - GPLX: ${t.soGPLX} (${t.trangThai === 'RANH' ? 'Rảnh' : t.trangThai})</option>
        `).join('');

        // Mặc định ngày giờ khởi hành: 2 tiếng nữa
        const now = new Date();
        now.setHours(now.getHours() + 2);
        now.setMinutes(0);
        document.getElementById('cx-form-gio-di').value = now.toISOString().slice(0, 16);

        new bootstrap.Modal(document.getElementById('chuyenXeModal')).show();
    } catch (err) {
        showToast('Lỗi khi mở form tạo chuyến xe: ' + err.message, 'error');
    }
}

async function handleSaveChuyenXe(e) {
    e.preventDefault();
    const maTuyen = parseInt(document.getElementById('cx-form-tuyen').value);
    const maXe = parseInt(document.getElementById('cx-form-xe').value);
    const maTaiXe = parseInt(document.getElementById('cx-form-taixe').value);
    const khoiHanh = document.getElementById('cx-form-gio-di').value;
    const giaVe = parseInt(document.getElementById('cx-form-gia-ve').value);

    const payload = {
        maNhaXe: state.currentNhaXeId,
        maTuyen,
        maXe,
        maTaiXe,
        khoiHanh: khoiHanh + ':00',
        giaVe,
        trangThai: 'SAP_KHOI_HANH'
    };

    try {
        const res = await fetch('/api/chuyen-xe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Lỗi tạo chuyến xe');

        showToast('Lập lịch chuyến xe mới thành công!', 'success');
        bootstrap.Modal.getInstance(document.getElementById('chuyenXeModal')).hide();
        loadOperatorPortal();
        loadAllTrips();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function updateTripStatus(tripId, status) {
    try {
        const res = await fetch(`/api/chuyen-xe/${tripId}/trang-thai`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ trangThai: status })
        });
        if (!res.ok) throw new Error('Không thể đổi trạng thái chuyến');
        showToast('Đã cập nhật trạng thái chuyến xe!', 'success');
        loadOperatorPortal();
        loadAllTrips();
        loadAdminDashboard();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function handleDeleteChuyenXe(tripId) {
    if (!confirm('Bạn có chắc muốn xóa chuyến xe này?')) return;
    try {
        const res = await fetch(`/api/chuyen-xe/${tripId}`, { method: 'DELETE' });
        if (!res.ok) {
            const data = await res.json();
            throw new Error(data.message || 'Không thể xóa chuyến xe');
        }
        showToast('Xóa chuyến xe thành công!', 'success');
        loadOperatorPortal();
        loadAllTrips();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// ==============================================================
// 5. TAB 4: TRA CỨU VÉ & ĐÁNH GIÁ
// ==============================================================

/** Hành khách: tự động tải tất cả vé của tài khoản mình (không cần tra cứu). */
async function loadMyTickets() {
    if (state.currentRole !== 'KHACH_HANG' || !state.currentUserId) return;
    try {
        const res = await fetch(`/api/ve-xe/khach-hang/${state.currentUserId}`);
        if (!res.ok) return;
        const tickets = await res.json();
        state.myTickets = tickets;
        renderTicketResults(tickets);
        renderMyReviewTrips(tickets);
    } catch (err) {
        console.error('Lỗi tải vé của tôi:', err);
    }
}

/** Làm mới danh sách vé sau khi hủy: hành khách tải lại vé của mình, admin chạy lại tra cứu. */
function refreshTickets() {
    if (state.currentRole === 'KHACH_HANG') loadMyTickets();
    else handleSearchTickets();
}

async function handleSearchTickets() {
    const q = document.getElementById('search-ticket-input').value.trim();
    if (!q) {
        showToast('Vui lòng nhập mã vé hoặc số điện thoại', 'error');
        return;
    }

    try {
        const res = await fetch(`/api/ve-xe/tra-cuu?q=${encodeURIComponent(q)}`);
        if (!res.ok) return;
        const tickets = await res.json();
        renderTicketResults(tickets);
    } catch (err) {
        showToast('Lỗi khi tra cứu vé', 'error');
    }
}

function isTripDeparted(trip) {
    return !!trip && (trip.trangThai === 'DANG_CHAY' || trip.trangThai === 'HOAN_THANH');
}

function getTripStatusBadge(status) {
    if (status === 'DANG_CHAY') return '<span class="badge bg-primary ms-1">Đang di chuyển</span>';
    if (status === 'HOAN_THANH') return '<span class="badge bg-secondary ms-1">Đã hoàn thành</span>';
    if (status === 'DA_HUY') return '<span class="badge bg-danger ms-1">Đã hủy chuyến</span>';
    return '<span class="badge bg-info text-dark ms-1">Sắp khởi hành</span>';
}

function renderTicketResults(tickets) {
    const container = document.getElementById('ticket-search-results');
    if (!container) return;

    const activeTickets = (tickets || []).filter(t => t.trangThai !== 'DA_HUY');

    if (activeTickets.length === 0) {
        container.innerHTML = `
            <div class="alert alert-warning mb-0">
                <i class="fa-solid fa-triangle-exclamation me-2"></i>${state.currentRole === 'KHACH_HANG' ? 'Bạn chưa đặt chuyến xe nào.' : 'Không tìm thấy vé nào phù hợp với thông tin đã nhập.'}
            </div>
        `;
        return;
    }

    container.innerHTML = activeTickets.map(t => {
        const trip = t.chuyenXe || {};

        return `
            <div class="card mb-3 border shadow-sm">
                <div class="card-body">
                    <div class="d-flex justify-content-between align-items-center mb-2">
                        <div>
                            <span class="badge bg-primary fs-6 font-monospace">${escapeHtml(t.maVeCode)}</span>
                            <span class="badge bg-success ms-1">ĐÃ ĐẶT</span>
                            ${getTripStatusBadge(trip.trangThai)}
                        </div>
                        <div class="fw-bold text-danger fs-5">${formatVND(t.giaVe)}</div>
                    </div>
                    <div class="row g-2 small">
                        <div class="col-sm-6">
                            <span class="text-muted">Hành khách:</span> <strong>${escapeHtml(t.tenKhachHang)}</strong> (${escapeHtml(t.soDienThoai)})
                        </div>
                        <div class="col-sm-6 text-sm-end">
                            <span class="text-muted">Số ghế giữ chỗ:</span> <strong class="text-primary fs-6">${escapeHtml(t.soGhe)}</strong>
                        </div>
                        <div class="col-sm-6">
                            <span class="text-muted">Nhà xe:</span> <strong class="text-primary">${escapeHtml(trip.tenNhaXe || 'Nhà xe đối tác')}</strong>
                        </div>
                        <div class="col-sm-6 text-sm-end">
                            <span class="text-muted">Phương tiện:</span> <strong>${escapeHtml(trip.bienSoXe || 'Xe khách')}</strong>
                        </div>
                        <div class="col-sm-6">
                            <span class="text-muted">Tuyến đường:</span> <strong>${escapeHtml(trip.tenTuyen || 'Tuyến')}</strong>
                        </div>
                        <div class="col-sm-6 text-sm-end">
                            <span class="text-muted">Xuất bến:</span> <strong>${formatDateTime(trip.khoiHanh)}</strong>
                        </div>
                    </div>
                    <div class="mt-3 text-end">
                        <button class="btn btn-outline-danger btn-sm" onclick="handleCancelTicket(${t.maVe})">
                            <i class="fa-solid fa-ban me-1"></i> Yêu Cầu Hủy Vé
                        </button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

async function handleCancelTicket(ticketId) {
    if (!confirm('Bạn có chắc chắn muốn hủy chiếc vé này? Vé sẽ mất khỏi danh sách và ghế sẽ được trả lại cho hành khách khác.')) return;
    try {
        const res = await fetch(`/api/ve-xe/${ticketId}/huy`, { method: 'PATCH' });
        if (!res.ok) throw new Error('Không thể hủy vé');
        showToast('Đã hủy vé thành công!', 'success');
        refreshTickets();
        loadAllTrips();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// Đánh giá Chuyến Xe (chỉ hiện các chuyến tài khoản đã đặt VÀ đã đi rồi)
function renderMyReviewTrips(tickets) {
    const select = document.getElementById('review-chuyen-xe-select');
    const btn = document.getElementById('btn-submit-review');
    if (!select) return;

    // Mỗi chuyến chỉ hiện một lần dù hành khách đặt nhiều ghế; chỉ tính chuyến đã đi (DANG_CHAY hoặc HOAN_THANH)
    const seen = new Set();
    const trips = [];
    (tickets || []).forEach(t => {
        if (t.trangThai === 'DA_HUY' || !t.maChuyen || seen.has(t.maChuyen)) return;
        const trip = t.chuyenXe || {};
        if (!isTripDeparted(trip)) return;
        seen.add(t.maChuyen);
        trips.push(t);
    });

    if (trips.length === 0) {
        select.innerHTML = '<option value="">-- Chưa có chuyến xe đã đi nào để đánh giá --</option>';
        select.disabled = true;
        if (btn) btn.disabled = true;
        return;
    }
    select.disabled = false;
    if (btn) btn.disabled = false;
    select.innerHTML = trips.map(t => {
        const trip = t.chuyenXe || {};
        return `<option value="${t.maChuyen}">${escapeHtml(trip.tenTuyen || 'Chuyến xe')} | ${escapeHtml(trip.tenNhaXe || 'Nhà xe')} (${formatDateTime(trip.khoiHanh)})</option>`;
    }).join('');
}

async function handleSendReview(e) {
    e.preventDefault();
    if (!requirePassengerLogin()) return;
    const maChuyen = parseInt(document.getElementById('review-chuyen-xe-select').value);
    if (isNaN(maChuyen)) {
        showToast('Chỉ có thể đánh giá những chuyến xe bạn đã đặt và đã đi.', 'error');
        return;
    }
    const tenKhachHang = document.getElementById('review-ten-kh').value.trim();
    if (!tenKhachHang) {
        showToast('Vui lòng nhập họ tên của bạn.', 'warning');
        return;
    }
    const soSao = parseInt(document.getElementById('review-so-sao').value);
    const noiDung = document.getElementById('review-noi-dung').value;

    try {
        const res = await fetch('/api/danh-gia', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                maChuyen,
                tenKhachHang,
                soSao,
                noiDung
            })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Lỗi gửi đánh giá');

        showToast('Cảm ơn bạn đã gửi đánh giá cho bến xe!', 'success');
        document.getElementById('review-noi-dung').value = '';
        document.getElementById('review-ten-kh').value = '';
        document.getElementById('review-so-sao').value = '5';
        loadRecentReviews();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function loadRecentReviews() {
    if (state.currentRole !== 'KHACH_HANG' && state.currentRole !== 'ADMIN') return;
    try {
        const res = await fetch('/api/danh-gia');
        const list = await res.json();
        const container = document.getElementById('recent-reviews-container');
        if (!container) return;

        if (list.length === 0) {
            container.innerHTML = `<div class="text-muted small">${state.currentRole === 'KHACH_HANG' ? 'Bạn chưa gửi đánh giá nào.' : 'Chưa có đánh giá nào.'}</div>`;
            return;
        }

        container.innerHTML = list.slice(-3).reverse().map(r => `
            <div class="p-3 bg-light rounded-3 mb-2 small">
                <div class="d-flex justify-content-between align-items-center mb-1">
                    <strong class="text-dark">${escapeHtml(r.tenKhachHang)}</strong>
                    <span class="text-warning">${'⭐'.repeat(r.soSao)}</span>
                </div>
                ${r.tenNhaXe || r.tenTuyen ? `
                    <div class="mb-1">
                        <span class="badge bg-primary bg-opacity-10 text-primary">
                            ${escapeHtml(r.tenNhaXe || '')}${r.tenNhaXe && r.tenTuyen ? ' • ' : ''}${escapeHtml(r.tenTuyen || '')}
                        </span>
                    </div>
                ` : ''}
                <div class="text-muted">${escapeHtml(r.noiDung || 'Dịch vụ tốt.')}</div>
            </div>
        `).join('');
    } catch (err) {
        console.error(err);
    }
}

// ==============================================================
// 6. INITIALIZATION
// ==============================================================


// ==============================================================
// 7. MODULE XÁC THỰC & HỒ SƠ TÀI KHOẢN (BusTrack Auth & Profile)
// ==============================================================

const USERNAME_RE = /^[a-zA-Z0-9._]{4,50}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^(0|\+84)[0-9]{9}$/;

function getInitials(name) {
    if (!name) return 'U';
    const parts = name.trim().split(/\s+/).filter(Boolean);
    return parts.length ? parts[parts.length - 1].charAt(0).toUpperCase() : 'U';
}

function formatDateDisplay(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    return isNaN(d.getTime()) ? isoStr : d.toLocaleDateString('vi-VN');
}

// Kiểm tra phiên đăng nhập hiện tại và dựng giao diện theo vai trò
async function checkAuthSession() {
    let user = null;
    try {
        const res = await fetch('/api/auth/me');
        if (res.ok) {
            const result = await res.json();
            user = result.data;
        }
    } catch (err) {
        console.warn('Lỗi kiểm tra phiên đăng nhập:', err);
    }
    applyRoleUI(user);
    return user;
}

// Cập nhật giao diện header theo trạng thái đăng nhập
function updateAuthHeader(user) {
    const guestArea = document.getElementById('auth-guest-area');
    const userArea = document.getElementById('auth-user-area');
    if (!guestArea || !userArea) return;

    if (user) {
        guestArea.classList.add('d-none');
        guestArea.classList.remove('d-flex');
        userArea.classList.remove('d-none');
        userArea.classList.add('d-flex');

        const displayName = user.hoTen || user.username || 'Người dùng';
        const nameEl = document.getElementById('auth-user-name');
        const avatarEl = document.getElementById('auth-user-avatar');
        const headerEl = document.getElementById('auth-user-header');

        if (nameEl) nameEl.textContent = displayName;
        if (avatarEl) avatarEl.textContent = getInitials(displayName);
        if (headerEl) headerEl.textContent = user.vaiTro ? `Vai trò: ${ROLE_LABELS[user.vaiTro] || user.vaiTro}` : 'Tài khoản BusTrack';
    } else {
        guestArea.classList.remove('d-none');
        guestArea.classList.add('d-flex');
        userArea.classList.add('d-none');
        userArea.classList.remove('d-flex');
    }
}

// Toggle hiển thị mật khẩu
function togglePasswordVisibility(inputId) {
    const input = document.getElementById(inputId);
    if (!input) return;
    input.type = input.type === 'password' ? 'text' : 'password';
}

// Mở modal Đăng nhập
function openLoginModal() {
    const form = document.getElementById('login-modal-form');
    if (form) form.reset();
    const alertBox = document.getElementById('login-alert');
    if (alertBox) alertBox.classList.add('d-none');

    const modal = new bootstrap.Modal(document.getElementById('loginModal'));
    modal.show();
}

// Chuyển sang modal Đăng ký
function switchToRegisterModal() {
    const loginModalEl = document.getElementById('loginModal');
    const loginModalInstance = bootstrap.Modal.getInstance(loginModalEl);
    if (loginModalInstance) loginModalInstance.hide();
    openRegisterModal();
}

// Đổi giao diện form đăng ký theo vai trò được chọn
function onRegisterRoleChange() {
    const nx = document.getElementById('reg-vaitro-nx');
    const isNhaXe = !!(nx && nx.checked);
    const group = document.getElementById('reg-tennhaxe-group');
    if (group) group.classList.toggle('d-none', !isNhaXe);
    const lbl = document.getElementById('reg-hoten-label');
    if (lbl) lbl.innerHTML = (isNhaXe ? 'Người đại diện' : 'Họ và tên') + ' <span class="text-danger">*</span>';
}

// Mở modal Đăng ký
function openRegisterModal() {
    const form = document.getElementById('register-modal-form');
    if (form) {
        form.reset();
        onRegisterRoleChange();
        const ngaySinhInput = document.getElementById('reg-ngaysinh');
        if (ngaySinhInput) ngaySinhInput.max = new Date().toISOString().split('T')[0];
    }
    const alertBox = document.getElementById('register-alert');
    if (alertBox) alertBox.classList.add('d-none');

    const modal = new bootstrap.Modal(document.getElementById('registerModal'));
    modal.show();
}

// Chuyển sang modal Đăng nhập
function switchToLoginModal() {
    const regModalEl = document.getElementById('registerModal');
    const regModalInstance = bootstrap.Modal.getInstance(regModalEl);
    if (regModalInstance) regModalInstance.hide();
    openLoginModal();
}

// Xử lý gửi Đăng nhập
async function handleLoginSubmit(e) {
    e.preventDefault();
    const alertBox = document.getElementById('login-alert');
    alertBox.classList.add('d-none');

    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;

    if (!username || !password) {
        alertBox.textContent = 'Vui lòng điền đầy đủ tên đăng nhập và mật khẩu.';
        alertBox.classList.remove('d-none');
        return;
    }

    const submitBtn = document.getElementById('login-btn-submit');
    const originalText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Đang đăng nhập...';

    try {
        const res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const result = await res.json();

        if (res.ok) {
            showToast('Đăng nhập thành công!', 'success');
            const loginModalEl = document.getElementById('loginModal');
            const modalInstance = bootstrap.Modal.getInstance(loginModalEl);
            if (modalInstance) modalInstance.hide();

            // Vai trò do server trả về (vaiTro) quyết định giao diện được vào
            applyRoleUI(result.data);
            loadRoleData();
        } else {
            alertBox.textContent = result.message || 'Tên đăng nhập hoặc mật khẩu không chính xác.';
            alertBox.classList.remove('d-none');
        }
    } catch (err) {
        console.error('Lỗi đăng nhập:', err);
        alertBox.textContent = 'Lỗi kết nối máy chủ. Vui lòng thử lại sau.';
        alertBox.classList.remove('d-none');
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
    }
}

// Xử lý gửi Đăng ký
async function handleRegisterSubmit(e) {
    e.preventDefault();
    const alertBox = document.getElementById('register-alert');
    alertBox.classList.add('d-none');

    const username = document.getElementById('reg-username').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const password = document.getElementById('reg-password').value;
    const confirmPassword = document.getElementById('reg-confirm-password').value;
    const hoTen = document.getElementById('reg-hoten').value.trim();
    const soDienThoai = document.getElementById('reg-sdt').value.trim();
    const ngaySinh = document.getElementById('reg-ngaysinh').value;
    const diaChi = document.getElementById('reg-diachi').value.trim();
    const vaiTro = (document.querySelector('input[name="reg-vaitro"]:checked') || {}).value || 'KHACH_HANG';
    const tenNhaXe = document.getElementById('reg-tennhaxe').value.trim();

    // Validation
    if (vaiTro === 'NHA_XE' && !tenNhaXe) {
        alertBox.textContent = 'Vui lòng nhập tên nhà xe.';
        alertBox.classList.remove('d-none');
        return;
    }
    if (!USERNAME_RE.test(username)) {
        alertBox.textContent = 'Tên đăng nhập phải từ 4-50 ký tự, chỉ gồm chữ, số, dấu chấm hoặc gạch dưới.';
        alertBox.classList.remove('d-none');
        return;
    }
    if (!EMAIL_RE.test(email)) {
        alertBox.textContent = 'Email không đúng định dạng.';
        alertBox.classList.remove('d-none');
        return;
    }
    if (password.length < 6) {
        alertBox.textContent = 'Mật khẩu phải từ 6 ký tự trở lên.';
        alertBox.classList.remove('d-none');
        return;
    }
    if (password !== confirmPassword) {
        alertBox.textContent = 'Mật khẩu xác nhận không khớp.';
        alertBox.classList.remove('d-none');
        return;
    }
    if (!hoTen) {
        alertBox.textContent = 'Vui lòng nhập họ và tên.';
        alertBox.classList.remove('d-none');
        return;
    }
    if (soDienThoai && !PHONE_RE.test(soDienThoai)) {
        alertBox.textContent = 'Số điện thoại phải gồm 10 số (bắt đầu bằng 0 hoặc +84).';
        alertBox.classList.remove('d-none');
        return;
    }

    const payload = {
        username,
        email,
        password,
        confirmPassword,
        hoTen,
        soDienThoai: soDienThoai || null,
        ngaySinh: ngaySinh || null,
        diaChi: diaChi || null,
        vaiTro,
        tenNhaXe: vaiTro === 'NHA_XE' ? tenNhaXe : null
    };

    const submitBtn = document.getElementById('reg-btn-submit');
    const originalText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Đang tạo...';

    try {
        const res = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const result = await res.json();

        if (res.ok) {
            showToast('Đăng ký tài khoản thành công! Vui lòng đăng nhập.', 'success');
            const regModalEl = document.getElementById('registerModal');
            const modalInstance = bootstrap.Modal.getInstance(regModalEl);
            if (modalInstance) modalInstance.hide();

            openLoginModal();
            document.getElementById('login-username').value = username;
            document.getElementById('login-password').focus();
        } else {
            alertBox.textContent = result.message || 'Đăng ký không thành công. Hãy thử lại.';
            alertBox.classList.remove('d-none');
        }
    } catch (err) {
        console.error('Lỗi đăng ký:', err);
        alertBox.textContent = 'Lỗi kết nối máy chủ. Vui lòng thử lại sau.';
        alertBox.classList.remove('d-none');
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
    }
}

// Xử lý Đăng xuất
async function handleLogout() {
    try {
        await fetch('/api/auth/logout', { method: 'POST' });
    } catch (err) {
        console.warn('Lỗi gọi API logout:', err);
    }
    state.currentProfile = null;
    applyRoleUI(null);
    loadRoleData();
    showToast('Đã đăng xuất thành công.', 'info');
}

// Mở modal Hồ sơ tài khoản (Tài Khoản)
async function openTaiKhoanModal() {
    const alertBox = document.getElementById('profile-alert');
    if (alertBox) alertBox.classList.add('d-none');

    try {
        const res = await fetch('/api/khach-hang/profile');
        if (res.status === 401) {
            showToast('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.', 'warning');
            openLoginModal();
            return;
        }
        if (!res.ok) {
            showToast('Không thể tải thông tin hồ sơ.', 'error');
            return;
        }

        const result = await res.json();
        const p = result.data;
        state.currentProfile = p;

        // Điền vào form
        document.getElementById('prof-username').value = p.username || '';
        document.getElementById('prof-email').value = p.email || '';
        document.getElementById('prof-hoten').value = p.hoTen || '';
        document.getElementById('prof-sdt').value = p.soDienThoai || '';
        document.getElementById('prof-ngaysinh').value = p.ngaySinh || '';
        document.getElementById('prof-diachi').value = p.diaChi || '';

        // Giới hạn ngày sinh tối đa là hôm nay
        document.getElementById('prof-ngaysinh').max = new Date().toISOString().split('T')[0];

        // Card tóm tắt
        const displayName = p.hoTen || p.username || 'Khách hàng';
        document.getElementById('profile-card-name').textContent = displayName;
        document.getElementById('profile-card-username').textContent = '@' + (p.username || '');
        document.getElementById('profile-card-since').textContent = p.ngayTao ? `Tham gia từ: ${formatDateDisplay(p.ngayTao)}` : 'Thành viên BusTrack';
        document.getElementById('profile-card-avatar').textContent = getInitials(displayName);

        const modal = new bootstrap.Modal(document.getElementById('taiKhoanModal'));
        modal.show();
    } catch (err) {
        console.error('Lỗi tải hồ sơ:', err);
        showToast('Lỗi kết nối máy chủ.', 'error');
    }
}

// Hoàn tác form tài khoản về dữ liệu đã lưu
function resetTaiKhoanForm() {
    const p = state.currentProfile;
    if (!p) return;

    document.getElementById('prof-username').value = p.username || '';
    document.getElementById('prof-email').value = p.email || '';
    document.getElementById('prof-hoten').value = p.hoTen || '';
    document.getElementById('prof-sdt').value = p.soDienThoai || '';
    document.getElementById('prof-ngaysinh').value = p.ngaySinh || '';
    document.getElementById('prof-diachi').value = p.diaChi || '';

    const alertBox = document.getElementById('profile-alert');
    if (alertBox) alertBox.classList.add('d-none');

    showToast('Đã khôi phục dữ liệu hồ sơ ban đầu.', 'info');
}

// Lưu thông tin tài khoản
async function handleSaveTaiKhoanProfile(e) {
    e.preventDefault();
    const alertBox = document.getElementById('profile-alert');
    if (alertBox) alertBox.classList.add('d-none');

    const hoTen = document.getElementById('prof-hoten').value.trim();
    const email = document.getElementById('prof-email').value.trim();
    const soDienThoai = document.getElementById('prof-sdt').value.trim();
    const ngaySinh = document.getElementById('prof-ngaysinh').value;
    const diaChi = document.getElementById('prof-diachi').value.trim();

    if (!hoTen) {
        alertBox.textContent = 'Vui lòng nhập họ và tên.';
        alertBox.classList.remove('d-none');
        return;
    }
    if (!EMAIL_RE.test(email)) {
        alertBox.textContent = 'Email không hợp lệ.';
        alertBox.classList.remove('d-none');
        return;
    }
    if (soDienThoai && !PHONE_RE.test(soDienThoai)) {
        alertBox.textContent = 'Số điện thoại gồm 10 số (bắt đầu bằng 0 hoặc +84).';
        alertBox.classList.remove('d-none');
        return;
    }

    const payload = {
        hoTen,
        email,
        soDienThoai: soDienThoai || null,
        ngaySinh: ngaySinh || null,
        diaChi: diaChi || null
    };

    const saveBtn = document.getElementById('prof-save-btn');
    const originalText = saveBtn.innerHTML;
    saveBtn.disabled = true;
    saveBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Đang lưu...';

    try {
        const res = await fetch('/api/khach-hang/profile', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const result = await res.json();

        if (res.ok) {
            state.currentProfile = result.data;
            showToast('Đã lưu thay đổi thông tin cá nhân!', 'success');

            // Cập nhật lại UI header
            if (state.currentUser) {
                state.currentUser.hoTen = result.data.hoTen;
                state.currentUser.email = result.data.email;
                updateAuthHeader(state.currentUser);
            }

            const modalEl = document.getElementById('taiKhoanModal');
            const modalInstance = bootstrap.Modal.getInstance(modalEl);
            if (modalInstance) modalInstance.hide();
        } else {
            alertBox.textContent = result.message || 'Không thể lưu thay đổi.';
            alertBox.classList.remove('d-none');
        }
    } catch (err) {
        console.error('Lỗi cập nhật hồ sơ:', err);
        alertBox.textContent = 'Lỗi kết nối máy chủ. Hãy thử lại.';
        alertBox.classList.remove('d-none');
    } finally {
        saveBtn.disabled = false;
        saveBtn.innerHTML = originalText;
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    // 1. Hỏi server xem đang đăng nhập với vai trò nào, rồi dựng giao diện tương ứng
    await checkAuthSession();

    // 2. Tải dữ liệu mà vai trò đó được phép xem
    loadRoleData();

    // 3. Tự động làm mới danh sách vé và chuyến xe đã đi khi mở tab Vé Đã Đặt & Đánh Giá
    const traCuuTabBtn = document.getElementById('tab-tracuu-btn');
    if (traCuuTabBtn) {
        traCuuTabBtn.addEventListener('shown.bs.tab', () => {
            if (state.currentRole === 'KHACH_HANG') loadMyTickets();
            if (state.currentRole === 'KHACH_HANG' || state.currentRole === 'ADMIN') loadRecentReviews();
        });
    }

    // 4. Vừa đăng ký xong ở trang register.html thì mời đăng nhập
    const params = new URLSearchParams(window.location.search);
    if (params.get('registered') === '1' && !state.currentUser) {
        openLoginModal();
        const u = params.get('u');
        if (u) document.getElementById('login-username').value = u;
    }

    // Thiết lập ngày mặc định cho bộ lọc: hôm nay
    const today = new Date().toISOString().split('T')[0];
    const dateInput = document.getElementById('search-ngay-di');
    if (dateInput) dateInput.value = today;
});
