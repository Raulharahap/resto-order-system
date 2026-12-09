package handlers

import (
	"errors"
	"fmt"
	"net/http"
	"strings"

	"backend-order/internal/models"
	"backend-order/pkg/database"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type validationError struct {
	msg string
}

func (e *validationError) Error() string {
	return e.msg
}

// RestoreOrderStockTx mengembalikan stok menu untuk seluruh item pada pesanan yang dibatalkan/expired
func RestoreOrderStockTx(tx *gorm.DB, orderID uint) error {
	var items []models.OrderItem
	if err := tx.Where("order_id = ?", orderID).Find(&items).Error; err != nil {
		return err
	}

	for _, item := range items {
		var menu models.Menu
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&menu, item.MenuID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				continue
			}
			return err
		}
		menu.Stok += item.Qty
		if menu.Stok > 0 {
			menu.IsSoldOut = false
		}
		if err := tx.Save(&menu).Error; err != nil {
			return err
		}
	}
	return nil
}

// Struktur data JSON yang akan diterima dari React saat Checkout
type OrderRequestPayload struct {
	NomorAntrean  string `json:"nomor_antrean"`
	NamaPelanggan string `json:"nama_pelanggan"`
	Meja          string `json:"meja"`
	JumlahTamu    int    `json:"jumlah_tamu"`
	CatatanMeja   string `json:"catatan_meja"`
	MetodeBayar   string `json:"metode_bayar"`
	TotalHarga    int    `json:"total_harga"`
	KodeVoucher   string `json:"kode_voucher"`
	Diskon        int    `json:"diskon"`
	Items         []struct {
		MenuID      uint   `json:"menu_id"`
		Qty         int    `json:"qty"`
		HargaSatuan int    `json:"harga_satuan"`
		LevelPedas  int    `json:"level_pedas"`
		Catatan     string `json:"catatan"`
	} `json:"items"`
}

// CreateOrder berfungsi menerima pesanan dari HP Pelanggan, menghitung ulang harga & diskon di backend,
// memvalidasi stok secara transaksional, dan otomatis mengurangi stok menu.
func CreateOrder(c *gin.Context) {
	var payload OrderRequestPayload

	if err := c.ShouldBindJSON(&payload); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Data pesanan tidak lengkap atau salah format"})
		return
	}

	if len(payload.Items) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Keranjang pesanan masih kosong"})
		return
	}

	namaPelanggan := strings.TrimSpace(payload.NamaPelanggan)
	if namaPelanggan == "" {
		namaPelanggan = "Tamu Meja"
	}

	statusBayar := "Menunggu Verifikasi"
	if strings.Contains(strings.ToLower(payload.MetodeBayar), "tunai") || strings.Contains(strings.ToLower(payload.MetodeBayar), "cash") {
		statusBayar = "Menunggu Bayar"
	}

	var newOrder models.Order

	err := database.DB.Transaction(func(tx *gorm.DB) error {
		subtotal := 0
		orderItems := make([]models.OrderItem, 0, len(payload.Items))

		for _, item := range payload.Items {
			if item.Qty <= 0 {
				return &validationError{msg: "Jumlah item pesanan harus lebih dari 0"}
			}

			var menu models.Menu
			if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&menu, item.MenuID).Error; err != nil {
				if errors.Is(err, gorm.ErrRecordNotFound) {
					return &validationError{msg: fmt.Sprintf("Menu #%d tidak ditemukan di katalog", item.MenuID)}
				}
				return err
			}

			if menu.IsSoldOut || menu.Stok <= 0 {
				return &validationError{msg: fmt.Sprintf("Maaf, stok %s sedang habis (Sold Out)", menu.Nama)}
			}

			if menu.Stok < item.Qty {
				return &validationError{msg: fmt.Sprintf("Stok %s tidak mencukupi (tersisa %d porsi)", menu.Nama, menu.Stok)}
			}

			// Kurangi stok secara atomik dan tandai Sold Out otomatis bila habis
			menu.Stok -= item.Qty
			if menu.Stok <= 0 {
				menu.Stok = 0
				menu.IsSoldOut = true
			}
			if err := tx.Save(&menu).Error; err != nil {
				return err
			}

			// Gunakan harga resmi dari database (anti-manipulasi harga dari client)
			subtotal += menu.Harga * item.Qty
			orderItems = append(orderItems, models.OrderItem{
				MenuID:      menu.ID,
				Qty:         item.Qty,
				HargaSatuan: menu.Harga,
				LevelPedas:  item.LevelPedas,
				Catatan:     item.Catatan,
			})
		}

		// Validasi ulang kode voucher dan nominal diskon di backend
		appliedKode := ""
		diskon := 0
		if strings.TrimSpace(payload.KodeVoucher) != "" {
			voucher, calcDiscount, err := CalculateVoucherDiscount(tx, payload.KodeVoucher, subtotal)
			if err != nil {
				return &validationError{msg: "Voucher tidak berlaku: " + err.Error()}
			}
			appliedKode = voucher.Kode
			diskon = calcDiscount
		}

		// Hitung ulang total akhir di server (PB1 10% + Biaya Layanan Rp 1.000)
		discountedSubtotal := subtotal - diskon
		if discountedSubtotal < 0 {
			discountedSubtotal = 0
		}
		tax := (discountedSubtotal*10 + 50) / 100
		const serviceFee = 1000
		totalHarga := discountedSubtotal + tax + serviceFee

		newOrder = models.Order{
			NomorAntrean:  payload.NomorAntrean,
			NamaPelanggan: namaPelanggan,
			Meja:          payload.Meja,
			JumlahTamu:    payload.JumlahTamu,
			CatatanMeja:   payload.CatatanMeja,
			MetodeBayar:   payload.MetodeBayar,
			TotalHarga:    totalHarga,
			KodeVoucher:   appliedKode,
			Diskon:        diskon,
			StatusBayar:   statusBayar,
			Status:        "Menunggu",
			Items:         orderItems,
		}

		if err := tx.Create(&newOrder).Error; err != nil {
			return err
		}

		return tx.Preload("Items.Menu").First(&newOrder, newOrder.ID).Error
	})

	if err != nil {
		var vErr *validationError
		if errors.As(err, &vErr) {
			c.JSON(http.StatusBadRequest, gin.H{"error": vErr.Error()})
			return
		}
		fmt.Println("Error simpan pesanan:", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan pesanan ke dapur"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"message":  "Pesanan berhasil masuk ke dapur!",
		"order_id": newOrder.ID,
		"data":     newOrder,
	})
}

