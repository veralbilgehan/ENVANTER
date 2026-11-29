import { useState, useEffect, useMemo } from 'react';
import {
  History, X, Search, RefreshCw, Download, FileJson,
  User as UserIcon, Clock, RotateCcw, ArrowRight,
  GitCommit, ShieldCheck, Filter, ChevronDown, ChevronUp,
  Layers, Sparkles
} from 'lucide-react';
import { AuditActionType, AuditFieldChange, AuditLogEntry, InventoryRecord } from '../types';
import { fetchAuditLogsForRecord } from '../services/dbStorage';
import {
  exportAuditLogCSV,
  exportAuditLogJSON,
  mergeAuditLogs,
  parseVersionNumber
} from '../services/auditService';

interface AuditLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  record: InventoryRecord | null;
  onRevertField?: (record: InventoryRecord, change: AuditFieldChange, sourceEntry: AuditLogEntry) => void;
  showToast?: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

const ACTION_META: Record<AuditActionType, { label: string; badgeClass: string }> = {
  create: { label: 'Oluşturma', badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  update: { label: 'Güncelleme', badgeClass: 'bg-blue-100 text-blue-800 border-blue-200' },
  status_change: { label: 'Durum Değişikliği', badgeClass: 'bg-amber-100 text-amber-900 border-amber-200' },
  restore: { label: 'Geri Yükleme', badgeClass: 'bg-purple-100 text-purple-800 border-purple-200' },
  import: { label: 'İçe Aktarma', badgeClass: 'bg-teal-100 text-teal-800 border-teal-200' },
  template: { label: 'Şablon Uygulama', badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200' }
};

function formatDateTimeFull(iso: string): string {
  try {
    return new Date(iso).toLocaleString('tr-TR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  } catch {
    return iso;
  }
}

export function AuditLogModal({
  isOpen,
  onClose,
  record,
  onRevertField,
  showToast
}: AuditLogModalProps) {
  const [entries, setEntries] = useState<AuditLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState<string>('all');
  const [editorFilter, setEditorFilter] = useState<string>('all');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const loadLogs = async (targetRecord: InventoryRecord) => {
    setIsLoading(true);
    try {
      const fetched = await fetchAuditLogsForRecord(targetRecord.id);
      const merged = mergeAuditLogs(targetRecord.auditLog, fetched);
      setEntries(merged);
      // Expand first 5 entries by default
      const initialExpanded: Record<string, boolean> = {};
      merged.slice(0, 5).forEach(e => {
        initialExpanded[e.id] = true;
      });
      setExpandedIds(initialExpanded);
    } catch (err) {
      console.warn('Error loading audit logs:', err);
      setEntries(mergeAuditLogs(targetRecord.auditLog));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && record) {
      setEntries(mergeAuditLogs(record.auditLog));
      loadLogs(record);
    }
  }, [isOpen, record?.id, record?.versionNumber, record?.auditLog?.length]);

  const uniqueEditors = useMemo(() => {
    const map = new Map<string, string>();
    entries.forEach(e => {
      const uname = e.editedBy?.username || 'sistem';
      const label = e.editedBy?.fullName ? `${e.editedBy.fullName} (@${uname})` : `@${uname}`;
      map.set(uname, label);
    });
    return Array.from(map.entries());
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return entries.filter(entry => {
      if (actionFilter !== 'all' && entry.action !== actionFilter) return false;
      if (editorFilter !== 'all' && (entry.editedBy?.username || 'sistem') !== editorFilter) return false;
      if (!q) return true;

      const inHeader =
        (entry.version || '').toLowerCase().includes(q) ||
        `#${entry.versionNumber}`.includes(q) ||
        (entry.summary || '').toLowerCase().includes(q) ||
        (entry.editedBy?.fullName || '').toLowerCase().includes(q) ||
        (entry.editedBy?.username || '').toLowerCase().includes(q);

      if (inHeader) return true;

      return (entry.changes || []).some(
        c =>
          (c.fieldLabel || '').toLowerCase().includes(q) ||
          (c.field || '').toLowerCase().includes(q) ||
          (c.before || '').toLowerCase().includes(q) ||
          (c.after || '').toLowerCase().includes(q)
      );
    });
  }, [entries, searchTerm, actionFilter, editorFilter]);

  const totalFieldChanges = useMemo(
    () => entries.reduce((sum, e) => sum + (e.changes?.length || 0), 0),
    [entries]
  );

  if (!isOpen || !record) return null;

  const currentVersionNum = Math.max(
    parseVersionNumber(record),
    entries[0]?.versionNumber || 1
  );

  const toggleExpand = (id: string) => {
    setExpandedIds(prev => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">

        {/* Modal Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#143427] via-[#1B4332] to-[#2D6A4F] text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-white/10 rounded-xl border border-white/20">
              <History className="w-6 h-6 text-emerald-300" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-extrabold tracking-tight">
                  Sürüm Geçmişi & Denetim İzi (Audit Log)
                </h2>
                <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold bg-emerald-400/20 text-emerald-200 border border-emerald-400/30 px-2.5 py-0.5 rounded-full">
                  <GitCommit className="w-3 h-3" />
                  {record.version || 'v1.0'} • Sürüm #{currentVersionNum}
                </span>
              </div>
              <p className="text-xs text-emerald-100/90 mt-0.5">
                <strong>{record.unvan || record.title}</strong> ({record.projectCode || 'PRJ-KVK'}) — Her güncelleme zaman damgası, kullanıcı ve öncesi/sonrası değer farklarıyla sürümlenir.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => loadLogs(record)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors"
              title="Sunucu ve Bulut Denetim Kayıtlarını Yenile"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Yenile</span>
            </button>

            <button
              type="button"
              onClick={() => {
                exportAuditLogCSV(record, filteredEntries);
                showToast?.('success', 'Denetim İzi CSV İndirildi', `${filteredEntries.length} sürüm kaydı CSV olarak dışa aktarıldı.`);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-300/30 text-xs font-bold text-emerald-100 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>

            <button
              type="button"
              onClick={() => {
                exportAuditLogJSON(record, filteredEntries);
                showToast?.('success', 'Denetim İzi JSON İndirildi', `${filteredEntries.length} sürüm kaydı JSON olarak dışa aktarıldı.`);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/25 hover:bg-amber-500/40 border border-amber-300/30 text-xs font-bold text-amber-100 transition-colors"
            >
              <FileJson className="w-3.5 h-3.5" />
              <span>JSON</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* KPI Summary Strip */}
        <div className="px-6 py-3 bg-slate-900 text-white grid grid-cols-2 md:grid-cols-4 gap-3 border-b border-slate-800">
          <div className="bg-white/5 border border-white/10 rounded-xl px-3.5 py-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Aktif Sürüm
            </span>
            <span className="text-base font-black text-emerald-300 font-mono">
              {record.version || 'v1.0'} <span className="text-xs font-semibold text-slate-300">(#{currentVersionNum})</span>
            </span>
          </div>

          <div className="bg-white/5 border border-white/10 rounded-xl px-3.5 py-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Toplam Sürüm / Alan Farkı
            </span>
            <span className="text-base font-black text-white">
              {entries.length} Sürüm <span className="text-xs font-semibold text-emerald-300">({totalFieldChanges} alan değişikliği)</span>
            </span>
          </div>

          <div className="bg-white/5 border border-white/10 rounded-xl px-3.5 py-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Değişiklik Yapan Kullanıcılar
            </span>
            <span className="text-base font-black text-white">
              {uniqueEditors.length} Yetkili
            </span>
          </div>

          <div className="bg-white/5 border border-white/10 rounded-xl px-3.5 py-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Son Güncelleme Zamanı
            </span>
            <span className="text-xs font-bold text-emerald-200 block mt-1">
              {formatDateTimeFull(entries[0]?.timestamp || record.updatedAt || record.createdAt)}
            </span>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Alan adı, önceki/sonraki değer, kullanıcı veya sürüm no ara..."
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 bg-white border border-slate-300 rounded-xl px-2.5 py-1.5">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                className="text-xs font-semibold text-slate-700 bg-transparent focus:outline-none"
              >
                <option value="all">Tüm İşlemler</option>
                <option value="update">Güncelleme</option>
                <option value="create">Oluşturma</option>
                <option value="restore">Geri Yükleme</option>
                <option value="status_change">Durum Değişikliği</option>
                <option value="template">Şablon Uygulama</option>
                <option value="import">İçe Aktarma</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 bg-white border border-slate-300 rounded-xl px-2.5 py-1.5">
              <UserIcon className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={editorFilter}
                onChange={(e) => setEditorFilter(e.target.value)}
                className="text-xs font-semibold text-slate-700 bg-transparent focus:outline-none max-w-[180px]"
              >
                <option value="all">Tüm Kullanıcılar</option>
                {uniqueEditors.map(([uname, label]) => (
                  <option key={uname} value={uname}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Version Timeline Body */}
        <div className="flex-1 overflow-y-auto p-5 bg-slate-100/70 space-y-4">
          {filteredEntries.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-2">
              <History className="w-12 h-12 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">
                {entries.length === 0
                  ? 'Bu kayıt için henüz sürüm geçmişi oluşmadı'
                  : 'Filtre kriterlerine uyan denetim izi kaydı bulunamadı'}
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Kayıt üzerinde yaptığınız her alan değişikliği, zaman damgası, kullanıcı bilgisi ve öncesi/sonrası farklarıyla otomatik olarak burada listelenir.
              </p>
            </div>
          ) : (
            filteredEntries.map((entry, idx) => {
              const isLatest = idx === 0 && actionFilter === 'all' && editorFilter === 'all' && !searchTerm;
              const isExpanded = expandedIds[entry.id] !== false;
              const actionMeta = ACTION_META[entry.action] || ACTION_META.update;

              return (
                <div
                  key={entry.id}
                  className={`bg-white rounded-2xl border overflow-hidden transition-all shadow-xs ${
                    isLatest ? 'border-emerald-400 ring-2 ring-emerald-500/15' : 'border-slate-200'
                  }`}
                >
                  {/* Entry Header */}
                  <div
                    onClick={() => toggleExpand(entry.id)}
                    className="px-4 py-3 bg-slate-50/90 hover:bg-slate-100/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5 cursor-pointer select-none transition-colors"
                  >
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-black px-2.5 py-1 rounded-lg bg-[#1B4332] text-emerald-200 shadow-2xs">
                        <Layers className="w-3 h-3 text-emerald-300" />
                        {entry.version} (#{entry.versionNumber})
                      </span>

                      {isLatest && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-600 text-white">
                          <Sparkles className="w-2.5 h-2.5" /> Güncel Sürüm
                        </span>
                      )}

                      <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${actionMeta.badgeClass}`}>
                        {actionMeta.label}
                      </span>

                      <span className="text-xs font-bold text-slate-800">
                        {entry.summary}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-[11px] text-slate-600">
                      <span className="inline-flex items-center gap-1.5 bg-white border border-slate-200 px-2.5 py-1 rounded-lg font-semibold text-slate-700">
                        <UserIcon className="w-3.5 h-3.5 text-emerald-700" />
                        <span>{entry.editedBy?.fullName || entry.editedBy?.username || 'Sistem'}</span>
                        <span className="text-slate-400 font-mono text-[10px]">
                          @{entry.editedBy?.username || 'sistem'}
                        </span>
                      </span>

                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-600 bg-white border border-slate-200 px-2.5 py-1 rounded-lg">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {formatDateTimeFull(entry.timestamp)}
                      </span>

                      <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                        {entry.changes?.length || 0} alan
                      </span>

                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-slate-500" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-500" />
                      )}
                    </div>
                  </div>

                  {/* Field-Level Before / After Diffs */}
                  {isExpanded && (
                    <div className="p-4">
                      {!entry.changes || entry.changes.length === 0 ? (
                        <div className="text-xs text-slate-500 italic bg-slate-50 rounded-xl p-3 border border-slate-200">
                          Bu sürüm kaydında ek alan farkı bulunmamaktadır (başlangıç veya sistem kaydı).
                        </div>
                      ) : (
                        <div className="overflow-x-auto rounded-xl border border-slate-200">
                          <table className="w-full text-xs border-collapse">
                            <thead>
                              <tr className="bg-slate-100 text-slate-700 text-left">
                                <th className="py-2 px-3 border-b border-slate-200 font-extrabold w-[24%]">
                                  Değişen Alan
                                </th>
                                <th className="py-2 px-3 border-b border-slate-200 font-extrabold w-[34%]">
                                  Önceki Değer (Before)
                                </th>
                                <th className="py-2 px-3 border-b border-slate-200 font-extrabold w-[34%]">
                                  Yeni Değer (After)
                                </th>
                                {onRevertField && (
                                  <th className="py-2 px-3 border-b border-slate-200 font-extrabold text-right w-[8%]">
                                    İşlem
                                  </th>
                                )}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {entry.changes.map((change, cIdx) => (
                                <tr key={`${entry.id}_${change.field}_${cIdx}`} className="hover:bg-slate-50/70 align-top">
                                  <td className="py-2.5 px-3">
                                    <div className="font-bold text-slate-800">{change.fieldLabel}</div>
                                    <div className="text-[10px] font-mono text-slate-400 mt-0.5">{change.field}</div>
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <div className="bg-rose-50/80 border border-rose-200/80 text-rose-950 rounded-lg px-2.5 py-1.5 whitespace-pre-wrap break-words font-medium leading-relaxed">
                                      {change.before || '(Boş)'}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <div className="flex items-start gap-1.5">
                                      <ArrowRight className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0 mt-2 hidden sm:block" />
                                      <div className="flex-1 bg-emerald-50/80 border border-emerald-200/80 text-emerald-950 rounded-lg px-2.5 py-1.5 whitespace-pre-wrap break-words font-medium leading-relaxed">
                                        {change.after || '(Boş)'}
                                      </div>
                                    </div>
                                  </td>
                                  {onRevertField && (
                                    <td className="py-2.5 px-3 text-right">
                                      <button
                                        type="button"
                                        onClick={() => onRevertField(record, change, entry)}
                                        title={`"${change.fieldLabel}" alanını "${entry.version}" öncesi değerine geri yükle`}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-purple-600 hover:text-white text-slate-700 font-bold text-[11px] border border-slate-200 hover:border-purple-600 transition-colors whitespace-nowrap"
                                      >
                                        <RotateCcw className="w-3 h-3" />
                                        <span>Geri Al</span>
                                      </button>
                                    </td>
                                  )}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>
              Denetim izi kayıtları değiştirilemez (append-only) olarak lokal veritabanı, sunucu ve bulutta saklanır.
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold rounded-xl transition-colors"
          >
            Kapat
          </button>
        </div>

      </div>
    </div>
  );
}
