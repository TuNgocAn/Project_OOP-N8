package com.ptit.busmanagement.dto.response;

import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProfileResponse {
    private Long maKhachHang;
    private Long maUser;
    private String username;
    private String email;
    private String soDienThoai;
    private String hoTen;
    private String diaChi;
    @com.fasterxml.jackson.annotation.JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate ngaySinh;
    private LocalDateTime ngayTao;
    private String changDuongMongMuon;
}
