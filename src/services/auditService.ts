import {
  AuditActionType,
  AuditEditor,
  AuditFieldChange,
  AuditLogEntry,
  InventoryRecord,
  RACIValue,
  User
} from '../types';

export const EMPTY_AUDIT_DISPLAY = '(Boş)';

export const AUDIT_FIELD_LABELS: Record<string, string> = {
  title: 'Kayıt Başlığı',
  projectCode: 'Proje Kodu',
  status: 'Kayıt Durumu',
  companyName: 'Çalışma Alanı / Şirket',
  infoNote: 'Bilgi Notu',

  // Section 1: Firma ve Genel Bilgiler (1-9)
  unvan: '1. Şirket Tam Unvanı',
  adres: '2. Şirket Adresi',
  vergiNo: '3. Vergi Numarası (VKN)',
  vergiDairesi: '4. Vergi Dairesi',
  mersisNo: '5. MERSİS / Ticaret Sicil No',
  telefon: '6. Telefon & Santral',
  eposta: '7. E-Posta & KEP Adresi',
  faaliyet: '8. Faaliyet Konusu ve Sektör',
  departmanlar: '9. Departmanlar ve Birimler',

  // Section 2: Organizasyon ve KVK Komitesi (10-14)
  selectedPositions: '10. Organizasyon Pozisyonları',
  komiteBaskani: '11. KVK Komitesi Başkanı',
  komiteUyeleri: '11. KVK Komitesi Üyeleri',
  yetkili: '12. Veri Sorumlusu Yetkili Temsilcisi',
  veriSorumlusu: '13. Veri Sorumlusu Tanımı',
  irtibat: '14. VERBİS İrtibat Kişisi',

  // Section 3: Birim Görevleri (15-19)
  'birimSecilenGorevler.yetkiGenelMudur': '15. Üst Yönetim / Genel Müdür Görevleri',
  'birimSecilenGorevler.yetkiIKMudur': '16. İnsan Kaynakları Görevleri',
  'birimSecilenGorevler.yetkiTeknik': '17. Bilgi İşlem / Teknik Birim Görevleri',
  'birimSecilenGorevler.yetkiFinans': '18. Mali İşler / Finans Görevleri',
  'birimSecilenGorevler.yetkiHukuk': '19. Hukuk / Uyum Birimi Görevleri',

  // Section 4: Veri Kayıt Ortamları (20-24)
  donanim: '20. Donanım Kayıt Ortamları',
  yazilim: '21. Yazılım & Uygulamalar',
  guvenlik: '22. Güvenlik Cihazları ve Sistemleri',
  elektronikOlmayan: '23. Elektronik Olmayan Fiziksel Ortamlar',
  bulutSistemleri: '24. Bulut Sistemleri ve Sunucular',

  // Section 5: Veri Güvenliği Tedbirleri (25-27)
  idariTedbirler: '25. İdari Tedbirler',
  teknikTedbirler: '26. Teknik Tedbirler',
  veriGuvenligi: '27. Veri Güvenliği Politikası & Önlemler',

  // Section 6: Kişisel Veri Kategorileri (28-33)
  kisiselVeriKategorileri: '28. Kişisel Veri Kategorileri',
  ozelNitelikliVeriler: '29. Özel Nitelikli Kişisel Veriler',
  veriToplamaYontemleri: '30. Veri Toplama Yöntemleri',
  saklamaAmaclari: '31. Veri Saklama Amaçları',
  hukukiSebepler: '32. Veri İşleme Hukuki Sebepleri',
  aliciGruplari: '33. Veri Aktarılan Alıcı Grupları',

  // Section 7: İmha ve Saklama Süreleri (34-37)
  imhaSebep: '34. Veri İmha Sebepleri',
  imhaYontem: '35. Veri İmha Yöntemleri',
  saklamaSureleri: '36. Yasal Saklama Süreleri',
  periyodikImhaSuresi: '37. Periyodik İmha Süresi',

  // RACI Matrix
  raciTasks: 'RACI Matrisi Görev Listesi'
};

