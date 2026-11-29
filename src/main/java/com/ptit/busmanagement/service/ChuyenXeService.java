package com.ptit.busmanagement.service;

import com.ptit.busmanagement.dto.request.ChuyenXeRequest;
import com.ptit.busmanagement.entity.*;
import com.ptit.busmanagement.exception.ConflictException;
import com.ptit.busmanagement.exception.NotFoundException;
import com.ptit.busmanagement.exception.ValidationException;
import com.ptit.busmanagement.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class ChuyenXeService {
    private final ChuyenXeRepository repo;
    private final NhaXeRepository nhaXeRepo;
    private final XeRepository xeRepo;
    private final TaiXeRepository taiXeRepo;
    private final TuyenXeRepository tuyenXeRepo;
    private final VeXeRepository veXeRepo;

    public ChuyenXe create(ChuyenXeRequest r) {
        checkNhaXe(r.maNhaXe());
        Xe xe = xeRepo.findById(r.maXe())
                .orElseThrow(() -> new NotFoundException("Không tìm thấy xe ID: " + r.maXe()));
        if (!xe.getMaNhaXe().equals(r.maNhaXe())) {
            throw new ConflictException("Xe " + xe.getBienSo() + " không thuộc sở hữu của nhà xe này");
        }

        // 1. Quản lý tài xế cho chuyến xe: hỗ trợ chọn sẵn hoặc thêm trực tiếp cho chuyến
        TaiXe taiXe = resolveTaiXe(r);

        // 2. Tuyến xe: hỗ trợ chọn sẵn hoặc nhập trực tiếp điểm đi - điểm đến
        TuyenXe tuyen = resolveTuyenXe(r);

        // 3. Quản lý thời gian di chuyển của từng xe
        Integer tgPhut = r.thoiGianDiChuyenPhut();
        if (tgPhut == null && tuyen.getThoiGianDuKienPhut() != null) {
            tgPhut = tuyen.getThoiGianDuKienPhut();
        }
        if (tgPhut == null) tgPhut = 120; // Mặc định 2 tiếng

        LocalDateTime duKienDen = r.duKienDen();
        if (duKienDen == null) {
            duKienDen = r.khoiHanh().plusMinutes(tgPhut);
        }

        ChuyenXe cx = ChuyenXe.builder()
                .maNhaXe(r.maNhaXe())
                .maXe(r.maXe())
                .maTaiXe(taiXe.getMaTaiXe())
                .maTuyen(tuyen.getMaTuyen())
                .khoiHanh(r.khoiHanh())
                .duKienDen(duKienDen)
                .thoiGianDiChuyenPhut(tgPhut)
                .giaVe(r.giaVe())
                .trangThai(r.trangThai() != null ? r.trangThai() : TrangThaiChuyenXe.SAP_KHOI_HANH)
                .build();

        cx = repo.save(cx);

        // Cập nhật trạng thái xe và tài xế nếu chuyến xe đang chạy
        if (cx.getTrangThai() == TrangThaiChuyenXe.DANG_CHAY) {
            taiXe.setTrangThai(TrangThaiTaiXe.DANG_LAI);
            xe.setTrangThai(TrangThaiXe.XE_DI);
            taiXeRepo.save(taiXe);
            xeRepo.save(xe);
        }

        return populate(cx);
    }

    @Transactional(readOnly = true)
    public List<ChuyenXe> findAll(Long maNhaXe, TrangThaiChuyenXe trangThai) {
        List<ChuyenXe> list = maNhaXe != null ? repo.findByMaNhaXe(maNhaXe) : repo.findAll();
        if (trangThai != null) {
            list = list.stream().filter(c -> c.getTrangThai() == trangThai).collect(Collectors.toList());
        }
        list.forEach(this::populate);
        return list;
    }

    @Transactional(readOnly = true)
    public List<ChuyenXe> findByMaXe(Long maXe) {
        List<ChuyenXe> list = repo.findByMaXe(maXe);
        list.forEach(this::populate);
        return list;
    }

    @Transactional(readOnly = true)
    public ChuyenXe get(Long id) {
        ChuyenXe cx = repo.findById(id).orElseThrow(() -> new NotFoundException("Không tìm thấy chuyến xe ID: " + id));
        return populate(cx);
    }

    public ChuyenXe update(Long id, ChuyenXeRequest r) {
        ChuyenXe cx = repo.findById(id).orElseThrow(() -> new NotFoundException("Không tìm thấy chuyến xe ID: " + id));
        checkNhaXe(r.maNhaXe());

        TaiXe taiXe = resolveTaiXe(r);
        TuyenXe tuyen = resolveTuyenXe(r);

        Integer tgPhut = r.thoiGianDiChuyenPhut();
        if (tgPhut == null && tuyen.getThoiGianDuKienPhut() != null) {
            tgPhut = tuyen.getThoiGianDuKienPhut();
        }
        if (tgPhut == null) tgPhut = 120;

        LocalDateTime duKienDen = r.duKienDen();
        if (duKienDen == null) {
            duKienDen = r.khoiHanh().plusMinutes(tgPhut);
        }

        cx.setMaNhaXe(r.maNhaXe());
        cx.setMaXe(r.maXe());
        cx.setMaTaiXe(taiXe.getMaTaiXe());
        cx.setMaTuyen(tuyen.getMaTuyen());
        cx.setKhoiHanh(r.khoiHanh());
        cx.setDuKienDen(duKienDen);
        cx.setThoiGianDiChuyenPhut(tgPhut);
        cx.setGiaVe(r.giaVe());
        if (r.trangThai() != null) {
            cx.setTrangThai(r.trangThai());
        }
        return populate(repo.save(cx));
    }

    public ChuyenXe updateTrangThai(Long id, TrangThaiChuyenXe tt) {
        ChuyenXe cx = repo.findById(id).orElseThrow(() -> new NotFoundException("Không tìm thấy chuyến xe ID: " + id));
        cx.setTrangThai(tt);

        // Đồng bộ trạng thái xe và tài xế
        Xe xe = xeRepo.findById(cx.getMaXe()).orElse(null);
        TaiXe taiXe = taiXeRepo.findById(cx.getMaTaiXe()).orElse(null);

        if (tt == TrangThaiChuyenXe.DANG_CHAY) {
            if (xe != null) xe.setTrangThai(TrangThaiXe.XE_DI);
            if (taiXe != null) taiXe.setTrangThai(TrangThaiTaiXe.DANG_LAI);
        } else if (tt == TrangThaiChuyenXe.HOAN_THANH || tt == TrangThaiChuyenXe.DA_HUY) {
            if (xe != null) xe.setTrangThai(TrangThaiXe.CON_O_BEN);
            if (taiXe != null) taiXe.setTrangThai(TrangThaiTaiXe.RANH);
        }

        if (xe != null) xeRepo.save(xe);
        if (taiXe != null) taiXeRepo.save(taiXe);

        return populate(repo.save(cx));
    }

    public void delete(Long id) {
        ChuyenXe cx = repo.findById(id).orElseThrow(() -> new NotFoundException("Không tìm thấy chuyến xe ID: " + id));
        List<VeXe> ves = veXeRepo.findByMaChuyenAndTrangThai(id, TrangThaiVe.DA_DAT);
        if (!ves.isEmpty()) {
            throw new ConflictException("Chuyến xe đã có vé được khách hàng đặt trước (" + ves.size() + " vé), không thể xóa trực tiếp!");
        }
        repo.delete(cx);
    }

    @Transactional(readOnly = true)
    public List<ChuyenXe> search(String diemDi, String diemDen, LocalDate ngayDi) {
        List<ChuyenXe> all = repo.findAll();
        return all.stream()
                .filter(c -> c.getTrangThai() != TrangThaiChuyenXe.DA_HUY)
                .map(this::populate)
                .filter(c -> {
                    boolean matchDi = (diemDi == null || diemDi.isBlank())
                            || (c.getDiemDi() != null && c.getDiemDi().toLowerCase().contains(diemDi.trim().toLowerCase()));
                    boolean matchDen = (diemDen == null || diemDen.isBlank())
                            || (c.getDiemDen() != null && c.getDiemDen().toLowerCase().contains(diemDen.trim().toLowerCase()));
                    boolean matchNgay = (ngayDi == null)
                            || (c.getKhoiHanh() != null && c.getKhoiHanh().toLocalDate().isEqual(ngayDi));
                    return matchDi && matchDen && matchNgay;
                })
                .collect(Collectors.toList());
    }

    public ChuyenXe populate(ChuyenXe cx) {
        nhaXeRepo.findById(cx.getMaNhaXe()).ifPresent(n -> cx.setTenNhaXe(n.getTenNhaXe()));
        xeRepo.findById(cx.getMaXe()).ifPresent(x -> {
            cx.setBienSoXe(x.getBienSo());
            cx.setLoaiXe(x.getLoaiXe());
            cx.setHangXe(x.getHangXe());
            cx.setSoCho(x.getSoCho());
        });
        taiXeRepo.findById(cx.getMaTaiXe()).ifPresent(t -> {
            cx.setTenTaiXe(t.getHoTen());
            cx.setSdtTaiXe(t.getSoDienThoai());
        });
        tuyenXeRepo.findById(cx.getMaTuyen()).ifPresent(t -> {
            cx.setTenTuyen(t.getTenTuyen());
            cx.setDiemDi(t.getDiemDi());
            cx.setDiemDen(t.getDiemDen());
        });

        // Tính thời gian di chuyển nếu chưa lưu
        if (cx.getThoiGianDiChuyenPhut() == null && cx.getKhoiHanh() != null && cx.getDuKienDen() != null) {
            long minutes = Duration.between(cx.getKhoiHanh(), cx.getDuKienDen()).toMinutes();
            cx.setThoiGianDiChuyenPhut((int) Math.max(0, minutes));
        }

        int soCho = cx.getSoCho() != null ? cx.getSoCho() : 40;
        int daDat = veXeRepo.findByMaChuyenAndTrangThai(cx.getMaChuyen(), TrangThaiVe.DA_DAT).size();
        cx.setSoGheTrong(Math.max(0, soCho - daDat));
        return cx;
    }

    private TaiXe resolveTaiXe(ChuyenXeRequest r) {
        if (r.maTaiXe() != null) {
            TaiXe taiXe = taiXeRepo.findById(r.maTaiXe())
                    .orElseThrow(() -> new NotFoundException("Không tìm thấy tài xế ID: " + r.maTaiXe()));
            if (!taiXe.getMaNhaXe().equals(r.maNhaXe())) {
                throw new ConflictException("Tài xế " + taiXe.getHoTen() + " không thuộc nhà xe này");
            }
            return taiXe;
        } else if (r.tenTaiXe() != null && !r.tenTaiXe().isBlank()) {
            String ten = r.tenTaiXe().trim();
            String sdt = r.sdtTaiXe() != null && !r.sdtTaiXe().isBlank() ? r.sdtTaiXe().trim() : "090" + (System.currentTimeMillis() % 10000000);
            return taiXeRepo.findByMaNhaXe(r.maNhaXe()).stream()
                    .filter(t -> t.getHoTen().equalsIgnoreCase(ten))
                    .findFirst()
                    .orElseGet(() -> taiXeRepo.save(TaiXe.builder()
                            .hoTen(ten)
                            .soDienThoai(sdt)
                            .soGPLX("GPLX-" + (System.currentTimeMillis() % 100000))
                            .loaiBang("D")
                            .maNhaXe(r.maNhaXe())
                            .trangThai(TrangThaiTaiXe.RANH)
                            .build()));
        } else {
            // Lấy tài xế rảnh đầu tiên của nhà xe
            List<TaiXe> list = taiXeRepo.findByMaNhaXe(r.maNhaXe());
            if (!list.isEmpty()) return list.get(0);
            return taiXeRepo.save(TaiXe.builder()
                    .hoTen("Tài xế Chuyến")
                    .soDienThoai("0901234567")
                    .soGPLX("GPLX-" + (System.currentTimeMillis() % 100000))
                    .loaiBang("E")
                    .maNhaXe(r.maNhaXe())
                    .trangThai(TrangThaiTaiXe.RANH)
                    .build());
        }
    }

    private TuyenXe resolveTuyenXe(ChuyenXeRequest r) {
        if (r.maTuyen() != null) {
            return tuyenXeRepo.findById(r.maTuyen())
                    .orElseThrow(() -> new NotFoundException("Không tìm thấy tuyến đường ID: " + r.maTuyen()));
        } else if (r.diemDi() != null && r.diemDen() != null) {
            String dd = r.diemDi().trim();
            String de = r.diemDen().trim();
            return tuyenXeRepo.findAll().stream()
                    .filter(t -> t.getDiemDi().equalsIgnoreCase(dd) && t.getDiemDen().equalsIgnoreCase(de))
                    .findFirst()
                    .orElseGet(() -> tuyenXeRepo.save(TuyenXe.builder()
                            .tenTuyen(dd + " - " + de)
                            .diemDi(dd)
                            .diemDen(de)
                            .thoiGianDuKienPhut(r.thoiGianDiChuyenPhut() != null ? r.thoiGianDiChuyenPhut() : 120)
                            .khoangCachKm(120.0)
                            .build()));
        } else {
            List<TuyenXe> list = tuyenXeRepo.findAll();
            if (!list.isEmpty()) return list.get(0);
            return tuyenXeRepo.save(TuyenXe.builder()
                    .tenTuyen("Hà Nội - Hải Phòng")
                    .diemDi("Hà Nội")
                    .diemDen("Hải Phòng")
                    .thoiGianDuKienPhut(120)
                    .khoangCachKm(120.0)
                    .build());
        }
    }

    private void checkNhaXe(Long maNhaXe) {
        if (!nhaXeRepo.existsById(maNhaXe)) {
            throw new NotFoundException("Không tìm thấy nhà xe ID: " + maNhaXe);
        }
    }
}
