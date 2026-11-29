package com.ptit.busmanagement.dto.request;

import com.ptit.busmanagement.entity.TrangThaiChuyenXe;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDateTime;

/**
 * DTO tạo/sửa chuyến xe:
 * Hỗ trợ thêm thông tin tài xế trực tiếp cho chuyến xe và quản lý thời gian di chuyển.
 */
public record ChuyenXeRequest(
        @NotNull(message = "Mã nhà xe không được để trống") Long maNhaXe,
        @NotNull(message = "Mã xe không được để trống") Long maXe,
        Long maTaiXe,
        String tenTaiXe,
        String sdtTaiXe,
        Long maTuyen,
        String diemDi,
        String diemDen,
        Integer thoiGianDiChuyenPhut,
        @NotNull(message = "Thời gian khởi hành không được để trống") LocalDateTime khoiHanh,
        LocalDateTime duKienDen,
        @NotNull(message = "Giá vé không được để trống") Long giaVe,
        TrangThaiChuyenXe trangThai
) {}
