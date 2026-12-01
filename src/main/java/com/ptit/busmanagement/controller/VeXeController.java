package com.ptit.busmanagement.controller;

import com.ptit.busmanagement.exception.ApiException;
import java.util.stream.Collectors;
import com.ptit.busmanagement.service.ChuyenXeService;
import com.ptit.busmanagement.security.AccessGuard;
import com.ptit.busmanagement.dto.request.DatVeRequest;
import com.ptit.busmanagement.dto.response.ApiResponse;
import com.ptit.busmanagement.dto.response.GheChuyenXeResponse;
import com.ptit.busmanagement.dto.response.SoDoGheResponse;
import com.ptit.busmanagement.entity.VeXe;
import com.ptit.busmanagement.service.VeXeService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/ve-xe")
@RequiredArgsConstructor
public class VeXeController {
    private final VeXeService service;
    private final ChuyenXeService chuyenXeService;
    private final AccessGuard guard;

    @GetMapping("/so-do-ghe/{maChuyen}")
    public SoDoGheResponse getSoDoGhe(@PathVariable("maChuyen") Long maChuyen) {
        return service.getSoDoGhe(maChuyen);
    }

    /** Nhà xe (chỉ chuyến của mình) và Admin: xem toàn bộ ghế + thông tin hành khách từng ghế. */
    @GetMapping("/chuyen/{maChuyen}/ghe")
    public GheChuyenXeResponse getChiTietGhe(@PathVariable("maChuyen") Long maChuyen) {
        guard.assertNhaXe(chuyenXeService.get(maChuyen).getMaNhaXe());
        return service.getChiTietGhe(maChuyen);
    }

    @PostMapping("/dat-ve")
    public ResponseEntity<ApiResponse<List<VeXe>>> datVe(@Valid @RequestBody DatVeRequest r) {
        // Hành khách chỉ đặt vé cho chính tài khoản của mình (không tin maKhachHang do client gửi).
        DatVeRequest safe = r;
        if (guard.isKhachHang()) {
            safe = new DatVeRequest(r.maChuyen(), guard.currentUserId(), r.tenKhachHang(),
                    r.soDienThoai(), r.email(), r.soGhe());
        }
        List<VeXe> ves = service.datVe(safe);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Đặt vé thành công", ves));
    }

    @GetMapping("/tra-cuu")
    public List<VeXe> traCuu(@RequestParam("q") String q) {
        List<VeXe> res = service.traCuuVe(q);
        if (guard.isKhachHang()) {
            Long uid = guard.currentUserId();
            res = res.stream().filter(v -> uid.equals(v.getMaKhachHang())).collect(Collectors.toList());
        }
        return res;
    }

    @GetMapping("/khach-hang/{maKhachHang}")
    public List<VeXe> getByKhachHang(@PathVariable("maKhachHang") Long maKhachHang) {
        guard.assertKhachHang(maKhachHang);
        return service.findByMaKhachHang(maKhachHang);
    }

    @GetMapping
    public List<VeXe> list(
            @RequestParam(value = "maChuyen", required = false) Long maChuyen,
            @RequestParam(value = "maKhachHang", required = false) Long maKhachHang) {
        if (guard.isKhachHang()) {
            // Hành khách chỉ xem được vé của mình
            return service.findByMaKhachHang(guard.currentUserId());
        }
        if (guard.isNhaXe()) {
            // Nhà xe chỉ xem vé của chuyến thuộc nhà xe mình
            if (maChuyen == null) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Nhà xe cần chọn một chuyến xe của mình để xem vé.");
            }
            guard.assertNhaXe(chuyenXeService.get(maChuyen).getMaNhaXe());
            return service.findByMaChuyen(maChuyen);
        }
        if (maKhachHang != null) return service.findByMaKhachHang(maKhachHang);
        return maChuyen != null ? service.findByMaChuyen(maChuyen) : service.findAll();
    }

    @PatchMapping("/{id}/huy")
    public ApiResponse<VeXe> huyVe(@PathVariable("id") Long id) {
        if (guard.isKhachHang()) {
            guard.assertKhachHang(service.get(id).getMaKhachHang());
        }
        VeXe v = service.huyVe(id);
        return ApiResponse.ok("Hủy vé thành công", v);
    }
}
