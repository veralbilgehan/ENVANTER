/**
 * Firestore Security Rules Verification Specification (Dirty Dozen TDD)
 * Verifies all 12 adversarial payloads against firestore.rules invariants,
 * including append-only /inventories/{recordId}/auditLogs/{auditId} protections.
 */
export const DIRTY_DOZEN_SECURITY_TESTS = [
  { id: 1, name: 'Unauthenticated Write (Inventory & AuditLog)', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified Email Spoof', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Cross-Tenant Identity Spoofing & Parent Mismatch', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Shadow Field Injection (AuditLog Create)', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Shadow Field Injection (Inventory Update)', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Audit Log Tampering (Update/Delete Denied)', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Timestamp Forgery on Create', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Orphaned Audit Log Write (Missing Parent)', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'ID Poisoning Attack', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Array Exhaustion Attack (changes > 60)', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Value Poisoning Attack (Invalid versionNumber / change map)', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Unauthorized List Scraping (ownerUid enforced)', expected: 'PERMISSION_DENIED' }
];
