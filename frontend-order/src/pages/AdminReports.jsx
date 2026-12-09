import { useState, useEffect, useCallback } from 'react';
import { apiService } from '../services/api';
import AdminLayout from '../components/admin/AdminLayout';
import {
    AdminCard,
    AdminStatCard,
    AdminTabGroup,
    AdminRefreshButton,
    AdminPrimaryButton,
    AdminSecondaryButton,
    AdminLoadingState,
} from '../components/admin/AdminUi';
import {
    Printer, TrendingUp, DollarSign, ShoppingBag,
    Award, CreditCard, Receipt, CheckCircle2, Download, Calendar, Star
} from 'lucide-react';

function toLocalISODate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function escapeCsvCell(val) {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}

export default function AdminReports({ onNavigate }) {
    const [summary, setSummary] = useState(null);
    const [history, setHistory] = useState([]);
    const [reviewsData, setReviewsData] = useState({ avg_rating: 0, total_reviews: 0, reviews: [] });
    const [isLoading, setIsLoading] = useState(true);

    // Filter tanggal laporan
    const [datePreset, setDatePreset] = useState('all'); // 'all' | 'today' | '7d' | '30d' | 'custom'
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');

    const fetchReportData = useCallback(async (range = { startDate, endDate }) => {
        setIsLoading(true);
        try {
            const [sumRes, histRes, revRes] = await Promise.all([
                apiService.getSalesReport(range),
                apiService.getOrderHistory(range),
                apiService.getReviewsSummary().catch(() => ({ data: { avg_rating: 0, total_reviews: 0, reviews: [] } })),
            ]);
            setSummary(sumRes.data || {});
            setHistory(histRes.data || []);
            if (revRes?.data) setReviewsData(revRes.data);
        } catch (err) {
            console.error("Gagal memuat laporan penjualan:", err);
        } finally {
            setIsLoading(false);
        }
    }, [startDate, endDate]);

    useEffect(() => {
        let active = true;
        Promise.all([
            apiService.getSalesReport({ startDate: '', endDate: '' }),
            apiService.getOrderHistory({ startDate: '', endDate: '' }),
            apiService.getReviewsSummary().catch(() => ({ data: { avg_rating: 0, total_reviews: 0, reviews: [] } })),
        ])
            .then(([sumRes, histRes, revRes]) => {
                if (!active) return;
                setSummary(sumRes.data || {});
                setHistory(histRes.data || []);
                if (revRes?.data) setReviewsData(revRes.data);
            })
            .catch((err) => console.error("Gagal memuat laporan penjualan:", err))
            .finally(() => { if (active) setIsLoading(false); });
        return () => { active = false; };
    }, []);

    const handlePresetChange = (preset) => {
        setDatePreset(preset);
        const now = new Date();
        const todayStr = toLocalISODate(now);

        if (preset === 'all') {
            setStartDate('');
            setEndDate('');
            fetchReportData({ startDate: '', endDate: '' });
        } else if (preset === 'today') {
            setStartDate(todayStr);
            setEndDate(todayStr);
            fetchReportData({ startDate: todayStr, endDate: todayStr });
        } else if (preset === '7d') {
            const from = new Date(now);
            from.setDate(from.getDate() - 6);
            const fromStr = toLocalISODate(from);
            setStartDate(fromStr);
            setEndDate(todayStr);
            fetchReportData({ startDate: fromStr, endDate: todayStr });
        } else if (preset === '30d') {
            const from = new Date(now);
            from.setDate(from.getDate() - 29);
            const fromStr = toLocalISODate(from);
            setStartDate(fromStr);
            setEndDate(todayStr);
            fetchReportData({ startDate: fromStr, endDate: todayStr });
        }
    };

    const totalOmset = summary?.total_omset || 0;
    const totalPesanan = summary?.total_pesanan || 0;
    const pesananSelesai = summary?.pesanan_selesai || 0;
    const pesananAktif = summary?.pesanan_aktif || 0;
    const pesananBatal = summary?.pesanan_batal || 0;
    const aov = pesananSelesai > 0 ? Math.round(totalOmset / pesananSelesai) : 0;

    const bestSellers = summary?.best_sellers || [];
    const metodeBayar = summary?.metode_bayar || [];

    const handleExportCsv = () => {
        const periodeLabel = startDate || endDate
            ? `${startDate || 'awal'}_sd_${endDate || 'sekarang'}`
            : 'semua_waktu';

        const rows = [
            ['LAPORAN PENJUALAN RESTO'],
            ['Periode', startDate || endDate ? `${startDate || '-'} s/d ${endDate || '-'}` : 'Semua Waktu'],
            ['Total Omset Valid (Lunas)', totalOmset],
            ['Total Pesanan Valid', totalPesanan],
            ['Pesanan Selesai', pesananSelesai],
            ['Pesanan Batal / Expired', pesananBatal],
            [],
            ['No. Antrean', 'Order ID', 'Tanggal & Waktu', 'Meja', 'Nama Pelanggan', 'Rincian Item', 'Metode Bayar', 'Kode Voucher', 'Diskon (Rp)', 'Total Transaksi (Rp)'],
            ...history.map((order) => {
                const waktu = order.created_at
                    ? new Date(order.created_at).toLocaleString('id-ID')
                    : '-';
                const itemsText = (order.items || [])
                    .map((it) => `${it.qty}x ${it.menu?.nama || `Menu #${it.menu_id}`}${it.level_pedas > 0 ? ` (Lv ${it.level_pedas})` : ''}`)
                    .join(' | ');
                return [
                    order.nomor_antrean || `#B-${order.id}`,
                    order.id,
                    waktu,
                    order.meja,
                    order.nama_pelanggan || '-',
                    itemsText,
                    order.metode_bayar || 'QRIS',
                    order.kode_voucher || '-',
                    order.diskon || 0,
                    order.total_harga || 0,
                ];
            }),
        ];

        const csvContent = '\uFEFF' + rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `laporan-penjualan-${periodeLabel}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const presetTabs = [
        { id: 'all', label: 'Semua Waktu' },
        { id: 'today', label: 'Hari Ini' },
        { id: '7d', label: '7 Hari' },
        { id: '30d', label: '30 Hari' },
        { id: 'custom', label: 'Pilih Tanggal' },
    ];

    const subHeaderContent = (
        <>
            <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider flex items-center gap-1">
                    <Calendar size={13} /> Periode:
                </span>
                <AdminTabGroup
                    tabs={presetTabs}
                    activeTab={datePreset}
                    onChange={handlePresetChange}
                />
            </div>

            {datePreset === 'custom' && (
                <div className="flex items-center gap-2 flex-wrap">
                    <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:border-[#b81d24]"
                    />
                    <span className="text-xs font-bold text-slate-400">s/d</span>
                    <input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:border-[#b81d24]"
                    />
                    <AdminPrimaryButton
                        onClick={() => fetchReportData({ startDate, endDate })}
                        className="py-1.5 px-3"
                    >
                        Terapkan
                    </AdminPrimaryButton>
                </div>
            )}
        </>
    );

    return (
        <AdminLayout
            activeScreen="admin-reports"
            onNavigate={onNavigate}
            title="Laporan Penjualan & Omset"
            subtitle="Outlet Teuku Umar • Hanya menghitung transaksi Lunas & valid (pesanan batal/expired dikecualikan)"
            badgeText="REALTIME POSTGRESQL"
            badgeTone="emerald"
            headerActions={
                <>
                    <AdminRefreshButton
                        onClick={() => fetchReportData({ startDate, endDate })}
                        isLoading={isLoading}
                        title="Refresh Data Laporan"
                    />
                    <AdminSecondaryButton onClick={handleExportCsv}>
                        <Download size={15} /> Export CSV (Excel)
                    </AdminSecondaryButton>
                    <AdminPrimaryButton onClick={() => window.print()}>
                        <Printer size={15} /> Cetak Rekap
                    </AdminPrimaryButton>
                </>
            }
            subHeader={subHeaderContent}
            sidebarStatusTitle="Data Analitik Live"
            sidebarStatusText={`${pesananSelesai} Transaksi Lunas`}
        >
            {isLoading && !summary ? (
                <AdminLoadingState message="Memuat analitik penjualan dari server Golang..." />
            ) : (
                <>
                    {/* KPI Cards Row */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        <AdminStatCard
                            label="Total Omset Valid"
                            value={`Rp ${totalOmset.toLocaleString('id-ID')}`}
                            hint="Hanya order Lunas & tidak batal"
                            hintClassName="text-emerald-600"
                            icon={DollarSign}
                            accent="red"
                        />
                        <AdminStatCard
                            label="Total Pesanan Valid"
                            value={totalPesanan}
                            unit="Tiket"
                            hint={`${pesananBatal} Batal / Expired dikecualikan`}
                            icon={ShoppingBag}
                            accent="blue"
                        />
                        <AdminStatCard
                            label="Pesanan Selesai"
                            value={pesananSelesai}
                            unit="Lunas"
                            hint={`${pesananAktif} Pesanan masih aktif di dapur/kasir`}
                            hintClassName="text-orange-600"
                            icon={CheckCircle2}
                            accent="emerald"
                        />
                        <AdminStatCard
                            label="Rata-Rata Meja (AOV)"
                            value={`Rp ${aov.toLocaleString('id-ID')}`}
                            hint="Omset valid ÷ pesanan selesai"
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
                                    <p className="text-xs text-slate-400 mt-0.5">Menu terlaris dari transaksi lunas (batal/expired tidak dihitung)</p>
                                </div>
                                <span className="text-[10px] bg-amber-50 text-amber-700 font-bold px-2.5 py-0.5 rounded-full border border-amber-100">
                                    Top Rankings
                                </span>
                            </div>

                            {bestSellers.length === 0 ? (
                                <p className="text-xs text-slate-400 text-center py-8">Belum ada transaksi lunas pada periode ini.</p>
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
                                <p className="text-xs text-slate-400 mt-0.5">Distribusi pembayaran lunas yang masuk</p>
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
                                        Belum ada data pembayaran lunas.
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
                                    <Receipt size={16} className="text-slate-600" /> Riwayat Transaksi Selesai (Lunas)
                                </h3>
                                <p className="text-xs text-slate-400 mt-0.5">Daftar pesanan sah yang telah lunas & diselesaikan di dapur</p>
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
                                            ? new Date(order.created_at).toLocaleString('id-ID', {
                                                day: '2-digit',
                                                month: 'short',
                                                hour: '2-digit',
                                                minute: '2-digit'
                                            })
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
                                                Belum ada riwayat pesanan selesai pada periode ini.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </AdminCard>

                    {/* Rating & Ulasan Pelanggan */}
                    <AdminCard className="p-5 space-y-4">
                        <div className="flex flex-wrap justify-between items-center gap-3 border-b border-slate-100 pb-3">
                            <div>
                                <h3 className="font-extrabold text-sm text-slate-800 flex items-center gap-2">
                                    <Star size={18} className="text-amber-400 fill-amber-400" /> Rating & Ulasan Pelanggan
                                </h3>
                                <p className="text-xs text-slate-400 mt-0.5">Masukan langsung dari meja pelanggan setelah pesanan selesai</p>
                            </div>
                            <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl">
                                <Star size={15} className="text-amber-500 fill-amber-400" />
                                <span className="text-sm font-black text-slate-900">
                                    {Number(reviewsData.avg_rating || 0).toFixed(1)}
                                </span>
                                <span className="text-[11px] font-bold text-slate-500">
                                    / 5.0 ({reviewsData.total_reviews || 0} Ulasan)
                                </span>
                            </div>
                        </div>

                        {(!reviewsData.reviews || reviewsData.reviews.length === 0) ? (
                            <p className="text-xs text-slate-400 text-center py-6">
                                Belum ada ulasan pelanggan. Pelanggan dapat memberi rating setelah pesanan berstatus Selesai.
                            </p>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                {reviewsData.reviews.slice(0, 9).map((rev) => (
                                    <div key={rev.id} className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 space-y-2">
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <p className="text-xs font-extrabold text-slate-800">
                                                    {rev.nama_pelanggan || 'Tamu Meja'}
                                                </p>
                                                <p className="text-[10px] text-slate-400 font-semibold">
                                                    {rev.meja} • Order #{rev.order_id}
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-0.5 bg-white px-2 py-0.5 rounded-lg border border-slate-200">
                                                {[1, 2, 3, 4, 5].map((s) => (
                                                    <Star
                                                        key={s}
                                                        size={11}
                                                        className={s <= rev.rating ? 'text-amber-400 fill-amber-400' : 'text-slate-200'}
                                                    />
                                                ))}
                                            </div>
                                        </div>
                                        <p className="text-xs text-slate-600 italic leading-relaxed">
                                            {rev.komentar ? `"${rev.komentar}"` : 'Pelanggan memberikan rating bintang tanpa komentar.'}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </AdminCard>
                </>
            )}
        </AdminLayout>
    );
}
