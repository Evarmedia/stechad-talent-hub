import apiService from "@stechad/platform-client/apiService";
import { elementsOf, type PageItem, type PageRole, type PageSection, type PublicPage, type SectionType } from "../api";
// Types only: other pages of the app load this file, and don't need what draws a section.
import type { BlankColumn, BlankElement, BlankRow } from "../blank";
import { SAFE_LINK, isHex, literalDoc, markdownDoc, paragraphsOf, plainText, type BrandColor, type Color, type Doc, type Inline, type Paragraph, type ThemeColor } from "../richDoc";
import type { Styles } from "../sectionStyles";
import type { BrandEntry, PageStyle, ThemeKey } from "../themes";
import { videoPlayer } from "../video";

// The draft as the server stores it: images are media file ids, and every section says whether it is shown.
export type DraftItem = Omit<PageItem, "image_url"> & { image_file_id?: string | null };
export type DraftSection = Styles & { id: string; type: SectionType; enabled: boolean; title?: string; title_rich?: Doc; body?: string; body_rich?: Doc; items?: DraftItem[]; image_file_id?: string | null; image_side?: "left" | "right"; video_url?: string; name?: string; rows?: BlankRow[] };
export type Draft = { theme: ThemeKey; accent: string; palette?: BrandEntry[]; page_style?: PageStyle; logo_file_id: string | null; sections: DraftSection[] };
export type Version = { version_id: string; published_at: string; published_by: string | null };
export type EditorState = {
  organization: { organization_id: string; name: string; slug: string };
  draft: Draft; revision: number; published: boolean; published_at: string | null; has_unpublished_changes: boolean;
  settings: { approval_required: boolean; hide_from_search: boolean }; versions: Version[];
};
export type MediaFile = { file_id: string; url: string; created_at: string };

export const SECTION_LABELS: Record<SectionType, string> = { hero: "Hero", about: "About us", why: "Why work with us", roles: "Open roles", how: "How it works", faq: "Questions", text_image: "Text and image", signup: "Sign-up", stats: "Stats", testimonials: "Testimonials", logos: "Logos", gallery: "Gallery", video: "Video", cta: "Call to action", blank: "Blank section" };
// What the editor calls a section: its heading, or the name someone gave a blank one.
export const sectionName = ({ type, title, name }: Pick<DraftSection, "type" | "title" | "name">) => (type === "blank" ? name : title) || SECTION_LABELS[type];
export const COLOR_NAMES: Record<ThemeColor, string> = { accent: "Accent", on_accent: "On accent", ink: "Text", muted: "Quiet text", bg: "Page", surface: "Surface", line: "Lines" };
export const brandRef = ({ id }: BrandEntry): BrandColor => `brand:${id}`;
export const isThemeColor = (color: Color): color is ThemeColor => typeof COLOR_NAMES[color as ThemeColor] === "string";
export const colorName = (color: Color, palette: BrandEntry[] = []) => (isThemeColor(color) ? COLOR_NAMES[color] : palette.find((entry) => brandRef(entry) === color)?.name ?? color);
// Hero and sign-up appear exactly once; the rest can be added, repeated and removed.
export const ADDABLE = ["about", "why", "stats", "testimonials", "logos", "gallery", "text_image", "video", "how", "faq", "roles", "cta", "blank"] as const satisfies SectionType[];
export const LIMITS = { palette: 8, brandName: 40, sections: 30, title: 200, body: 5000, items: 12, itemTitle: 120, itemText: 600, role: 120, rows: 6, elements: 40, elementText: 2000, name: 60, label: 60, videoTitle: 120, link: 5000 };
// What a section's items are called, and their texts. Some sections can be saved before they have any.
type ItemWords = { noun: string; title: string; text?: string; none?: boolean };
const ITEMS: Partial<Record<SectionType, ItemWords>> = {
  why: { noun: "reason", title: "title", text: "text" }, how: { noun: "step", title: "title", text: "text" }, faq: { noun: "question", title: "title", text: "text" },
  stats: { noun: "stat", title: "figure", text: "label", none: true }, testimonials: { noun: "testimonial", title: "name", text: "quote", none: true },
  logos: { noun: "logo", title: "company name", none: true }, gallery: { noun: "picture", title: "description", none: true },
};
export const itemWords = (type: SectionType) => ITEMS[type] ?? ITEMS.why!;
export const itemNoun = (type: SectionType) => itemWords(type).noun;

