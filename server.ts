import express from 'express';
import fs from 'fs';
import path from 'path';

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE_PATH = path.join(DATA_DIR, 'kvkk_database.json');

interface ServerUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  companyName: string;
  role: 'admin' | 'officer' | 'auditor';
  password?: string;
  avatarUrl?: string;
  phone?: string;
}

interface ServerAuditFieldChange {
  field: string;
  fieldLabel: string;
  before: string;
  after: string;
}

interface ServerAuditEditor {
  uid?: string;
  username: string;
  fullName: string;
  email?: string;
  role?: string;
}

interface ServerAuditLogEntry {
  id: string;
  recordId: string;
  versionNumber: number;
  version: string;
  action: 'create' | 'update' | 'status_change' | 'restore' | 'import' | 'template';
  timestamp: string;
  editedBy: ServerAuditEditor;
  summary: string;
  changes: ServerAuditFieldChange[];
}

interface ServerInventoryRecord {
  id: string;
  title: string;
  projectCode: string;
  version: string;
  versionNumber?: number;
  createdAt: string;
  updatedAt: string;
  status: 'draft' | 'review' | 'finalized' | 'active';
  companyName?: string;
  ownerUsername?: string;
  ownerUid?: string;
  unvan: string;
  auditLog?: ServerAuditLogEntry[];
  [key: string]: unknown;
}

interface ServerDatabaseSchema {
  version: string;
  updatedAt: string;
  users: ServerUser[];
  records: ServerInventoryRecord[];
  auditLogs: ServerAuditLogEntry[];
}

const DEFAULT_SERVER_USERS: ServerUser[] = [
  {
    id: 'usr_admin_01',
    username: 'ahmet',
    email: 'ahmet@novabilisim.com.tr',
    password: '123',
    fullName: 'Ahmet Yılmaz (DPO)',
    companyName: 'Nova Bilişim ve Yazılım Teknolojileri Anonim Şirketi',
    role: 'admin',
    phone: '0532 111 22 33'
  },
  {
    id: 'usr_medikal_02',
    username: 'zeynep',
    email: 'zeynep@anadolumedikal.com.tr',
    password: '123',
    fullName: 'Dr. Zeynep Kaya',
    companyName: 'Anadolu Sağlık ve Özel Hastane Hizmetleri A.Ş.',
    role: 'admin',
    phone: '0533 444 55 66'
  },
  {
    id: 'usr_uretim_03',
    username: 'mehmet',
    email: 'mehmet@marmaraendustri.com.tr',
    password: '123',
    fullName: 'Mehmet Demir',
    companyName: 'Marmara Endüstriyel Üretim ve Otomotiv San. Tic. A.Ş.',
    role: 'admin',
    phone: '0542 777 88 99'
  }
];

function ensureDatabaseFile(): ServerDatabaseSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE_PATH)) {
    const initialData: ServerDatabaseSchema = {
      version: '2.1',
      updatedAt: new Date().toISOString(),
      users: DEFAULT_SERVER_USERS,
      records: [],
      auditLogs: []
    };
    fs.writeFileSync(DB_FILE_PATH, JSON.stringify(initialData, null, 2), 'utf-8');
    return initialData;
  }
  try {
    const raw = fs.readFileSync(DB_FILE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as ServerDatabaseSchema;
    if (!Array.isArray(parsed.users)) parsed.users = DEFAULT_SERVER_USERS;
    if (!Array.isArray(parsed.records)) parsed.records = [];
    if (!Array.isArray(parsed.auditLogs)) parsed.auditLogs = [];
    return parsed;
  } catch (err) {
    console.error('Error reading server database file, re-initializing:', err);
    const fallback: ServerDatabaseSchema = {
      version: '2.1',
      updatedAt: new Date().toISOString(),
      users: DEFAULT_SERVER_USERS,
      records: [],
      auditLogs: []
    };
    return fallback;
  }
}

function mergeAuditEntryArrays(
  ...lists: (ServerAuditLogEntry[] | undefined)[]
): ServerAuditLogEntry[] {
  const map = new Map<string, ServerAuditLogEntry>();
  lists.forEach(list => {
    if (!Array.isArray(list)) return;
    list.forEach(entry => {
      if (entry && typeof entry.id === 'string' && entry.id.trim()) {
        map.set(entry.id, entry);
      }
    });
  });
  return Array.from(map.values()).sort((a, b) => {
    const vDiff = (Number(b.versionNumber) || 0) - (Number(a.versionNumber) || 0);
    if (vDiff !== 0) return vDiff;
    return new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime();
  });
}

