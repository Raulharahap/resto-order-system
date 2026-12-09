package models

import "time"

// User merepresentasikan akun staf restoran (Owner, Kasir, Dapur)
type User struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	Nama      string    `gorm:"type:varchar(100);not null" json:"nama"`
	Username  string    `gorm:"type:varchar(50);uniqueIndex;not null" json:"username"`
	PinHash   string    `gorm:"type:varchar(255);not null" json:"-"`
	Role      string    `gorm:"type:varchar(20);not null;default:'kasir'" json:"role"` // "owner", "kasir", "dapur"
	IsActive  bool      `gorm:"default:true" json:"is_active"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}
