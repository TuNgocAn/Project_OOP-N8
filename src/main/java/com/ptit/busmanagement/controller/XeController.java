package com.ptit.busmanagement.controller;

import com.ptit.busmanagement.security.AccessGuard;
import com.ptit.busmanagement.dto.request.XeRequest;
import com.ptit.busmanagement.dto.request.XeTrangThaiRequest;
import com.ptit.busmanagement.entity.ChuyenXe;
import com.ptit.busmanagement.entity.TrangThaiXe;
import com.ptit.busmanagement.entity.Xe;
import com.ptit.busmanagement.service.ChuyenXeService;
import com.ptit.busmanagement.service.XeService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;

/**
 * REST API Quản lý xe, điều độ xe bến bãi (đến, đi, còn ở bến)
 * và quản lý thời gian di chuyển của từng xe.
 */
@RestController
@RequestMapping("/api/xe")
@RequiredArgsConstructor
public class XeController {
    private final XeService service;
    private final ChuyenXeService chuyenXeService;
    private final AccessGuard guard;

    @PostMapping
    public ResponseEntity<Xe> create(@Valid @RequestBody XeRequest r) {
        guard.assertNhaXe(r.maNhaXe());
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(r));
    }

    @GetMapping
    public List<Xe> list(
            @RequestParam(value = "maNhaXe", required = false) Long maNhaXe,
            @RequestParam(value = "trangThai", required = false) TrangThaiXe trangThai,
            @RequestParam(value = "q", required = false) String q) {
        return service.find(guard.scopeNhaXe(maNhaXe), trangThai, q);
    }

    @GetMapping("/thong-ke")
    public Map<String, Object> thongKe(@RequestParam(value = "maNhaXe", required = false) Long maNhaXe) {
        return service.thongKe(guard.scopeNhaXe(maNhaXe));
    }

    @GetMapping("/{id}")
    public Xe get(@PathVariable("id") Long id) {
        Xe x = service.get(id);
        guard.assertNhaXe(x.getMaNhaXe());
        return x;
    }

    /** Quản lý thời gian di chuyển của từng xe qua các chuyến */
    @GetMapping("/{id}/chuyen-xe")
    public List<ChuyenXe> getChuyenXeCuaXe(@PathVariable("id") Long id) {
        guard.assertNhaXe(service.get(id).getMaNhaXe());
        return chuyenXeService.findByMaXe(id);
    }

    @PutMapping("/{id}")
    public Xe update(@PathVariable("id") Long id, @Valid @RequestBody XeRequest r) {
        guard.assertNhaXe(service.get(id).getMaNhaXe());
        guard.assertNhaXe(r.maNhaXe());
        return service.update(id, r);
    }

    @PatchMapping("/{id}/trang-thai")
    public Xe updateTrangThai(@PathVariable("id") Long id, @Valid @RequestBody XeTrangThaiRequest r) {
        guard.assertNhaXe(service.get(id).getMaNhaXe());
        return service.updateTrangThai(id, r.trangThai());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable("id") Long id) {
        guard.assertNhaXe(service.get(id).getMaNhaXe());
        service.delete(id);
    }
}