const TRACKED_SCALAR_FIELDS: (keyof InventoryRecord)[] = [
  'title',
  'projectCode',
  'status',
  'companyName',
  'unvan',
  'adres',
  'vergiNo',
  'vergiDairesi',
  'mersisNo',
  'telefon',
  'eposta',
  'faaliyet',
  'departmanlar',
  'komiteBaskani',
  'yetkili',
  'veriSorumlusu',
  'irtibat',
  'donanim',
  'yazilim',
  'guvenlik',
  'elektronikOlmayan',
  'bulutSistemleri',
  'idariTedbirler',
  'teknikTedbirler',
  'veriGuvenligi',
  'kisiselVeriKategorileri',
  'ozelNitelikliVeriler',
  'veriToplamaYontemleri',
  'saklamaAmaclari',
  'hukukiSebepler',
  'aliciGruplari',
  'imhaSebep',
  'imhaYontem',
  'saklamaSureleri',
  'periyodikImhaSuresi',
  'infoNote'
];

const TRACKED_ARRAY_FIELDS: (keyof InventoryRecord)[] = [
  'selectedPositions',
  'komiteUyeleri',
  'raciTasks'
];

const STATUS_LABELS: Record<string, string> = {
  draft: 'Taslak',
  review: 'İnceleniyor',
  finalized: 'Onaylandı',
  active: 'Aktif'
};

function clampAuditStr(val: string, maxLen: number): string {
  if (!val) return '';
  return val.length <= maxLen ? val : `${val.slice(0, maxLen - 1)}…`;
}

export function formatAuditValue(val: unknown, fieldKey?: string): string {
  if (val === undefined || val === null) return EMPTY_AUDIT_DISPLAY;

  if (Array.isArray(val)) {
    const cleaned = val.map(v => String(v ?? '').trim()).filter(Boolean);
    if (cleaned.length === 0) return EMPTY_AUDIT_DISPLAY;
    return clampAuditStr(cleaned.join(', '), 3900);
  }

  const str = String(val).trim();
  if (!str) return EMPTY_AUDIT_DISPLAY;

  if (fieldKey === 'status' && STATUS_LABELS[str]) {
    return `${STATUS_LABELS[str]} (${str})`;
  }

  return clampAuditStr(str, 3900);
}

export function parseVersionNumber(record: Pick<InventoryRecord, 'version' | 'versionNumber' | 'auditLog'> | null | undefined): number {
  if (!record) return 1;
  if (typeof record.versionNumber === 'number' && Number.isInteger(record.versionNumber) && record.versionNumber >= 1) {
    return record.versionNumber;
  }
  if (Array.isArray(record.auditLog) && record.auditLog.length > 0) {
    const maxLogVer = Math.max(...record.auditLog.map(e => Number(e.versionNumber) || 1));
    if (maxLogVer >= 1) return maxLogVer;
  }
  const match = String(record.version || '').match(/v?(\d+)\.(\d+)/i);
  if (match) {
    const major = parseInt(match[1], 10) || 1;
    const minor = parseInt(match[2], 10) || 0;
    return Math.max(1, (major - 1) * 10 + minor + 1);
  }
  return 1;
}

export function formatVersionString(versionNumber: number): string {
  const safe = Math.max(1, Math.floor(versionNumber || 1));
  return `v1.${safe - 1}`;
}

export function getNextVersion(previous: InventoryRecord | null | undefined): { versionNumber: number; version: string } {
  if (!previous) {
    return { versionNumber: 1, version: 'v1.0' };
  }
  const currentNum = parseVersionNumber(previous);
  const nextNum = Math.min(100000, currentNum + 1);
  return {
    versionNumber: nextNum,
    version: formatVersionString(nextNum)
  };
}

