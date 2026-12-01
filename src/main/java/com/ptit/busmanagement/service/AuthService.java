package com.ptit.busmanagement.service;

import com.ptit.busmanagement.dto.request.LoginRequest;
import com.ptit.busmanagement.dto.request.RegisterRequest;
import com.ptit.busmanagement.dto.response.UserInfoResponse;
import com.ptit.busmanagement.entity.*;
import com.ptit.busmanagement.exception.ApiException;
import com.ptit.busmanagement.repository.KhachHangRepository;
import com.ptit.busmanagement.repository.NhaXeRepository;
import com.ptit.busmanagement.repository.UserRepository;
import com.ptit.busmanagement.util.SessionUtils;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Transactional
public class AuthService {

    public static final String STATUS_ACTIVE = "HOAT_DONG";
    public static final String STATUS_LOCKED = "KHOA";
    public static final String ROLE_ADMIN = "ADMIN";
    public static final String ROLE_NHA_XE = "NHA_XE";
    public static final String ROLE_KHACH_HANG = "KHACH_HANG";

    private final UserRepository userRepo;
    private final NhaXeRepository nhaXeRepo;
    private final KhachHangRepository khachHangRepo;

    /**
     * Đăng nhập bằng username, email hoặc số điện thoại.
     * Lưu session người dùng vào HttpServletRequest.
     */
    public UserInfoResponse login(LoginRequest r, HttpServletRequest httpRequest) {
        String identifier = r.username() != null ? r.username().trim() : "";
        User user = userRepo.findByUsername(identifier).orElse(null);
        if (user == null) {
            user = userRepo.findByEmail(identifier.toLowerCase()).orElse(null);
        }
        if (user == null) {
            user = userRepo.findBySoDienThoai(identifier).orElse(null);
        }

        String inputPass = r.password() != null ? r.password().trim() : "";
        boolean passOk = user != null && user.getPassword() != null && user.getPassword().equals(inputPass);

        if (user == null || !passOk) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Tên đăng nhập hoặc mật khẩu chưa đúng.");
        }

        checkNotLocked(user);

        if (httpRequest != null) {
            SessionUtils.login(httpRequest, user.getMaUser(), user.getVaiTro());
        }

