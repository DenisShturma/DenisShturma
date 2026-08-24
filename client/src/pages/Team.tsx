import { FormEvent, useEffect, useState } from "react";
import { api } from "../api/client";
import { User } from "../types";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import Modal from "../components/Modal";
import Badge from "../components/Badge";
import Avatar from "../components/Avatar";
import { formatDate } from "../utils/format";

const EMPTY_USER_FORM = { name: "", email: "", phone: "", password: "", role: "AGENT" };
const EMPTY_EDIT_FORM = { name: "", phone: "", role: "AGENT" };

export default function Team() {
  const { t, lang } = useLanguage();
  const { user: me } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_USER_FORM);
  const [saving, setSaving] = useState(false);

  const [editing, setEditing] = useState<User | null>(null);
  const [editForm, setEditForm] = useState(EMPTY_EDIT_FORM);

  const [resettingId, setResettingId] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");

  async function load() {
    const res = await api.get<User[]>("/users");
    setUsers(res.data);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.post("/users", createForm);
      setShowCreate(false);
      setCreateForm(EMPTY_USER_FORM);
      load();
    } catch (err: any) {
      setError(err.response?.data?.error ?? "Failed to create user");
    } finally {
      setSaving(false);
    }
  }

  function openEdit(user: User) {
    setEditing(user);
    setEditForm({ name: user.name, phone: user.phone || "", role: user.role });
    setError(null);
  }

  async function handleEdit(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError(null);
    try {
      await api.put(`/users/${editing.id}`, editForm);
      setEditing(null);
      load();
    } catch (err: any) {
      setError(err.response?.data?.error ?? "Failed to update user");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(user: User) {
    setError(null);
    try {
      await api.put(`/users/${user.id}`, { active: !user.active });
      load();
    } catch (err: any) {
      setError(err.response?.data?.error ?? "Failed to update user");
    }
  }

  async function handleResetPassword(e: FormEvent) {
    e.preventDefault();
    if (!resettingId) return;
    setSaving(true);
    setError(null);
    try {
      await api.post(`/users/${resettingId}/reset-password`, { password: newPassword });
      setResettingId(null);
      setNewPassword("");
    } catch (err: any) {
      setError(err.response?.data?.error ?? "Failed to reset password");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(user: User) {
    if (!confirm(t("team.deleteConfirm"))) return;
    setError(null);
    try {
      await api.delete(`/users/${user.id}`);
      load();
    } catch (err: any) {
      setError(err.response?.data?.error ?? t("team.deleteBlocked"));
    }
  }

  const inputClass = "w-full rounded-lg border border-slate-200 px-3 py-2 text-sm";

  if (me && me.role !== "ADMIN") {
    return <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-700">{t("common.adminOnly")}</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-800">{t("team.title")}</h1>
          <p className="text-sm text-slate-400">{t("team.subtitle")}</p>
        </div>
        <button
          onClick={() => {
            setShowCreate(true);
            setError(null);
          }}
          className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          + {t("team.newUser")}
        </button>
      </div>

      {error && <p className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-600">{error}</p>}

      <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-100">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-5 py-3">{t("team.name")}</th>
                <th className="px-5 py-3">{t("team.role")}</th>
                <th className="px-5 py-3">{t("team.status")}</th>
                <th className="px-5 py-3">{t("team.owns")}</th>
                <th className="px-5 py-3">{t("team.createdOn")}</th>
                <th className="px-5 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((user) => {
                const isSelf = user.id === me?.id;
                const ownedTotal =
                  (user._count?.clients ?? 0) +
                  (user._count?.properties ?? 0) +
                  (user._count?.leases ?? 0) +
                  (user._count?.deals ?? 0);
                return (
                  <tr key={user.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={user.name} color={user.avatarColor} size={32} />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-800">
                            {user.name}
                            {isSelf && <span className="ml-1.5 text-xs font-normal text-slate-400">({t("team.you")})</span>}
                          </p>
                          <p className="truncate text-xs text-slate-400">
                            {user.email}
                            {user.phone && ` · ${user.phone}`}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <Badge value={user.role} />
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          user.active === false ? "bg-slate-200 text-slate-600" : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        {user.active === false ? t("team.inactive") : t("team.active")}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-slate-500">
                      {ownedTotal > 0 ? (
                        <span title={`${user._count?.clients ?? 0} ${t("team.clientsOwned")}, ${user._count?.properties ?? 0} ${t("team.propertiesOwned")}, ${user._count?.leases ?? 0} ${t("team.leasesOwned")}, ${user._count?.deals ?? 0} ${t("team.dealsOwned")}`}>
                          {ownedTotal}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-5 py-3 text-slate-500">{formatDate(user.createdAt, lang)}</td>
                    <td className="px-5 py-3 text-right">
                      <div className="flex justify-end gap-3">
                        <button onClick={() => openEdit(user)} className="text-xs font-medium text-slate-500 hover:underline">
                          {t("common.edit")}
                        </button>
                        <button
                          onClick={() => setResettingId(user.id)}
                          className="text-xs font-medium text-slate-500 hover:underline"
                        >
                          {t("team.resetPassword")}
                        </button>
                        {!isSelf && (
                          <button
                            onClick={() => toggleActive(user)}
                            className="text-xs font-medium text-amber-600 hover:underline"
                          >
                            {user.active === false ? t("team.activate") : t("team.deactivate")}
                          </button>
                        )}
                        {!isSelf && (
                          <button
                            onClick={() => handleDelete(user)}
                            className="text-xs font-medium text-rose-500 hover:underline"
                          >
                            {t("common.delete")}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {users.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-6 text-center text-slate-400">
                    {t("team.noUsers")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showCreate && (
        <Modal title={t("team.newUser")} onClose={() => setShowCreate(false)}>
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("team.name")}</label>
              <input
                required
                value={createForm.name}
                onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("team.email")}</label>
                <input
                  required
                  type="email"
                  value={createForm.email}
                  onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("team.phone")}</label>
                <input
                  value={createForm.phone}
                  onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                  className={inputClass}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("team.password")}</label>
                <input
                  required
                  minLength={8}
                  type="password"
                  value={createForm.password}
                  onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("team.role")}</label>
                <select
                  value={createForm.role}
                  onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })}
                  className={inputClass}
                >
                  <option value="AGENT">AGENT</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
              >
                {t("common.cancel")}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {saving ? t("common.saving") : t("common.create")}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {editing && (
        <Modal title={t("team.editUser")} onClose={() => setEditing(null)}>
          <form onSubmit={handleEdit} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("team.name")}</label>
              <input
                required
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("team.phone")}</label>
                <input
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("team.role")}</label>
                <select
                  disabled={editing.id === me?.id}
                  value={editForm.role}
                  onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                  className={`${inputClass} disabled:bg-slate-50 disabled:text-slate-400`}
                >
                  <option value="AGENT">AGENT</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>
            </div>
            {editing.id === me?.id && <p className="text-xs text-amber-600">{t("team.cannotModifySelf")}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
              >
                {t("common.cancel")}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {saving ? t("common.saving") : t("common.save")}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {resettingId && (
        <Modal title={t("team.resetPassword")} onClose={() => setResettingId(null)}>
          <form onSubmit={handleResetPassword} className="space-y-4">
            <p className="text-sm text-slate-500">{t("team.resetPasswordConfirm")}</p>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("team.newPassword")}</label>
              <input
                required
                minLength={8}
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setResettingId(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
              >
                {t("common.cancel")}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {saving ? t("common.saving") : t("team.resetPassword")}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
