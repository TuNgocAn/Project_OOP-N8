package com.ptit.busmanagement.controller;

import com.ptit.busmanagement.security.AccessGuard;
import com.ptit.busmanagement.dto.request.NhaXeRequest;
import com.ptit.busmanagement.entity.NhaXe;
import com.ptit.busmanagement.service.NhaXeService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/nha-xe")
@RequiredArgsConstructor
public class NhaXeController {
    private final NhaXeService service;
    private final AccessGuard guard;

    @PostMapping
    public ResponseEntity<NhaXe> create(@Valid @RequestBody NhaXeRequest r) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(r));
    }

    @GetMapping
    public List<NhaXe> list() {
        return service.findAll();
    }

    @GetMapping("/{id}")
    public NhaXe get(@PathVariable("id") Long id) {
        return service.get(id);
    }

    @PutMapping("/{id}")
    public NhaXe update(@PathVariable("id") Long id, @Valid @RequestBody NhaXeRequest r) {
        guard.assertNhaXe(id);
        return service.update(id, r);
    }

    @PatchMapping("/{id}/status")
    public NhaXe updateStatus(@PathVariable("id") Long id, @RequestBody Map<String, String> body) {
        String status = body.getOrDefault("status", "HOAT_DONG");
        return service.updateStatus(id, status);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable("id") Long id) {
        service.delete(id);
    }
}
