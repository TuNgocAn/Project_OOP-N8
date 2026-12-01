-- ==============================================================
-- DATABASE SCHEMA CHO MICROSOFT SQL SERVER - BusTrack
-- ==============================================================

IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = N'bus_management')
BEGIN
    CREATE DATABASE bus_management COLLATE Vietnamese_100_CI_AS;
END
GO

USE bus_management;
GO

-- Xóa bảng cũ nếu tồn tại (theo thứ tự khóa ngoại)
IF OBJECT_ID('dbo.danh_gia', 'U') IS NOT NULL DROP TABLE dbo.danh_gia;
IF OBJECT_ID('dbo.ve_xe', 'U') IS NOT NULL DROP TABLE dbo.ve_xe;
IF OBJECT_ID('dbo.chuyen_xe', 'U') IS NOT NULL DROP TABLE dbo.chuyen_xe;
IF OBJECT_ID('dbo.lich_trinh', 'U') IS NOT NULL DROP TABLE dbo.lich_trinh;
IF OBJECT_ID('dbo.tuyen_xe', 'U') IS NOT NULL DROP TABLE dbo.tuyen_xe;
IF OBJECT_ID('dbo.tai_xe', 'U') IS NOT NULL DROP TABLE dbo.tai_xe;
IF OBJECT_ID('dbo.xe', 'U') IS NOT NULL DROP TABLE dbo.xe;
IF OBJECT_ID('dbo.nha_xe', 'U') IS NOT NULL DROP TABLE dbo.nha_xe;
IF OBJECT_ID('dbo.khach_hang', 'U') IS NOT NULL DROP TABLE dbo.khach_hang;
IF OBJECT_ID('dbo.users', 'U') IS NOT NULL DROP TABLE dbo.users;
GO

-- 1. Bảng USERS (Tài khoản người dùng)
CREATE TABLE dbo.users (
    ma_user BIGINT IDENTITY(1,1) PRIMARY KEY,
    username NVARCHAR(50) NOT NULL UNIQUE,
    password NVARCHAR(255) NOT NULL,
    email NVARCHAR(100),
    so_dien_thoai NVARCHAR(20),
    vai_tro NVARCHAR(20) NOT NULL DEFAULT 'KHACH_HANG', -- ADMIN, NHA_XE, KHACH_HANG
    trang_thai NVARCHAR(20) NOT NULL DEFAULT 'HOAT_DONG', -- HOAT_DONG, KHOA
    ngay_tao DATETIME2 DEFAULT GETDATE()
);
GO

-- 2. Bảng NHA_XE (Nhà xe, quan hệ 1:1 với USERS)
CREATE TABLE dbo.nha_xe (
    ma_user BIGINT PRIMARY KEY,
    ten_nha_xe NVARCHAR(100) NOT NULL,
    dia_chi NVARCHAR(255),
    so_dien_thoai NVARCHAR(20),
    mo_ta NVARCHAR(MAX),
    trang_thai NVARCHAR(20) DEFAULT 'HOAT_DONG',
    CONSTRAINT FK_nha_xe_users FOREIGN KEY (ma_user) REFERENCES dbo.users(ma_user) ON DELETE CASCADE
);
GO

-- 3. Bảng KHACH_HANG (Khách hàng, quan hệ 1:1 với USERS)
CREATE TABLE dbo.khach_hang (
    ma_user BIGINT PRIMARY KEY,
    ho_ten NVARCHAR(100) NOT NULL,
    dia_chi NVARCHAR(255),
    so_dien_thoai NVARCHAR(20),
    email NVARCHAR(100),
    ngay_sinh DATE,
    cccd NVARCHAR(20),
    chang_duong_mong_muon NVARCHAR(255),
    CONSTRAINT FK_khach_hang_users FOREIGN KEY (ma_user) REFERENCES dbo.users(ma_user) ON DELETE CASCADE
);
GO

-- 4. Bảng XE (Phương tiện thuộc nhà xe)
CREATE TABLE dbo.xe (
    ma_xe BIGINT IDENTITY(1,1) PRIMARY KEY,
    bien_so NVARCHAR(20) NOT NULL UNIQUE,
    loai_xe NVARCHAR(50) NOT NULL,
    hang_xe NVARCHAR(50),
    so_cho INT NOT NULL,
    trang_thai NVARCHAR(20) NOT NULL DEFAULT 'CON_O_BEN', -- CON_O_BEN, XE_DEN, XE_DI, BAO_TRI
    ma_nha_xe BIGINT NOT NULL,
    CONSTRAINT FK_xe_nha_xe FOREIGN KEY (ma_nha_xe) REFERENCES dbo.nha_xe(ma_user) ON DELETE CASCADE
);
GO

