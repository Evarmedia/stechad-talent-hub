import apiService from "@stechad/platform-client/apiService";
import type { BlankRow } from "./blank";
import type { Doc } from "./richDoc";
import type { Styles } from "./sectionStyles";
import type { PageDesign } from "./themes";
import { videoPlayer } from "./video";

export type SectionType = "hero" | "about" | "why" | "roles" | "how" | "faq" | "text_image" | "signup" | "stats" | "testimonials" | "logos" | "gallery" | "video" | "cta" | "blank";
// A *_rich field, when present, is what gets drawn; the plain field beside it is derived from it by the server.
export type PageItem = {
  title: string; title_rich?: Doc; text?: string; text_rich?: Doc;
  // Testimonials: `title` is the person and `text` the quote. Logos and pictures: `title` is their alt text.
  role?: string; image_url?: string | null; url?: string;
};
// Every section has a title except a blank one, which has rows instead and a name that only its editors see.
export type PageSection = Styles & { id: string; type: SectionType; title?: string; title_rich?: Doc; body?: string; body_rich?: Doc; items?: PageItem[]; image_url?: string | null; image_side?: "left" | "right"; video_url?: string; name?: string; rows?: BlankRow[] };
// A section with nothing in it yet: the editor says what to add, and visitors never see it. For a blank one see shownSections.
export const isEmpty = ({ type, items, video_url }: { type: SectionType; items?: unknown[]; video_url?: string }) => items?.length === 0 || (type === "video" && !videoPlayer(video_url));
export type PageRole = { job_id: string; title: string; location?: string | null; job_type?: string | null; remote: boolean };
export type PublicPage = {
  organization: { name: string; slug: string };
  content: PageDesign & { logo_url: string | null; sections: PageSection[] };
  roles: PageRole[]; hide_from_search: boolean; published_at: string;
};
export type PublicJob = {
  job_id: string; title: string; company?: string | null; location?: string | null; description?: string | null; job_type?: string | null;
  employment_type?: string | null; salary?: string | null; duration?: string | null; openings?: number | null; experience_level?: string | null;
  skills_required?: string[] | null; responsibilities?: string[] | null; requirements?: string[] | null; remote: boolean; deadline?: string | null;
};
export type PoolStatus = "pending" | "approved" | "declined";
export type JoinResult = { organization: { organization_id: string; name: string; slug: string }; pool_status: PoolStatus; interested_job_id: string | null };
// Everything someone put in a blank section, in reading order.
export const elementsOf = (rows: BlankRow[] = []) => rows.flatMap(({ columns }) => columns.flatMap(({ elements }) => elements));

const path = (slug: string) => `public/talent-pages/${encodeURIComponent(slug)}`;
export const loadPage = async (slug: string): Promise<PublicPage> => (await apiService.get(path(slug))).data;
export const loadJob = async (slug: string, jobId: string): Promise<{ organization: { name: string; slug: string }; job: PublicJob }> => (await apiService.get(`${path(slug)}/jobs/${encodeURIComponent(jobId)}`)).data;
// An invite link's personal code: whether it still works, and a hint of the address it was sent to.
export const checkInvite = async (slug: string, code: string): Promise<{ email_hint: string; expires_at: string }> => (await apiService.get(`${path(slug)}/invites/${encodeURIComponent(code)}`)).data;
export async function joinPool(slug: string, input: { specialization: string; city: string; country: string; job_id?: string | null; cv?: File | null }): Promise<JoinResult> {
  const form = new FormData();
  form.append("consent", "true");
  form.append("specialization", input.specialization.trim());
  if (input.city.trim()) form.append("city", input.city.trim());
  if (input.country.trim()) form.append("country", input.country.trim());
  if (input.job_id) form.append("job_id", input.job_id);
  if (input.cv) form.append("cv", input.cv);
  return (await apiService.post(`${path(slug)}/join`, form, true)).data;
}
export const isNotFound = (error: unknown) => Boolean(error && typeof error === "object" && "status" in error && (error as { status?: number }).status === 404);
export const roleMeta = (role: { location?: string | null; job_type?: string | null; employment_type?: string | null; remote?: boolean }) =>
  [...new Set([role.location, role.remote ? "Remote" : null, role.employment_type || role.job_type].filter(Boolean).map((part) => String(part).replace(/^./, (letter) => letter.toUpperCase())))].join(" · ");
