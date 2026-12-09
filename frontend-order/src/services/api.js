const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080';

const TOKEN_KEY = 'resto_admin_token';
const USER_KEY = 'resto_admin_user';

export const authStorage = {
  getToken: () => localStorage.getItem(TOKEN_KEY) || '',
  getUser: () => {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  setSession: (token, user) => {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    localStorage.setItem('resto_admin_logged_in', 'true');
  },
  clearSession: () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem('resto_admin_logged_in');
    localStorage.removeItem('resto_admin_screen');
  },
};

async function adminFetch(path, options = {}) {
  const token = authStorage.getToken();
  const headers = {
    ...(options.headers || {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    authStorage.clearSession();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('resto-auth-expired'));
    }
  }

  return response;
}

async function parseError(response, fallbackMsg) {
  const err = await response.json().catch(() => ({}));
  throw new Error(err.error || fallbackMsg);
}

export const apiService = {
  // --- AUTH & MANAJEMEN STAF (JWT + RBAC) ---
  login: async (username, pin) => {
    const response = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, pin }),
    });
    if (!response.ok) await parseError(response, 'Username atau PIN salah');
    const data = await response.json();
    if (data.token && data.user) {
      authStorage.setSession(data.token, data.user);
    }
    return data;
  },

  getMe: async () => {
    const response = await adminFetch('/auth/me');
    if (!response.ok) await parseError(response, 'Sesi tidak valid');
    return await response.json();
  },

  getUsers: async () => {
    const response = await adminFetch('/users');
    if (!response.ok) await parseError(response, 'Gagal mengambil daftar akun staf');
    return await response.json();
  },

  createUser: async (userData) => {
    const response = await adminFetch('/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData),
    });
    if (!response.ok) await parseError(response, 'Gagal menambah akun staf');
    return await response.json();
  },

  updateUser: async (id, userData) => {
    const response = await adminFetch(`/users/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData),
    });
    if (!response.ok) await parseError(response, 'Gagal memperbarui akun staf');
    return await response.json();
  },

  deleteUser: async (id) => {
    const response = await adminFetch(`/users/${id}`, { method: 'DELETE' });
    if (!response.ok) await parseError(response, 'Gagal menghapus akun staf');
    return await response.json();
  },

  // --- MENU MANAGEMENT ---
  getMenus: async () => {
    const response = await fetch(`${BASE_URL}/menus`);
    if (!response.ok) throw new Error('Gagal mengambil data menu');
    return await response.json();
  },

  createMenu: async (menuData) => {
    const response = await adminFetch('/menus', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(menuData),
    });
    if (!response.ok) await parseError(response, 'Gagal menambahkan menu');
    return await response.json();
  },

  updateMenu: async (id, menuData) => {
    const response = await adminFetch(`/menus/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(menuData),
    });
    if (!response.ok) await parseError(response, 'Gagal memperbarui menu');
    return await response.json();
  },

  deleteMenu: async (id) => {
    const response = await adminFetch(`/menus/${id}`, { method: 'DELETE' });
    if (!response.ok) await parseError(response, 'Gagal menghapus menu');
    return await response.json();
  },

  // Upload file foto (dipakai oleh admin menu maupun pelanggan bukti bayar QRIS)
  uploadImage: async (file) => {
    const formData = new FormData();
    formData.append('image', file);

    const response = await fetch(`${BASE_URL}/upload`, {
      method: 'POST',
      body: formData,
    });
    if (!response.ok) await parseError(response, 'Gagal mengupload gambar');
    const resData = await response.json();
    const finalUrl = resData.url || (resData.data && resData.data.url) || '';
    return {
      ...resData,
      url: finalUrl,
      data: { url: finalUrl, ...(resData.data || {}) },
    };
  },

  // --- ORDER & KITCHEN DISPLAY SYSTEM (KDS) ---
  createOrder: async (orderData) => {
    const response = await fetch(`${BASE_URL}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orderData),
    });
    if (!response.ok) await parseError(response, 'Gagal mengirim pesanan');
    return await response.json();
  },

  getActiveOrders: async () => {
    const response = await adminFetch('/orders');
    if (!response.ok) await parseError(response, 'Gagal mengambil antrean pesanan dapur');
    return await response.json();
  },

  getOrderById: async (orderId) => {
    const response = await fetch(`${BASE_URL}/orders/${orderId}`);
    if (!response.ok) await parseError(response, 'Gagal mengambil data status pesanan');
    return await response.json();
  },

  updateOrderStatus: async (orderId, status) => {
    const response = await adminFetch(`/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (!response.ok) await parseError(response, 'Gagal memperbarui status pesanan');
    return await response.json();
  },

  cancelOrder: async (orderId) => {
    const response = await adminFetch(`/orders/${orderId}/cancel`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
    });
    if (!response.ok) await parseError(response, 'Gagal membatalkan pesanan');
    return await response.json();
  },

  toggleOrderItemDone: async (itemId) => {
    const response = await adminFetch(`/order-items/${itemId}/toggle`, {
      method: 'PATCH',
    });
    if (!response.ok) await parseError(response, 'Gagal memperbarui status item');
    return await response.json();
  },

  // --- LAPORAN & ANALITIK PENJUALAN ---
  getSalesReport: async (params = {}) => {
    const query = new URLSearchParams();
    if (params.startDate) query.set('start_date', params.startDate);
    if (params.endDate) query.set('end_date', params.endDate);
    const qs = query.toString() ? `?${query.toString()}` : '';
    const response = await adminFetch(`/reports/summary${qs}`);
    if (!response.ok) await parseError(response, 'Gagal memuat laporan penjualan');
    return await response.json();
  },

  getOrderHistory: async (params = {}) => {
    const query = new URLSearchParams();
    if (params.startDate) query.set('start_date', params.startDate);
    if (params.endDate) query.set('end_date', params.endDate);
    const qs = query.toString() ? `?${query.toString()}` : '';
    const response = await adminFetch(`/orders/history${qs}`);
    if (!response.ok) await parseError(response, 'Gagal memuat riwayat pesanan');
    return await response.json();
  },

  // --- PANGGILAN PELAYAN (WAITER CALL BELL) ---
  createWaiterCall: async (callData) => {
    const response = await fetch(`${BASE_URL}/waiter-calls`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(callData),
    });
    if (!response.ok) await parseError(response, 'Gagal memanggil pelayan');
    return await response.json();
  },

  getActiveWaiterCalls: async () => {
    const response = await adminFetch('/waiter-calls');
    if (!response.ok) await parseError(response, 'Gagal mengambil panggilan pelayan');
    return await response.json();
  },

  completeWaiterCall: async (id) => {
    const response = await adminFetch(`/waiter-calls/${id}/done`, {
      method: 'PATCH',
    });
    if (!response.ok) await parseError(response, 'Gagal menyelesaikan panggilan pelayan');
    return await response.json();
  },

  // --- KUPON & VOUCHER PROMO ---
  getVouchers: async () => {
    const response = await adminFetch('/vouchers');
    if (!response.ok) await parseError(response, 'Gagal mengambil daftar voucher');
    return await response.json();
  },

  createVoucher: async (voucherData) => {
    const response = await adminFetch('/vouchers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(voucherData),
    });
    if (!response.ok) await parseError(response, 'Gagal menambahkan voucher');
    return await response.json();
  },

  deleteVoucher: async (id) => {
    const response = await adminFetch(`/vouchers/${id}`, { method: 'DELETE' });
    if (!response.ok) await parseError(response, 'Gagal menghapus voucher');
    return await response.json();
  },

  applyVoucher: async (payload) => {
    const response = await fetch(`${BASE_URL}/vouchers/apply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) await parseError(response, 'Kode promo tidak valid');
    return await response.json();
  },

  // --- KASIR & VALIDASI PEMBAYARAN TUNAI & QRIS ---
  getCashierOrders: async () => {
    const response = await adminFetch('/orders/cashier');
    if (!response.ok) await parseError(response, 'Gagal mengambil data pesanan kasir');
    return await response.json();
  },

  payCashOrder: async (orderId, uangDiterima) => {
    const response = await adminFetch(`/orders/${orderId}/pay-cash`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uang_diterima: uangDiterima }),
    });
    if (!response.ok) await parseError(response, 'Gagal memproses pembayaran kasir');
    return await response.json();
  },

  verifyQrisOrder: async (orderId) => {
    const response = await adminFetch(`/orders/${orderId}/verify-qris`, {
      method: 'POST',
    });
    if (!response.ok) await parseError(response, 'Gagal memverifikasi pembayaran QRIS');
    return await response.json();
  },

  submitPaymentProof: async (orderId, buktiBayarUrl) => {
    const response = await fetch(`${BASE_URL}/orders/${orderId}/payment-proof`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bukti_bayar: buktiBayarUrl }),
    });
    if (!response.ok) await parseError(response, 'Gagal mengirim bukti pembayaran QRIS');
    return await response.json();
  },

  // --- RATING BINTANG & ULASAN PELANGGAN ---
  submitOrderReview: async (orderId, reviewData) => {
    const response = await fetch(`${BASE_URL}/orders/${orderId}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(reviewData),
    });
    if (!response.ok) await parseError(response, 'Gagal mengirim ulasan');
    return await response.json();
  },

  getOrderReview: async (orderId) => {
    const response = await fetch(`${BASE_URL}/orders/${orderId}/review`);
    if (!response.ok) throw new Error('Gagal mengambil ulasan pesanan');
    return await response.json();
  },

  getReviewsSummary: async () => {
    const response = await adminFetch('/reviews');
    if (!response.ok) await parseError(response, 'Gagal memuat ringkasan ulasan pelanggan');
    return await response.json();
  },
};
