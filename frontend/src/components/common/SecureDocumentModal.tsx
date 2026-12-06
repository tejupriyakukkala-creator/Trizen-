import { useEffect, useState } from 'react';
import { Download, FileText, Loader2, ShieldCheck, X } from 'lucide-react';
import { api, extractApiError, resolveApiAssetPath } from '@/services/api';
import { VerificationDocument } from '@/types';
import { formatDocumentType, formatFileSize } from '@/utils/formatters';

interface SecureDocumentModalProps {
  document: VerificationDocument | null;
  onClose: () => void;
}

export function SecureDocumentModal({ document, onClose }: SecureDocumentModalProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!document) {
      setObjectUrl(null);
      setError(null);
      return;
    }

    let active = true;
    let createdUrl: string | null = null;

    async function fetchProtectedFile() {
      setLoading(true);
      setError(null);
      try {
        const res = await api.get(resolveApiAssetPath(document!.viewUrl), {
          responseType: 'blob',
        });
        const blob = new Blob([res.data], { type: document!.mimeType });
        createdUrl = URL.createObjectURL(blob);
        if (active) {
          setObjectUrl(createdUrl);
        } else {
          URL.revokeObjectURL(createdUrl);
        }
      } catch (err) {
        if (active) {
          setError(extractApiError(err, 'Unable to load secure verification document.'));
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchProtectedFile();

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [document]);

  if (!document) return null;

  const isPdf = document.mimeType === 'application/pdf';

  const handleDownload = async () => {
    try {
      const separator = document.viewUrl.includes('?') ? '&' : '?';
      const res = await api.get(resolveApiAssetPath(`${document.viewUrl}${separator}download=1`), {
        responseType: 'blob',
      });
      const blobUrl = URL.createObjectURL(new Blob([res.data], { type: document.mimeType }));
      const a = window.document.createElement('a');
      a.href = blobUrl;
      a.download = document.originalName;
      window.document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
    } catch (err) {
      setError(extractApiError(err, 'Download failed.'));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-sm">
      <div className="flex h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-elevated">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <FileText className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="truncate text-sm font-bold text-slate-900">{document.originalName}</h3>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                  <ShieldCheck className="h-3 w-3" />
                  Authorized Stream
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {formatDocumentType(document.docType)} • {formatFileSize(document.size)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button type="button" onClick={handleDownload} className="btn-secondary px-3 py-2 text-xs">
              <Download className="h-4 w-4" />
              Download
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="relative flex-1 overflow-auto bg-slate-100 p-4 flex items-center justify-center">
          {loading && (
            <div className="flex flex-col items-center gap-2 text-slate-600">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
              <p className="text-sm font-medium">Decrypting & streaming document...</p>
            </div>
          )}

          {!loading && error && (
            <div className="max-w-md rounded-xl border border-rose-200 bg-rose-50 p-5 text-center">
              <p className="text-sm font-semibold text-rose-800">Failed to load document</p>
              <p className="mt-1 text-xs text-rose-700">{error}</p>
            </div>
          )}

          {!loading && !error && objectUrl && (
            isPdf ? (
              <iframe
                src={objectUrl}
                title={document.originalName}
                className="h-full w-full rounded-xl border border-slate-200 bg-white"
              />
            ) : (
              <img
                src={objectUrl}
                alt={document.originalName}
                className="max-h-full max-w-full rounded-xl object-contain shadow-sm"
              />
            )
          )}
        </div>
      </div>
    </div>
  );
}
