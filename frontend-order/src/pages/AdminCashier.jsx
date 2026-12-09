import { useState, useEffect } from 'react';
import { apiService } from '../services/api';
import AdminLayout from '../components/admin/AdminLayout';
import {
    AdminSearchInput,
    AdminTabGroup,
    AdminRefreshButton,
    AdminModal,
    AdminLoadingState,
    AdminEmptyState,
    AdminPrimaryButton,
    AdminSecondaryButton,
} from '../components/admin/AdminUi';
import {
    Printer, CreditCard, DollarSign, User, X, Receipt, QrCode, CheckCircle2, Eye
} from 'lucide-react';

export default function AdminCashier({ onNavigate }) {
    const [orders, setOrders] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [filterTab, setFilterTab] = useState('menunggu'); // 'menunggu', 'lunas', 'semua', 'dibatalkan'

    const [activePayOrder, setActivePayOrder] = useState(null);
    const [cashReceived, setCashReceived] = useState('');
    const [isProcessing, setIsProcessing] = useState(false);
    const [receiptOrder, setReceiptOrder] = useState(null);
    const [previewProofOrder, setPreviewProofOrder] = useState(null);

    const fetchCashierOrders = async (showSpinner = false) => {
        if (showSpinner) setIsRefreshing(true);
        try {
            const res = await apiService.getCashierOrders();
            setOrders(res.data || []);
        } catch (err) {
            console.error("Gagal memuat pesanan kasir:", err);
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    };

    useEffect(() => {
        let active = true;
        const load = async () => {
            try {
                const res = await apiService.getCashierOrders();
                if (active) setOrders(res.data || []);
            } catch (err) {
                console.error("Gagal memuat pesanan kasir:", err);
            } finally {
                if (active) setIsLoading(false);
            }
        };
        load();
        const interval = setInterval(() => fetchCashierOrders(false), 5000);
        return () => {
            active = false;
            clearInterval(interval);
        };
    }, []);

    const handleConfirmPayment = async (e) => {
        e.preventDefault();
        if (!activePayOrder) return;

        const nominal = parseInt(cashReceived, 10) || 0;
        if (nominal < activePayOrder.total_harga) {
            alert(`Uang diterima (Rp ${nominal.toLocaleString('id-ID')}) kurang dari total tagihan (Rp ${activePayOrder.total_harga.toLocaleString('id-ID')})!`);
            return;
        }

        setIsProcessing(true);
        try {
            const res = await apiService.payCashOrder(activePayOrder.id, nominal);
            const updatedOrder = res.data || {
                ...activePayOrder,
                status_bayar: 'Lunas',
                uang_diterima: nominal,
                kembalian: nominal - activePayOrder.total_harga
            };

            setReceiptOrder(updatedOrder);
            setActivePayOrder(null);
            setCashReceived('');
            await fetchCashierOrders(true);
        } catch (err) {
            alert(`Gagal memproses pembayaran: ${err.message}`);
        } finally {
            setIsProcessing(false);
        }
    };

    const handleVerifyQris = async (order) => {
        const info = order.nama_pelanggan ? `${order.meja} (${order.nama_pelanggan})` : order.meja;
        if (!window.confirm(`Konfirmasi pembayaran QRIS sebesar Rp ${(order.total_harga || 0).toLocaleString('id-ID')} untuk ${info} sudah masuk ke rekening/QRIS toko?`)) {
            return;
        }
        setIsProcessing(true);
        try {
            const res = await apiService.verifyQrisOrder(order.id);
            const updatedOrder = res.data || { ...order, status_bayar: 'Lunas', uang_diterima: order.total_harga, kembalian: 0 };
            setReceiptOrder(updatedOrder);
            await fetchCashierOrders(true);
        } catch (err) {
            alert(`Gagal verifikasi QRIS: ${err.message}`);
        } finally {
            setIsProcessing(false);
        }
    };

    const handleCancelOrder = async (orderId, meja, nama) => {
        const info = nama ? `${meja} (${nama})` : meja;
        if (!window.confirm(`Yakin ingin membatalkan pesanan untuk ${info}? Antrean akan dibatalkan.`)) {
            return;
        }
        try {
            await apiService.cancelOrder(orderId);
            await fetchCashierOrders(true);
        } catch (err) {
            alert(`Gagal membatalkan pesanan: ${err.message}`);
        }
    };

    const filteredOrders = orders.filter((order) => {
        const matchesSearch = !searchQuery.trim() ||
            (order.nomor_antrean && order.nomor_antrean.toLowerCase().includes(searchQuery.toLowerCase())) ||
            (order.nama_pelanggan && order.nama_pelanggan.toLowerCase().includes(searchQuery.toLowerCase())) ||
            (order.meja && order.meja.toLowerCase().includes(searchQuery.toLowerCase())) ||
            String(order.id).includes(searchQuery);

        if (!matchesSearch) return false;

        const isCancelled = order.status === 'Dibatalkan' || order.status_bayar === 'Dibatalkan' || order.status_bayar === 'Expired';
        const isLunas = order.status_bayar === 'Lunas';
        const isPendingPayment = !isCancelled && !isLunas;

        if (filterTab === 'menunggu') return isPendingPayment;
        if (filterTab === 'lunas') return isLunas && !isCancelled;
        if (filterTab === 'dibatalkan') return isCancelled;
        return !isCancelled;
    });

    const pendingCashCount = orders.filter(o => {
        const isCancelled = o.status === 'Dibatalkan' || o.status_bayar === 'Dibatalkan' || o.status_bayar === 'Expired';
        return !isCancelled && o.status_bayar !== 'Lunas';
    }).length;

    const cancelledCount = orders.filter(o => o.status === 'Dibatalkan' || o.status_bayar === 'Dibatalkan' || o.status_bayar === 'Expired').length;

    const currentNominal = parseInt(cashReceived, 10) || 0;
    const currentChange = activePayOrder ? currentNominal - activePayOrder.total_harga : 0;

    const filterTabs = [
        {
            id: 'menunggu',
            label: `Butuh Bayar / Verifikasi (${pendingCashCount})`,
            activeClassName: 'bg-[#b81d24] text-white shadow-sm',
        },
        { id: 'lunas', label: 'Sudah Lunas' },
        { id: 'semua', label: 'Semua Transaksi Aktif' },
        ...(cancelledCount > 0
            ? [{
                id: 'dibatalkan',
                label: `Batal / Expired (${cancelledCount})`,
                activeClassName: 'bg-red-100 text-red-800 shadow-sm',
                inactiveClassName: 'text-slate-400 hover:text-red-700',
            }]
            : []),
    ];

    const subHeaderContent = (
        <>
            <AdminSearchInput
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Cari nomor meja, nama pelanggan, antrean (#B-42), atau order ID..."
            />
            <AdminTabGroup
                tabs={filterTabs}
                activeTab={filterTab}
                onChange={setFilterTab}
            />
        </>
    );

    return (
        <AdminLayout
            activeScreen="admin-cashier"
            onNavigate={onNavigate}
            title="Kasir & Validasi Pembayaran"
            subtitle="Outlet Teuku Umar • Terima Pembayaran Tunai & Validasi Transaksi Tamu"
            badgeText="POS SYSTEM"
            badgeTone="emerald"
            headerActions={
                <AdminRefreshButton
                    onClick={() => fetchCashierOrders(true)}
                    isLoading={isRefreshing}
                    label="Sinkronkan"
                    title="Refresh Data Kasir"
                />
            }
            subHeader={subHeaderContent}
            sidebarStatusTitle="Kasir POS Aktif"
            sidebarStatusText={`${pendingCashCount} Antrean Butuh Bayar`}
            sidebarStatusTone={pendingCashCount > 0 ? 'amber' : 'emerald'}
        >
            {isLoading && <AdminLoadingState message="Memuat data pesanan kasir dari server Golang..." />}

            {!isLoading && filteredOrders.length === 0 && (
                <AdminEmptyState
                    icon={CreditCard}
                    title="Tidak Ada Transaksi"
                    description={`Belum ada transaksi yang sesuai dengan tab filter "${filterTab}".`}
                />
            )}

            {!isLoading && filteredOrders.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredOrders.map((order) => {
                        const isCancelled = order.status === 'Dibatalkan' || order.status_bayar === 'Dibatalkan' || order.status_bayar === 'Expired';
                        const isQrisPending = !isCancelled && order.status_bayar === 'Menunggu Verifikasi';
                        const isPending = !isCancelled && order.status_bayar !== 'Lunas';

                        return (
                            <div
                                key={order.id}
                                className={`bg-white rounded-2xl border shadow-sm overflow-hidden flex flex-col justify-between transition ${
                                    isQrisPending
                                        ? 'border-blue-300 ring-2 ring-blue-100'
                                        : isPending
                                            ? 'border-orange-300 ring-2 ring-orange-100'
                                            : 'border-slate-200'
                                }`}
                            >
                                <div>
                                    {/* Header Card */}
                                    <div className={`p-4 border-b flex justify-between items-center ${
                                        isQrisPending
                                            ? 'bg-blue-50/80 border-blue-100 text-blue-900'
                                            : isPending
                                                ? 'bg-orange-50/80 border-orange-100 text-orange-900'
                                                : isCancelled
                                                    ? 'bg-red-50/60 border-red-100 text-red-900'
                                                    : 'bg-slate-50 border-slate-100 text-slate-700'
                                    }`}>
                                        <div>
                                            <span className="font-black text-base">{order.nomor_antrean || `#B-${order.id}`}</span>
                                            <span className="text-[10px] text-slate-400 ml-2">Order #{order.id}</span>
                                        </div>
                                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase ${
                                            isQrisPending
                                                ? 'bg-blue-600 text-white animate-pulse'
                                                : isPending
                                                    ? 'bg-orange-600 text-white animate-pulse'
                                                    : isCancelled
                                                        ? 'bg-red-100 text-red-700'
                                                        : 'bg-emerald-100 text-emerald-800'
                                        }`}>
                                            {isQrisPending ? 'Verifikasi QRIS' : isPending ? 'Bayar di Kasir' : isCancelled ? (order.status_bayar || 'Batal') : 'Lunas'}
                                        </span>
                                    </div>

                                    {/* Info Meja & Jam */}
                                    <div className="p-4 bg-slate-50/50 border-b border-slate-100 flex justify-between items-center text-xs">
                                        <div className="flex items-center gap-2.5">
                                            <div className="w-8 h-8 rounded-xl bg-red-100 text-[#b81d24] flex items-center justify-center font-black">
                                                <User size={16} />
                                            </div>
                                            <div>
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    <h4 className="font-extrabold text-slate-800">{order.meja}</h4>
                                                    {order.nama_pelanggan && (
                                                        <span className="bg-red-50 text-[#b81d24] text-[10px] font-bold px-2 py-0.5 rounded-md border border-red-100">
                                                            👤 {order.nama_pelanggan}
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-[10px] text-slate-400 mt-0.5">{order.jumlah_tamu || 2} Tamu</p>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-[10px] text-slate-400">Metode Bayar:</p>
                                            <p className="font-bold text-slate-700">{order.metode_bayar || 'QRIS'}</p>
                                        </div>
                                    </div>

                                    {/* Rincian Menu */}
                                    <div className="p-4 space-y-2 text-xs divide-y divide-slate-100">
                                        {(order.items || []).map((item, idx) => (
                                            <div key={idx} className="pt-2 first:pt-0 flex justify-between items-start">
                                                <div>
                                                    <span className="font-bold text-slate-800">{item.qty}x {item.menu?.nama || `Menu #${item.menu_id}`}</span>
                                                    {item.level_pedas > 0 && (
                                                        <span className="text-red-600 font-bold text-[10px] ml-1">🔥 Lv {item.level_pedas}</span>
                                                    )}
                                                    {item.catatan && (
                                                        <p className="text-[10px] text-slate-400 italic">"{item.catatan}"</p>
                                                    )}
                                                </div>
                                                <span className="font-extrabold text-slate-900 whitespace-nowrap ml-2">
                                                    Rp {(item.harga_satuan * item.qty).toLocaleString('id-ID')}
                                                </span>
                                            </div>
                                        ))}
                                    </div>

                                    {order.diskon > 0 && (
                                        <div className="mx-4 mb-3 p-2.5 bg-emerald-50 rounded-xl flex justify-between items-center text-[10px] text-emerald-800 font-bold border border-emerald-100">
                                            <span>🎟️ Diskon Voucher ({order.kode_voucher}):</span>
                                            <span>- Rp {order.diskon.toLocaleString('id-ID')}</span>
                                        </div>
                                    )}

                                    {/* Bukti Transfer QRIS jika diupload pelanggan */}
                                    {order.bukti_bayar && (
                                        <div className="mx-4 mb-3 p-2.5 bg-blue-50 rounded-xl border border-blue-200 flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2 min-w-0">
                                                <img
                                                    src={order.bukti_bayar}
                                                    alt="Bukti QRIS"
                                                    className="w-10 h-10 rounded-lg object-cover border border-blue-200 flex-shrink-0"
                                                />
                                                <div className="min-w-0">
                                                    <p className="text-[10px] font-extrabold text-blue-900">Bukti Bayar QRIS</p>
                                                    <p className="text-[10px] text-blue-700 truncate">Diunggah oleh tamu</p>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setPreviewProofOrder(order)}
                                                className="px-2.5 py-1 bg-white border border-blue-200 hover:bg-blue-100 text-blue-700 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer flex-shrink-0"
                                            >
                                                <Eye size={12} /> Cek Foto
                                            </button>
                                        </div>
                                    )}
                                </div>

                                {/* Total & Action Footer */}
                                <div className="p-4 bg-slate-50 border-t border-slate-100 space-y-3">
                                    <div className="flex justify-between items-center">
                                        <span className="text-xs font-bold text-slate-500">Total Tagihan:</span>
                                        <span className="text-lg font-black text-[#b81d24]">
                                            Rp {(order.total_harga || 0).toLocaleString('id-ID')}
                                        </span>
                                    </div>

                                    {isQrisPending ? (
                                        <div className="space-y-2">
                                            <button
                                                type="button"
                                                disabled={isProcessing}
                                                onClick={() => handleVerifyQris(order)}
                                                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-extrabold shadow-md shadow-blue-600/20 flex items-center justify-center gap-2 cursor-pointer transition active:scale-95 disabled:opacity-60"
                                            >
                                                <CheckCircle2 size={16} /> Konfirmasi QRIS Lunas & Kirim Dapur
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleCancelOrder(order.id, order.meja, order.nama_pelanggan)}
                                                className="w-full py-1.5 text-[11px] text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl font-bold transition flex items-center justify-center gap-1 cursor-pointer"
                                            >
                                                <X size={13} /> Batalkan Pesanan (Belum Transfer)
                                            </button>
                                        </div>
                                    ) : isPending ? (
                                        <div className="space-y-2">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setActivePayOrder(order);
                                                    setCashReceived(String(order.total_harga));
                                                }}
                                                className="w-full py-2.5 bg-[#b81d24] hover:bg-red-800 text-white rounded-xl text-xs font-extrabold shadow-md shadow-red-600/20 flex items-center justify-center gap-2 cursor-pointer transition active:scale-95"
                                            >
                                                <DollarSign size={16} /> Terima Uang & Proses Bayar
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleCancelOrder(order.id, order.meja, order.nama_pelanggan)}
                                                className="w-full py-1.5 text-[11px] text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl font-bold transition flex items-center justify-center gap-1 cursor-pointer"
                                            >
                                                <X size={13} /> Batalkan Pesanan (Iseng / Batal)
                                            </button>
                                        </div>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => setReceiptOrder(order)}
                                            className="w-full py-2.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition"
                                        >
                                            <Receipt size={15} /> Cetak Ulang Struk
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Modal Terima Pembayaran Tunai */}
            <AdminModal
                isOpen={Boolean(activePayOrder)}
                onClose={() => setActivePayOrder(null)}
                title={activePayOrder ? `Pembayaran Kasir: ${activePayOrder.nomor_antrean}` : ''}
                subtitle={
                    activePayOrder
                        ? `${activePayOrder.meja}${activePayOrder.nama_pelanggan ? ` • Tamu: ${activePayOrder.nama_pelanggan}` : ''} • Total Rp ${activePayOrder.total_harga.toLocaleString('id-ID')}`
                        : ''
                }
                headerTone="red"
                maxWidth="max-w-md"
            >
                {activePayOrder && (
                    <form onSubmit={handleConfirmPayment} className="p-6 space-y-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                Nominal Uang Tunai Diterima (Rp) *
                            </label>
                            <input
                                type="number"
                                required
                                min={activePayOrder.total_harga}
                                value={cashReceived}
                                onChange={(e) => setCashReceived(e.target.value)}
                                placeholder="Masukkan uang yang diberikan tamu"
                                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-lg font-black outline-none focus:bg-white focus:border-[#b81d24] text-slate-900"
                                autoFocus
                            />
                        </div>

                        <div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase mb-1.5">PILIHAN UANG CEPAT:</p>
                            <div className="grid grid-cols-4 gap-2">
                                <button
                                    type="button"
                                    onClick={() => setCashReceived(String(activePayOrder.total_harga))}
                                    className="py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-bold text-slate-700 cursor-pointer"
                                >
                                    Uang Pas
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setCashReceived(String(Math.ceil(activePayOrder.total_harga / 50000) * 50000 || 50000))}
                                    className="py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-bold text-slate-700 cursor-pointer"
                                >
                                    50 Ribu
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setCashReceived(String(Math.ceil(activePayOrder.total_harga / 100000) * 100000 || 100000))}
                                    className="py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-bold text-slate-700 cursor-pointer"
                                >
                                    100 Ribu
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setCashReceived(String(200000))}
                                    className="py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-bold text-slate-700 cursor-pointer"
                                >
                                    200 Ribu
                                </button>
                            </div>
                        </div>

                        <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 space-y-1">
                            <div className="flex justify-between text-xs text-emerald-800">
                                <span>Total Tagihan:</span>
                                <span>Rp {activePayOrder.total_harga.toLocaleString('id-ID')}</span>
                            </div>
                            <div className="flex justify-between text-xs text-emerald-800">
                                <span>Uang Diterima:</span>
                                <span>Rp {currentNominal.toLocaleString('id-ID')}</span>
                            </div>
                            <div className="flex justify-between text-base font-black text-emerald-700 border-t border-emerald-200 pt-2">
                                <span>UANG KEMBALIAN:</span>
                                <span>Rp {Math.max(0, currentChange).toLocaleString('id-ID')}</span>
                            </div>
                        </div>

                        <div className="pt-2 flex gap-3">
                            <AdminSecondaryButton onClick={() => setActivePayOrder(null)} className="flex-1 py-2.5">
                                Batal
                            </AdminSecondaryButton>
                            <AdminPrimaryButton
                                type="submit"
                                disabled={isProcessing || currentNominal < activePayOrder.total_harga}
                                className="flex-1 py-2.5"
                            >
                                {isProcessing ? 'Memproses...' : 'Lunas & Kirim Dapur'}
                            </AdminPrimaryButton>
                        </div>
                    </form>
                )}
            </AdminModal>

            {/* Modal Cetak Struk Resmi Kasir */}
            <AdminModal
                isOpen={Boolean(receiptOrder)}
                onClose={() => setReceiptOrder(null)}
                title="Struk Kasir Resmi"
                subtitle="Format thermal 58mm / 80mm"
                headerTone="dark"
                maxWidth="max-w-sm"
            >
                {receiptOrder && (
                    <>
                        <div className="p-5 bg-slate-100">
                            <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-300 font-mono text-slate-900 text-xs leading-relaxed space-y-3">
                                <div className="text-center border-b border-dashed border-slate-400 pb-3">
                                    <h4 className="font-black text-sm tracking-widest uppercase">MIE GACOAN RESTO</h4>
                                    <p className="text-[10px] text-slate-600">Cabang Teuku Umar - Bali</p>
                                    <p className="text-[9px] text-slate-500">Struk Pembayaran Kasir</p>
                                </div>

                                <div className="text-[10px] space-y-0.5 text-slate-700">
                                    <div className="flex justify-between">
                                        <span>No. Antrean:</span>
                                        <span className="font-bold text-slate-900">{receiptOrder.nomor_antrean}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span>Meja:</span>
                                        <span className="font-bold text-slate-900">{receiptOrder.meja}</span>
                                    </div>
                                    {receiptOrder.nama_pelanggan && (
                                        <div className="flex justify-between">
                                            <span>Pelanggan:</span>
                                            <span className="font-bold text-slate-900">{receiptOrder.nama_pelanggan}</span>
                                        </div>
                                    )}
                                    <div className="flex justify-between">
                                        <span>Kasir / Staff:</span>
                                        <span>Kasir Depan (POS-01)</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span>Waktu:</span>
                                        <span>{new Date().toLocaleDateString('id-ID')} {new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
                                    </div>
                                </div>

                                <div className="border-t border-b border-dashed border-slate-400 py-2.5 space-y-1.5">
                                    {(receiptOrder.items || []).map((item, idx) => (
                                        <div key={idx} className="flex justify-between items-start">
                                            <div>
                                                <span className="font-bold">{item.qty}x {item.menu?.nama || `Menu #${item.menu_id}`}</span>
                                                {item.level_pedas > 0 && <span className="text-red-600 text-[9px] block">* Lv {item.level_pedas}</span>}
                                            </div>
                                            <span className="font-bold">Rp {(item.harga_satuan * item.qty).toLocaleString('id-ID')}</span>
                                        </div>
                                    ))}
                                </div>

                                <div className="space-y-1 text-[11px]">
                                    <div className="flex justify-between text-slate-600">
                                        <span>Subtotal Tagihan:</span>
                                        <span>Rp {(receiptOrder.total_harga + (receiptOrder.diskon || 0)).toLocaleString('id-ID')}</span>
                                    </div>
                                    {receiptOrder.diskon > 0 && (
                                        <div className="flex justify-between text-emerald-700 font-bold">
                                            <span>Diskon Voucher ({receiptOrder.kode_voucher}):</span>
                                            <span>- Rp {receiptOrder.diskon.toLocaleString('id-ID')}</span>
                                        </div>
                                    )}
                                    <div className="flex justify-between font-black text-sm border-t border-dashed border-slate-400 pt-1 text-slate-900">
                                        <span>TOTAL AKHIR:</span>
                                        <span>Rp {receiptOrder.total_harga.toLocaleString('id-ID')}</span>
                                    </div>
                                    <div className="flex justify-between text-slate-700 pt-1">
                                        <span>Uang Diterima:</span>
                                        <span className="font-bold">Rp {(receiptOrder.uang_diterima || receiptOrder.total_harga).toLocaleString('id-ID')}</span>
                                    </div>
                                    <div className="flex justify-between text-emerald-700 font-extrabold">
                                        <span>UANG KEMBALIAN:</span>
                                        <span>Rp {(receiptOrder.kembalian || 0).toLocaleString('id-ID')}</span>
                                    </div>
                                    <div className="flex justify-between text-[10px] text-slate-500 pt-1">
                                        <span>Status:</span>
                                        <span className="font-bold text-emerald-600">LUNAS (KASIR)</span>
                                    </div>
                                </div>

                                <div className="text-center border-t border-dashed border-slate-400 pt-3 space-y-1">
                                    <p className="font-bold text-[10px]">TERIMA KASIH ATAS KUNJUNGANNYA</p>
                                    <p className="text-[8px] text-slate-400">Selamat Menikmati Hidangan Anda</p>
                                </div>
                            </div>
                        </div>

                        <div className="p-4 bg-white border-t border-slate-200 flex gap-3">
                            <AdminSecondaryButton onClick={() => setReceiptOrder(null)} className="flex-1 py-2.5">
                                Tutup
                            </AdminSecondaryButton>
                            <AdminPrimaryButton onClick={() => window.print()} className="flex-1 py-2.5">
                                <Printer size={15} /> Cetak Struk
                            </AdminPrimaryButton>
                        </div>
                    </>
                )}
            </AdminModal>

            {/* Modal Lightbox Cek Foto Bukti Bayar QRIS */}
            <AdminModal
                isOpen={Boolean(previewProofOrder)}
                onClose={() => setPreviewProofOrder(null)}
                title={previewProofOrder ? `Bukti Transfer QRIS • ${previewProofOrder.nomor_antrean}` : ''}
                subtitle={previewProofOrder ? `${previewProofOrder.meja} • Tagihan Rp ${(previewProofOrder.total_harga || 0).toLocaleString('id-ID')}` : ''}
                headerTone="dark"
                maxWidth="max-w-md"
            >
                {previewProofOrder && (
                    <div className="p-5 space-y-4">
                        <div className="bg-slate-100 rounded-2xl p-3 flex justify-center border border-slate-200">
                            <img
                                src={previewProofOrder.bukti_bayar}
                                alt="Screenshot Bukti Bayar"
                                className="max-h-[55vh] rounded-xl object-contain"
                            />
                        </div>
                        <div className="flex gap-3">
                            <AdminSecondaryButton onClick={() => setPreviewProofOrder(null)} className="flex-1 py-2.5">
                                Tutup
                            </AdminSecondaryButton>
                            {previewProofOrder.status_bayar === 'Menunggu Verifikasi' && (
                                <button
                                    type="button"
                                    disabled={isProcessing}
                                    onClick={() => {
                                        const target = previewProofOrder;
                                        setPreviewProofOrder(null);
                                        handleVerifyQris(target);
                                    }}
                                    className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                    <QrCode size={15} /> Konfirmasi QRIS Lunas
                                </button>
                            )}
                        </div>
                    </div>
                )}
            </AdminModal>
        </AdminLayout>
    );
}