export function resolveAuditEditor(
  editor?: Partial<AuditEditor> | User | null,
  fallbackRecord?: Partial<InventoryRecord> | null
): AuditEditor {
  if (editor) {
    const uid = 'uid' in editor && editor.uid ? editor.uid : ('id' in editor && editor.id ? editor.id : '');
    const username = (editor.username || fallbackRecord?.ownerUsername || 'sistem').trim() || 'sistem';
    const fullName = (editor.fullName || username || 'Sistem Kullanıcısı').trim() || 'Sistem Kullanıcısı';
    return {
      uid: String(uid || '').slice(0, 128),
      username: username.slice(0, 150),
      fullName: fullName.slice(0, 150),
      email: String(editor.email || '').trim().slice(0, 300),
      role: String(editor.role || 'officer').trim().slice(0, 50)
    };
  }

  const fallbackUsername = (fallbackRecord?.ownerUsername || 'sistem').trim() || 'sistem';
  return {
    uid: String(fallbackRecord?.ownerUid || '').slice(0, 128),
    username: fallbackUsername.slice(0, 150),
    fullName: fallbackUsername.slice(0, 150),
    email: '',
    role: 'admin'
  };
}

function getRaciCellLabel(key: string, raciTasks: string[]): string {
  const underscoreIdx = key.indexOf('_');
  if (underscoreIdx === -1) return `RACI (${key})`;
  const taskIdx = parseInt(key.slice(0, underscoreIdx), 10);
  const role = key.slice(underscoreIdx + 1);
  const taskName = !Number.isNaN(taskIdx) && raciTasks[taskIdx] ? raciTasks[taskIdx] : `Görev #${taskIdx + 1}`;
  return clampAuditStr(`RACI: ${taskName} → ${role}`, 280);
}

