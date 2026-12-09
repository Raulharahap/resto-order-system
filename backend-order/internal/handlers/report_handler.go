package handlers

import (
	"net/http"
	"time"

	"backend-order/internal/models"
	"backend-order/pkg/database"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type BestSellerItem struct {
	MenuID    uint   `json:"menu_id"`
	NamaMenu  string `json:"nama_menu"`
	Kategori  string `json:"kategori"`
	TotalQty  int    `json:"total_qty"`
	TotalUang int    `json:"total_uang"`
}

func parseDateRange(c *gin.Context) (*time.Time, *time.Time) {
	var startPtr, endPtr *time.Time
	loc := time.Local

	if rawStart := c.Query("start_date"); rawStart != "" {
		if t, err := time.ParseInLocation("2006-01-02", rawStart, loc); err == nil {
			startPtr = &t
		}
	}
	if rawEnd := c.Query("end_date"); rawEnd != "" {
		if t, err := time.ParseInLocation("2006-01-02", rawEnd, loc); err == nil {
			nextDay := t.AddDate(0, 0, 1)
			endPtr = &nextDay
		}
	}
	return startPtr, endPtr
}

func applyDateFilter(q *gorm.DB, column string, start, end *time.Time) *gorm.DB {
	if start != nil {
		q = q.Where(column+" >= ?", *start)
	}
	if end != nil {
		q = q.Where(column+" < ?", *end)
	}
	return q
}

// GetSalesReport menghasilkan ringkasan omset valid (hanya Lunas & tidak Dibatalkan/Expired)
func GetSalesReport(c *gin.Context) {
	start, end := parseDateRange(c)

	var totalPesanan int64
	var pesananSelesai int64
	var pesananAktif int64
	var pesananBatal int64
	var totalOmset int64

	// Total pesanan valid (tidak dibatalkan)
	applyDateFilter(
		database.DB.Model(&models.Order{}).Where("status != ? AND status_bayar NOT IN ?", "Dibatalkan", []string{"Dibatalkan", "Expired"}),
		"created_at", start, end,
	).Count(&totalPesanan)

	// Pesanan selesai dan sudah lunas
	applyDateFilter(
		database.DB.Model(&models.Order{}).Where("status = ? AND status_bayar = ?", "Selesai", "Lunas"),
		"created_at", start, end,
	).Count(&pesananSelesai)

	// Pesanan aktif di dapur/kasir (tidak termasuk Selesai atau Dibatalkan)
	applyDateFilter(
		database.DB.Model(&models.Order{}).Where("status IN ?", []string{"Menunggu", "Dimasak", "Siap"}),
		"created_at", start, end,
	).Count(&pesananAktif)

	// Pesanan dibatalkan / expired (untuk transparansi audit tanpa masuk ke omset)
	applyDateFilter(
		database.DB.Model(&models.Order{}).Where("status = ? OR status_bayar IN ?", "Dibatalkan", []string{"Dibatalkan", "Expired"}),
		"created_at", start, end,
	).Count(&pesananBatal)

	// Total omset HANYA dari pesanan yang Lunas dan tidak Dibatalkan/Expired
	omsetQ := applyDateFilter(
		database.DB.Model(&models.Order{}).Where("status_bayar = ? AND status != ?", "Lunas", "Dibatalkan"),
		"created_at", start, end,
	)
	_ = omsetQ.Select("COALESCE(SUM(total_harga), 0)").Row().Scan(&totalOmset)

	// Top 5 Menu Terlaris HANYA dari pesanan yang Lunas dan tidak Dibatalkan/Expired
	var bestSellers []BestSellerItem
	bestQ := database.DB.Table("order_items").
		Select("order_items.menu_id, COALESCE(menus.nama, CONCAT('Menu #', order_items.menu_id)) as nama_menu, COALESCE(menus.kategori, 'Menu') as kategori, SUM(order_items.qty) as total_qty, SUM(order_items.qty * order_items.harga_satuan) as total_uang").
		Joins("INNER JOIN orders ON orders.id = order_items.order_id").
		Joins("LEFT JOIN menus ON menus.id = order_items.menu_id").
		Where("orders.status_bayar = ? AND orders.status != ?", "Lunas", "Dibatalkan")
	bestQ = applyDateFilter(bestQ, "orders.created_at", start, end)
	bestQ.Group("order_items.menu_id, menus.nama, menus.kategori").
		Order("total_qty DESC").
		Limit(5).
		Scan(&bestSellers)

	// Statistik metode pembayaran (hanya Lunas dan tidak Dibatalkan)
	type PaymentStat struct {
		MetodeBayar string `json:"metode_bayar"`
		Total       int64  `json:"total"`
		JumlahUang  int64  `json:"jumlah_uang"`
	}
	var paymentStats []PaymentStat
	payQ := database.DB.Table("orders").
		Select("metode_bayar, COUNT(*) as total, COALESCE(SUM(total_harga), 0) as jumlah_uang").
		Where("status_bayar = ? AND status != ?", "Lunas", "Dibatalkan")
	payQ = applyDateFilter(payQ, "created_at", start, end)
	payQ.Group("metode_bayar").Scan(&paymentStats)

	c.JSON(http.StatusOK, gin.H{
		"data": gin.H{
			"total_omset":     totalOmset,
			"total_pesanan":   totalPesanan,
			"pesanan_selesai": pesananSelesai,
			"pesanan_aktif":   pesananAktif,
			"pesanan_batal":   pesananBatal,
			"best_sellers":    bestSellers,
			"metode_bayar":    paymentStats,
		},
	})
}

// GetOrderHistory mengambil riwayat pesanan yang sudah selesai dan lunas
func GetOrderHistory(c *gin.Context) {
	start, end := parseDateRange(c)
	var orders []models.Order

	q := database.DB.
		Preload("Items").
		Preload("Items.Menu").
		Where("status = ? AND status_bayar = ?", "Selesai", "Lunas")
	q = applyDateFilter(q, "created_at", start, end)

	if err := q.Order("created_at DESC").Limit(200).Find(&orders).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil riwayat pesanan"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": orders})
}
