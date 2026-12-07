import { useState, useEffect } from 'react';
import { apiService } from '../services/api';
import AdminLayout from '../components/admin/AdminLayout';
import {
    AdminCard,
    AdminRefreshButton,
    AdminPrimaryButton,
    AdminSecondaryButton,
    AdminModal,
    AdminLoadingState,
    AdminEmptyState,
} from '../components/admin/AdminUi';
import { Ticket, Plus, Trash2, AlertCircle } from 'lucide-react';

export default function AdminVouchers({ onNavigate }) {
    const [vouchers, setVouchers] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    const [newVoucher, setNewVoucher] = useState({
        kode: '',
        judul: '',
        tipe: 'percent',
        nilai: 10,
        min_belanja: 30000,
        max_potongan: 15000
    });

    const fetchVouchers = async () => {
        setIsLoading(true);
        try {
            const res = await apiService.getVouchers();
            setVouchers(res.data || []);
        } catch (err) {
            console.error("Gagal memuat voucher:", err);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        let active = true;
        apiService.getVouchers()
            .then((res) => { if (active) setVouchers(res.data || []); })
            .catch((err) => console.error("Gagal memuat voucher:", err))
            .finally(() => { if (active) setIsLoading(false); });
        return () => { active = false; };
    }, []);

    const handleCreateVoucher = async (e) => {
        e.preventDefault();
        setErrorMsg('');
        setIsSubmitting(true);
        try {
            const payload = {
                kode: newVoucher.kode.toUpperCase().trim(),
                judul: newVoucher.judul.trim(),
                tipe: newVoucher.tipe,
                nilai: parseInt(newVoucher.nilai, 10) || 0,
                min_belanja: parseInt(newVoucher.min_belanja, 10) || 0,
                max_potongan: parseInt(newVoucher.max_potongan, 10) || 0,
                is_active: true
            };
            await apiService.createVoucher(payload);
            setIsAddModalOpen(false);
            setNewVoucher({
                kode: '',
                judul: '',
                tipe: 'percent',
                nilai: 10,
                min_belanja: 30000,
                max_potongan: 15000
            });
            await fetchVouchers();
        } catch (err) {
            setErrorMsg(err.message || 'Gagal membuat voucher');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDeleteVoucher = async (id, kode) => {
        if (!window.confirm(`Yakin ingin menghapus kupon voucher "${kode}"?`)) return;
        try {
            await apiService.deleteVoucher(id);
            await fetchVouchers();
        } catch (err) {
            alert(`Gagal menghapus voucher: ${err.message}`);
        }
    };

    return (
        <AdminLayout
            activeScreen="admin-vouchers"
            onNavigate={onNavigate}
            title="Manajemen Kupon & Voucher Promo"
            subtitle="Outlet Teuku Umar • Atur diskon belanja pelanggan untuk tingkatkan penjualan"
            badgeText="LIVE DATABASE"
            badgeTone="emerald"
            headerActions={
                <>
                    <AdminRefreshButton
                        onClick={fetchVouchers}
                        isLoading={isLoading}
                        title="Refresh Voucher"
                    />
                    <AdminPrimaryButton onClick={() => setIsAddModalOpen(true)}>
                        <Plus size={15} /> Tambah Voucher
                    </AdminPrimaryButton>
                </>
            }
            sidebarStatusTitle="Database PostgreSQL"
            sidebarStatusText={`${vouchers.length} Kupon Terdaftar`}
        >
            {isLoading && <AdminLoadingState message="Memuat daftar voucher promo..." />}

            {!isLoading && vouchers.length === 0 && (
                <AdminEmptyState
                    icon={Ticket}
                    title="Belum Ada Voucher Promo"
                    description='Klik tombol "Tambah Voucher" di kanan atas untuk membuat kode promo pertama Anda.'
                />
            )}

            {!isLoading && vouchers.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {vouchers.map((v) => (
                        <AdminCard
                            key={v.id}
                            className="p-5 hover:shadow-md transition relative overflow-hidden flex flex-col justify-between"
                        >
                            <div className="space-y-3">
                                <div className="flex justify-between items-start gap-2">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <div className="w-10 h-10 rounded-xl bg-red-50 text-[#b81d24] flex items-center justify-center font-black flex-shrink-0 border border-red-100">
                                            <Ticket size={18} />
                                        </div>
                                        <div className="min-w-0">
                                            <h3 className="font-mono font-black text-base text-slate-800 tracking-wider truncate">
                                                {v.kode}
                                            </h3>
                                            <p className="text-[10px] text-slate-400 font-bold uppercase truncate">{v.judul}</p>
                                        </div>
                                    </div>
                                    <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-black px-2 py-0.5 rounded-full flex-shrink-0">
                                        Aktif
                                    </span>
                                </div>

                                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 space-y-1 text-xs">
                                    <div className="flex justify-between">
                                        <span className="text-slate-500">Nominal Potongan:</span>
                                        <span className="font-extrabold text-[#b81d24]">
                                            {v.tipe === 'percent' ? `${v.nilai}% Diskon` : `Rp ${v.nilai.toLocaleString('id-ID')}`}
                                        </span>
                                    </div>
                                    <div className="flex justify-between text-slate-500 text-[11px]">
                                        <span>Min. Belanja:</span>
                                        <span>Rp {v.min_belanja.toLocaleString('id-ID')}</span>
                                    </div>
                                    {v.max_potongan > 0 && (
                                        <div className="flex justify-between text-slate-500 text-[11px]">
                                            <span>Maks. Potongan:</span>
                                            <span>Rp {v.max_potongan.toLocaleString('id-ID')}</span>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="pt-3.5 border-t border-slate-100 flex justify-between items-center mt-3">
                                <span className="text-[10px] text-slate-400 font-medium">
                                    Digunakan di HP Checkout
                                </span>
                                <button
                                    type="button"
                                    onClick={() => handleDeleteVoucher(v.id, v.kode)}
                                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                                    title="Hapus Voucher"
                                >
                                    <Trash2 size={16} />
                                </button>
                            </div>
                        </AdminCard>
                    ))}
                </div>
            )}

            {/* Modal Tambah Voucher */}
            <AdminModal
                isOpen={isAddModalOpen}
                onClose={() => setIsAddModalOpen(false)}
                title="Buat Kupon Diskon Baru"
                subtitle="Voucher langsung aktif dan dapat dipakai pelanggan"
                headerTone="red"
                maxWidth="max-w-md"
            >
                <form onSubmit={handleCreateVoucher} className="p-6 space-y-4">
                    <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Kode Voucher *</label>
                        <input
                            type="text"
                            required
                            placeholder="Contoh: GACOANHEMAT atau JUMATBERKAH"
                            value={newVoucher.kode}
                            onChange={(e) => setNewVoucher({ ...newVoucher, kode: e.target.value.toUpperCase() })}
                            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-black uppercase tracking-wider outline-none focus:border-[#b81d24] focus:bg-white"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Judul / Deskripsi Promo *</label>
                        <input
                            type="text"
                            required
                            placeholder="Contoh: Diskon 15% Spesial Weekend"
                            value={newVoucher.judul}
                            onChange={(e) => setNewVoucher({ ...newVoucher, judul: e.target.value })}
                            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:border-[#b81d24] focus:bg-white"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">Tipe Diskon</label>
                            <select
                                value={newVoucher.tipe}
                                onChange={(e) => setNewVoucher({ ...newVoucher, tipe: e.target.value })}
                                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold outline-none focus:border-[#b81d24]"
                            >
                                <option value="percent">Persentase (%)</option>
                                <option value="nominal">Nominal Rupiah (Rp)</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                {newVoucher.tipe === 'percent' ? 'Persen Diskon (%) *' : 'Nominal Potongan (Rp) *'}
                            </label>
                            <input
                                type="number"
                                required
                                min={1}
                                value={newVoucher.nilai}
                                onChange={(e) => setNewVoucher({ ...newVoucher, nilai: e.target.value })}
                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold outline-none focus:border-[#b81d24]"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">Min. Belanja (Rp)</label>
                            <input
                                type="number"
                                min={0}
                                value={newVoucher.min_belanja}
                                onChange={(e) => setNewVoucher({ ...newVoucher, min_belanja: e.target.value })}
                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold outline-none focus:border-[#b81d24]"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">Maks. Potongan (Rp)</label>
                            <input
                                type="number"
                                min={0}
                                value={newVoucher.max_potongan}
                                onChange={(e) => setNewVoucher({ ...newVoucher, max_potongan: e.target.value })}
                                placeholder="0 jika tak terbatas"
                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold outline-none focus:border-[#b81d24]"
                            />
                        </div>
                    </div>

                    {errorMsg && (
                        <p className="text-xs text-red-600 font-bold flex items-center gap-1">
                            <AlertCircle size={14} /> {errorMsg}
                        </p>
                    )}

                    <div className="pt-2 flex gap-3">
                        <AdminSecondaryButton onClick={() => setIsAddModalOpen(false)} className="flex-1 py-2.5">
                            Batal
                        </AdminSecondaryButton>
                        <AdminPrimaryButton type="submit" disabled={isSubmitting} className="flex-1 py-2.5">
                            {isSubmitting ? 'Menyimpan...' : 'Simpan Voucher'}
                        </AdminPrimaryButton>
                    </div>
                </form>
            </AdminModal>
        </AdminLayout>
    );
}
