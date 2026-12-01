package com.ptit.busmanagement.service;

import com.ptit.busmanagement.dto.request.UpdateProfileRequest;
import com.ptit.busmanagement.dto.response.ProfileResponse;
import com.ptit.busmanagement.entity.KhachHang;
import com.ptit.busmanagement.entity.User;
import com.ptit.busmanagement.exception.ApiException;
import com.ptit.busmanagement.repository.KhachHangRepository;
import com.ptit.busmanagement.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.Collections;

@Service
@RequiredArgsConstructor
@Transactional
public class KhachHangService {
    private final KhachHangRepository khachHangRepo;
    private final UserRepository userRepo;

    @Transactional(readOnly = true)
    public ProfileResponse getProfile(Long userId) {
        KhachHang kh = findKhachHang(userId);
        User user = userRepo.findById(userId).orElse(null);
        return toProfile(kh, user);
    }

    public ProfileResponse updateProfile(Long userId, UpdateProfileRequest req) {
        KhachHang kh = findKhachHang(userId);
        User user = userRepo.findById(userId).orElse(null);

        String email = req.getEmail().trim().toLowerCase();
        if (user != null) {
            boolean emailExisted = userRepo.findAll().stream()
                    .anyMatch(u -> !u.getMaUser().equals(userId) && email.equalsIgnoreCase(u.getEmail()));
            if (emailExisted) {
                throw new ApiException(HttpStatus.CONFLICT, "Email này đã được dùng cho tài khoản khác.",
                        Collections.singletonMap("email", "Email này đã được dùng cho tài khoản khác."));
            }
            user.setEmail(email);
            if (req.getSoDienThoai() != null && !req.getSoDienThoai().isBlank()) {
                user.setSoDienThoai(req.getSoDienThoai().trim());
            }
            userRepo.save(user);
        }

        kh.setHoTen(req.getHoTen().trim());
        kh.setEmail(email);
        if (req.getSoDienThoai() != null && !req.getSoDienThoai().isBlank()) {
            kh.setSoDienThoai(req.getSoDienThoai().trim());
        }
        if (req.getDiaChi() != null) {
            kh.setDiaChi(req.getDiaChi().trim());
        }
        kh.setNgaySinh(req.getNgaySinh());
        if (req.getChangDuongMongMuon() != null) {
            kh.setChangDuongMongMuon(req.getChangDuongMongMuon().trim());
        }

        KhachHang savedKh = khachHangRepo.save(kh);
        return toProfile(savedKh, user);
    }

    public KhachHang findKhachHang(Long userId) {
        return khachHangRepo.findById(userId)
                .orElseGet(() -> {
                    User u = userRepo.findById(userId)
                            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy người dùng."));
                    KhachHang newKh = KhachHang.builder()
                            .maUser(userId)
                            .hoTen(u.getUsername())
                            .email(u.getEmail())
                            .soDienThoai(u.getSoDienThoai())
                            .build();
                    return khachHangRepo.save(newKh);
                });
    }

    private ProfileResponse toProfile(KhachHang kh, User user) {
        return ProfileResponse.builder()
                .maKhachHang(kh.getMaUser())
                .maUser(kh.getMaUser())
                .username(user != null ? user.getUsername() : "")
                .email(kh.getEmail() != null ? kh.getEmail() : (user != null ? user.getEmail() : ""))
                .soDienThoai(kh.getSoDienThoai() != null ? kh.getSoDienThoai() : (user != null ? user.getSoDienThoai() : ""))
                .hoTen(kh.getHoTen())
                .diaChi(kh.getDiaChi())
                .ngaySinh(kh.getNgaySinh())
                .ngayTao(user != null ? user.getNgayTao() : null)
                .changDuongMongMuon(kh.getChangDuongMongMuon())
                .build();
    }
}
