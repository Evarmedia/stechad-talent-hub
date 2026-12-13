import { marketingOrigin } from './hosts';

// Must match the backend's services/terms.js and the marketing site's content/legal.ts.
// Sign-up sends this with accept_terms; the server refuses any other version.
export const TERMS_VERSION = 1;
export const termsUrl = () => `${marketingOrigin()}/terms`;
export const privacyUrl = () => `${marketingOrigin()}/privacy`;
// What a sign-up request carries once the person has ticked the agreement.
export const termsAcceptance = () => ({ accept_terms: true as const, terms_version: TERMS_VERSION });
export const TERMS_REQUIRED = "Tick the box to agree to the Terms and Conditions and Privacy Policy.";