export function computeRecordDiff(
  previous: InventoryRecord | null,
  next: InventoryRecord
): AuditFieldChange[] {
  const changes: AuditFieldChange[] = [];

  // 1. Scalar fields
  for (const field of TRACKED_SCALAR_FIELDS) {
    const prevRaw = previous ? previous[field] : '';
    const nextRaw = next[field];
    const prevNorm = String(prevRaw ?? '').trim();
    const nextNorm = String(nextRaw ?? '').trim();

    if (previous === null) {
      if (nextNorm.length > 0) {
        changes.push({
          field: String(field),
          fieldLabel: AUDIT_FIELD_LABELS[String(field)] || String(field),
          before: EMPTY_AUDIT_DISPLAY,
          after: formatAuditValue(nextRaw, String(field))
        });
      }
    } else if (prevNorm !== nextNorm) {
      changes.push({
        field: String(field),
        fieldLabel: AUDIT_FIELD_LABELS[String(field)] || String(field),
        before: formatAuditValue(prevRaw, String(field)),
        after: formatAuditValue(nextRaw, String(field))
      });
    }
  }

  // 2. Array fields
  for (const field of TRACKED_ARRAY_FIELDS) {
    const prevArr = previous && Array.isArray(previous[field]) ? (previous[field] as string[]) : [];
    const nextArr = Array.isArray(next[field]) ? (next[field] as string[]) : [];
    const prevStr = prevArr.map(s => String(s ?? '').trim()).filter(Boolean).join(', ');
    const nextStr = nextArr.map(s => String(s ?? '').trim()).filter(Boolean).join(', ');

    if (previous === null) {
      if (nextStr.length > 0) {
        changes.push({
          field: String(field),
          fieldLabel: AUDIT_FIELD_LABELS[String(field)] || String(field),
          before: EMPTY_AUDIT_DISPLAY,
          after: formatAuditValue(nextArr)
        });
      }
    } else if (prevStr !== nextStr) {
      changes.push({
        field: String(field),
        fieldLabel: AUDIT_FIELD_LABELS[String(field)] || String(field),
        before: formatAuditValue(prevArr),
        after: formatAuditValue(nextArr)
      });
    }
  }

  // 3. Unit tasks map (birimSecilenGorevler.*)
  const prevBirim = previous?.birimSecilenGorevler || {};
  const nextBirim = next.birimSecilenGorevler || {};
  const birimKeys = Array.from(new Set([...Object.keys(prevBirim), ...Object.keys(nextBirim)]));

  for (const unitKey of birimKeys) {
    const prevTasks = Array.isArray(prevBirim[unitKey]) ? prevBirim[unitKey] : [];
    const nextTasks = Array.isArray(nextBirim[unitKey]) ? nextBirim[unitKey] : [];
    const prevStr = prevTasks.map(s => String(s ?? '').trim()).filter(Boolean).join(' | ');
    const nextStr = nextTasks.map(s => String(s ?? '').trim()).filter(Boolean).join(' | ');
    const fieldKey = `birimSecilenGorevler.${unitKey}`;

    if (previous === null) {
      if (nextStr.length > 0) {
        changes.push({
          field: fieldKey,
          fieldLabel: AUDIT_FIELD_LABELS[fieldKey] || `Birim Görevleri (${unitKey})`,
          before: EMPTY_AUDIT_DISPLAY,
          after: clampAuditStr(nextTasks.join(' • '), 3900)
        });
      }
    } else if (prevStr !== nextStr) {
      changes.push({
        field: fieldKey,
        fieldLabel: AUDIT_FIELD_LABELS[fieldKey] || `Birim Görevleri (${unitKey})`,
        before: prevTasks.length > 0 ? clampAuditStr(prevTasks.join(' • '), 3900) : EMPTY_AUDIT_DISPLAY,
        after: nextTasks.length > 0 ? clampAuditStr(nextTasks.join(' • '), 3900) : EMPTY_AUDIT_DISPLAY
      });
    }
  }

  // 4. RACI matrix values (raciValues.*)
  const prevRaci = previous?.raciValues || {};
  const nextRaci = next.raciValues || {};
  const raciKeys = Array.from(new Set([...Object.keys(prevRaci), ...Object.keys(nextRaci)]));
  const taskList = next.raciTasks?.length ? next.raciTasks : (previous?.raciTasks || []);

  for (const rk of raciKeys) {
    const prevVal = String(prevRaci[rk] || '').trim();
    const nextVal = String(nextRaci[rk] || '').trim();
    if (previous === null) {
      if (nextVal) {
        changes.push({
          field: `raciValues.${rk}`,
          fieldLabel: getRaciCellLabel(rk, taskList),
          before: EMPTY_AUDIT_DISPLAY,
          after: nextVal
        });
      }
    } else if (prevVal !== nextVal) {
      changes.push({
        field: `raciValues.${rk}`,
        fieldLabel: getRaciCellLabel(rk, taskList),
        before: prevVal || EMPTY_AUDIT_DISPLAY,
        after: nextVal || EMPTY_AUDIT_DISPLAY
      });
    }
  }

  // Enforce Firestore rule bound: <= 60 change items per audit entry
  return changes.slice(0, 60).map(ch => ({
    field: clampAuditStr(ch.field, 200),
    fieldLabel: clampAuditStr(ch.fieldLabel, 300),
    before: clampAuditStr(ch.before, 3950),
    after: clampAuditStr(ch.after, 3950)
  }));
}

function buildDefaultSummary(action: AuditActionType, changes: AuditFieldChange[]): string {
  if (action === 'create') {
    return changes.length > 0
      ? `Yeni envanter kaydı oluşturuldu (${changes.length} başlangıç alanı).`
      : 'Yeni boş envanter kaydı oluşturuldu.';
  }
  if (action === 'template') {
    return `Hazır sektör şablonu uygulandı (${changes.length} alan dolduruldu).`;
  }
  if (action === 'import') {
    return `JSON veri paketinden içe aktarıldı (${changes.length} alan).`;
  }
  if (action === 'restore') {
    if (changes.length === 1) {
      return `"${changes[0].fieldLabel}" alanı önceki sürüme geri yüklendi.`;
    }
    return `${changes.length} alan önceki sürüm değerine geri yüklendi.`;
  }
  if (action === 'status_change') {
    const st = changes.find(c => c.field === 'status');
    return st
      ? `Kayıt durumu değiştirildi: ${st.before} → ${st.after}`
      : 'Kayıt durumu güncellendi.';
  }

  if (changes.length === 1) {
    return `"${changes[0].fieldLabel}" alanı güncellendi.`;
  }
  if (changes.length === 2) {
    return `"${changes[0].fieldLabel}" ve "${changes[1].fieldLabel}" alanları güncellendi.`;
  }
  if (changes.length > 2) {
    return `"${changes[0].fieldLabel}" dahil ${changes.length} alan güncellendi.`;
  }
  return 'Kayıt güncellendi.';
}

