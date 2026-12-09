package handlers

import (
	"fmt"
	"net/http"
	"time"

	"backend-order/internal/models"
	"backend-order/pkg/database"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// GetCashierOrders mengambil semua pesanan untuk meja kasir depan
func GetCashierOrders(c *gin.Context) {
	// Auto-expire pesanan belum lunas (Tunai / QRIS belum diverifikasi) lebih dari 2 jam & kembalikan stok
	cutoff := time.Now().Add(-2 * time.Hour)
	_ = database.DB.Transaction(func(tx *gorm.DB) error {
		var expiredOrders []models.Order
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("status_bayar IN ? AND status = ? AND created_at < ?", []string{"Menunggu Bayar", "Menunggu Verifikasi"}, "Menunggu", cutoff).
			Find(&expiredOrders).Error; err != nil {
			return err
		}

		for _, exp := range expiredOrders {
			if err := RestoreOrderStockTx(tx, exp.ID); err != nil {
				return err
			}
			exp.Status = "Dibatalkan"
			exp.StatusBayar = "Expired"
			if err := tx.Save(&exp).Error; err != nil {
				return err
			}
		}
		return nil
	})

	var orders []models.Order

	// Ambil pesanan yang aktif atau baru saja selesai, preloaded dengan items & menu
	if err := database.DB.Preload("Items.Menu").
		Order("created_at desc").
		Limit(50).
		Find(&orders).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data pesanan kasir"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": orders})
}

// PayCashReq payload untuk pembayaran tunai di kasir
type PayCashReq struct {
	UangDiterima int `json:"uang_diterima"`
}

// PayCashOrder memproses pembayaran tunai, menghitung kembalian, dan mengirim pesanan ke koki
func PayCashOrder(c *gin.Context) {
	id := c.Param("id")
	var req PayCashReq
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format data salah"})
		return
	}

	var order models.Order
	if err := database.DB.Preload("Items.Menu").First(&order, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Pesanan tidak ditemukan"})
		return
	}

	if req.UangDiterima < order.TotalHarga {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": fmt.Sprintf("Uang pembayaran kurang! Total tagihan: Rp %d, Uang diterima: Rp %d", order.TotalHarga, req.UangDiterima),
		})
		return
	}

	kembalian := req.UangDiterima - order.TotalHarga

	order.UangDiterima = req.UangDiterima
	order.Kembalian = kembalian
	order.StatusBayar = "Lunas"

	// Jika pesanan masih berstatus "Menunggu", naikkan langsung jadi "Dimasak" agar koki KDS langsung memasak
	if order.Status == "Menunggu" {
		order.Status = "Dimasak"
	}

	if err := database.DB.Save(&order).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memproses pembayaran di database"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message":   "Pembayaran tunai berhasil! Tiket langsung diteruskan ke koki dapur.",
		"data":      order,
		"kembalian": kembalian,
	})
}

// VerifyQRISOrder memverifikasi pembayaran QRIS oleh kasir dan meneruskan tiket ke dapur
func VerifyQRISOrder(c *gin.Context) {
	id := c.Param("id")
	var order models.Order
	if err := database.DB.Preload("Items.Menu").First(&order, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Pesanan tidak ditemukan"})
		return
	}

	if order.Status == "Dibatalkan" || order.StatusBayar == "Dibatalkan" || order.StatusBayar == "Expired" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Pesanan yang sudah dibatalkan/expired tidak dapat diverifikasi"})
		return
	}

	order.UangDiterima = order.TotalHarga
	order.Kembalian = 0
	order.StatusBayar = "Lunas"
	if order.Status == "Menunggu" {
		order.Status = "Dimasak"
	}

	if err := database.DB.Save(&order).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memverifikasi pembayaran QRIS"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Pembayaran QRIS terverifikasi lunas! Pesanan langsung dikirim ke dapur.",
		"data":    order,
	})
}

// SubmitPaymentProof menyimpan URL screenshot bukti bayar QRIS dari HP pelanggan
func SubmitPaymentProof(c *gin.Context) {
	id := c.Param("id")
	var req struct {
		BuktiBayar string `json:"bukti_bayar"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || req.BuktiBayar == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "URL bukti pembayaran tidak valid"})
		return
	}

	var order models.Order
	if err := database.DB.First(&order, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Pesanan tidak ditemukan"})
		return
	}

	order.BuktiBayar = req.BuktiBayar
	if err := database.DB.Save(&order).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan bukti pembayaran"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Bukti transfer QRIS berhasil dikirim ke kasir!",
		"data":    order,
	})
}