// One text of the draft, named by its key on the page (see textKey). Text not edited since rich text arrived is
// converted on reading only, so opening it changes nothing: bodies from Markdown, the rest exactly as written.
export function readText(draft: Draft, key: string): { doc: Doc; title: boolean; limit: number; label: string; hint: string } | null {
  const [sectionId, ...rest] = key.split("."), field = rest.pop(), section = draft.sections.find((row) => row.id === sectionId);
  if (!section) return null;
  if (section.type === "blank") {
    const element = elementsOf(section.rows).find(({ id }) => id === rest[0]);
    if (element?.type === "heading") return { doc: element.title_rich ?? literalDoc(element.title), title: true, limit: LIMITS.title, label: "Heading", hint: element.level === "small" ? "Add a small heading" : "Add a heading" };
    // A button's wording is a plain field; its place on the page only asks for it.
    if (element?.type === "button") return { doc: literalDoc(element.label), title: true, limit: LIMITS.label, label: "Wording", hint: "Button wording" };
    return element?.type === "text" ? { doc: element.text_rich ?? markdownDoc(element.text), title: false, limit: LIMITS.elementText, label: "Text", hint: "Add text" } : null;
  }
  if (!rest.length) return field === "title" ? { doc: section.title_rich ?? literalDoc(section.title), title: true, limit: LIMITS.title, label: "Heading", hint: "Add a heading" }
    : { doc: section.body_rich ?? markdownDoc(section.body), title: false, limit: LIMITS.body, label: "Text", hint: "Add text" };
  const index = Number(rest[0]), item = section.items?.[index], words = itemWords(section.type), name = `${words.noun} ${index + 1}`;
  if (!item) return null;
  return field === "title" ? { doc: item.title_rich ?? literalDoc(item.title), title: true, limit: LIMITS.itemTitle, label: `${name} ${words.title}`, hint: words.title === "title" ? "Add a heading" : `Add a ${words.title}` }
    : { doc: item.text_rich ?? literalDoc(item.text), title: false, limit: LIMITS.itemText, label: `${name} ${words.text}`, hint: words.text === "text" ? "Add text" : `Add a ${words.text}` };
}
export const mapParagraphs = (doc: Doc, change: (block: Paragraph) => Paragraph): Doc => ({ ...doc, content: doc.content.map((block) => (block.type === "paragraph" ? change(block)
  : { ...block, content: block.content.map((item) => ({ ...item, content: item.content.map(change) })) })) });
