package com.ptit.busmanagement.service;

import com.ptit.busmanagement.dto.request.DanhGiaRequest;
import com.ptit.busmanagement.entity.ChuyenXe;
import com.ptit.busmanagement.entity.DanhGia;
import com.ptit.busmanagement.entity.TrangThaiChuyenXe;
import com.ptit.busmanagement.exception.ApiException;
import com.ptit.busmanagement.exception.NotFoundException;
import com.ptit.busmanagement.repository.ChuyenXeRepository;
import com.ptit.busmanagement.repository.DanhGiaRepository;
import com.ptit.busmanagement.repository.NhaXeRepository;
import com.ptit.busmanagement.repository.TuyenXeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
public class DanhGiaService {
    private final DanhGiaRepository repo;
    private final ChuyenXeRepository chuyenXeRepo;
    private final NhaXeRepository nhaXeRepo;
    private final TuyenXeRepository tuyenXeRepo;

    public DanhGia danhGia(DanhGiaRequest r) {
        ChuyenXe cx = chuyenXeRepo.findById(r.maChuyen())
                .orElseThrow(() -> new NotFoundException("Không tìm thấy chuyến xe ID: " + r.maChuyen()));

        if (cx.getTrangThai() != TrangThaiChuyenXe.DANG_CHAY && cx.getTrangThai() != TrangThaiChuyenXe.HOAN_THANH) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Chỉ có thể đánh giá những chuyến xe đã khởi hành hoặc đã hoàn thành.");
        }

        DanhGia dg = DanhGia.builder()
                .maChuyen(r.maChuyen())
                .maNhaXe(cx.getMaNhaXe())
                .maKhachHang(r.maKhachHang())
                .tenKhachHang(r.tenKhachHang().trim())
                .soSao(r.soSao())
                .noiDung(r.noiDung())
                .ngayDanhGia(LocalDateTime.now())
                .build();
        return populate(repo.save(dg));
    }

    @Transactional(readOnly = true)
    public List<DanhGia> findByChuyenXe(Long maChuyen) {
        return populateList(repo.findByMaChuyen(maChuyen));
    }

    @Transactional(readOnly = true)
    public List<DanhGia> findByNhaXe(Long maNhaXe) {
        return populateList(repo.findByMaNhaXe(maNhaXe));
    }

    @Transactional(readOnly = true)
    public List<DanhGia> findAll() {
        return populateList(repo.findAll());
    }

    private List<DanhGia> populateList(List<DanhGia> list) {
        list.forEach(this::populate);
        return list;
    }

    private DanhGia populate(DanhGia dg) {
        if (dg.getMaNhaXe() != null) {
            nhaXeRepo.findById(dg.getMaNhaXe()).ifPresent(nx -> dg.setTenNhaXe(nx.getTenNhaXe()));
        }
        if (dg.getMaChuyen() != null) {
            chuyenXeRepo.findById(dg.getMaChuyen()).ifPresent(cx -> {
                if (dg.getTenNhaXe() == null && cx.getMaNhaXe() != null) {
                    nhaXeRepo.findById(cx.getMaNhaXe()).ifPresent(nx -> dg.setTenNhaXe(nx.getTenNhaXe()));
                }
                if (cx.getMaTuyen() != null) {
                    tuyenXeRepo.findById(cx.getMaTuyen()).ifPresent(tx -> dg.setTenTuyen(tx.getTenTuyen()));
                }
            });
        }
        return dg;
    }
}
