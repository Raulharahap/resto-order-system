import { RefreshCw, Search, X } from 'lucide-react';

export function AdminCard({ children, className = '' }) {
    return (
        <div className={`bg-white rounded-2xl border border-slate-200 shadow-sm ${className}`}>
            {children}
        </div>
    );
}

const STAT_ACCENTS = {
    default: {
        border: 'border-slate-200',
        label: 'text-slate-400',
        value: 'text-slate-900',
        iconWrap: 'bg-slate-100 text-slate-600',
    },
    red: {
        border: 'border-slate-200 border-t-4 border-t-[#b81d24]',
        label: 'text-[#b81d24]',
        value: 'text-[#b81d24]',
        iconWrap: 'bg-red-50 text-[#b81d24]',
    },
    orange: {
        border: 'border-slate-200 border-t-4 border-t-orange-500',
        label: 'text-orange-600',
        value: 'text-slate-900',
        iconWrap: 'bg-orange-50 text-orange-600',
    },
    emerald: {
        border: 'border-slate-200 border-t-4 border-t-emerald-500',
        label: 'text-emerald-600',
        value: 'text-emerald-600',
        iconWrap: 'bg-emerald-50 text-emerald-600',
    },
    blue: {
        border: 'border-slate-200 border-t-4 border-t-blue-500',
        label: 'text-blue-600',
        value: 'text-slate-900',
        iconWrap: 'bg-blue-50 text-blue-600',
    },
    amber: {
        border: 'border-slate-200 border-t-4 border-t-amber-500',
        label: 'text-amber-600',
        value: 'text-slate-900',
        iconWrap: 'bg-amber-50 text-amber-600',
    },
};

export function AdminStatCard({
    label,
    value,
    unit = null,
    hint = null,
    hintClassName = 'text-slate-500',
    icon: Icon = null,
    accent = 'default',
    children = null,
}) {
    const theme = STAT_ACCENTS[accent] || STAT_ACCENTS.default;

    return (
        <div className={`bg-white p-5 rounded-2xl border shadow-sm relative overflow-hidden ${theme.border}`}>
            <div className="flex justify-between items-start gap-3">
                <div className="min-w-0">
                    <p className={`text-[10px] font-extrabold uppercase tracking-wider mb-1 ${theme.label}`}>
                        {label}
                    </p>
                    {children ? (
                        children
                    ) : (
                        <h3 className={`text-2xl font-black leading-tight ${theme.value}`}>
                            {value}{' '}
                            {unit && <span className="text-xs font-bold text-slate-400">{unit}</span>}
                        </h3>
                    )}
                    {hint && (
                        <p className={`text-[11px] font-semibold mt-1.5 ${hintClassName}`}>
                            {hint}
                        </p>
                    )}
                </div>
                {Icon && (
                    <div className={`p-2.5 rounded-xl flex-shrink-0 ${theme.iconWrap}`}>
                        <Icon size={20} />
                    </div>
                )}
            </div>
        </div>
    );
}

