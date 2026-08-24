import { FormEvent, useState } from "react";
import { api } from "../api/client";
import { DocumentMeta, PaymentConfirmationRecord } from "../types";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { formatBytes, formatDate } from "../utils/format";
import Avatar from "./Avatar";

interface Props {
  kind: "rent" | "utility";
  /** Rent payments live under a lease, so the confirm URL needs the lease id. */
  leaseId?: string;
  paymentId: string;
  status: string;
  proofs: DocumentMeta[];
  confirmations: PaymentConfirmationRecord[];
  confirmationsRequired: number;
  onChange: () => void;
}

/**
 * Proof-of-payment and dual-control panel shared by rent installments and
 * utility bills: upload a receipt, then collect sign-offs from the required
 * number of distinct company accounts before the payment counts as paid.
 */
export default function PaymentPanel({
  kind,
  leaseId,
  paymentId,
  status,
  proofs,
  confirmations,
  confirmationsRequired,
  onChange,
}: Props) {
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const basePath = kind === "rent" ? `/leases/${leaseId}/payments/${paymentId}` : `/utility-bills/${paymentId}`;

  const alreadyConfirmed = confirmations.some((c) => c.confirmedById === user?.id);
  const isUploader = proofs.some((p) => p.uploadedById === user?.id);
  const remaining = Math.max(0, confirmationsRequired - confirmations.length);
  const isPaid = status === "PAID";
  // A payment can be PAID without sign-offs (imported, or recorded before the
  // dual-control rule was switched on) — don't claim it was fully confirmed.
  const meetsThreshold = confirmations.length >= confirmationsRequired;

  async function handleUpload(e: FormEvent) {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("title", file.name);
      formData.append("category", "PAYMENT_PROOF");
      formData.append(kind === "rent" ? "rentPaymentId" : "utilityBillId", paymentId);
      formData.append("file", file);
      await api.post("/documents", formData, { headers: { "Content-Type": "multipart/form-data" } });
      setFile(null);
      onChange();
    } catch (err: any) {
      setError(err.response?.data?.error ?? "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirm() {
    setBusy(true);
    setError(null);
    try {
      await api.post(`${basePath}/confirm`, { note: note || undefined });
      setNote("");
      onChange();
    } catch (err: any) {
      setError(err.response?.data?.error ?? "Confirmation failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleReject() {
    if (!confirm(t("payments.rejectConfirm"))) return;
    setBusy(true);
    setError(null);
    try {
      await api.post(`${basePath}/reject`);
      onChange();
    } catch (err: any) {
      setError(err.response?.data?.error ?? "Reset failed");
    } finally {
      setBusy(false);
    }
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
    <div className="space-y-4 rounded-lg bg-slate-50 p-4">
      {/* Proof of payment */}
      <div>
        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          {t("payments.proofOfPayment")}
        </h4>
        {proofs.length === 0 ? (
          <p className="text-sm text-slate-400">{t("payments.noProof")}</p>
        ) : (
          <div className="space-y-1.5">
            {proofs.map((proof) => (
              <div key={proof.id} className="flex items-center justify-between rounded-md bg-white px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm text-slate-700">{proof.fileName}</p>
                  <p className="text-xs text-slate-400">
                    {formatBytes(proof.size)} · {formatDate(proof.createdAt, lang)}
                  </p>
                </div>
                <button
                  onClick={() => handleDownload(proof)}
                  className="shrink-0 text-xs font-medium text-brand-600 hover:underline"
                >
                  {t("common.download")}
                </button>
              </div>
            ))}
          </div>
        )}

        {!isPaid && (
          <form onSubmit={handleUpload} className="mt-2 flex flex-wrap items-center gap-2">
            <input
              type="file"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="min-w-0 flex-1 text-xs file:mr-2 file:rounded-md file:border-0 file:bg-slate-200 file:px-2 file:py-1 file:text-xs"
            />
            <button
              type="submit"
              disabled={busy || !file}
              className="shrink-0 rounded-lg bg-slate-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {t("payments.uploadProof")}
            </button>
          </form>
        )}
      </div>

      {/* Confirmations */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            {t("payments.confirmations")}
          </h4>
          <span className={`text-xs font-medium ${isPaid ? "text-emerald-600" : "text-slate-500"}`}>
            {confirmations.length} {t("payments.confirmationProgress")} {confirmationsRequired}
            {!isPaid && remaining > 0 && ` · ${remaining} ${t("payments.needsMoreConfirmations")}`}
          </span>
        </div>

        <div className="mb-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className={`h-full rounded-full transition-all ${isPaid ? "bg-emerald-500" : "bg-indigo-500"}`}
            style={{
              width: isPaid
                ? "100%"
                : `${Math.min(100, (confirmations.length / confirmationsRequired) * 100)}%`,
            }}
          />
        </div>

        {confirmations.length === 0 ? (
          <p className="text-sm text-slate-400">{t("payments.noConfirmations")}</p>
        ) : (
          <div className="space-y-1.5">
            {confirmations.map((confirmation) => (
              <div key={confirmation.id} className="flex items-center gap-2 rounded-md bg-white px-3 py-2">
                <Avatar
                  name={confirmation.confirmedBy?.name ?? "?"}
                  color={confirmation.confirmedBy?.avatarColor}
                  size={22}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-slate-700">{confirmation.confirmedBy?.name}</p>
                  {confirmation.note && <p className="truncate text-xs text-slate-400">{confirmation.note}</p>}
                </div>
                <span className="shrink-0 text-xs text-slate-400">{formatDate(confirmation.createdAt, lang)}</span>
              </div>
            ))}
          </div>
        )}

        {isPaid && (
          <p className={`mt-2 text-sm font-medium ${meetsThreshold ? "text-emerald-600" : "text-slate-500"}`}>
            {meetsThreshold ? t("payments.fullyConfirmed") : t("payments.paidWithoutConfirmations")}
          </p>
        )}

        {!isPaid && (
          <div className="mt-3 space-y-2">
            {proofs.length === 0 && <p className="text-xs text-amber-600">{t("payments.proofRequired")}</p>}
            {alreadyConfirmed && <p className="text-xs text-slate-500">{t("payments.alreadyConfirmed")}</p>}
            {!alreadyConfirmed && isUploader && (
              <p className="text-xs text-amber-600">{t("payments.cannotSelfConfirm")}</p>
            )}

            {!alreadyConfirmed && !isUploader && proofs.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t("payments.addNote")}
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
                <button
                  onClick={handleConfirm}
                  disabled={busy}
                  className="shrink-0 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {busy ? t("payments.confirming") : t("payments.confirm")}
                </button>
              </div>
            )}

            {(proofs.length > 0 || confirmations.length > 0) && (
              <button onClick={handleReject} disabled={busy} className="text-xs font-medium text-rose-500 hover:underline">
                {t("payments.reject")}
              </button>
            )}
          </div>
        )}

        {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}
      </div>
    </div>
  );
}