-- 5. Bảng TAI_XE (Tài xế thuộc nhà xe)
CREATE TABLE dbo.tai_xe (
    ma_tai_xe BIGINT IDENTITY(1,1) PRIMARY KEY,
    ho_ten NVARCHAR(100) NOT NULL,
    so_dien_thoai NVARCHAR(20),
    so_gplx NVARCHAR(30) NOT NULL UNIQUE,
    loai_bang NVARCHAR(10) DEFAULT 'D',
    trang_thai NVARCHAR(20) NOT NULL DEFAULT 'RANH', -- RANH, DANG_LAI, NGHI
    ma_nha_xe BIGINT NOT NULL,
    CONSTRAINT FK_tai_xe_nha_xe FOREIGN KEY (ma_nha_xe) REFERENCES dbo.nha_xe(ma_user) ON DELETE CASCADE
);
GO

-- 6. Bảng TUYEN_XE (Tuyến xe cố định)
CREATE TABLE dbo.tuyen_xe (
    ma_tuyen BIGINT IDENTITY(1,1) PRIMARY KEY,
    ten_tuyen NVARCHAR(100) NOT NULL,
    diem_di NVARCHAR(50) NOT NULL,
    diem_den NVARCHAR(50) NOT NULL,
    thoi_gian_du_kien_phut INT DEFAULT 120,
    khoang_cach_km FLOAT DEFAULT 100.0
);
GO

-- 7. Bảng LICH_TRINH (Lộ trình chi tiết)
CREATE TABLE dbo.lich_trinh (
    ma_lich_trinh BIGINT IDENTITY(1,1) PRIMARY KEY,
    diem_di NVARCHAR(100) NOT NULL,
    diem_den NVARCHAR(100) NOT NULL,
    thoi_gian_du_kien_phut INT NOT NULL,
    khoang_cach_km FLOAT,
    lo_trinh_chi_tiet NVARCHAR(1000),
    thoi_gian_dung_nghi_phut INT
);
GO

-- 8. Bảng CHUYEN_XE (Chuyến xe khởi hành cụ thể)
CREATE TABLE dbo.chuyen_xe (
    ma_chuyen BIGINT IDENTITY(1,1) PRIMARY KEY,
    ma_nha_xe BIGINT NOT NULL,
    ma_xe BIGINT NOT NULL,
    ma_tai_xe BIGINT NOT NULL,
    ma_tuyen BIGINT NOT NULL,
    khoi_hanh DATETIME2 NOT NULL,
    du_kien_den DATETIME2,
    thoi_gian_di_chuyen_phut INT,
    gia_ve BIGINT NOT NULL,
    trang_thai NVARCHAR(20) NOT NULL DEFAULT 'SAP_KHOI_HANH', -- SAP_KHOI_HANH, DANG_CHAY, HOAN_THANH, DA_HUY
    CONSTRAINT FK_chuyen_xe_nha_xe FOREIGN KEY (ma_nha_xe) REFERENCES dbo.nha_xe(ma_user),
    CONSTRAINT FK_chuyen_xe_xe FOREIGN KEY (ma_xe) REFERENCES dbo.xe(ma_xe),
    CONSTRAINT FK_chuyen_xe_tai_xe FOREIGN KEY (ma_tai_xe) REFERENCES dbo.tai_xe(ma_tai_xe),
    CONSTRAINT FK_chuyen_xe_tuyen FOREIGN KEY (ma_tuyen) REFERENCES dbo.tuyen_xe(ma_tuyen)
);
GO

-- 9. Bảng VE_XE (Vé đặt của hành khách)
CREATE TABLE dbo.ve_xe (
    ma_ve BIGINT IDENTITY(1,1) PRIMARY KEY,
    ma_ve_code NVARCHAR(30) NOT NULL UNIQUE,
    ma_chuyen BIGINT NOT NULL,
    ma_khach_hang BIGINT,
    ten_khach_hang NVARCHAR(100) NOT NULL,
    so_dien_thoai NVARCHAR(20) NOT NULL,
    email NVARCHAR(100),
    so_ghe NVARCHAR(20) NOT NULL,
    gia_ve BIGINT NOT NULL,
    ngay_dat DATETIME2 DEFAULT GETDATE(),
    trang_thai NVARCHAR(20) NOT NULL DEFAULT 'DA_DAT', -- DA_DAT, DA_HUY
    CONSTRAINT FK_ve_xe_chuyen_xe FOREIGN KEY (ma_chuyen) REFERENCES dbo.chuyen_xe(ma_chuyen) ON DELETE CASCADE,
    CONSTRAINT FK_ve_xe_khach_hang FOREIGN KEY (ma_khach_hang) REFERENCES dbo.khach_hang(ma_user)
);
GO

-- 10. Bảng DANH_GIA (Đánh giá nhận xét)
CREATE TABLE dbo.danh_gia (
    ma_danh_gia BIGINT IDENTITY(1,1) PRIMARY KEY,
    ma_chuyen BIGINT NOT NULL,
    ma_nha_xe BIGINT,
    ma_khach_hang BIGINT,
    ten_khach_hang NVARCHAR(100) NOT NULL,
    so_sao INT NOT NULL CHECK (so_sao BETWEEN 1 AND 5),
    noi_dung NVARCHAR(MAX),
    ngay_danh_gia DATETIME2 DEFAULT GETDATE(),
    CONSTRAINT FK_danh_gia_chuyen_xe FOREIGN KEY (ma_chuyen) REFERENCES dbo.chuyen_xe(ma_chuyen)
);
GO
