-- ==============================================================
-- SEED DATA MẪU CHO CSDL SQL SERVER - BusTrack
-- ==============================================================

USE bus_management;
GO

-- 1. USERS
SET IDENTITY_INSERT dbo.users ON;
INSERT INTO dbo.users (ma_user, username, password, email, so_dien_thoai, vai_tro, trang_thai) VALUES
(1, N'admin', N'admin123', N'admin@benxe.vn', N'0243888999', N'ADMIN', N'HOAT_DONG'),
(2, N'hoanglong', N'123456', N'hoanglong@mail.vn', N'0900000001', N'NHA_XE', N'HOAT_DONG'),
(3, N'phuongtrang', N'123456', N'pt@mail.vn', N'0900000002', N'NHA_XE', N'HOAT_DONG'),
(4, N'khachhang', N'123456', N'nguyenvana@gmail.com', N'0987654321', N'KHACH_HANG', N'HOAT_DONG');
SET IDENTITY_INSERT dbo.users OFF;
GO

-- 2. NHA_XE
INSERT INTO dbo.nha_xe (ma_user, ten_nha_xe, dia_chi, so_dien_thoai, mo_ta, trang_thai) VALUES
(2, N'Nhà xe Hoàng Long', N'Bến xe Giáp Bát, Giải Phóng, Hà Nội', N'0900000001', N'Dịch vụ xe khách giường nằm liên tỉnh chất lượng cao, chạy xuyên Bắc - Nam.', N'HOAT_DONG'),
(3, N'Nhà xe Phương Trang (FUTA)', N'Bến xe Miền Đông, TP. Hồ Chí Minh', N'0900000002', N'Hệ thống xe khách Limousine và giường nằm phủ sóng toàn quốc.', N'HOAT_DONG');
GO

-- 3. KHACH_HANG
INSERT INTO dbo.khach_hang (ma_user, ho_ten, dia_chi, ngay_sinh, cccd, chang_duong_mong_muon) VALUES
(4, N'Nguyễn Văn An', N'Hà Nội', '2000-05-20', N'001200001234', N'Hà Nội - Hải Phòng');
GO

-- 4. XE
SET IDENTITY_INSERT dbo.xe ON;
INSERT INTO dbo.xe (ma_xe, bien_so, loai_xe, hang_xe, so_cho, trang_thai, ma_nha_xe) VALUES
(1, N'29B-12345', N'Giường nằm 40 chỗ', N'Thaco Mobihome', 40, N'CON_O_BEN', 2),
(2, N'29B-22222', N'Limousine 22 chỗ', N'Hyundai Universe', 22, N'XE_DI', 2),
(3, N'51B-33333', N'Ghế ngồi 45 chỗ', N'Samco Felix', 45, N'XE_DEN', 3),
(4, N'51B-44444', N'Limousine 9 chỗ VIP', N'Ford Transit DCar VIP', 9, N'CON_O_BEN', 3),
(5, N'29B-88888', N'Giường nằm 34 chỗ', N'Tracomeco Global', 34, N'BAO_TRI', 2);
SET IDENTITY_INSERT dbo.xe OFF;
GO

-- 5. TAI_XE
SET IDENTITY_INSERT dbo.tai_xe ON;
INSERT INTO dbo.tai_xe (ma_tai_xe, ho_ten, so_dien_thoai, so_gplx, loai_bang, trang_thai, ma_nha_xe) VALUES
(1, N'Nguyễn Văn An', N'0911111111', N'GPLX001', N'D', N'DANG_LAI', 2),
(2, N'Trần Minh Bình', N'0922222222', N'GPLX002', N'E', N'RANH', 2),
(3, N'Lê Quốc Cường', N'0933333333', N'GPLX003', N'D', N'NGHI', 3),
(4, N'Phạm Hoàng Nam', N'0944444444', N'GPLX004', N'E', N'RANH', 3);
SET IDENTITY_INSERT dbo.tai_xe OFF;
GO

-- 6. TUYEN_XE
SET IDENTITY_INSERT dbo.tuyen_xe ON;
INSERT INTO dbo.tuyen_xe (ma_tuyen, ten_tuyen, diem_di, diem_den, thoi_gian_du_kien_phut, khoang_cach_km) VALUES
(1, N'Hà Nội - Hải Phòng', N'Hà Nội', N'Hải Phòng', 120, 120.0),
(2, N'Hà Nội - Sa Pa', N'Hà Nội', N'Sa Pa', 330, 320.0),
(3, N'Hà Nội - Đà Nẵng', N'Hà Nội', N'Đà Nẵng', 840, 760.0),
(4, N'TP. Hồ Chí Minh - Đà Lạt', N'TP. Hồ Chí Minh', N'Đà Lạt', 360, 305.0),
(5, N'TP. Hồ Chí Minh - Cần Thơ', N'TP. Hồ Chí Minh', N'Cần Thơ', 180, 165.0);
SET IDENTITY_INSERT dbo.tuyen_xe OFF;
GO

