import apiService from "@stechad/platform-client/apiService";
import type { PageRole, PageSection, PublicPage, SectionType } from "../api";
import { SAFE_LINK, isHex, literalDoc, markdownDoc, paragraphsOf, plainText, type BrandColor, type Color, type Doc, type Inline, type Paragraph, type ThemeColor } from "../richDoc";
import type { Styles } from "../sectionStyles";
import type { BrandEntry, PageStyle, ThemeKey } from "../themes";

// The draft as the server stores it: images are media file ids, and every section says whether it is shown.
export type DraftItem = { title: string; title_rich?: Doc; text: string; text_rich?: Doc };
export type DraftSection = Styles & { id: string; type: SectionType; enabled: boolean; title: string; title_rich?: Doc; body?: string; body_rich?: Doc; items?: DraftItem[]; image_file_id?: string | null; image_side?: "left" | "right" };
export type Draft = { theme: ThemeKey; accent: string; palette?: BrandEntry[]; page_style?: PageStyle; logo_file_id: string | null; sections: DraftSection[] };
export type Version = { version_id: string; published_at: string; published_by: string | null };
export type EditorState = {
  organization: { organization_id: string; name: string; slug: string };
  draft: Draft; revision: number; published: boolean; published_at: string | null; has_unpublished_changes: boolean;
  settings: { approval_required: boolean; hide_from_search: boolean }; versions: Version[];
};
export type MediaFile = { file_id: string; url: string; created_at: string };

export const SECTION_LABELS: Record<SectionType, string> = { hero: "Hero", about: "About us", why: "Why work with us", roles: "Open roles", how: "How it works", faq: "Questions", text_image: "Text and image", signup: "Sign-up" };
export const COLOR_NAMES: Record<ThemeColor, string> = { accent: "Accent", on_accent: "On accent", ink: "Text", muted: "Quiet text", bg: "Page", surface: "Surface", line: "Lines" };
export const brandRef = ({ id }: BrandEntry): BrandColor => `brand:${id}`;
export const isThemeColor = (color: Color): color is ThemeColor => typeof COLOR_NAMES[color as ThemeColor] === "string";
export const colorName = (color: Color, palette: BrandEntry[] = []) => (isThemeColor(color) ? COLOR_NAMES[color] : palette.find((entry) => brandRef(entry) === color)?.name ?? color);
// Hero and sign-up appear exactly once; the rest can be added, repeated and removed.
export const ADDABLE: SectionType[] = ["about", "why", "roles", "how", "faq", "text_image"];
export const LIMITS = { palette: 8, brandName: 40, sections: 30, title: 200, body: 5000, items: 12, itemTitle: 120, itemText: 600 };
export const itemNoun = (type: SectionType) => (type === "faq" ? "question" : type === "how" ? "step" : "reason");

// One text of the draft, named by its key on the page (see textKey). Text not edited since rich text arrived is
// converted on reading only, so opening it changes nothing: bodies from Markdown, the rest exactly as written.
export function readText(draft: Draft, key: string): { doc: Doc; title: boolean; limit: number; label: string } | null {
  const [sectionId, ...rest] = key.split("."), field = rest.pop(), section = draft.sections.find((row) => row.id === sectionId);
  if (!section) return null;
  if (!rest.length) return field === "title" ? { doc: section.title_rich ?? literalDoc(section.title), title: true, limit: LIMITS.title, label: "Heading" }
    : { doc: section.body_rich ?? markdownDoc(section.body), title: false, limit: LIMITS.body, label: "Text" };
  const index = Number(rest[0]), item = section.items?.[index], name = `${itemNoun(section.type)} ${index + 1}`;
  if (!item) return null;
  return field === "title" ? { doc: item.title_rich ?? literalDoc(item.title), title: true, limit: LIMITS.itemTitle, label: `${name} title` }
    : { doc: item.text_rich ?? literalDoc(item.text), title: false, limit: LIMITS.itemText, label: `${name} text` };
}
export const mapParagraphs = (doc: Doc, change: (block: Paragraph) => Paragraph): Doc => ({ ...doc, content: doc.content.map((block) => (block.type === "paragraph" ? change(block)
  : { ...block, content: block.content.map((item) => ({ ...item, content: item.content.map(change) })) })) });
