package com.ptit.busmanagement.security;

import com.ptit.busmanagement.entity.User;
import com.ptit.busmanagement.exception.ApiException;
import com.ptit.busmanagement.repository.UserRepository;
import com.ptit.busmanagement.util.SessionUtils;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.util.Arrays;

/**
 * Điểm kiểm tra quyền duy nhất của hệ thống.
 * Vai trò luôn được đọc lại từ CSDL theo userId trong session, nên client không thể tự đổi vai trò.
 *
 *  - ADMIN      : toàn quyền (xem và chỉnh sửa dữ liệu của NHA_XE và KHACH_HANG)
 *  - NHA_XE     : chỉ thao tác trên dữ liệu của chính nhà xe mình
 *  - KHACH_HANG : chỉ thao tác trên vé / hồ sơ của chính mình
 */
@Component
@RequiredArgsConstructor
public class AccessGuard {

    public static final String ADMIN = "ADMIN";
    public static final String NHA_XE = "NHA_XE";
    public static final String KHACH_HANG = "KHACH_HANG";

    private static final String ATTR_USER = AccessGuard.class.getName() + ".USER";

    private final UserRepository userRepo;

    private HttpServletRequest request() {
        var attrs = RequestContextHolder.getRequestAttributes();
        if (attrs instanceof ServletRequestAttributes sra) return sra.getRequest();
        return null;
    }

    /** Người dùng đang đăng nhập, hoặc null nếu chưa đăng nhập / tài khoản không còn. */
    public User currentUserOrNull() {
        HttpServletRequest req = request();
        if (req == null) return null;
        Object cached = req.getAttribute(ATTR_USER);
        if (cached instanceof User u) return u;
        Long id = SessionUtils.getUserId(req);
        if (id == null) return null;
        User u = userRepo.findById(id).orElse(null);
        if (u != null) req.setAttribute(ATTR_USER, u);
        return u;
    }

    /** Bắt buộc đã đăng nhập và tài khoản không bị khóa. */
    public User requireUser() {
        User u = currentUserOrNull();
        if (u == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Bạn chưa đăng nhập hoặc phiên đã hết hạn.");
        }
        if ("KHOA".equalsIgnoreCase(u.getTrangThai()) || "LOCKED".equalsIgnoreCase(u.getTrangThai())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Tài khoản của bạn đang bị khóa.");
        }
        return u;
    }

    public void requireRole(String... roles) {
        User u = requireUser();
        if (Arrays.stream(roles).noneMatch(r -> r.equalsIgnoreCase(u.getVaiTro()))) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Bạn không có quyền thực hiện thao tác này.");
        }
    }

    public boolean isAdmin() {
        User u = currentUserOrNull();
        return u != null && ADMIN.equalsIgnoreCase(u.getVaiTro());
    }

    public boolean isNhaXe() {
        User u = currentUserOrNull();
        return u != null && NHA_XE.equalsIgnoreCase(u.getVaiTro());
    }

    public boolean isKhachHang() {
        User u = currentUserOrNull();
        return u != null && KHACH_HANG.equalsIgnoreCase(u.getVaiTro());
    }

    public Long currentUserId() {
        return requireUser().getMaUser();
    }

    /**
     * Dùng cho API danh sách có tham số maNhaXe:
     *  - ADMIN: dùng đúng giá trị truyền lên (null = tất cả).
     *  - NHA_XE: luôn bị ép về chính mình; truyền id nhà xe khác sẽ bị từ chối.
     */
    public Long scopeNhaXe(Long requested) {
        if (isAdmin()) return requested;
        User u = requireUser();
        if (!NHA_XE.equalsIgnoreCase(u.getVaiTro())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Bạn không có quyền thực hiện thao tác này.");
        }
        if (requested != null && !requested.equals(u.getMaUser())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Bạn không thể truy cập dữ liệu của nhà xe khác.");
        }
        return u.getMaUser();
    }

    /** ADMIN qua; NHA_XE chỉ được qua khi dữ liệu thuộc về nhà xe của mình. */
    public void assertNhaXe(Long maNhaXe) {
        if (isAdmin()) return;
        User u = requireUser();
        if (!NHA_XE.equalsIgnoreCase(u.getVaiTro()) || maNhaXe == null || !maNhaXe.equals(u.getMaUser())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Bạn không thể thao tác trên dữ liệu của nhà xe khác.");
        }
    }

    /** ADMIN qua; KHACH_HANG chỉ được qua khi dữ liệu là của chính mình. */
    public void assertKhachHang(Long maKhachHang) {
        if (isAdmin()) return;
        User u = requireUser();
        if (!KHACH_HANG.equalsIgnoreCase(u.getVaiTro()) || maKhachHang == null || !maKhachHang.equals(u.getMaUser())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Bạn chỉ được xem hoặc thao tác trên dữ liệu của chính mình.");
        }
    }
}
