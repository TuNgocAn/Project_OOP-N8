package com.ptit.busmanagement.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;

/**
 * KHACH_HANG: Quản lý thông tin cá nhân của khách hàng và chặng đường mong muốn.
 */
@Entity
@Table(name = "khach_hang")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class KhachHang {
    @Id
    private Long maUser;

    @Column(nullable = false, length = 100)
    private String hoTen;

    private String soDienThoai;
    private String email;
    private String diaChi;
    private LocalDate ngaySinh;
    private String cccd;

    /** Chặng đường mong muốn mà khách hàng lưu lại để tiện tra cứu */
    private String changDuongMongMuon;
}
