import { useState, useRef, useEffect, ReactNode } from 'react';
import { 
  Database, Plus, Save, Sparkles, FileEdit, Building2, 
  FileText, LogOut, LogIn, Shield,
  Eye, MessageSquare, Columns, Scale, BarChart3, ChevronDown,
  Users, HardDrive, Lock, FileCheck, FileDown, Check, Printer, Maximize2, History
} from 'lucide-react';
import { InventoryRecord, User } from '../types';
import { analyzeKVKKCompliance } from '../services/complianceAnalyzer';
import { exportSingleRecordJSON } from '../services/dbStorage';
import {
  exportWordDocument,
  exportExcelSpreadsheet,
  exportTextDocument,
  exportCSVDocument,
  exportPDFDocument
} from '../services/exportService';

export type FastEditorTabId = 'genel' | 'org' | 'birim' | 'raci' | 'kayit' | 'guvenlik' | 'kategori' | 'imha';

interface NavbarProps {
  activeRecord: InventoryRecord;
  recordsCount: number;
  currentUser: User | null;
  activeView: 'assistant' | 'split' | 'preview';
  onViewChange: (view: 'assistant' | 'split' | 'preview') => void;
  onOpenDatabase: () => void;
  onOpenTemplates: () => void;
  onOpenFastEditor: (tab?: FastEditorTabId) => void;
  onOpenCompliance?: () => void;
  onOpenRaciModal?: () => void;
  onOpenAuditLog?: () => void;
  onNewRecord: () => void;
  onSaveRecord: () => void;
  onOpenLogin: () => void;
  onLogout: () => void;
  onOpenFullscreenPreview?: () => void;
  isSaving?: boolean;
}