-- 7. LICH_TRINH
SET IDENTITY_INSERT dbo.lich_trinh ON;
INSERT INTO dbo.lich_trinh (ma_lich_trinh, diem_di, diem_den, thoi_gian_du_kien_phut, khoang_cach_km, lo_trinh_chi_tiet, thoi_gian_dung_nghi_phut) VALUES
(1, N'Hà Nội', N'Hải Phòng', 120, 120.0, N'Bến xe Mỹ Đình -> Cao tốc Hà Nội - Hải Phòng -> Bến xe Cầu Rào', 15),
(2, N'Hà Nội', N'Sa Pa', 330, 320.0, N'Bến xe Mỹ Đình -> Cao tốc Nội Bài - Lào Cai -> Sa Pa', 30),
(3, N'TP. Hồ Chí Minh', N'Đà Lạt', 360, 305.0, N'Bến xe Miền Đông -> Cao tốc Long Thành - Dầu Giây -> Quốc lộ 20 -> Bến xe Liên tỉnh Đà Lạt', 30);
SET IDENTITY_INSERT dbo.lich_trinh OFF;
GO

-- 8. CHUYEN_XE
SET IDENTITY_INSERT dbo.chuyen_xe ON;
INSERT INTO dbo.chuyen_xe (ma_chuyen, ma_nha_xe, ma_xe, ma_tai_xe, ma_tuyen, khoi_hanh, du_kien_den, thoi_gian_di_chuyen_phut, gia_ve, trang_thai) VALUES
(1, 2, 2, 1, 1, DATEADD(hour, 1, GETDATE()), DATEADD(hour, 3, GETDATE()), 120, 150000, N'DANG_CHAY'),
(2, 2, 1, 2, 2, DATEADD(hour, 5, GETDATE()), DATEADD(hour, 11, GETDATE()), 330, 320000, N'SAP_KHOI_HANH'),
(3, 3, 4, 4, 4, DATEADD(day, 1, GETDATE()), DATEADD(minute, 360, DATEADD(day, 1, GETDATE())), 360, 290000, N'SAP_KHOI_HANH'),
(4, 3, 3, 3, 5, DATEADD(day, -1, GETDATE()), DATEADD(minute, 180, DATEADD(day, -1, GETDATE())), 180, 180000, N'HOAN_THANH');
SET IDENTITY_INSERT dbo.chuyen_xe OFF;
GO

-- 9. VE_XE
SET IDENTITY_INSERT dbo.ve_xe ON;
INSERT INTO dbo.ve_xe (ma_ve, ma_ve_code, ma_chuyen, ma_khach_hang, ten_khach_hang, so_dien_thoai, email, so_ghe, gia_ve, ngay_dat, trang_thai) VALUES
(1, N'VE-1001-A01', 2, 4, N'Nguyễn Văn An', N'0987654321', N'nguyenvana@gmail.com', N'A01', 320000, DATEADD(hour, -4, GETDATE()), N'DA_DAT'),
(2, N'VE-1001-A02', 2, 4, N'Trần Thị Mai', N'0977112233', N'mai.tran@gmail.com', N'A02', 320000, DATEADD(hour, -3, GETDATE()), N'DA_DAT');
SET IDENTITY_INSERT dbo.ve_xe OFF;
GO

-- 10. DANH_GIA
SET IDENTITY_INSERT dbo.danh_gia ON;
INSERT INTO dbo.danh_gia (ma_danh_gia, ma_chuyen, ma_nha_xe, ma_khach_hang, ten_khach_hang, so_sao, noi_dung, ngay_danh_gia) VALUES
(1, 4, 3, 4, N'Nguyễn Văn An', 5, N'Xe chạy rất êm, tài xế lịch sự, bến xe hướng dẫn tận tình, 10 điểm!', DATEADD(day, -1, GETDATE())),
(2, 1, 2, 4, N'Trần Quốc Tuấn', 5, N'Chuyến xe khởi hành chuẩn giờ, xe sạch sẽ thơm tho, đặt vé online nhanh chóng.', DATEADD(hour, -2, GETDATE()));
SET IDENTITY_INSERT dbo.danh_gia OFF;
GO
