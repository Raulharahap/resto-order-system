import { useState, useEffect } from 'react';
import { authStorage } from '../../services/api';
import {
    MonitorPlay, LayoutDashboard, CreditCard, Settings,
    Ticket, QrCode, BarChart3, ExternalLink, LogOut,
    Clock, Menu, X, Users, ShieldCheck
} from 'lucide-react';

const NAV_ITEMS = [
    { id: 'admin-dashboard', label: 'Dashboard Dapur', icon: LayoutDashboard, roles: ['owner', 'kasir', 'dapur'] },
    { id: 'admin-cashier', label: 'Kasir & Pembayaran', icon: CreditCard, roles: ['owner', 'kasir'] },
    { id: 'admin-menu-management', label: 'Manajemen Menu & Stok', icon: Settings, roles: ['owner'] },
    { id: 'admin-vouchers', label: 'Kupon & Diskon', icon: Ticket, roles: ['owner'] },
    { id: 'admin-table-qr', label: 'Cetak Standee QR Meja', icon: QrCode, roles: ['owner'] },
    { id: 'admin-reports', label: 'Laporan & Omset', icon: BarChart3, roles: ['owner'] },
    { id: 'admin-users', label: 'Kelola Staf & Akun', icon: Users, roles: ['owner'] },
];

const ROLE_BADGE_STYLE = {
    owner: 'bg-red-100 text-[#b81d24] border-red-200',
    kasir: 'bg-blue-100 text-blue-700 border-blue-200',
    dapur: 'bg-orange-100 text-orange-700 border-orange-200',
};

const BADGE_TONES = {
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    red: 'bg-red-50 text-[#b81d24] border-red-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    slate: 'bg-slate-100 text-slate-600 border-slate-200',
};

const STATUS_DOTS = {
    emerald: 'bg-emerald-500',
    amber: 'bg-amber-500',
    red: 'bg-red-500',
};

