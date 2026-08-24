import { FormEvent, useEffect, useState } from "react";
import { api } from "../api/client";
import { Client, Task } from "../types";
import { useLanguage } from "../context/LanguageContext";
import Modal from "../components/Modal";
import Badge from "../components/Badge";
import ExportButton from "../components/ExportButton";
import { formatDate } from "../utils/format";

const EMPTY_FORM = { title: "", description: "", dueDate: "", priority: "MEDIUM", clientId: "" };

export default function Tasks() {
  const { t, lang } = useLanguage();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [filter, setFilter] = useState<"all" | "open" | "done">("open");
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  async function load() {
    const [tasksRes, clientsRes] = await Promise.all([api.get<Task[]>("/tasks"), api.get<Client[]>("/clients")]);
    setTasks(tasksRes.data);
    setClients(clientsRes.data);
  }

  useEffect(() => {
    load();
  }, []);

  async function toggleTask(id: string) {
    await api.patch(`/tasks/${id}/toggle`);
    load();
  }

  async function handleDelete(id: string) {
    await api.delete(`/tasks/${id}`);
    load();
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post("/tasks", {
        title: form.title,
        description: form.description || undefined,
        dueDate: form.dueDate ? new Date(form.dueDate).toISOString() : null,
        priority: form.priority,
        clientId: form.clientId || null,
      });
      setShowModal(false);
      setForm(EMPTY_FORM);
      load();
    } finally {
      setSaving(false);
    }
  }

  const filtered = tasks.filter((task) => {
    if (filter === "open") return !task.completed;
    if (filter === "done") return task.completed;
    return true;
  });

  const FILTER_LABEL: Record<typeof filter, string> = {
    open: t("tasks.open"),
    done: t("tasks.done"),
    all: t("tasks.all"),
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-800">{t("tasks.title")}</h1>
          <p className="text-sm text-slate-400">{t("tasks.subtitle")}</p>
        </div>
        <div className="flex gap-2">
          <ExportButton entity="tasks" query={{ completed: filter === "all" ? undefined : String(filter === "done") }} />
          <button
            onClick={() => setShowModal(true)}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            + {t("tasks.newTask")}
          </button>
        </div>
      </div>

      <div className="flex gap-2">
        {(["open", "done", "all"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
              filter === f ? "bg-brand-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"
            }`}
          >
            {FILTER_LABEL[f]}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        {filtered.map((task) => (
          <div
            key={task.id}
            className="flex items-center gap-4 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-100"
          >
            <input
              type="checkbox"
              checked={task.completed}
              onChange={() => toggleTask(task.id)}
              className="h-4 w-4 accent-brand-600"
            />
            <div className="min-w-0 flex-1">
              <p className={`text-sm font-medium ${task.completed ? "text-slate-400 line-through" : "text-slate-800"}`}>
                {task.title}
              </p>
              <p className="text-xs text-slate-400">
                {task.client?.name || task.deal?.title || t("tasks.generalTask")}
                {task.description && ` · ${task.description}`}
              </p>
            </div>
            <Badge value={task.priority} />
            <span className="w-20 shrink-0 text-right text-xs text-slate-400">{formatDate(task.dueDate, lang)}</span>
            <button onClick={() => handleDelete(task.id)} className="text-xs font-medium text-rose-500 hover:underline">
              {t("common.delete")}
            </button>
          </div>
        ))}
        {filtered.length === 0 && <p className="text-sm text-slate-400">{t("tasks.noTasks")}</p>}
      </div>

      {showModal && (
        <Modal title={t("tasks.newTask")} onClose={() => setShowModal(false)}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("tasks.taskTitle")}</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("tasks.description")}</label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("tasks.dueDate")}</label>
                <input
                  type="date"
                  value={form.dueDate}
                  onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-600">{t("tasks.priority")}</label>
                <select
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  {["LOW", "MEDIUM", "HIGH"].map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">{t("tasks.relatedClient")}</label>
              <select
                value={form.clientId}
                onChange={(e) => setForm({ ...form, clientId: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">{t("common.none")}</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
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
    </div>
  );
}
