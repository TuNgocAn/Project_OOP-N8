@echo off
chcp 65001 >nul
echo ======================================================================
echo    KHỞI CHẠY HỆ THỐNG QUẢN LÝ BẾN XE KHÁCH & ĐẶT VÉ TRỰC TUYẾN
echo    Trọng tâm 2 Đối Tượng: NHÀ XE ^& KHÁCH HÀNG (BTL OOP PTIT)
echo ======================================================================
echo.
echo Đang biên dịch và khởi chạy Spring Boot (cổng 8080)...
call mvnw.cmd spring-boot:run -DskipTests
pause