export default function AdminLayout({
    activeScreen,
    onNavigate,
    title,
    subtitle,
    badgeText,
    badgeTone = 'emerald',
    headerActions = null,
    subHeader = null,
    banner = null,
    sidebarStatusTitle = 'SISTEM ONLINE',
    sidebarStatusText = 'PostgreSQL Sync Realtime',
    sidebarStatusTone = 'emerald',
    showClock = true,
    customerLinkHref = '/?meja=18',
    customerLinkLabel = 'Buka Web Pelanggan',
    contentClassName = 'p-6 space-y-6',
    children,
}) {
    const [currentTime, setCurrentTime] = useState(() =>
        new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    );
    const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

    useEffect(() => {
        if (!showClock) return;
        const timer = setInterval(() => {
            setCurrentTime(
                new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
            );
        }, 1000);
        return () => clearInterval(timer);
    }, [showClock]);

    const handleNavClick = (screenId) => {
        setIsMobileSidebarOpen(false);
        if (onNavigate) onNavigate(screenId);
    };

    const dotColor = STATUS_DOTS[sidebarStatusTone] || STATUS_DOTS.emerald;
    const badgeClass = BADGE_TONES[badgeTone] || BADGE_TONES.emerald;
    const currentUser = authStorage.getUser();
    const userRole = (currentUser?.role || 'owner').toLowerCase();
    const visibleNavItems = NAV_ITEMS.filter((item) => item.roles.includes(userRole));
    const roleBadgeClass = ROLE_BADGE_STYLE[userRole] || ROLE_BADGE_STYLE.owner;

    const sidebarContent = (
        <>
            <div>
                {/* Logo & Portal Title */}
                <div className="px-5 py-4 flex items-center justify-between border-b border-slate-100">
                    <div className="flex items-center gap-3">
                        <div className="bg-[#b81d24] p-2 rounded-xl text-white shadow-sm">
                            <MonitorPlay size={22} />
                        </div>
                        <div>
                            <h1 className="font-extrabold text-sm tracking-wide text-[#b81d24] leading-tight">GACOAN KDS</h1>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                                Admin & POS Portal
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setIsMobileSidebarOpen(false)}
                        className="lg:hidden p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                        aria-label="Tutup menu"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Navigasi Modul */}
                <div className="p-3 space-y-1">
                    <p className="text-[10px] font-bold text-slate-400 px-3 pt-1 pb-1.5 uppercase tracking-wider">
                        Modul Operasional
                    </p>

                    {visibleNavItems.map((item) => {
                        const Icon = item.icon;
                        const isActive = activeScreen === item.id;
                        return (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => handleNavClick(item.id)}
                                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition cursor-pointer text-left ${
                                    isActive
                                        ? 'bg-[#b81d24] text-white font-bold shadow-md shadow-red-600/20'
                                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium'
                                }`}
                            >
                                <Icon size={18} className={isActive ? 'text-white' : 'text-slate-500'} />
                                <span className="truncate">{item.label}</span>
                            </button>
                        );
                    })}

                    <p className="text-[10px] font-bold text-slate-400 px-3 pt-4 pb-1.5 uppercase tracking-wider">
                        Akses Pelanggan
                    </p>
                    <a
                        href={customerLinkHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full flex items-center justify-between text-slate-600 hover:bg-red-50 hover:text-[#b81d24] px-3.5 py-2.5 rounded-xl font-medium text-sm transition cursor-pointer text-left"
                    >
                        <div className="flex items-center gap-3 min-w-0">
                            <QrCode size={18} className="text-[#b81d24] flex-shrink-0" />
                            <span className="truncate">{customerLinkLabel}</span>
                        </div>
                        <ExternalLink size={14} className="text-slate-400 flex-shrink-0" />
                    </a>
                </div>
            </div>

            {/* Footer Status, Akun Staf & Logout */}
            <div className="p-4 border-t border-slate-100 bg-slate-50/70 space-y-3">
                {currentUser && (
                    <div className="bg-white border border-slate-200/80 rounded-xl p-2.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                            <div className="w-7 h-7 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center flex-shrink-0">
                                <ShieldCheck size={14} />
                            </div>
                            <div className="min-w-0">
                                <p className="text-[11px] font-extrabold text-slate-800 truncate">{currentUser.nama}</p>
                                <p className="text-[10px] text-slate-400 truncate">@{currentUser.username}</p>
                            </div>
                        </div>
                        <span className={`px-2 py-0.5 rounded-md border text-[9px] font-extrabold uppercase flex-shrink-0 ${roleBadgeClass}`}>
                            {userRole}
                        </span>
                    </div>
                )}

                <div>
                    <div className="flex items-center gap-2">
                        <span className="relative flex h-2.5 w-2.5">
                            <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${dotColor} opacity-75`}></span>
                            <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${dotColor}`}></span>
                        </span>
                        <span className="text-[11px] font-extrabold text-slate-700 uppercase tracking-wide">
                            {sidebarStatusTitle}
                        </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 pl-4">{sidebarStatusText}</p>
                </div>

                <button
                    type="button"
                    onClick={() => handleNavClick('admin-login')}
                    className="w-full flex items-center justify-center gap-2 bg-white hover:bg-red-50 border border-slate-200 hover:border-red-200 text-slate-600 hover:text-[#b81d24] px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer"
                >
                    <LogOut size={14} /> Keluar / Kunci Layar
                </button>
            </div>
        </>
    );

    return (
        <div className="min-h-screen bg-slate-100 flex font-sans text-slate-800">
            {/* Mobile Drawer Overlay */}
            {isMobileSidebarOpen && (
                <div
                    onClick={() => setIsMobileSidebarOpen(false)}
                    className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs lg:hidden print:hidden"
                />
            )}

            {/* Sidebar Desktop & Mobile Drawer */}
            <aside
                className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col justify-between flex-shrink-0 transition-transform duration-200 lg:static lg:translate-x-0 print:hidden ${
                    isMobileSidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
                }`}
            >
                {sidebarContent}
            </aside>

            {/* Area Konten Utama */}
            <main className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden bg-slate-50/70">
                {/* Top Header Seragam */}
                <header className="bg-white border-b border-slate-200 px-5 py-3.5 flex flex-wrap justify-between items-center gap-3 flex-shrink-0 shadow-2xs print:hidden">
                    <div className="flex items-center gap-3 min-w-0">
                        <button
                            type="button"
                            onClick={() => setIsMobileSidebarOpen(true)}
                            className="lg:hidden p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                            aria-label="Buka menu navigasi"
                        >
                            <Menu size={18} />
                        </button>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                                <h2 className="text-base font-extrabold text-slate-900 tracking-tight leading-tight">
                                    {title}
                                </h2>
                                {badgeText && (
                                    <span className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold uppercase tracking-wider ${badgeClass}`}>
                                        {badgeText}
                                    </span>
                                )}
                            </div>
                            {subtitle && (
                                <p className="text-xs text-slate-500 font-medium mt-0.5 truncate">{subtitle}</p>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-2.5 flex-wrap">
                        {headerActions}
                        {showClock && (
                            <div className="flex items-center gap-1.5 bg-slate-100 border border-slate-200/80 px-3 py-2 rounded-xl text-xs font-black text-slate-700 tabular-nums">
                                <Clock size={14} className="text-[#b81d24]" />
                                <span>{currentTime}</span>
                            </div>
                        )}
                    </div>
                </header>

                {/* Banner Opsional (misal Panggilan Pelayan KDS) */}
                {banner}

                {/* Sub-header Opsional (Toolbar Filter / Search) */}
                {subHeader && (
                    <div className="bg-white border-b border-slate-200 px-5 py-3 flex flex-wrap items-center justify-between gap-3 flex-shrink-0 print:hidden">
                        {subHeader}
                    </div>
                )}

                {/* Body Konten Scrollable */}
                <div className={`flex-1 overflow-y-auto ${contentClassName}`}>
                    {children}
                </div>
            </main>
        </div>
    );
}
