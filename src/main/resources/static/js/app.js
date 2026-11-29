/**
 * ==============================================================
 * HỆ THỐNG THEO DÕI & TRA CỨU CHUYẾN XE - QUẢN LÝ BẾN XE
 * Trọng tâm 2 Đối Tượng: NHÀ XE & KHÁCH HÀNG
 * ==============================================================
 */

// Global Application State
const state = {
    currentUser: null,         // Object User sau khi login
    currentRole: null,         // KHACH_HANG, BEN_XE, NHA_XE, ADMIN
    currentUserId: null,       // maUser
    currentNhaXeId: 1,         // ID Nhà xe đang thao tác
    selectedTrip: null,
    selectedSeats: [],
    trips: [],
    vehicles: [],
    routes: [],                // Danh sách tuyến đường khai thác
    drivers: [],               // Danh sách đội ngũ tài xế
    nhaxes: [],
    customerProfile: null,
    maxAvailableSeats: 10,
    unitPrice: 0,
    bookingQuantity: 1
};

// ==============================================================
// 0. UTILITY FUNCTIONS & FORMATTERS
// ==============================================================

// Tự động định tuyến URL tương đối sang http://localhost:8080 nếu đang mở qua file:// hoặc cổng khác 8080
const _nativeFetch = (typeof window !== 'undefined' && window.fetch) ? window.fetch.bind(window) : null;
if (_nativeFetch) {
    window.fetch = async function(input, init) {
        init = init || {};
        if (typeof input === 'string') {
            const isLocal8080 = (window.location.protocol === 'http:' || window.location.protocol === 'https:') && window.location.port === '8080';
            const base = isLocal8080 ? '' : 'http://localhost:8080';
            if (input.startsWith('/api/')) {
                input = base + input;
            }
        }
        init.credentials = init.credentials || 'include';
        return _nativeFetch(input, init);
    };
}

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

function formatDuration(minutes) {
    if (!minutes && minutes !== 0) return 'Chưa xác định';
    const m = parseInt(minutes);
    const hours = Math.floor(m / 60);
    const mins = m % 60;
    if (hours === 0) return `${mins} phút`;
    if (mins === 0) return `${hours} giờ`;
    return `${hours} giờ ${mins} phút`;
}

function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    if (!message) return;
    if (typeof message === 'string' && (message === 'Failed to fetch' || message.includes('Failed to fetch') || message.includes('NetworkError'))) {
        message = 'Không thể kết nối đến máy chủ backend (http://localhost:8080). Vui lòng kiểm tra backend!';
    }

    // Chống thông báo lỗi trùng lặp xếp chồng nhau
    const existing = container.querySelectorAll('.custom-toast');
    for (let t of existing) {
        if (t.innerText && t.innerText.includes(message)) {
            return;
        }
    }

    const toast = document.createElement('div');
    toast.className = `custom-toast toast-${type}`;
    
    let icon = 'fa-circle-check';
    if (type === 'error') icon = 'fa-circle-xmark';
    if (type === 'info') icon = 'fa-circle-info';
    if (type === 'warning') icon = 'fa-triangle-exclamation';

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
// 1. AUTHENTICATION & LOGIN MANAGEMENT
// ==============================================================

function handleAccountTypeChange(type) {
    const uInput = document.getElementById('login-username');
    const pInput = document.getElementById('login-password');
    const errEl = document.getElementById('login-error');
    const hintEl = document.getElementById('login-hint-text');
    if (errEl) errEl.classList.add('d-none');

    if (type === 'NHA_XE') {
        if (uInput) uInput.value = 'hoanglong';
        if (pInput) pInput.value = '0900000001';
        if (hintEl) hintEl.innerHTML = 'Nhà xe: <strong>hoanglong</strong> (MK: <strong>0900000001</strong>) hoặc <strong>phuongtrang</strong> (MK: <strong>0900000002</strong>)';
    } else {
        if (uInput) uInput.value = 'khachhang';
        if (pInput) pInput.value = '123456';
        if (hintEl) hintEl.innerHTML = 'Khách hàng: <strong>khachhang</strong> / Mật khẩu: <strong>123456</strong>';
    }
}

function fillLoginDemo(username, password) {
    const uInput = document.getElementById('login-username');
    const pInput = document.getElementById('login-password');
    if (uInput) uInput.value = username;
    if (pInput) pInput.value = password;
    const errEl = document.getElementById('login-error');
    if (errEl) errEl.classList.add('d-none');
}

async function handleLogin(e) {
    if (e) {
        e.preventDefault();
        e.stopPropagation();
    }
    const uInput = document.getElementById('login-username');
    const pInput = document.getElementById('login-password');
    const username = uInput ? uInput.value.trim() : '';
    const password = pInput ? pInput.value.trim() : '';
    const errorEl = document.getElementById('login-error');
    if (errorEl) errorEl.classList.add('d-none');

    if (!username || !password) {
        if (errorEl) {
            errorEl.innerHTML = '<i class="fa-solid fa-triangle-exclamation me-1"></i> Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu!';
            errorEl.classList.remove('d-none');
        }
        return false;
    }

    try {
        let res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        // Tự động tương thích cả 2 mật khẩu: số điện thoại (dãy số bên cạnh) và 123456
        if (!res.ok && (password === '0900000001' || password === '0900000002' || password === '0987654321')) {
            const fallbackRes = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password: '123456' })
            });
            if (fallbackRes.ok) {
                res = fallbackRes;
            }
        }

        const result = await res.json();
        if (!res.ok || !result.data) {
            throw new Error(result.message || 'Tài khoản hoặc mật khẩu không chính xác!');
        }

        const user = result.data;
        state.currentUser = user;
        state.currentRole = user.vaiTro;
        state.currentUserId = user.maUser;
        sessionStorage.setItem('bus_user', JSON.stringify(user));
        localStorage.setItem('bus_user', JSON.stringify(user));

        showToast(`Đăng nhập thành công! Chào mừng ${user.username}`, 'success');
        applyUserSession();
    } catch (err) {
        if (errorEl) {
            errorEl.innerHTML = `<i class="fa-solid fa-triangle-exclamation me-1"></i> ${err.message || 'Đăng nhập thất bại!'}`;
            errorEl.classList.remove('d-none');
        } else {
            showToast(err.message, 'error');
        }
    }
    return false;
}

function handleLogout() {
    state.currentUser = null;
    state.currentRole = null;
    state.currentUserId = null;
    state.currentNhaXeId = null;
    sessionStorage.removeItem('bus_user');
    localStorage.removeItem('bus_user');
    showLoginPage();
    showToast('Đã đăng xuất khỏi hệ thống', 'info');
}

function showLoginPage() {
    const loginPage = document.getElementById('login-page');
    const mainContent = document.getElementById('main-content');
    const navUserActions = document.getElementById('navbar-user-actions');
    const btnHoSo = document.getElementById('btn-ho-so-kh');
    const btnVeDaDat = document.getElementById('btn-ve-da-dat');

    if (loginPage) loginPage.style.display = 'block';
    if (mainContent) mainContent.style.display = 'none';

    // Ẩn toàn bộ nút trên header khi ở trang login
    if (navUserActions) {
        navUserActions.classList.add('d-none');
        navUserActions.classList.remove('d-flex');
    }
    if (btnHoSo) {
        btnHoSo.classList.add('d-none');
        btnHoSo.classList.remove('d-inline-flex');
    }
    if (btnVeDaDat) {
        btnVeDaDat.classList.add('d-none');
        btnVeDaDat.classList.remove('d-inline-flex');
    }
}

async function applyUserSession() {
    const loginPage = document.getElementById('login-page');
    const mainContent = document.getElementById('main-content');
    const navUserActions = document.getElementById('navbar-user-actions');
    const btnHoSo = document.getElementById('btn-ho-so-kh');
    const btnVeDaDat = document.getElementById('btn-ve-da-dat');
    const displaySpan = document.getElementById('logged-in-display');

    if (loginPage) loginPage.style.display = 'none';
    if (mainContent) mainContent.style.display = 'block';

    // Hiện khu vực người dùng trên navbar
    if (navUserActions) {
        navUserActions.classList.remove('d-none');
        navUserActions.classList.add('d-flex');
    }

    const user = state.currentUser;
    const isNhaXe = (user.vaiTro === 'NHA_XE' || user.vaiTro === 'BEN_XE' || user.vaiTro === 'ADMIN');

    if (isNhaXe) {
        // GIAO DIỆN NHÀ XE: CHỈ QUẢN LÝ RIÊNG NHÀ XE NÀY
        state.currentNhaXeId = user.maUser;

        const khTab = document.getElementById('tab-khachhang');
        const nxTab = document.getElementById('tab-nhaxe');
        if (khTab) khTab.style.display = 'none';
        if (nxTab) nxTab.style.display = 'block';
        if (btnHoSo) {
            btnHoSo.classList.add('d-none');
            btnHoSo.classList.remove('d-inline-flex');
        }
        if (btnVeDaDat) {
            btnVeDaDat.classList.add('d-none');
            btnVeDaDat.classList.remove('d-inline-flex');
        }

        // Tên hiển thị nhà xe
        let tenNhaXe = user.username === 'hoanglong' ? 'Nhà xe Hoàng Long' : (user.username === 'phuongtrang' ? 'Nhà xe Phương Trang (FUTA)' : 'Nhà xe ' + user.username);
        let sdtNhaXe = user.soDienThoai || '';

        try {
            const res = await fetch('/api/nha-xe');
            if (res.ok) {
                const data = await res.json().catch(() => []);
                state.nhaxes = Array.isArray(data) ? data : [];
                const myNx = state.nhaxes.find(n => n.maUser === user.maUser);
                if (myNx) {
                    tenNhaXe = myNx.tenNhaXe;
                    sdtNhaXe = myNx.soDienThoai || sdtNhaXe;
                }
            }
        } catch (e) {}

        if (displaySpan) {
            displaySpan.innerHTML = `<i class="fa-solid fa-bus text-warning me-1"></i> <span class="fw-bold">${tenNhaXe}</span> (Nhà xe)`;
        }

        const badgeEl = document.getElementById('operator-current-nhaxe-badge');
        if (badgeEl) badgeEl.textContent = `${tenNhaXe} (${sdtNhaXe})`;
        const titleEl = document.getElementById('operator-current-nhaxe-title');
        if (titleEl) titleEl.textContent = tenNhaXe;

        try {
            await loadOperatorPortal();
        } catch (e) {
            console.error('Lỗi nạp cổng nhà xe:', e);
        }
    } else {
        // GIAO DIỆN KHÁCH HÀNG
        const khTab = document.getElementById('tab-khachhang');
        const nxTab = document.getElementById('tab-nhaxe');
        if (khTab) khTab.style.display = 'block';
        if (nxTab) nxTab.style.display = 'none';
        if (btnHoSo) {
            btnHoSo.classList.remove('d-none');
            btnHoSo.classList.add('d-inline-flex');
        }
        if (btnVeDaDat) {
            btnVeDaDat.classList.remove('d-none');
            btnVeDaDat.classList.add('d-inline-flex');
        }

        if (displaySpan) {
            displaySpan.innerHTML = `<i class="fa-solid fa-user text-info me-1"></i> <span class="fw-bold">${user.username}</span> (Khách hàng)`;
        }

        try { await loadKhachHangProfile(); } catch (e) {}
        try { await loadAllTrips(); } catch (e) {}
        try { await loadReviewsDisplay(); } catch (e) {}
    }
}

