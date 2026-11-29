import React, { useState, useMemo, useRef, useEffect } from 'react';
import { InventoryRecord, RACIValue } from '../types';
import { 
  POZISYON_HAVUZU, SABIT_BIRIMLER, POLITIKA_METNI, EK_BILGILER, STEPS 
} from '../data/initialData';
import { 
  FileText, Calendar, Building2, Shield, Users, 
  FileDown, Printer, Trash2, CheckCircle2, Save, 
  Layers, HardDrive, Lock, ShieldCheck, Sparkles, Database,
  Maximize2, Minimize2, Search, Eye, ArrowLeft,
  Scale, AlertTriangle, XCircle, ChevronDown, FileEdit, BarChart3, History, Clock
} from 'lucide-react';
import { 
  exportWordDocument, exportExcelSpreadsheet, 
  exportCSVDocument, exportPDFDocument, exportTextDocument 
} from '../services/exportService';
import { exportSingleRecordJSON } from '../services/dbStorage';
import { analyzeKVKKCompliance, buildFullComplianceAutoFixPatch } from '../services/complianceAnalyzer';
import { RaciAnalyticsPanel } from './RaciAnalyticsPanel';
import { FastEditorTabId } from './Navbar';

interface LiveReportProps {
  record: InventoryRecord;
  onUpdateRecord: (partial: Partial<InventoryRecord>) => void;
  onSaveToDatabase: () => void;
  onOpenFastEditor: (tab?: FastEditorTabId) => void;
  onOpenCompliance?: () => void;
  onOpenRaciModal?: () => void;
  onOpenAuditLog?: () => void;
  showToast: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onClosePreview?: () => void;
}

