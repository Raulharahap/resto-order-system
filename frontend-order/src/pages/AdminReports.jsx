import { useState, useEffect } from 'react';
import { apiService } from '../services/api';
import AdminLayout from '../components/admin/AdminLayout';
import {
    AdminCard,
    AdminStatCard,
    AdminRefreshButton,
    AdminPrimaryButton,
    AdminLoadingState,
} from '../components/admin/AdminUi';
import {
    Printer, TrendingUp, DollarSign, ShoppingBag,
    Award, CreditCard, Receipt, CheckCircle2
} from 'lucide-react';

export default function AdminReports({ onNavigate }) {
    const [summary, setSummary] = useState(null);
    const [history, setHistory] = useState([]);
    const [isLoading, setIsLoading] = useState(true);

    const fetchReportData = async () => {
        setIsLoading(true);
        try {
            const [sumRes, histRes] = await Promise.all([
                apiService.getSalesReport(),
                apiService.getOrderHistory()
            ]);
            setSummary(sumRes.data || {});
            setHistory(histRes.data || []);
        } catch (err) {
            console.error("Gagal memuat laporan penjualan:", err);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        let active = true;
        Promise.all([
            apiService.getSalesReport(),
            apiService.getOrderHistory()
        ])
            .then(([sumRes, histRes]) => {
                if (!active) return;
                setSummary(sumRes.data || {});
                setHistory(histRes.data || []);
            })
            .catch((err) => console.error("Gagal memuat laporan penjualan:", err))
            .finally(() => { if (active) setIsLoading(false); });
        return () => { active = false; };
    }, []);

    const totalOmset = summary?.total_omset || 0;
    const totalPesanan = summary?.total_pesanan || 0;
    const pesananSelesai = summary?.pesanan_selesai || 0;
    const pesananAktif = summary?.pesanan_aktif || 0;
    const aov = pesananSelesai > 0 ? Math.round(totalOmset / pesananSelesai) : 0;

    const bestSellers = summary?.best_sellers || [];
    const metodeBayar = summary?.metode_bayar || [];

    return (
        <AdminLayout
            activeScreen="admin-reports"
            onNavigate={onNavigate}
            title="Laporan Penjualan & Omset"
            subtitle="Outlet Teuku Umar • Rekap Transaksi & Analisis Menu Terlaris"
            badgeText="REALTIME POSTGRESQL"
            badgeTone="emerald"
            headerActions={
                <>
                    <AdminRefreshButton
                        onClick={fetchReportData}
                        isLoading={isLoading}
                        title="Refresh Data Laporan"
                    />
                    <AdminPrimaryButton onClick={() => window.print()}>
                        <Printer size={15} /> Cetak Rekap
                    </AdminPrimaryButton>
                </>
            }
            sidebarStatusTitle="Data Analitik Live"
            sidebarStatusText={`${pesananSelesai} Transaksi Tercatat`}
        >
            {isLoading && !summary ? (
                <AdminLoadingState message="Memuat analitik penjualan dari server Golang..." />
            ) : (
                <>
                    {/* KPI Cards Row */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        <AdminStatCard
                            label="Total Omset Resto"
                            value={`Rp ${totalOmset.toLocaleString('id-ID')}`}
                            hint="↗ Terverifikasi masuk"
                            hintClassName="text-emerald-600"
                            icon={DollarSign}
                            accent="red"
                        />
                        <AdminStatCard
                            label="Total Pesanan"
                            value={totalPesanan}
                            unit="Tiket"
                            hint="Semua meja terdaftar"
                            icon={ShoppingBag}
                            accent="blue"
                        />
                        <AdminStatCard
                            label="Pesanan Selesai"
                            value={pesananSelesai}
                            unit="Lunas"
                            hint={`${pesananAktif} Pesanan masih aktif`}
                            hintClassName="text-orange-600"
                            icon={CheckCircle2}
                            accent="emerald"
                        />
                        <AdminStatCard
                            label="Rata-Rata Meja (AOV)"
                            value={`Rp ${aov.toLocaleString('id-ID')}`}
                            hint="Per transaksi meja selesai"
                            icon={TrendingUp}
                            accent="amber"
                        />
                    </div>

                    {/* Middle Section: Best Sellers & Pembayaran */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <AdminCard className="lg:col-span-2 p-5 space-y-4">
                            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                                <div>
                                    <h3 className="font-extrabold text-sm text-slate-800 flex items-center gap-2">
                                        <Award size={18} className="text-amber-500" /> Menu Terlaris (Best Sellers)
                                    </h3>
                                    <p className="text-xs text-slate-400 mt-0.5">Peringkat menu paling sering dipesan pelanggan</p>
                                </div>
                                <span className="text-[10px] bg-amber-50 text-amber-700 font-bold px-2.5 py-0.5 rounded-full border border-amber-100">
                                    Top Rankings
                                </span>
                            </div>

                            {bestSellers.length === 0 ? (
                                <p className="text-xs text-slate-400 text-center py-8">Belum ada transaksi selesai untuk dianalisis.</p>
                            ) : (
                                <div className="space-y-3">
                                    {bestSellers.map((item, idx) => {
                                        const maxQty = bestSellers[0]?.total_qty || 1;
                                        const percentage = Math.round((item.total_qty / maxQty) * 100);
                                        const rankColors = [
                                            'bg-amber-400 text-white',
                                            'bg-slate-300 text-slate-700',
                                            'bg-amber-700 text-white',
                                            'bg-slate-100 text-slate-600'
                                        ];

                                        return (
                                            <div key={idx} className="space-y-1.5">
                                                <div className="flex justify-between items-center text-xs">
                                                    <div className="flex items-center gap-2">
                                                        <span className={`w-5 h-5 rounded-full flex items-center justify-center font-black text-[10px] ${rankColors[idx] || rankColors[3]}`}>
                                                            {idx + 1}
                                                        </span>
                                                        <span className="font-bold text-slate-800">{item.nama_menu || item.nama}</span>
                                                    </div>
                                                    <span className="font-extrabold text-[#b81d24]">
                                                        {item.total_qty} <span className="text-[10px] font-medium text-slate-400">Porsi ({item.kategori || 'Menu'})</span>
                                                    </span>
                                                </div>
                                                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                                                    <div
                                                        className="bg-[#b81d24] h-full rounded-full transition-all duration-500"
                                                        style={{ width: `${percentage}%` }}
                                                    ></div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </AdminCard>

                        <AdminCard className="p-5 space-y-4">
                            <div className="border-b border-slate-100 pb-3">
                                <h3 className="font-extrabold text-sm text-slate-800 flex items-center gap-2">
                                    <CreditCard size={18} className="text-blue-600" /> Metode Pembayaran
                                </h3>
                                <p className="text-xs text-slate-400 mt-0.5">Distribusi pilihan pembayaran tamu</p>
                            </div>

                            <div className="space-y-3 pt-1">
                                {Array.isArray(metodeBayar) && metodeBayar.length > 0 ? (
                                    metodeBayar.map((mb, idx) => (
                                        <div key={idx} className="bg-slate-50 p-3 rounded-xl flex justify-between items-center border border-slate-100">
                                            <div className="flex items-center gap-2">
                                                <div className={`w-2.5 h-2.5 rounded-full ${mb.metode_bayar?.toLowerCase().includes('qris') ? 'bg-red-600' : 'bg-emerald-600'}`}></div>
                                                <span className="text-xs font-bold text-slate-700">{mb.metode_bayar || 'Metode Lain'}</span>
                                            </div>
                                            <div className="text-right">
                                                <span className="text-xs font-extrabold text-slate-900 block">
                                                    {mb.total || 0} Transaksi
                                                </span>
                                                <span className="text-[10px] text-slate-400">
                                                    Rp {(mb.jumlah_uang || 0).toLocaleString('id-ID')}
                                                </span>
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <div className="bg-slate-50 p-3 rounded-xl text-center text-xs text-slate-400">
                                        Belum ada data pembayaran transaksi.
                                    </div>
                                )}
                            </div>
                        </AdminCard>
                    </div>

                    {/* Riwayat Transaksi Selesai */}
                    <AdminCard className="overflow-hidden">
                        <div className="p-4 border-b border-slate-100 flex justify-between items-center">
                            <div>
                                <h3 className="font-extrabold text-sm text-slate-800 flex items-center gap-2">
                                    <Receipt size={16} className="text-slate-600" /> Riwayat Transaksi Selesai
                                </h3>
                                <p className="text-xs text-slate-400 mt-0.5">Daftar pesanan yang telah diantar dan diselesaikan di dapur</p>
                            </div>
                            <span className="text-xs font-bold text-slate-500">
                                {history.length} Data Transaksi
                            </span>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                    <tr className="bg-slate-50 text-[10px] font-bold text-slate-400 tracking-wider uppercase border-b border-slate-200">
                                        <th className="p-4">ORDER ID</th>
                                        <th className="py-4">MEJA & TAMU</th>
                                        <th className="py-4">WAKTU PESAN</th>
                                        <th className="py-4">RINCIAN ITEM</th>
                                        <th className="py-4">METODE BAYAR</th>
                                        <th className="py-4 font-bold text-right pr-4">TOTAL TRANSAKSI</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {history.map((order) => {
                                        const timeFormatted = order.created_at
                                            ? new Date(order.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
                                            : '-';

                                        return (
                                            <tr key={order.id} className="hover:bg-slate-50 transition-colors">
                                                <td className="p-4 font-black text-slate-800">
                                                    {order.nomor_antrean || `#B-${order.id}`}
                                                    <span className="block text-[10px] font-normal text-slate-400">Order #{order.id}</span>
                                                </td>
                                                <td className="py-3 font-extrabold text-slate-700">
                                                    {order.meja}
                                                    {order.nama_pelanggan && (
                                                        <span className="block text-[10px] font-semibold text-slate-500">
                                                            👤 {order.nama_pelanggan}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="py-3 text-slate-500">
                                                    {timeFormatted}
                                                </td>
                                                <td className="py-3 pr-4">
                                                    <div className="space-y-0.5">
                                                        {(order.items || []).map((item, idx) => (
                                                            <div key={idx} className="text-[11px] text-slate-700">
                                                                <span className="font-bold">{item.qty}x</span> {item.menu?.nama || `Menu #${item.menu_id}`}
                                                                {item.level_pedas > 0 && (
                                                                    <span className="text-red-600 font-bold ml-1 text-[9px]">(Lv {item.level_pedas})</span>
                                                                )}
                                                            </div>
                                                        ))}
                                                    </div>
                                                </td>
                                                <td className="py-3">
                                                    <span className="bg-slate-100 text-slate-700 font-bold px-2 py-0.5 rounded text-[10px]">
                                                        {order.metode_bayar || 'QRIS'}
                                                    </span>
                                                </td>
                                                <td className="py-3 pr-4 text-right font-extrabold text-slate-900 text-sm">
                                                    Rp {(order.total_harga || 0).toLocaleString('id-ID')}
                                                </td>
                                            </tr>
                                        );
                                    })}

                                    {!isLoading && history.length === 0 && (
                                        <tr>
                                            <td colSpan={6} className="text-center py-10 text-slate-400 text-xs">
                                                Belum ada riwayat pesanan selesai.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </AdminCard>
                </>
            )}
        </AdminLayout>
    );
}
