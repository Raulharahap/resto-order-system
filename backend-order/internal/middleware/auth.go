package middleware

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"net/http"
	"os"
	"strings"
	"time"

	"backend-order/internal/models"

	"github.com/gin-gonic/gin"
)

type JWTClaims struct {
	UserID   uint   `json:"user_id"`
	Username string `json:"username"`
	Nama     string `json:"nama"`
	Role     string `json:"role"`
	Exp      int64  `json:"exp"`
}

func getJWTSecret() []byte {
	secret := os.Getenv("JWT_SECRET")
	if secret == "" {
		secret = "resto-saas-dev-jwt-secret-key-2026"
	}
	return []byte(secret)
}

func base64URLEncode(data []byte) string {
	return base64.RawURLEncoding.EncodeToString(data)
}

func base64URLDecode(str string) ([]byte, error) {
	return base64.RawURLEncoding.DecodeString(str)
}

// GenerateJWT membuat token HS256 standar dengan masa berlaku 24 jam
func GenerateJWT(user models.User) (string, error) {
	headerJSON, _ := json.Marshal(map[string]string{
		"alg": "HS256",
		"typ": "JWT",
	})

	claims := JWTClaims{
		UserID:   user.ID,
		Username: user.Username,
		Nama:     user.Nama,
		Role:     user.Role,
		Exp:      time.Now().Add(24 * time.Hour).Unix(),
	}
	claimsJSON, err := json.Marshal(claims)
	if err != nil {
		return "", err
	}

	signingInput := base64URLEncode(headerJSON) + "." + base64URLEncode(claimsJSON)
	mac := hmac.New(sha256.New, getJWTSecret())
	mac.Write([]byte(signingInput))
	signature := base64URLEncode(mac.Sum(nil))

	return signingInput + "." + signature, nil
}

// ParseJWT memverifikasi signature HMAC-SHA256 dan masa berlaku token
func ParseJWT(tokenStr string) (*JWTClaims, error) {
	parts := strings.Split(tokenStr, ".")
	if len(parts) != 3 {
		return nil, errors.New("format token tidak valid")
	}

	signingInput := parts[0] + "." + parts[1]
	mac := hmac.New(sha256.New, getJWTSecret())
	mac.Write([]byte(signingInput))
	expectedSig := base64URLEncode(mac.Sum(nil))

	if !hmac.Equal([]byte(parts[2]), []byte(expectedSig)) {
		return nil, errors.New("tanda tangan token tidak valid")
	}

	claimsBytes, err := base64URLDecode(parts[1])
	if err != nil {
		return nil, errors.New("payload token rusak")
	}

	var claims JWTClaims
	if err := json.Unmarshal(claimsBytes, &claims); err != nil {
		return nil, errors.New("isi token tidak valid")
	}

	if time.Now().Unix() > claims.Exp {
		return nil, errors.New("sesi login telah berakhir, silakan login ulang")
	}

	return &claims, nil
}

// AuthRequired memvalidasi Bearer JWT token dan memeriksa role yang diizinkan
func AuthRequired(allowedRoles ...string) gin.HandlerFunc {
	return func(c *gin.Context) {
		authHeader := c.GetHeader("Authorization")
		if authHeader == "" || !strings.HasPrefix(strings.ToLower(authHeader), "bearer ") {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": "Akses ditolak. Silakan login sebagai staf terlebih dahulu.",
			})
			return
		}

		tokenStr := strings.TrimSpace(authHeader[7:])
		claims, err := ParseJWT(tokenStr)
		if err != nil {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"error": err.Error(),
			})
			return
		}

		if len(allowedRoles) > 0 {
			allowed := false
			for _, r := range allowedRoles {
				if strings.EqualFold(claims.Role, r) {
					allowed = true
					break
				}
			}
			if !allowed {
				c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
					"error": "Anda tidak memiliki izin akses untuk fitur ini (role: " + claims.Role + ").",
				})
				return
			}
		}

		c.Set("user_id", claims.UserID)
		c.Set("user_username", claims.Username)
		c.Set("user_nama", claims.Nama)
		c.Set("user_role", claims.Role)
		c.Next()
	}
}
