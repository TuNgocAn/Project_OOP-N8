package com.ptit.busmanagement.controller;

import com.ptit.busmanagement.dto.request.UpdateProfileRequest;
import com.ptit.busmanagement.dto.response.ApiResponse;
import com.ptit.busmanagement.dto.response.ProfileResponse;
import com.ptit.busmanagement.entity.KhachHang;
import com.ptit.busmanagement.exception.NotFoundException;
import com.ptit.busmanagement.repository.KhachHangRepository;
import com.ptit.busmanagement.service.KhachHangService;
import com.ptit.busmanagement.util.SessionUtils;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;

/**
 * REST API Quản lý thông tin cá nhân khách hàng & Chặng đường mong muốn.
 */
@RestController
@RequestMapping("/api/khach-hang")
@RequiredArgsConstructor
public class KhachHangController {
    private final KhachHangRepository khachHangRepo;
    private final KhachHangService khachHangService;

    // GET /api/khach-hang/profile (lấy hồ sơ từ session)
    @GetMapping("/profile")
    public ResponseEntity<ApiResponse<ProfileResponse>> getProfile(HttpServletRequest httpRequest) {
        Long userId = SessionUtils.requireUserId(httpRequest);
        return ResponseEntity.ok(ApiResponse.ok("OK", khachHangService.getProfile(userId)));
    }

    // PUT /api/khach-hang/profile (cập nhật hồ sơ từ session)
    @PutMapping("/profile")
    public ResponseEntity<ApiResponse<ProfileResponse>> updateProfile(
            @Valid @RequestBody UpdateProfileRequest request,
            HttpServletRequest httpRequest) {
        Long userId = SessionUtils.requireUserId(httpRequest);
        ProfileResponse updated = khachHangService.updateProfile(userId, request);
        return ResponseEntity.ok(ApiResponse.ok("Đã lưu thay đổi.", updated));
    }

    @GetMapping
    public List<KhachHang> danhSach() {
        return khachHangRepo.findAll();
    }

    @GetMapping("/{maUser}")
    public KhachHang chiTiet(@PathVariable("maUser") Long maUser) {
        return khachHangRepo.findById(maUser)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy thông tin khách hàng ID: " + maUser));
    }

    @PutMapping("/{maUser}")
    public ApiResponse<KhachHang> capNhat(@PathVariable("maUser") Long maUser, @RequestBody KhachHang r) {
        KhachHang kh = khachHangRepo.findById(maUser)
                .orElseGet(() -> KhachHang.builder().maUser(maUser).build());
        if (r.getHoTen() != null && !r.getHoTen().isBlank()) kh.setHoTen(r.getHoTen().trim());
        if (r.getSoDienThoai() != null) kh.setSoDienThoai(r.getSoDienThoai().trim());
        if (r.getEmail() != null) kh.setEmail(r.getEmail().trim());
        if (r.getDiaChi() != null) kh.setDiaChi(r.getDiaChi().trim());
        if (r.getNgaySinh() != null) kh.setNgaySinh(r.getNgaySinh());
        if (r.getCccd() != null) kh.setCccd(r.getCccd().trim());
        if (r.getChangDuongMongMuon() != null) kh.setChangDuongMongMuon(r.getChangDuongMongMuon().trim());
        KhachHang saved = khachHangRepo.save(kh);
        return ApiResponse.ok("Cập nhật thông tin cá nhân khách hàng thành công", saved);
    }

    @PatchMapping("/{maUser}/chang-duong")
    public ApiResponse<KhachHang> capNhatChangDuong(@PathVariable("maUser") Long maUser, @RequestBody Map<String, String> body) {
        KhachHang kh = khachHangRepo.findById(maUser)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy khách hàng ID: " + maUser));
        String changDuong = body.get("changDuong");
        kh.setChangDuongMongMuon(changDuong != null ? changDuong.trim() : "");
        KhachHang saved = khachHangRepo.save(kh);
        return ApiResponse.ok("Đã lưu chặng đường mong muốn thành công", saved);
    }
}