// ==============================================================
// 2. KHỞI TẠO ỨNG DỤNG (INITIALIZATION)
// ==============================================================

document.addEventListener('DOMContentLoaded', async () => {
    // 1. Cấu hình ngày tìm kiếm mặc định là hôm nay
    const todayStr = new Date().toISOString().split('T')[0];
    const searchDateEl = document.getElementById('search-ngay-di');
    if (searchDateEl) searchDateEl.value = todayStr;

    // 2. Kiểm tra xem người dùng đã đăng nhập chưa
    const savedUser = sessionStorage.getItem('bus_user');
    if (savedUser) {
        try {
            state.currentUser = JSON.parse(savedUser);
            state.currentRole = state.currentUser.vaiTro;
            state.currentUserId = state.currentUser.maUser;
            await applyUserSession();
            return;
        } catch (e) {
            sessionStorage.removeItem('bus_user');
        }
    }

    // 3. Nếu chưa đăng nhập thì hiện form đăng nhập
    showLoginPage();

    // 4. Nếu vừa chuyển từ trang đăng ký thành công sang
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('registered') === '1') {
        const registeredUser = urlParams.get('u');
        const uInput = document.getElementById('login-username');
        const pInput = document.getElementById('login-password');
        if (uInput && registeredUser) {
            uInput.value = decodeURIComponent(registeredUser);
        }
        if (pInput) {
            pInput.value = '';
            pInput.focus();
        }
        showToast('Đăng ký tài khoản thành công! Vui lòng nhập mật khẩu để đăng nhập.', 'success');
        // Xóa param trên URL để không lặp lại khi F5
        window.history.replaceState({}, document.title, window.location.pathname);
    }
});

async function loadNhaXeList() {
    try {
        const res = await fetch('/api/nha-xe');
        let data = [];
        if (res.ok) {
            data = await res.json().catch(() => []);
        }
        state.nhaxes = Array.isArray(data) ? data : [];

        const sel = document.getElementById('operator-nhaxe-select');
        if (sel) {
            sel.innerHTML = state.nhaxes.map(nx => `
                <option value="${nx.maUser}">${nx.tenNhaXe} (${nx.soDienThoai || 'Bến xe'})</option>
            `).join('');
            if (state.nhaxes.length > 0) state.currentNhaXeId = state.nhaxes[0].maUser;
        }
    } catch (err) {
        console.error('Lỗi tải danh sách nhà xe:', err);
    }
}

// ==============================================================
// 3. ĐỐI TƯỢNG KHÁCH HÀNG: THÔNG TIN CÁ NHÂN, CHẶNG ĐƯỜNG, ĐÁNH GIÁ
// ==============================================================

async function loadKhachHangProfile() {
    try {
        const res = await fetch(`/api/khach-hang/${state.currentUserId}`);
        if (!res.ok) return;
        const kh = await res.json().catch(() => null);
        if (!kh) return;
        state.customerProfile = kh;

        // Cập nhật chặng đường mong muốn lên giao diện
        const favRouteBox = document.getElementById('customer-favorite-route-text');
        if (favRouteBox) {
            if (kh.changDuongMongMuon && kh.changDuongMongMuon.trim()) {
                favRouteBox.textContent = kh.changDuongMongMuon;
            } else {
                favRouteBox.textContent = 'Chưa lưu chặng đường mong muốn';
            }
        }

        // Cập nhật vào form modal an toàn
        const setVal = (id, val) => {
            const el = document.getElementById(id);
            if (el) el.value = val || '';
        };
        setVal('kh-hoten', kh.hoTen);
        setVal('kh-sdt', kh.soDienThoai);
        setVal('kh-email', kh.email);
        setVal('kh-diachi', kh.diaChi);
        setVal('kh-ngaysinh', kh.ngaySinh);
        setVal('kh-cccd', kh.cccd);
        setVal('kh-changduong', kh.changDuongMongMuon);

        // Cập nhật tên vào form đặt vé & đánh giá
        setVal('booking-fullname', kh.hoTen);
        setVal('booking-phone', kh.soDienThoai);
        setVal('booking-email', kh.email);
        setVal('review-customer-name', kh.hoTen);

    } catch (err) {
        console.error('Lỗi tải hồ sơ khách hàng:', err);
    }
}

function openKhachHangProfileModal() {
    const modal = new bootstrap.Modal(document.getElementById('khachHangModal'));
    modal.show();
}