export function generateAuditEntryId(versionNumber: number): string {
  const rand = Math.random().toString(36).replace(/[^a-z0-9]/g, '').slice(0, 6);
  return `aud_${Date.now()}_v${versionNumber}_${rand || '01'}`;
}

export interface VersionedUpdateOptions {
  editor?: Partial<AuditEditor> | User | null;
  action?: AuditActionType;
  summary?: string;
}

export function buildVersionedRecordUpdate(
  previous: InventoryRecord | null,
  next: InventoryRecord,
  options?: VersionedUpdateOptions
): { record: InventoryRecord; auditEntry: AuditLogEntry | null } {
  const nowIso = new Date().toISOString();
  const existingLogs = mergeAuditLogs(previous?.auditLog || [], next.auditLog || []);
  const changes = computeRecordDiff(previous, next);

  let action: AuditActionType = options?.action || (previous ? 'update' : 'create');
  if (!options?.action && previous && changes.length === 1 && changes[0].field === 'status') {
    action = 'status_change';
  }

  // Reuse pre-built v1.0 create entry if record was freshly constructed with one
  if (!previous && action === 'create' && existingLogs.length > 0 && existingLogs[0].action === 'create') {
    const existingEntry = existingLogs[0];
    const normalizedRecord: InventoryRecord = {
      ...next,
      versionNumber: existingEntry.versionNumber || 1,
      version: existingEntry.version || 'v1.0',
      auditLog: existingLogs
    };
    return { record: normalizedRecord, auditEntry: existingEntry };
  }

  // Avoid creating empty no-op version increments on regular updates with 0 field diffs
  if (previous && action === 'update' && changes.length === 0) {
    const currentVersionNumber = parseVersionNumber(previous);
    const normalizedRecord: InventoryRecord = {
      ...next,
      versionNumber: currentVersionNumber,
      version: previous.version || formatVersionString(currentVersionNumber),
      auditLog: existingLogs
    };
    return { record: normalizedRecord, auditEntry: null };
  }

  const { versionNumber, version } = previous
    ? getNextVersion({ ...previous, auditLog: existingLogs })
    : { versionNumber: parseVersionNumber(next), version: next.version || 'v1.0' };

  const editedBy = resolveAuditEditor(options?.editor, next);
  const summary = clampAuditStr(
    (options?.summary && options.summary.trim()) || buildDefaultSummary(action, changes),
    480
  );

  const auditEntry: AuditLogEntry = {
    id: generateAuditEntryId(versionNumber),
    recordId: next.id,
    versionNumber,
    version,
    action,
    timestamp: nowIso,
    editedBy,
    summary,
    changes
  };

  const mergedLogs = mergeAuditLogs([auditEntry], existingLogs);
  const versionedRecord: InventoryRecord = {
    ...next,
    versionNumber,
    version,
    updatedAt: nowIso,
    auditLog: mergedLogs
  };

  return { record: versionedRecord, auditEntry };
}

export function mergeAuditLogs(...lists: (AuditLogEntry[] | undefined | null)[]): AuditLogEntry[] {
  const map = new Map<string, AuditLogEntry>();
  lists.forEach(list => {
    if (!Array.isArray(list)) return;
    list.forEach(entry => {
      if (entry && entry.id) {
        map.set(entry.id, entry);
      }
    });
  });

  return Array.from(map.values()).sort((a, b) => {
    const vDiff = (b.versionNumber || 0) - (a.versionNumber || 0);
    if (vDiff !== 0) return vDiff;
    const tA = new Date(a.timestamp || 0).getTime();
    const tB = new Date(b.timestamp || 0).getTime();
    return tB - tA;
  });
}

