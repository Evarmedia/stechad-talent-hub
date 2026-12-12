// Hosted checkout lives on the payment provider's domain. Tests replace `to`.
export const redirect = { to: (url: string) => window.location.assign(url) };
