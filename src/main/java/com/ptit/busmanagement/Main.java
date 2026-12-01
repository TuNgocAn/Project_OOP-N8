package com.ptit.busmanagement;

import org.springframework.boot.SpringApplication;

/**
 * Điểm khởi chạy chính của ứng dụng BusTrack (Hệ thống đặt vé & Quản lý chuyến xe).
 */
public class Main {
    public static void main(String[] args) {
        System.out.println("==================================================================");
        System.out.println("   BusTrack - HỆ THỐNG ĐẶT VÉ & QUẢN LÝ CHUYẾN XE                 ");
        System.out.println("   Truy cập Web UI: http://localhost:8080/                        ");
        System.out.println("==================================================================");
        SpringApplication.run(BusManagementApplication.class, args);
    }
}
