import { FormEvent, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api/client";
import { Client } from "../types";
import { useLanguage } from "../context/LanguageContext";
import Badge from "../components/Badge";
import Avatar from "../components/Avatar";
import { formatCurrency, formatDate } from "../utils/format";

export default function ClientDetail() {
  const { id } = useParams();
  const { t, lang } = useLanguage();
  const [client, setClient] = useState<Client | null>(null);
  const [note, setNote] = useState("");
  const [noteType, setNoteType] = useState("NOTE");
  const [posting, setPosting] = useState(false);

  async function load() {
    const res = await api.get<Client>(`/clients/${id}`);
    setClient(res.data);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function handleAddNote(e: FormEvent) {
    e.preventDefault();
    if (!note.trim()) return;
    setPosting(true);
    try {
      await api.post(`/clients/${id}/activities`, { type: noteType, content: note });
      setNote("");
      load();
    } finally {
      setPosting(false);
    }
  }

  if (!client) return <p className="text-slate-400">{t("common.loading")}</p>;

  return (
    <div className="space-y-6">
      <div>
        <Link to="/clients" className="text-sm text-brand-600 hover:underline">
          ← {t("clients.backToClients")}
        </Link>
      </div>

      <div className="flex items-start justify-between rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <div className="flex items-center gap-4">
          <Avatar name={client.name} size={48} />
          <div>
            <h1 className="text-xl font-semibold text-slate-800">{client.name}</h1>
            <p className="text-sm text-slate-400">
              {client.email || t("clients.noEmail")} · {client.phone || t("clients.noPhone")}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <Badge value={client.type} />
              <Badge value={client.status} />
              <Link
                to={`/clients/${client.id}/portfolio`}
                className="text-sm font-medium text-brand-600 hover:underline"
              >
                {t("portfolio.viewPortfolio")}
              </Link>
            </div>
          </div>
        </div>
        <div className="text-right text-sm text-slate-500">
          <p>
            {t("clients.budget")}: {formatCurrency(client.budgetMin, lang)} - {formatCurrency(client.budgetMax, lang)}
          </p>
          <p>
            {t("clients.source")}: {client.source || "—"}
          </p>
          <p>
            {t("clients.agent")}: {client.agent?.name}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
            <h2 className="mb-4 text-sm font-semibold text-slate-700">{t("clients.activityTimeline")}</h2>

            <form onSubmit={handleAddNote} className="mb-5 space-y-2">
              <div className="flex gap-2">
                <select
                  value={noteType}
                  onChange={(e) => setNoteType(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2 py-2 text-sm"
                >
                  {["NOTE", "CALL", "EMAIL", "MEETING", "SHOWING"].map((tp) => (
                    <option key={tp} value={tp}>
                      {tp}
                    </option>
                  ))}
                </select>
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t("clients.logActivity")}
                  className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
                <button
                  disabled={posting}
                  className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {t("clients.log")}
                </button>
              </div>
            </form>

            <div className="space-y-4">
              {client.activities?.length === 0 && <p className="text-sm text-slate-400">{t("clients.noActivity")}</p>}
              {client.activities?.map((activity) => (
                <div key={activity.id} className="border-l-2 border-brand-100 pl-4">
                  <div className="flex items-center gap-2">
                    <Badge value={activity.type} />
                    <span className="text-xs text-slate-400">{formatDate(activity.createdAt, lang)}</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-700">{activity.content}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
            <h2 className="mb-4 text-sm font-semibold text-slate-700">{t("clients.deals")}</h2>
            <div className="space-y-3">
              {client.deals?.length === 0 && <p className="text-sm text-slate-400">{t("clients.noDeals")}</p>}
              {client.deals?.map((deal) => (
                <div key={deal.id} className="flex items-center justify-between rounded-lg border border-slate-100 p-3">
                  <div>
                    <p className="text-sm font-medium text-slate-700">{deal.title}</p>
                    <p className="text-xs text-slate-400">{deal.property?.address || t("clients.noPropertyLinked")}</p>
                  </div>
                  <div className="text-right">
                    <Badge value={deal.stage} />
                    <p className="mt-1 text-sm text-slate-600">{formatCurrency(deal.value, lang)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
            <h2 className="mb-4 text-sm font-semibold text-slate-700">{t("clients.tasks")}</h2>
            <div className="space-y-2">
              {client.tasks?.length === 0 && <p className="text-sm text-slate-400">{t("clients.noTasks")}</p>}
              {client.tasks?.map((task) => (
                <div key={task.id} className="flex items-center justify-between text-sm">
                  <span className={task.completed ? "text-slate-400 line-through" : "text-slate-700"}>
                    {task.title}
                  </span>
                  <span className="text-xs text-slate-400">{formatDate(task.dueDate, lang)}</span>
                </div>
              ))}
            </div>
          </div>

          {client.notes && (
            <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
              <h2 className="mb-2 text-sm font-semibold text-slate-700">{t("clients.notesTitle")}</h2>
              <p className="text-sm text-slate-600">{client.notes}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
