// Terms and Conditions and Privacy Policy. Plain-language drafts written from what the product does;
// they must be reviewed by a lawyer before launch.
// Change `effective` whenever what a document promises changes. When people must accept it again, also raise TERMS_VERSION in
// the backend's services/terms.js and the customer app's lib/terms.ts together.

export type LegalSection = { id: string; title: string; paragraphs: string[]; points?: string[] };
export type LegalDocument = { kicker: string; title: string; lead: string; effective: string; sections: LegalSection[] };

export const terms: LegalDocument = {
  kicker: 'Terms and Conditions',
  title: 'Terms and Conditions',
  effective: '20 December 2026',
  lead: 'These terms apply when you create a STECHAD account or use STECHAD HR and the other STECHAD products. Please read them before you sign up.',
  sections: [
    { id: 'who', title: 'Who we are', paragraphs: [
      'STECHAD ("STECHAD", "we", "us") provides business software, starting with STECHAD HR. We have offices in Abuja, Nigeria and London, United Kingdom.',
      'By creating an account, or by continuing with Google on a sign-up page, you agree to these terms and to our Privacy Policy. If you sign up for a company, you confirm that you may agree to them for that company.',
    ] },
    { id: 'accounts', title: 'Your account', paragraphs: [
      'You need an account to use the products. Give accurate details, keep your password to yourself and tell us at once if you think someone else has used your account.',
      'You are responsible for what happens under your account. We may suspend an account that breaks these terms or puts other customers or our systems at risk; where we can, we tell you first and explain why.',
    ] },
    { id: 'organizations', title: 'Organizations and their people', paragraphs: [
      'Work happens inside an organization. Owners and admins decide who joins, which role each person has and what each person can see and change.',
      'The organization is responsible for having the right to put its employees’ and candidates’ details into STECHAD, and for telling them how those details are used.',
    ] },
    { id: 'plans', title: 'Plans, trials and payment', paragraphs: [
      'HR Free costs nothing for up to 5 people. Paid plans are priced per month in Naira, with a number of seats included and a price for each extra person, as shown on the pricing page when you choose them.',
    ], points: [
      'A free trial, where a plan offers one, lasts the number of days shown on the plan. You are not charged during the trial; to keep the plan afterwards you pay through the checkout.',
      'Payments are made by card or bank transfer through Paystack, Flutterwave or FairsurePay. We do not store full card numbers.',
      'Plans renew each month. With Paystack and Flutterwave, renewal can be charged automatically; with FairsurePay you pay each renewal yourself.',
      'A plan change takes effect at renewal, without proration, unless the checkout says otherwise.',
      'If a renewal payment fails, paid features can stop until the payment is made. Your records stay in place.',
      'Prices can change. We give at least 30 days’ notice before a new price applies to your organization.',
    ] },
    { id: 'cancel', title: 'Cancelling', paragraphs: [
      'An owner or admin can cancel a paid plan from the Billing page at any time. The plan stays active until the end of the period already paid for, and payments already made are not refunded unless the law requires it.',
    ] },
    { id: 'data', title: 'Your data', paragraphs: [
      'The records your organization puts into STECHAD belong to your organization. We use them only to provide the service, keep it secure and meet legal duties, as described in the Privacy Policy.',
      'Organizations’ records are kept apart. STECHAD support can see an organization’s HR data only after an owner or admin approves a request, read-only, for at most 60 minutes.',
    ] },
    { id: 'use', title: 'Acceptable use', paragraphs: ['You must not:'], points: [
      'break the law, or upload anything you have no right to share;',
      'try to reach another organization’s data, or get round roles, limits or security controls;',
      'disrupt the service, probe it for weaknesses without our written permission, or overload it on purpose;',
      'resell the service or copy it to build a competing product.',
    ] },
    { id: 'service', title: 'The service', paragraphs: [
      'We work to keep STECHAD available and secure, and we improve it over time, which can change or remove features. Products marked “coming soon” are not part of any plan until they launch.',
      'Except where the law says otherwise, the service is provided as it is, without promises that it will be uninterrupted or free of errors.',
    ] },
    { id: 'liability', title: 'Limits on liability', paragraphs: [
      'Nothing in these terms limits liability that cannot be limited by law. Otherwise, we are not liable for indirect or consequential loss, or for loss of profit, revenue or data that could have been avoided by reasonable steps on your side.',
      'Our total liability for any claim about the service is limited to the amount your organization paid us in the 12 months before the claim.',
    ] },
    { id: 'changes', title: 'Changes to these terms', paragraphs: [
      'We may update these terms. The date at the top of this page shows when the current terms took effect. For a change that affects your rights, we tell account owners at least 30 days before it takes effect, and may ask you to accept the new terms.',
    ] },
    { id: 'law', title: 'Law and disputes', paragraphs: [
      'These terms are governed by the laws of the Federal Republic of Nigeria. Disputes go to the courts in Abuja, unless the law where you live gives you the right to bring them elsewhere.',
    ] },
    { id: 'contact', title: 'Contact', paragraphs: ['Questions about these terms: write to us using the address below.'] },
  ],
};

