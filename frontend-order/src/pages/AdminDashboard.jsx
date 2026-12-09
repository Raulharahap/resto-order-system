import { useState, useEffect, useRef, useCallback } from 'react';
import { apiService } from '../services/api';
import AdminLayout from '../components/admin/AdminLayout';
import {
    AdminTabGroup,
    AdminRefreshButton,
    AdminModal,
    AdminLoadingState,
    AdminEmptyState,
    AdminPrimaryButton,
    AdminSecondaryButton,
} from '../components/admin/AdminUi';
import {
    Clock, User, ChefHat, ConciergeBell, CheckSquare, Square,
    Volume2, VolumeX, Printer, Utensils, Flame, Coffee, Bell, Lock
} from 'lucide-react';

export default function AdminDashboard({ onNavigate }) {
    const [orders, setOrders] = useState([]);
    const [waiterCalls, setWaiterCalls] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [filterStatus, setFilterStatus] = useState('Semua'); // 'Semua', 'Menunggu', 'Dimasak', 'Siap'
    const [selectedStation, setSelectedStation] = useState('Semua'); // 'Semua', 'Mie', 'Dimsum', 'Minuman'
    const [updatingId, setUpdatingId] = useState(null);
    const [isMuted, setIsMuted] = useState(false);
    const [ticketToPrint, setTicketToPrint] = useState(null);

    const prevOrdersCountRef = useRef(null);
    const prevCallsCountRef = useRef(null);
    const isMutedRef = useRef(isMuted);

    useEffect(() => {
        isMutedRef.current = isMuted;
    }, [isMuted]);

    // Audio Chime (Web Audio API Bell Synthesizer)
    const playChime = useCallback(() => {
        if (isMutedRef.current) return;
        try {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (!AudioContext) return;
            const ctx = new AudioContext();
            const now = ctx.currentTime;

            const osc1 = ctx.createOscillator();
            const gain1 = ctx.createGain();
            osc1.type = 'sine';
            osc1.frequency.setValueAtTime(587.33, now);
            gain1.gain.setValueAtTime(0.25, now);
            gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
            osc1.connect(gain1);
            gain1.connect(ctx.destination);
            osc1.start(now);
            osc1.stop(now + 0.4);

            const osc2 = ctx.createOscillator();
            const gain2 = ctx.createGain();
            osc2.type = 'sine';
            osc2.frequency.setValueAtTime(880, now + 0.15);
            gain2.gain.setValueAtTime(0.3, now + 0.15);
            gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
            osc2.connect(gain2);
            gain2.connect(ctx.destination);
            osc2.start(now + 0.15);
            osc2.stop(now + 0.85);
        } catch (e) {
            console.warn("Web Audio chime error:", e);
        }
    }, []);

    const fetchActiveOrders = useCallback(async () => {
        try {
            const [resOrders, resCalls] = await Promise.all([
                apiService.getActiveOrders(),
                apiService.getActiveWaiterCalls().catch(() => ({ data: [] }))
            ]);

            const list = resOrders.data || [];
            const calls = resCalls.data || [];

            if (prevOrdersCountRef.current !== null && list.length > prevOrdersCountRef.current) {
                playChime();
            }
            if (prevCallsCountRef.current !== null && calls.length > prevCallsCountRef.current) {
                playChime();
            }

            prevOrdersCountRef.current = list.length;
            prevCallsCountRef.current = calls.length;

            setOrders(list);
            setWaiterCalls(calls);
        } catch (err) {
            console.error("Gagal mengambil data pesanan KDS:", err);
        } finally {
            setIsLoading(false);
        }
    }, [playChime]);

    useEffect(() => {
        let active = true;
        const initLoad = async () => {
            try {
                const [resOrders, resCalls] = await Promise.all([
                    apiService.getActiveOrders(),
                    apiService.getActiveWaiterCalls().catch(() => ({ data: [] }))
                ]);
                if (!active) return;
                const list = resOrders.data || [];
                const calls = resCalls.data || [];
                prevOrdersCountRef.current = list.length;
                prevCallsCountRef.current = calls.length;
                setOrders(list);
                setWaiterCalls(calls);
            } catch (err) {
                console.error("Gagal mengambil data pesanan KDS:", err);
            } finally {
                if (active) setIsLoading(false);
            }
        };
        initLoad();
        const interval = setInterval(fetchActiveOrders, 4000);
        return () => {
            active = false;
            clearInterval(interval);
        };
    }, [fetchActiveOrders]);

    const handleResolveCall = async (callId) => {
        try {
            await apiService.completeWaiterCall(callId);
            setWaiterCalls(prev => prev.filter(c => c.id !== callId));
        } catch (err) {
            alert(`Gagal menyelesaikan panggilan: ${err.message}`);
        }
    };

    const handleUpdateStatus = async (orderId, newStatus) => {
        setUpdatingId(orderId);
        try {
            await apiService.updateOrderStatus(orderId, newStatus);
            await fetchActiveOrders();
        } catch (err) {
            alert(`Gagal memperbarui status: ${err.message}`);
        } finally {
            setUpdatingId(null);
        }
    };

    const handleToggleItemDone = async (orderId, itemId, currentStatus) => {
        const targetOrder = orders.find(o => o.id === orderId);
        if (targetOrder && targetOrder.status_bayar && targetOrder.status_bayar !== 'Lunas') {
            alert("⚠️ Pembayaran pesanan ini belum diverifikasi lunas oleh kasir! Dapur dilarang memproses makanan sebelum status Lunas.");
            return;
        }

        try {
            setOrders(prevOrders =>
                prevOrders.map(order => {
                    if (order.id !== orderId) return order;
                    return {
                        ...order,
                        items: (order.items || []).map(it => {
                            if (it.id !== itemId) return it;
                            return { ...it, is_done: !currentStatus };
                        })
                    };
                })
            );

            await apiService.toggleOrderItemDone(itemId);
        } catch (err) {
            console.error("Gagal toggle status item:", err);
            fetchActiveOrders();
        }
    };

    const totalAntrean = orders.length;
    const countMenunggu = orders.filter(o => o.status === 'Menunggu').length;
    const countDimasak = orders.filter(o => o.status === 'Dimasak').length;
    const countSiap = orders.filter(o => o.status === 'Siap').length;

    const displayedOrders = orders.filter(order => {
        if (filterStatus !== 'Semua' && order.status !== filterStatus) {
            return false;
        }

        if (selectedStation !== 'Semua') {
            const hasStationItem = (order.items || []).some(item => {
                const kat = (item.menu?.kategori || '').toLowerCase();
                if (selectedStation === 'Mie') return kat.includes('mie');
                if (selectedStation === 'Dimsum') return kat.includes('dimsum');
                if (selectedStation === 'Minuman') return kat.includes('minum');
                return true;
            });
            if (!hasStationItem) return false;
        }

        return true;
    });

    const statusTabs = [
        { id: 'Semua', label: `Semua (${totalAntrean})`, activeClassName: 'bg-white text-slate-900 shadow-sm' },
        { id: 'Menunggu', label: `Menunggu (${countMenunggu})`, activeClassName: 'bg-white text-[#b81d24] shadow-sm' },
        { id: 'Dimasak', label: `Dimasak (${countDimasak})`, activeClassName: 'bg-white text-orange-600 shadow-sm' },
        { id: 'Siap', label: `Siap Saji (${countSiap})`, activeClassName: 'bg-white text-emerald-600 shadow-sm' },
    ];

    const stationTabs = [
        { id: 'Semua', label: 'Semua Stasiun', activeClassName: 'bg-slate-800 text-white shadow-sm' },
        { id: 'Mie', label: 'Stasiun Wajan (Mie)', icon: Flame, activeClassName: 'bg-[#b81d24] text-white shadow-sm' },
        { id: 'Dimsum', label: 'Dimsum & Kukusan', icon: Utensils, activeClassName: 'bg-orange-600 text-white shadow-sm' },
        { id: 'Minuman', label: 'Bar Minuman', icon: Coffee, activeClassName: 'bg-blue-600 text-white shadow-sm' },
    ];

    const headerActions = (
        <>
            <AdminTabGroup
                tabs={statusTabs}
                activeTab={filterStatus}
                onChange={setFilterStatus}
            />
            <button
                type="button"
                onClick={() => {
                    const nextState = !isMuted;
                    setIsMuted(nextState);
                    if (!nextState) playChime();
                }}
                className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                    isMuted
                        ? 'bg-slate-100 text-slate-400 border-slate-200 hover:bg-slate-200'
                        : 'bg-red-50 text-[#b81d24] border-red-200 hover:bg-red-100'
                }`}
                title={isMuted ? "Suara Dapur Dinonaktifkan" : "Suara Dapur Aktif (Bel Otomatis)"}
            >
                {isMuted ? <VolumeX size={15} /> : <Volume2 size={15} className="text-[#b81d24] animate-pulse" />}
                <span className="hidden sm:inline">{isMuted ? 'Muted' : 'Bel On'}</span>
            </button>
            <AdminRefreshButton onClick={fetchActiveOrders} isLoading={isLoading} title="Refresh Pesanan" />
        </>
    );

    const waiterBanner = waiterCalls.length > 0 && (
        <div className="bg-red-600 text-white px-5 py-2.5 flex items-center justify-between gap-3 shadow-md animate-pulse flex-shrink-0 print:hidden">
            <div className="flex items-center gap-2 text-xs font-extrabold flex-wrap">
                <Bell size={16} className="animate-bounce" />
                <span>PANGGILAN BANTUAN PELAYAN ({waiterCalls.length} Meja):</span>
                <div className="flex gap-2 flex-wrap">
                    {waiterCalls.map((call) => (
                        <span key={call.id} className="bg-white text-red-700 px-2.5 py-0.5 rounded-lg text-xs font-black shadow-sm flex items-center gap-1.5">
                            {call.meja}: "{call.alasan}"
                            <button
                                type="button"
                                onClick={() => handleResolveCall(call.id)}
                                className="ml-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded px-1.5 py-0.5 text-[10px] font-bold cursor-pointer"
                                title="Tandai Sudah Didatangi"
                            >
                                ✓ Datangi
                            </button>
                        </span>
                    ))}
                </div>
            </div>
            <span className="text-[10px] uppercase font-bold tracking-wider opacity-90 hidden md:inline">
                Klik 'Datangi' jika staf sudah melayani
            </span>
        </div>
    );

    const stationSubHeader = (
        <>
            <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">Stasiun Koki:</span>
                <AdminTabGroup
                    tabs={stationTabs}
                    activeTab={selectedStation}
                    onChange={setSelectedStation}
                />
            </div>

            <div className="flex items-center gap-3 text-xs font-bold text-slate-500">
                <span>Menunggu: <strong className="text-[#b81d24]">{countMenunggu}</strong></span>
                <span>•</span>
                <span>Dimasak: <strong className="text-orange-600">{countDimasak}</strong></span>
                <span>•</span>
                <span>Siap: <strong className="text-emerald-600">{countSiap}</strong></span>
            </div>
        </>
    );

    return (
        <AdminLayout
            activeScreen="admin-dashboard"
            onNavigate={onNavigate}
            title="Kitchen Display System (KDS)"
            subtitle="Outlet Teuku Umar • Layar Monitor Antrean Dapur"
            badgeText="LIVE DAPUR"
            badgeTone="red"
            headerActions={headerActions}
            banner={waiterBanner}
            subHeader={stationSubHeader}
            sidebarStatusTitle="Dapur Aktif"
            sidebarStatusText="PostgreSQL Sync Realtime"
            contentClassName="p-5"
        >
            {isLoading && <AdminLoadingState message="Memuat antrean dapur dari server Golang..." />}

            {!isLoading && displayedOrders.length === 0 && (
                <AdminEmptyState
                    icon={ChefHat}
                    title="Dapur Sedang Santai"
                    description={`Belum ada tiket pesanan dengan filter status "${filterStatus}" dan stasiun "${selectedStation}". Pesanan baru dari HP pelanggan akan otomatis berbunyi di sini!`}
                />
            )}

            {!isLoading && displayedOrders.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-start">
                    {displayedOrders.map((order) => {
                        const isUpdating = updatingId === order.id;
                        const isCooking = order.status === 'Dimasak';
                        const isReady = order.status === 'Siap';
                        const isWaiting = order.status === 'Menunggu';
                        const isUnpaid = order.status_bayar && order.status_bayar !== 'Lunas';
                        const isQrisVerify = order.status_bayar === 'Menunggu Verifikasi';

                        const timeFormatted = order.created_at
                            ? new Date(order.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
                            : 'Baru saja';

                        const totalItems = (order.items || []).length;
                        const doneItemsCount = (order.items || []).filter(it => it.is_done).length;
                        const isAllItemsDone = totalItems > 0 && doneItemsCount === totalItems;

                        return (
                            <div
                                key={order.id}
                                className={`bg-white rounded-2xl shadow-sm border overflow-hidden flex flex-col transition-all duration-200 ${
                                    isCooking
                                        ? 'border-orange-400 ring-2 ring-orange-200'
                                        : isReady
                                            ? 'border-emerald-400 ring-2 ring-emerald-200'
                                            : 'border-slate-200'
                                }`}
                            >
                                {/* Card Header */}
                                <div
                                    className={`p-3.5 border-b flex justify-between items-center ${
                                        isCooking
                                            ? 'bg-orange-50 border-orange-200 text-orange-900'
                                            : isReady
                                                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                                : 'bg-slate-800 text-white border-slate-900'
                                    }`}
                                >
                                    <div className="flex items-center gap-2">
                                        <span className="text-base font-black tracking-wide">
                                            {order.nomor_antrean || `#B-${order.id}`}
                                        </span>
                                        <span className={`text-[10px] font-medium ${isCooking || isReady ? 'text-slate-500' : 'text-slate-300'}`}>
                                            Order #{order.id}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <div className="flex items-center gap-1 font-bold text-xs">
                                            <Clock size={13} /> {timeFormatted}
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setTicketToPrint(order)}
                                            className={`p-1.5 rounded-lg transition cursor-pointer ${
                                                isCooking || isReady
                                                    ? 'hover:bg-slate-200/80 text-slate-700'
                                                    : 'hover:bg-slate-700 text-slate-200'
                                            }`}
                                            title="Cetak Tiket Dapur (Thermal)"
                                        >
                                            <Printer size={15} />
                                        </button>
                                    </div>
                                </div>

                                {/* Info Meja & Tamu */}
                                <div className="p-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                                    <div className="flex items-center gap-2">
                                        <div className="bg-red-100 text-[#b81d24] p-1.5 rounded-lg">
                                            <User size={16} />
                                        </div>
                                        <div>
                                            <p className="text-[9px] font-bold text-slate-400 uppercase leading-none">LOKASI MEJA</p>
                                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                                <p className="text-sm font-black text-slate-800 leading-tight">{order.meja}</p>
                                                {order.nama_pelanggan && (
                                                    <span className="text-[10px] font-bold bg-red-50 text-[#b81d24] px-1.5 py-0.5 rounded border border-red-100">
                                                        👤 {order.nama_pelanggan}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex flex-col items-end gap-1">
                                        <span className="bg-blue-50 text-blue-700 text-[9px] font-bold px-2 py-0.5 rounded">
                                            {order.jumlah_tamu || 2} Org
                                        </span>
                                        <span className={`text-[9px] font-bold px-2 py-0.5 rounded ${
                                            isUnpaid
                                                ? 'bg-amber-100 text-amber-800 font-extrabold animate-pulse'
                                                : 'bg-emerald-50 text-emerald-700'
                                        }`}>
                                            {isQrisVerify ? '🟡 Verifikasi QRIS' : isUnpaid ? '🟡 Belum Bayar' : '🟢 Lunas'}
                                        </span>
                                    </div>
                                </div>

                                {/* Progress Checklist Bar */}
                                {totalItems > 0 && (
                                    <div className="px-3.5 pt-2.5 pb-1 flex justify-between items-center text-[10px] font-bold">
                                        <span className="text-slate-400">Progres Racik: {doneItemsCount}/{totalItems} Item</span>
                                        {isAllItemsDone && <span className="text-emerald-600">Selesai Diracik</span>}
                                    </div>
                                )}

                                {/* Daftar Menu yang Dipesan */}
                                <div className="p-3 space-y-2 flex-1 divide-y divide-slate-100">
                                    {(order.items || []).map((item, idx) => {
                                        const isItemDone = Boolean(item.is_done);
                                        const kat = (item.menu?.kategori || '').toLowerCase();
                                        const isMatchingStation = selectedStation === 'Semua' ||
                                            (selectedStation === 'Mie' && kat.includes('mie')) ||
                                            (selectedStation === 'Dimsum' && kat.includes('dimsum')) ||
                                            (selectedStation === 'Minuman' && kat.includes('minum'));

                                        return (
                                            <div
                                                key={item.id || idx}
                                                onClick={() => handleToggleItemDone(order.id, item.id, isItemDone)}
                                                className={`pt-2 first:pt-0 cursor-pointer rounded-xl p-2 transition-colors ${
                                                    isItemDone
                                                        ? 'bg-emerald-50/50 opacity-60'
                                                        : 'hover:bg-slate-50'
                                                } ${!isMatchingStation ? 'opacity-40' : ''}`}
                                            >
                                                <div className="flex items-start gap-2">
                                                    <button
                                                        type="button"
                                                        className={`mt-0.5 p-0.5 rounded transition ${
                                                            isItemDone ? 'text-emerald-600' : 'text-slate-400 hover:text-slate-600'
                                                        }`}
                                                    >
                                                        {isItemDone ? (
                                                            <CheckSquare size={17} className="text-emerald-600 fill-emerald-100" />
                                                        ) : (
                                                            <Square size={17} />
                                                        )}
                                                    </button>
                                                    <div className="flex-1">
                                                        <h4 className={`text-xs font-bold leading-snug ${
                                                            isItemDone ? 'line-through text-slate-500' : 'text-slate-800'
                                                        }`}>
                                                            <span className="text-[#b81d24] font-black mr-1 text-sm">{item.qty}x</span>
                                                            {item.menu?.nama || `Menu #${item.menu_id}`}
                                                        </h4>

                                                        <div className="flex items-center gap-1.5 mt-1">
                                                            {item.level_pedas > 0 ? (
                                                                <span className="bg-red-600 text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded">
                                                                    🔥 Lv {item.level_pedas}
                                                                </span>
                                                            ) : (
                                                                <span className="bg-slate-100 text-slate-500 text-[9px] font-medium px-1.5 py-0.5 rounded">
                                                                    Standar
                                                                </span>
                                                            )}
                                                            {item.menu?.kategori && (
                                                                <span className="text-[9px] bg-slate-100 text-slate-600 font-bold px-1.5 py-0.5 rounded">
                                                                    {item.menu.kategori}
                                                                </span>
                                                            )}
                                                        </div>

                                                        {item.catatan && (
                                                            <p className="text-[10px] text-amber-700 bg-amber-50 rounded px-1.5 py-0.5 mt-1 font-medium inline-block">
                                                                Catatan: "{item.catatan}"
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>

                                {order.catatan_meja && (
                                    <div className="mx-3 mb-2 p-2 bg-orange-50 border border-orange-100 rounded-xl text-[10px] text-orange-800">
                                        <span className="font-bold">Catatan Meja:</span> "{order.catatan_meja}"
                                    </div>
                                )}

                                {/* Footer Tombol Aksi Koki */}
                                <div className="p-3 border-t border-slate-100 bg-slate-50 space-y-2">
                                    {isWaiting && isUnpaid && (
                                        <div className="space-y-1.5">
                                            <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl p-2 flex items-center justify-between text-[11px] font-bold">
                                                <div className="flex items-center gap-1.5">
                                                    <Lock size={14} className="text-amber-600 flex-shrink-0" />
                                                    <span>{isQrisVerify ? 'Menunggu Verifikasi QRIS' : 'Menunggu Bayar Kasir'}</span>
                                                </div>
                                                <span className="text-[9px] bg-amber-200/90 text-amber-900 px-1.5 py-0.5 rounded font-extrabold uppercase">
                                                    Belum Lunas
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                disabled
                                                className="w-full bg-slate-100 border border-slate-200 text-slate-400 font-bold py-2.5 rounded-xl text-xs flex justify-center items-center gap-1.5 cursor-not-allowed select-none"
                                            >
                                                <Lock size={14} /> Terkunci (Belum Bayar)
                                            </button>
                                        </div>
                                    )}

                                    {isWaiting && !isUnpaid && (
                                        <button
                                            type="button"
                                            onClick={() => handleUpdateStatus(order.id, 'Dimasak')}
                                            disabled={isUpdating}
                                            className="w-full bg-orange-600 hover:bg-orange-700 text-white font-bold py-2.5 rounded-xl text-xs flex justify-center items-center gap-1.5 shadow-sm transition cursor-pointer"
                                        >
                                            <ChefHat size={15} /> Mulai Masak (Ambil Tiket)
                                        </button>
                                    )}

                                    {isCooking && (
                                        <button
                                            type="button"
                                            onClick={() => handleUpdateStatus(order.id, 'Siap')}
                                            disabled={isUpdating}
                                            className="w-full bg-[#b81d24] hover:bg-red-800 text-white font-bold py-2.5 rounded-xl text-xs flex justify-center items-center gap-1.5 shadow-sm transition cursor-pointer"
                                        >
                                            <CheckSquare size={15} /> Tandai Siap Saji
                                        </button>
                                    )}

                                    {isReady && (
                                        <button
                                            type="button"
                                            onClick={() => handleUpdateStatus(order.id, 'Selesai')}
                                            disabled={isUpdating}
                                            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl text-xs flex justify-center items-center gap-1.5 shadow-sm transition cursor-pointer"
                                        >
                                            <ConciergeBell size={15} /> Selesaikan Pesanan (Diantar)
                                        </button>
                                    )}

                                    {!isWaiting && !isCooking && !isReady && (
                                        <div className="space-y-1.5">
                                            <div className="text-center py-1 text-[11px] font-bold text-red-600 bg-red-50 rounded-lg border border-red-100">
                                                Status Tiket: {order.status || 'Dibatalkan'}
                                            </div>
                                            <div className="grid grid-cols-2 gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => handleUpdateStatus(order.id, 'Dimasak')}
                                                    disabled={isUpdating}
                                                    className="py-2 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl text-[11px] flex justify-center items-center gap-1 transition cursor-pointer"
                                                >
                                                    <ChefHat size={13} /> Mulai Masak
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleUpdateStatus(order.id, 'Selesai')}
                                                    disabled={isUpdating}
                                                    className="py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-xl text-[11px] flex justify-center items-center gap-1 transition cursor-pointer"
                                                >
                                                    Arsipkan Selesai
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Modal Cetak Tiket Dapur */}
            <AdminModal
                isOpen={Boolean(ticketToPrint)}
                onClose={() => setTicketToPrint(null)}
                title="Tiket Dapur Thermal"
                subtitle="Preview cetak untuk printer dapur 58mm / 80mm"
                headerTone="dark"
                maxWidth="max-w-sm"
            >
                {ticketToPrint && (
                    <>
                        <div className="p-6 bg-slate-100">
                            <div
                                id="thermal-kitchen-ticket"
                                className="bg-white p-5 rounded-lg shadow-sm border border-slate-300 font-mono text-slate-900 text-xs leading-relaxed"
                            >
                                <div className="text-center border-b border-dashed border-slate-400 pb-2 mb-2">
                                    <h4 className="font-black text-sm tracking-wider">TIKET DAPUR GACOAN</h4>
                                    <p className="text-[10px]">Outlet Teuku Umar</p>
                                </div>

                                <div className="space-y-0.5 mb-2 text-[11px]">
                                    <div className="flex justify-between font-bold">
                                        <span>ANTREAN : {ticketToPrint.nomor_antrean || `#B-${ticketToPrint.id}`}</span>
                                        <span>{ticketToPrint.meja}</span>
                                    </div>
                                    <div className="flex justify-between text-slate-600 text-[10px]">
                                        <span>Order #{ticketToPrint.id}</span>
                                        <span>
                                            {ticketToPrint.created_at
                                                ? new Date(ticketToPrint.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
                                                : 'Baru saja'}
                                        </span>
                                    </div>
                                    <div className="text-[10px] text-slate-600">
                                        {ticketToPrint.nama_pelanggan && <span className="font-bold text-slate-900">👤 {ticketToPrint.nama_pelanggan} • </span>}
                                        Tamu: {ticketToPrint.jumlah_tamu || 2} Orang • {ticketToPrint.metode_bayar || 'QRIS'}
                                    </div>
                                </div>

                                <div className="border-t border-b border-dashed border-slate-400 py-2 space-y-2 my-2">
                                    {(ticketToPrint.items || []).map((item, idx) => (
                                        <div key={idx} className="space-y-0.5">
                                            <div className="flex justify-between items-start font-bold">
                                                <span className="text-[12px]">{item.qty}x {item.menu?.nama || `Menu #${item.menu_id}`}</span>
                                                <span className="text-[10px] font-normal border border-slate-400 px-1 rounded">
                                                    [ ]
                                                </span>
                                            </div>
                                            {item.level_pedas > 0 && (
                                                <div className="text-[11px] font-black text-red-700 pl-4">
                                                    ** LEVEL {item.level_pedas} **
                                                </div>
                                            )}
                                            {item.catatan && (
                                                <div className="text-[10px] italic text-slate-600 pl-4">
                                                    Note: "{item.catatan}"
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>

                                {ticketToPrint.catatan_meja && (
                                    <div className="border-b border-dashed border-slate-400 pb-2 mb-2 text-[10px]">
                                        <span className="font-bold">NOTE MEJA:</span> {ticketToPrint.catatan_meja}
                                    </div>
                                )}

                                <div className="text-center text-[9px] text-slate-500 pt-1">
                                    *** SIAPKAN TEPAT WAKTU & RAPI ***
                                </div>
                            </div>
                        </div>

                        <div className="p-4 bg-white border-t border-slate-200 flex gap-3">
                            <AdminSecondaryButton onClick={() => setTicketToPrint(null)} className="flex-1 py-2.5">
                                Tutup
                            </AdminSecondaryButton>
                            <AdminPrimaryButton onClick={() => window.print()} className="flex-1 py-2.5">
                                <Printer size={15} /> Cetak (Thermal)
                            </AdminPrimaryButton>
                        </div>
                    </>
                )}
            </AdminModal>
        </AdminLayout>
    );
}
