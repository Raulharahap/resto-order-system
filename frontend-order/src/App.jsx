import { useState, useEffect } from 'react';
import { authStorage } from './services/api';
import WelcomeScreen from './pages/WelcomeScreen';
import MenuScreen from './pages/MenuScreen';
import CheckoutScreen from './pages/CheckoutScreen';
import TrackingScreen from './pages/TrackingScreen';

// --- IMPORT HALAMAN ADMIN & DAPUR ---
import AdminLogin from './pages/AdminLogin';
import AdminDashboard from './pages/AdminDashboard';
import AdminMenuManagement from './pages/AdminMenuManagement';
import AdminReports from './pages/AdminReports';
import AdminCashier from './pages/AdminCashier';
import AdminVouchers from './pages/AdminVouchers';
import AdminTableQR from './pages/AdminTableQR';
import AdminUsers from './pages/AdminUsers';

const SCREEN_ROLES = {
  'admin-dashboard': ['owner', 'kasir', 'dapur'],
  'admin-cashier': ['owner', 'kasir'],
  'admin-menu-management': ['owner'],
  'admin-vouchers': ['owner'],
  'admin-table-qr': ['owner'],
  'admin-reports': ['owner'],
  'admin-users': ['owner'],
};

function getDefaultScreenForRole(role) {
  if (role === 'kasir') return 'admin-cashier';
  return 'admin-dashboard';
}

function isScreenAllowed(screen, role) {
  const allowed = SCREEN_ROLES[screen];
  if (!allowed) return false;
  return allowed.includes(role);
}