export function LiveReport({
  record,
  onUpdateRecord,
  onSaveToDatabase,
  onOpenFastEditor,
  onOpenCompliance,
  onOpenRaciModal,
  onOpenAuditLog,
  showToast,
  isFullscreen = false,
  onToggleFullscreen,
  onClosePreview
}: LiveReportProps) {
  const [newRaciTaskInput, setNewRaciTaskInput] = useState('');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [viewFormat, setViewFormat] = useState<'fluid' | 'a4'>('fluid');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeNavSection, setActiveNavSection] = useState<string>('all');

  // Downward Dropdown Menu States
  const [isExportDropdownOpen, setIsExportDropdownOpen] = useState<boolean>(false);
  const [isActionDropdownOpen, setIsActionDropdownOpen] = useState<boolean>(false);
  const [isSectionDropdownOpen, setIsSectionDropdownOpen] = useState<boolean>(false);
  const [isViewDropdownOpen, setIsViewDropdownOpen] = useState<boolean>(false);

  // Collapsible Report Section Headers State (all open by default)
  const [openReportSections, setOpenReportSections] = useState<Record<string, boolean>>({
    'preview-sec-1': true,
    'preview-sec-2': true,
    'preview-sec-3': true,
    'preview-sec-raci': true,
    'preview-sec-4': true,
    'preview-sec-5': true,
    'preview-sec-6': true,
    'preview-sec-7': true,
    'preview-sec-compliance': true,
    'preview-sec-audit': true,
    'preview-policy': true,
    'preview-extra': true
  });

  const exportDropdownRef = useRef<HTMLDivElement>(null);
  const actionDropdownRef = useRef<HTMLDivElement>(null);
  const sectionDropdownRef = useRef<HTMLDivElement>(null);
  const viewDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (exportDropdownRef.current && !exportDropdownRef.current.contains(target)) {
        setIsExportDropdownOpen(false);
      }
      if (actionDropdownRef.current && !actionDropdownRef.current.contains(target)) {
        setIsActionDropdownOpen(false);
      }
      if (sectionDropdownRef.current && !sectionDropdownRef.current.contains(target)) {
        setIsSectionDropdownOpen(false);
      }
      if (viewDropdownRef.current && !viewDropdownRef.current.contains(target)) {
        setIsViewDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleReportSection = (secId: string) => {
    setOpenReportSections(prev => ({
      ...prev,
      [secId]: prev[secId] === false ? true : false
    }));
  };

  const setAllReportSections = (open: boolean) => {
    setOpenReportSections({
      'preview-sec-1': open,
      'preview-sec-2': open,
      'preview-sec-3': open,
      'preview-sec-raci': open,
      'preview-sec-4': open,
      'preview-sec-5': open,
      'preview-sec-6': open,
      'preview-sec-7': open,
      'preview-sec-compliance': open,
      'preview-sec-audit': open,
      'preview-policy': open,
      'preview-extra': open
    });
  };

  const complianceReport = useMemo(() => analyzeKVKKCompliance(record), [record]);

  // Calculate completion statistics (37 questions)
  const completionStats = useMemo(() => {
    let filledCount = 0;
    STEPS.forEach(step => {
      if (step.customType === 'orgSelection') {
        if (record.selectedPositions && record.selectedPositions.length > 0) filledCount++;
      } else if (step.customType === 'committeeSelection') {
        if (record.komiteBaskani && record.komiteUyeleri && record.komiteUyeleri.length > 0) filledCount++;
      } else if (step.customType === 'taskSelection') {
        const tasks = record.birimSecilenGorevler?.[step.key as string];
        if (tasks && tasks.length > 0) filledCount++;
      } else {
        const val = record[step.key as keyof InventoryRecord];
        if (val && String(val).trim().length > 0) filledCount++;
      }
    });
    const percentage = Math.round((filledCount / STEPS.length) * 100);
    return { filledCount, total: STEPS.length, percentage };
  }, [record]);

  // Group positions by hierarchical level (Kademe 1 to 6)
  const groupedLevels: Record<number, string[]> = {};
  (record.selectedPositions || []).forEach(posTitle => {
    const item = POZISYON_HAVUZU.find(p => p.unvan === posTitle) || { unvan: posTitle, seviye: 4 };
    if (!groupedLevels[item.seviye]) groupedLevels[item.seviye] = [];
    groupedLevels[item.seviye].push(item.unvan);
  });

  const sortedLevels = Object.keys(groupedLevels)
    .map(Number)
    .sort((a, b) => a - b);

  // RACI Matrix Reverse Roles (Tabandan Tavana / Bottom-up)
  const reverseRoles = [...(record.selectedPositions || [])].reverse();

  const handleRaciChange = (taskIndex: number, role: string, value: RACIValue) => {
    const key = `${taskIndex}_${role}`;
    const newValues = {
      ...record.raciValues,
      [key]: value
    };
    onUpdateRecord({ raciValues: newValues });
  };

  const handleAddRaciTask = () => {
    if (!newRaciTaskInput.trim()) return;
    const updated = [...(record.raciTasks || []), newRaciTaskInput.trim()];
    onUpdateRecord({ raciTasks: updated });
    setNewRaciTaskInput('');
    showToast('success', 'RACI Görevi Eklendi', `"${newRaciTaskInput.trim()}" matrise satır olarak dahil edildi.`);
  };

  const handleDeleteRaciTask = (index: number) => {
    const updated = record.raciTasks.filter((_, i) => i !== index);
    onUpdateRecord({ raciTasks: updated });
  };

  const handleExportPDF = async () => {
    setIsExportingPdf(true);
    showToast('info', 'PDF Hazırlanıyor...', 'Sayfa çizimi ve render işlemi yapılıyor.');
    const success = await exportPDFDocument(record, 'printableReportContent');
    setIsExportingPdf(false);
    if (success) {
      showToast('success', 'PDF İndirildi', 'Rapor PDF formatında cihazınıza kaydedildi.');
    } else {
      showToast('error', 'PDF Hatası', 'PDF oluşturulurken bir hata meydana geldi.');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const scrollToSection = (secId: string) => {
    setActiveNavSection(secId);
    if (secId === 'all') {
      const el = document.getElementById('printableReportScrollArea');
      if (el) el.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    // Ensure the section is expanded when jumping to it
    setOpenReportSections(prev => ({ ...prev, [secId]: true }));
    setTimeout(() => {
      const target = document.getElementById(secId);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 50);
  };

  return (
    <div className={`flex flex-col h-full bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden ${isFullscreen ? 'fixed inset-0 z-50 rounded-none border-0' : ''}`}>
      
      {/* Top Header & KAYIT YERİ & RAPOR Downward Dropdown Menu */}
      <div style={{ display: 'none' }} className="hidden px-4 md:px-5 py-2.5 bg-slate-900 text-white flex-wrap items-center justify-between gap-2.5 flex-shrink-0 border-b border-slate-800">
        
        {/* Title & Badge */}
        <div className="flex items-center gap-2">
          {onClosePreview && (
            <button
              onClick={onClosePreview}
              title="Soru-Cevap asistanına geri dön"
              className="lg:hidden flex items-center gap-1 px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-lg mr-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Geri
            </button>
          )}

          <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-300">
            <Eye className="w-4 h-4" />
          </div>

          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs md:text-sm font-black tracking-wide text-white flex items-center gap-1.5">
                KAYIT YERİ & RAPOR
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.2 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> 37 Madde
              </span>
            </div>
            
            <div className="flex items-center gap-2 text-[11px] text-slate-300">
              <span className="font-mono text-emerald-400">{record.projectCode || 'PRJ-KVK'}</span>
              <span>•</span>
              <span className="text-emerald-200 font-semibold">{completionStats.filledCount}/{completionStats.total} Madde (%{completionStats.percentage})</span>
            </div>
          </div>
        </div>

        {/* KAYIT YERİ & RAPOR Unified Downward-Opening Dropdown Menu */}
        <div className="flex items-center gap-2 flex-wrap">
          
          <div className="relative" ref={exportDropdownRef}>
            <button
              type="button"
              onClick={() => {
                setIsExportDropdownOpen(prev => !prev);
                setIsActionDropdownOpen(false);
              }}
              className="flex items-center gap-2 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold rounded-xl shadow-md border border-emerald-400/50 transition-all"
            >
              <Save className="w-3.5 h-3.5 text-emerald-200" />
              <span>KAYIT YERİ & RAPOR</span>
              <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-md ${
                complianceReport.criticalCount > 0 || complianceReport.missingRetentionCount > 0
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-emerald-900/70 text-emerald-200 border border-emerald-400/30'
              }`}>
                KVKK %{complianceReport.overallScore}
              </span>
              <ChevronDown className={`w-4 h-4 text-emerald-100 transition-transform duration-200 ${isExportDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {isExportDropdownOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-80 bg-white text-slate-800 rounded-2xl shadow-2xl border border-slate-200 py-2 z-50 animate-in fade-in slide-in-from-top-2 max-h-[82vh] overflow-y-auto">
                <div className="px-3.5 py-1.5 border-b border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase tracking-wider text-emerald-950 flex items-center gap-1.5">
                    <Save className="w-3.5 h-3.5 text-emerald-600" />
                    KAYIT YERİ & RAPOR MENÜSÜ
                  </span>
                  <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                    %{completionStats.percentage} Hazır
                  </span>
                </div>

                {/* 1. KAYIT YERİ SEÇENEKLERİ */}
                <div className="px-3.5 pt-2 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  1. Kayıt Yeri (Veritabanı & Lokal)
                </div>
                <div className="px-1.5 space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      onSaveToDatabase();
                      setIsExportDropdownOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-extrabold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl shadow-xs transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <Save className="w-3.5 h-3.5" />
                      Veritabanına Kaydet
                    </span>
                    <span className="text-[10px] font-semibold bg-white/20 px-1.5 py-0.5 rounded">Bulut & Sunucu</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      exportSingleRecordJSON(record);
                      showToast('success', 'Lokal Veri Paketi (.json) İndirildi', 'Form verisi bilgisayarınıza (lokale) kaydedildi.');
                      setIsExportDropdownOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-amber-950 bg-amber-50 hover:bg-amber-100 border border-amber-200/80 rounded-xl transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <HardDrive className="w-3.5 h-3.5 text-amber-600" />
                      Lokale Sakla (.json Veri Paketi)
                    </span>
                    <span className="text-[10px] font-mono font-bold bg-amber-200 text-amber-900 px-1.5 py-0.5 rounded">.JSON</span>
                  </button>
                </div>

                {/* 2. RAPOR İNDİRME FORMATLARI */}
                <div className="px-3.5 pt-2.5 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 border-t border-slate-100 mt-2">
                  2. Rapor İndir & Dışa Aktar
                </div>
                <div className="px-1.5 space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      exportWordDocument(record);
                      showToast('success', 'Word İndirildi', 'Rapor Word (.doc) formatında kaydedildi.');
                      setIsExportDropdownOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-800 hover:bg-blue-50 hover:text-blue-900 rounded-xl transition-colors"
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
                      exportExcelSpreadsheet(record);
                      showToast('success', 'Excel İndirildi', 'Rapor Excel (.xls) formatında kaydedildi.');
                      setIsExportDropdownOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-800 hover:bg-emerald-50 hover:text-emerald-900 rounded-xl transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <FileDown className="w-3.5 h-3.5 text-[#217346]" />
                      Excel Tablosu İndir
                    </span>
                    <span className="text-[10px] font-mono font-bold bg-[#217346] text-white px-1.5 py-0.5 rounded">.XLS</span>
                  </button>

                  <button
                    type="button"
                    disabled={isExportingPdf}
                    onClick={() => {
                      setIsExportDropdownOpen(false);
                      handleExportPDF();
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-800 hover:bg-rose-50 hover:text-rose-900 rounded-xl transition-colors disabled:opacity-50"
                  >
                    <span className="flex items-center gap-2">
                      <FileDown className="w-3.5 h-3.5 text-[#dc3545]" />
                      {isExportingPdf ? 'PDF Hazırlanıyor...' : 'PDF Raporu İndir'}
                    </span>
                    <span className="text-[10px] font-mono font-bold bg-[#dc3545] text-white px-1.5 py-0.5 rounded">.PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      exportTextDocument(record);
                      showToast('success', 'Text İndirildi', 'Rapor Text (.txt) formatında kaydedildi.');
                      setIsExportDropdownOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100 rounded-xl transition-colors"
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
                      exportCSVDocument(record);
                      showToast('success', 'CSV İndirildi', 'Rapor CSV formatında kaydedildi.');
                      setIsExportDropdownOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-800 hover:bg-teal-50 hover:text-teal-900 rounded-xl transition-colors"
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
                      setIsExportDropdownOpen(false);
                      handlePrint();
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 rounded-xl transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <Printer className="w-3.5 h-3.5 text-slate-600" />
                      Raporu Yazdır
                    </span>
                    <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">Yazıcı</span>
                  </button>
                </div>

                {/* 3. DENETİM, RACI & EKRAN RAPORLARI */}
                <div className="px-3.5 pt-2.5 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 border-t border-slate-100 mt-2">
                  3. Denetim & Analiz Raporları
                </div>
                <div className="px-1.5 space-y-1">
                  {onOpenCompliance && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenCompliance();
                        setIsExportDropdownOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-800 hover:bg-emerald-50 hover:text-emerald-900 rounded-xl transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <Scale className="w-3.5 h-3.5 text-emerald-600" />
                        KVKK Uyum Analizi Raporu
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
                        setIsExportDropdownOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-800 hover:bg-indigo-50 hover:text-indigo-900 rounded-xl transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <BarChart3 className="w-3.5 h-3.5 text-indigo-600" />
                        RACI Matrisi & Yük Grafiği
                      </span>
                      <span className="text-[10px] font-semibold bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded">Grafik</span>
                    </button>
                  )}

                  {onToggleFullscreen && (
                    <button
                      type="button"
                      onClick={() => {
                        onToggleFullscreen();
                        setIsExportDropdownOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100 rounded-xl transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        {isFullscreen ? <Minimize2 className="w-3.5 h-3.5 text-emerald-600" /> : <Maximize2 className="w-3.5 h-3.5 text-emerald-600" />}
                        {isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran Rapor Modu'}
                      </span>
                      <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">Ekran</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Fullscreen Preview Toggle Button */}
          {onToggleFullscreen && (
            <button
              onClick={onToggleFullscreen}
              title={isFullscreen ? "Tam ekrandan çık" : "Tam ekran ön izleme modu"}
              className="flex items-center gap-1 px-2.5 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-xl border border-slate-700 shadow-sm transition-all"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Küçült</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Tam Ekran</span>
                </>
              )}
            </button>
          )}

        </div>
      </div>

      {/* Sub-bar: VERİ GİRİŞİ Downward Dropdown, GÖRÜNÜM & BAŞLIKLAR Dropdown, and Live Search */}
      <div className="px-4 py-2 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs flex-shrink-0">
        
        {/* Left: VERİ GİRİŞİ Downward Dropdown */}
        <div className="relative flex items-center gap-2" ref={sectionDropdownRef}>
          <button
            type="button"
            onClick={() => setIsSectionDropdownOpen(prev => !prev)}
            className="flex items-center gap-2 px-3.5 py-1.5 bg-[#1B4332] hover:bg-[#2D6A4F] text-white font-extrabold text-xs rounded-xl shadow-sm transition-all border border-emerald-700"
          >
            <FileEdit className="w-3.5 h-3.5 text-emerald-300" />
            <span>VERİ GİRİŞİ & BÖLÜMLER</span>
            <span className="text-[10px] font-semibold bg-white/15 text-emerald-100 px-2 py-0.5 rounded-md">
              {
                ({
                  'all': '📋 Tümü (1-37)',
                  'preview-sec-1': '1. Firma (1-9)',
                  'preview-sec-2': '2. Komite (10-14)',
                  'preview-sec-3': '3. Görev & RACI (15-19)',
                  'preview-sec-raci': '📊 RACI Matrisi & Grafik',
                  'preview-sec-4': '4. Ortamlar (20-24)',
                  'preview-sec-5': '5. Güvenlik (25-27)',
                  'preview-sec-6': '6. Veriler (28-33)',
                  'preview-sec-7': '7. İmha (34-37)',
                  'preview-sec-compliance': `8. KVKK Uyum (%${complianceReport.overallScore})`,
                  'preview-sec-audit': `9. Denetim İzi (${record.version || 'v1.0'})`,
                  'preview-policy': '📜 Politika'
                } as Record<string, string>)[activeNavSection] || '📋 Tümü'
              }
            </span>
            <ChevronDown className={`w-3.5 h-3.5 text-emerald-300 transition-transform duration-200 ${isSectionDropdownOpen ? 'rotate-180' : ''}`} />
          </button>

          {isSectionDropdownOpen && (
            <div className="absolute left-0 top-full mt-1.5 w-80 bg-white rounded-2xl shadow-2xl border border-slate-200 py-2 z-50 animate-in fade-in slide-in-from-top-2">
              <div className="px-3.5 py-1.5 border-b border-slate-100 flex items-center justify-between">
                <span className="text-[11px] font-black uppercase tracking-wider text-emerald-950 flex items-center gap-1.5">
                  <FileEdit className="w-3.5 h-3.5 text-emerald-600" />
                  VERİ GİRİŞİ & BÖLÜM BAŞLIKLARI
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onOpenFastEditor('genel');
                    setIsSectionDropdownOpen(false);
                  }}
                  className="text-[10px] font-bold text-emerald-700 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded-md border border-emerald-200 transition-colors"
                >
                  Tüm Formu Aç (1-37)
                </button>
              </div>

              <div className="p-1.5 space-y-1 max-h-80 overflow-y-auto">
                {[
                  { secId: 'all', label: '📋 Tümü (Tüm Rapor Görünümü)', editorTab: undefined as FastEditorTabId | undefined },
                  { secId: 'preview-sec-1', label: '1. Firma & İletişim (1-9)', editorTab: 'genel' as FastEditorTabId },
                  { secId: 'preview-sec-2', label: '2. Organizasyon & Komite (10-14)', editorTab: 'org' as FastEditorTabId },
                  { secId: 'preview-sec-3', label: '3. Birim Görevleri (15-19)', editorTab: 'birim' as FastEditorTabId },
                  { secId: 'preview-sec-raci', label: '📊 RACI Matrisi & Yük Grafiği', editorTab: 'raci' as FastEditorTabId },
                  { secId: 'preview-sec-4', label: '4. Kayıt Ortamları (20-24)', editorTab: 'kayit' as FastEditorTabId },
                  { secId: 'preview-sec-5', label: '5. Güvenlik Tedbirleri (25-27)', editorTab: 'guvenlik' as FastEditorTabId },
                  { secId: 'preview-sec-6', label: '6. Veri Kategorileri (28-33)', editorTab: 'kategori' as FastEditorTabId },
                  { secId: 'preview-sec-7', label: '7. Saklama & İmha (34-37)', editorTab: 'imha' as FastEditorTabId },
                  { secId: 'preview-sec-compliance', label: `8. KVKK Uyum Analizi (%${complianceReport.overallScore})`, editorTab: undefined as FastEditorTabId | undefined },
                  { secId: 'preview-sec-audit', label: `9. Sürüm Geçmişi & Denetim İzi (${record.version || 'v1.0'})`, editorTab: undefined as FastEditorTabId | undefined },
                  { secId: 'preview-policy', label: '📜 Kurumsal Politika Metni', editorTab: undefined as FastEditorTabId | undefined },
                ].map((item) => {
                  const isActive = activeNavSection === item.secId;
                  return (
                    <div
                      key={item.secId}
                      className={`flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-xl transition-all ${
                        isActive
                          ? 'bg-emerald-700 text-white font-bold shadow-xs'
                          : 'hover:bg-slate-100 text-slate-700 font-semibold'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          scrollToSection(item.secId);
                          setIsSectionDropdownOpen(false);
                        }}
                        className="flex-1 text-left text-xs truncate py-0.5"
                      >
                        {item.label}
                      </button>

                      {item.editorTab && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            scrollToSection(item.secId);
                            onOpenFastEditor(item.editorTab);
                            setIsSectionDropdownOpen(false);
                          }}
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 flex-shrink-0 transition-colors ${
                            isActive
                              ? 'bg-white text-emerald-900 hover:bg-emerald-50'
                              : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-600 hover:text-white border border-emerald-200'
                          }`}
                          title={`${item.label} veri girişi ekranını aç`}
                        >
                          <FileEdit className="w-3 h-3" />
                          <span>Düzenle</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right: GÖRÜNÜM & BAŞLIKLAR Dropdown + Quick Search */}
        <div className="flex items-center gap-2">
          
          {/* GÖRÜNÜM & BAŞLIKLAR Downward Dropdown */}
          <div className="relative" ref={viewDropdownRef}>
            <button
              type="button"
              onClick={() => setIsViewDropdownOpen(prev => !prev)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-xl font-bold text-xs shadow-2xs transition-all"
            >
              <Layers className="w-3.5 h-3.5 text-emerald-700" />
              <span>GÖRÜNÜM ({viewFormat === 'a4' ? 'A4 Belge' : 'Geniş'})</span>
              <ChevronDown className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-200 ${isViewDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {isViewDropdownOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-60 bg-white text-slate-800 rounded-2xl shadow-2xl border border-slate-200 py-2 z-50 animate-in fade-in slide-in-from-top-2">
                <div className="px-3.5 py-1 border-b border-slate-100 text-[10px] font-black uppercase tracking-wider text-slate-400">
                  Sayfa Formatı & Başlıklar
                </div>
                <div className="p-1.5 space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setViewFormat('fluid');
                      setIsViewDropdownOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                      viewFormat === 'fluid' ? 'bg-emerald-50 text-emerald-900' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>Geniş Ekran Görünümü</span>
                    {viewFormat === 'fluid' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setViewFormat('a4');
                      setIsViewDropdownOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                      viewFormat === 'a4' ? 'bg-emerald-50 text-emerald-900' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>A4 Resmi Belge Görünümü</span>
                    {viewFormat === 'a4' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                  </button>

                  <div className="my-1 border-t border-slate-100" />

                  <button
                    type="button"
                    onClick={() => {
                      setAllReportSections(true);
                      setIsViewDropdownOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                  >
                    <span>Tüm Rapor Başlıklarını Aç</span>
                    <ChevronDown className="w-3.5 h-3.5 text-emerald-600" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAllReportSections(false);
                      setIsViewDropdownOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                  >
                    <span>Tüm Rapor Başlıklarını Kapat</span>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 -rotate-90" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Quick Search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rapor içinde ara..."
              className="pl-7 pr-2 py-1 text-[11px] bg-white border border-slate-300 rounded-xl w-28 md:w-36 focus:w-48 transition-all focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>

        </div>

      </div>

      {/* Printable Report Scroll Area */}
      <div 
        className={`flex-1 overflow-y-auto p-4 md:p-8 ${
          viewFormat === 'a4' ? 'bg-slate-200/80' : 'bg-slate-50/50'
        }`} 
        id="printableReportScrollArea"
      >
        <div 
          id="printableReportContent" 
          className={`mx-auto bg-white p-6 md:p-10 transition-all ${
            viewFormat === 'a4' 
              ? 'max-w-3xl shadow-2xl rounded-none border border-slate-300 my-4 space-y-6 ring-1 ring-black/5' 
              : 'max-w-5xl shadow-sm rounded-2xl border border-slate-200/80 space-y-6'
          } text-slate-800`}
        >
          
          {/* Header Band */}
          <div className="bg-gradient-to-r from-[#1B4332] to-[#2D6A4F] text-white p-5 rounded-xl flex flex-wrap items-center justify-between gap-3 shadow-sm">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold tracking-wider uppercase bg-white/20 text-emerald-200 px-2 py-0.5 rounded">
                  CANLI ÖN İZLEME BELGESİ
                </span>
                <span className="text-[10px] font-semibold text-emerald-200">
                  {completionStats.filledCount}/37 Soru Hazır
                </span>
              </div>
              <h1 className="text-lg md:text-xl font-black flex items-center gap-2 mt-1">
                <FileText className="w-6 h-6 text-emerald-300" />
                GÖREV TANIMI VE VERİ SAKLAMA-İMHA ENVANTER RAPORU
              </h1>
              <p className="text-xs text-emerald-100 mt-0.5">
                6698 Sayılı Kişisel Verilerin Korunması Kanunu (KVKK) Kapsamında 37 Maddelik Uyum ve Envanter Matrisi
              </p>
            </div>
            <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-lg text-xs">
              <Calendar className="w-4 h-4 text-emerald-300" />
              <span>{new Date().toLocaleDateString('tr-TR')} • {record.version || 'v1.0'}</span>
            </div>
          </div>

          {/* Bölüm 1: Firma ve İletişim Bilgileri (Sorular 1-9) */}
          <div id="preview-sec-1" className="space-y-3 scroll-mt-6">
            <div
              onClick={() => toggleReportSection('preview-sec-1')}
              className="w-full text-sm font-bold text-[#1B4332] bg-emerald-50/60 hover:bg-emerald-100/60 px-3.5 py-2.5 rounded-xl border border-emerald-200/80 flex items-center justify-between cursor-pointer transition-colors select-none"
            >
              <span className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#2D6A4F]" />
                <span>Bölüm 1: Firma ve İletişim Bilgileri (Maddeler 1-9)</span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenFastEditor('genel');
                  }}
                  className="px-2 py-0.5 bg-white hover:bg-emerald-700 hover:text-white text-emerald-800 border border-emerald-300 rounded-lg text-[10px] font-bold transition-colors print:hidden"
                >
                  Veri Girişi
                </button>
                <ChevronDown className={`w-4 h-4 text-[#1B4332] transition-transform duration-200 ${openReportSections['preview-sec-1'] !== false ? 'rotate-180' : ''}`} />
              </div>
            </div>
            
            {openReportSections['preview-sec-1'] !== false && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs bg-slate-50 p-5 rounded-xl border border-slate-200">
                <div>
                  <span className="font-semibold text-slate-800">1. Şirket Tam Unvanı: </span>
                  <span className="text-slate-900 font-bold">{record.unvan || '--'}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-800">2. Şirket Adresi: </span>
                  <span className="text-slate-700">{record.adres || '--'}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-800">3. Vergi Numarası (VKN): </span>
                  <span className="text-slate-700 font-mono">{record.vergiNo || '--'}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-800">4. Vergi Dairesi: </span>
                  <span className="text-slate-700">{record.vergiDairesi || '--'}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-800">5. MERSİS / Ticaret Sicil No: </span>
                  <span className="text-slate-700 font-mono">{record.mersisNo || '--'}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-800">6. Telefon & Santral: </span>
                  <span className="text-slate-700">{record.telefon || '--'}</span>
                </div>
                <div className="md:col-span-2">
                  <span className="font-semibold text-slate-800">7. E-Posta & KEP Adresi: </span>
                  <span className="text-slate-700">{record.eposta || '--'}</span>
                </div>
                <div className="md:col-span-2">
                  <span className="font-semibold text-slate-800">8. Faaliyet Konusu ve Sektör: </span>
                  <span className="text-slate-700">{record.faaliyet || '--'}</span>
                </div>
                <div className="md:col-span-2">
                  <span className="font-semibold text-slate-800 block mb-1">9. Departmanlar ve Birimler: </span>
                  {record.departmanlar ? (
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {record.departmanlar.split(/[;,]/).map((dep, idx) => {
                        const trimmed = dep.trim().replace(/\.$/, '');
                        if (!trimmed) return null;
                        return (
                          <span key={idx} className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-50 text-emerald-900 border border-emerald-200">
                            🏢 {trimmed}
                          </span>
                        );
                      })}
                    </div>
                  ) : (
                    <span className="text-slate-700">--</span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Bölüm 2: Organizasyon, Komite ve Sorumlular (Sorular 10-14) */}
          <div id="preview-sec-2" className="space-y-3 scroll-mt-6">
            <div
              onClick={() => toggleReportSection('preview-sec-2')}
              className="w-full text-sm font-bold text-[#1B4332] bg-emerald-50/60 hover:bg-emerald-100/60 px-3.5 py-2.5 rounded-xl border border-emerald-200/80 flex items-center justify-between cursor-pointer transition-colors select-none"
            >
              <span className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#2D6A4F]" />
                <span>Bölüm 2: Organizasyon, Komite ve Sorumlular (Maddeler 10-14)</span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenFastEditor('org');
                  }}
                  className="px-2 py-0.5 bg-white hover:bg-emerald-700 hover:text-white text-emerald-800 border border-emerald-300 rounded-lg text-[10px] font-bold transition-colors print:hidden"
                >
                  Veri Girişi
                </button>
                <ChevronDown className={`w-4 h-4 text-[#1B4332] transition-transform duration-200 ${openReportSections['preview-sec-2'] !== false ? 'rotate-180' : ''}`} />
              </div>
            </div>

            {openReportSections['preview-sec-2'] !== false && (
              <div className="space-y-3">
                {/* 10. Madde: Şemsiye Modeli Kademeleri */}
                <div className="bg-slate-50/70 p-5 rounded-xl border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">10. Şemsiye Modeli Organizasyon Kademeleri:</span>
                    <span className="text-[11px] text-slate-500">Tepeden tabana doğru kademelendirilmiş yapı ({record.selectedPositions?.length || 0} Pozisyon)</span>
                  </div>

                  {sortedLevels.length === 0 ? (
                    <div className="text-center py-4 text-xs text-slate-400">Henüz pozisyon seçilmedi.</div>
                  ) : (
                    <div className="space-y-3">
                      {sortedLevels.map(lvl => (
                        <div key={lvl} className="flex flex-col items-center">
                          <span className="text-[10px] font-extrabold text-amber-900 bg-amber-100 px-3 py-0.5 rounded-full mb-1.5">
                            KADEME {lvl}
                          </span>
                          <div className="flex flex-wrap justify-center gap-2">
                            {groupedLevels[lvl].map(title => (
                              <div
                                key={title}
                                className="bg-emerald-50 border border-emerald-600 text-[#065f46] font-bold text-xs px-3.5 py-1.5 rounded-lg shadow-sm"
                              >
                                {title}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 11-14. Maddeler: Komite ve Yetkililer */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs bg-slate-50 p-5 rounded-xl border border-slate-200">
                  <div>
                    <span className="font-semibold text-slate-800">11. Komite Başkanı: </span>
                    <span className="text-blue-900 font-bold">{record.komiteBaskani || '--'}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-800">11. Komite Üyeleri: </span>
                    <span className="text-slate-700">{(record.komiteUyeleri || []).join(', ') || '--'}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-800">12. İmza Yetkilisi / Temsilci: </span>
                    <span className="text-slate-700">{record.yetkili || '--'}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-800">13. Veri Sorumlusu Unvanı: </span>
                    <span className="text-slate-700">{record.veriSorumlusu || record.unvan || '--'}</span>
                  </div>
                  <div className="md:col-span-2">
                    <span className="font-semibold text-slate-800">14. İrtibat Kişisi (VERBİS): </span>
                    <span className="text-slate-700">{record.irtibat || '--'}</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Bölüm 3: Birim Görev ve Yetki Dağılımı (Sorular 15-19) */}
          <div id="preview-sec-3" className="space-y-3 scroll-mt-6">
            <div
              onClick={() => toggleReportSection('preview-sec-3')}
              className="w-full text-sm font-bold text-[#1B4332] bg-emerald-50/60 hover:bg-emerald-100/60 px-3.5 py-2.5 rounded-xl border border-emerald-200/80 flex items-center justify-between cursor-pointer transition-colors select-none"
            >
              <span className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#2D6A4F]" />
                <span>Bölüm 3: Birim Görev ve Yetki Dağılımı (Maddeler 15-19)</span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenFastEditor('birim');
                  }}
                  className="px-2 py-0.5 bg-white hover:bg-emerald-700 hover:text-white text-emerald-800 border border-emerald-300 rounded-lg text-[10px] font-bold transition-colors print:hidden"
                >
                  Veri Girişi
                </button>
                <ChevronDown className={`w-4 h-4 text-[#1B4332] transition-transform duration-200 ${openReportSections['preview-sec-3'] !== false ? 'rotate-180' : ''}`} />
              </div>
            </div>

            {openReportSections['preview-sec-3'] !== false && (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse border border-slate-200">
                  <thead>
                    <tr className="bg-[#2D6A4F] text-white">
                      <th className="p-2.5 border border-[#1B4332] w-1/4">Unvan & Madde No</th>
                      <th className="p-2.5 border border-[#1B4332] w-1/4">Birim</th>
                      <th className="p-2.5 border border-[#1B4332]">Görev ve Sorumluluklar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {SABIT_BIRIMLER.map((b, i) => {
                      const stepNum = 15 + i;
                      const tasks = record.birimSecilenGorevler?.[b.key] || [];
                      return (
                        <tr key={b.key} className={i % 2 === 1 ? 'bg-slate-50' : 'bg-white'}>
                          <td className="p-2.5 border border-slate-200 font-bold text-slate-900">
                            {stepNum}. {b.unvan}
                          </td>
                          <td className="p-2.5 border border-slate-200 text-slate-700">{b.birim}</td>
                          <td className="p-2.5 border border-slate-200 text-slate-600">
                            {tasks.length > 0 ? tasks.join('; ') : 'Görev tanımlanmadı'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Ters Şemsiye RACI Matrisi & Departman/Rol Sorumluluk Grafiği */}
          <div id="preview-sec-raci" className="space-y-3 scroll-mt-6">
            <div
              onClick={() => toggleReportSection('preview-sec-raci')}
              className="w-full text-sm font-bold text-[#1B4332] bg-emerald-50/60 hover:bg-emerald-100/60 px-3.5 py-2.5 rounded-xl border border-emerald-200/80 flex items-center justify-between cursor-pointer transition-colors select-none"
            >
              <span className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#2D6A4F]" />
                <span>Ters Şemsiye RACI Matrisi & Departman/Rol Sorumluluk Analitiği</span>
              </span>
              <div className="flex items-center gap-2">
                {onOpenRaciModal && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenRaciModal();
                    }}
                    className="px-2 py-0.5 bg-white hover:bg-emerald-700 hover:text-white text-emerald-800 border border-emerald-300 rounded-lg text-[10px] font-bold transition-colors print:hidden"
                  >
                    Tam Ekran Matris
                  </button>
                )}
                <ChevronDown className={`w-4 h-4 text-[#1B4332] transition-transform duration-200 ${openReportSections['preview-sec-raci'] !== false ? 'rotate-180' : ''}`} />
              </div>
            </div>

            {openReportSections['preview-sec-raci'] !== false && (
              <RaciAnalyticsPanel
                record={record}
                onUpdateRecord={onUpdateRecord}
                showToast={showToast}
                onOpenModal={onOpenRaciModal}
              />
            )}
          </div>

          {/* Bölüm 4: Veri Kayıt Ortamları (Sorular 20-24) */}
          <div id="preview-sec-4" className="space-y-3 scroll-mt-6">
            <div
              onClick={() => toggleReportSection('preview-sec-4')}
              className="w-full text-sm font-bold text-[#1B4332] bg-emerald-50/60 hover:bg-emerald-100/60 px-3.5 py-2.5 rounded-xl border border-emerald-200/80 flex items-center justify-between cursor-pointer transition-colors select-none"
            >
              <span className="flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-[#2D6A4F]" />
                <span>Bölüm 4: Veri Kayıt Ortamları (Maddeler 20-24)</span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenFastEditor('kayit');
                  }}
                  className="px-2 py-0.5 bg-white hover:bg-emerald-700 hover:text-white text-emerald-800 border border-emerald-300 rounded-lg text-[10px] font-bold transition-colors print:hidden"
                >
                  Veri Girişi
                </button>
                <ChevronDown className={`w-4 h-4 text-[#1B4332] transition-transform duration-200 ${openReportSections['preview-sec-4'] !== false ? 'rotate-180' : ''}`} />
              </div>
            </div>

            {openReportSections['preview-sec-4'] !== false && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <h3 className="font-bold text-slate-800 mb-1.5">20. Elektronik Donanım Kayıt Ortamları:</h3>
                  <p className="text-slate-600">{record.donanim || 'Henüz belirtilmedi.'}</p>
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 mb-1.5">21. Yazılım & Veritabanı Ortamları:</h3>
                  <p className="text-slate-600">{record.yazilim || 'Henüz belirtilmedi.'}</p>
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 mb-1.5">22. Güvenlik Donanım & Yazılımları:</h3>
                  <p className="text-slate-600">{record.guvenlik || 'Henüz belirtilmedi.'}</p>
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 mb-1.5">23. Fiziksel / Elektronik Olmayan Ortamlar:</h3>
                  <p className="text-slate-600">{record.elektronikOlmayan || 'Henüz belirtilmedi.'}</p>
                </div>
                <div className="md:col-span-2">
                  <h3 className="font-bold text-slate-800 mb-1.5">24. Bulut ve Uzak Sunucu Depolama Ortamları:</h3>
                  <p className="text-slate-600">{record.bulutSistemleri || 'Henüz belirtilmedi.'}</p>
                </div>
              </div>
            )}
          </div>

          {/* Bölüm 5: Veri Güvenliği Tedbirleri (Sorular 25-27) */}
          <div id="preview-sec-5" className="space-y-3 scroll-mt-6">
            <div
              onClick={() => toggleReportSection('preview-sec-5')}
              className="w-full text-sm font-bold text-[#1B4332] bg-emerald-50/60 hover:bg-emerald-100/60 px-3.5 py-2.5 rounded-xl border border-emerald-200/80 flex items-center justify-between cursor-pointer transition-colors select-none"
            >
              <span className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#2D6A4F]" />
                <span>Bölüm 5: Veri Güvenliği Tedbirleri (Maddeler 25-27)</span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenFastEditor('guvenlik');
                  }}
                  className="px-2 py-0.5 bg-white hover:bg-emerald-700 hover:text-white text-emerald-800 border border-emerald-300 rounded-lg text-[10px] font-bold transition-colors print:hidden"
                >
                  Veri Girişi
                </button>
                <ChevronDown className={`w-4 h-4 text-[#1B4332] transition-transform duration-200 ${openReportSections['preview-sec-5'] !== false ? 'rotate-180' : ''}`} />
              </div>
            </div>

            {openReportSections['preview-sec-5'] !== false && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="bg-blue-50/60 p-4 rounded-xl border border-blue-200">
                  <h3 className="font-bold text-blue-950 mb-2">25. İdari Tedbirler</h3>
                  <p className="text-slate-700 leading-relaxed">
                    {record.idariTedbirler || record.veriGuvenligi || 'İdari tedbir belirtilmedi.'}
                  </p>
                </div>

                <div className="bg-emerald-50/60 p-4 rounded-xl border border-emerald-200">
                  <h3 className="font-bold text-emerald-950 mb-2">26. Teknik Tedbirler</h3>
                  <p className="text-slate-700 leading-relaxed">
                    {record.teknikTedbirler || record.veriGuvenligi || 'Teknik tedbir belirtilmedi.'}
                  </p>
                </div>

                <div className="md:col-span-2 bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <h3 className="font-bold text-slate-900 mb-2">27. Genel Veri Güvenliği Politikası ve Tedbirleri</h3>
                  <p className="text-slate-700 leading-relaxed">
                    {record.veriGuvenligi || 'Genel tedbirler belirtilmedi.'}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Bölüm 6: Kişisel Veri Kategorileri ve Amaçlar (Sorular 28-33) */}
          <div id="preview-sec-6" className="space-y-3 scroll-mt-6">
            <div
              onClick={() => toggleReportSection('preview-sec-6')}
              className="w-full text-sm font-bold text-[#1B4332] bg-emerald-50/60 hover:bg-emerald-100/60 px-3.5 py-2.5 rounded-xl border border-emerald-200/80 flex items-center justify-between cursor-pointer transition-colors select-none"
            >
              <span className="flex items-center gap-2">
                <Database className="w-4 h-4 text-[#2D6A4F]" />
                <span>Bölüm 6: Kişisel Veri Kategorileri ve Amaçlar (Maddeler 28-33)</span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenFastEditor('kategori');
                  }}
                  className="px-2 py-0.5 bg-white hover:bg-emerald-700 hover:text-white text-emerald-800 border border-emerald-300 rounded-lg text-[10px] font-bold transition-colors print:hidden"
                >
                  Veri Girişi
                </button>
                <ChevronDown className={`w-4 h-4 text-[#1B4332] transition-transform duration-200 ${openReportSections['preview-sec-6'] !== false ? 'rotate-180' : ''}`} />
              </div>
            </div>

            {openReportSections['preview-sec-6'] !== false && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs bg-slate-50 p-5 rounded-xl border border-slate-200">
                <div>
                  <h3 className="font-bold text-slate-800 mb-1.5">28. Kişisel Veri Kategorileri (Genel):</h3>
                  <p className="text-slate-700">{record.kisiselVeriKategorileri || '--'}</p>
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 mb-1.5">29. Özel Nitelikli Kişisel Veriler:</h3>
                  <p className="text-slate-700">{record.ozelNitelikliVeriler || '--'}</p>
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 mb-1.5">30. Veri Toplama Yöntemleri:</h3>
                  <p className="text-slate-700">{record.veriToplamaYontemleri || '--'}</p>
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 mb-1.5">31. Saklamayı Gerektiren İşleme Amaçları:</h3>
                  <p className="text-slate-700">{record.saklamaAmaclari || '--'}</p>
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 mb-1.5">32. Saklamayı Gerektiren Hukuki Sebepler:</h3>
                  <p className="text-slate-700">{record.hukukiSebepler || '--'}</p>
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 mb-1.5">33. Veri Aktarılan Alıcı Grupları:</h3>
                  <p className="text-slate-700">{record.aliciGruplari || '--'}</p>
                </div>
              </div>
            )}
          </div>

          {/* Bölüm 7: İmha Sebepleri, Yöntemleri ve Süreler (Sorular 34-37) */}
          <div id="preview-sec-7" className="space-y-3 scroll-mt-6">
            <div
              onClick={() => toggleReportSection('preview-sec-7')}
              className="w-full text-sm font-bold text-[#1B4332] bg-emerald-50/60 hover:bg-emerald-100/60 px-3.5 py-2.5 rounded-xl border border-emerald-200/80 flex items-center justify-between cursor-pointer transition-colors select-none"
            >
              <span className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#2D6A4F]" />
                <span>Bölüm 7: İmha Sebepleri, Yöntemleri ve Süreler (Maddeler 34-37)</span>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenFastEditor('imha');
                  }}
                  className="px-2 py-0.5 bg-white hover:bg-emerald-700 hover:text-white text-emerald-800 border border-emerald-300 rounded-lg text-[10px] font-bold transition-colors print:hidden"
                >
                  Veri Girişi
                </button>
                <ChevronDown className={`w-4 h-4 text-[#1B4332] transition-transform duration-200 ${openReportSections['preview-sec-7'] !== false ? 'rotate-180' : ''}`} />
              </div>
            </div>

            {openReportSections['preview-sec-7'] !== false && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs bg-slate-50 p-5 rounded-xl border border-slate-200">
                <div>
                  <h3 className="font-bold text-slate-800 mb-1.5">34. İmhayı Gerektiren Sebepler:</h3>
                  <p className="text-slate-700">{record.imhaSebep || '--'}</p>
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 mb-1.5">35. İmha Yöntemleri:</h3>
                  <p className="text-slate-700">{record.imhaYontem || '--'}</p>
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 mb-1.5">36. Saklama ve İmha Süreleri:</h3>
                  <p className="text-slate-700">{record.saklamaSureleri || '--'}</p>
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 mb-1.5">37. Periyodik İmha Süresi ve Güncelleme:</h3>
                  <p className="text-slate-700">{record.periyodikImhaSuresi || '--'}</p>
                </div>
              </div>
            )}
          </div>

          {/* Bölüm 8: KVKK Mevzuat ve Yasal Saklama Süreleri Otomatik Denetim Raporu */}
          <div id="preview-sec-compliance" className="space-y-3 scroll-mt-6">
            <div
              onClick={() => toggleReportSection('preview-sec-compliance')}
              className="w-full text-sm font-bold text-[#1B4332] bg-emerald-50/60 hover:bg-emerald-100/60 px-3.5 py-2.5 rounded-xl border border-emerald-200/80 flex flex-wrap items-center justify-between gap-2 cursor-pointer transition-colors select-none"
            >
              <span className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-[#2D6A4F]" />
                <span>Bölüm 8: KVKK Mevzuat ve Yasal Saklama Süreleri Uyum Analizi</span>
              </span>

              <div className="flex items-center gap-2">
                <span className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-md border ${
                  complianceReport.overallScore >= 85
                    ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                    : complianceReport.overallScore >= 65
                      ? 'bg-amber-100 text-amber-900 border-amber-300'
                      : 'bg-rose-100 text-rose-900 border-rose-300'
                }`}>
                  Uyum Skoru: %{complianceReport.overallScore} ({complianceReport.riskLevel})
                </span>

                {(complianceReport.missingRetentionCount > 0 || complianceReport.criticalCount > 0) && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const patch = buildFullComplianceAutoFixPatch(record);
                      onUpdateRecord(patch);
                      showToast(
                        'success',
                        'Mevzuat Süreleri Otomatik Tamamlandı',
                        'Eksik yasal saklama periyotları ve imha kriterleri KVKK mevzuatına göre eklendi.'
                      );
                    }}
                    className="flex items-center gap-1 px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-[10px] rounded-lg shadow-xs transition-all print:hidden"
                  >
                    <Sparkles className="w-3 h-3" /> Otomatik Tamamla
                  </button>
                )}

                {onOpenCompliance && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenCompliance();
                    }}
                    className="flex items-center gap-1 px-2.5 py-1 bg-[#1B4332] hover:bg-[#2D6A4F] text-white font-semibold text-[10px] rounded-lg shadow-xs transition-all print:hidden"
                  >
                    <Scale className="w-3 h-3" /> Denetim Merkezi
                  </button>
                )}

                <ChevronDown className={`w-4 h-4 text-[#1B4332] transition-transform duration-200 ${openReportSections['preview-sec-compliance'] !== false ? 'rotate-180' : ''}`} />
              </div>
            </div>

            {openReportSections['preview-sec-compliance'] !== false && (
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-500 uppercase block">İşlenen Kategori</span>
                    <span className="text-base font-black text-slate-800">{complianceReport.totalProcessedCategories} Kategori</span>
                  </div>
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-500 uppercase block">Yasal Süresi Uyumlu</span>
                    <span className="text-base font-black text-emerald-700">{complianceReport.compliantRetentionCount} Kategori</span>
                  </div>
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-500 uppercase block">Eksik / Uyumsuz Süre</span>
                    <span className={`text-base font-black ${complianceReport.missingRetentionCount + complianceReport.mismatchRetentionCount > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                      {complianceReport.missingRetentionCount + complianceReport.mismatchRetentionCount} Kategori
                    </span>
                  </div>
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-500 uppercase block">Periyodik İmha (Md. 11)</span>
                    <span className="text-xs font-extrabold text-slate-800 block mt-0.5">
                      {record.periyodikImhaSuresi ? (record.periyodikImhaSuresi.includes('6 Ay') || record.periyodikImhaSuresi.includes('3 Ay') ? '≤ 6 Ay (Mevzuata Uygun)' : 'Süre Uyarısı (>6 Ay)') : 'Tanımlanmamış'}
                    </span>
                  </div>
                </div>

                {/* Processed Categories Statutory Retention Audit Table */}
                <div className="overflow-x-auto bg-white rounded-lg border border-slate-200">
                  <table className="w-full text-[11px] border-collapse">
                    <thead>
                      <tr className="bg-[#1B4332] text-white text-left">
                        <th className="p-2 border border-[#2D6A4F]">İşlenen Veri Kategorisi</th>
                        <th className="p-2 border border-[#2D6A4F]">Mevzuat Yasal Saklama Süresi & Dayanak</th>
                        <th className="p-2 border border-[#2D6A4F]">Envanterde Beyan Edilen Süre (Md. 36)</th>
                        <th className="p-2 border border-[#2D6A4F] text-center">Denetim Sonucu</th>
                      </tr>
                    </thead>
                    <tbody>
                      {complianceReport.retentionAudits
                        .filter(a => a.isProcessedInInventory || a.isDeclaredInRetention)
                        .map(item => (
                          <tr key={item.rule.id} className="border-b border-slate-200 hover:bg-slate-50">
                            <td className="p-2 font-bold text-slate-800">
                              {item.rule.shortLabel}
                              {item.rule.isSpecialCategory && (
                                <span className="ml-1 text-[9px] px-1.5 py-0.2 bg-purple-100 text-purple-800 rounded font-bold">
                                  Özel Nitelikli
                                </span>
                              )}
                            </td>
                            <td className="p-2 text-slate-700">
                              <span className="font-semibold text-[#1B4332] block">{item.rule.statutoryPeriodText}</span>
                              <span className="text-[10px] text-slate-500">{item.rule.legalBasis}</span>
                            </td>
                            <td className="p-2 text-slate-700">
                              {item.matchedRetentionLine || (
                                <span className="text-rose-600 font-semibold italic">Tanımlanmamış (Eksik)</span>
                              )}
                            </td>
                            <td className="p-2 text-center">
                              {item.status === 'compliant' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                                  <CheckCircle2 className="w-3 h-3" /> Uygun
                                </span>
                              ) : item.status === 'missing_period' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-bold text-[10px]">
                                  <XCircle className="w-3 h-3" /> Süre Eksik
                                </span>
                              ) : item.status === 'duration_mismatch' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px]">
                                  <AlertTriangle className="w-3 h-3" /> Süre Uyumsuz
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-800 font-semibold text-[10px]">
                                  İhtiyati Tanım
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Bölüm 9: Sürüm Geçmişi & Denetim İzi (Audit Log) */}
          <div id="preview-sec-audit" className="space-y-3 scroll-mt-6">
            <div
              onClick={() => toggleReportSection('preview-sec-audit')}
              className="w-full text-sm font-bold text-[#1B4332] bg-purple-50/70 hover:bg-purple-100/70 px-3.5 py-2.5 rounded-xl border border-purple-200/80 flex items-center justify-between cursor-pointer transition-colors select-none"
            >
              <span className="flex items-center gap-2">
                <History className="w-4 h-4 text-purple-700" />
                <span>Bölüm 9: Sürüm Geçmişi & Denetim İzi (Audit Log)</span>
                <span className="text-[10px] font-mono font-bold bg-purple-100 text-purple-900 border border-purple-200 px-2 py-0.5 rounded-full">
                  {record.version || 'v1.0'} • {record.auditLog?.length || 0} Kayıt
                </span>
              </span>
              <div className="flex items-center gap-2">
                {onOpenAuditLog && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenAuditLog();
                    }}
                    className="px-2.5 py-0.5 bg-white hover:bg-purple-700 hover:text-white text-purple-800 border border-purple-300 rounded-lg text-[10px] font-bold transition-colors print:hidden"
                  >
                    Tüm Geçmişi Aç
                  </button>
                )}
                <ChevronDown className={`w-4 h-4 text-[#1B4332] transition-transform duration-200 ${openReportSections['preview-sec-audit'] !== false ? 'rotate-180' : ''}`} />
              </div>
            </div>

            {openReportSections['preview-sec-audit'] !== false && (
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3 text-xs">
                {!record.auditLog || record.auditLog.length === 0 ? (
                  <div className="text-slate-500 bg-white p-4 rounded-lg border border-dashed border-slate-300 flex items-center justify-between gap-2">
                    <span>Bu kayıt için henüz sürüm değişikliği kaydedilmedi. Yapacağınız her güncelleme zaman damgası, kullanıcı ve öncesi/sonrası farklarıyla burada listelenir.</span>
                    {onOpenAuditLog && (
                      <button
                        type="button"
                        onClick={onOpenAuditLog}
                        className="px-3 py-1.5 bg-purple-700 hover:bg-purple-800 text-white rounded-lg text-[11px] font-bold flex-shrink-0 print:hidden"
                      >
                        Denetim İzini Aç
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto bg-white rounded-lg border border-slate-200">
                    <table className="w-full text-[11px] border-collapse">
                      <thead>
                        <tr className="bg-[#1B4332] text-white text-left">
                          <th className="p-2 border border-[#2D6A4F]">Sürüm</th>
                          <th className="p-2 border border-[#2D6A4F]">Tarih / Saat</th>
                          <th className="p-2 border border-[#2D6A4F]">Kullanıcı</th>
                          <th className="p-2 border border-[#2D6A4F]">Değişiklik Detayı (Önce → Sonra)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {record.auditLog.slice(0, 6).map(entry => (
                          <tr key={entry.id} className="border-b border-slate-200 hover:bg-slate-50 align-top">
                            <td className="p-2 font-mono font-bold text-purple-900 whitespace-nowrap">
                              {entry.version} (#{entry.versionNumber})
                            </td>
                            <td className="p-2 font-mono text-slate-600 whitespace-nowrap">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3 text-slate-400" />
                                {new Date(entry.timestamp).toLocaleString('tr-TR')}
                              </span>
                            </td>
                            <td className="p-2 font-semibold text-slate-800 whitespace-nowrap">
                              {entry.editedBy?.fullName || entry.editedBy?.username || 'Sistem'}
                            </td>
                            <td className="p-2 space-y-1">
                              <div className="font-bold text-slate-800">{entry.summary}</div>
                              {entry.changes && entry.changes.slice(0, 3).map((ch, i) => (
                                <div key={`${entry.id}_${i}`} className="text-[10px] bg-slate-50 border border-slate-200 rounded px-2 py-1">
                                  <span className="font-bold text-slate-700">{ch.fieldLabel}: </span>
                                  <span className="text-rose-700 line-through">{ch.before.slice(0, 80)}{ch.before.length > 80 ? '…' : ''}</span>
                                  <span className="mx-1 text-slate-400">→</span>
                                  <span className="text-emerald-800 font-semibold">{ch.after.slice(0, 80)}{ch.after.length > 80 ? '…' : ''}</span>
                                </div>
                              ))}
                              {entry.changes && entry.changes.length > 3 && (
                                <div className="text-[10px] text-purple-700 font-semibold">
                                  +{entry.changes.length - 3} alan değişikliği daha
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Politika Metni */}
          <div id="preview-policy" className="space-y-3 scroll-mt-6">
            <div
              onClick={() => toggleReportSection('preview-policy')}
              className="w-full text-sm font-bold text-[#1B4332] bg-emerald-50/60 hover:bg-emerald-100/60 px-3.5 py-2.5 rounded-xl border border-emerald-200/80 flex items-center justify-between cursor-pointer transition-colors select-none"
            >
              <span>Kurumsal Politika Metni (KVKK İlgili Politikası)</span>
              <ChevronDown className={`w-4 h-4 text-[#1B4332] transition-transform duration-200 ${openReportSections['preview-policy'] !== false ? 'rotate-180' : ''}`} />
            </div>
            {openReportSections['preview-policy'] !== false && (
              <div 
                className="text-xs leading-relaxed text-slate-700 bg-slate-50/80 p-4 rounded-xl border border-slate-200 prose prose-xs max-w-none"
                dangerouslySetInnerHTML={{ __html: POLITIKA_METNI }}
              />
            )}
          </div>

          {/* Ek Bilgiler */}
          <div id="preview-extra" className="space-y-3">
            <div
              onClick={() => toggleReportSection('preview-extra')}
              className="w-full text-sm font-bold text-[#1B4332] bg-emerald-50/60 hover:bg-emerald-100/60 px-3.5 py-2.5 rounded-xl border border-emerald-200/80 flex items-center justify-between cursor-pointer transition-colors select-none"
            >
              <span>Ek Bilgiler (Periyotlar, Dağıtım & Yürürlük)</span>
              <ChevronDown className={`w-4 h-4 text-[#1B4332] transition-transform duration-200 ${openReportSections['preview-extra'] !== false ? 'rotate-180' : ''}`} />
            </div>
            {openReportSections['preview-extra'] !== false && (
              <div 
                className="text-xs leading-relaxed text-slate-700 bg-slate-50 p-4 rounded-xl border border-slate-200 prose prose-xs max-w-none"
                dangerouslySetInnerHTML={{ __html: EK_BILGILER }}
              />
            )}
          </div>

          {/* Bilgi Notu */}
          <div className="p-4 bg-emerald-50/70 border-l-4 border-[#2D6A4F] rounded-r-xl text-xs text-slate-800 flex items-start gap-2">
            <Shield className="w-4 h-4 text-[#2D6A4F] flex-shrink-0 mt-0.5" />
            <div>
              <strong>Bilgi Notu: </strong>
              <span>{record.infoNote || 'Rapor, 37 maddelik veri sorumlusu kayıt ve envanter süreci doğrultusunda oluşturulmuştur.'}</span>
            </div>
          </div>

          {/* Official Signature Area in A4 Mode */}
          {viewFormat === 'a4' && (
            <div className="pt-6 border-t-2 border-slate-300 grid grid-cols-2 gap-8 text-center text-xs">
              <div className="p-4 border border-dashed border-slate-300 rounded-lg">
                <p className="font-bold text-slate-800">Hazırlayan / KVK Komitesi Başkanı</p>
                <p className="text-slate-600 mt-1">{record.komiteBaskani || 'Komite Başkanı'}</p>
                <div className="h-14 flex items-end justify-center text-[10px] text-slate-400">İmza & Kaşe</div>
              </div>
              <div className="p-4 border border-dashed border-slate-300 rounded-lg">
                <p className="font-bold text-slate-800">Onaylayan / Veri Sorumlusu Temsilcisi</p>
                <p className="text-slate-600 mt-1">{record.yetkili || 'Yetkili Temsilci'}</p>
                <div className="h-14 flex items-end justify-center text-[10px] text-slate-400">İmza & Kaşe</div>
              </div>
            </div>
          )}

        </div>
      </div>

    </div>
  );
}
