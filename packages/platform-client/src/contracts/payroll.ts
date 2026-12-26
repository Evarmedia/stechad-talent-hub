// A payroll wallet application, as the organization and STECHAD's reviewers both see it (backend docs/payroll.md, slice 3).
export type WalletCompany = { legal_name: string | null; rc_number: string | null; tin: string | null; address: string | null; expected_payroll_minor: number | null };
// BVN and NIN never come back from the server: only whether one is stored, and its last four digits.
export type StoredNumber = { set: boolean; last4: string | null };
export type WalletDirector = { first_name: string | null; last_name: string | null; phone: string | null; email: string | null; date_of_birth: string | null; bvn: StoredNumber; nin: StoredNumber; consent: boolean };
export type WithdrawalAccount = { bank_code: string; bank_name: string; account_number: string; account_name: string };
export type DocumentKind = 'cac_certificate' | 'proof_of_address' | 'director_id';
export type WalletDocument = { id: string; kind: DocumentKind; type: string; size_bytes: number; uploaded_at: string };

export const documentNames: Record<DocumentKind, string> = { cac_certificate: 'CAC certificate', proof_of_address: 'Proof of address', director_id: "Director's ID" };
const typeNames: Record<string, string> = { 'application/pdf': 'PDF', 'image/jpeg': 'JPG', 'image/png': 'PNG' };
export const fileSize = (bytes: number) => bytes < 1048576 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1048576).toFixed(1)} MB`;
export const documentFacts = ({ type, size_bytes }: Pick<WalletDocument, 'type' | 'size_bytes'>) => `${typeNames[type] || type}, ${fileSize(size_bytes)}`;
// A date without a time ("1985-01-31") is that day everywhere, not midnight in London.
export const longDate = (value: string) => new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
