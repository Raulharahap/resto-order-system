package models

import "time"

// OrderReview merepresentasikan rating bintang dan ulasan pelanggan setelah pesanan selesai
type OrderReview struct {
	ID            uint      `gorm:"primaryKey" json:"id"`
	OrderID       uint      `gorm:"uniqueIndex;not null" json:"order_id"`
	NamaPelanggan string    `gorm:"type:varchar(100)" json:"nama_pelanggan"`
	Meja          string    `gorm:"type:varchar(20)" json:"meja"`
	Rating        int       `gorm:"not null" json:"rating"` // 1 - 5 bintang
	Komentar      string    `gorm:"type:text" json:"komentar"`
	CreatedAt     time.Time `json:"created_at"`
}