export default function App() {
  // 1. DETEKSI APAKAH URL MENGARAH KE ADMIN ATAU PELANGGAN
  const isDirectAdminUrl = () => {
    if (typeof window === 'undefined') return false;
    const path = window.location.pathname.toLowerCase();
    const hash = window.location.hash.toLowerCase();
    const search = window.location.search.toLowerCase();
    return (
      path.startsWith('/admin') ||
      hash.startsWith('#/admin') ||
      hash.startsWith('#admin') ||
      search.includes('mode=admin')
    );
  };

  const isAdminRoute = isDirectAdminUrl();

  // ========================================================
  // JALUR 1: PORTAL ADMIN & KASIR & DAPUR (URL: /admin)
  // ========================================================
  const [adminScreen, setAdminScreen] = useState(() => {
    if (!isAdminRoute) return 'admin-login';
    const token = authStorage.getToken();
    const user = authStorage.getUser();
    if (!token || !user) return 'admin-login';

    const savedScreen = localStorage.getItem('resto_admin_screen') || getDefaultScreenForRole(user.role);
    return isScreenAllowed(savedScreen, user.role) ? savedScreen : getDefaultScreenForRole(user.role);
  });

  // Auto-logout jika backend mengembalikan 401 Unauthorized (token expired/invalid)
  useEffect(() => {
    if (!isAdminRoute) return;
    const handleExpired = () => {
      setAdminScreen('admin-login');
    };
    window.addEventListener('resto-auth-expired', handleExpired);
    return () => window.removeEventListener('resto-auth-expired', handleExpired);
  }, [isAdminRoute]);

  const handleAdminNavigate = (screen) => {
    if (screen === 'admin-login') {
      authStorage.clearSession();
      setAdminScreen('admin-login');
      return;
    }

    const user = authStorage.getUser();
    const role = user?.role || 'dapur';
    const targetScreen = isScreenAllowed(screen, role) ? screen : getDefaultScreenForRole(role);
    localStorage.setItem('resto_admin_screen', targetScreen);
    setAdminScreen(targetScreen);
  };

  const handleLoginSuccess = (loggedInUser) => {
    const startScreen = getDefaultScreenForRole(loggedInUser?.role);
    localStorage.setItem('resto_admin_screen', startScreen);
    setAdminScreen(startScreen);
  };

  // ========================================================
  // JALUR 2: PORTAL PELANGGAN / SCAN QR (URL: /?meja=18)
  // ========================================================
  const getInitialCustomerData = () => {
    if (typeof window === 'undefined') {
      return { meja: 'Meja 18', nama: '', tamu: null, orderId: null, screen: 'welcome' };
    }

    const searchParams = new URLSearchParams(window.location.search);
    const rawMeja = searchParams.get('meja') || searchParams.get('table') || '18';
    const formattedMeja = rawMeja.toLowerCase().startsWith('meja') ? rawMeja : `Meja ${rawMeja}`;

    const savedOrderId =
      localStorage.getItem(`resto_active_order_id_${formattedMeja}`) ||
      localStorage.getItem('resto_active_order_id') ||
      null;

    const savedNama = localStorage.getItem(`resto_nama_${formattedMeja}`) || '';
    const savedTamu = localStorage.getItem(`resto_tamu_${formattedMeja}`) || null;

    const viewParam = searchParams.get('view');
    const savedScreen = localStorage.getItem(`resto_customer_screen_${formattedMeja}`);

    let initialScreen = 'welcome';
    if (savedOrderId) {
      if (viewParam === 'menu' || savedScreen === 'menu') {
        initialScreen = 'menu';
      } else {
        initialScreen = 'tracking';
      }
    } else if (viewParam === 'menu' || savedScreen === 'menu') {
      initialScreen = 'menu';
    }

    return {
      meja: formattedMeja,
      nama: savedNama,
      tamu: savedTamu,
      orderId: savedOrderId ? Number(savedOrderId) : null,
      screen: initialScreen,
    };
  };

  const [customerInit] = useState(getInitialCustomerData);
  const [customerScreen, setCustomerScreen] = useState(customerInit.screen);

  const [orderData, setOrderData] = useState({
    meja: customerInit.meja,
    tamu: customerInit.tamu,
    nama: customerInit.nama,
  });

  const [cart, setCart] = useState(() => {
    try {
      const savedCart = localStorage.getItem(`resto_cart_${customerInit.meja}`);
      return savedCart ? JSON.parse(savedCart) : [];
    } catch {
      return [];
    }
  });

  const [latestOrder, setLatestOrder] = useState(() => {
    if (customerInit.orderId) {
      return {
        backendOrderId: customerInit.orderId,
        id: customerInit.orderId,
        meja: customerInit.meja,
        namaPelanggan: customerInit.nama,
      };
    }
    return null;
  });

  useEffect(() => {
    if (!isAdminRoute && orderData?.meja) {
      try {
        localStorage.setItem(`resto_cart_${orderData.meja}`, JSON.stringify(cart));
      } catch (err) {
        console.error('Gagal simpan cart:', err);
      }
    }
  }, [cart, orderData.meja, isAdminRoute]);

  const navigateCustomer = (screen) => {
    setCustomerScreen(screen);
    if (orderData?.meja) {
      localStorage.setItem(`resto_customer_screen_${orderData.meja}`, screen);
    }
    try {
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        const mejaNum = orderData.meja.replace(/[^0-9]/g, '') || '18';
        url.searchParams.set('meja', mejaNum);
        url.searchParams.set('view', screen);
        window.history.replaceState({}, '', url.toString());
      }
    } catch (e) {
      console.error('Gagal update URL:', e);
    }
  };

  const handleMulaiPesan = (selectedTamu, customerName) => {
    setOrderData((prev) => ({
      ...prev,
      tamu: selectedTamu,
      nama: customerName,
    }));

    if (orderData.meja) {
      localStorage.setItem(`resto_tamu_${orderData.meja}`, selectedTamu);
      localStorage.setItem(`resto_nama_${orderData.meja}`, customerName);
    }
    navigateCustomer('menu');
  };

  const handleOrderSuccess = (orderSummary) => {
    setLatestOrder(orderSummary);
    setCart([]);

    if (orderData.meja) {
      localStorage.removeItem(`resto_cart_${orderData.meja}`);
      const orderId = orderSummary.backendOrderId || orderSummary.id;
      if (orderId) {
        localStorage.setItem(`resto_active_order_id_${orderData.meja}`, String(orderId));
        localStorage.setItem('resto_active_order_id', String(orderId));
      }
      if (orderSummary.namaPelanggan) {
        localStorage.setItem(`resto_nama_${orderData.meja}`, orderSummary.namaPelanggan);
      }
    }
    navigateCustomer('tracking');
  };

  const handleResetOrder = () => {
    if (orderData.meja) {
      localStorage.removeItem(`resto_active_order_id_${orderData.meja}`);
      localStorage.removeItem(`resto_cart_${orderData.meja}`);
      localStorage.removeItem(`resto_customer_screen_${orderData.meja}`);
    }
    localStorage.removeItem('resto_active_order_id');
    setLatestOrder(null);
    setCart([]);
    navigateCustomer('welcome');
  };

  if (isAdminRoute) {
    return (
      <main className="min-h-screen bg-slate-100">
        {adminScreen === 'admin-login' && (
          <AdminLogin onLoginSuccess={handleLoginSuccess} />
        )}
        {adminScreen === 'admin-dashboard' && (
          <AdminDashboard onNavigate={handleAdminNavigate} />
        )}
        {adminScreen === 'admin-cashier' && (
          <AdminCashier onNavigate={handleAdminNavigate} />
        )}
        {adminScreen === 'admin-menu-management' && (
          <AdminMenuManagement onNavigate={handleAdminNavigate} />
        )}
        {adminScreen === 'admin-reports' && (
          <AdminReports onNavigate={handleAdminNavigate} />
        )}
        {adminScreen === 'admin-vouchers' && (
          <AdminVouchers onNavigate={handleAdminNavigate} />
        )}
        {adminScreen === 'admin-table-qr' && (
          <AdminTableQR onNavigate={handleAdminNavigate} />
        )}
        {adminScreen === 'admin-users' && (
          <AdminUsers onNavigate={handleAdminNavigate} />
        )}
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#fcfcfd]">
      {customerScreen === 'welcome' && (
        <WelcomeScreen
          meja={orderData.meja}
          defaultTamu={orderData.tamu}
          defaultNama={orderData.nama}
          onMulaiPesan={handleMulaiPesan}
        />
      )}

      {customerScreen === 'menu' && (
        <MenuScreen
          orderData={orderData}
          onBack={() => navigateCustomer('welcome')}
          onCheckout={() => navigateCustomer('checkout')}
          cart={cart}
          setCart={setCart}
          activeOrder={latestOrder}
          onBackToTracking={latestOrder ? () => navigateCustomer('tracking') : null}
        />
      )}

      {customerScreen === 'checkout' && (
        <CheckoutScreen
          orderData={orderData}
          cart={cart}
          setCart={setCart}
          onKembali={() => navigateCustomer('menu')}
          onOrderSuccess={handleOrderSuccess}
        />
      )}

      {customerScreen === 'tracking' && (
        <TrackingScreen
          orderData={orderData}
          latestOrder={latestOrder}
          onTambahPesanan={() => navigateCustomer('menu')}
          onResetOrder={handleResetOrder}
        />
      )}
    </main>
  );
}
