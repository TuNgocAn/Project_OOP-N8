package com.ptit.busmanagement.dto.response;

import lombok.*;
import java.time.LocalDateTime;
import java.util.List;

/** Sơ đồ ghế đầy đủ của một chuyến xe (dành cho Nhà xe / Admin): ghế trống, ghế có khách + thông tin khách. */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GheChuyenXeResponse {
    private Long maChuyen;
    private String tenTuyen;
    private String bienSo;
    private String loaiXe;
    private Integer soCho;
    private Integer soGheDaDat;
    private Integer soGheTrong;
    private List<Ghe> danhSachGhe;

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class Ghe {
        private String soGhe;
        private boolean daDat;
        // Thông tin hành khách (chỉ có khi daDat = true)
        private Long maVe;
        private String maVeCode;
        private Long maKhachHang;
        private String tenKhachHang;
        private String soDienThoai;
        private String email;
        private Long giaVe;
        private LocalDateTime ngayDat;
    }
}
