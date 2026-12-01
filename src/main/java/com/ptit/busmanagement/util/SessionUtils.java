package com.ptit.busmanagement.util;

import com.ptit.busmanagement.exception.ApiException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;

/**
 * Gom các thao tác với HttpSession để controller và service gọn hơn.
 */
public final class SessionUtils {

    public static final String LOGIN_USER_ID = "LOGIN_USER_ID";
    public static final String LOGIN_ROLE = "LOGIN_ROLE";
    private static final int TIMEOUT_SECONDS = 30 * 60; // 30 phút

    private SessionUtils() {}

    /** Tạo phiên mới sau khi đăng nhập (huỷ phiên cũ để tránh session fixation). */
    public static void login(HttpServletRequest request, Long userId) {
        login(request, userId, null);
    }

    public static void login(HttpServletRequest request, Long userId, String vaiTro) {
        if (request == null) return;
        HttpSession old = request.getSession(false);
        if (old != null) {
            old.invalidate();
        }
        HttpSession session = request.getSession(true);
        session.setAttribute(LOGIN_USER_ID, userId);
        if (vaiTro != null) session.setAttribute(LOGIN_ROLE, vaiTro);
        session.setMaxInactiveInterval(TIMEOUT_SECONDS);
    }

    public static void logout(HttpServletRequest request) {
        if (request == null) return;
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
    }

    /** Lấy mã user đang đăng nhập; chưa đăng nhập thì ném lỗi 401. */
    public static Long requireUserId(HttpServletRequest request) {
        if (request == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Bạn chưa đăng nhập hoặc phiên đã hết hạn.");
        }
        HttpSession session = request.getSession(false);
        Object id = (session == null) ? null : session.getAttribute(LOGIN_USER_ID);
        if (id == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Bạn chưa đăng nhập hoặc phiên đã hết hạn.");
        }
        if (id instanceof Long) {
            return (Long) id;
        }
        if (id instanceof Number) {
            return ((Number) id).longValue();
        }
        try {
            return Long.parseLong(id.toString());
        } catch (Exception e) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Bạn chưa đăng nhập hoặc phiên đã hết hạn.");
        }
    }

    public static Long getUserId(HttpServletRequest request) {
        try {
            return requireUserId(request);
        } catch (Exception e) {
            return null;
        }
    }
}
