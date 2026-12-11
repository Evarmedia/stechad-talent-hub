// Errors that mean the operator's platform authority changed: the app re-reads identity instead of showing an error.
const codes = new Set(['MFA_SETUP_REQUIRED', 'MFA_REQUIRED', 'MFA_EXPIRED', 'SESSION_UPGRADE_REQUIRED', 'PLATFORM_ACCESS_DENIED', 'EMAIL_VERIFICATION_REQUIRED']);
export const isAuthorizationChange = (cause: unknown) => codes.has((cause as { code?: string } | null)?.code || '');
