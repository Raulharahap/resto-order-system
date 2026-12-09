import { useState, useEffect } from 'react';
import { apiService, authStorage } from '../services/api';
import AdminLayout from '../components/admin/AdminLayout';
import {
    AdminCard,
    AdminStatCard,
    AdminRefreshButton,
    AdminPrimaryButton,
    AdminSecondaryButton,
    AdminModal,
    AdminLoadingState,
} from '../components/admin/AdminUi';
import { Users, Plus, Pencil, Trash2, ShieldCheck, ChefHat, CreditCard, AlertCircle } from 'lucide-react';

const ROLE_LABELS = {
    owner: { label: 'Owner / Manager', badge: 'bg-red-100 text-[#b81d24] border-red-200' },
    kasir: { label: 'Kasir POS', badge: 'bg-blue-100 text-blue-700 border-blue-200' },
    dapur: { label: 'Staf Dapur (KDS)', badge: 'bg-orange-100 text-orange-700 border-orange-200' },
};

export default function AdminUsers({ onNavigate }) {
    const [users, setUsers] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const currentUser = authStorage.getUser();

    // Modal Tambah Staf
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [newUser, setNewUser] = useState({ nama: '', username: '', pin: '', role: 'kasir' });
    const [addError, setAddError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Modal Edit Staf
    const [editingUser, setEditingUser] = useState(null);
    const [editError, setEditError] = useState('');
    const [isSavingEdit, setIsSavingEdit] = useState(false);

    const fetchUsers = async () => {
        setIsLoading(true);
        try {
            const res = await apiService.getUsers();
            setUsers(res.data || []);
        } catch (err) {
            console.error('Gagal memuat daftar staf:', err);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        let active = true;
        apiService.getUsers()
            .then((res) => { if (active) setUsers(res.data || []); })
            .catch((err) => console.error('Gagal memuat daftar staf:', err))
            .finally(() => { if (active) setIsLoading(false); });
        return () => { active = false; };
    }, []);

    const handleCreateUser = async (e) => {
        e.preventDefault();
        setAddError('');
        setIsSubmitting(true);
        try {
            await apiService.createUser({
                nama: newUser.nama.trim(),
                username: newUser.username.trim().toLowerCase(),
                pin: newUser.pin.trim(),
                role: newUser.role,
            });
            setIsAddOpen(false);
            setNewUser({ nama: '', username: '', pin: '', role: 'kasir' });
            await fetchUsers();
        } catch (err) {
            setAddError(err.message || 'Gagal menambah akun staf');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSaveEdit = async (e) => {
        e.preventDefault();
        if (!editingUser) return;
        setEditError('');
        setIsSavingEdit(true);
        try {
            await apiService.updateUser(editingUser.id, {
                nama: editingUser.nama.trim(),
                role: editingUser.role,
                is_active: editingUser.is_active,
                ...(editingUser.newPin?.trim() ? { pin: editingUser.newPin.trim() } : {}),
            });
            setEditingUser(null);
            await fetchUsers();
        } catch (err) {
            setEditError(err.message || 'Gagal memperbarui akun staf');
        } finally {
            setIsSavingEdit(false);
        }
    };

    const handleDeleteUser = async (u) => {
        if (!window.confirm(`Yakin ingin menghapus akun staf "${u.nama}" (@${u.username})?`)) return;
        try {
            await apiService.deleteUser(u.id);
            await fetchUsers();
        } catch (err) {
            alert(err.message || 'Gagal menghapus akun staf');
        }
    };

    const ownerCount = users.filter((u) => u.role === 'owner').length;
    const kasirCount = users.filter((u) => u.role === 'kasir').length;
    const dapurCount = users.filter((u) => u.role === 'dapur').length;

    return (
        <AdminLayout
            activeScreen="admin-users"
            onNavigate={onNavigate}
            title="Manajemen Akun Staf & Hak Akses"
            subtitle="Kelola akun Owner, Kasir, dan Dapur dengan proteksi token JWT"
            badgeText="RBAC SECURITY"
            badgeTone="red"
            headerActions={
                <>
                    <AdminRefreshButton onClick={fetchUsers} isLoading={isLoading} title="Refresh Data Staf" />
                    <AdminPrimaryButton onClick={() => { setAddError(''); setIsAddOpen(true); }}>
                        <Plus size={15} /> Tambah Staf Baru
                    </AdminPrimaryButton>
                </>
            }
            sidebarStatusTitle="Keamanan JWT Aktif"
            sidebarStatusText={`${users.length} Akun Staf Terdaftar`}
        >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <AdminStatCard label="Total Akun Staf" value={users.length} unit="Akun" icon={Users} />
                <AdminStatCard label="Owner / Manager" value={ownerCount} unit="Akun" hint="Akses penuh semua modul" icon={ShieldCheck} accent="red" />
                <AdminStatCard label="Kasir POS" value={kasirCount} unit="Akun" hint="Akses Kasir & Monitor KDS" icon={CreditCard} accent="blue" />
                <AdminStatCard label="Staf Dapur" value={dapurCount} unit="Akun" hint="Khusus layar KDS Dapur" icon={ChefHat} accent="orange" />
            </div>

            {isLoading ? (
                <AdminLoadingState message="Memuat daftar akun staf..." />
            ) : (
                <AdminCard className="overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="bg-slate-50 text-[10px] font-bold text-slate-400 tracking-wider uppercase border-b border-slate-200">
                                    <th className="p-4">NAMA & USERNAME</th>
                                    <th className="py-4">ROLE / HAK AKSES</th>
                                    <th className="py-4 text-center">STATUS AKUN</th>
                                    <th className="py-4 pr-4 text-right">AKSI</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {users.map((u) => {
                                    const roleMeta = ROLE_LABELS[u.role] || ROLE_LABELS.kasir;
                                    const isSelf = currentUser && Number(currentUser.id) === Number(u.id);
                                    return (
                                        <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                                            <td className="p-4">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-extrabold text-slate-800 text-xs">{u.nama}</span>
                                                    {isSelf && (
                                                        <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-extrabold px-1.5 py-0.5 rounded">
                                                            Anda
                                                        </span>
                                                    )}
                                                </div>
                                                <span className="text-[11px] font-mono text-slate-400">@{u.username}</span>
                                            </td>
                                            <td className="py-3">
                                                <span className={`px-2.5 py-1 rounded-full border text-[10px] font-extrabold ${roleMeta.badge}`}>
                                                    {roleMeta.label}
                                                </span>
                                            </td>
                                            <td className="py-3 text-center">
                                                <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                                                    u.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-400'
                                                }`}>
                                                    {u.is_active ? '🟢 Aktif' : '⚫ Nonaktif'}
                                                </span>
                                            </td>
                                            <td className="py-3 pr-4 text-right">
                                                <div className="flex items-center justify-end gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setEditError('');
                                                            setEditingUser({ ...u, newPin: '' });
                                                        }}
                                                        className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition cursor-pointer"
                                                        title="Edit Staf / Reset PIN"
                                                    >
                                                        <Pencil size={15} />
                                                    </button>
                                                    {!isSelf && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteUser(u)}
                                                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                                                            title="Hapus Staf"
                                                        >
                                                            <Trash2 size={15} />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </AdminCard>
            )}

            {/* Modal Tambah Staf */}
            <AdminModal
                isOpen={isAddOpen}
                onClose={() => setIsAddOpen(false)}
                title="Tambah Akun Staf Baru"
                subtitle="Staf langsung bisa login menggunakan Username & PIN"
                headerTone="red"
            >
                <form onSubmit={handleCreateUser} className="p-6 space-y-4">
                    <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Nama Lengkap Staf *</label>
                        <input
                            type="text"
                            required
                            placeholder="Contoh: Rina (Kasir Shift Pagi)"
                            value={newUser.nama}
                            onChange={(e) => setNewUser({ ...newUser, nama: e.target.value })}
                            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-[#b81d24]"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">Username Login *</label>
                            <input
                                type="text"
                                required
                                placeholder="contoh: kasir2"
                                value={newUser.username}
                                onChange={(e) => setNewUser({ ...newUser, username: e.target.value.toLowerCase().replace(/\s+/g, '') })}
                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold outline-none focus:bg-white focus:border-[#b81d24]"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">PIN Login (Min 4) *</label>
                            <input
                                type="password"
                                required
                                minLength={4}
                                placeholder="****"
                                value={newUser.pin}
                                onChange={(e) => setNewUser({ ...newUser, pin: e.target.value })}
                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold outline-none focus:bg-white focus:border-[#b81d24]"
                            />
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Role / Hak Akses *</label>
                        <select
                            value={newUser.role}
                            onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                            className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold outline-none focus:border-[#b81d24]"
                        >
                            <option value="kasir">Kasir POS (Kasir & Monitor KDS)</option>
                            <option value="dapur">Staf Dapur (Khusus KDS Dapur)</option>
                            <option value="owner">Owner / Manager (Akses Penuh)</option>
                        </select>
                    </div>

                    {addError && (
                        <p className="text-xs text-red-600 font-bold flex items-center gap-1">
                            <AlertCircle size={14} /> {addError}
                        </p>
                    )}

                    <div className="pt-2 flex gap-3">
                        <AdminSecondaryButton onClick={() => setIsAddOpen(false)} className="flex-1 py-2.5">
                            Batal
                        </AdminSecondaryButton>
                        <AdminPrimaryButton type="submit" disabled={isSubmitting} className="flex-1 py-2.5">
                            {isSubmitting ? 'Menyimpan...' : 'Simpan Akun Staf'}
                        </AdminPrimaryButton>
                    </div>
                </form>
            </AdminModal>

            {/* Modal Edit Staf */}
            <AdminModal
                isOpen={Boolean(editingUser)}
                onClose={() => setEditingUser(null)}
                title={editingUser ? `Edit Staf @${editingUser.username}` : ''}
                subtitle="Ubah role, status aktif, atau reset PIN staf"
                headerTone="dark"
            >
                {editingUser && (
                    <form onSubmit={handleSaveEdit} className="p-6 space-y-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">Nama Lengkap *</label>
                            <input
                                type="text"
                                required
                                value={editingUser.nama}
                                onChange={(e) => setEditingUser({ ...editingUser, nama: e.target.value })}
                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:bg-white focus:border-blue-500"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">Role</label>
                                <select
                                    value={editingUser.role}
                                    onChange={(e) => setEditingUser({ ...editingUser, role: e.target.value })}
                                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold outline-none focus:border-blue-500"
                                >
                                    <option value="kasir">Kasir POS</option>
                                    <option value="dapur">Staf Dapur</option>
                                    <option value="owner">Owner / Manager</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">Reset PIN (Opsional)</label>
                                <input
                                    type="password"
                                    minLength={4}
                                    placeholder="Kosongkan jika tetap"
                                    value={editingUser.newPin}
                                    onChange={(e) => setEditingUser({ ...editingUser, newPin: e.target.value })}
                                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold outline-none focus:bg-white focus:border-blue-500"
                                />
                            </div>
                        </div>
                        <label className="flex items-center gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={editingUser.is_active}
                                onChange={(e) => setEditingUser({ ...editingUser, is_active: e.target.checked })}
                                className="w-4 h-4 text-blue-600 rounded"
                            />
                            <span className="text-xs font-bold text-slate-700">Akun Staf Aktif (Dapat Login)</span>
                        </label>

                        {editError && (
                            <p className="text-xs text-red-600 font-bold flex items-center gap-1">
                                <AlertCircle size={14} /> {editError}
                            </p>
                        )}

                        <div className="pt-2 flex gap-3">
                            <AdminSecondaryButton onClick={() => setEditingUser(null)} className="flex-1 py-2.5">
                                Batal
                            </AdminSecondaryButton>
                            <button
                                type="submit"
                                disabled={isSavingEdit}
                                className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition cursor-pointer disabled:opacity-50"
                            >
                                {isSavingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
                            </button>
                        </div>
                    </form>
                )}
            </AdminModal>
        </AdminLayout>
    );
}
