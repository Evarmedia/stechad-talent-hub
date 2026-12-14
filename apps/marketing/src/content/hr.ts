// STECHAD HR: the product site's copy. Every claim here describes something the app does today.
export type ModuleKey = 'people' | 'attendance' | 'leave' | 'expenses' | 'appraisals' | 'recruitment';
export type HRModule = {
  key: ModuleKey;
  name: string;
  title: string;
  summary: string;
  lead: string;
  image: string;
  imageAlt: string;
  points: { title: string; body: string }[];
  roles: { who: string; does: string }[];
  related: ModuleKey[];
};

export const hrHome = {
  title: 'HR software for teams that are growing.',
  lead: 'Employee records, attendance, leave, expenses, appraisals and hiring in one workspace. Free for up to 5 people, with paid plans as your team grows.',
  imageAlt: 'The STECHAD HR approvals queue with leave and expense requests for a demo company.',
  pricingNote: 'Free for up to 5 people. No card needed.',
  outcomesTitle: 'Less chasing, fewer spreadsheets',
  outcomes: [
    { title: 'One record per person', body: 'Job title, department, manager and employment details live on one profile, not in five files.' },
    { title: 'Approvals in one queue', body: 'Leave and expense requests land in a single approvals list for the people allowed to decide.' },
    { title: 'Access you control', body: 'Owners and admins decide who joins, which role they get and which parts of HR they see.' },
  ],
  steps: [
    { title: 'Create your account', body: 'Sign up with your work email or Google account.' },
    { title: 'Set up your organization', body: 'Create one for your company, or join yours with a code from an administrator.' },
    { title: 'Turn on HR and invite your team', body: 'Start on HR Free, choose a paid plan when you need more seats, and decide who gets access.' },
  ],
};