async function handleSaveKhachHangProfile(e) {
    e.preventDefault();
    const payload = {
        hoTen: document.getElementById('kh-hoten').value.trim(),
        soDienThoai: document.getElementById('kh-sdt').value.trim(),
        email: document.getElementById('kh-email').value.trim(),
        diaChi: document.getElementById('kh-diachi').value.trim(),
        ngaySinh: document.getElementById('kh-ngaysinh').value || null,
        cccd: document.getElementById('kh-cccd').value.trim(),
        changDuongMongMuon: document.getElementById('kh-changduong') ? document.getElementById('kh-changduong').value.trim() : (state.customerProfile ? state.customerProfile.changDuongMongMuon : '')
    };

    try {
        const res = await fetch(`/api/khach-hang/${state.currentUserId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Lỗi cập nhật hồ sơ');

        showToast('Cập nhật thông tin cá nhân khách hàng thành công!', 'success');
        bootstrap.Modal.getInstance(document.getElementById('khachHangModal')).hide();
        loadKhachHangProfile();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// Bấm 1-click để áp dụng chặng đường mong muốn vào ô tìm kiếm
function applyCustomerFavoriteRoute() {
    if (!state.customerProfile || !state.customerProfile.changDuongMongMuon) {
        openKhachHangProfileModal();
        return;
    }
    const route = state.customerProfile.changDuongMongMuon;
    const parts = route.split(/[-–—>]/).map(s => s.trim());
    if (parts.length >= 2) {
        document.getElementById('search-diem-di').value = parts[0];
        document.getElementById('search-diem-den').value = parts[1];
        showToast(`Đã áp dụng chặng đường mong muốn: ${parts[0]} -> ${parts[1]}`, 'info');
        handleSearchTrips();
    } else {
        openKhachHangProfileModal();
    }
}

// Nút lưu nhanh chặng đường đang chọn làm mong muốn
async function saveCurrentRouteAsFavorite() {
    const diemDi = document.getElementById('search-diem-di').value;
    const diemDen = document.getElementById('search-diem-den').value;
    if (!diemDi || !diemDen) {
        showToast('Vui lòng chọn cả Điểm đi và Điểm đến trước khi lưu chặng mong muốn', 'warning');
        return;
    }
    const changDuong = `${diemDi} - ${diemDen}`;
    try {
        const res = await fetch(`/api/khach-hang/${state.currentUserId}/chang-duong`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ changDuong })
        });
        if (!res.ok) throw new Error('Không thể lưu chặng đường mong muốn');
        showToast(`Đã lưu "${changDuong}" làm chặng đường mong muốn của bạn!`, 'success');
        loadKhachHangProfile();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// Tìm kiếm chuyến xe theo chặng đường & thời gian đi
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
        if (!res.ok) throw new Error('Không thể tra cứu chuyến xe');
        const data = await res.json().catch(() => []);
        const list = Array.isArray(data) ? data : [];
        renderTripsList(list);
        showToast(`Tìm thấy ${list.length} chuyến xe phù hợp với chặng đường & thời gian đi`, 'info');
    } catch (err) {
        showToast('Lỗi khi tra cứu chuyến xe: ' + (err.message || 'Mất kết nối'), 'error');
    }
}

async function loadAllTrips() {
    try {
        const res = await fetch('/api/chuyen-xe');
        if (!res.ok) throw new Error('Lỗi máy chủ khi lấy danh sách chuyến');
        const data = await res.json().catch(() => []);
        const list = Array.isArray(data) ? data : [];
        renderTripsList(list);
    } catch (err) {
        console.error('Lỗi tải danh sách chuyến xe:', err);
    }
}

function renderTripsList(trips) {
    state.trips = trips || [];
    const container = document.getElementById('trips-container');
    const countEl = document.getElementById('total-trips-count');
    if (countEl) countEl.textContent = `${(trips || []).length} chuyến`;

    if (trips.length === 0) {
        container.innerHTML = `
            <div class="col-12 text-center py-5">
                <i class="fa-solid fa-bus-simple fa-3x text-muted mb-3 opacity-50"></i>
                <h5 class="text-muted">Không tìm thấy chuyến xe nào phù hợp với chặng đường & thời gian đi.</h5>
                <p class="small text-muted">Vui lòng thử lại với ngày khởi hành hoặc chặng đường khác.</p>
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
        const thoiGianStr = formatDuration(t.thoiGianDiChuyenPhut);

        return `
            <div class="col-lg-6">
                <div class="custom-card p-4 h-100 d-flex flex-column justify-content-between position-relative shadow-sm">
                    <!-- Nhà xe & Tuyến -->
                    <div class="d-flex justify-content-between align-items-start mb-2">
                        <div>
                            <span class="badge bg-primary bg-opacity-10 text-primary fw-bold px-2 py-1 mb-1">
                                <i class="fa-solid fa-building me-1"></i> ${t.tenNhaXe || 'Nhà xe đối tác'}
                            </span>
                            <h5 class="fw-bold m-0 text-dark">${t.tenTuyen || (t.diemDi + ' - ' + t.diemDen)}</h5>
                        </div>
                        <div class="text-end">
                            <div class="fs-4 fw-bold text-danger">${formatVND(t.giaVe)}</div>
                            <div class="small text-muted">/ vé / chỗ</div>
                        </div>
                    </div>

                    <!-- Thời gian xuất bến, Thời gian di chuyển & Giờ đến -->
                    <div class="my-3 p-3 bg-light rounded-3 border">
                        <div class="row g-2 align-items-center">
                            <div class="col-5">
                                <div class="small text-muted">Xuất bến:</div>
                                <div class="fw-bold fs-6 text-dark">${formatDateTime(t.khoiHanh)}</div>
                                <div class="small text-primary"><i class="fa-solid fa-location-dot me-1"></i>${t.diemDi || 'Bến xe'}</div>
                            </div>
                            <div class="col-2 text-center text-muted">
                                <div class="small fw-semibold text-primary" style="font-size:0.75rem;">${thoiGianStr}</div>
                                <i class="fa-solid fa-arrow-right-long fs-5 text-primary"></i>
                            </div>
                            <div class="col-5 text-end">
                                <div class="small text-muted">Dự kiến đến:</div>
                                <div class="fw-bold fs-6 text-dark">${formatDateTime(t.duKienDen)}</div>
                                <div class="small text-danger"><i class="fa-solid fa-location-crosshairs me-1"></i>${t.diemDen || 'Đích đến'}</div>
                            </div>
                        </div>
                    </div>

                    <!-- Xe & Tài xế phụ trách chuyến xe -->
                    <div class="d-flex justify-content-between align-items-center pt-2 border-top flex-wrap gap-2">
                        <div class="small">
                            <div><i class="fa-solid fa-van-shuttle me-1 text-muted"></i><strong>Xe:</strong> ${t.bienSoXe || 'Xe'} ${t.hangXe ? `<span class="badge bg-light text-dark border ms-1">${t.hangXe}</span>` : ''} (${t.loaiXe || 'Tiêu chuẩn'})</div>
                            <div><i class="fa-solid fa-id-card me-1 text-success"></i><strong>Tài xế:</strong> ${t.tenTaiXe || 'Tài xế theo chuyến'} ${t.sdtTaiXe ? `(${t.sdtTaiXe})` : ''}</div>
                            <div class="fw-semibold text-success"><i class="fa-solid fa-chair me-1"></i>Còn ${t.soGheTrong ?? t.soCho ?? 0} ghế trống</div>
                        </div>
                        <div class="d-flex gap-2">
                            <button class="btn btn-outline-warning btn-sm fw-semibold" onclick="openReviewTripModal(${t.maChuyen}, '${t.tenTuyen || (t.diemDi + ' - ' + t.diemDen)}')">
                                <i class="fa-solid fa-star me-1"></i>Đánh Giá
                            </button>
                            ${canBook ? `
                                <button class="btn btn-primary btn-sm fw-bold px-3" onclick="openBookingModal(${t.maChuyen})">
                                    <i class="fa-solid fa-ticket me-1"></i>Đặt Vé
                                </button>
                            ` : `
                                <button class="btn btn-secondary btn-sm" disabled>
                                    ${t.trangThai === 'SAP_KHOI_HANH' ? 'Hết Ghế' : statusBadge}
                                </button>
                            `}
                        </div>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// Đánh giá chuyến xe
async function loadReviewsDisplay() {
    const container = document.getElementById('reviews-display-container');
    if (!container) return;
    try {
        const res = await fetch('/api/danh-gia');
        let list = [];
        if (res.ok) {
            list = await res.json().catch(() => []);
        }
        if (!Array.isArray(list) || list.length === 0) {
            container.innerHTML = `<div class="col-12 text-muted text-center py-3">Chưa có nhận xét đánh giá nào. Hãy là người đầu tiên đánh giá!</div>`;
            return;
        }
        container.innerHTML = list.map(r => {
            const stars = '★'.repeat(r.soSao) + '☆'.repeat(Math.max(0, 5 - r.soSao));
            return `
                <div class="col-md-6">
                    <div class="p-3 bg-white rounded-3 border shadow-sm h-100">
                        <div class="d-flex justify-content-between align-items-center mb-1">
                            <span class="fw-bold text-dark"><i class="fa-solid fa-user-circle text-primary me-1"></i>${r.tenKhachHang}</span>
                            <span class="text-warning fw-bold fs-5">${stars}</span>
                        </div>
                        <div class="text-muted small mb-2"><i class="fa-regular fa-clock me-1"></i>${formatDateTime(r.ngayDanhGia)}</div>
                        <div class="text-secondary small">${r.noiDung}</div>
                    </div>
                </div>
            `;
        }).join('');
    } catch (err) {
        console.error('Lỗi tải đánh giá:', err);
    }
}

function openReviewModalDirect() {
    document.getElementById('review-trip-id').value = 1;
    document.getElementById('review-trip-name').value = 'Hà Nội - Hải Phòng (Chuyến khởi hành)';
    setStarRating(5);
    document.getElementById('review-content').value = '';
    new bootstrap.Modal(document.getElementById('danhGiaModal')).show();
}

function openReviewTripModal(tripId, tripName) {
    document.getElementById('review-trip-id').value = tripId;
    document.getElementById('review-trip-name').value = tripName || `Chuyến xe #${tripId}`;
    setStarRating(5);
    document.getElementById('review-content').value = '';
    new bootstrap.Modal(document.getElementById('danhGiaModal')).show();
}

function setStarRating(rating) {
    document.getElementById('review-rating-value').value = rating;
    const stars = document.querySelectorAll('#rating-stars .star-item');
    stars.forEach((s, idx) => {
        if (idx < rating) {
            s.classList.remove('fa-regular');
            s.classList.add('fa-solid');
        } else {
            s.classList.remove('fa-solid');
            s.classList.add('fa-regular');
        }
    });
}

async function handleSubmitDanhGia(e) {
    e.preventDefault();
    const maChuyen = parseInt(document.getElementById('review-trip-id').value);
    const tenKhachHang = document.getElementById('review-customer-name').value.trim();
    const soSao = parseInt(document.getElementById('review-rating-value').value) || 5;
    const noiDung = document.getElementById('review-content').value.trim();

    const payload = {
        maChuyen,
        maKhachHang: state.currentUserId,
        tenKhachHang,
        soSao,
        noiDung
    };

    try {
        const res = await fetch('/api/danh-gia', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error('Không thể gửi đánh giá');
        showToast('Cảm ơn bạn đã gửi đánh giá chuyến xe!', 'success');
        bootstrap.Modal.getInstance(document.getElementById('danhGiaModal')).hide();
        loadReviewsDisplay();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// ==============================================================
// 4. ĐỐI TƯỢNG NHÀ XE: QUẢN LÝ XE, ĐIỀU ĐỘ BẾN, TÀI XẾ, THỜI GIAN
// ==============================================================

async function loadOperatorPortal() {
    const nxId = state.currentNhaXeId || (state.currentUser ? state.currentUser.maUser : 1);
    if (!nxId) return;

    try {
        // 1. Quản lý số lượng xe đến, xe đi, còn ở bến (KPI)
        const resStats = await fetch(`/api/xe/thong-ke?maNhaXe=${nxId}`);
        if (resStats.ok) {
            const stats = await resStats.json().catch(() => ({}));
            const elTong = document.getElementById('op-tong-xe');
            if (elTong) elTong.textContent = stats.tongSoXe ?? 0;
            const elBen = document.getElementById('op-xe-ben');
            if (elBen) elBen.textContent = stats.conOBen ?? 0;
            const elDen = document.getElementById('op-xe-den');
            if (elDen) elDen.textContent = stats.xeDen ?? 0;
            const elDi = document.getElementById('op-xe-di');
            if (elDi) elDi.textContent = stats.xeDi ?? 0;
        }

        // 2. Danh sách xe & hãng xe của riêng nhà xe này
        const resXe = await fetch(`/api/xe?maNhaXe=${nxId}`);
        if (resXe.ok) {
            const listXe = await resXe.json().catch(() => []);
            state.vehicles = Array.isArray(listXe) ? listXe : [];
            renderOperatorVehicles(state.vehicles);
        }

        // 3. Danh sách tuyến đường khai thác
        await loadOperatorTuyenXe();

        // 4. Danh sách tài xế của nhà xe
        await loadOperatorTaiXe(nxId);

        // 5. Danh sách chuyến xe & thời gian di chuyển của riêng nhà xe này
        const resCx = await fetch(`/api/chuyen-xe?maNhaXe=${nxId}`);
        if (resCx.ok) {
            const listCx = await resCx.json().catch(() => []);
            renderOperatorTrips(Array.isArray(listCx) ? listCx : []);
        }

    } catch (err) {
        console.error('Lỗi nạp cổng nhà xe:', err);
    }
}

function renderOperatorVehicles(vehicles) {
    const tbody = document.getElementById('op-vehicles-table');
    if (!tbody) return;

    if (vehicles.length === 0) {
        tbody.innerHTML = `<tr><td colspan="9" class="text-center text-muted py-4">Nhà xe chưa đăng ký xe nào. Hãy bấm "Thêm Xe Mới".</td></tr>`;
        return;
    }

    tbody.innerHTML = vehicles.map(v => {
        let badgeClass = 'badge bg-success';
        let label = 'Còn ở bến';
        if (v.trangThai === 'XE_DEN') { badgeClass = 'badge bg-info text-dark'; label = 'Xe đến (Cập bến)'; }
        if (v.trangThai === 'XE_DI') { badgeClass = 'badge bg-warning text-dark'; label = 'Xe đi (Xuất bến)'; }
        if (v.trangThai === 'BAO_TRI') { badgeClass = 'badge bg-danger'; label = 'Bảo trì'; }

        return `
            <tr>
                <td class="fw-bold">#${v.maXe}</td>
                <td><span class="badge bg-dark font-monospace fs-6">${v.bienSo}</span></td>
                <td><span class="badge bg-light text-dark border fw-semibold">${v.hangXe || 'Thaco'}</span></td>
                <td>${v.loaiXe}</td>
                <td><span class="fw-semibold">${v.soCho} chỗ</span></td>
                <td><span class="${badgeClass} px-2 py-1"><i class="fa-solid fa-circle fa-2xs me-1"></i>${label}</span></td>
                <td>
                    <!-- Cập nhật nhanh trạng thái xe đến, xe đi, còn ở bến -->
                    <div class="btn-group btn-group-sm" role="group">
                        <button class="btn btn-outline-success ${v.trangThai === 'CON_O_BEN' ? 'active' : ''}" onclick="updateXeStatus(${v.maXe}, 'CON_O_BEN')" title="Đậu trong bến">Ở bến</button>
                        <button class="btn btn-outline-info ${v.trangThai === 'XE_DEN' ? 'active' : ''}" onclick="updateXeStatus(${v.maXe}, 'XE_DEN')" title="Vừa cập bến">Xe đến</button>
                        <button class="btn btn-outline-warning ${v.trangThai === 'XE_DI' ? 'active' : ''}" onclick="updateXeStatus(${v.maXe}, 'XE_DI')" title="Xuất bến chạy">Xe đi</button>
                        <button class="btn btn-outline-danger ${v.trangThai === 'BAO_TRI' ? 'active' : ''}" onclick="updateXeStatus(${v.maXe}, 'BAO_TRI')" title="Bảo dưỡng">Bảo trì</button>
                    </div>
                </td>
                <td>
                    <!-- Quản lý thời gian di chuyển của từng xe -->
                    <button class="btn btn-outline-primary btn-sm fw-semibold" onclick="viewXeThoiGianDiChuyen(${v.maXe}, '${v.bienSo}')">
                        <i class="fa-solid fa-clock me-1"></i>Xem Thời Gian
                    </button>
                </td>
                <td>
                    <button class="btn btn-outline-primary btn-sm me-1" onclick="openEditXeModal(${v.maXe})" title="Chỉnh sửa xe">
                        <i class="fa-solid fa-pen"></i>
                    </button>
                    <button class="btn btn-outline-danger btn-sm" onclick="handleDeleteXe(${v.maXe})" title="Xóa xe">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

async function updateXeStatus(xeId, trangThai) {
    try {
        const res = await fetch(`/api/xe/${xeId}/trang-thai`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ trangThai })
        });
        if (!res.ok) throw new Error('Không thể cập nhật trạng thái bến bãi');
        showToast('Cập nhật trạng thái xe thành công!', 'success');
        loadOperatorPortal();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// ==============================================================
// 4.1. QUẢN LÝ TUYẾN ĐƯỜNG KHAI THÁC (ROUTES)
// ==============================================================

async function loadOperatorTuyenXe() {
    try {
        const res = await fetch('/api/tuyen-xe');
        let routes = [];
        if (res.ok) {
            routes = await res.json().catch(() => []);
        }
        state.routes = Array.isArray(routes) ? routes : [];
        renderOperatorRoutes(state.routes);
    } catch (err) {
        console.error('Lỗi tải danh sách tuyến xe:', err);
    }
}

function renderOperatorRoutes(routes) {
    const tbody = document.getElementById('op-routes-table');
    if (!tbody) return;

    if (!routes || routes.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted py-4">Chưa có tuyến đường khai thác nào. Hãy thêm tuyến mới!</td></tr>`;
        return;
    }

    tbody.innerHTML = routes.map(r => `
        <tr>
            <td class="fw-bold">#${r.maTuyen}</td>
            <td><strong>${r.tenTuyen}</strong></td>
            <td><span class="badge bg-light text-primary border px-2 py-1"><i class="fa-solid fa-location-dot me-1"></i>${r.diemDi}</span></td>
            <td><span class="badge bg-light text-danger border px-2 py-1"><i class="fa-solid fa-location-crosshairs me-1"></i>${r.diemDen}</span></td>
            <td><span class="fw-semibold">${r.khoangCachKm ?? '--'} km</span></td>
            <td><span class="badge bg-info text-dark font-monospace">${formatDuration(r.thoiGianDuKienPhut)}</span></td>
            <td>
                <button class="btn btn-outline-primary btn-sm me-1" onclick="openEditTuyenXeModal(${r.maTuyen})" title="Sửa tuyến đường">
                    <i class="fa-solid fa-pen"></i>
                </button>
                <button class="btn btn-outline-danger btn-sm" onclick="handleDeleteTuyenXe(${r.maTuyen})" title="Xóa tuyến đường">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </td>
        </tr>
    `).join('');
}

function autoGenTuyenName() {
    const dd = document.getElementById('tuyen-diemdi').value.trim();
    const de = document.getElementById('tuyen-diemden').value.trim();
    if (dd && de) {
        document.getElementById('tuyen-tentuyen').value = `${dd} - ${de}`;
    }
}

function openCreateTuyenXeModal() {
    document.getElementById('tuyen-id').value = '';
    document.getElementById('tuyen-tentuyen').value = '';
    document.getElementById('tuyen-diemdi').value = '';
    document.getElementById('tuyen-diemden').value = '';
    document.getElementById('tuyen-khoangcach').value = 120;
    document.getElementById('tuyen-thoigian').value = 120;
    document.getElementById('tuyenXeModalTitle').innerHTML = `<i class="fa-solid fa-route me-2"></i>Thêm Tuyến Đường Khai Thác`;
    new bootstrap.Modal(document.getElementById('tuyenXeModal')).show();
}

function openEditTuyenXeModal(id) {
    const r = (state.routes || []).find(x => x.maTuyen == id);
    if (!r) return;
    document.getElementById('tuyen-id').value = r.maTuyen;
    document.getElementById('tuyen-tentuyen').value = r.tenTuyen || '';
    document.getElementById('tuyen-diemdi').value = r.diemDi || '';
    document.getElementById('tuyen-diemden').value = r.diemDen || '';
    document.getElementById('tuyen-khoangcach').value = r.khoangCachKm || 100;
    document.getElementById('tuyen-thoigian').value = r.thoiGianDuKienPhut || 120;
    document.getElementById('tuyenXeModalTitle').innerHTML = `<i class="fa-solid fa-pen-to-square me-2"></i>Chỉnh Sửa Tuyến Đường`;
    new bootstrap.Modal(document.getElementById('tuyenXeModal')).show();
}

async function handleSaveTuyenXe(e) {
    e.preventDefault();
    const id = document.getElementById('tuyen-id').value;
    const payload = {
        tenTuyen: document.getElementById('tuyen-tentuyen').value.trim(),
        diemDi: document.getElementById('tuyen-diemdi').value.trim(),
        diemDen: document.getElementById('tuyen-diemden').value.trim(),
        khoangCachKm: parseFloat(document.getElementById('tuyen-khoangcach').value) || 100,
        thoiGianDuKienPhut: parseInt(document.getElementById('tuyen-thoigian').value) || 120
    };

    try {
        const url = id ? `/api/tuyen-xe/${id}` : '/api/tuyen-xe';
        const method = id ? 'PUT' : 'POST';
        const res = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Lỗi lưu tuyến đường');

        showToast(id ? 'Cập nhật tuyến đường thành công!' : 'Thêm tuyến đường mới thành công!', 'success');
        bootstrap.Modal.getInstance(document.getElementById('tuyenXeModal')).hide();
        loadOperatorTuyenXe();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function handleDeleteTuyenXe(id) {
    if (!confirm('Bạn có chắc chắn muốn xóa tuyến đường khai thác này?')) return;
    try {
        const res = await fetch(`/api/tuyen-xe/${id}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('Không thể xóa tuyến đường này (có thể đang có chuyến chạy)');
        showToast('Đã xóa tuyến đường thành công!', 'success');
        loadOperatorTuyenXe();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// ==============================================================
// 4.2. QUẢN LÝ ĐỘI NGŨ TÀI XẾ (DRIVERS)
// ==============================================================

async function loadOperatorTaiXe(nxId) {
    try {
        const res = await fetch(`/api/tai-xe?maNhaXe=${nxId}`);
        let drivers = [];
        if (res.ok) {
            drivers = await res.json().catch(() => []);
        }
        state.drivers = Array.isArray(drivers) ? drivers : [];
        renderOperatorDrivers(state.drivers);
    } catch (err) {
        console.error('Lỗi tải danh sách tài xế:', err);
    }
}

function renderOperatorDrivers(drivers) {
    const tbody = document.getElementById('op-drivers-table');
    if (!tbody) return;

    if (!drivers || drivers.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" class="text-center text-muted py-4">Nhà xe chưa có tài xế nào trong danh sách. Hãy thêm tài xế mới!</td></tr>`;
        return;
    }

    tbody.innerHTML = drivers.map(d => {
        let badge = '<span class="badge bg-success">Sẵn sàng nhận chuyến</span>';
        if (d.trangThai === 'DANG_CHAY') badge = '<span class="badge bg-warning text-dark">Đang lái xe trên tuyến</span>';
        if (d.trangThai === 'NGHI_PHEP') badge = '<span class="badge bg-secondary">Nghỉ ca / Nghỉ phép</span>';

        return `
            <tr>
                <td class="fw-bold">#${d.maTaiXe}</td>
                <td><strong class="text-dark">${d.hoTen}</strong></td>
                <td><a href="tel:${d.soDienThoai}" class="text-decoration-none fw-semibold"><i class="fa-solid fa-phone me-1 text-success"></i>${d.soDienThoai}</a></td>
                <td><span class="font-monospace text-muted small">${d.soGPLX || '--'}</span></td>
                <td><span class="badge bg-dark font-monospace">Hạng ${d.loaiBang}</span></td>
                <td>${badge}</td>
                <td>
                    <div class="btn-group btn-group-sm">
                        <button class="btn btn-outline-success ${d.trangThai === 'RANH' ? 'active' : ''}" onclick="updateTaiXeStatus(${d.maTaiXe}, 'RANH')" title="Sẵn sàng">Rảnh</button>
                        <button class="btn btn-outline-warning ${d.trangThai === 'DANG_CHAY' ? 'active' : ''}" onclick="updateTaiXeStatus(${d.maTaiXe}, 'DANG_CHAY')" title="Đang chạy">Chạy</button>
                        <button class="btn btn-outline-secondary ${d.trangThai === 'NGHI_PHEP' ? 'active' : ''}" onclick="updateTaiXeStatus(${d.maTaiXe}, 'NGHI_PHEP')" title="Nghỉ phép">Nghỉ</button>
                    </div>
                </td>
                <td>
                    <button class="btn btn-outline-primary btn-sm me-1" onclick="openEditTaiXeModal(${d.maTaiXe})" title="Sửa tài xế">
                        <i class="fa-solid fa-pen"></i>
                    </button>
                    <button class="btn btn-outline-danger btn-sm" onclick="handleDeleteTaiXe(${d.maTaiXe})" title="Xóa tài xế">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

function openCreateTaiXeModal() {
    document.getElementById('taixe-id').value = '';
    document.getElementById('taixe-hoten').value = '';
    document.getElementById('taixe-sdt').value = '';
    document.getElementById('taixe-gplx').value = 'GPLX-' + Math.floor(100000 + Math.random() * 900000);
    document.getElementById('taixe-loaibang').value = 'D';
    document.getElementById('taixe-trangthai').value = 'RANH';
    document.getElementById('taiXeModalTitle').innerHTML = `<i class="fa-solid fa-id-card me-2"></i>Thêm Tài Xế Mới`;
    new bootstrap.Modal(document.getElementById('taiXeModal')).show();
}

function openEditTaiXeModal(id) {
    const d = (state.drivers || []).find(x => x.maTaiXe == id);
    if (!d) return;
    document.getElementById('taixe-id').value = d.maTaiXe;
    document.getElementById('taixe-hoten').value = d.hoTen || '';
    document.getElementById('taixe-sdt').value = d.soDienThoai || '';
    document.getElementById('taixe-gplx').value = d.soGPLX || '';
    document.getElementById('taixe-loaibang').value = d.loaiBang || 'D';
    document.getElementById('taixe-trangthai').value = d.trangThai || 'RANH';
    document.getElementById('taiXeModalTitle').innerHTML = `<i class="fa-solid fa-user-pen me-2"></i>Chỉnh Sửa Thông Tin Tài Xế`;
    new bootstrap.Modal(document.getElementById('taiXeModal')).show();
}

async function handleSaveTaiXe(e) {
    e.preventDefault();
    const id = document.getElementById('taixe-id').value;
    const nxId = state.currentNhaXeId || (state.currentUser ? state.currentUser.maUser : 1);
    const payload = {
        maNhaXe: nxId,
        hoTen: document.getElementById('taixe-hoten').value.trim(),
        soDienThoai: document.getElementById('taixe-sdt').value.trim(),
        soGPLX: document.getElementById('taixe-gplx').value.trim(),
        loaiBang: document.getElementById('taixe-loaibang').value,
        trangThai: document.getElementById('taixe-trangthai').value
    };

    try {
        const url = id ? `/api/tai-xe/${id}` : '/api/tai-xe';
        const method = id ? 'PUT' : 'POST';
        const res = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Lỗi lưu thông tin tài xế');

        showToast(id ? 'Cập nhật tài xế thành công!' : 'Thêm tài xế mới thành công!', 'success');
        bootstrap.Modal.getInstance(document.getElementById('taiXeModal')).hide();
        loadOperatorTaiXe(nxId);
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function updateTaiXeStatus(id, trangThai) {
    try {
        const res = await fetch(`/api/tai-xe/${id}/trang-thai`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ trangThai })
        });
        if (!res.ok) throw new Error('Không thể cập nhật trạng thái tài xế');
        showToast('Cập nhật trạng thái tài xế thành công!', 'success');
        const nxId = state.currentNhaXeId || (state.currentUser ? state.currentUser.maUser : 1);
        loadOperatorTaiXe(nxId);
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function handleDeleteTaiXe(id) {
    if (!confirm('Bạn có chắc chắn muốn xóa tài xế này khỏi danh sách?')) return;
    try {
        const res = await fetch(`/api/tai-xe/${id}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('Không thể xóa tài xế');
        showToast('Đã xóa tài xế thành công!', 'success');
        const nxId = state.currentNhaXeId || (state.currentUser ? state.currentUser.maUser : 1);
        loadOperatorTaiXe(nxId);
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// Quản lý thời gian di chuyển của từng xe (Modal xem lịch sử & thời gian chạy của xe)
async function viewXeThoiGianDiChuyen(maXe, bienSo) {
    document.getElementById('xeLichTrinhTitle').innerHTML = `<i class="fa-solid fa-clock-rotate-left me-2 text-warning"></i>Thời Gian Di Chuyển Của Xe: <span class="badge bg-primary font-monospace">${bienSo}</span>`;
    const container = document.getElementById('xe-thoi-gian-container');
    container.innerHTML = '<div class="text-center py-4"><i class="fa-solid fa-spinner fa-spin fa-2x"></i> Đang tải dữ liệu...</div>';
    new bootstrap.Modal(document.getElementById('xeLichTrinhModal')).show();

    try {
        const res = await fetch(`/api/xe/${maXe}/chuyen-xe`);
        let list = [];
        if (res.ok) {
            list = await res.json().catch(() => []);
        }
        if (!Array.isArray(list) || list.length === 0) {
            container.innerHTML = `<div class="alert alert-info text-center m-0">Xe <strong>${bienSo}</strong> chưa được phân công chuyến nào trong kế hoạch.</div>`;
            return;
        }

        let totalMinutes = 0;
        const rows = list.map(c => {
            const mins = c.thoiGianDiChuyenPhut || 0;
            totalMinutes += mins;
            return `
                <tr>
                    <td class="fw-bold">#${c.maChuyen}</td>
                    <td><strong>${c.diemDi || 'Bến xe'}</strong> &rarr; <strong>${c.diemDen || 'Đích'}</strong></td>
                    <td>${formatDateTime(c.khoiHanh)}</td>
                    <td>${formatDateTime(c.duKienDen)}</td>
                    <td><span class="badge bg-primary fs-6">${formatDuration(mins)}</span></td>
                    <td>${c.tenTaiXe || 'Tài xế'} ${c.sdtTaiXe ? `(${c.sdtTaiXe})` : ''}</td>
                    <td><span class="badge bg-secondary">${c.trangThai}</span></td>
                </tr>
            `;
        }).join('');

        container.innerHTML = `
            <div class="d-flex justify-content-between align-items-center mb-3 p-3 bg-light rounded-3 border">
                <div>Tổng số chuyến xe đã/đang chạy: <strong>${list.length} chuyến</strong></div>
                <div>Tổng thời gian xe lăn bánh: <strong class="text-primary fs-5">${formatDuration(totalMinutes)}</strong></div>
            </div>
            <div class="table-responsive">
                <table class="table table-bordered table-hover align-middle mb-0">
                    <thead class="table-dark">
                        <tr>
                            <th>Mã Chuyến</th>
                            <th>Lộ Trình</th>
                            <th>Giờ Khởi Hành</th>
                            <th>Giờ Đến Dự Kiến</th>
                            <th>Thời Gian Di Chuyển</th>
                            <th>Tài Xế Phụ Trách</th>
                            <th>Trạng Thái</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        `;
    } catch (err) {
        container.innerHTML = `<div class="alert alert-danger">Lỗi tải dữ liệu thời gian di chuyển: ${err.message}</div>`;
    }
}

function renderOperatorTrips(trips) {
    const tbody = document.getElementById('op-trips-table');
    if (!tbody) return;

    if (trips.length === 0) {
        tbody.innerHTML = `<tr><td colspan="10" class="text-center text-muted py-4">Chưa có chuyến xe nào được lập. Hãy tạo chuyến xe mới!</td></tr>`;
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
                <td><span class="badge bg-dark font-monospace">${t.bienSoXe || 'Xe'}</span> <small class="text-muted">(${t.loaiXe || ''})</small></td>
                <td><strong>${t.diemDi || ''}</strong> &rarr; <strong>${t.diemDen || ''}</strong></td>
                <td>
                    <span class="text-dark fw-semibold"><i class="fa-solid fa-id-card text-success me-1"></i>${t.tenTaiXe || 'Tài xế'}</span>
                    ${t.sdtTaiXe ? `<br><small class="text-muted"><i class="fa-solid fa-phone me-1"></i>${t.sdtTaiXe}</small>` : ''}
                </td>
                <td class="small fw-semibold">${formatDateTime(t.khoiHanh)}</td>
                <td class="small text-muted">${formatDateTime(t.duKienDen)}</td>
                <td><span class="badge bg-info text-dark font-monospace">${formatDuration(t.thoiGianDiChuyenPhut)}</span></td>
                <td class="text-danger fw-bold">${formatVND(t.giaVe)}</td>
                <td>${badge}</td>
                <td>
                    <div class="dropdown">
                        <button class="btn btn-outline-secondary btn-sm dropdown-toggle" type="button" data-bs-toggle="dropdown">
                            Trạng thái
                        </button>
                        <ul class="dropdown-menu shadow">
                            <li><a class="dropdown-item" href="javascript:void(0)" onclick="updateTripStatus(${t.maChuyen}, 'SAP_KHOI_HANH')">Sắp khởi hành</a></li>
                            <li><a class="dropdown-item text-primary" href="javascript:void(0)" onclick="updateTripStatus(${t.maChuyen}, 'DANG_CHAY')"><i class="fa-solid fa-play me-1"></i>Xuất bến (Đang chạy)</a></li>
                            <li><a class="dropdown-item text-success" href="javascript:void(0)" onclick="updateTripStatus(${t.maChuyen}, 'HOAN_THANH')"><i class="fa-solid fa-check me-1"></i>Cập bến (Hoàn thành)</a></li>
                            <li><hr class="dropdown-divider"></li>
                            <li><a class="dropdown-item text-danger" href="javascript:void(0)" onclick="handleDeleteChuyenXe(${t.maChuyen})"><i class="fa-solid fa-trash me-1"></i>Xóa chuyến xe</a></li>
                        </ul>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

// Mở modal lập chuyến xe mới (gán tuyến đường, xe phân công, tài xế & thời gian di chuyển)
function openCreateChuyenXeModal() {
    const xeSelect = document.getElementById('cx-form-xe');
    if (!state.vehicles || state.vehicles.length === 0) {
        showToast('Nhà xe chưa có xe nào. Vui lòng thêm xe trước!', 'warning');
        openCreateXeModal();
        return;
    }

    xeSelect.innerHTML = state.vehicles.map(v => `
        <option value="${v.maXe}">${v.bienSo} - [${v.hangXe || 'Thaco'}] ${v.loaiXe} (${v.soCho} chỗ) [${v.trangThai}]</option>
    `).join('');

    // Nạp danh sách tuyến đường vào dropdown chọn nhanh
    const tuyenSelect = document.getElementById('cx-form-tuyen-select');
    if (tuyenSelect) {
        let routeOptions = `<option value="">-- Hoặc tự nhập Điểm đi & Điểm đến bên dưới --</option>`;
        if (state.routes && state.routes.length > 0) {
            routeOptions += state.routes.map(r => `
                <option value="${r.maTuyen}">${r.tenTuyen} (${r.diemDi} ➔ ${r.diemDen} - ${r.thoiGianDuKienPhut || 120} phút)</option>
            `).join('');
        }
        tuyenSelect.innerHTML = routeOptions;
    }

    // Nạp danh sách tài xế của nhà xe vào dropdown chọn nhanh
    const taixeSelect = document.getElementById('cx-form-taixe-select');
    if (taixeSelect) {
        let driverOptions = `<option value="">-- Chọn tài xế có sẵn từ đội ngũ của nhà xe --</option>`;
        if (state.drivers && state.drivers.length > 0) {
            driverOptions += state.drivers.map(d => `
                <option value="${d.maTaiXe}">${d.hoTen} (${d.soDienThoai}) - Bằng ${d.loaiBang} [${d.trangThai}]</option>
            `).join('');
        }
        taixeSelect.innerHTML = driverOptions;
    }

    // Đặt giờ khởi hành mặc định là 2 tiếng sau
    const now = new Date();
    now.setHours(now.getHours() + 2);
    now.setMinutes(0);
    const tzOffset = now.getTimezoneOffset() * 60000;
    const localISOTime = (new Date(now - tzOffset)).toISOString().slice(0, 16);
    document.getElementById('cx-form-gio-di').value = localISOTime;

    calculateDuKienDen();
    new bootstrap.Modal(document.getElementById('chuyenXeModal')).show();
}

function handleSelectRouteInChuyenXe() {
    const sel = document.getElementById('cx-form-tuyen-select');
    const rId = sel ? sel.value : null;
    if (!rId) return;
    const r = (state.routes || []).find(x => x.maTuyen == rId);
    if (r) {
        document.getElementById('cx-form-diem-di').value = r.diemDi || '';
        document.getElementById('cx-form-diem-den').value = r.diemDen || '';
        if (r.thoiGianDuKienPhut) {
            document.getElementById('cx-form-thoi-gian').value = r.thoiGianDuKienPhut;
            calculateDuKienDen();
        }
    }
}

function handleSelectDriverInChuyenXe() {
    const sel = document.getElementById('cx-form-taixe-select');
    const dId = sel ? sel.value : null;
    if (!dId) return;
    const d = (state.drivers || []).find(x => x.maTaiXe == dId);
    if (d) {
        document.getElementById('cx-form-ten-taixe').value = d.hoTen || '';
        document.getElementById('cx-form-sdt-taixe').value = d.soDienThoai || '';
    }
}

function calculateDuKienDen() {
    const gioDiStr = document.getElementById('cx-form-gio-di').value;
    const minutes = parseInt(document.getElementById('cx-form-thoi-gian').value) || 0;
    const previewEl = document.getElementById('cx-du-kien-den-text');
    if (!gioDiStr || minutes <= 0) {
        previewEl.textContent = 'Dự kiến đến: --';
        return;
    }
    const d = new Date(gioDiStr);
    d.setMinutes(d.getMinutes() + minutes);
    previewEl.innerHTML = `Dự kiến đến: <strong class="text-primary">${formatDateTime(d)}</strong> (${formatDuration(minutes)})`;
}

async function handleSaveChuyenXe(e) {
    e.preventDefault();
    const maXe = parseInt(document.getElementById('cx-form-xe').value);
    const diemDi = document.getElementById('cx-form-diem-di').value.trim();
    const diemDen = document.getElementById('cx-form-diem-den').value.trim();
    const khoiHanh = document.getElementById('cx-form-gio-di').value;
    const thoiGianDiChuyenPhut = parseInt(document.getElementById('cx-form-thoi-gian').value) || 120;
    const giaVe = parseInt(document.getElementById('cx-form-gia-ve').value);

    // Thông tin tài xế theo chuyến xe (chỉ thêm thông tin tài xế cho mỗi chuyến xe)
    const tenTaiXe = document.getElementById('cx-form-ten-taixe').value.trim();
    const sdtTaiXe = document.getElementById('cx-form-sdt-taixe').value.trim();

    const payload = {
        maNhaXe: state.currentNhaXeId,
        maXe,
        diemDi,
        diemDen,
        tenTaiXe,
        sdtTaiXe,
        thoiGianDiChuyenPhut,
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

        showToast('Khởi tạo chuyến xe mới thành công!', 'success');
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
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function handleDeleteChuyenXe(tripId) {
    if (!confirm('Bạn có chắc chắn muốn xóa chuyến xe này?')) return;
    try {
        const res = await fetch(`/api/chuyen-xe/${tripId}`, { method: 'DELETE' });
        if (!res.ok) {
            const data = await res.json();
            throw new Error(data.message || 'Không thể xóa chuyến');
        }
        showToast('Đã xóa chuyến xe thành công!', 'success');
        loadOperatorPortal();
        loadAllTrips();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function openCreateXeModal() {
    document.getElementById('xe-id').value = '';
    document.getElementById('xe-bienso').value = '';
    document.getElementById('xe-hangxe').value = 'Thaco Mobihome';
    document.getElementById('xe-loaixe').value = 'Giường nằm 40 chỗ';
    document.getElementById('xe-socho').value = 40;
    document.getElementById('xe-trangthai').value = 'CON_O_BEN';
    document.getElementById('xeModalTitle').innerHTML = `<i class="fa-solid fa-van-shuttle me-2"></i>Thêm Phương Tiện Mới`;
    new bootstrap.Modal(document.getElementById('xeModal')).show();
}

function openEditXeModal(xeId) {
    const v = (state.vehicles || []).find(x => x.maXe == xeId);
    if (!v) return;
    document.getElementById('xe-id').value = v.maXe;
    document.getElementById('xe-bienso').value = v.bienSo || '';
    document.getElementById('xe-hangxe').value = v.hangXe || 'Thaco';
    document.getElementById('xe-loaixe').value = v.loaiXe || 'Giường nằm 40 chỗ';
    document.getElementById('xe-socho').value = v.soCho || 40;
    document.getElementById('xe-trangthai').value = v.trangThai || 'CON_O_BEN';
    document.getElementById('xeModalTitle').innerHTML = `<i class="fa-solid fa-pen-to-square me-2"></i>Chỉnh Sửa Thông Tin Xe #${v.maXe}`;
    new bootstrap.Modal(document.getElementById('xeModal')).show();
}

async function handleSaveXe(e) {
    e.preventDefault();
    const xeId = document.getElementById('xe-id').value;
    const payload = {
        maNhaXe: state.currentNhaXeId,
        bienSo: document.getElementById('xe-bienso').value.trim().toUpperCase(),
        hangXe: document.getElementById('xe-hangxe').value.trim() || 'Thaco',
        loaiXe: document.getElementById('xe-loaixe').value,
        soCho: parseInt(document.getElementById('xe-socho').value),
        trangThai: document.getElementById('xe-trangthai').value
    };

    try {
        const url = xeId ? `/api/xe/${xeId}` : '/api/xe';
        const method = xeId ? 'PUT' : 'POST';
        const res = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Lỗi lưu thông tin phương tiện');

        showToast(xeId ? 'Cập nhật thông tin xe thành công!' : 'Thêm phương tiện mới thành công!', 'success');
        bootstrap.Modal.getInstance(document.getElementById('xeModal')).hide();
        loadOperatorPortal();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function handleDeleteXe(xeId) {
    if (!confirm('Bạn có chắc chắn muốn xóa phương tiện này?')) return;
    try {
        const res = await fetch(`/api/xe/${xeId}`, { method: 'DELETE' });
        if (!res.ok) {
            const data = await res.json();
            throw new Error(data.message || 'Không thể xóa xe');
        }
        showToast('Đã xóa phương tiện thành công!', 'success');
        loadOperatorPortal();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// ==============================================================
// 5. ĐẶT VÉ XE TRỰC TUYẾN (KHÁCH HÀNG)
// ==============================================================

function openSeatMap(tripId) {
    // Tương thích ngược với các lệnh gọi cũ
    return openBookingModal(tripId);
}

async function openBookingModal(tripId) {
    state.selectedTrip = tripId;
    state.bookingQuantity = 1;

    // 1. Tìm thông tin chuyến xe từ state.trips
    let trip = (state.trips || []).find(t => t.maChuyen == tripId);

    // 2. Nếu state.trips chưa có hoặc thiếu thông tin, fetch ngay từ API /api/chuyen-xe/${tripId}
    if (!trip || !trip.giaVe || (!trip.diemDi && !trip.tuyenXe)) {
        try {
            const res = await fetch(`/api/chuyen-xe/${tripId}`);
            if (res.ok) {
                trip = await res.json();
            }
        } catch (e) {
            console.warn('Lỗi fetch chi tiết chuyến xe:', e);
        }
    }
    trip = trip || {};

    const diemDi = trip.diemDi || (trip.tuyenXe ? trip.tuyenXe.diemDi : 'Bến xe');
    const diemDen = trip.diemDen || (trip.tuyenXe ? trip.tuyenXe.diemDen : 'Điểm đến');
    const tenNhaXe = trip.tenNhaXe || (trip.nhaXe ? trip.nhaXe.tenNhaXe : 'Nhà xe đối tác');
    const bienSo = trip.bienSoXe || trip.bienSo || (trip.xe ? trip.xe.bienSo : 'Xe khách');
    const hangXe = trip.hangXe || (trip.xe ? trip.xe.hangXe : '');
    const loaiXe = trip.loaiXe || (trip.xe ? trip.xe.loaiXe : '');
    const giaVe = Number(trip.giaVe || 0);
    const khoiHanh = trip.khoiHanh ? formatDateTime(trip.khoiHanh) : '--:--';

    const maxSeats = (trip.soGheTrong && trip.soGheTrong > 0) ? trip.soGheTrong : (trip.soCho || 10);
    state.maxAvailableSeats = maxSeats;
    state.unitPrice = giaVe;

    // Hiển thị thông tin chuyến xe tóm tắt lên Modal
    const tripTitleEl = document.getElementById('booking-trip-title');
    if (tripTitleEl) tripTitleEl.textContent = `${diemDi} ➔ ${diemDen}`;

    const busInfoEl = document.getElementById('booking-bus-info');
    if (busInfoEl) busInfoEl.textContent = `${tenNhaXe} | ${bienSo} ${hangXe ? '[' + hangXe + '] ' : ''}${loaiXe ? '(' + loaiXe + ')' : ''}`;

    const timeInfoEl = document.getElementById('booking-time-info');
    if (timeInfoEl) timeInfoEl.textContent = khoiHanh;

    const unitPriceEl = document.getElementById('ticket-unit-price');
    if (unitPriceEl) unitPriceEl.textContent = formatVND(giaVe);

    const qtyInput = document.getElementById('booking-quantity');
    if (qtyInput) qtyInput.value = 1;

    updateBookingPrice();

    // Tự động điền thông tin khách hàng từ tài khoản đang đăng nhập
    if (state.currentUser) {
        const u = state.currentUser;
        const kh = state.customerProfile || state.currentKhachHang || {};
        const nameEl = document.getElementById('booking-fullname');
        const phoneEl = document.getElementById('booking-phone');
        const emailEl = document.getElementById('booking-email');
        if (nameEl) nameEl.value = kh.hoTen || u.hoTen || (u.username === 'khachhang' ? 'Nguyễn Văn An' : (u.username || ''));
        if (phoneEl) phoneEl.value = kh.soDienThoai || u.soDienThoai || '0987654321';
        if (emailEl) emailEl.value = kh.email || u.email || 'nguyenvana@gmail.com';
    }

    bootstrap.Modal.getOrCreateInstance(document.getElementById('seatMapModal')).show();
}

function changeTicketQuantity(delta) {
    const qtyInput = document.getElementById('booking-quantity');
    if (!qtyInput) return;
    let qty = parseInt(qtyInput.value) || 1;
    const maxLimit = state.maxAvailableSeats || 10;
    qty = Math.max(1, Math.min(maxLimit, qty + delta));
    qtyInput.value = qty;
    state.bookingQuantity = qty;
    updateBookingPrice();
}

function updateBookingPrice() {
    const qtyInput = document.getElementById('booking-quantity');
    const qty = qtyInput ? (parseInt(qtyInput.value) || 1) : 1;
    const total = qty * (state.unitPrice || 0);
    const totalEl = document.getElementById('ticket-total-price');
    if (totalEl) totalEl.textContent = formatVND(total);
}

async function handleConfirmBooking(e) {
    if (e) {
        e.preventDefault();
        e.stopPropagation();
    }

    const qtyInput = document.getElementById('booking-quantity');
    const quantity = qtyInput ? (parseInt(qtyInput.value) || 1) : 1;

    const fullname = document.getElementById('booking-fullname').value.trim();
    const phone = document.getElementById('booking-phone').value.trim();
    const email = document.getElementById('booking-email').value.trim();

    if (!fullname || !phone) {
        showToast('Vui lòng nhập họ tên và số điện thoại người đi!', 'warning');
        return;
    }

    // Tự động gán danh sách ghế trống cho hành khách
    let autoSeats = [];
    try {
        const resGhe = await fetch(`/api/ve-xe/so-do-ghe/${state.selectedTrip}`);
        if (resGhe.ok) {
            const dataGhe = await resGhe.json();
            const bookedSet = new Set(dataGhe.gheDaDat || dataGhe.danhSachGheDaDat || []);
            const total = Number(dataGhe.tongSoCho || dataGhe.soCho || 40);

            for (let i = 1; i <= total; i++) {
                const sCode = (i <= total / 2 ? 'A' : 'B') + String((i - 1) % (total / 2) + 1).padStart(2, '0');
                if (!bookedSet.has(sCode)) {
                    autoSeats.push(sCode);
                    if (autoSeats.length >= quantity) break;
                }
            }
        }
    } catch (err) {
        console.warn('Lỗi lấy sơ đồ ghế, tự sinh mã ghế:', err);
    }

    // Fallback nếu không kết nối được sơ đồ ghế
    while (autoSeats.length < quantity) {
        autoSeats.push('Ghe-' + String(autoSeats.length + 1).padStart(2, '0'));
    }

    const payload = {
        maChuyen: state.selectedTrip,
        maKhachHang: state.currentUserId,
        tenKhachHang: fullname,
        soDienThoai: phone,
        email: email,
        soGhe: autoSeats.join(', '),
        danhSachGhe: autoSeats
    };

    try {
        const res = await fetch('/api/ve-xe/dat-ve', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || 'Lỗi đặt vé');

        bootstrap.Modal.getInstance(document.getElementById('seatMapModal')).hide();
        showToast(`Đặt ${quantity} vé xe thành công!`, 'success');
        showTicketPrint(data.data && data.data[0] ? data.data[0] : null, autoSeats);
        loadAllTrips();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// ==============================================================
// 7.1. BẢNG MẪU PHIẾU VÉ ĐIỆN TỬ DÙNG CHUNG
// ==============================================================

function buildTicketReceiptHTML(ticket, seatList) {
    if (!ticket) return '<div class="alert alert-warning">Không tìm thấy thông tin vé!</div>';
    const seatsStr = (seatList && seatList.length > 0) ? seatList.join(', ') : (ticket.soGhe || 'A01');

    // Tìm thông tin chuyến xe liên kết đầy đủ
    let cx = ticket.chuyenXe;
    if (!cx || !cx.diemDi) {
        if (state.myTickets && state.myTickets.length > 0) {
            const foundTicket = state.myTickets.find(t => t.maVe === ticket.maVe || t.maVeCode === ticket.maVeCode);
            if (foundTicket && foundTicket.chuyenXe) cx = foundTicket.chuyenXe;
        }
    }
    if (!cx || !cx.diemDi) {
        if (state.trips && state.trips.length > 0) {
            const foundTrip = state.trips.find(t => t.maChuyen === ticket.maChuyen);
            if (foundTrip) cx = foundTrip;
        }
    }
    cx = cx || {};

    const diemDi = cx.diemDi || '';
    const diemDen = cx.diemDen || '';
    const tenNhaXe = cx.tenNhaXe || '';
    const bienSo = cx.bienSoXe || cx.bienSo || '';
    const hangXe = cx.hangXe || '';
    const loaiXe = cx.loaiXe || '';
    const tenTaiXe = cx.tenTaiXe || '';
    const sdtTaiXe = cx.sdtTaiXe || '';
    const khoiHanh = cx.khoiHanh ? formatDateTime(cx.khoiHanh) : '';
    const duKienDen = cx.duKienDen ? formatDateTime(cx.duKienDen) : '';
    const thoiGianDiChuyen = cx.thoiGianDiChuyenPhut ? formatDuration(cx.thoiGianDiChuyenPhut) : '';

    return `
        <div class="card border border-2 border-success-subtle shadow-sm mx-auto w-100" style="max-width: 680px; border-radius: 1rem; overflow: hidden;">
            <div class="bg-success text-white py-3 px-4 text-center">
                <h4 class="fw-bold mb-0"><i class="fa-solid fa-ticket me-2"></i>VÉ XE ĐIỆN TỬ</h4>
                <div class="text-white-50 small mt-1">Mã tra cứu vé: <span class="badge bg-dark font-monospace fs-6 px-3 py-1 ms-1">${ticket.maVeCode || 'VE-XXXX'}</span></div>
            </div>
            <div class="card-body p-4 bg-white text-dark">
                <div class="row g-3 text-start">
                    <div class="col-sm-6">
                        <div class="text-muted small">Hành khách:</div>
                        <div class="fw-bold text-dark fs-6">${ticket.tenKhachHang || 'Quý khách'}</div>
                    </div>
                    <div class="col-sm-6">
                        <div class="text-muted small">Số điện thoại:</div>
                        <div class="fw-bold text-dark fs-6 font-monospace">${ticket.soDienThoai || 'N/A'}</div>
                    </div>
                    <div class="col-12"><hr class="my-1 text-muted"></div>
                    <div class="col-12">
                        <div class="text-muted small">Chặng đường & Nhà xe:</div>
                        <div class="fw-bold text-primary fs-5">
                            ${(diemDi && diemDen) ? `${diemDi} <i class="fa-solid fa-arrow-right mx-1 fa-xs"></i> ${diemDen}` : 'Lộ trình chuyến xe'}
                        </div>
                        ${tenNhaXe ? `<div class="text-secondary small fw-semibold mt-1"><i class="fa-solid fa-bus me-1"></i>${tenNhaXe}</div>` : ''}
                    </div>
                    <div class="col-sm-6">
                        <div class="text-muted small">Phương tiện & Hãng xe:</div>
                        <div class="fw-bold text-dark">
                            ${bienSo ? `<span class="badge bg-dark font-monospace fs-6 me-1">${bienSo}</span>` : ''}
                            ${hangXe ? `[${hangXe}]` : ''}
                        </div>
                        ${loaiXe ? `<div class="text-muted small mt-1">${loaiXe}</div>` : ''}
                    </div>
                    <div class="col-sm-6">
                        <div class="text-muted small">Tài xế phụ trách:</div>
                        <div class="fw-bold text-dark">${tenTaiXe || 'Tài xế nhà xe'}</div>
                        ${sdtTaiXe ? `<div class="text-muted small font-monospace mt-1"><i class="fa-solid fa-phone me-1"></i>${sdtTaiXe}</div>` : ''}
                    </div>
                    <div class="col-12"><hr class="my-1 text-muted"></div>
                    <div class="col-sm-6">
                        <div class="text-muted small">Khởi hành:</div>
                        <div class="fw-bold text-dark">${khoiHanh || 'N/A'}</div>
                        ${thoiGianDiChuyen ? `<div class="text-muted small mt-1"><i class="fa-solid fa-clock me-1"></i>Thời gian: ${thoiGianDiChuyen}</div>` : ''}
                    </div>
                    <div class="col-sm-6">
                        <div class="text-muted small">Dự kiến đến nơi:</div>
                        <div class="fw-bold text-dark">${duKienDen || 'Theo lộ trình'}</div>
                    </div>
                    <div class="col-12"><hr class="my-1 text-muted"></div>
                    <div class="col-sm-6">
                        <div class="text-muted small">Vị trí ghế:</div>
                        <div><span class="badge bg-primary fs-5 px-3 py-1 font-monospace">${seatsStr}</span></div>
                    </div>
                    <div class="col-sm-6">
                        <div class="text-muted small">Giá vé mỗi vé:</div>
                        <div class="fw-bold text-danger fs-5">${formatVND(ticket.giaVe)}</div>
                    </div>
                </div>
                <div class="alert alert-success mt-4 mb-0 py-2 small d-flex align-items-center rounded-3">
                    <i class="fa-solid fa-circle-check text-success fs-4 me-2 flex-shrink-0"></i>
                    <div>Vé đã được lưu vào hệ thống. Chúc quý khách chuyến đi thượng lộ bình an!</div>
                </div>
            </div>
        </div>
    `;
}

function showTicketPrint(ticket, seatList) {
    if (!ticket) return;
    const area = document.getElementById('ticket-print-area');
    if (area) {
        area.innerHTML = buildTicketReceiptHTML(ticket, seatList);
    }
    const ticketModalEl = document.getElementById('ticketDetailModal');
    if (ticketModalEl) {
        const modal = bootstrap.Modal.getOrCreateInstance(ticketModalEl);
        modal.show();
    }
}

// ==============================================================
// 8. XEM LẠI CÁC VÉ MÌNH ĐÃ ĐẶT (THEO ĐÚNG YÊU CẦU FILE DOCX)
// ==============================================================

async function openMyTicketsModal() {
    backToMyTicketsList();
    const modalEl = document.getElementById('myTicketsModal');
    if (!modalEl) return;
    const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
    modal.show();
    await loadMyTickets();
}

async function loadMyTickets() {
    const container = document.getElementById('my-tickets-container');
    if (!container) return;
    container.innerHTML = `
        <div class="text-center py-4">
            <div class="spinner-border text-warning" role="status"></div>
            <div class="mt-2 text-muted">Đang tải danh sách vé xe...</div>
        </div>
    `;

    try {
        let list = [];
        if (state.currentUserId) {
            const res = await fetch(`/api/ve-xe/khach-hang/${state.currentUserId}`);
            if (res.ok) {
                list = await res.json().catch(() => []);
            }
        }

        // Nếu danh sách theo ID rỗng, thử tìm thêm theo SĐT của khách hàng
        if ((!Array.isArray(list) || list.length === 0) && state.customerProfile && state.customerProfile.soDienThoai) {
            const resPhone = await fetch(`/api/ve-xe/tra-cuu?q=${encodeURIComponent(state.customerProfile.soDienThoai)}`);
            if (resPhone.ok) {
                const listPhone = await resPhone.json().catch(() => []);
                if (Array.isArray(listPhone) && listPhone.length > 0) {
                    list = listPhone;
                }
            }
        } else if ((!Array.isArray(list) || list.length === 0) && state.currentUser && state.currentUser.soDienThoai) {
            const resPhone = await fetch(`/api/ve-xe/tra-cuu?q=${encodeURIComponent(state.currentUser.soDienThoai)}`);
            if (resPhone.ok) {
                const listPhone = await resPhone.json().catch(() => []);
                if (Array.isArray(listPhone) && listPhone.length > 0) {
                    list = listPhone;
                }
            }
        }

        // Fallback: nếu vẫn chưa có thì load tất cả vé nếu là admin/demo
        if (!Array.isArray(list) || list.length === 0) {
            const resAll = await fetch(`/api/ve-xe`);
            if (resAll.ok) {
                const all = await resAll.json().catch(() => []);
                if (Array.isArray(all) && all.length > 0) {
                    list = all;
                }
            }
        }

        renderMyTickets(list);
    } catch (err) {
        console.error('Lỗi tải danh sách vé đã đặt:', err);
        container.innerHTML = `
            <div class="alert alert-danger text-center">
                <i class="fa-solid fa-triangle-exclamation me-2"></i> Không thể tải danh sách vé. Vui lòng kiểm tra kết nối!
            </div>
        `;
    }
}

async function searchMyTickets() {
    const input = document.getElementById('my-tickets-search-input');
    const q = input ? input.value.trim() : '';
    if (!q) {
        await loadMyTickets();
        return;
    }
    const container = document.getElementById('my-tickets-container');
    if (!container) return;
    container.innerHTML = `
        <div class="text-center py-4">
            <div class="spinner-border text-primary" role="status"></div>
            <div class="mt-2 text-muted">Đang tìm kiếm vé...</div>
        </div>
    `;

    try {
        const res = await fetch(`/api/ve-xe/tra-cuu?q=${encodeURIComponent(q)}`);
        let list = [];
        if (res.ok) {
            list = await res.json().catch(() => []);
        }
        if (!Array.isArray(list)) list = [];
        renderMyTickets(list);
    } catch (e) {
        container.innerHTML = `<div class="alert alert-danger text-center">Lỗi khi tìm kiếm vé!</div>`;
    }
}

function renderMyTickets(tickets) {
    // LỌC VÀ XÓA HẲN TẤT CẢ CÁC VÉ ĐÃ HỦY KHỎI GIAO DIỆN THEO ĐÚNG YÊU CẦU
    const activeTickets = (tickets || []).filter(v => v.trangThai === 'DA_DAT');
    state.myTickets = activeTickets;
    const container = document.getElementById('my-tickets-container');
    if (!container) return;

    if (!activeTickets || activeTickets.length === 0) {
        container.innerHTML = `
            <div class="text-center py-5 bg-white rounded-3 border">
                <i class="fa-solid fa-ticket fa-3x text-muted mb-3 opacity-50"></i>
                <h5 class="fw-bold text-muted">Bạn chưa có vé xe nào được đặt</h5>
                <p class="small text-muted mb-3">Hãy tìm kiếm chuyến xe phù hợp với chặng đường mong muốn và đặt vé ngay!</p>
                <button class="btn btn-primary btn-sm rounded-pill px-4 py-2" data-bs-dismiss="modal">
                    <i class="fa-solid fa-magnifying-glass me-1"></i> Tìm Chuyến Xe Ngay
                </button>
            </div>
        `;
        return;
    }

    container.innerHTML = `
        <div class="table-responsive bg-white rounded-3 shadow-sm border p-3">
            <table class="table table-hover align-middle mb-0">
                <thead class="table-light">
                    <tr>
                        <th class="text-center">MÃ VÉ</th>
                        <th>CHẶNG ĐƯỜNG & NHÀ XE</th>
                        <th>THÔNG TIN XE & TÀI XẾ</th>
                        <th>THỜI GIAN ĐI & ĐẾN</th>
                        <th class="text-center">GHẾ & GIÁ VÉ</th>
                        <th class="text-center">TRẠNG THÁI</th>
                        <th class="text-center">THAO TÁC</th>
                    </tr>
                </thead>
                <tbody>
                    ${activeTickets.map((v, index) => {
                        const cx = v.chuyenXe || {};
                        const statusBadge = `<span class="badge bg-success"><i class="fa-solid fa-check me-1"></i>Đã Đặt</span>`;

                        const diemDi = cx.diemDi || 'Bến xe';
                        const diemDen = cx.diemDen || 'Điểm đến';
                        const tenNhaXe = cx.tenNhaXe || 'Nhà xe đối tác';
                        const bienSo = cx.bienSoXe || cx.bienSo || 'Xe khách';
                        const hangXe = cx.hangXe ? `[${cx.hangXe}]` : '';
                        const loaiXe = cx.loaiXe || '';
                        const taiXe = cx.tenTaiXe || 'Tài xế chuyến';
                        const sdtTaiXe = cx.sdtTaiXe ? `(${cx.sdtTaiXe})` : '';
                        const khoiHanh = cx.khoiHanh ? formatDateTime(cx.khoiHanh) : 'Chưa xếp giờ';
                        const duKienDen = cx.duKienDen ? formatDateTime(cx.duKienDen) : 'N/A';
                        const thoiGian = cx.thoiGianDiChuyenPhut ? formatDuration(cx.thoiGianDiChuyenPhut) : '';

                        return `
                            <tr>
                                <td class="text-center">
                                    <span class="badge bg-dark bg-opacity-75 font-monospace fs-6 px-2 py-1">${v.maVeCode || ('VE-' + v.maVe)}</span>
                                    <div class="small text-muted mt-1">${v.ngayDat ? formatDateTime(v.ngayDat) : ''}</div>
                                </td>
                                <td>
                                    <div class="fw-bold text-primary fs-6">${diemDi} ➔ ${diemDen}</div>
                                    <div class="small text-muted"><i class="fa-solid fa-building me-1"></i>${tenNhaXe}</div>
                                    <div class="small text-muted"><i class="fa-solid fa-user me-1"></i>Khách: <strong>${v.tenKhachHang || ''}</strong> (${v.soDienThoai || ''})</div>
                                </td>
                                <td>
                                    <div class="fw-bold text-dark"><i class="fa-solid fa-bus text-success me-1"></i>${bienSo} <span class="badge bg-info bg-opacity-25 text-dark">${hangXe} ${loaiXe}</span></div>
                                    <div class="small text-muted mt-1"><i class="fa-solid fa-id-badge text-secondary me-1"></i>Tài xế: <strong>${taiXe}</strong> ${sdtTaiXe}</div>
                                </td>
                                <td>
                                    <div class="small"><strong>Khởi hành:</strong> ${khoiHanh}</div>
                                    <div class="small text-muted"><strong>Dự kiến đến:</strong> ${duKienDen}</div>
                                    ${thoiGian ? `<div class="badge bg-light text-dark border mt-1"><i class="fa-regular fa-clock me-1"></i>${thoiGian}</div>` : ''}
                                </td>
                                <td class="text-center">
                                    <div class="badge bg-primary fs-6 px-3 py-1 mb-1">Ghế: ${v.soGhe || 'N/A'}</div>
                                    <div class="fw-bold text-danger">${formatVND(v.giaVe)}</div>
                                </td>
                                <td class="text-center">
                                    ${statusBadge}
                                </td>
                                <td class="text-center">
                                    <div class="btn-group-vertical btn-group-sm">
                                        <button class="btn btn-outline-primary btn-sm mb-1 px-3" onclick="viewTicketReceiptByIndex(${index})" title="Xem phiếu vé điện tử">
                                            <i class="fa-solid fa-file-lines me-1"></i> Phiếu vé
                                        </button>
                                        <button class="btn btn-outline-danger btn-sm px-3" onclick="handleCancelTicket(${v.maVe})" title="Hủy vé này">
                                            <i class="fa-solid fa-xmark me-1"></i> Hủy vé
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function viewTicketReceiptByIndex(index) {
    if (!state.myTickets || !state.myTickets[index]) return;
    const ticket = state.myTickets[index];
    state.activeViewingTicket = ticket;

    const listView = document.getElementById('my-tickets-list-view');
    const detailView = document.getElementById('my-tickets-detail-view');
    const renderArea = document.getElementById('my-ticket-detail-render');
    const titleEl = document.getElementById('myTicketsModalTitle');
    const headerEl = document.getElementById('myTicketsModalHeader');
    const btnBack = document.getElementById('btn-back-to-tickets-footer');
    const btnPrint = document.getElementById('btn-print-ticket-receipt');

    if (listView && detailView && renderArea) {
        listView.classList.add('d-none');
        detailView.classList.remove('d-none');
        renderArea.innerHTML = buildTicketReceiptHTML(ticket, [ticket.soGhe]);

        if (titleEl) titleEl.innerHTML = '<i class="fa-solid fa-receipt me-2"></i>Chi Tiết Phiếu Vé Điện Tử';
        if (headerEl) {
            headerEl.classList.remove('bg-warning', 'text-dark');
            headerEl.classList.add('bg-success', 'text-white');
        }
        if (btnBack) btnBack.classList.remove('d-none');
        if (btnPrint) btnPrint.classList.remove('d-none');
    }
}

function backToMyTicketsList() {
    const listView = document.getElementById('my-tickets-list-view');
    const detailView = document.getElementById('my-tickets-detail-view');
    const titleEl = document.getElementById('myTicketsModalTitle');
    const headerEl = document.getElementById('myTicketsModalHeader');
    const btnBack = document.getElementById('btn-back-to-tickets-footer');
    const btnPrint = document.getElementById('btn-print-ticket-receipt');

    if (listView && detailView) {
        detailView.classList.add('d-none');
        listView.classList.remove('d-none');

        if (titleEl) titleEl.innerHTML = '<i class="fa-solid fa-ticket-simple me-2"></i>Danh Sách Vé Xe Mình Đã Đặt';
        if (headerEl) {
            headerEl.classList.remove('bg-success', 'text-white');
            headerEl.classList.add('bg-warning', 'text-dark');
        }
        if (btnBack) btnBack.classList.add('d-none');
        if (btnPrint) btnPrint.classList.add('d-none');
    }
}

function printActiveTicket() {
    window.print();
}

async function handleCancelTicket(maVe) {
    if (!confirm('Bạn có chắc chắn muốn hủy vé xe này không? Sau khi hủy, vé sẽ được xóa hẳn khỏi danh sách vé của bạn.')) return;
    try {
        const res = await fetch(`/api/ve-xe/${maVe}/huy`, { method: 'PATCH' });
        if (res.ok) {
            showToast('Đã hủy vé thành công! Vé đã được xóa khỏi danh sách.', 'success');
            if (state.myTickets && Array.isArray(state.myTickets)) {
                state.myTickets = state.myTickets.filter(x => x.maVe !== maVe);
                renderMyTickets(state.myTickets);
            }
            await loadMyTickets();
            await loadAllTrips();
        } else {
            const data = await res.json().catch(() => ({}));
            showToast(data.message || 'Không thể hủy vé xe!', 'error');
        }
    } catch (err) {
        showToast('Lỗi kết nối khi hủy vé xe!', 'error');
    }
}

async function viewTicketReceiptDirect(maVeCode) {
    if (state.myTickets && state.myTickets.length > 0) {
        const found = state.myTickets.find(x => x.maVeCode === maVeCode);
        if (found) {
            const idx = state.myTickets.indexOf(found);
            viewTicketReceiptByIndex(idx);
            return;
        }
    }
    try {
        const res = await fetch(`/api/ve-xe/tra-cuu?q=${encodeURIComponent(maVeCode)}`);
        if (res.ok) {
            const list = await res.json().catch(() => []);
            if (Array.isArray(list) && list.length > 0) {
                showTicketPrint(list[0], [list[0].soGhe]);
                return;
            }
        }
        showToast('Không tìm thấy phiếu vé tương ứng!', 'warning');
    } catch (e) {
        showToast('Lỗi khi mở phiếu vé!', 'error');
    }
}
