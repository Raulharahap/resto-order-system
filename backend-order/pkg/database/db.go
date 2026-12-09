package database

import (
	"fmt"
	"log"

	"backend-order/internal/models"

	"golang.org/x/crypto/bcrypt"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

var DB *gorm.DB

func ConnectDB() {
	// Koneksi PostgreSQL resto_order_db
	dsn := "host=localhost user=postgres password=root dbname=resto_order_db port=5432 sslmode=disable TimeZone=Asia/Jakarta"

	database, err := gorm.Open(postgres.Open(dsn), &gorm.Config{})
	if err != nil {
		log.Fatal("Gagal terhubung ke database: ", err)
	}

	fmt.Println("✅ Berhasil terhubung ke database PostgreSQL (resto_order_db)!")

	// AutoMigrate seluruh tabel
	err = database.AutoMigrate(
		&models.Menu{},
		&models.Order{},
		&models.OrderItem{},
		&models.WaiterCall{},
		&models.Voucher{},
		&models.OrderReview{},
		&models.User{},
	)
	if err != nil {
		log.Println("Peringatan saat AutoMigrate:", err)
	} else {
		fmt.Println("✅ Semua Tabel (Menu, Order, OrderItem, WaiterCall, Voucher, OrderReview, User) berhasil di-migrate!")
	}

	// Seed Voucher Default jika belum
	var voucherCount int64
	database.Model(&models.Voucher{}).Count(&voucherCount)
	if voucherCount == 0 {
		defaultVouchers := []models.Voucher{
			{
				Kode:        "GACOANHEMAT",
				Judul:       "Diskon 15% Spesial Gacoan",
				Tipe:        "percent",
				Nilai:       15,
				MinBelanja:  30000,
				MaxPotongan: 15000,
				IsActive:    true,
			},
			{
				Kode:        "DISKON5RB",
				Judul:       "Potongan Rp 5.000",
				Tipe:        "nominal",
				Nilai:       5000,
				MinBelanja:  25000,
				MaxPotongan: 5000,
				IsActive:    true,
			},
		}
		database.Create(&defaultVouchers)
		fmt.Println("✅ Default Vouchers (GACOANHEMAT, DISKON5RB) berhasil di-seed!")
	}

	// Seed Akun Staf Default jika tabel users masih kosong
	var userCount int64
	database.Model(&models.User{}).Count(&userCount)
	if userCount == 0 {
		hashPin := func(pin string) string {
			b, _ := bcrypt.GenerateFromPassword([]byte(pin), bcrypt.DefaultCost)
			return string(b)
		}
		defaultUsers := []models.User{
			{
				Nama:     "Owner Resto",
				Username: "owner",
				PinHash:  hashPin("1234"),
				Role:     "owner",
				IsActive: true,
			},
			{
				Nama:     "Kasir Depan",
				Username: "kasir",
				PinHash:  hashPin("1111"),
				Role:     "kasir",
				IsActive: true,
			},
			{
				Nama:     "Kepala Koki",
				Username: "dapur",
				PinHash:  hashPin("2222"),
				Role:     "dapur",
				IsActive: true,
			},
		}
		database.Create(&defaultUsers)
		fmt.Println("✅ Default Staff (owner/1234, kasir/1111, dapur/2222) berhasil di-seed!")
	}

	DB = database
}
