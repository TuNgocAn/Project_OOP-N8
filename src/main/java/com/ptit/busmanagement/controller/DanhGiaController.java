package com.ptit.busmanagement.controller;

import com.ptit.busmanagement.security.AccessGuard;
import com.ptit.busmanagement.dto.request.DanhGiaRequest;
import com.ptit.busmanagement.dto.response.ApiResponse;
import com.ptit.busmanagement.entity.DanhGia;
import com.ptit.busmanagement.exception.ApiException;
import com.ptit.busmanagement.service.DanhGiaService;
import com.ptit.busmanagement.service.VeXeService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/danh-gia")
@RequiredArgsConstructor
public class DanhGiaController {
    private final DanhGiaService service;
    private final VeXeService veXeService;
    private final AccessGuard guard;

    @PostMapping
    public ResponseEntity<ApiResponse<DanhGia>> create(@Valid @RequestBody DanhGiaRequest r) {
        DanhGiaRequest safe = r;
        if (guard.isKhachHang()) {
            // Chỉ được đánh giá những chuyến mà chính tài khoản này đã đặt vé
            if (!veXeService.daDatChuyen(guard.currentUserId(), r.maChuyen())) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Bạn chỉ có thể đánh giá những chuyến xe mà bạn đã đặt vé.");
            }
            safe = new DanhGiaRequest(r.maChuyen(), guard.currentUserId(), r.tenKhachHang(), r.soSao(), r.noiDung());
        }
        DanhGia dg = service.danhGia(safe);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Cảm ơn bạn đã gửi đánh giá!", dg));
    }

    /**
     * Phân quyền xem đánh giá:
     *  - ADMIN: xem toàn bộ (có thể lọc theo chuyến / nhà xe).
     *  - KHACH_HANG: chỉ thấy đánh giá do chính mình gửi.
     *  - NHA_XE: chỉ thấy đánh giá thuộc nhà xe của mình.
     */
    @GetMapping
    public List<DanhGia> list(
            @RequestParam(value = "maChuyen", required = false) Long maChuyen,
            @RequestParam(value = "maNhaXe", required = false) Long maNhaXe) {
        List<DanhGia> res;
        if (maChuyen != null) res = service.findByChuyenXe(maChuyen);
        else if (maNhaXe != null) res = service.findByNhaXe(maNhaXe);
        else res = service.findAll();

        if (guard.isKhachHang()) {
            Long uid = guard.currentUserId();
            return res.stream().filter(d -> uid.equals(d.getMaKhachHang())).collect(Collectors.toList());
        }
        if (guard.isNhaXe()) {
            Long uid = guard.currentUserId();
            return res.stream().filter(d -> uid.equals(d.getMaNhaXe())).collect(Collectors.toList());
        }
        return res;
    }
}
