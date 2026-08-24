import { useState } from "react";
import { api } from "../api/client";
import { useLanguage } from "../context/LanguageContext";

function triggerDownload(data: BlobPart, contentDisposition: string | undefined, fallbackName: string) {
  const match = contentDisposition && /filename="?([^"]+)"?/.exec(contentDisposition);
  const filename = match ? match[1] : fallbackName;
  const url = URL.createObjectURL(new Blob([data]));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Downloads the current (filtered) list view as an .xlsx file. */
export default function ExportButton({
  entity,
  query,
  className,
}: {
  entity: string;
  query?: Record<string, string | undefined>;
  className?: string;
}) {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(false);

  async function handleExport() {
    setLoading(true);
    try {
      const res = await api.get(`/export/xlsx/${entity}`, {
        params: query,
        responseType: "blob",
      });
      triggerDownload(res.data, res.headers["content-disposition"], `${entity}.xlsx`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      onClick={handleExport}
      disabled={loading}
      className={
        className ??
        "rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-60"
      }
    >
      {loading ? t("common.exporting") : `📊 ${t("common.exportExcel")}`}
    </button>
  );
}

/** Downloads a generated .docx (lease agreement / utility invoice) for one record. */
export async function downloadDocx(path: string, fallbackName: string) {
  const res = await api.get(path, { responseType: "blob" });
  triggerDownload(res.data, res.headers["content-disposition"], fallbackName);
}
