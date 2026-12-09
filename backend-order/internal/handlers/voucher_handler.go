package handlers

import (
	"errors"
	"fmt"
	"net/http"
	"strconv"
	"strings"

	"backend-order/internal/models"
	"backend-order/pkg/database"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// FormatRupiah memformat angka integer menjadi string ribuan Indonesia (contoh: 30000 -> "30.000")
func FormatRupiah(val int) string {
	negative := val < 0
	if negative {
		val = -val
	}
	s := strconv.Itoa(val)
	n := len(s)
	if n <= 3 {
		if negative {
			return "-" + s
		}
		return s
	}

	var parts []string
	for n > 3 {
		parts = append([]string{s[n-3 : n]}, parts...)
		n -= 3
	}
	parts = append([]string{s[:n]}, parts...)
	res := strings.Join(parts, ".")
	if negative {
		return "-" + res
	}
	return res
}

// CalculateVoucherDiscount memvalidasi voucher aktif dan menghitung nominal diskon secara konsisten
func CalculateVoucherDiscount(db *gorm.DB, kode string, subtotal int) (*models.Voucher, int, error) {
	cleanKode := strings.ToUpper(strings.TrimSpace(kode))
	if cleanKode == "" {
		return nil, 0, errors.New("Kode voucher tidak boleh kosong")
	}

	var voucher models.Voucher
	if err := db.Where("UPPER(kode) = ? AND is_active = ?", cleanKode, true).First(&voucher).Error; err != nil {
		return nil, 0, errors.New("Kode voucher tidak ditemukan atau sudah tidak aktif")
	}

	if subtotal < voucher.MinBelanja {
		return nil, 0, fmt.Errorf("Belum memenuhi minimal belanja Rp %s", FormatRupiah(voucher.MinBelanja))
	}

	var diskon int
	if voucher.Tipe == "percent" {
		diskon = (subtotal * voucher.Nilai) / 100
		if voucher.MaxPotongan > 0 && diskon > voucher.MaxPotongan {
			diskon = voucher.MaxPotongan
		}
	} else {
		diskon = voucher.Nilai
		if diskon > subtotal {
			diskon = subtotal
		}
	}

	return &voucher, diskon, nil
}

// GetVouchers mengambil semua kupon promo/diskon
func GetVouchers(c *gin.Context) {
	var vouchers []models.Voucher
	if err := database.DB.Order("id desc").Find(&vouchers).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil daftar voucher"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": vouchers})
}

// CreateVoucher membuat kupon promo baru
func CreateVoucher(c *gin.Context) {
	var voucher models.Voucher
	if err := c.ShouldBindJSON(&voucher); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format data voucher salah"})
		return
	}

	voucher.Kode = strings.ToUpper(strings.TrimSpace(voucher.Kode))
	if voucher.Kode == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Kode voucher tidak boleh kosong"})
		return
	}

	if voucher.Nilai <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Nilai diskon harus lebih besar dari 0"})
		return
	}

	if err := database.DB.Create(&voucher).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Kode voucher sudah ada atau database error"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"message": "Voucher berhasil ditambahkan!",
		"data":    voucher,
	})
}

// DeleteVoucher menghapus voucher
func DeleteVoucher(c *gin.Context) {
	id := c.Param("id")
	if err := database.DB.Delete(&models.Voucher{}, id).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus voucher"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Voucher berhasil dihapus!"})
}

// ApplyVoucherReq payload untuk validasi kode voucher
type ApplyVoucherReq struct {
	Kode     string `json:"kode"`
	Subtotal int    `json:"subtotal"`
}

// ApplyVoucher memvalidasi kode promo dan menghitung nominal potongan diskon
func ApplyVoucher(c *gin.Context) {
	var req ApplyVoucherReq
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format data salah"})
		return
	}

	voucher, diskon, err := CalculateVoucherDiscount(database.DB, req.Kode, req.Subtotal)
	if err != nil {
		statusCode := http.StatusBadRequest
		if strings.Contains(err.Error(), "tidak ditemukan") {
			statusCode = http.StatusNotFound
		}
		c.JSON(statusCode, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"valid":   true,
		"message": "Voucher berhasil digunakan!",
		"diskon":  diskon,
		"voucher": voucher,
	})
}
