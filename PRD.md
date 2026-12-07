# Product Requirements Document (PRD)
## Platform Self-Order QR Meja, POS Kasir & Kitchen Display System (KDS)

**Versi Dokumen:** 1.0  
**Tanggal:** 7 Desember 2026  
**Lokasi Proyek:** `pesan-makanan/` (`backend-order/` & `frontend-order/`)  
**Status Proyek Saat Ini:** **MVP Operasional v1.0 (Single-Outlet / Siap Uji Alur End-to-End)**

---

## 1. Ringkasan Eksekutif & Visi Produk

Proyek ini adalah sistem pemesanan makanan mandiri (*Self-Order Dine-In*) berbasis QR Code meja yang terintegrasi langsung dengan **Kasir POS**, **Layar Dapur (KDS)**, **Manajemen Menu & Stok**, **Voucher Promo**, dan **Laporan Penjualan**.

Secara teknis, proyek berada pada tahap **MVP v1.0 yang sudah berjalan utuh secara lokal** (React + Vite di frontend, Go + Gin + GORM di backend, dan PostgreSQL di database). Fokus pengembangan ke depan adalah mengubah proyek dari **prototipe ber-branding satu resto ("Gacoan Teuku Umar")** menjadi **produk komersial universal (*white-label* / SaaS)** yang aman, bebas bug kalkulasi, siap dipasang di jaringan lokal resto maupun cloud, dan mudah dijual ke berbagai pemilik usaha F&B.

---

## 2. Audit Kondisi Proyek Saat Ini (As-Is State)

### 2.1 Arsitektur & Tech Stack
* **Frontend (`frontend-order/`):** React 19, Vite 8, Tailwind CSS, Lucide Icons, state persistence berbasis `localStorage` & query URL (`/?meja=XX` vs `/admin`).
* **Backend (`backend-order/`):** Go 1.27, Gin Web Framework, GORM ORM, penyimpanan gambar lokal di `./uploads`.
* **Database:** PostgreSQL (`resto_order_db`) dengan 5 tabel aktif: `menus`, `orders`, `order_items`, `waiter_calls`, dan `vouchers`.

### 2.2 Fitur yang Sudah Selesai & Berfungsi
1. **Alur Pelanggan (`/?meja=XX`):**
   * `WelcomeScreen.jsx`: Deteksi nomor meja dari URL, input wajib nama pemesan, pilih jumlah tamu.
   * `MenuScreen.jsx`: Daftar menu live dari database, pencarian, filter kategori, pilihan level pedas, keranjang belanja persisten per meja, serta banner status pesanan aktif untuk kembali ke tracking saat menambah pesanan.
   * `CheckoutScreen.jsx`: Ringkasan pesanan, tambah add-on cepat, validasi voucher promo (`POST /vouchers/apply`), catatan meja, rincian PB1 10% + biaya layanan Rp 1.000, pilihan bayar **QRIS** atau **Tunai di Kasir**.
   * `TrackingScreen.jsx`: Live tracking status pesanan (polling tiap 5 detik), tombol panggil pelayan interaktif (`POST /waiter-calls`), struk digital siap cetak, notifikasi jika pesanan dibatalkan/expired.
2. **Alur Staf & Operasional (`/admin`):**
   * `AdminLogin.jsx`: Gerbang login PIN staf (sementara PIN client-side `1234` / `0000`).
   * `AdminDashboard.jsx` (KDS): Antrean pesanan real-time (polling 4 detik), filter status & stasiun (`Mie`, `Dimsum`, `Minuman`), checklist item matang, alarm suara pesanan baru & panggilan pelayan, cetak tiket dapur thermal, serta **penguncian tiket jika pesanan tunai belum dibayar**.
   * `AdminCashier.jsx` (POS): Daftar tagihan tunai & riwayat bayar, kalkulator kembalian + tombol uang cepat, validasi bayar tunai (`POST /orders/:id/pay-cash`) yang otomatis membuka kunci dapur, pembatalan order (`PATCH /orders/:id/cancel`), auto-expire 2 jam untuk pesanan tunai yang tidak dibayar, cetak struk kasir.
   * `AdminMenuManagement.jsx`: CRUD menu lengkap, upload & edit foto menu, pengaturan stok dan status habis (*Sold Out*).
   * `AdminVouchers.jsx`: CRUD kupon diskon persen/nominal dengan minimal belanja & batas potongan.
   * `AdminTableQR.jsx`: Preview & cetak massal standee QR Code meja lengkap dengan info Wi-Fi.
   * `AdminReports.jsx`: Ringkasan omset, total pesanan, AOV, Top 5 Best Seller, dan riwayat pesanan selesai.