// Text pasted from another page can name a brand colour this one doesn't have; the server refuses those.
function withKnownColors(doc: Doc, palette: BrandEntry[] = []): Doc {
  const known = (mark: NonNullable<Extract<Inline, { type: "text" }>["marks"]>[number]) => !(mark.type === "color" || mark.type === "highlight") || isHex(mark.attrs.color) || isThemeColor(mark.attrs.color) || palette.some((entry) => brandRef(entry) === mark.attrs.color);
  if (paragraphsOf(doc).every((block) => block.content?.every((node) => node.type !== "text" || !node.marks || node.marks.every(known)) ?? true)) return doc;
  return mapParagraphs(doc, (block) => ({ ...block, content: block.content?.map(({ ...node }) => { if (node.type === "text" && node.marks) { const marks = node.marks.filter(known); if (marks.length) node.marks = marks; else delete node.marks; } return node; }) }));
}
// Stores the rich text and the plain text the server will derive from it, so names update while typing.
export function writeText(draft: Draft, key: string, typed: Doc): Draft {
  const doc = withKnownColors(typed, draft.palette);
  const [sectionId, ...rest] = key.split("."), field = rest.pop() as "title" | "body" | "text";
  const value = { [field]: field === "title" ? plainText(doc).trim() : plainText(doc), [`${field}_rich`]: doc };
  return { ...draft, sections: draft.sections.map((section) => (section.id !== sectionId ? section
    : rest.length ? { ...section, items: section.items?.map((item, index) => (index === Number(rest[0]) ? { ...item, ...value } : item)) } : { ...section, ...value })) };
}
// What people type for a link, completed: "example.com" and "me@example.com" work too.
export function linkFrom(typed: string): string | null {
  const text = typed.trim();
  const href = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : /^[^\s@/]+@[^\s@]+\.[^\s@]+$/.test(text) ? `mailto:${text}` : /^[^\s/]+\.[^\s]+$/.test(text) ? `https://${text}` : text;
  return SAFE_LINK.test(href) ? href : null;
}

export const sectionId = (type: SectionType) => `${type.replace("_", "-")}-${Math.random().toString(36).slice(2, 8)}`;
export function newSection(type: SectionType): DraftSection {
  const id = sectionId(type);
  const item = (title: string) => [{ title, text: "" }];
  switch (type) {
    case "why": return { id, type, enabled: true, title: "Why work with us", items: item("A reason to join") };
    case "how": return { id, type, enabled: true, title: "How it works", items: item("First step") };
    case "faq": return { id, type, enabled: true, title: "Questions", items: item("A question people ask") };
    case "text_image": return { id, type, enabled: true, title: "A heading", body: "", image_file_id: null, image_side: "right" };
    case "roles": return { id, type, enabled: true, title: "Open roles" };
    default: return { id, type, enabled: true, title: "About us", body: "" };
  }
}
export const move = <T,>(list: T[], from: number, to: number) => { if (to < 0 || to >= list.length) return list; const next = [...list]; const [row] = next.splice(from, 1); next.splice(to, 0, row); return next; };

