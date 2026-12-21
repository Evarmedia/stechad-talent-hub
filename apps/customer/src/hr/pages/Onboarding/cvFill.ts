import type { OnboardingFormData } from "./useOnboardingForm";

export type CvProfile = { specialization: string[]; certifications: string[]; languages: string[]; project_types: string[]; skill_level: string | null; years_of_experience: number | null };
export type CvFields = Pick<OnboardingFormData, "languages" | "specialization" | "certifications" | "projectTypes" | "skillLevel" | "yearsOfExperience">;

// What the CV found, as form values; empty findings are left out.
export function found(profile: CvProfile): Partial<CvFields> {
  const fields: Partial<CvFields> = {};
  if (profile.languages.length) fields.languages = profile.languages;
  if (profile.specialization.length) fields.specialization = profile.specialization;
  if (profile.certifications.length) fields.certifications = profile.certifications;
  if (profile.project_types.length) fields.projectTypes = profile.project_types;
  if (profile.skill_level) fields.skillLevel = profile.skill_level;
  if (profile.years_of_experience !== null) fields.yearsOfExperience = String(profile.years_of_experience);
  return fields;
}
export const isFilled = (value: string | string[]) => Array.isArray(value) ? value.length > 0 : value.trim() !== "";
// The change to make: every finding for an empty field, and for a filled one only when replacing.
export function cvPatch(form: CvFields, profile: CvProfile, replace: boolean): Partial<CvFields> {
  return Object.fromEntries(Object.entries(found(profile)).filter(([key]) => replace || !isFilled(form[key as keyof CvFields]))) as Partial<CvFields>;
}
