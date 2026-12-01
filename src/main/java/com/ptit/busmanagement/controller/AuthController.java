package com.ptit.busmanagement.controller;

import com.ptit.busmanagement.dto.request.LoginRequest;
import com.ptit.busmanagement.dto.request.RegisterRequest;
import com.ptit.busmanagement.dto.response.ApiResponse;
import com.ptit.busmanagement.dto.response.UserInfoResponse;
import com.ptit.busmanagement.service.AuthService;
import com.ptit.busmanagement.util.SessionUtils;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {
    private final AuthService authService;

    // POST /api/auth/login
    @PostMapping("/login")
    public ResponseEntity<ApiResponse<UserInfoResponse>> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest httpRequest) {
        UserInfoResponse info = authService.login(request, httpRequest);
        return ResponseEntity.ok(ApiResponse.ok("Đăng nhập thành công.", info));
    }

    // POST /api/auth/register
    @PostMapping("/register")
    public ResponseEntity<ApiResponse<UserInfoResponse>> register(
            @Valid @RequestBody RegisterRequest request) {
        UserInfoResponse info = authService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Đăng ký thành công.", info));
    }

    // POST /api/auth/logout
    @PostMapping("/logout")
    public ResponseEntity<ApiResponse<Void>> logout(HttpServletRequest httpRequest) {
        authService.logout(httpRequest);
        return ResponseEntity.ok(ApiResponse.ok("Đã đăng xuất.", null));
    }

    // GET /api/auth/me
    @GetMapping("/me")
    public ResponseEntity<ApiResponse<UserInfoResponse>> me(HttpServletRequest httpRequest) {
        Long userId = SessionUtils.requireUserId(httpRequest);
        UserInfoResponse info = authService.getCurrentUser(userId);
        return ResponseEntity.ok(ApiResponse.ok("OK", info));
    }
}
