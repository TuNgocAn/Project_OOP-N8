package com.ptit.busmanagement.dto.response;

import lombok.*;

/** Thông tin ngắn về người đang đăng nhập (không bao giờ chứa mật khẩu). */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserInfoResponse {
    private Long maUser;
    private String username;
    private String email;
    private String hoTen;
    private String vaiTro;
    private String soDienThoai;
}
