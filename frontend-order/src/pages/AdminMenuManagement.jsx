import { useState, useEffect, useRef } from 'react';
import { apiService } from '../services/api';
import AdminLayout from '../components/admin/AdminLayout';
import {
    AdminCard,
    AdminStatCard,
    AdminSearchInput,
    AdminTabGroup,
    AdminRefreshButton,
    AdminPrimaryButton,
    AdminSecondaryButton,
    AdminModal,
    AdminLoadingState,
} from '../components/admin/AdminUi';
import {
    Plus, AlertCircle, Lock, ImageOff, Trash2, UploadCloud,
    Check, Loader2, Pencil, Utensils, PackageCheck, Flame
} from 'lucide-react';

function MenuPhotoUploader({
    gambar,
    onChangeGambar,
    onFileSelect,
    fileInputRef,
    isUploading,
    uploadError,
    accent = 'red',
    uploadHelperText = 'Format JPG, PNG, atau WebP (Disimpan di server Golang)',
}) {
    const hoverClass =
        accent === 'blue'
            ? 'hover:border-blue-400 hover:bg-blue-50/30'
            : 'hover:border-[#b81d24] hover:bg-red-50/30';
    const iconColor = accent === 'blue' ? 'text-blue-600' : 'text-[#b81d24]';
    const focusBorder = accent === 'blue' ? 'focus:border-blue-500' : 'focus:border-[#b81d24]';

    return (
        <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
                Foto / Gambar Menu
            </label>

            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={onFileSelect}
                className="hidden"
            />

            {gambar ? (
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                        <img
                            src={gambar}
                            alt="Preview Menu"
                            className="w-14 h-14 rounded-xl object-cover border border-slate-200 shadow-sm flex-shrink-0"
                        />
                        <div className="min-w-0">
                            <p className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                                <Check size={14} /> Foto Menu Aktif
                            </p>
                            <p className="text-[10px] text-slate-400 truncate max-w-[200px]">
                                {gambar}
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-1.5 flex-shrink-0">
                        <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="px-2.5 py-1.5 text-xs font-bold bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
                        >
                            Ganti
                        </button>
                        <button
                            type="button"
                            onClick={() => onChangeGambar('')}
                            className="px-2 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                        >
                            Hapus
                        </button>
                    </div>
                </div>
            ) : (
                <div
                    onClick={() => fileInputRef.current?.click()}
                    className={`border-2 border-dashed border-slate-300 ${hoverClass} bg-slate-50 rounded-2xl p-4 text-center cursor-pointer transition flex flex-col items-center justify-center gap-1.5`}
                >
                    {isUploading ? (
                        <div className={`flex items-center gap-2 text-xs font-bold py-2 ${iconColor}`}>
                            <Loader2 size={18} className="animate-spin" />
                            <span>Mengunggah foto ke server...</span>
                        </div>
                    ) : (
                        <>
                            <div className={`w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center ${iconColor}`}>
                                <UploadCloud size={20} />
                            </div>
                            <p className="text-xs font-bold text-slate-700">
                                Klik untuk Unggah Foto dari Komputer / HP
                            </p>
                            <p className="text-[10px] text-slate-400">{uploadHelperText}</p>
                        </>
                    )}
                </div>
            )}

            {uploadError && (
                <p className="text-[10px] font-bold text-red-600 mt-1.5 flex items-center gap-1">
                    <AlertCircle size={12} /> {uploadError}
                </p>
            )}

            <div className="mt-2">
                <input
                    type="text"
                    placeholder="Atau tempel URL gambar eksternal di sini..."
                    value={gambar}
                    onChange={(e) => onChangeGambar(e.target.value)}
                    className={`w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-[11px] outline-none ${focusBorder} text-slate-600`}
                />
            </div>
        </div>
    );
}

