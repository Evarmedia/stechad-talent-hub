// All public marketing copy lives here so brand and product wording change in one place.
export const brand = {
  suite: 'STECHAD',
  hr: 'STECHAD HR',
  tagline: 'Business software for teams that run on people.',
  email: 'sales@stechad.com',
};

export type ProductKey = 'hr' | 'crm' | 'finance' | 'projects';
export type Product = { key: ProductKey; name: string; summary: string; available: boolean };

export const products: Product[] = [
  { key: 'hr', name: 'HR', summary: 'People, attendance, leave, recruitment and appraisals in one place.', available: true },
  { key: 'crm', name: 'CRM', summary: 'Track leads, deals and customer conversations.', available: false },
  { key: 'finance', name: 'Finance', summary: 'Invoices, expenses and approvals tied to your books.', available: false },
  { key: 'projects', name: 'Projects', summary: 'Plan work, assign tasks and follow delivery.', available: false },
];

export const suite = {
  title: 'One account for the tools your business runs on.',
  lead: 'STECHAD brings people, customers, money and projects into one workspace. Start with HR today; every product you add shares the same sign-in, organization and billing.',
  points: [
    { title: 'One organization, many products', body: 'Invite your team once. Each product decides who gets access and what they can do.' },
    { title: 'Your data stays in your organization', body: 'Every organization is separate. People who work with several companies switch between them without mixing records.' },
    { title: 'Pay for what you use', body: 'Each product has its own plan, so you only pay for the seats you assign.' },
  ],
};

export const hr = {
  eyebrow: 'STECHAD HR',
  title: 'Run HR without the spreadsheets.',
  lead: 'Keep employee records, attendance, leave, expenses, recruitment and appraisals in one workspace your whole team can use.',
  imageAlt: 'The STECHAD workspace with HR active, showing the HR Free plan with 3 of 5 seats assigned and CRM, Finance and Projects marked coming soon.',
  pricingNote: 'Free for teams of up to 5 people. Paid plans add seats when you grow.',
  features: [
    { title: 'People and structure', body: 'Employee records, departments, reporting lines and job titles, with roles that control what each person can see.' },
    { title: 'Attendance', body: 'Clock in and out from any device. Location is only shared with the employee’s consent.' },
    { title: 'Leave and holidays', body: 'Request leave, approve it in one step and keep a shared company holiday calendar.' },
    { title: 'Expenses and invoices', body: 'Submit claims with receipts and route them through approval before payment.' },
    { title: 'KPIs and appraisals', body: 'Set measurable goals, score them each review period and keep the history.' },
    { title: 'Recruitment', body: 'Post jobs, review applicants and schedule interviews from the same place.' },
  ],
  steps: [
    { title: 'Create your account', body: 'Sign up with your email or Google account.' },
    { title: 'Set up your organization', body: 'Create one, or join your company with the code an administrator shares.' },
    { title: 'Turn on HR and invite your team', body: 'HR starts on the free plan. Choose who gets access and what they can do.' },
  ],
  trust: [
    'Owners and administrators approve every person who joins.',
    'STECHAD support can only view your HR data after an owner or admin approves it, for up to an hour.',
    'Pay with Paystack, Flutterwave or FairsurePay.',
  ],
};

export const careers = {
  eyebrow: 'Careers at STECHAD',
  title: 'Build a global career with STECHAD.',
  lead: 'Work on network builds, cloud migrations and cybersecurity rollouts across Europe and Africa, with training and support from senior leads.',
  points: [
    'Transparent rates and timely payouts.',
    'Work across Europe and Africa with visa-aware planning.',
    'Security and safety standards on every engagement.',
  ],
  roles: ['Dispatch gigs', 'Short-term sprints', 'Full-time placements', 'Remote pods'],
};

export const offices = [
  { name: 'UK office', phone: '+44 (203) 4049376', address: '71-75 Shelton Street, Covent Garden, WC2H 9JQ, London, United Kingdom' },
  { name: 'Nigeria office', phone: '+234 80 8272 1797', address: '135, 6th Avenue, Gwarinpa 900108, Abuja, Nigeria' },
];
