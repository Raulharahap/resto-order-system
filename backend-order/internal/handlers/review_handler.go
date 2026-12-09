package handlers

import (
	"errors"
	"net/http"
	"strings"

	"backend-order/internal/models"
	"backend-order/pkg/database"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// CreateOrderReview menyimpan rating bintang (1-5) dan ulasan pelanggan untuk pesanan selesai
func CreateOrderReview(c *gin.Context) {
	orderID := c.Param("id")
	var req struct {
		Rating   int    `json:"rating"`
		Komentar string `json:"komentar"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format ulasan tidak valid"})
		return
	}

	if req.Rating < 1 || req.Rating > 5 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Rating harus antara 1 sampai 5 bintang"})
		return
	}

	var order models.Order
	if err := database.DB.First(&order, orderID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Pesanan tidak ditemukan"})
		return
	}

	if order.Status != "Selesai" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Ulasan hanya dapat dikirim setelah pesanan selesai disajikan"})
		return
	}

	var existing models.OrderReview
	if err := database.DB.Where("order_id = ?", order.ID).First(&existing).Error; err == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Anda sudah memberikan ulasan untuk pesanan ini"})
		return
	}

	review := models.OrderReview{
		OrderID:       order.ID,
		NamaPelanggan: order.NamaPelanggan,
		Meja:          order.Meja,
		Rating:        req.Rating,
		Komentar:      strings.TrimSpace(req.Komentar),
	}

	if err := database.DB.Create(&review).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan ulasan pelanggan"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"message": "Terima kasih atas ulasan dan penilaian Anda!",
		"data":    review,
	})
}

// GetOrderReview mengambil ulasan untuk satu order jika sudah ada
func GetOrderReview(c *gin.Context) {
	orderID := c.Param("id")
	var review models.OrderReview
	if err := database.DB.Where("order_id = ?", orderID).First(&review).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusOK, gin.H{"data": nil})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat ulasan pesanan"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": review})
}

// GetReviewsSummary mengambil statistik rating & daftar ulasan pelanggan terbaru untuk laporan admin
func GetReviewsSummary(c *gin.Context) {
	var reviews []models.OrderReview
	if err := database.DB.Order("created_at desc").Limit(50).Find(&reviews).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memuat daftar ulasan"})
		return
	}

	var stats struct {
		TotalReviews int64   `json:"total_reviews"`
		AvgRating    float64 `json:"avg_rating"`
	}
	database.DB.Model(&models.OrderReview{}).
		Select("COUNT(*) as total_reviews, COALESCE(ROUND(AVG(rating)::numeric, 1), 0) as avg_rating").
		Scan(&stats)

	c.JSON(http.StatusOK, gin.H{
		"data": gin.H{
			"total_reviews": stats.TotalReviews,
			"avg_rating":    stats.AvgRating,
			"reviews":       reviews,
		},
	})
}