export function applyFieldRevert(
  record: InventoryRecord,
  change: AuditFieldChange
): Partial<InventoryRecord> {
  const rawBefore = change.before === EMPTY_AUDIT_DISPLAY ? '' : change.before;

  if (change.field.startsWith('birimSecilenGorevler.')) {
    const unitKey = change.field.slice('birimSecilenGorevler.'.length);
    const items = rawBefore
      ? rawBefore.split(/\s*•\s*/).map(s => s.trim()).filter(Boolean)
      : [];
    return {
      birimSecilenGorevler: {
        ...(record.birimSecilenGorevler || {}),
        [unitKey]: items
      }
    };
  }

  if (change.field.startsWith('raciValues.')) {
    const raciKey = change.field.slice('raciValues.'.length);
    const validRaci: RACIValue = (['R', 'A', 'C', 'I'].includes(rawBefore) ? rawBefore : '') as RACIValue;
    return {
      raciValues: {
        ...(record.raciValues || {}),
        [raciKey]: validRaci
      }
    };
  }

  if (change.field === 'selectedPositions' || change.field === 'komiteUyeleri' || change.field === 'raciTasks') {
    const items = rawBefore
      ? rawBefore.split(/\s*,\s*/).map(s => s.trim()).filter(Boolean)
      : [];
    return { [change.field]: items } as Partial<InventoryRecord>;
  }

  if (change.field === 'status') {
    const match = rawBefore.match(/\((draft|review|finalized|active)\)/);
    const statusVal = (match ? match[1] : rawBefore) as InventoryRecord['status'];
    if (['draft', 'review', 'finalized', 'active'].includes(statusVal)) {
      return { status: statusVal };
    }
    return { status: 'draft' };
  }

  return { [change.field]: rawBefore } as Partial<InventoryRecord>;
}

export function exportAuditLogCSV(record: InventoryRecord, entries: AuditLogEntry[]): void {
  const headers = [
    'Sürüm',
    'Sürüm No',
    'Tarih / Saat',
    'İşlem Türü',
    'Kullanıcı Adı',
    'Ad Soyad',
    'Rol',
    'Özet',
    'Değişen Alan',
    'Önceki Değer',
    'Yeni Değer'
  ];

  const escapeCsv = (val: string) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const rows: string[] = [headers.map(escapeCsv).join(',')];

  entries.forEach(entry => {
    const formattedDate = new Date(entry.timestamp).toLocaleString('tr-TR');
    if (entry.changes.length === 0) {
      rows.push(
        [
          entry.version,
          String(entry.versionNumber),
          formattedDate,
          entry.action,
          entry.editedBy?.username || '',
          entry.editedBy?.fullName || '',
          entry.editedBy?.role || '',
          entry.summary,
          '-',
          '-',
          '-'
        ].map(escapeCsv).join(',')
      );
    } else {
      entry.changes.forEach(ch => {
        rows.push(
          [
            entry.version,
            String(entry.versionNumber),
            formattedDate,
            entry.action,
            entry.editedBy?.username || '',
            entry.editedBy?.fullName || '',
            entry.editedBy?.role || '',
            entry.summary,
            ch.fieldLabel,
            ch.before,
            ch.after
          ].map(escapeCsv).join(',')
        );
      });
    }
  });

  const csvContent = '\uFEFF' + rows.join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = (record.projectCode || record.id || 'KVKK').replace(/[^a-zA-Z0-9_-]/g, '_');
  a.href = url;
  a.download = `KVKK_Denetim_Izi_${safeName}_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportAuditLogJSON(record: InventoryRecord, entries: AuditLogEntry[]): void {
  const payload = {
    exportDate: new Date().toISOString(),
    type: 'KVKK_RECORD_AUDIT_LOG',
    recordId: record.id,
    recordTitle: record.unvan || record.title,
    projectCode: record.projectCode,
    currentVersion: record.version || 'v1.0',
    currentVersionNumber: parseVersionNumber(record),
    totalEntries: entries.length,
    auditLog: entries
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = (record.projectCode || record.id || 'KVKK').replace(/[^a-zA-Z0-9_-]/g, '_');
  a.href = url;
  a.download = `KVKK_Denetim_Izi_${safeName}_${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