---

## 3. Temuan Teknis & Celah Menuju Produk Komersial (Gap Analysis)

Berdasarkan pembacaan kode saat ini, berikut daftar isu nyata yang perlu dibereskan sebelum sistem dipakai di restoran sungguhan atau dijual:

| Prioritas | Kategori | Temuan pada Kode Saat Ini | Dampak Bisnis / Teknis |
| :--- | :--- | :--- | :--- |
| **P0 (Kritis)** | **Bug Akurasi Laporan** | `GetSalesReport` di `report_handler.go` menjumlahkan `total_harga`, `best_sellers`, dan `metode_bayar` dari **semua order**, termasuk yang `Dibatalkan` / `Expired`. Selain itu `AdminReports.jsx` menginisialisasi `metodeBayar` dengan `{}` padahal API mengirim array. | Angka omset dan laporan penjualan menjadi tidak akurat jika ada pesanan batal/fiktif. |
| **P0 (Kritis)** | **Bug Pesan Error Voucher** | Fungsi `formatRupiah(val int)` di `voucher_handler.go` memakai `string(rune(val))`, bukan konversi angka (`strconv.Itoa`). | Pesan minimal belanja pada error voucher menampilkan karakter acak/rusak. |
| **P0 (Kritis)** | **Integritas Harga & Stok** | `CreateOrder` di `order_handler.go` langsung mempercayai `TotalHarga` dan `HargaSatuan` dari payload frontend, belum memvalidasi stok menu, dan belum mengurangi stok otomatis saat order dibuat/dibayar. | Rawan manipulasi harga lewat request API dan stok menu di katalog tidak otomatis berkurang saat terjual. |
| **P0 (Kritis)** | **Simulasi QRIS Otomatis Lunas** | Pesanan metode `QRIS` di `CreateOrder` langsung berstatus `"Lunas"` tanpa proses pembayaran atau verifikasi. | Pelanggan bisa langsung kirim pesanan QRIS ke dapur tanpa benar-benar membayar. |
| **P1 (Tinggi)** | **Keamanan Auth Admin** | `AdminLogin.jsx` memakai PIN hardcoded di browser (`1234` / `0000`) dan endpoint backend (`/menus`, `/reports`, `/orders/cashier`, `/vouchers`) belum dilindungi token JWT/middleware. | Siapa pun yang mengakses API atau inspect source frontend bisa memanggil endpoint admin secara langsung. |
| **P1 (Tinggi)** | **Hardcoded Localhost & ENV** | URL backend (`http://localhost:8080` di `upload_handler.go`), CORS (`http://localhost:5173` di `main.go`), dan DSN PostgreSQL (`db.go`) masih hardcoded di kode. | Tidak bisa langsung diakses dari HP pelanggan melalui jaringan Wi-Fi LAN resto atau saat deploy ke server/VPS. |
| **P1 (Tinggi)** | **White-Label / Branding** | Nama resto ("Gacoan", "Outlet Teuku Umar", alamat Denpasar, NPWP, kategori stasiun KDS) masih hardcoded di banyak komponen frontend. | Sulit dijual ke klien restoran/kafe lain karena harus mengedit puluhan file kode satu per satu. |
| **P2 (Sedang)** | **Data Upselling & Fallback** | `CheckoutScreen.jsx` masih memiliki array `defaultDummyItems` dan tombol add-on yang hardcode `menu_id: 3` serta harga statis. | Jika menu ID #3 dihapus/diubah harganya di admin, item add-on di checkout jadi tidak sinkron. |

---

## 4. Target Pengguna & Hak Akses (Role-Based Access Control)

Untuk tahap selanjutnya, akses sistem dibagi menjadi 4 peran utama:

1. **Pelanggan Meja (Customer - Tanpa Login):** Scan QR meja, lihat menu, pakai voucher, pesan & bayar, pantau status dapur, panggil pelayan, beri rating setelah selesai.
2. **Kasir (Cashier):** Melihat antrean pembayaran tunai/QRIS, validasi uang masuk, cetak struk kasir, batalkan pesanan fiktif, tutup/reset meja.
3. **Koki / Barista (Kitchen Staff):** Melihat KDS sesuai stasiun dapur, centang item selesai diracik, ubah status (`Dimasak` -> `Siap`), selesaikan panggilan pelayan.
4. **Owner / Manajer Outlet:** Mengelola profil resto (white-label), staf & PIN/password, master meja, menu & stok, voucher promo, dan laporan keuangan bersih + ekspor CSV/Excel.

---

## 5. Roadmap Pengembangan & Spesifikasi Fitur ke Depan

### Fase 1: Stabilisasi Core & Perbaikan Bug (Prioritas Minggu 1)
Tujuan: Memastikan sistem 100% akurat secara hitungan uang, stok, dan siap dites di HP lewat Wi-Fi lokal (LAN).

1. **Perbaikan Laporan Penjualan (`report_handler.go` & `AdminReports.jsx`):**
   * Hanya hitung omset dari order yang berstatus `status_bayar = 'Lunas'` dan `status != 'Dibatalkan'`.
   * Tambahkan filter rentang tanggal (*Hari Ini, 7 Hari, Bulan Ini, Custom*) dan tombol **Export CSV/Excel** untuk pembukuan pemilik resto.
2. **Perbaikan Voucher & Kalkulasi Server-Side:**
   * Perbaiki helper `formatRupiah` di `voucher_handler.go` agar menampilkan nominal Rupiah yang benar.
   * Hitung ulang `subtotal`, validasi kode `voucher` di backend, hitung pajak & biaya layanan di `CreateOrder` agar harga tidak bisa dimanipulasi dari frontend.
3. **Manajemen Stok Otomatis & Transaksional:**
   * Saat order dibuat (`CreateOrder`), cek ketersediaan stok dalam database transaction; kurangi stok secara atomik; otomatis set `is_sold_out = true` jika stok menyentuh `0`.
   * Jika pesanan dibatalkan kasir atau expired (`CancelOrder` / auto-expire), kembalikan stok menu otomatis.
4. **Konfigurasi Environment (`.env`) & Dynamic Host Upload:**
   * Pindahkan konfigurasi DB, port server, CORS origins, dan base URL upload ke environment variables (`.env`) agar backend bisa diakses lewat IP lokal Wi-Fi (misal `http://192.168.1.10:8080`) maupun domain produksi.
5. **Upselling Dinamis dari Database:**
   * Ganti tombol add-on hardcoded di `CheckoutScreen.jsx` dengan mengambil 2–4 menu kategori `Dimsum` / `Minuman` / `Snack` yang stoknya masih tersedia dari API `/menus`.

---

### Fase 2: White-Label Universal & Keamanan Operasional (Prioritas Minggu 2–3)
Tujuan: Menjadikan web siap dijual ke berbagai merek restoran/kafe tanpa perlu ubah kode (*plug-and-play*).

1. **Pengaturan Toko / White-Label (`store_settings`):**
   * Halaman baru di Admin: **Pengaturan Resto** untuk mengubah:
     * Nama Brand & Nama Cabang
     * Logo Resto & Warna Tema Utama
     * Alamat, Kontak, Teks Footer Struk
     * Persentase Pajak (PB1/PPN) & Biaya Layanan
     * Nama Wi-Fi & Password (otomatis terhubung ke `AdminTableQR.jsx`)
     * Waktu Auto-Expire pesanan tunai (default 120 menit)
2. **Autentikasi Backend & Manajemen Staf (`users` + JWT Middleware):**
   * Ganti login hardcoded `1234` dengan endpoint `POST /auth/login` yang mengembalikan JWT token berisi role (`owner`, `kasir`, `dapur`).
   * Lindungi seluruh route admin (`/menus` CUD, `/vouchers` CUD, `/reports/*`, `/orders/cashier`, `/orders/:id/pay-cash`, `/orders/:id/status`) dengan middleware JWT & pengecekan role.
3. **Manajemen Master Meja (`restaurant_tables`):**
   * Admin dapat menambah/edit daftar meja (misal: `Meja 01` - `Meja 30`, `VIP 1`, `Outdoor 2`), area (*Indoor AC / Outdoor*), serta status meja (*Kosong / Terisi*).
   * Standee QR di `AdminTableQR.jsx` otomatis membaca daftar dari tabel ini.
