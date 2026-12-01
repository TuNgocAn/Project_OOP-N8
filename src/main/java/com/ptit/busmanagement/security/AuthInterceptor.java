package com.ptit.busmanagement.security;

import com.ptit.busmanagement.exception.ApiException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.util.AntPathMatcher;
import org.springframework.web.servlet.HandlerInterceptor;

import java.util.List;
import java.util.Set;

import static com.ptit.busmanagement.security.AccessGuard.*;

/**
 * Bảng phân quyền theo URL + phương thức HTTP (rule đầu tiên khớp sẽ được áp dụng).
 * Quyền sở hữu dữ liệu (nhà xe nào / khách hàng nào) được kiểm tra thêm trong từng controller.
 */
@Component
@RequiredArgsConstructor
public class AuthInterceptor implements HandlerInterceptor {

    private static final Set<String> ALL = Set.of("*");
    private static final Set<String> READ = Set.of("GET", "HEAD");
    private static final Set<String> WRITE = Set.of("POST", "PUT", "PATCH", "DELETE");

    /** roles rỗng = công khai (không cần đăng nhập). */
    private record Rule(Set<String> methods, String pattern, Set<String> roles) {
        boolean matches(String method, String path, AntPathMatcher m) {
            return (methods.contains("*") || methods.contains(method)) && m.match(pattern, path);
        }
    }

    private static Rule rule(Set<String> methods, String pattern, String... roles) {
        return new Rule(methods, pattern, Set.of(roles));
    }

    private static final List<Rule> RULES = List.of(
            // ---- Công khai ----
            rule(ALL, "/api/auth/**"),
            rule(READ, "/api/chuyen-xe/**"),
            rule(READ, "/api/tuyen-xe/**"),
            rule(READ, "/api/lich-trinh/**"),
            rule(READ, "/api/nha-xe/**"),
            rule(READ, "/api/ve-xe/so-do-ghe/*"),

            // ---- Hành khách ----
            rule(ALL, "/api/khach-hang/profile", KHACH_HANG),
            rule(Set.of("POST"), "/api/ve-xe/dat-ve", KHACH_HANG, ADMIN),
            rule(Set.of("PATCH"), "/api/ve-xe/*/huy", KHACH_HANG, ADMIN),
            rule(Set.of("POST"), "/api/danh-gia", KHACH_HANG),
            rule(READ, "/api/danh-gia", KHACH_HANG, NHA_XE, ADMIN),
            rule(READ, "/api/ve-xe/tra-cuu", KHACH_HANG, ADMIN),
            rule(READ, "/api/ve-xe/khach-hang/*", KHACH_HANG, ADMIN),
            rule(READ, "/api/ve-xe", KHACH_HANG, NHA_XE, ADMIN),

            // ---- Nhà xe (và Admin) ----
            rule(READ, "/api/ve-xe/chuyen/*/ghe", NHA_XE, ADMIN),
            rule(Set.of("PUT"), "/api/nha-xe/*", NHA_XE, ADMIN),
            rule(ALL, "/api/xe/**", NHA_XE, ADMIN),
            rule(ALL, "/api/tai-xe/**", NHA_XE, ADMIN),
            rule(WRITE, "/api/chuyen-xe/**", NHA_XE, ADMIN),

            // ---- Còn lại (thống kê, quản lý nhà xe/khách hàng/tài khoản, tuyến xe, lịch trình...) chỉ ADMIN ----
            rule(ALL, "/api/**", ADMIN)
    );

    private final AntPathMatcher matcher = new AntPathMatcher();
    private final AccessGuard guard;

    @Override
    public boolean preHandle(HttpServletRequest req, HttpServletResponse res, Object handler) {
        String method = req.getMethod().toUpperCase();
        if ("OPTIONS".equals(method)) return true;

        String path = req.getRequestURI();
        String ctx = req.getContextPath();
        if (ctx != null && !ctx.isEmpty() && path.startsWith(ctx)) path = path.substring(ctx.length());

        for (Rule r : RULES) {
            if (!r.matches(method, path, matcher)) continue;
            if (r.roles().isEmpty()) return true; // công khai
            guard.requireRole(r.roles().toArray(new String[0]));
            return true;
        }
        throw new ApiException(HttpStatus.FORBIDDEN, "Bạn không có quyền truy cập tài nguyên này.");
    }
}