// Changes the columns or elements of a blank section. What isn't changed stays the same object.
export const mapColumns = (rows: BlankRow[], change: (column: BlankColumn) => BlankColumn): BlankRow[] => rows.map((row) => { const columns = row.columns.map(change); return columns.some((column, index) => column !== row.columns[index]) ? { ...row, columns } : row; });
export const mapElements = (rows: BlankRow[], change: (element: BlankElement) => BlankElement) => mapColumns(rows, (column) => { const elements = column.elements.map(change); return elements.some((element, index) => element !== column.elements[index]) ? { ...column, elements } : column; });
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
    : section.rows ? { ...section, rows: mapElements(section.rows, (element) => (element.id === rest[0] ? { ...element, ...value } : element)) }
    : rest.length ? { ...section, items: section.items?.map((item, index) => (index === Number(rest[0]) ? { ...item, ...value } : item)) } : { ...section, ...value })) };
}
// What people type for a link, completed: "example.com" and "me@example.com" work too.
export function linkFrom(typed: string): string | null {
  const text = typed.trim();
  const href = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : /^[^\s@/]+@[^\s@]+\.[^\s@]+$/.test(text) ? `mailto:${text}` : /^[^\s/]+\.[^\s]+$/.test(text) ? `https://${text}` : text;
  return SAFE_LINK.test(href) ? href : null;
}
// "acme.example" becomes a whole address once the person has moved on.
export const completed = (typed: string) => { const link = linkFrom(typed); return link && isWebLink(link) ? link : typed.trim(); };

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
    // Nothing invented: no sample figures, quotes, people or companies.
    case "stats": return { id, type, enabled: true, title: "In numbers", items: [] };
    case "testimonials": return { id, type, enabled: true, title: "What people say", items: [] };
    case "logos": return { id, type, enabled: true, title: "Who we work with", items: [] };
    case "gallery": return { id, type, enabled: true, title: "Our work", items: [] };
    case "video": return { id, type, enabled: true, title: "See how we work", body: "", video_url: "", image_file_id: null };
    case "cta": return { id, type, enabled: true, title: "Ready to work with us?", body: "" };
    case "blank": return { id, type, enabled: true, rows: [] };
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
// Mirrors the server's checks, so most mistakes show beside their field before saving. `at` is the field's key, `needs`
// completes "Logos (section 3) needs …", and `fix` is said beside the field. `blank` ones are still to be filled in.
export type Problem = { at: string; needs: string; fix: string; blank?: boolean };
export const isWebLink = (link: string) => { try { return /^https?:\/\/\S+$/i.test(link) && Boolean(new URL(link)); } catch { return false; } };
export function sectionProblems({ id, type, title, items, video_url }: DraftSection): Problem[] {
  const words = itemWords(type), found: Problem[] = [];
  const blank = (at: string, value: string | undefined, what: string, where = "") => { if (!value?.trim()) found.push({ at, needs: `a ${what}${where}`, fix: `Add a ${what} before you save.`, blank: true }); };
  // What is unfinished in a blank section is saved and left out of the page.
  if (type === "blank") return found;
  blank(`${id}.title`, title, "heading");
  if (video_url && !videoPlayer(video_url)) found.push({ at: `${id}.video_url`, needs: "a link to a YouTube or Vimeo video", fix: "This isn't a link to one YouTube or Vimeo video. Open the video there and copy its address." });
  if (items?.length === 0 && !words.none) found.push({ at: `${id}.title`, needs: `at least one ${words.noun}`, fix: `Add at least one ${words.noun}.` });
  items?.forEach((item, index) => {
    const where = ` for ${words.noun} ${index + 1}`;
    blank(`${id}.${index}.title`, item.title, words.title, where);
    if (type === "testimonials") blank(`${id}.${index}.text`, item.text, "quote", where);
    if (item.url && !isWebLink(item.url)) found.push({ at: `${id}.${index}.url`, needs: `a web address that works${where}`, fix: "This isn't a web address. Use one like https://example.com, or leave it empty." });
  });
  return found;
}
export const sectionPlaceName = (draft: Draft, id: string) => { const index = draft.sections.findIndex((section) => section.id === id); const { type, name } = draft.sections[index]; return `${name || SECTION_LABELS[type]} (section ${index + 1})`; };
// The first thing that would stop the page from being saved, and the section and field it is in.
export function draftProblem(draft: Draft): { message: string; section?: string; at?: string; group?: undefined } | null {
  for (const section of draft.sections) for (const { at, needs } of sectionProblems(section)) return { message: `${sectionPlaceName(draft, section.id)} needs ${needs}`, section: section.id, at };
  if (draft.palette?.some(({ name }) => !name.trim())) return { message: "Every brand colour needs a name" };
  if (!/^#[0-9a-f]{6}$/i.test(draft.accent)) return { message: "The accent colour must look like #2563eb" };
  return null;
}
const shows = (value: unknown, test: (fileId: unknown) => boolean): boolean => Boolean(value) && typeof value === "object" && Object.entries(value!).some(([key, child]) => (key in FILE_KEYS ? test(child) : shows(child, test)));
// Where the draft shows a picture, for someone who wants to delete it.
export const imageUse = (draft: Draft, fileId: string) => (draft.logo_file_id === fileId ? "your logo" : draft.sections.filter((section) => shows(section, (id) => id === fileId)).map(({ id }) => sectionPlaceName(draft, id))[0]);
// The picture the server no longer has, once it has refused the page for one. The library lists only the newest
// images, so one that isn't in it is no reason to stop a save beforehand.
export function lostImage(draft: Draft, media: MediaFile[]): { message: string; section: string; group: "content" | "image" | "background"; at?: string; inside?: string } | null {
  const lost = (id: unknown) => typeof id === "string" && !imageUrl(media, id), fix = "isn't in your library any more. Choose another or remove it.";
  if (lost(draft.logo_file_id)) return { message: `Your logo ${fix}`, section: "design", group: "content" };
  const section = draft.sections.find((row) => shows(row, lost));
  if (!section) return null;
  const element = elementsOf(section.rows).find((row) => shows(row, lost));
  if (element) return { message: `A picture in ${sectionPlaceName(draft, section.id)} ${fix}`, section: section.id, group: element.type === "video" ? "image" : "content", inside: element.id };
  const item = section.items?.findIndex(({ image_file_id }) => lost(image_file_id)) ?? -1;
  return { message: `A picture in ${sectionPlaceName(draft, section.id)} ${fix}`, section: section.id, ...(item >= 0 ? { group: "content", at: `${section.id}.${item}.title` } : { group: lost(section.image_file_id) ? "image" : "background" }) };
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