export const privacy: LegalDocument = {
  kicker: 'Privacy Policy',
  title: 'Privacy Policy',
  effective: '30 December 2026',
  lead: 'What we collect, why, who else handles it, how long we keep it and the choices you have.',
  sections: [
    { id: 'roles', title: 'Who is responsible', paragraphs: [
      'STECHAD is responsible for your account details and for requests you send through our website.',
      'For the employee, candidate and other records an organization keeps in STECHAD HR, the organization decides what is collected and why; we process those records on its behalf and only on its instructions.',
    ] },
    { id: 'collect', title: 'What we collect', paragraphs: [], points: [
      'Account details: name, email address, a securely hashed password (never the password itself) or your Google sign-in, and when you accepted these terms.',
      'Organization records entered by your organization: profiles, departments, attendance, leave, expense claims and receipts, KPIs and appraisals, job posts and applications.',
      'Location, only when you turn on location sharing for attendance, and only while it is on. If your organization uses Interval check-in, sharing it is needed to clock in: we record where you are when you clock in and out and about every 10 minutes in between, only while the app is open. You and your organization’s admins can see it.',
      'Billing details: plan, seats, invoices and payment status. Card and bank details go straight to the payment provider.',
      'Security records: signed-in devices and sessions, and an audit log of sensitive actions.',
      'Demo and sales requests: the details you type into the form.',
    ] },
    { id: 'use', title: 'Why we use it', paragraphs: [], points: [
      'To provide the products you signed up for and the plan you pay for (our contract with you or your organization).',
      'To keep accounts and records secure and to prevent abuse (our legitimate interest).',
      'To send service emails, such as sign-in codes, invitations, trial and payment notices (part of providing the service).',
      'To reply to a demo or sales request (your request).',
      'To meet tax, accounting and other legal duties.',
    ] },
    { id: 'not', title: 'What we do not do', paragraphs: [
      'We do not sell personal data, show advertising, or add tracking or analytics cookies to our website or the app. Sign-in uses your browser’s storage only to keep you signed in. We do not send newsletters from the demo form.',
    ] },
    { id: 'share', title: 'Who else handles it', paragraphs: [
      'We share data only with providers that help us run the service, under contracts that limit their use of it: hosting and database providers, an email delivery provider, a maps provider (Geoapify) that turns recorded locations into addresses and maps, and the payment providers Paystack, Flutterwave and FairsurePay for the payments you make with them. Some of these providers store data outside Nigeria or the United Kingdom; where they do, we rely on safeguards the law recognises.',
      'We disclose data to authorities only when the law requires it.',
    ] },
    { id: 'ai', title: 'AI features', paragraphs: [
      'Some features use AI, for example to draft a job description or read a receipt. When you use one, the text or file it needs is sent to one of these AI providers: Google (Gemini), Groq or Anthropic (Claude). If one is unavailable, the request may go to another on this list. We use their paid services, which do not use your data to train their models. An organization’s owners and admins can turn AI features off for the whole organization.',
      'We keep a record of each AI request (who made it, which feature, which provider and what it cost) for 12 months, but not the text sent or the answer. AI suggestions are drafts: a person reviews them, and AI never makes decisions about people on its own.',
    ] },
    { id: 'support', title: 'Support access', paragraphs: [
      'STECHAD staff cannot browse an organization’s HR records. If support needs to look, an owner or admin must approve the request; access is read-only, recorded in the audit log, and ends after at most 60 minutes or sooner if you end it.',
    ] },
    { id: 'keep', title: 'How long we keep it', paragraphs: [], points: [
      'Account and organization records: for as long as the account or organization exists, then deleted, except what we must keep by law.',
      'Locations recorded during the working day under Interval check-in: 90 days, then deleted. The hours worked stay.',
      'Billing records: as long as tax and accounting law requires.',
      'Demo and sales requests: personal details are removed 12 months after the request is closed.',
    ] },
    { id: 'rights', title: 'Your rights', paragraphs: [
      'Depending on where you live, including under the Nigeria Data Protection Act 2023 and UK data protection law, you can ask to see, correct, delete or move your personal data, and object to or limit how it is used. For records your organization keeps about you, ask your organization first; we help it answer.',
      'You can also complain to the Nigeria Data Protection Commission or, in the UK, the Information Commissioner’s Office.',
    ] },
    { id: 'security', title: 'Security', paragraphs: [
      'Organizations’ records are kept apart, access follows each person’s role, passwords are hashed and sensitive actions are logged. No system is perfectly secure; if a breach affects your data, we tell you and the regulator as the law requires.',
    ] },
    { id: 'changes', title: 'Changes to this policy', paragraphs: [
      'When this policy changes, we update the date at the top of this page and, for significant changes, tell account owners by email.',
    ] },
    { id: 'contact', title: 'Contact', paragraphs: ['Privacy questions or requests: write to us using the address below.'] },
  ],
};
