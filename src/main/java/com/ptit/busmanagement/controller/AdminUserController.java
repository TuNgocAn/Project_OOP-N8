package com.ptit.busmanagement.controller;

import com.ptit.busmanagement.dto.response.ApiResponse;
import com.ptit.busmanagement.entity.KhachHang;
import com.ptit.busmanagement.entity.NhaXe;
import com.ptit.busmanagement.entity.User;
import com.ptit.busmanagement.exception.ApiException;
import com.ptit.busmanagement.exception.NotFoundException;
import com.ptit.busmanagement.repository.KhachHangRepository;
import com.ptit.busmanagement.repository.NhaXeRepository;
import com.ptit.busmanagement.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * Admin quản lý tài khoản của 2 vai trò NHA_XE và KHACH_HANG.
 * (Quyền ADMIN được chặn ở AuthInterceptor cho toàn bộ /api/admin/**.)
 */
@RestController
@RequestMapping("/api/admin/users")
@RequiredArgsConstructor
public class AdminUserController {

    private final UserRepository userRepo;
    private final KhachHangRepository khachHangRepo;
    private final NhaXeRepository nhaXeRepo;

    public record UserRow(Long maUser, String username, String hoTen, String email, String soDienThoai,
                          String vaiTro, String trangThai, LocalDateTime ngayTao) {}

    @GetMapping
    @Transactional(readOnly = true)
    public List<UserRow> list(@RequestParam(value = "vaiTro", required = false) String vaiTro) {
        return userRepo.findAll().stream()
                .filter(u -> !"ADMIN".equalsIgnoreCase(u.getVaiTro()))
                .filter(u -> vaiTro == null || vaiTro.isBlank() || vaiTro.equalsIgnoreCase(u.getVaiTro()))
                .map(this::toRow)
                .toList();
    }

    /** Khóa / mở khóa tài khoản: body {"trangThai":"KHOA"} hoặc {"trangThai":"HOAT_DONG"}. */
    @PatchMapping("/{id}/status")
    @Transactional
    public ApiResponse<UserRow> updateStatus(@PathVariable("id") Long id, @RequestBody Map<String, String> body) {
        User u = findManaged(id);
        String tt = body.getOrDefault("trangThai", "").trim().toUpperCase();
        if (!tt.equals("KHOA") && !tt.equals("HOAT_DONG")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Trạng thái chỉ có thể là HOAT_DONG hoặc KHOA.");
        }
        u.setTrangThai(tt);
        userRepo.save(u);
        nhaXeRepo.findById(id).ifPresent(nx -> {
            nx.setTrangThai(tt);
            nhaXeRepo.save(nx);
        });
        return ApiResponse.ok(tt.equals("KHOA") ? "Đã khóa tài khoản." : "Đã mở khóa tài khoản.", toRow(u));
    }

    /** Đặt lại mật khẩu: body {"matKhau":"..."} (6–64 ký tự). */
    @PatchMapping("/{id}/password")
    @Transactional
    public ApiResponse<Void> resetPassword(@PathVariable("id") Long id, @RequestBody Map<String, String> body) {
        User u = findManaged(id);
        String pw = body.getOrDefault("matKhau", "");
        if (pw.length() < 6 || pw.length() > 64) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Mật khẩu cần từ 6 đến 64 ký tự.");
        }
        u.setPassword(pw);
        userRepo.save(u);
        return ApiResponse.ok("Đã đặt lại mật khẩu.", null);
    }

    private User findManaged(Long id) {
        User u = userRepo.findById(id).orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản ID: " + id));
        if ("ADMIN".equalsIgnoreCase(u.getVaiTro())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Không thể chỉnh sửa tài khoản quản trị tại đây.");
        }
        return u;
    }

    private UserRow toRow(User u) {
        String ten = null;
        if ("KHACH_HANG".equalsIgnoreCase(u.getVaiTro())) {
            ten = khachHangRepo.findById(u.getMaUser()).map(KhachHang::getHoTen).orElse(null);
        } else if ("NHA_XE".equalsIgnoreCase(u.getVaiTro())) {
            ten = nhaXeRepo.findById(u.getMaUser()).map(NhaXe::getTenNhaXe).orElse(null);
        }
        return new UserRow(u.getMaUser(), u.getUsername(), ten != null ? ten : u.getUsername(), u.getEmail(),
                u.getSoDienThoai(), u.getVaiTro(), u.getTrangThai(), u.getNgayTao());
    }
}