4. **Pembayaran QRIS Nyata / Verifikasi Kasir:**
   * **Opsi A (Payment Gateway):** Integrasi **Midtrans Snap / Xendit** dengan endpoint webhook `POST /payments/webhook` sehingga QRIS benar-benar memverifikasi dana masuk sebelum KDS terbuka.
   * **Opsi B (QRIS Statis Resto + Konfirmasi Kasir):** Jika UMKM memakai QRIS statis milik toko sendiri, status awal QRIS adalah `"Menunggu Verifikasi"`, dan kasir tinggal klik konfirmasi mutasi masuk di `AdminCashier.jsx` (atau upload bukti transfer oleh pelanggan).

---

### Fase 3: Scale-Up SaaS, Real-Time & Retensi Pelanggan (Prioritas Minggu 4+)
Tujuan: Meningkatkan nilai jual produk untuk level franchise / banyak cabang.

1. **Real-Time WebSocket / Server-Sent Events (SSE):**
   * Ganti polling HTTP tiap 4–5 detik di KDS, Kasir, dan Tracking Pelanggan dengan WebSocket/SSE agar notifikasi masuk dalam hitungan milidetik dan beban server jauh lebih ringan.
2. **Sistem Review & Rating Bintang Pelanggan:**
   * Setelah pesanan berstatus `"Selesai"`, pelanggan dapat memberi rating 1–5 bintang + ulasan singkat di `TrackingScreen.jsx`, lalu owner memantau kepuasan pelanggan di `AdminReports.jsx`.
3. **Varian & Topping Menu (`menu_variants`):**
   * Mendukung variasi menu universal di luar level pedas (misal: *Ukuran Regular/Large*, *Es Sedikit/Normal*, *Extra Keju/Telur*).
4. **Dukungan Multi-Tenant / Multi-Outlet (`outlets`):**
   * Satu platform SaaS dapat melayani banyak restoran atau banyak cabang dengan isolasi data per `outlet_id` (paket langganan bulanan).

---

## 6. Usulan Penambahan Struktur Database (Tahap Berikutnya)

Mengikuti pola model GORM yang sudah ada di `backend-order/internal/models/`:

1. `store_setting.go` (`StoreSetting`): `nama_resto`, `nama_cabang`, `logo_url`, `warna_utama`, `alamat`, `pajak_persen`, `biaya_layanan`, `wifi_ssid`, `wifi_password`, `auto_expire_menit`.
2. `user.go` (`User`): `id`, `nama`, `username`, `pin_hash` / `password_hash`, `role` (`owner`, `kasir`, `dapur`), `is_active`.
3. `table.go` (`RestaurantTable`): `id`, `kode_meja`, `nama_tampilan`, `area`, `kapasitas`, `is_active`.
4. `review.go` (`OrderReview`): `id`, `order_id`, `rating`, `komentar`, `created_at`.

---

## 7. Rekomendasi Nama Repo & Penamaan Produk Universal

Karena proyek akan dibuat universal (bukan khusus satu merek), disarankan menempatkan `backend-order/` dan `frontend-order/` dalam **satu monorepo** di root `pesan-makanan/` dengan penamaan netral yang mudah dipasarkan, misalnya:
* **`dineflow-pos`** / **`DineFlow`** (Self-Order QR & Kitchen POS)
* **`mejaorder-saas`** / **`MejaOrder`** (Fokus QR Meja Indonesia)
* **`restoflow-qr`** / **`RestoFlow`** (Alur order ke dapur & kasir)

---

## 8. Kriteria Keberhasilan (Definition of Done) untuk Rilis Siap Pakai (v1.1)

Proyek dinyatakan siap dipakai langsung di outlet pertama apabila:
* [ ] Laporan omset & best seller mengecualikan order batal/expired.
* [ ] Stok menu otomatis berkurang saat dipesan dan kembali saat dibatalkan.
* [ ] Server dapat diakses melalui IP Wi-Fi lokal (HP pelanggan <-> Laptop Kasir) tanpa error CORS/URL gambar `localhost`.
* [ ] Nama restoran, pajak, alamat, dan info Wi-Fi dapat diubah langsung dari menu Pengaturan Admin (tanpa ubah kode).
* [ ] Login admin tervalidasi di backend menggunakan token (JWT) dengan pemisahan hak akses Kasir, Dapur, dan Owner.