export function AdminSearchInput({ value, onChange, placeholder = 'Cari data...', className = '' }) {
    return (
        <div className={`relative flex-1 max-w-sm ${className}`}>
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
                type="text"
                placeholder={placeholder}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 placeholder:text-slate-400 outline-none focus:bg-white focus:border-[#b81d24] transition"
            />
            {value && (
                <button
                    type="button"
                    onClick={() => onChange('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label="Hapus pencarian"
                >
                    <X size={14} />
                </button>
            )}
        </div>
    );
}

export function AdminTabGroup({ tabs = [], activeTab, onChange, className = '' }) {
    return (
        <div className={`flex bg-slate-100 p-1 rounded-xl gap-1 flex-wrap ${className}`}>
            {tabs.map((tab) => {
                const isActive = activeTab === tab.id;
                const Icon = tab.icon;
                const activeClasses = tab.activeClassName || 'bg-white text-slate-900 shadow-sm';
                const inactiveClasses = tab.inactiveClassName || 'text-slate-600 hover:text-slate-900';

                return (
                    <button
                        key={tab.id}
                        type="button"
                        onClick={() => onChange(tab.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                            isActive ? activeClasses : inactiveClasses
                        }`}
                    >
                        {Icon && <Icon size={13} />}
                        <span>{tab.label}</span>
                    </button>
                );
            })}
        </div>
    );
}

export function AdminRefreshButton({ onClick, isLoading = false, label = '', title = 'Refresh Data' }) {
    return (
        <button
            type="button"
            onClick={onClick}
            title={title}
            className="flex items-center gap-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer"
        >
            <RefreshCw size={15} className={isLoading ? 'animate-spin text-[#b81d24]' : 'text-slate-500'} />
            {label && <span>{label}</span>}
        </button>
    );
}

export function AdminPrimaryButton({
    children,
    onClick,
    type = 'button',
    disabled = false,
    className = '',
}) {
    return (
        <button
            type={type}
            onClick={onClick}
            disabled={disabled}
            className={`flex items-center justify-center gap-1.5 bg-[#b81d24] hover:bg-red-800 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-md shadow-red-600/20 transition cursor-pointer active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
        >
            {children}
        </button>
    );
}

export function AdminSecondaryButton({
    children,
    onClick,
    type = 'button',
    disabled = false,
    className = '',
}) {
    return (
        <button
            type={type}
            onClick={onClick}
            disabled={disabled}
            className={`flex items-center justify-center gap-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer disabled:opacity-50 ${className}`}
        >
            {children}
        </button>
    );
}

export function AdminModal({
    isOpen,
    onClose,
    title,
    subtitle = '',
    headerTone = 'red',
    maxWidth = 'max-w-md',
    children,
}) {
    if (!isOpen) return null;

    const headerBg =
        headerTone === 'dark'
            ? 'bg-slate-900 text-white'
            : 'bg-[#b81d24] text-white';

    return (
        <div
            onClick={onClose}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 cursor-pointer print:hidden"
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className={`bg-white w-full ${maxWidth} rounded-2xl overflow-hidden shadow-2xl cursor-default flex flex-col max-h-[92vh]`}
            >
                <div className={`${headerBg} px-5 py-4 flex justify-between items-center flex-shrink-0`}>
                    <div>
                        <h3 className="font-extrabold text-sm sm:text-base">{title}</h3>
                        {subtitle && (
                            <p className={`text-xs mt-0.5 ${headerTone === 'dark' ? 'text-slate-300' : 'text-red-100'}`}>
                                {subtitle}
                            </p>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1.5 hover:bg-white/20 rounded-lg text-white/90 hover:text-white transition cursor-pointer"
                        aria-label="Tutup modal"
                    >
                        <X size={18} />
                    </button>
                </div>
                <div className="overflow-y-auto flex-1">
                    {children}
                </div>
            </div>
        </div>
    );
}

export function AdminLoadingState({ message = 'Memuat data dari server...' }) {
    return (
        <div className="text-center py-20 text-slate-400 font-bold text-xs flex flex-col items-center gap-2">
            <RefreshCw size={20} className="animate-spin text-[#b81d24]" />
            <span>{message}</span>
        </div>
    );
}

export function AdminEmptyState({ icon: Icon, title, description }) {
    return (
        <div className="text-center py-20 space-y-2.5 bg-white rounded-2xl border border-slate-200 p-8">
            {Icon && (
                <div className="w-14 h-14 bg-slate-50 rounded-2xl mx-auto flex items-center justify-center border border-slate-200 text-slate-400">
                    <Icon size={28} />
                </div>
            )}
            <h3 className="font-extrabold text-slate-700 text-sm">{title}</h3>
            {description && (
                <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                    {description}
                </p>
            )}
        </div>
    );
}