function writeDatabaseFile(data: ServerDatabaseSchema) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  data.updatedAt = new Date().toISOString();
  fs.writeFileSync(DB_FILE_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // Ensure DB exists on startup
  ensureDatabaseFile();

  // ---------------------------------------------------------------------------
  // API 1: Health & Backend Status
  // ---------------------------------------------------------------------------
  app.get('/api/health', (_req, res) => {
    const db = ensureDatabaseFile();
    const companies = new Set<string>();
    db.users.forEach(u => {
      if (u.companyName) companies.add(u.companyName.trim());
    });
    db.records.forEach(r => {
      const comp = String(r.companyName || r.unvan || '').trim();
      if (comp) companies.add(comp);
    });

    res.json({
      status: 'ok',
      engine: 'Express + Cloud Firestore + Persistent JSON Storage',
      totalUsers: db.users.length,
      totalCompanies: companies.size,
      totalRecords: db.records.length,
      totalAuditLogs: db.auditLogs.length,
      updatedAt: db.updatedAt
    });
  });

  // ---------------------------------------------------------------------------
  // API 2: Workspaces (People & Companies) Management
  // ---------------------------------------------------------------------------
  app.get('/api/workspaces', (_req, res) => {
    const db = ensureDatabaseFile();
    const safeUsers = db.users.map(({ password: _p, ...rest }) => rest);

    const companyStats: Record<
      string,
      { companyName: string; recordCount: number; users: string[]; lastUpdated: string }
    > = {};

    db.users.forEach(u => {
      const comp = (u.companyName || 'Genel Çalışma Alanı').trim();
      if (!companyStats[comp]) {
        companyStats[comp] = {
          companyName: comp,
          recordCount: 0,
          users: [],
          lastUpdated: db.updatedAt
        };
      }
      if (!companyStats[comp].users.includes(u.fullName || u.username)) {
        companyStats[comp].users.push(u.fullName || u.username);
      }
    });

    db.records.forEach(r => {
      const comp = String(r.companyName || r.unvan || 'Genel Çalışma Alanı').trim();
      if (!companyStats[comp]) {
        companyStats[comp] = {
          companyName: comp,
          recordCount: 0,
          users: r.ownerUsername ? [String(r.ownerUsername)] : [],
          lastUpdated: String(r.updatedAt || r.createdAt || db.updatedAt)
        };
      }
      companyStats[comp].recordCount += 1;
      if (r.updatedAt && String(r.updatedAt) > companyStats[comp].lastUpdated) {
        companyStats[comp].lastUpdated = String(r.updatedAt);
      }
    });

    res.json({
      users: safeUsers,
      workspaces: Object.values(companyStats)
    });
  });

  // Create or register a new person / company workspace
  app.post('/api/workspaces', (req, res) => {
    const { fullName, username, email, password, companyName, role, phone, id } = req.body;
    if (!companyName || !String(companyName).trim()) {
      res.status(400).json({ error: 'Şirket veya çalışma alanı adı zorunludur.' });
      return;
    }

    const db = ensureDatabaseFile();
    const cleanUsername = String(username || fullName || 'yetkili').trim().toLowerCase();
    const cleanCompany = String(companyName).trim();

    let existingUser = db.users.find(
      u =>
        u.username.toLowerCase() === cleanUsername &&
        u.companyName.toLowerCase() === cleanCompany.toLowerCase()
    );

    if (!existingUser) {
      const newUser: ServerUser = {
        id: id || `usr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        username: cleanUsername,
        email: String(email || `${cleanUsername}@sirket.com`).trim(),
        fullName: String(fullName || cleanUsername).trim(),
        companyName: cleanCompany,
        role: role || 'admin',
        password: password || '123456',
        phone: phone || ''
      };
      db.users.push(newUser);
      writeDatabaseFile(db);
      existingUser = newUser;
    }

    const { password: _p, ...safeUser } = existingUser;
    res.json({ success: true, user: safeUser });
  });

  // Authenticate a person / company workspace
  app.post('/api/auth/login', (req, res) => {
    const { usernameOrEmail, password, targetCompanyName } = req.body;
    const db = ensureDatabaseFile();
    const input = String(usernameOrEmail || '').trim().toLowerCase();
    const targetComp = String(targetCompanyName || '').trim().toLowerCase();

    const user = db.users.find(
      u => u.username.toLowerCase() === input || u.email.toLowerCase() === input
    );

    if (!user) {
      res.status(404).json({ success: false, error: 'Kullanıcı bulunamadı.' });
      return;
    }

    if (user.password && password && user.password !== password) {
      res.status(401).json({ success: false, error: 'Girilen şifre hatalı.' });
      return;
    }

    const userComp = user.companyName.trim().toLowerCase();
    if (
      targetComp &&
      userComp !== targetComp &&
      !userComp.includes(targetComp) &&
      !targetComp.includes(userComp)
    ) {
      res.status(403).json({
        success: false,
        error: `Yetkisiz Şirket Erişimi: "${user.fullName}" yalnızca "${user.companyName}" alanına erişebilir.`
      });
      return;
    }

    const { password: _p, ...safeUser } = user;
    res.json({ success: true, user: safeUser });
  });

  // ---------------------------------------------------------------------------
  // API 3: Inventory Form Records CRUD
  // ---------------------------------------------------------------------------
  app.get('/api/records', (req, res) => {
    const db = ensureDatabaseFile();
    const companyFilter =
      typeof req.query.company === 'string' ? req.query.company.trim().toLowerCase() : '';
    const ownerFilter =
      typeof req.query.owner === 'string' ? req.query.owner.trim().toLowerCase() : '';

    let results = db.records;
    if (companyFilter) {
      results = results.filter(r => {
        const comp = String(r.companyName || r.unvan || '').trim().toLowerCase();
        return comp.includes(companyFilter) || companyFilter.includes(comp);
      });
    }
    if (ownerFilter) {
      results = results.filter(
        r => String(r.ownerUsername || '').toLowerCase() === ownerFilter
      );
    }

    res.json({ records: results, total: results.length });
  });

  app.post('/api/records', (req, res) => {
    const record = req.body as ServerInventoryRecord;
    if (!record || !record.id) {
      res.status(400).json({ error: 'Geçersiz kayıt verisi.' });
      return;
    }

    const db = ensureDatabaseFile();
    const idx = db.records.findIndex(r => r.id === record.id);
    const existingRecord = idx >= 0 ? db.records[idx] : null;
    const mergedRecordAudit = mergeAuditEntryArrays(
      existingRecord?.auditLog,
      record.auditLog,
      db.auditLogs.filter(a => a.recordId === record.id)
    );

    const updatedRecord: ServerInventoryRecord = {
      ...record,
      title: record.unvan ? String(record.unvan) : String(record.title || 'İsimsiz Envanter Kaydı'),
      versionNumber:
        typeof record.versionNumber === 'number' && record.versionNumber >= 1
          ? Math.floor(record.versionNumber)
          : Math.max(1, mergedRecordAudit[0]?.versionNumber || 1),
      auditLog: mergedRecordAudit,
      updatedAt: record.updatedAt || new Date().toISOString()
    };

    if (idx >= 0) {
      db.records[idx] = updatedRecord;
    } else {
      db.records.unshift(updatedRecord);
    }

    if (mergedRecordAudit.length > 0) {
      db.auditLogs = mergeAuditEntryArrays(db.auditLogs, mergedRecordAudit);
    }

    writeDatabaseFile(db);
    res.json({ success: true, record: updatedRecord });
  });

  app.delete('/api/records/:id', (req, res) => {
    const { id } = req.params;
    const db = ensureDatabaseFile();
    const initialLen = db.records.length;
    db.records = db.records.filter(r => r.id !== id);
    writeDatabaseFile(db);
    res.json({ success: db.records.length < initialLen });
  });

  // Bulk Import / Sync endpoint
  app.post('/api/records/bulk', (req, res) => {
    const { records } = req.body;
    if (!Array.isArray(records)) {
      res.status(400).json({ error: 'Kayıt dizisi gerekli.' });
      return;
    }

    const db = ensureDatabaseFile();
    const map = new Map<string, ServerInventoryRecord>(db.records.map(r => [r.id, r]));
    const collectedAudit: ServerAuditLogEntry[] = [];

    records.forEach((rec: ServerInventoryRecord) => {
      if (rec && rec.id) {
        const prev = map.get(rec.id);
        const mergedLog = mergeAuditEntryArrays(prev?.auditLog, rec.auditLog);
        map.set(rec.id, { ...rec, auditLog: mergedLog });
        if (mergedLog.length > 0) {
          collectedAudit.push(...mergedLog);
        }
      }
    });

    db.records = Array.from(map.values());
    if (collectedAudit.length > 0) {
      db.auditLogs = mergeAuditEntryArrays(db.auditLogs, collectedAudit);
    }
    writeDatabaseFile(db);
    res.json({ success: true, count: records.length, total: db.records.length });
  });

  // ---------------------------------------------------------------------------
  // API 4: Versioned Audit Log Endpoints (Append-Only Trail)
  // ---------------------------------------------------------------------------
  app.get('/api/audit-logs', (req, res) => {
    const db = ensureDatabaseFile();
    const recordIdFilter = typeof req.query.recordId === 'string' ? req.query.recordId.trim() : '';

    let allLogs = mergeAuditEntryArrays(
      db.auditLogs,
      ...db.records.map(r => r.auditLog)
    );

    if (recordIdFilter) {
      allLogs = allLogs.filter(entry => entry.recordId === recordIdFilter);
    }

    res.json({ auditLogs: allLogs, total: allLogs.length });
  });

  app.get('/api/records/:id/audit-logs', (req, res) => {
    const { id } = req.params;
    const db = ensureDatabaseFile();
    const record = db.records.find(r => r.id === id);
    const merged = mergeAuditEntryArrays(
      record?.auditLog,
      db.auditLogs.filter(entry => entry.recordId === id)
    );
    res.json({ recordId: id, auditLogs: merged, total: merged.length });
  });

  app.post('/api/records/:id/audit-logs', (req, res) => {
    const { id } = req.params;
    const entry = req.body as ServerAuditLogEntry;
    if (
      !entry ||
      typeof entry.id !== 'string' ||
      !entry.id.trim() ||
      typeof entry.versionNumber !== 'number' ||
      !Array.isArray(entry.changes)
    ) {
      res.status(400).json({ error: 'Geçersiz denetim izi kaydı.' });
      return;
    }

    const db = ensureDatabaseFile();
    const normalizedEntry: ServerAuditLogEntry = {
      id: entry.id.trim().slice(0, 128),
      recordId: id,
      versionNumber: Math.max(1, Math.floor(entry.versionNumber)),
      version: String(entry.version || `v1.${Math.max(0, Math.floor(entry.versionNumber) - 1)}`).slice(0, 30),
      action: ['create', 'update', 'status_change', 'restore', 'import', 'template'].includes(entry.action)
        ? entry.action
        : 'update',
      timestamp: entry.timestamp || new Date().toISOString(),
      editedBy: {
        uid: String(entry.editedBy?.uid || '').slice(0, 128),
        username: String(entry.editedBy?.username || 'sistem').slice(0, 150),
        fullName: String(entry.editedBy?.fullName || entry.editedBy?.username || 'Sistem').slice(0, 150),
        email: String(entry.editedBy?.email || '').slice(0, 300),
        role: String(entry.editedBy?.role || 'officer').slice(0, 50)
      },
      summary: String(entry.summary || 'Kayıt güncellendi.').slice(0, 500),
      changes: entry.changes.slice(0, 60).map(c => ({
        field: String(c.field || '').slice(0, 200),
        fieldLabel: String(c.fieldLabel || c.field || '').slice(0, 300),
        before: String(c.before ?? '').slice(0, 4000),
        after: String(c.after ?? '').slice(0, 4000)
      }))
    };

    db.auditLogs = mergeAuditEntryArrays([normalizedEntry], db.auditLogs);

    const recIdx = db.records.findIndex(r => r.id === id);
    if (recIdx >= 0) {
      db.records[recIdx].auditLog = mergeAuditEntryArrays([normalizedEntry], db.records[recIdx].auditLog);
      db.records[recIdx].versionNumber = Math.max(
        Number(db.records[recIdx].versionNumber) || 1,
        normalizedEntry.versionNumber
      );
      db.records[recIdx].version = normalizedEntry.version;
    }

    writeDatabaseFile(db);
    res.json({ success: true, entry: normalizedEntry });
  });

  // Download single record or full database directly from backend as local file attachment
  app.get('/api/records/:id/download', (req, res) => {
    const { id } = req.params;
    const db = ensureDatabaseFile();
    const record = db.records.find(r => r.id === id);
    if (!record) {
      res.status(404).json({ error: 'Kayıt bulunamadı.' });
      return;
    }
    const safeName = String(record.unvan || record.title || 'Kayit').replace(/[^a-zA-Z0-9_-]/g, '_');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="KVKK_Form_${safeName}_${record.projectCode || id}.json"`
    );
    res.send(JSON.stringify(record, null, 2));
  });

  // Vite middleware for development or static serving for production
  const distPath = path.join(process.cwd(), 'dist');
  const isDev =
    process.env.npm_lifecycle_event === 'dev' ||
    process.env.NODE_ENV === 'development' ||
    !fs.existsSync(path.join(distPath, 'index.html'));

  if (isDev && process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KVKK Backend & Database Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