// GetOrderByID mengambil detail 1 pesanan berdasarkan ID untuk halaman Tracking pelanggan
func GetOrderByID(c *gin.Context) {
	orderID := c.Param("id")

	var order models.Order
	if err := database.DB.Preload("Items").Preload("Items.Menu").First(&order, orderID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Pesanan tidak ditemukan"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": order})
}

// GetActiveOrders berfungsi untuk mengambil pesanan yang belum selesai (Untuk Layar KDS)
func GetActiveOrders(c *gin.Context) {
	var orders []models.Order

	err := database.DB.
		Preload("Items").
		Preload("Items.Menu").
		Where("status IN ?", []string{"Menunggu", "Dimasak", "Siap"}).
		Order("id ASC").
		Find(&orders).Error

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data pesanan"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": orders})
}

// UpdateOrderStatus berfungsi untuk koki menekan tombol "Mulai Masak" atau "Siap Saji"
func UpdateOrderStatus(c *gin.Context) {
	orderID := c.Param("id")

	var input struct {
		Status string `json:"status"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format status salah"})
		return
	}

	var order models.Order
	if err := database.DB.First(&order, orderID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Pesanan tidak ditemukan"})
		return
	}

	if (input.Status == "Dimasak" || input.Status == "Siap") && order.StatusBayar != "Lunas" {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Pembayaran belum diverifikasi lunas oleh kasir! Dapur tidak dapat memproses sebelum status Lunas.",
		})
		return
	}

	order.Status = input.Status
	database.DB.Save(&order)

	c.JSON(http.StatusOK, gin.H{
		"message": "Status pesanan berhasil diperbarui menjadi " + input.Status,
		"data":    order,
	})
}

// ToggleOrderItemDone mengubah status centang makanan di KDS dapur (misal mie sudah matang duluan)
func ToggleOrderItemDone(c *gin.Context) {
	itemID := c.Param("id")

	var item models.OrderItem
	if err := database.DB.First(&item, itemID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Item makanan tidak ditemukan"})
		return
	}

	item.IsDone = !item.IsDone
	database.DB.Save(&item)

	c.JSON(http.StatusOK, gin.H{
		"message": "Status item berhasil diperbarui",
		"data":    item,
	})
}

// CancelOrder membatalkan pesanan (oleh kasir) dan mengembalikan stok menu otomatis
func CancelOrder(c *gin.Context) {
	orderID := c.Param("id")
	var order models.Order

	err := database.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&order, orderID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return &validationError{msg: "NOT_FOUND"}
			}
			return err
		}

		if order.Status == "Dibatalkan" {
			return nil
		}

		if order.Status == "Selesai" {
			return &validationError{msg: "Pesanan yang sudah selesai tidak dapat dibatalkan"}
		}

		if err := RestoreOrderStockTx(tx, order.ID); err != nil {
			return err
		}

		order.Status = "Dibatalkan"
		order.StatusBayar = "Dibatalkan"
		return tx.Save(&order).Error
	})

	if err != nil {
		var vErr *validationError
		if errors.As(err, &vErr) {
			if vErr.msg == "NOT_FOUND" {
				c.JSON(http.StatusNotFound, gin.H{"error": "Pesanan tidak ditemukan"})
				return
			}
			c.JSON(http.StatusBadRequest, gin.H{"error": vErr.Error()})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membatalkan pesanan"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Pesanan berhasil dibatalkan dan stok menu telah dikembalikan",
		"data":    order,
	})
}