export function Navbar({
  activeRecord,
  recordsCount,
  currentUser,
  activeView,
  onViewChange,
  onOpenDatabase,
  onOpenTemplates,
  onOpenFastEditor,
  onOpenCompliance,
  onOpenRaciModal,
  onOpenAuditLog,
  onNewRecord,
  onSaveRecord,
  onOpenLogin,
  onLogout,
  onOpenFullscreenPreview,
  isSaving
}: NavbarProps) {
  const [isQuickMenuDropdownOpen, setIsQuickMenuDropdownOpen] = useState(false);
  const [isDataEntryDropdownOpen, setIsDataEntryDropdownOpen] = useState(false);
  const [isSaveReportDropdownOpen, setIsSaveReportDropdownOpen] = useState(false);
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);

  const quickMenuDropdownRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const saveReportDropdownRef = useRef<HTMLDivElement>(null);
  const userDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (quickMenuDropdownRef.current && !quickMenuDropdownRef.current.contains(target)) {
        setIsQuickMenuDropdownOpen(false);
      }
      if (dropdownRef.current && !dropdownRef.current.contains(target)) {
        setIsDataEntryDropdownOpen(false);
      }
      if (saveReportDropdownRef.current && !saveReportDropdownRef.current.contains(target)) {
        setIsSaveReportDropdownOpen(false);
      }
      if (userDropdownRef.current && !userDropdownRef.current.contains(target)) {
        setIsUserDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const statusLabels: Record<string, { label: string; color: string }> = {
    draft: { label: 'Taslak', color: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
    review: { label: 'İnceleniyor', color: 'bg-blue-500/20 text-blue-300 border-blue-500/30' },
    finalized: { label: 'Onaylandı', color: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30' },
    active: { label: 'Aktif Veritabanı Kaydı', color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' }
  };

  const status = statusLabels[activeRecord.status] || statusLabels.draft;
  const complianceReport = analyzeKVKKCompliance(activeRecord);

  const activeViewLabel =
    activeView === 'assistant'
      ? 'Sorular'
      : activeView === 'preview'
        ? 'Canlı Ön İzleme'
        : 'Yan Yana';

  const dataEntrySections: { id: FastEditorTabId; label: string; sub: string; icon: ReactNode }[] = [
    { id: 'genel', label: '1. Firma & İletişim Bilgileri', sub: 'Maddeler 1-9', icon: <Building2 className="w-3.5 h-3.5 text-emerald-600" /> },
    { id: 'org', label: '2. Organizasyon & Komite', sub: 'Maddeler 10-14', icon: <Users className="w-3.5 h-3.5 text-blue-600" /> },
    { id: 'birim', label: '3. Birim Görevleri & Sorumluluklar', sub: 'Maddeler 15-19', icon: <Shield className="w-3.5 h-3.5 text-indigo-600" /> },
    { id: 'raci', label: 'Ters Şemsiye RACI Matrisi', sub: 'Rol Dağılımı', icon: <BarChart3 className="w-3.5 h-3.5 text-purple-600" /> },
    { id: 'kayit', label: '4. Veri Kayıt Ortamları & Bulut', sub: 'Maddeler 20-24', icon: <HardDrive className="w-3.5 h-3.5 text-amber-600" /> },
    { id: 'guvenlik', label: '5. Veri Güvenliği Tedbirleri', sub: 'Maddeler 25-27', icon: <Lock className="w-3.5 h-3.5 text-rose-600" /> },
    { id: 'kategori', label: '6. Kişisel Veri Kategorileri', sub: 'Maddeler 28-33', icon: <Database className="w-3.5 h-3.5 text-teal-600" /> },
    { id: 'imha', label: '7. Saklama ve İmha Süreleri', sub: 'Maddeler 34-37', icon: <FileCheck className="w-3.5 h-3.5 text-emerald-700" /> },
  ];

  return (
    <header className="bg-gradient-to-r from-[#143427] via-[#1B4332] to-[#2D6A4F] text-white border-b border-emerald-800/40 shadow-lg px-3 lg:px-6 py-2.5 flex-shrink-0 z-40">
      <div className="max-w-[1750px] mx-auto flex flex-wrap items-center justify-between gap-2.5">
        
        {/* Left: Brand & Active Record Meta & Company Badge */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center shadow-inner flex-shrink-0">
            <FileText className="w-5 h-5 text-emerald-300" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-extrabold text-sm md:text-base tracking-tight text-white flex items-center gap-2">
                KVKK GÖREV & ENVANTER VERİTABANI
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium bg-emerald-400/20 text-emerald-200 border border-emerald-400/30 px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Canlı Sistem
              </span>
            </div>
            
            <div className="flex items-center gap-2 text-xs text-emerald-100/90 mt-0.5">
              <span className="font-semibold text-white flex items-center gap-1 truncate max-w-[220px] md:max-w-[320px]" title={currentUser?.companyName || activeRecord.unvan || activeRecord.title}>
                <Building2 className="w-3.5 h-3.5 text-emerald-300 flex-shrink-0" />
                {currentUser?.companyName || activeRecord.unvan || activeRecord.title || 'İsimsiz Şirket Kaydı'}
              </span>
              <span className="text-emerald-400/60">•</span>
              <span className="font-mono text-[11px] bg-black/20 px-1.5 py-0.5 rounded text-emerald-200">
                {activeRecord.projectCode || 'PRJ-KVK'}
              </span>
              {onOpenAuditLog && (
                <button
                  type="button"
                  onClick={onOpenAuditLog}
                  title="Sürüm Geçmişi ve Denetim İzini Görüntüle"
                  className="inline-flex items-center gap-1 font-mono text-[10px] font-bold bg-emerald-400/20 hover:bg-emerald-400/35 text-emerald-200 border border-emerald-400/35 px-1.5 py-0.5 rounded transition-colors"
                >
                  <History className="w-3 h-3" />
                  <span>{activeRecord.version || 'v1.0'}</span>
                  {activeRecord.auditLog && activeRecord.auditLog.length > 0 && (
                    <span className="text-emerald-100/90">({activeRecord.auditLog.length})</span>
                  )}
                </button>
              )}
              <span className="hidden md:inline-flex text-emerald-400/60">•</span>
              <span className={`hidden md:inline-flex text-[10px] font-medium px-2 py-0.5 rounded-full border ${status.color}`}>
                {status.label}
              </span>
            </div>
          </div>
        </div>

        {/* Right / Center: Unified Downward-Opening Dropdown Menus */}
        <div className="flex items-center gap-2 flex-wrap">
          
          {/* 1. SORULAR, CANLI ÖN İZLEME, KAYDET & YENİ KAYIT BAŞLAT Downward Dropdown */}
          <div className="relative" ref={quickMenuDropdownRef}>
            <button
              type="button"
              onClick={() => {
                setIsQuickMenuDropdownOpen(prev => !prev);
                setIsDataEntryDropdownOpen(false);
                setIsSaveReportDropdownOpen(false);
                setIsUserDropdownOpen(false);
              }}
              className="flex items-center gap-2 px-3.5 py-2 bg-black/30 hover:bg-black/45 text-white font-extrabold text-xs rounded-xl shadow-md border border-emerald-400/50 transition-all"
            >
              {activeView === 'preview' ? (
                <Eye className="w-3.5 h-3.5 text-emerald-300" />
              ) : activeView === 'assistant' ? (
                <MessageSquare className="w-3.5 h-3.5 text-emerald-300" />
              ) : (
                <Columns className="w-3.5 h-3.5 text-emerald-300" />
              )}
              <span>{activeViewLabel.toUpperCase()} & KAYIT</span>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <ChevronDown className={`w-3.5 h-3.5 text-emerald-300 transition-transform duration-200 ${isQuickMenuDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {isQuickMenuDropdownOpen && (
              <div className="absolute right-0 sm:left-0 mt-2 w-72 bg-white text-slate-800 rounded-2xl shadow-2xl border border-slate-200 py-2 z-50 animate-in fade-in slide-in-from-top-2">
                <div className="px-3.5 py-1.5 border-b border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase tracking-wider text-emerald-950 flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-emerald-600" />
                    GÖRÜNÜM & KAYIT İŞLEMLERİ
                  </span>
                  <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                    {activeViewLabel}
                  </span>
                </div>

                <div className="p-1.5 space-y-1">
                  {/* Sorular */}
                  <button
                    type="button"
                    onClick={() => {
                      onViewChange('assistant');
                      setIsQuickMenuDropdownOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 text-xs font-bold rounded-xl transition-colors ${
                      activeView === 'assistant'
                        ? 'bg-emerald-700 text-white shadow-xs'
                        : 'text-slate-800 hover:bg-emerald-50 hover:text-emerald-900'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <MessageSquare className={`w-3.5 h-3.5 ${activeView === 'assistant' ? 'text-emerald-200' : 'text-emerald-600'}`} />
                      Sorular (Soru-Cevap 1-37)
                    </span>
                    {activeView === 'assistant' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-200" />
                    ) : (
                      <span className="text-[10px] font-semibold bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded">Asistan</span>
                    )}
                  </button>

                  {/* Canlı Ön İzleme */}
                  <button
                    type="button"
                    onClick={() => {
                      onViewChange('preview');
                      setIsQuickMenuDropdownOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 text-xs font-bold rounded-xl transition-colors ${
                      activeView === 'preview'
                        ? 'bg-emerald-700 text-white shadow-xs'
                        : 'text-slate-800 hover:bg-emerald-50 hover:text-emerald-900'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Eye className={`w-3.5 h-3.5 ${activeView === 'preview' ? 'text-emerald-200' : 'text-emerald-600'}`} />
                      Canlı Ön İzleme
                    </span>
                    {activeView === 'preview' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-200" />
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Canlı
                      </span>
                    )}
                  </button>

                  {/* Yan Yana (Çift Ekran) */}
                  <button
                    type="button"
                    onClick={() => {
                      onViewChange('split');
                      setIsQuickMenuDropdownOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 text-xs font-bold rounded-xl transition-colors ${
                      activeView === 'split'
                        ? 'bg-emerald-700 text-white shadow-xs'
                        : 'text-slate-800 hover:bg-emerald-50 hover:text-emerald-900'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Columns className={`w-3.5 h-3.5 ${activeView === 'split' ? 'text-emerald-200' : 'text-emerald-600'}`} />
                      Yan Yana (Sorular + Ön İzleme)
                    </span>
                    {activeView === 'split' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-200" />
                    ) : (
                      <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">Bölünmüş</span>
                    )}
                  </button>

                  <div className="my-1 border-t border-slate-100" />

                  {/* Kaydet */}
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => {
                      onSaveRecord();
                      setIsQuickMenuDropdownOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-extrabold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl shadow-xs transition-colors disabled:opacity-50"
                  >
                    <span className="flex items-center gap-2">
                      <Save className="w-3.5 h-3.5" />
                      {isSaving ? 'Kaydediliyor...' : 'Kaydet'}
                    </span>
                    <span className="text-[10px] font-semibold bg-white/20 px-1.5 py-0.5 rounded">Veritabanı</span>
                  </button>

                  {/* Yeni Kayıt Başlat */}
                  <button
                    type="button"
                    onClick={() => {
                      onNewRecord();
                      setIsQuickMenuDropdownOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-extrabold text-emerald-950 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <Plus className="w-3.5 h-3.5 text-emerald-700" />
                      Yeni Kayıt Başlat
                    </span>
                    <span className="text-[10px] font-bold bg-emerald-200 text-emerald-900 px-1.5 py-0.5 rounded">+ Yeni Form</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 2. VERİ GİRİŞİ Downward Dropdown Menu */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => {
                setIsDataEntryDropdownOpen(prev => !prev);
                setIsQuickMenuDropdownOpen(false);
                setIsSaveReportDropdownOpen(false);
                setIsUserDropdownOpen(false);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 text-[#102a1f] font-extrabold text-xs rounded-xl shadow-md border border-emerald-300 transition-all"
            >
              <FileEdit className="w-3.5 h-3.5" />
              <span>VERİ GİRİŞİ</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isDataEntryDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {isDataEntryDropdownOpen && (
              <div className="absolute right-0 sm:left-0 mt-2 w-72 bg-white text-slate-800 rounded-2xl shadow-2xl border border-slate-200 py-2 z-50 animate-in fade-in slide-in-from-top-2 max-h-[82vh] overflow-y-auto">
                <div className="px-3.5 py-1.5 border-b border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase tracking-wider text-emerald-900 flex items-center gap-1.5">
                    <FileEdit className="w-3.5 h-3.5 text-emerald-600" />
                    VERİ GİRİŞİ & BÖLÜMLER
                  </span>
                  <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                    1-37 Madde
                  </span>
                </div>

                {/* Hızlı Veri Giriş & Görünüm Araçları */}
                <div className="p-1.5 space-y-1 border-b border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      onViewChange('assistant');
                      setIsDataEntryDropdownOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-800 hover:bg-emerald-50 hover:text-emerald-900 rounded-xl transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                      Sorular (Soru-Cevap Asistanı)
                    </span>
                    <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">1-37</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onViewChange('preview');
                      setIsDataEntryDropdownOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-800 hover:bg-emerald-50 hover:text-emerald-900 rounded-xl transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <Eye className="w-3.5 h-3.5 text-emerald-600" />
                      Canlı Ön İzleme
                    </span>
                    <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">Rapor</span>
                  </button>

                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => {
                      onSaveRecord();
                      setIsDataEntryDropdownOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-800 hover:bg-emerald-50 hover:text-emerald-900 rounded-xl transition-colors disabled:opacity-50"
                  >
                    <span className="flex items-center gap-2">
                      <Save className="w-3.5 h-3.5 text-emerald-600" />
                      {isSaving ? 'Kaydediliyor...' : 'Kaydet'}
                    </span>
                    <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">Veritabanı</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onNewRecord();
                      setIsDataEntryDropdownOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-800 hover:bg-emerald-50 hover:text-emerald-900 rounded-xl transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <Plus className="w-3.5 h-3.5 text-emerald-600" />
                      Yeni Kayıt Başlat
                    </span>
                    <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">+ Yeni</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onOpenFastEditor('genel');
                      setIsDataEntryDropdownOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-800 hover:bg-emerald-50 hover:text-emerald-900 rounded-xl transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <FileEdit className="w-3.5 h-3.5 text-blue-600" />
                      Hızlı Düzenle (Tüm Form)
                    </span>
                    <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">Toplu Giriş</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onOpenTemplates();
                      setIsDataEntryDropdownOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-800 hover:bg-emerald-50 hover:text-emerald-900 rounded-xl transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      Hazır Sektör Şablonları
                    </span>
                    <span className="text-[10px] font-semibold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded">Şablonlar</span>
                  </button>
                </div>

                {/* Bölüm Bazlı Veri Girişi (1-7) */}
                <div className="px-3.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Bölüm Bazlı Veri Girişi
                </div>
                <div className="p-1.5 space-y-0.5 max-h-60 overflow-y-auto">
                  {dataEntrySections.map(sec => (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => {
                        onOpenFastEditor(sec.id);
                        setIsDataEntryDropdownOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-950 rounded-lg transition-colors text-left"
                    >
                      <span className="flex items-center gap-2 truncate">
                        {sec.icon}
                        <span className="truncate font-semibold">{sec.label}</span>
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono ml-2 flex-shrink-0">{sec.sub}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 3. KAYIT YERİ & RAPOR Downward Dropdown Menu */}
          <div className="relative" ref={saveReportDropdownRef}>
            <button
              type="button"
              onClick={() => {
                setIsSaveReportDropdownOpen(prev => !prev);
                setIsQuickMenuDropdownOpen(false);
                setIsDataEntryDropdownOpen(false);
                setIsUserDropdownOpen(false);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-[#0f281e] hover:bg-[#143427] text-white font-extrabold text-xs rounded-xl shadow-md border border-emerald-400/50 transition-all"
            >
              <Save className="w-3.5 h-3.5 text-emerald-300" />
              <span>KAYIT YERİ & RAPOR</span>
              <span className={`text-[10px] font-black px-1.5 py-0.2 rounded-md ${
                complianceReport.criticalCount > 0 || complianceReport.missingRetentionCount > 0
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-emerald-500 text-slate-950'
              }`}>
                %{complianceReport.overallScore}
              </span>
              <ChevronDown className={`w-3.5 h-3.5 text-emerald-300 transition-transform duration-200 ${isSaveReportDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {isSaveReportDropdownOpen && (
              <div className="absolute right-0 mt-2 w-80 bg-white text-slate-800 rounded-2xl shadow-2xl border border-slate-200 py-2 z-50 animate-in fade-in slide-in-from-top-2 max-h-[82vh] overflow-y-auto">
                <div className="px-3.5 py-1.5 border-b border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase tracking-wider text-emerald-950 flex items-center gap-1.5">
                    <Save className="w-3.5 h-3.5 text-emerald-600" />
                    KAYIT YERİ & RAPOR
                  </span>
                  <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                    {recordsCount} Kayıt
                  </span>
                </div>

                {/* 1. Kayıt Yeri (Veritabanı & Lokal) */}
                <div className="px-3.5 pt-2 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  1. Kayıt Yeri Seçenekleri
                </div>
                <div className="px-1.5 space-y-1">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => {
                      onSaveRecord();
                      setIsSaveReportDropdownOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-extrabold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl shadow-xs transition-colors disabled:opacity-50"
                  >
                    <span className="flex items-center gap-2">
                      <Save className="w-3.5 h-3.5" />
                      {isSaving ? 'Kaydediliyor...' : 'Kaydet (Veritabanına Kaydet)'}
                    </span>
                    <span className="text-[10px] font-semibold bg-white/20 px-1.5 py-0.5 rounded">Bulut & Sunucu</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onNewRecord();
                      setIsSaveReportDropdownOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <Plus className="w-3.5 h-3.5 text-emerald-700" />
                      Yeni Kayıt Başlat
                    </span>
                    <span className="text-[10px] font-bold bg-emerald-200 text-emerald-900 px-1.5 py-0.5 rounded">+ Yeni Form</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      exportSingleRecordJSON(activeRecord);
                      setIsSaveReportDropdownOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-amber-950 bg-amber-50 hover:bg-amber-100 border border-amber-200/80 rounded-xl transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <HardDrive className="w-3.5 h-3.5 text-amber-600" />
                      Lokale Sakla (.json Veri Paketi)
                    </span>
                    <span className="text-[10px] font-mono font-bold bg-amber-200 text-amber-900 px-1.5 py-0.5 rounded">.JSON</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onOpenDatabase();
                      setIsSaveReportDropdownOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-800 hover:bg-teal-50 hover:text-teal-900 rounded-xl transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <Database className="w-3.5 h-3.5 text-teal-600" />
                      Kayıtlı Envanterler & Veritabanı
                    </span>
                    <span className="text-[10px] font-bold bg-teal-100 text-teal-800 px-2 py-0.5 rounded-full">{recordsCount} Kayıt</span>
                  </button>
                </div>

                {/* 2. Rapor İndir & Dışa Aktar */}
                <div className="px-3.5 pt-2.5 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 border-t border-slate-100 mt-2">
                  2. Rapor İndir (Word / Excel / PDF / TXT / CSV)
                </div>
                <div className="px-1.5 space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      exportWordDocument(activeRecord);
                      setIsSaveReportDropdownOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-blue-50 hover:text-blue-900 rounded-xl transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <FileDown className="w-3.5 h-3.5 text-[#2b5797]" />
                      Word Raporu İndir
                    </span>
                    <span className="text-[10px] font-mono font-bold bg-[#2b5797] text-white px-1.5 py-0.5 rounded">.DOC</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      exportExcelSpreadsheet(activeRecord);
                      setIsSaveReportDropdownOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-emerald-50 hover:text-emerald-900 rounded-xl transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <FileDown className="w-3.5 h-3.5 text-[#217346]" />
                      Excel Tablosu İndir
                    </span>
                    <span className="text-[10px] font-mono font-bold bg-[#217346] text-white px-1.5 py-0.5 rounded">.XLS</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsSaveReportDropdownOpen(false);
                      exportPDFDocument(activeRecord, 'printableReportContent');
                    }}
                    className="w-full flex items-center justify-between px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-rose-50 hover:text-rose-900 rounded-xl transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <FileDown className="w-3.5 h-3.5 text-[#dc3545]" />
                      PDF Raporu İndir
                    </span>
                    <span className="text-[10px] font-mono font-bold bg-[#dc3545] text-white px-1.5 py-0.5 rounded">.PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      exportTextDocument(activeRecord);
                      setIsSaveReportDropdownOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-100 rounded-xl transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <FileDown className="w-3.5 h-3.5 text-slate-700" />
                      TXT Metin Belgesi İndir
                    </span>
                    <span className="text-[10px] font-mono font-bold bg-slate-700 text-white px-1.5 py-0.5 rounded">.TXT</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      exportCSVDocument(activeRecord);
                      setIsSaveReportDropdownOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-teal-50 hover:text-teal-900 rounded-xl transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <FileDown className="w-3.5 h-3.5 text-emerald-700" />
                      CSV Veri Tablosu İndir
                    </span>
                    <span className="text-[10px] font-mono font-bold bg-emerald-700 text-white px-1.5 py-0.5 rounded">.CSV</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsSaveReportDropdownOpen(false);
                      window.print();
                    }}
                    className="w-full flex items-center justify-between px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 rounded-xl transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <Printer className="w-3.5 h-3.5 text-slate-600" />
                      Raporu Yazdır
                    </span>
                    <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">Yazıcı</span>
                  </button>

                  {onOpenFullscreenPreview && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenFullscreenPreview();
                        setIsSaveReportDropdownOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 rounded-xl transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <Maximize2 className="w-3.5 h-3.5 text-emerald-600" />
                        Tam Ekran Ön İzleme
                      </span>
                      <span className="text-[10px] font-semibold bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded">Tam Ekran</span>
                    </button>
                  )}
                </div>

                {/* 3. Uyum Analizi & RACI Raporları */}
                <div className="px-3.5 pt-2.5 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 border-t border-slate-100 mt-2">
                  3. Uyum Analizi & RACI Raporları
                </div>
                <div className="px-1.5 space-y-1">
                  {onOpenCompliance && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenCompliance();
                        setIsSaveReportDropdownOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-800 hover:bg-emerald-50 hover:text-emerald-900 rounded-xl transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <Scale className="w-3.5 h-3.5 text-emerald-600" />
                        KVKK Uyum Analizi
                      </span>
                      <span className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded ${
                        complianceReport.criticalCount > 0 || complianceReport.missingRetentionCount > 0
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        %{complianceReport.overallScore}
                      </span>
                    </button>
                  )}

                  {onOpenRaciModal && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenRaciModal();
                        setIsSaveReportDropdownOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-800 hover:bg-indigo-50 hover:text-indigo-900 rounded-xl transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <BarChart3 className="w-3.5 h-3.5 text-indigo-600" />
                        RACI Matrisi & Grafik
                      </span>
                      <span className="text-[10px] font-semibold bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded">Grafik</span>
                    </button>
                  )}

                  {onOpenAuditLog && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenAuditLog();
                        setIsSaveReportDropdownOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-800 hover:bg-purple-50 hover:text-purple-900 rounded-xl transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <History className="w-3.5 h-3.5 text-purple-600" />
                        Denetim İzi & Sürüm Geçmişi
                      </span>
                      <span className="text-[10px] font-mono font-bold bg-purple-100 text-purple-800 px-1.5 py-0.5 rounded">
                        {activeRecord.version || 'v1.0'} • {activeRecord.auditLog?.length || 0}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onViewChange('preview');
                      setIsSaveReportDropdownOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-800 hover:bg-emerald-50 hover:text-emerald-900 rounded-xl transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <Eye className="w-3.5 h-3.5 text-emerald-600" />
                      Canlı Ön İzleme & Rapor Ekranı
                    </span>
                    <span className="text-[10px] font-semibold bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded">Rapor</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 4. User Profile / Account Downward Dropdown */}
          {currentUser ? (
            <div className="relative" ref={userDropdownRef}>
              <button
                type="button"
                onClick={() => {
                  setIsUserDropdownOpen(prev => !prev);
                  setIsQuickMenuDropdownOpen(false);
                  setIsDataEntryDropdownOpen(false);
                  setIsSaveReportDropdownOpen(false);
                }}
                className="flex items-center bg-black/25 hover:bg-black/40 border border-emerald-600/40 rounded-xl px-2.5 py-1.5 text-xs text-white gap-2 shadow-inner transition-all"
              >
                <div className="w-6 h-6 rounded-lg bg-emerald-500/30 border border-emerald-400/40 flex items-center justify-center text-emerald-200 font-bold text-[10px]">
                  {currentUser.fullName.charAt(0).toUpperCase()}
                </div>
                <div className="hidden sm:flex flex-col text-left leading-tight">
                  <span className="font-bold text-white text-[11px] truncate max-w-[130px]">{currentUser.fullName}</span>
                  <span className="text-[9px] text-emerald-300/90 truncate max-w-[130px] font-medium">
                    {currentUser.role === 'admin' ? 'Yönetici / DPO' : 'Kullanıcı'}
                  </span>
                </div>
                <ChevronDown className={`w-3.5 h-3.5 text-emerald-300 transition-transform duration-200 ${isUserDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {isUserDropdownOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white text-slate-800 rounded-2xl shadow-2xl border border-slate-200 py-2 z-50 animate-in fade-in slide-in-from-top-2">
                  <div className="px-3.5 py-2 border-b border-slate-100">
                    <div className="font-bold text-xs text-slate-900 truncate">{currentUser.fullName}</div>
                    <div className="text-[10px] text-slate-500 truncate">{currentUser.companyName}</div>
                  </div>
                  <div className="p-1.5 space-y-1">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => {
                        onSaveRecord();
                        setIsUserDropdownOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-800 hover:bg-emerald-50 hover:text-emerald-900 rounded-xl transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <Save className="w-3.5 h-3.5 text-emerald-600" />
                        {isSaving ? 'Kaydediliyor...' : 'Kaydet'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onNewRecord();
                        setIsUserDropdownOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-800 hover:bg-emerald-50 hover:text-emerald-900 rounded-xl transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <Plus className="w-3.5 h-3.5 text-emerald-600" />
                        Yeni Kayıt Başlat
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onOpenDatabase();
                        setIsUserDropdownOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-800 hover:bg-emerald-50 hover:text-emerald-900 rounded-xl transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <Database className="w-3.5 h-3.5 text-teal-600" />
                        Kayıtlı Envanterler ({recordsCount})
                      </span>
                    </button>

                    <div className="my-1 border-t border-slate-100" />

                    <button
                      type="button"
                      onClick={() => {
                        onLogout();
                        setIsUserDropdownOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 rounded-xl transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <LogOut className="w-3.5 h-3.5" />
                        Oturumu Kapat
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              onClick={onOpenLogin}
              className="flex items-center gap-1.5 px-3 py-2 bg-emerald-500 hover:bg-emerald-400 text-[#143427] font-bold text-xs rounded-xl shadow-md transition-all"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Giriş Yap</span>
            </button>
          )}

        </div>

      </div>
    </header>
  );
}
