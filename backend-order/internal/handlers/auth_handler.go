package handlers

import (
	"net/http"
	"strconv"
	"strings"

	"backend-order/internal/middleware"
	"backend-order/internal/models"
	"backend-order/pkg/database"

	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
)

func isValidRole(role string) bool {
	return role == "owner" || role == "kasir" || role == "dapur"
}

// Login memverifikasi username + PIN staf dan mengembalikan JWT token
func Login(c *gin.Context) {
	var req struct {
		Username string `json:"username"`
		Pin      string `json:"pin"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format login tidak valid"})
		return
	}

	username := strings.ToLower(strings.TrimSpace(req.Username))
	pin := strings.TrimSpace(req.Pin)

	if username == "" || pin == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Username dan PIN wajib diisi"})
		return
	}

	var user models.User
	if err := database.DB.Where("LOWER(username) = ?", username).First(&user).Error; err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Username atau PIN salah"})
		return
	}

	if !user.IsActive {
		c.JSON(http.StatusForbidden, gin.H{"error": "Akun staf ini sedang dinonaktifkan oleh Owner"})
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.PinHash), []byte(pin)); err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Username atau PIN salah"})
		return
	}

	token, err := middleware.GenerateJWT(user)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal membuat sesi login"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Login berhasil!",
		"token":   token,
		"user":    user,
	})
}

// GetMe mengembalikan profil staf yang sedang login berdasarkan JWT token
func GetMe(c *gin.Context) {
	userID, exists := c.Get("user_id")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Sesi tidak ditemukan"})
		return
	}

	var user models.User
	if err := database.DB.First(&user, userID).Error; err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Akun staf tidak ditemukan"})
		return
	}

	if !user.IsActive {
		c.JSON(http.StatusForbidden, gin.H{"error": "Akun staf dinonaktifkan"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"user": user})
}

// GetUsers mengambil seluruh daftar akun staf (khusus Owner)
func GetUsers(c *gin.Context) {
	var users []models.User
	if err := database.DB.Order("id asc").Find(&users).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil daftar staf"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": users})
}

// CreateUser menambahkan akun staf baru (khusus Owner)
func CreateUser(c *gin.Context) {
	var req struct {
		Nama     string `json:"nama"`
		Username string `json:"username"`
		Pin      string `json:"pin"`
		Role     string `json:"role"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format data staf tidak valid"})
		return
	}

	nama := strings.TrimSpace(req.Nama)
	username := strings.ToLower(strings.TrimSpace(req.Username))
	pin := strings.TrimSpace(req.Pin)
	role := strings.ToLower(strings.TrimSpace(req.Role))

	if nama == "" || username == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Nama dan username wajib diisi"})
		return
	}
	if len(pin) < 4 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "PIN minimal 4 karakter"})
		return
	}
	if !isValidRole(role) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Role harus salah satu dari: owner, kasir, dapur"})
		return
	}

	hashBytes, err := bcrypt.GenerateFromPassword([]byte(pin), bcrypt.DefaultCost)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengenkripsi PIN"})
		return
	}

	user := models.User{
		Nama:     nama,
		Username: username,
		PinHash:  string(hashBytes),
		Role:     role,
		IsActive: true,
	}

	if err := database.DB.Create(&user).Error; err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Username sudah digunakan, pilih username lain"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"message": "Akun staf berhasil dibuat!",
		"data":    user,
	})
}

// UpdateUser memperbarui nama, role, status aktif, atau mereset PIN staf (khusus Owner)
func UpdateUser(c *gin.Context) {
	idParam := c.Param("id")
	var user models.User
	if err := database.DB.First(&user, idParam).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Akun staf tidak ditemukan"})
		return
	}

	var req struct {
		Nama     *string `json:"nama"`
		Role     *string `json:"role"`
		IsActive *bool   `json:"is_active"`
		Pin      *string `json:"pin"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format data update salah"})
		return
	}

	if req.Nama != nil && strings.TrimSpace(*req.Nama) != "" {
		user.Nama = strings.TrimSpace(*req.Nama)
	}
	if req.Role != nil {
		cleanRole := strings.ToLower(strings.TrimSpace(*req.Role))
		if !isValidRole(cleanRole) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Role tidak valid"})
			return
		}
		user.Role = cleanRole
	}
	if req.IsActive != nil {
		// Cegah owner menonaktifkan akunnya sendiri saat sedang login
		currentIDVal, _ := c.Get("user_id")
		if currentID, ok := currentIDVal.(uint); ok && currentID == user.ID && !*req.IsActive {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Tidak dapat menonaktifkan akun Anda sendiri yang sedang aktif"})
			return
		}
		user.IsActive = *req.IsActive
	}
	if req.Pin != nil && strings.TrimSpace(*req.Pin) != "" {
		cleanPin := strings.TrimSpace(*req.Pin)
		if len(cleanPin) < 4 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "PIN baru minimal 4 karakter"})
			return
		}
		hashBytes, err := bcrypt.GenerateFromPassword([]byte(cleanPin), bcrypt.DefaultCost)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengenkripsi PIN baru"})
			return
		}
		user.PinHash = string(hashBytes)
	}

	if err := database.DB.Save(&user).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal memperbarui akun staf"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Akun staf berhasil diperbarui!",
		"data":    user,
	})
}

// DeleteUser menghapus akun staf (khusus Owner, tidak bisa hapus diri sendiri)
func DeleteUser(c *gin.Context) {
	idParam := c.Param("id")
	targetID, err := strconv.ParseUint(idParam, 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID staf tidak valid"})
		return
	}

	currentIDVal, _ := c.Get("user_id")
	if currentID, ok := currentIDVal.(uint); ok && uint(targetID) == currentID {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Tidak dapat menghapus akun Anda sendiri yang sedang login"})
		return
	}

	if err := database.DB.Delete(&models.User{}, targetID).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus akun staf"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Akun staf berhasil dihapus!"})
}
