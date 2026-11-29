package com.ptit.busmanagement.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.*;
import java.time.LocalDate;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RegisterRequest {

    @NotBlank(message = "Hãy nhập tên đăng nhập.")
    @Pattern(regexp = "^[A-Za-z0-9_.]{4,50}$", message = "Dùng 4–50 ký tự: chữ, số, dấu chấm hoặc gạch dưới.")
    private String username;

    @NotBlank(message = "Hãy nhập mật khẩu.")
    @Size(min = 6, max = 64, message = "Mật khẩu cần từ 6 đến 64 ký tự.")
    private String password;

    private String confirmPassword;

    @NotBlank(message = "Hãy nhập email.")
    @Email(message = "Email chưa đúng định dạng.")
    @Size(max = 100, message = "Email tối đa 100 ký tự.")
    private String email;

    @Pattern(regexp = "^$|^(0|\\+84)\\d{9}$", message = "Số điện thoại gồm 10 số, bắt đầu bằng 0 (hoặc +84).")
    private String soDienThoai;

    @NotBlank(message = "Hãy nhập họ và tên.")
    @Size(max = 100, message = "Họ tên tối đa 100 ký tự.")
    private String hoTen;

    @Size(max = 255, message = "Địa chỉ tối đa 255 ký tự.")
    private String diaChi;

    @Past(message = "Ngày sinh phải trước hôm nay.")
    @com.fasterxml.jackson.annotation.JsonFormat(pattern = "yyyy-MM-dd")
    private LocalDate ngaySinh;

    private String vaiTro; // KHACH_HANG (mặc định), NHA_XE, ADMIN
    private String tenNhaXe;
}
