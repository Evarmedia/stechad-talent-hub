// Public copy for the main STECHAD site. Brand and product wording change here.
export const brand = {
  suite: 'STECHAD',
  hr: 'STECHAD HR',
  tagline: 'Business software for teams that run on people.',
  email: 'sales@stechad.com',
};

export type ProductKey = 'hr' | 'crm' | 'finance' | 'projects';
export type Product = { key: ProductKey; name: string; summary: string; detail: string; available: boolean };

export const products: Product[] = [
  { key: 'hr', name: 'HR', summary: 'People, attendance, leave, expenses, appraisals and hiring.', detail: 'Available now. Free for up to 5 people.', available: true },
  { key: 'crm', name: 'CRM', summary: 'Leads, deals and customer conversations.', detail: 'In development.', available: false },
  { key: 'finance', name: 'Finance', summary: 'Invoices, expenses and approvals tied to your books.', detail: 'In development.', available: false },
  { key: 'projects', name: 'Projects', summary: 'Plans, tasks and delivery tracking.', detail: 'In development.', available: false },
];

export const suite = {
  title: 'Software for running your business, one product at a time.',
  lead: 'STECHAD gives your company one account, one organization and one bill for every product you use. Start with HR today; CRM, Finance and Projects join the same workspace.',
  accountTitle: 'One organization behind every product',
  account: [
    { title: 'Invite your team once', body: 'People join your organization one time. Each product then decides who gets access and what they can do.' },
    { title: 'One bill per product', body: 'Every product has its own plan and seats, managed from one billing page.' },
    { title: 'Switch companies without mixing records', body: 'People who work with several organizations switch between them; each one’s data stays separate.' },
  ],
  trustTitle: 'Built so you stay in control',
  trust: [
    'Owners and admins approve every person who joins.',
    'STECHAD support sees your data only after you approve it, for at most an hour.',
    'Pay by card or bank transfer with Paystack, Flutterwave or FairsurePay.',
  ],
};

export const security = {
  title: 'How STECHAD keeps your organization’s data separate and private.',
  lead: 'Every organization’s records are kept apart, people only see what their role allows, and our own staff need your approval to look.',
  sections: [
    { title: 'Organizations are separate', body: 'Every record belongs to one organization. A person who works with several companies switches between them, and each request is checked against the organization it is for, never one the browser chooses.' },
    { title: 'Roles decide what people see', body: 'Each product has roles with a written list of what they allow. Owners and admins assign them and can change or remove them at any time.' },
    { title: 'Support access needs your approval', body: 'If STECHAD support needs to look at your HR data, an owner or admin must approve the request. Access is read-only and ends after at most 60 minutes, or sooner if you end it.' },
    { title: 'Sign-in and sessions', body: 'Sign in with email and password or Google. You can see every signed-in device and sign any of them out from your profile.' },
    { title: 'Changes are recorded', body: 'Sensitive actions, such as role changes, approvals and support access, are written to an audit log with who did them and when.' },
    { title: 'Payments go through the provider', body: 'Card and bank details are entered on Paystack, Flutterwave or FairsurePay. STECHAD never sees full card numbers.' },
  ],
};

export const about = {
  title: 'STECHAD builds the software we wanted to run our own teams on.',
  lead: 'We are a technology company with offices in London and Abuja. We place engineers on network, cloud and security projects across Europe and Africa, and we build business software for teams like the ones we work with.',
  points: [
    { title: 'Made for growing teams', body: 'Our products start free for small teams and grow with paid plans, so a five-person team and a larger company use the same tools.' },
    { title: 'Plain prices', body: 'Every plan, seat price and limit is on the pricing page. Plans change at renewal, never in the middle of a month you paid for.' },
    { title: 'People you can reach', body: 'Write to sales or book a demo and a person replies within one working day.' },
  ],
};

export const contact = {
  title: 'Talk to the STECHAD team.',
  lead: 'Book a demo of STECHAD HR or ask sales a question. A person replies within one working day.',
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

export const pricing = {
  title: 'Plans and prices',
  lead: 'Prices are per month in Naira. Start free, and pay only when your team needs more seats.',
  hrTitle: 'Simple prices for STECHAD HR.',
  hrLead: 'Free for up to 5 people. Paid plans add seats and more of the paid features. Monthly, in Naira, cancel any time.',
  features: {
    'hr.core': 'People, attendance, leave and expenses',
    'hr.performance': 'KPIs and appraisals',
    'hr.recruitment': 'Job posts and hiring',
    'hr.projects': 'Projects',
    'hr.analytics': 'Analytics',
    'hr.ai': 'AI features',
    'hr.payroll': 'Payroll',
    'hr.talent_page': 'Public talent page',
    'hr.chat': 'Messages',
  } as Record<string, string>,
  meters: { 'hr.recruitment': 'job posts', 'hr.projects': 'projects', 'hr.ai': 'AI requests' } as Record<string, string>,
  faq: [
    { q: 'What is a seat?', a: 'A seat is one person with access to HR. People in your organization who do not use HR do not need a seat.' },
    { q: 'Do I need a card to start?', a: 'No. HR Free needs no payment. Paid plans are paid by card or bank transfer through Paystack, Flutterwave or FairsurePay when you choose them.' },
    { q: 'How do free trials work?', a: 'Plans with a trial show it on their card. You can start one trial per person and per organization, from checkout, without paying. Before it ends we email you a link to keep the plan; if you do not, you move to HR Free when your team fits it.' },
    { q: 'How do I pay?', a: 'Choose a plan and your team size, create your account and organization, then pay on the checkout that opens. You can turn on automatic renewal or pay each monthly invoice yourself.' },
    { q: 'Can I change plans later?', a: 'Yes. Changes to a paid plan take effect at your next renewal, without proration. Moving from a free plan to a paid plan starts when you pay.' },
    { q: 'What happens if I cancel or a payment fails?', a: 'Cancelling takes effect at the end of the period you paid for. If a renewal is not paid, you get a grace period first. Your records are kept either way.' },
    { q: 'What do the included amounts mean?', a: 'Some features, like job posts, include a number each month. Usage above it is charged at the rate shown, up to the plan’s limit.' },
  ],
};