export default function AdminMenuManagement({ onNavigate }) {
    const [menus, setMenus] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [activeTab, setActiveTab] = useState('Semua');

    // Modal Tambah Menu Baru
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isUploadingImg, setIsUploadingImg] = useState(false);
    const [uploadError, setUploadError] = useState('');
    const fileInputRef = useRef(null);

    const [newMenu, setNewMenu] = useState({
        nama: '',
        kategori: 'Mie',
        harga: 11500,
        stok: 50,
        has_level: false,
        level_options: '1,2,3,4,6,8',
        gambar: ''
    });

    // Modal Edit Menu
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editingMenu, setEditingMenu] = useState(null);
    const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);
    const [isUploadingEditImg, setIsUploadingEditImg] = useState(false);
    const [editUploadError, setEditUploadError] = useState('');
    const editFileInputRef = useRef(null);

    const fetchMenus = async (showSpinner = true) => {
        if (showSpinner) setIsLoading(true);
        try {
            const res = await apiService.getMenus();
            setMenus(res.data || []);
        } catch (err) {
            console.error("Gagal memuat daftar menu:", err);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        let active = true;
        apiService.getMenus()
            .then((res) => { if (active) setMenus(res.data || []); })
            .catch((err) => console.error("Gagal memuat daftar menu:", err))
            .finally(() => { if (active) setIsLoading(false); });
        return () => { active = false; };
    }, []);

    const uploadMenuImage = async (file, onPreview, onSuccess, onError, setUploading) => {
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            onError('Hanya file gambar (JPG, PNG, WebP) yang diperbolehkan');
            return;
        }

        const localPreview = URL.createObjectURL(file);
        onPreview(localPreview);
        setUploading(true);
        onError('');

        try {
            const res = await apiService.uploadImage(file);
            const imgUrl = res.url || res.data?.url || '';
            if (imgUrl) {
                onSuccess(imgUrl);
            } else {
                throw new Error("URL gambar tidak ditemukan pada response upload");
            }
        } catch (err) {
            onError(`Upload gagal: ${err.message}`);
        } finally {
            setUploading(false);
        }
    };

    const handleFileUpload = async (e) => {
        const file = e.target.files?.[0];
        await uploadMenuImage(
            file,
            (preview) => setNewMenu(prev => ({ ...prev, gambar: preview })),
            (url) => setNewMenu(prev => ({ ...prev, gambar: url })),
            setUploadError,
            setIsUploadingImg
        );
        if (e.target) e.target.value = '';
    };

    const handleEditFileUpload = async (e) => {
        const file = e.target.files?.[0];
        await uploadMenuImage(
            file,
            (preview) => setEditingMenu(prev => ({ ...prev, gambar: preview })),
            (url) => setEditingMenu(prev => ({ ...prev, gambar: url })),
            setEditUploadError,
            setIsUploadingEditImg
        );
        if (e.target) e.target.value = '';
    };

    const handleOpenEditModal = (menu) => {
        setEditingMenu({
            id: menu.id,
            nama: menu.nama || '',
            kategori: menu.kategori || 'Mie',
            harga: menu.harga || 0,
            stok: menu.stok ?? 50,
            has_level: Boolean(menu.has_level),
            level_options: menu.level_options || '1,2,3,4,6,8',
            gambar: menu.gambar || '',
            is_sold_out: Boolean(menu.is_sold_out || (menu.stok !== undefined && menu.stok <= 0))
        });
        setEditUploadError('');
        setIsEditModalOpen(true);
    };

    const handleUpdateMenuSubmit = async (e) => {
        e.preventDefault();
        if (!editingMenu || !editingMenu.nama.trim()) {
            alert("Nama menu tidak boleh kosong");
            return;
        }

        setIsSubmittingEdit(true);
        try {
            const stockVal = parseInt(editingMenu.stok, 10) || 0;
            const payload = {
                nama: editingMenu.nama.trim(),
                kategori: editingMenu.kategori,
                harga: parseInt(editingMenu.harga, 10) || 0,
                stok: stockVal,
                has_level: Boolean(editingMenu.has_level),
                level_options: editingMenu.has_level ? editingMenu.level_options : '',
                gambar: (editingMenu.gambar || '').trim(),
                is_sold_out: stockVal <= 0 ? true : Boolean(editingMenu.is_sold_out)
            };

            await apiService.updateMenu(editingMenu.id, payload);
            setIsEditModalOpen(false);
            setEditingMenu(null);
            await fetchMenus();
        } catch (err) {
            alert(`Gagal memperbarui menu: ${err.message}`);
        } finally {
            setIsSubmittingEdit(false);
        }
    };

    const handleToggleSoldOut = async (menu) => {
        const updatedStatus = !menu.is_sold_out;
        try {
            await apiService.updateMenu(menu.id, {
                ...menu,
                is_sold_out: updatedStatus,
                stok: updatedStatus ? 0 : (menu.stok > 0 ? menu.stok : 20)
            });
            await fetchMenus();
        } catch (err) {
            alert(`Gagal memperbarui status menu: ${err.message}`);
        }
    };

    const handleUpdateStock = async (menu, newStock) => {
        const stockVal = Math.max(0, parseInt(newStock, 10) || 0);
        if (stockVal === menu.stok) return;
        try {
            await apiService.updateMenu(menu.id, {
                ...menu,
                stok: stockVal,
                is_sold_out: stockVal <= 0
            });
            await fetchMenus();
        } catch (err) {
            alert(`Gagal memperbarui stok: ${err.message}`);
        }
    };

    const handleDeleteMenu = async (id, nama) => {
        if (!window.confirm(`Yakin ingin menghapus menu "${nama}"?`)) return;
        try {
            await apiService.deleteMenu(id);
            await fetchMenus();
        } catch (err) {
            alert(`Gagal menghapus menu: ${err.message}`);
        }
    };

    const handleCreateMenu = async (e) => {
        e.preventDefault();
        if (!newMenu.nama.trim()) {
            alert("Nama menu tidak boleh kosong");
            return;
        }

        setIsSubmitting(true);
        try {
            const payload = {
                nama: newMenu.nama.trim(),
                kategori: newMenu.kategori,
                harga: parseInt(newMenu.harga, 10) || 0,
                stok: parseInt(newMenu.stok, 10) || 0,
                has_level: Boolean(newMenu.has_level),
                level_options: newMenu.has_level ? newMenu.level_options : '',
                gambar: newMenu.gambar.trim(),
                is_sold_out: parseInt(newMenu.stok, 10) <= 0
            };

            await apiService.createMenu(payload);
            setIsAddModalOpen(false);
            setNewMenu({
                nama: '',
                kategori: 'Mie',
                harga: 11500,
                stok: 50,
                has_level: false,
                level_options: '1,2,3,4,6,8',
                gambar: ''
            });
            setUploadError('');
            await fetchMenus();
        } catch (err) {
            alert(`Gagal menambah menu: ${err.message}`);
        } finally {
            setIsSubmitting(false);
        }
    };

    const totalMenu = menus.length;
    const soldOutCount = menus.filter(m => m.is_sold_out || m.stok <= 0).length;
    const lowStockCount = menus.filter(m => !m.is_sold_out && m.stok > 0 && m.stok < 15).length;
    const activeCount = totalMenu - soldOutCount;

    const filteredMenus = menus.filter(m => {
        const matchesSearch = !searchQuery.trim() ||
            m.nama.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
            (m.kategori && m.kategori.toLowerCase().includes(searchQuery.trim().toLowerCase()));

        if (!matchesSearch) return false;
        if (activeTab === 'Semua') return true;
        return (m.kategori || '').toLowerCase().includes(activeTab.toLowerCase());
    });

    const categoryTabs = ['Semua', 'Mie', 'Dimsum', 'Minuman'].map(tab => ({
        id: tab,
        label: tab,
        activeClassName: 'bg-slate-800 text-white shadow-sm',
    }));

    return (
        <AdminLayout
            activeScreen="admin-menu-management"
            onNavigate={onNavigate}
            title="Manajemen Menu & Kontrol Stok"
            subtitle="Outlet Teuku Umar • Perubahan harga, foto, dan stok otomatis tersinkron ke pelanggan"
            badgeText="LIVE KATALOG"
            badgeTone="red"
            headerActions={
                <>
                    <AdminRefreshButton
                        onClick={fetchMenus}
                        isLoading={isLoading}
                        label="Sinkronkan"
                        title="Refresh Data Menu"
                    />
                    <AdminPrimaryButton onClick={() => setIsAddModalOpen(true)}>
                        <Plus size={15} /> Tambah Menu Baru
                    </AdminPrimaryButton>
                </>
            }
            subHeader={
                <>
                    <AdminSearchInput
                        value={searchQuery}
                        onChange={setSearchQuery}
                        placeholder="Cari nama menu atau kategori..."
                    />
                    <AdminTabGroup
                        tabs={categoryTabs}
                        activeTab={activeTab}
                        onChange={setActiveTab}
                    />
                </>
            }
            sidebarStatusTitle="Database PostgreSQL"
            sidebarStatusText={`${totalMenu} Menu Terdaftar`}
        >
            {/* Stats Cards Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <AdminStatCard
                    label="Total Menu Terdaftar"
                    value={totalMenu}
                    unit="Item"
                    hint={`${activeCount} Menu Tersedia`}
                    hintClassName="text-emerald-600"
                    icon={Utensils}
                />
                <AdminStatCard
                    label="Habis (Sold Out)"
                    value={soldOutCount}
                    unit="Item"
                    hint="Tombol tambah dinonaktifkan di HP"
                    icon={Lock}
                    accent="red"
                />
                <AdminStatCard
                    label="Stok Menipis"
                    value={lowStockCount}
                    unit="Item"
                    hint="< 15 Porsi tersisa"
                    icon={Flame}
                    accent="orange"
                />
                <AdminStatCard
                    label="Status Katalog"
                    value="Aktif"
                    hint="Sinkron realtime ke layar pelanggan"
                    hintClassName="text-emerald-600"
                    icon={PackageCheck}
                    accent="emerald"
                />
            </div>

            {/* Tabel Menu */}
            {isLoading ? (
                <AdminLoadingState message="Memuat katalog menu dari server Golang..." />
            ) : (
                <AdminCard className="overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 text-[10px] font-bold text-slate-400 tracking-wider border-b border-slate-200 uppercase">
                                    <th className="p-4 w-12 text-center">ID</th>
                                    <th className="py-4">MENU & GAMBAR</th>
                                    <th className="py-4">KATEGORI & LEVEL</th>
                                    <th className="py-4">HARGA SATUAN</th>
                                    <th className="py-4">STOK PORSI</th>
                                    <th className="py-4 text-center">STATUS KETERSEDIAAN</th>
                                    <th className="py-4 pr-4 text-right">AKSI</th>
                                </tr>
                            </thead>
                            <tbody className="text-sm divide-y divide-slate-100">
                                {filteredMenus.map((menu) => {
                                    const isSoldOut = Boolean(menu.is_sold_out || menu.stok <= 0);

                                    return (
                                        <tr key={menu.id} className={`hover:bg-slate-50/80 transition-colors ${isSoldOut ? 'bg-slate-50/40' : ''}`}>
                                            <td className="p-4 text-center font-bold text-slate-400 text-xs">
                                                #{menu.id}
                                            </td>

                                            <td className="py-3 pr-4">
                                                <div className="flex gap-3 items-center">
                                                    <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 flex-shrink-0 flex items-center justify-center relative">
                                                        {menu.gambar ? (
                                                            <img
                                                                src={menu.gambar}
                                                                alt={menu.nama}
                                                                className={`w-full h-full object-cover ${isSoldOut ? 'grayscale opacity-60' : ''}`}
                                                            />
                                                        ) : (
                                                            <ImageOff size={16} className="text-slate-400" />
                                                        )}
                                                        {isSoldOut && (
                                                            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                                                                <Lock size={12} className="text-white" />
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div>
                                                        <h4 className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                                                            {menu.nama}
                                                            {isSoldOut && (
                                                                <span className="bg-red-100 text-red-600 text-[8px] font-extrabold px-1.5 py-0.5 rounded">
                                                                    SOLD OUT
                                                                </span>
                                                            )}
                                                        </h4>
                                                        <p className="text-[10px] text-slate-400 mt-0.5">
                                                            {menu.gambar ? 'Foto tersedia' : 'Tanpa foto'}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="py-3 pr-4">
                                                <span className="bg-slate-100 text-slate-700 text-xs font-bold px-2 py-0.5 rounded-md">
                                                    {menu.kategori}
                                                </span>
                                                {menu.has_level ? (
                                                    <p className="text-[10px] text-red-600 font-bold mt-1">
                                                        🔥 Lv: {menu.level_options || 'Pedas'}
                                                    </p>
                                                ) : (
                                                    <p className="text-[10px] text-slate-400 mt-1">Non-level</p>
                                                )}
                                            </td>

                                            <td className="py-3 pr-4 font-extrabold text-slate-800 text-xs">
                                                Rp {(menu.harga || 0).toLocaleString('id-ID')}
                                            </td>

                                            <td className="py-3 pr-4">
                                                <div className="flex items-center gap-2">
                                                    <input
                                                        key={`${menu.id}-${menu.stok}`}
                                                        type="number"
                                                        defaultValue={menu.stok}
                                                        onBlur={(e) => handleUpdateStock(menu, e.target.value)}
                                                        className="w-16 px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-center outline-none focus:border-[#b81d24] focus:bg-white"
                                                    />
                                                    <span className="text-[10px] text-slate-400">Porsi</span>
                                                </div>
                                            </td>

                                            <td className="py-3 text-center">
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleSoldOut(menu)}
                                                    className={`px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer border ${
                                                        isSoldOut
                                                            ? 'bg-red-50 text-red-600 border-red-200 hover:bg-red-100'
                                                            : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                                    }`}
                                                >
                                                    {isSoldOut ? '🔴 Habis (Nonaktif)' : '🟢 Tersedia (Aktif)'}
                                                </button>
                                            </td>

                                            <td className="py-3 pr-4 text-right">
                                                <div className="flex items-center justify-end gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleOpenEditModal(menu)}
                                                        className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition cursor-pointer"
                                                        title="Edit Data & Foto Menu"
                                                    >
                                                        <Pencil size={16} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteMenu(menu.id, menu.nama)}
                                                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                                                        title="Hapus Menu"
                                                    >
                                                        <Trash2 size={16} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}

                                {filteredMenus.length === 0 && (
                                    <tr>
                                        <td colSpan={7} className="text-center py-12 text-slate-400 text-xs">
                                            Tidak ada menu yang sesuai dengan filter atau pencarian.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </AdminCard>
            )}

            {/* Modal Tambah Menu Baru */}
            <AdminModal
                isOpen={isAddModalOpen}
                onClose={() => setIsAddModalOpen(false)}
                title="Tambah Menu Baru"
                subtitle="Upload gambar lokal langsung tersimpan ke backend"
                headerTone="red"
                maxWidth="max-w-lg"
            >
                <form onSubmit={handleCreateMenu} className="p-6 space-y-4">
                    <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Nama Menu *</label>
                        <input
                            type="text"
                            required
                            placeholder="Contoh: Mie Suit Original"
                            value={newMenu.nama}
                            onChange={(e) => setNewMenu({ ...newMenu, nama: e.target.value })}
                            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:border-[#b81d24] focus:bg-white"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">Kategori</label>
                            <select
                                value={newMenu.kategori}
                                onChange={(e) => setNewMenu({ ...newMenu, kategori: e.target.value })}
                                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:border-[#b81d24]"
                            >
                                <option value="Mie">🍜 Mie</option>
                                <option value="Dimsum">🥟 Dimsum</option>
                                <option value="Minuman">🥤 Minuman</option>
                                <option value="Lainnya">Lainnya</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">Harga (Rp) *</label>
                            <input
                                type="number"
                                required
                                min={0}
                                value={newMenu.harga}
                                onChange={(e) => setNewMenu({ ...newMenu, harga: e.target.value })}
                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:border-[#b81d24]"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">Stok Porsi</label>
                            <input
                                type="number"
                                min={0}
                                value={newMenu.stok}
                                onChange={(e) => setNewMenu({ ...newMenu, stok: e.target.value })}
                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:border-[#b81d24]"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">Punya Opsi Level?</label>
                            <label className="flex items-center gap-2 pt-2 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={newMenu.has_level}
                                    onChange={(e) => setNewMenu({ ...newMenu, has_level: e.target.checked })}
                                    className="w-4 h-4 text-[#b81d24] rounded"
                                />
                                <span className="text-xs font-bold text-slate-700">Ya, Ada Level Pedas</span>
                            </label>
                        </div>
                    </div>

                    {newMenu.has_level && (
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                                Pilihan Level (Pisahkan tanda koma)
                            </label>
                            <input
                                type="text"
                                placeholder="Contoh: 1,2,3,4,6,8"
                                value={newMenu.level_options}
                                onChange={(e) => setNewMenu({ ...newMenu, level_options: e.target.value })}
                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:border-[#b81d24]"
                            />
                        </div>
                    )}

                    <MenuPhotoUploader
                        gambar={newMenu.gambar}
                        onChangeGambar={(url) => setNewMenu(prev => ({ ...prev, gambar: url }))}
                        onFileSelect={handleFileUpload}
                        fileInputRef={fileInputRef}
                        isUploading={isUploadingImg}
                        uploadError={uploadError}
                        accent="red"
                    />

                    <div className="pt-2 flex gap-3">
                        <AdminSecondaryButton onClick={() => setIsAddModalOpen(false)} className="flex-1 py-2.5">
                            Batal
                        </AdminSecondaryButton>
                        <AdminPrimaryButton
                            type="submit"
                            disabled={isSubmitting || isUploadingImg}
                            className="flex-1 py-2.5"
                        >
                            {isSubmitting ? 'Menyimpan...' : 'Simpan Menu'}
                        </AdminPrimaryButton>
                    </div>
                </form>
            </AdminModal>

            {/* Modal Edit Data & Foto Menu */}
            <AdminModal
                isOpen={isEditModalOpen && Boolean(editingMenu)}
                onClose={() => setIsEditModalOpen(false)}
                title={editingMenu ? `Edit Menu #${editingMenu.id}` : ''}
                subtitle="Perubahan akan langsung diperbarui di PostgreSQL"
                headerTone="dark"
                maxWidth="max-w-lg"
            >
                {editingMenu && (
                    <form onSubmit={handleUpdateMenuSubmit} className="p-6 space-y-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">Nama Menu *</label>
                            <input
                                type="text"
                                required
                                value={editingMenu.nama}
                                onChange={(e) => setEditingMenu({ ...editingMenu, nama: e.target.value })}
                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:border-blue-500 focus:bg-white transition"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">Kategori</label>
                                <select
                                    value={editingMenu.kategori}
                                    onChange={(e) => setEditingMenu({ ...editingMenu, kategori: e.target.value })}
                                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:border-blue-500"
                                >
                                    <option value="Mie">🍜 Mie</option>
                                    <option value="Dimsum">🥟 Dimsum</option>
                                    <option value="Minuman">🥤 Minuman</option>
                                    <option value="side">🍟 Side Dish</option>
                                    <option value="Lainnya">Lainnya</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">Harga Satuan (Rp) *</label>
                                <input
                                    type="number"
                                    required
                                    min={0}
                                    value={editingMenu.harga}
                                    onChange={(e) => setEditingMenu({ ...editingMenu, harga: e.target.value })}
                                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:border-blue-500"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">Stok Porsi</label>
                                <input
                                    type="number"
                                    min={0}
                                    value={editingMenu.stok}
                                    onChange={(e) => setEditingMenu({ ...editingMenu, stok: e.target.value })}
                                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:border-blue-500"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">Punya Opsi Level?</label>
                                <label className="flex items-center gap-2 pt-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={editingMenu.has_level}
                                        onChange={(e) => setEditingMenu({ ...editingMenu, has_level: e.target.checked })}
                                        className="w-4 h-4 text-blue-600 rounded"
                                    />
                                    <span className="text-xs font-bold text-slate-700">Ya, Ada Level Pedas</span>
                                </label>
                            </div>
                        </div>

                        {editingMenu.has_level && (
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">
                                    Pilihan Level (Pisahkan tanda koma)
                                </label>
                                <input
                                    type="text"
                                    placeholder="Contoh: 1,2,3,4,6,8"
                                    value={editingMenu.level_options}
                                    onChange={(e) => setEditingMenu({ ...editingMenu, level_options: e.target.value })}
                                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:border-blue-500"
                                />
                            </div>
                        )}

                        <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 flex items-center justify-between">
                            <div>
                                <p className="text-xs font-bold text-slate-800">Status Ketersediaan</p>
                                <p className="text-[10px] text-slate-500">Jika ditandai habis, pelanggan tidak dapat memesan</p>
                            </div>
                            <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={editingMenu.is_sold_out}
                                    onChange={(e) => setEditingMenu({ ...editingMenu, is_sold_out: e.target.checked })}
                                    className="w-4 h-4 text-red-600 rounded"
                                />
                                <span className={`text-xs font-bold ${editingMenu.is_sold_out ? 'text-red-600' : 'text-emerald-700'}`}>
                                    {editingMenu.is_sold_out ? '🔴 Habis (Sold Out)' : '🟢 Tersedia'}
                                </span>
                            </label>
                        </div>

                        <MenuPhotoUploader
                            gambar={editingMenu.gambar}
                            onChangeGambar={(url) => setEditingMenu(prev => ({ ...prev, gambar: url }))}
                            onFileSelect={handleEditFileUpload}
                            fileInputRef={editFileInputRef}
                            isUploading={isUploadingEditImg}
                            uploadError={editUploadError}
                            accent="blue"
                            uploadHelperText="Format JPG, PNG, atau WebP"
                        />

                        <div className="pt-2 flex gap-3">
                            <AdminSecondaryButton onClick={() => setIsEditModalOpen(false)} className="flex-1 py-2.5">
                                Batal
                            </AdminSecondaryButton>
                            <button
                                type="submit"
                                disabled={isSubmittingEdit || isUploadingEditImg}
                                className="flex-1 py-2.5 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 transition cursor-pointer shadow-md shadow-blue-600/20 flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                                {isSubmittingEdit ? 'Menyimpan Perubahan...' : 'Simpan Perubahan'}
                            </button>
                        </div>
                    </form>
                )}
            </AdminModal>
        </AdminLayout>
    );
}