        return toInfo(user);
    }

    /**
     * Đăng ký tài khoản mới: tạo User + KhachHang (hoặc NhaXe) trong cùng 1 Transaction.
     */
    public UserInfoResponse register(RegisterRequest r) {
        if (r.getConfirmPassword() != null && !r.getConfirmPassword().isBlank()) {
            if (!r.getPassword().equals(r.getConfirmPassword())) {
                Map<String, String> errors = new LinkedHashMap<>();
                errors.put("confirmPassword", "Mật khẩu xác nhận chưa khớp.");
                throw new ApiException(HttpStatus.BAD_REQUEST, "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại.", errors);
            }
        }

        String username = r.getUsername().trim();
        String email = r.getEmail() != null ? r.getEmail().trim().toLowerCase() : "";

        Map<String, String> conflicts = new LinkedHashMap<>();
        if (userRepo.existsByUsername(username)) {
            conflicts.put("username", "Tên đăng nhập này đã có người dùng.");
        }
        if (!email.isBlank() && userRepo.existsByEmail(email)) {
            conflicts.put("email", "Email này đã được đăng ký.");
        }
        if (!conflicts.isEmpty()) {
            throw new ApiException(HttpStatus.CONFLICT, "Tên đăng nhập hoặc email đã được sử dụng.", conflicts);
        }

        // Chỉ cho phép tự đăng ký 2 vai trò: KHACH_HANG (hành khách) và NHA_XE (nhà xe).
        // ADMIN không bao giờ được tạo qua form đăng ký.
        String vaiTro = r.getVaiTro() != null && !r.getVaiTro().isBlank() ? r.getVaiTro().trim().toUpperCase() : "KHACH_HANG";
        if (!ROLE_KHACH_HANG.equals(vaiTro) && !ROLE_NHA_XE.equals(vaiTro)) {
            Map<String, String> errors = new LinkedHashMap<>();
            errors.put("vaiTro", "Vai trò không hợp lệ. Chỉ được đăng ký là Hành khách hoặc Nhà xe.");
            throw new ApiException(HttpStatus.BAD_REQUEST, "Vai trò đăng ký không hợp lệ.", errors);
        }
        if (ROLE_NHA_XE.equals(vaiTro) && (r.getTenNhaXe() == null || r.getTenNhaXe().isBlank())) {
            Map<String, String> errors = new LinkedHashMap<>();
            errors.put("tenNhaXe", "Hãy nhập tên nhà xe.");
            throw new ApiException(HttpStatus.BAD_REQUEST, "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại.", errors);
        }
        User user = User.builder()
                .username(username)
                .password(r.getPassword())
                .email(blankToNull(email))
                .soDienThoai(blankToNull(r.getSoDienThoai()))
                .vaiTro(vaiTro)
                .trangThai(STATUS_ACTIVE)
                .ngayTao(LocalDateTime.now())
                .build();
        user = userRepo.save(user);

        if (ROLE_NHA_XE.equals(vaiTro)) {
            String tenNx = r.getTenNhaXe().trim();
            NhaXe nx = NhaXe.builder()
                    .maUser(user.getMaUser())
                    .tenNhaXe(tenNx)
                    .diaChi(blankToNull(r.getDiaChi()))
                    .soDienThoai(blankToNull(r.getSoDienThoai()))
                    .moTa("Nhà xe đối tác bến xe")
                    .trangThai("HOAT_DONG")
                    .build();
            nhaXeRepo.save(nx);
        } else {
            String hoTen = r.getHoTen() != null && !r.getHoTen().isBlank() ? r.getHoTen().trim() : username;
            KhachHang kh = KhachHang.builder()
                    .maUser(user.getMaUser())
                    .hoTen(hoTen)
                    .email(blankToNull(email))
                    .soDienThoai(blankToNull(r.getSoDienThoai()))
                    .diaChi(blankToNull(r.getDiaChi()))
                    .ngaySinh(r.getNgaySinh())
                    .build();
            khachHangRepo.save(kh);
        }

        return toInfo(user);
    }

    /** Thông tin người đang đăng nhập (dùng cho /api/auth/me). */
    @Transactional(readOnly = true)
    public UserInfoResponse getCurrentUser(Long userId) {
        User user = userRepo.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Tài khoản không còn tồn tại."));
        checkNotLocked(user);
        return toInfo(user);
    }

    public void logout(HttpServletRequest httpRequest) {
        SessionUtils.logout(httpRequest);
    }

    private void checkNotLocked(User user) {
        if (STATUS_LOCKED.equalsIgnoreCase(user.getTrangThai()) || "LOCKED".equalsIgnoreCase(user.getTrangThai())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Tài khoản của bạn đang bị khóa. Hãy liên hệ quản trị viên.");
        }
    }

    private UserInfoResponse toInfo(User user) {
        String hoTen = null;
        if (ROLE_KHACH_HANG.equals(user.getVaiTro())) {
            hoTen = khachHangRepo.findById(user.getMaUser()).map(KhachHang::getHoTen).orElse(null);
        } else if (ROLE_NHA_XE.equals(user.getVaiTro())) {
            hoTen = nhaXeRepo.findById(user.getMaUser()).map(NhaXe::getTenNhaXe).orElse(null);
        }
        if (hoTen == null) hoTen = user.getUsername();
        return UserInfoResponse.builder()
                .maUser(user.getMaUser())
                .username(user.getUsername())
                .email(user.getEmail())
                .hoTen(hoTen)
                .vaiTro(user.getVaiTro())
                .soDienThoai(user.getSoDienThoai())
                .build();
    }

    public static String blankToNull(String s) {
        if (s == null) return null;
        String t = s.trim();
        return t.isEmpty() ? null : t;
    }
}