// What the preview draws: the draft with image ids, at any depth, turned into the library's addresses.
const FILE_KEYS: Record<string, string> = { logo_file_id: "logo_url", image_file_id: "image_url" };
function withImageUrls(value: unknown, media: MediaFile[]): unknown {
  if (Array.isArray(value)) return value.map((entry) => withImageUrls(entry, media));
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([key, child]) => (key in FILE_KEYS ? [FILE_KEYS[key], imageUrl(media, child)] : [key, withImageUrls(child, media)])));
}
export const imageUrl = (media: MediaFile[], id?: string | null) => media.find((file) => file.file_id === id)?.url ?? null;
export const drawnSection = ({ enabled: _enabled, ...section }: DraftSection, media: MediaFile[]) => withImageUrls(section, media) as PageSection;
export function toPreview(state: EditorState, draft: Draft, media: MediaFile[], roles: PageRole[]): PublicPage {
  return {
    organization: { name: state.organization.name, slug: state.organization.slug }, roles, hide_from_search: state.settings.hide_from_search, published_at: state.published_at || "",
    content: { theme: draft.theme, accent: draft.accent, palette: draft.palette, page_style: draft.page_style, logo_url: imageUrl(media, draft.logo_file_id), sections: draft.sections.filter((section) => section.enabled).map((section) => drawnSection(section, media)) },
  };
}
// Mirrors the server's checks so most mistakes show beside the field before saving.
export function draftProblem(draft: Draft): string {
  for (const [index, section] of draft.sections.entries()) {
    const name = `${SECTION_LABELS[section.type]} (section ${index + 1})`;
    if (!section.title.trim()) return `${name} needs a heading`;
    if (section.items && !section.items.length) return `${name} needs at least one item`;
    if (section.items?.some((item) => !item.title.trim())) return `Every item in ${name} needs a title`;
  }
  if (draft.palette?.some(({ name }) => !name.trim())) return "Every brand colour needs a name";
  if (!/^#[0-9a-f]{6}$/i.test(draft.accent)) return "The accent colour must look like #2563eb";
  return "";
}

const base = (organizationId: string) => `organizations/${organizationId}/talent-page`;
export const pageApi = {
  load: async (org: string): Promise<EditorState> => (await apiService.get(base(org))).data,
  save: async (org: string, content: Draft, revision: number): Promise<EditorState> => (await apiService.put(base(org), "draft", { content, revision })).data,
  publish: async (org: string, revision: number): Promise<EditorState> => (await apiService.post(`${base(org)}/publish`, { revision })).data,
  unpublish: async (org: string): Promise<EditorState> => (await apiService.post(`${base(org)}/unpublish`, {})).data,
  restore: async (org: string, versionId: string): Promise<EditorState> => (await apiService.post(`${base(org)}/versions/${versionId}/restore`, {})).data,
  settings: async (org: string, values: Partial<{ approval_required: boolean; hide_from_search: boolean; slug: string }>): Promise<EditorState> => (await apiService.patch(base(org), "settings", values)).data,
  media: async (org: string): Promise<MediaFile[]> => (await apiService.get(`${base(org)}/media`)).data.files,
  upload: async (org: string, file: File): Promise<MediaFile> => { const form = new FormData(); form.append("file", file); return (await apiService.post(`${base(org)}/media`, form, true)).data.file; },
  removeMedia: async (org: string, fileId: string) => { await apiService.delete(`${base(org)}/media`, fileId); },
};

// Talent pool sign-ups, decided by the same people who edit the page.
export type SignupStatus = "pending" | "approved" | "declined";
export type SignupCounts = Record<SignupStatus, number> & { joined_last_30_days: number };
export type Signup = {
  talent_id: string; status: SignupStatus; name: string | null; email: string | null; skill: string | null; city: string | null; country: string | null;
  has_cv: boolean; joined_via: "talent_page" | "invitation" | "legacy"; joined_at: string; decided_at: string | null; decided_by: string | null;
  interested_job: { job_id: string; title: string } | null;
  // Pending sign-ups only: other talents of the organization that may be the same person.
  duplicates?: PossibleDuplicate[];
};
export type DuplicateReason = "phone" | "name_birthday";
export type PossibleDuplicate = { talent_id: string; name: string | null; email: string | null; status: SignupStatus; reasons: DuplicateReason[] };
export type SignupPage = { status: SignupStatus; counts: SignupCounts; signups: Signup[]; next_offset: number | null };
export const signupApi = {
  list: async (org: string, status: SignupStatus, offset = 0): Promise<SignupPage> => (await apiService.get(`${base(org)}/sign-ups`, { status, offset })).data,
  cv: async (org: string, talentId: string): Promise<string> => (await apiService.get(`${base(org)}/sign-ups/${talentId}/cv`)).data.url,
  decide: async (org: string, talentId: string, decision: "approve" | "decline"): Promise<{ signup: Signup; counts: SignupCounts }> => (await apiService.post(`${base(org)}/sign-ups/${talentId}/decision`, { decision })).data,
  dismissDuplicate: async (org: string, talentId: string, otherTalentId: string): Promise<void> => { await apiService.post(`${base(org)}/sign-ups/${talentId}/duplicates/${otherTalentId}/dismiss`, {}); },
};

// Email invites to the talent pool: up to 20 addresses at a time and 100 emails a day, resends included.
export type InviteStatus = "pending" | "accepted" | "revoked" | "expired";
export type Invite = { invite_id: string; email: string; status: InviteStatus; sent_at: string; send_count: number; expires_at: string; responded_at: string | null; invited_by: string | null };
export type InviteLimits = { per_send: number; per_day: number; sent_today: number; left_today: number };
export type InviteOutcome = "sent" | "duplicate" | "invalid" | "already_invited" | "already_in_pool" | "already_member" | "declined";
export const inviteApi = {
  list: async (org: string, offset = 0): Promise<{ invites: Invite[]; next_offset: number | null; limits: InviteLimits }> => (await apiService.get(`${base(org)}/invites`, { offset })).data,
  send: async (org: string, emails: string[]): Promise<{ results: { email: string; outcome: InviteOutcome }[]; limits: InviteLimits }> => (await apiService.post(`${base(org)}/invites`, { emails })).data,
  resend: async (org: string, inviteId: string): Promise<{ invite: Invite; limits: InviteLimits }> => (await apiService.post(`${base(org)}/invites/${inviteId}/resend`, {})).data,
  revoke: async (org: string, inviteId: string): Promise<{ invite: Invite }> => (await apiService.post(`${base(org)}/invites/${inviteId}/revoke`, {})).data,
};
// Addresses typed or pasted in any mix of commas, semicolons, spaces and new lines.
export const splitEmails = (text: string) => text.split(/[\s,;]+/).map((part) => part.trim()).filter(Boolean);
