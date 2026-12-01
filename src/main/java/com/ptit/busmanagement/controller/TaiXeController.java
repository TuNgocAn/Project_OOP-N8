package com.ptit.busmanagement.controller;

import com.ptit.busmanagement.security.AccessGuard;
import com.ptit.busmanagement.dto.request.TaiXeRequest;
import com.ptit.busmanagement.dto.request.TaiXeTrangThaiRequest;
import com.ptit.busmanagement.entity.TaiXe;
import com.ptit.busmanagement.entity.TrangThaiTaiXe;
import com.ptit.busmanagement.service.TaiXeService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/tai-xe")
@RequiredArgsConstructor
public class TaiXeController {
    private final TaiXeService service;
    private final AccessGuard guard;

    @PostMapping
    public ResponseEntity<TaiXe> create(@Valid @RequestBody TaiXeRequest r) {
        guard.assertNhaXe(r.maNhaXe());
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(r));
    }

    @GetMapping
    public List<TaiXe> list(
            @RequestParam(value = "maNhaXe", required = false) Long maNhaXe,
            @RequestParam(value = "trangThai", required = false) TrangThaiTaiXe trangThai,
            @RequestParam(value = "q", required = false) String q) {
        return service.find(guard.scopeNhaXe(maNhaXe), trangThai, q);
    }

    @GetMapping("/{id}")
    public TaiXe get(@PathVariable("id") Long id) {
        TaiXe t = service.get(id);
        guard.assertNhaXe(t.getMaNhaXe());
        return t;
    }

    @PutMapping("/{id}")
    public TaiXe update(@PathVariable("id") Long id, @Valid @RequestBody TaiXeRequest r) {
        guard.assertNhaXe(service.get(id).getMaNhaXe());
        guard.assertNhaXe(r.maNhaXe());
        return service.update(id, r);
    }

    @PatchMapping("/{id}/trang-thai")
    public TaiXe updateTrangThai(@PathVariable("id") Long id, @Valid @RequestBody TaiXeTrangThaiRequest r) {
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
