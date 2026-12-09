package main

import (
	"os"
	"time"

	"backend-order/internal/handlers"
	"backend-order/internal/middleware"
	"backend-order/pkg/database"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
)

func main() {
	// 1. Jalankan koneksi database & seeding
	database.ConnectDB()

	// Pastikan folder uploads tersedia untuk upload gambar
	_ = os.MkdirAll("./uploads", os.ModePerm)

	// 2. Inisialisasi router Gin
	r := gin.Default()
	_ = r.SetTrustedProxies(nil)

	r.Use(cors.New(cors.Config{
		AllowOrigins:     []string{"http://localhost:5173"},
		AllowMethods:     []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Accept", "Authorization"},
		ExposeHeaders:    []string{"Content-Length"},
		AllowCredentials: true,
		MaxAge:           12 * time.Hour,
	}))

	// Static folder untuk menyajikan gambar yang di-upload
	r.Static("/uploads", "./uploads")

	// ========================================================
	// ROUTE PUBLIK (Pelanggan Meja & Login Staf)
	// ========================================================
	r.GET("/ping", func(c *gin.Context) {
		c.JSON(200, gin.H{
			"message": "Server backend jalan dan siap melayani!",
		})
	})

	r.POST("/auth/login", handlers.Login)

	// Publik Pelanggan
	r.GET("/menus", handlers.GetMenus)
	r.POST("/upload", handlers.UploadImage)
	r.POST("/orders", handlers.CreateOrder)
	r.GET("/orders/:id", handlers.GetOrderByID)
	r.POST("/orders/:id/payment-proof", handlers.SubmitPaymentProof)
	r.POST("/orders/:id/review", handlers.CreateOrderReview)
	r.GET("/orders/:id/review", handlers.GetOrderReview)
	r.POST("/vouchers/apply", handlers.ApplyVoucher)
	r.POST("/waiter-calls", handlers.CreateWaiterCall)

	// ========================================================
	// ROUTE TERPROTEKSI JWT & ROLE-BASED ACCESS CONTROL (RBAC)
	// ========================================================
	r.GET("/auth/me", middleware.AuthRequired("owner", "kasir", "dapur"), handlers.GetMe)

	// Akses KDS Dapur (Owner, Kasir, Dapur)
	kdsGroup := r.Group("/")
	kdsGroup.Use(middleware.AuthRequired("owner", "kasir", "dapur"))
	{
		kdsGroup.GET("/orders", handlers.GetActiveOrders)
		kdsGroup.PATCH("/orders/:id/status", handlers.UpdateOrderStatus)
		kdsGroup.PATCH("/order-items/:id/toggle", handlers.ToggleOrderItemDone)
		kdsGroup.GET("/waiter-calls", handlers.GetActiveWaiterCalls)
		kdsGroup.PATCH("/waiter-calls/:id/done", handlers.CompleteWaiterCall)
	}

	// Akses Kasir POS (Owner, Kasir)
	kasirGroup := r.Group("/")
	kasirGroup.Use(middleware.AuthRequired("owner", "kasir"))
	{
		kasirGroup.GET("/orders/cashier", handlers.GetCashierOrders)
		kasirGroup.POST("/orders/:id/pay-cash", handlers.PayCashOrder)
		kasirGroup.POST("/orders/:id/verify-qris", handlers.VerifyQRISOrder)
		kasirGroup.PATCH("/orders/:id/cancel", handlers.CancelOrder)
	}

	// Akses Manajemen & Owner (Khusus Owner)
	ownerGroup := r.Group("/")
	ownerGroup.Use(middleware.AuthRequired("owner"))
	{
		ownerGroup.POST("/menus", handlers.CreateMenu)
		ownerGroup.PUT("/menus/:id", handlers.UpdateMenu)
		ownerGroup.DELETE("/menus/:id", handlers.DeleteMenu)

		ownerGroup.GET("/vouchers", handlers.GetVouchers)
		ownerGroup.POST("/vouchers", handlers.CreateVoucher)
		ownerGroup.DELETE("/vouchers/:id", handlers.DeleteVoucher)

		ownerGroup.GET("/reports/summary", handlers.GetSalesReport)
		ownerGroup.GET("/orders/history", handlers.GetOrderHistory)
		ownerGroup.GET("/reviews", handlers.GetReviewsSummary)

		ownerGroup.GET("/users", handlers.GetUsers)
		ownerGroup.POST("/users", handlers.CreateUser)
		ownerGroup.PUT("/users/:id", handlers.UpdateUser)
		ownerGroup.DELETE("/users/:id", handlers.DeleteUser)
	}

	// 4. Nyalakan server
	r.Run(":8080")
}