export const hrModules: HRModule[] = [
  {
    key: 'people', name: 'People', title: 'Every employee record in one place.',
    summary: 'Profiles, departments, reporting lines and roles.',
    lead: 'Keep each person’s job title, department, manager, employment type and start date on one profile. Roles decide what each person can see and change.',
    image: '/marketing/hr-people.png', imageAlt: 'The people list in STECHAD HR with departments, roles and attendance.',
    points: [
      { title: 'Departments and reporting lines', body: 'Group people by department and set who reports to whom, so approvals reach the right manager.' },
      { title: 'Roles and permissions', body: 'Start from built-in roles or make your own. Each role lists exactly what it allows.' },
      { title: 'Join requests and invitations', body: 'Invite people by email or share a join code. An owner or admin approves every person who joins.' },
      { title: 'Birthdays and profiles', body: 'People keep their own profile up to date; the team sees upcoming birthdays.' },
    ],
    roles: [{ who: 'HR admins', does: 'add people, set roles and departments' }, { who: 'Managers', does: 'see their reports' }, { who: 'Employees', does: 'update their own profile' }],
    related: ['attendance', 'leave'],
  },
  {
    key: 'attendance', name: 'Attendance', title: 'Clock in from any device.',
    summary: 'Clock in and out, with location only by consent.',
    lead: 'Employees clock in and out from a phone or computer. HR sees who is in, hours worked and each person’s attendance history.',
    image: '/marketing/hr-attendance.png', imageAlt: 'The attendance page in STECHAD HR with the time clocked in today.',
    points: [
      { title: 'One-tap clock in and out', body: 'A running timer shows how long the current shift has lasted.' },
      { title: 'Location with consent', body: 'Location is recorded only when the employee agrees, and they can turn it off.' },
      { title: 'Daily work summary', body: 'Each clock-out saves a short note of what was done that day.' },
      { title: 'History per person', body: 'Admins open any employee’s attendance record to check hours and patterns.' },
    ],
    roles: [{ who: 'Employees', does: 'clock in and out' }, { who: 'HR admins', does: 'review attendance by person' }],
    related: ['leave', 'people'],
  },
  {
    key: 'leave', name: 'Leave', title: 'Leave requests approved in one step.',
    summary: 'Requests, approvals and a shared holiday calendar.',
    lead: 'Employees request leave with the dates and type. Approvers see it in their queue and decide in one step. Company holidays sit on a calendar everyone can see.',
    image: '/marketing/hr-leave.png', imageAlt: 'The leave page in STECHAD HR with the remaining balance and leave history.',
    points: [
      { title: 'Request with dates and type', body: 'Pick the leave type and dates; the request goes to the people allowed to approve it.' },
      { title: 'Approve or decline in the queue', body: 'Leave sits alongside expenses in one approvals list.' },
      { title: 'Leave allowance', body: 'Set each person’s yearly allowance on their employment record.' },
      { title: 'Holiday calendar', body: 'Publish company holidays once; everyone sees the same dates.' },
    ],
    roles: [{ who: 'Employees', does: 'request leave' }, { who: 'Approvers', does: 'approve or decline' }, { who: 'HR admins', does: 'set allowances and holidays' }],
    related: ['attendance', 'expenses'],
  },
  {
    key: 'expenses', name: 'Expenses', title: 'Expense claims with the receipt attached.',
    summary: 'Claims with receipts, routed for approval.',
    lead: 'Employees submit a claim with its category, amount and receipt. It goes through approval before anyone pays it.',
    image: '/marketing/hr-expenses.png', imageAlt: 'The expenses page in STECHAD HR with a claim form and claim history.',
    points: [
      { title: 'Receipts on every claim', body: 'Attach the receipt when you submit, so approvers see what they approve.' },
      { title: 'Categories', body: 'Sort claims by category to see where money goes.' },
      { title: 'Approval before payment', body: 'Claims wait in the approvals queue until someone allowed to decide does.' },
      { title: 'Status for the employee', body: 'People see whether each claim is pending, approved or declined.' },
    ],
    roles: [{ who: 'Employees', does: 'submit claims' }, { who: 'Approvers', does: 'approve or decline' }],
    related: ['leave', 'people'],
  },
  {
    key: 'appraisals', name: 'Appraisals', title: 'Goals you can measure, reviews you can keep.',
    summary: 'KPIs, review periods and appraisal history.',
    lead: 'Set measurable KPIs for each person, score them every review period and keep the history so the next review starts from facts.',
    image: '/marketing/hr-appraisals.png', imageAlt: 'The KPIs and appraisals page in STECHAD HR with an average score and KPIs awaiting review.',
    points: [
      { title: 'KPIs per person', body: 'Write goals that can be measured and assign them to the people responsible.' },
      { title: 'Scores each period', body: 'Score every KPI at the end of a review period.' },
      { title: 'History that stays', body: 'Earlier periods stay on record for the next conversation.' },
      { title: 'Seen by the employee', body: 'People see their own KPIs and scores.' },
    ],
    roles: [{ who: 'Managers', does: 'set and score KPIs' }, { who: 'Employees', does: 'see their goals and scores' }],
    related: ['people', 'recruitment'],
  },
  {
    key: 'recruitment', name: 'Recruitment', title: 'Post a job and hire from the same place.',
    summary: 'Job posts, applicants and interviews.',
    lead: 'Post jobs, review applicants and schedule interviews without leaving HR. New hires join the same organization.',
    image: '/marketing/hr-recruitment.png', imageAlt: 'The job list in STECHAD HR with three open roles.',
    points: [
      { title: 'Job posts', body: 'Write the role, location and type, then publish it.' },
      { title: 'Applicants per job', body: 'Review each applicant’s profile and move them forward.' },
      { title: 'Interviews', body: 'Schedule, reschedule or cancel interviews; candidates see the change.' },
      { title: 'Included job posts', body: 'Each paid plan includes a number of job posts a month, shown on the pricing page.' },
    ],
    roles: [{ who: 'Hiring managers', does: 'post jobs and review applicants' }, { who: 'Candidates', does: 'apply and see interview times' }],
    related: ['people', 'appraisals'],
  },
];
export const moduleByKey = (key: string | undefined) => hrModules.find((module) => module.key === key);

export const hrExtras = [
  { title: 'Projects', body: 'Track projects and who works on them.' },
  { title: 'Messages', body: 'Chat with colleagues inside HR.' },
  { title: 'Analytics', body: 'See headcount and activity at a glance.' },
  { title: 'Audit log', body: 'Every sensitive change is recorded with who made it.' },
];
