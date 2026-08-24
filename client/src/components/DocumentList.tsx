import { FormEvent, useState } from "react";
import { api } from "../api/client";
import { DocumentMeta } from "../types";
import { useLanguage } from "../context/LanguageContext";
import { formatBytes, formatDate } from "../utils/format";
import Badge from "./Badge";

const CATEGORIES = ["CONTRACT", "ID", "INSURANCE", "INSPECTION", "INVOICE", "OTHER"];

export default function DocumentList({
  propertyId,
  leaseId,
  documents,
  onChange,
}: {
  propertyId?: string;
  leaseId?: string;
  documents: DocumentMeta[];
  onChange: () => void;
}) {
  const { t, lang } = useLanguage();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("OTHER");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  async function handleUpload(e: FormEvent) {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("title", title || file.name);
      formData.append("category", category);
      if (propertyId) formData.append("propertyId", propertyId);
      if (leaseId) formData.append("leaseId", leaseId);
      formData.append("file", file);
      await api.post("/documents", formData, { headers: { "Content-Type": "multipart/form-data" } });
      setTitle("");
      setFile(null);
      (document.getElementById("doc-file-input") as HTMLInputElement | null)?.value &&
        ((document.getElementById("doc-file-input") as HTMLInputElement).value = "");
      onChange();
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm(t("documents.deleteConfirm"))) return;
    await api.delete(`/documents/${id}`);
    onChange();
  }

  async function handleDownload(doc: DocumentMeta) {
    const res = await api.get(`/documents/${doc.id}/file`, { responseType: "blob" });
    const url = URL.createObjectURL(res.data as Blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = doc.fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
      <h2 className="mb-4 text-sm font-semibold text-slate-700">{t("documents.title")}</h2>

      <form onSubmit={handleUpload} className="mb-4 space-y-2 rounded-lg bg-slate-50 p-3">
        <div className="flex flex-wrap gap-2">
          <input
            placeholder={t("documents.documentTitle")}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="min-w-[140px] flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            id="doc-file-input"
            type="file"
            required
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="min-w-0 flex-1 text-xs file:mr-2 file:rounded-md file:border-0 file:bg-slate-200 file:px-2 file:py-1 file:text-xs"
          />
          <button
            type="submit"
            disabled={uploading || !file}
            className="shrink-0 rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {t("common.upload")}
          </button>
        </div>
      </form>

      <div className="space-y-2">
        {documents.length === 0 && <p className="text-sm text-slate-400">{t("documents.noDocuments")}</p>}
        {documents.map((doc) => (
          <div key={doc.id} className="flex items-center justify-between rounded-lg border border-slate-100 p-2.5">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="truncate text-sm font-medium text-slate-700">{doc.title}</p>
                <Badge value={doc.category} />
              </div>
              <p className="text-xs text-slate-400">
                {doc.fileName} · {formatBytes(doc.size)} · {formatDate(doc.createdAt, lang)}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <button onClick={() => handleDownload(doc)} className="text-xs font-medium text-brand-600 hover:underline">
                {t("common.download")}
              </button>
              <button onClick={() => handleDelete(doc.id)} className="text-xs font-medium text-rose-500 hover:underline">
                {t("common.delete")}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
