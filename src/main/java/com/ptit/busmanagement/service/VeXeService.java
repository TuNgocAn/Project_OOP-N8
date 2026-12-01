package com.ptit.busmanagement.service;

import com.ptit.busmanagement.dto.request.DatVeRequest;
import com.ptit.busmanagement.dto.response.GheChuyenXeResponse;
import com.ptit.busmanagement.dto.response.SoDoGheResponse;
import com.ptit.busmanagement.entity.*;
import com.ptit.busmanagement.exception.ConflictException;
import com.ptit.busmanagement.exception.NotFoundException;
import com.ptit.busmanagement.repository.ChuyenXeRepository;
import com.ptit.busmanagement.repository.KhachHangRepository;
import com.ptit.busmanagement.repository.VeXeRepository;
import com.ptit.busmanagement.repository.XeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class VeXeService {
    private final VeXeRepository repo;
    private final ChuyenXeRepository chuyenXeRepo;
    private final XeRepository xeRepo;
    private final KhachHangRepository khachHangRepo;
    private final ChuyenXeService chuyenXeService;

    @Transactional(readOnly = true)
    public SoDoGheResponse getSoDoGhe(Long maChuyen) {
        ChuyenXe cx = chuyenXeRepo.findById(maChuyen)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy chuyến xe ID: " + maChuyen));
        Xe xe = xeRepo.findById(cx.getMaXe()).orElse(null);

        List<String> bookedSeats = repo.findByMaChuyenAndTrangThai(maChuyen, TrangThaiVe.DA_DAT)
                .stream()
                .map(VeXe::getSoGhe)
                .collect(Collectors.toList());

        return SoDoGheResponse.builder()
                .maChuyen(maChuyen)
                .maXe(cx.getMaXe())
                .bienSo(xe != null ? xe.getBienSo() : "N/A")
                .loaiXe(xe != null ? xe.getLoaiXe() : "Tiêu chuẩn")
                .soCho(xe != null ? xe.getSoCho() : 40)
                .giaVe(cx.getGiaVe())
                .danhSachGheDaDat(bookedSeats)
                .build();
    }

    /** Sơ đồ ghế đầy đủ kèm thông tin hành khách của từng ghế đã đặt (dùng cho Nhà xe / Admin). */
    @Transactional(readOnly = true)
    public GheChuyenXeResponse getChiTietGhe(Long maChuyen) {
        ChuyenXe cx = chuyenXeRepo.findById(maChuyen)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy chuyến xe ID: " + maChuyen));
        Xe xe = xeRepo.findById(cx.getMaXe()).orElse(null);
        int soCho = xe != null && xe.getSoCho() != null ? xe.getSoCho() : 40;

        Map<String, VeXe> theoGhe = new HashMap<>();
        for (VeXe v : repo.findByMaChuyenAndTrangThai(maChuyen, TrangThaiVe.DA_DAT)) {
            theoGhe.put(v.getSoGhe().trim().toUpperCase(), v);
        }

        // Quy ước mã ghế giống giao diện đặt vé: 1-20 => A01..A20, 21+ => B01...
        List<GheChuyenXeResponse.Ghe> dsGhe = new ArrayList<>();
        for (int i = 1; i <= soCho; i++) {
            String code = (i <= 20 ? "A" : "B") + String.format("%02d", (i - 1) % 20 + 1);
            VeXe v = theoGhe.remove(code);
            dsGhe.add(toGhe(code, v));
        }
        // Ghế đã đặt nhưng mã không nằm trong sơ đồ chuẩn (dữ liệu cũ): vẫn hiển thị để không bị sót khách
        theoGhe.forEach((code, v) -> dsGhe.add(toGhe(code, v)));

        int daDat = (int) dsGhe.stream().filter(GheChuyenXeResponse.Ghe::isDaDat).count();
        ChuyenXe populated = chuyenXeService.populate(cx);
        return GheChuyenXeResponse.builder()
                .maChuyen(maChuyen)
                .tenTuyen(populated.getTenTuyen())
                .bienSo(xe != null ? xe.getBienSo() : "N/A")
                .loaiXe(xe != null ? xe.getLoaiXe() : "Tiêu chuẩn")
                .soCho(soCho)
                .soGheDaDat(daDat)
                .soGheTrong(Math.max(dsGhe.size() - daDat, 0))
                .danhSachGhe(dsGhe)
                .build();
    }

    private GheChuyenXeResponse.Ghe toGhe(String code, VeXe v) {
        if (v == null) return GheChuyenXeResponse.Ghe.builder().soGhe(code).daDat(false).build();
        return GheChuyenXeResponse.Ghe.builder()
                .soGhe(code).daDat(true)
                .maVe(v.getMaVe()).maVeCode(v.getMaVeCode()).maKhachHang(v.getMaKhachHang())
                .tenKhachHang(v.getTenKhachHang()).soDienThoai(v.getSoDienThoai()).email(v.getEmail())
                .giaVe(v.getGiaVe()).ngayDat(v.getNgayDat())
                .build();
    }

    /** Hành khách đã có vé hợp lệ (DA_DAT) trên chuyến này chưa? */
    @Transactional(readOnly = true)
    public boolean daDatChuyen(Long maKhachHang, Long maChuyen) {
        if (maKhachHang == null || maChuyen == null) return false;
        return repo.findByMaKhachHang(maKhachHang).stream()
                .anyMatch(v -> maChuyen.equals(v.getMaChuyen()) && v.getTrangThai() == TrangThaiVe.DA_DAT);
    }

    public List<VeXe> datVe(DatVeRequest r) {
        ChuyenXe cx = chuyenXeRepo.findById(r.maChuyen())
                .orElseThrow(() -> new NotFoundException("Không tìm thấy chuyến xe ID: " + r.maChuyen()));

        if (cx.getTrangThai() == TrangThaiChuyenXe.DA_HUY || cx.getTrangThai() == TrangThaiChuyenXe.HOAN_THANH) {
            throw new ConflictException("Chuyến xe không còn nhận đặt vé");
        }

        String[] seats = r.soGhe().split(",");
        List<VeXe> dsVe = new ArrayList<>();
        Long validKhachHangId = (r.maKhachHang() != null && khachHangRepo.existsById(r.maKhachHang()))
                ? r.maKhachHang()
                : null;

        synchronized (this) {
            for (String seatRaw : seats) {
                String seat = seatRaw.trim().toUpperCase();
                if (seat.isEmpty()) continue;

                boolean daDat = repo.existsByMaChuyenAndSoGheAndTrangThai(r.maChuyen(), seat, TrangThaiVe.DA_DAT);
                if (daDat) {
                    throw new ConflictException("Ghế " + seat + " đã có khách đặt trước! Vui lòng chọn ghế khác.");
                }

                String code = "VE" + System.currentTimeMillis() % 1000000 + "-" + seat;
                VeXe v = VeXe.builder()
                        .maVeCode(code)
                        .maChuyen(r.maChuyen())
                        .maKhachHang(validKhachHangId)
                        .tenKhachHang(r.tenKhachHang().trim())
                        .soDienThoai(r.soDienThoai().trim())
                        .email(r.email() != null && !r.email().isBlank() ? r.email().trim() : null)
                        .soGhe(seat)
                        .giaVe(cx.getGiaVe())
                        .ngayDat(LocalDateTime.now())
                        .trangThai(TrangThaiVe.DA_DAT)
                        .build();
                dsVe.add(repo.save(v));
            }
        }

        dsVe.forEach(v -> v.setChuyenXe(chuyenXeService.populate(cx)));
        return dsVe;
    }

    @Transactional(readOnly = true)
    public List<VeXe> traCuuVe(String keyword) {
        if (keyword == null || keyword.isBlank()) return Collections.emptyList();
        String kw = keyword.trim();
        List<VeXe> res = new ArrayList<>();
        repo.findByMaVeCode(kw).ifPresent(v -> {
            if (v.getTrangThai() == TrangThaiVe.DA_DAT) res.add(v);
        });

        List<VeXe> byPhone = repo.findBySoDienThoai(kw);
        for (VeXe v : byPhone) {
            if (v.getTrangThai() == TrangThaiVe.DA_DAT && res.stream().noneMatch(x -> x.getMaVe().equals(v.getMaVe()))) {
                res.add(v);
            }
        }

        return populateActiveTickets(res);
    }

    @Transactional(readOnly = true)
    public VeXe get(Long maVe) {
        return repo.findById(maVe).orElseThrow(() -> new NotFoundException("Không tìm thấy vé ID: " + maVe));
    }

    @Transactional
    public VeXe huyVe(Long maVe) {
        VeXe v = repo.findById(maVe).orElseThrow(() -> new NotFoundException("Không tìm thấy vé ID: " + maVe));
        if (v.getTrangThai() == TrangThaiVe.DA_HUY) {
            throw new ConflictException("Vé này đã được hủy trước đó");
        }
        v.setTrangThai(TrangThaiVe.DA_HUY);
        chuyenXeRepo.findById(v.getMaChuyen()).ifPresent(cx -> {
            if (cx.getSoGheTrong() != null) {
                cx.setSoGheTrong(cx.getSoGheTrong() + 1);
                chuyenXeRepo.save(cx);
            }
        });
        return repo.save(v);
    }

    @Transactional(readOnly = true)
    public List<VeXe> findByMaKhachHang(Long maKhachHang) {
        return populateActiveTickets(repo.findByMaKhachHang(maKhachHang));
    }

    @Transactional(readOnly = true)
    public List<VeXe> findByMaChuyen(Long maChuyen) {
        return populateActiveTickets(repo.findByMaChuyen(maChuyen));
    }

    @Transactional(readOnly = true)
    public List<VeXe> findAll() {
        return populateActiveTickets(repo.findAll());
    }

    private List<VeXe> populateActiveTickets(List<VeXe> raw) {
        List<VeXe> list = raw.stream()
                .filter(v -> v.getTrangThai() == TrangThaiVe.DA_DAT)
                .sorted(Comparator.comparing(VeXe::getMaVe, Comparator.nullsLast(Comparator.reverseOrder())))
                .collect(Collectors.toList());
        list.forEach(v -> chuyenXeRepo.findById(v.getMaChuyen()).ifPresent(c -> v.setChuyenXe(chuyenXeService.populate(c))));
        return list;
    }
}
