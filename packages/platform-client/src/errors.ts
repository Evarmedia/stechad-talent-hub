const productErrors: Record<string, string> = {
  LAST_HR_ADMIN_REQUIRED:
    "Assign another active HR administrator before removing or changing the last administrator’s access.",
  PRODUCT_ASSIGNMENT_INVALID:
    "Choose a local HR role and an active or revoked assignment status.",
  PRODUCT_ROLE_NOT_FOUND:
    "This role is no longer available. Refresh access and choose a current local role.",
  PRODUCT_ROLE_METADATA_IMMUTABLE:
    "Role keys and template metadata cannot be changed here. Edit the local name, description and permissions.",
  PRODUCT_ROLE_CHANGE_REQUIRED:
    "Change the role name or permissions before saving.",
  PRODUCT_NOT_FOUND: "This product was not found. Refresh the product catalog.",
  PRODUCT_IDENTIFIER_INVALID:
    "The product or organization identifier is invalid. Return to organization products and try again.",
  PRODUCT_CHANGE_REQUIRED: "Change a catalog field before saving.",
  PRODUCT_STATUS_INVALID: "Choose a valid availability or activation status.",
  PRODUCT_SELF_SERVICE_INVALID:
    "Choose whether organization self-service activation is enabled.",
  PRODUCT_MANAGEMENT_DENIED:
    "Only organization owners and administrators can manage product access.",
  PRODUCT_ACTIVATION_REQUIRED:
    "HR is not active in this organization. Open organization products to check access.",
  PRODUCT_ASSIGNMENT_REQUIRED:
    "You need an explicit HR role assignment. Ask an organization owner or administrator.",
  PRODUCT_PROFILE_UNAVAILABLE:
    "Your HR profile is unavailable. Contact your organization administrator.",
  PRODUCT_ROLE_UNAVAILABLE:
    "This HR role is unavailable. Ask an organization administrator to assign an active local role.",
  PRODUCT_NOT_ACTIVATED: "Activate HR before managing its access.",
  PRODUCT_SUSPENDED:
    "This product is suspended. Contact platform administration to restore access.",
  PRODUCT_SELF_SERVICE_DISABLED:
    "Self-service activation is unavailable. Contact platform administration.",
  PRODUCT_UNAVAILABLE: "This product is currently unavailable.",
  PRODUCT_NOT_IMPLEMENTED:
    "This product is coming soon and cannot be activated.",
  PRODUCT_PERSONA_PROFILE_REQUIRED:
    "This role requires an existing Talent or Project Manager profile. Choose a Staff or administrator role, or complete the appropriate enrollment first.",
  PRODUCT_PROFILE_ARCHIVED:
    "This member has an archived HR profile. Restore the profile before assigning access.",
  PRODUCT_MEMBER_INVALID:
    "Choose an active member of this organization. Refresh access if membership has changed.",
  PRODUCT_ROLE_INVALID:
    "Choose a role owned by this organization. Refresh access and try again.",
  PRODUCT_PERMISSIONS_INVALID:
    "Choose only permissions from the current HR catalog.",
  PRODUCT_TEMPLATE_PREVIEW_STALE:
    "Role changed. Refresh the template preview and review again.",
  PRODUCT_TEMPLATE_VERSION_CONFLICT:
    "A newer template version was published. Close this draft and refresh the templates before publishing.",
  PRODUCT_TEMPLATE_ROLE_INVALID:
    "Keep the five system template keys unchanged. Additional template keys must be unique and their role keys must start with custom_.",
  PRODUCT_TEMPLATE_INVALID:
    "Include the five system roles and no more than 50 roles, with a consecutive template version.",
  PRODUCT_TEMPLATE_UNAVAILABLE:
    "The role template is unavailable. Refresh products and try again.",
  PRODUCT_TEXT_INVALID:
    "Check the name and description lengths, then try again.",
  PRODUCT_ADOPTION_INVALID:
    "Preview the latest template and select the role copies you want to replace.",
  // Platform administration codes that would otherwise reach people as raw identifiers.
  INVALID_IDENTIFIER: "That ID isn't valid. IDs look like 3f2a9c1e-7b4d-4e2a-9c1f-0a1b2c3d4e5f.",
  GRANT_TARGET_UNAVAILABLE:
    "That account is suspended or hasn't verified its email, so it can't receive a platform role.",
  PLATFORM_GRANT_EXISTS: "This person already has that platform role.",
  INVALID_PLATFORM_ROLE: "Choose a platform role from the list.",
};
export const getErrorMessage = (
  error: unknown,
  fallback = "An unexpected error occurred.",
) => {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string" &&
    productErrors[error.code]
  )
    return productErrors[error.code];
  if (error instanceof Error) return error.message;
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
  return fallback;
};
