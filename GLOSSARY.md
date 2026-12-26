# Stechad platform and HR

Stechad provides a shared identity and organization foundation for an existing HR product and future business products.

## Language

**Global user**:
A person's single account across the suite, independent of any organization or product access.
_Avoid_: Employee account, tenant user

**Organization**:
A company using the platform, with its own members, configuration and business records.
_Avoid_: Company profile, project-manager company

**Deactivated organization**:
An organization its owners have closed for now. Nothing is deleted; members lose access, and owners see a page to reactivate it, export its data or delete it. The owners' choice, unlike a suspension.
_Avoid_: Disabled, paused

**Deleted organization**:
An organization its owners have deleted (status `archived` in the API). It is gone for everyone at once; its data is erased 30 days later, and until then only STECHAD support can restore it, as deactivated.
_Avoid_: Archived organization (in the product), removed

**Confirmation code**:
The six-digit code STECHAD emails before an irreversible action, such as deleting an organization or an account. It lasts 10 minutes and allows five tries.
_Avoid_: OTP (that is email verification), PIN

**Deleted account**:
A person who deleted their own account. They are signed out and leave every organization at once, and only STECHAD support can restore the account for 30 days. Then it is erased, and employer records show "Deleted user".
_Avoid_: Deactivated user, suspended user (that is the platform's choice)

**Suspended organization**:
An organization the platform has closed. Its owners can't undo it.
_Avoid_: Deactivated, blocked

**Membership**:
The relationship between a global user and an organization, including whether that relationship is active, suspended or removed.
_Avoid_: Global account, employee

**Organization administrator**:
A member authorized to manage an organization's settings and memberships. Organization administration does not by itself grant access to sensitive HR records.
_Avoid_: Universal admin

**HR profile**:
A member's employment details, reporting relationships and HR-specific configuration within one organization.
_Avoid_: Global user profile

**HR role**:
An organization's definition of the actions a member may perform within HR.
_Avoid_: Platform role

**HR super admin**:
A member with the highest administrative access within an organization's HR product. Existing Stechad super-admin access has this meaning unless platform authority is separately granted.
_Avoid_: Platform super admin

**Platform administrator**:
An explicitly authorized operator of the shared platform, with authority separate from organization management and HR roles.
_Avoid_: HR super admin

**Talent**:
A candidate or contractor represented in an organization's HR recruitment and delivery workflows; their vetting and onboarding belong to that organization.
_Avoid_: Global candidate pool

**HR project**:
A project managed by the existing HR product, including its managers and talent assignments. It is distinct from a future standalone Projects product.

**HR invoice**:
A staff, talent or project invoice handled by the existing HR product. It is distinct from platform subscription billing and future Finance invoices.

**Managed session**:
A revocable sign-in on one browser or device for a global user, independent of organization selection.
_Avoid_: Organization session

**Platform grant**:
An explicit assignment of platform authority to a global user, independent of HR roles or organization ownership.
_Avoid_: HR super-admin upgrade

**Platform assurance**:
Recent verification of a platform operator's additional authentication factor for one managed session.
_Avoid_: HR permission, permanent MFA bypass

**Product activation**:
An organization's enabled use of an available product. Activation alone grants no member access and is distinct from a commercial subscription.
_Avoid_: Member assignment, paid subscription

**Product assignment**:
An explicit grant of one product's access to an organization member through an organization-owned product role.
_Avoid_: Membership, employment profile

**Product role template**:
A versioned product default from which organizations create their own role copies. Publishing a new version does not change existing copies.
_Avoid_: Shared organization role

**Product role instance**:
An organization's own named set of permissions within one product, copied from a template or created locally.
_Avoid_: Global role, universal administrator

**Product plan**:
A versioned commercial offer for one product, defining its price, seat capacity and feature allowances.
_Avoid_: Product role, permission template

**Product subscription**:
An organization's commercial access to one product under a selected plan and billing period.
_Avoid_: Product activation, member assignment

**Product seat**:
Capacity for one active product assignment held by an active organization member.
_Avoid_: Invitation reservation, global user limit

**Feature entitlement**:
A product subscription's allowance to use a feature, separate from a member's authority to perform actions within it.
_Avoid_: HR permission, organization role

**Subscription invoice**:
The organization's request for payment for a product subscription, including its seats and metered usage.
_Avoid_: HR invoice, Finance invoice

**Metered usage**:
Successfully created HR projects or recruitment job postings, and successful AI requests, counted within the organization's product billing period.
_Avoid_: Existing record count, attempted creation

**AI request**:
One user action answered by AI (one draft, one CV, one receipt), however many provider calls it took. The unit of an organization's monthly AI cap.
_Avoid_: Token, API call

**Pinned answer**:
An "Ask your data" answer a person has put on their own admin dashboard, up to 8. It keeps the question's plan, never the numbers, and shows today's figures with no AI request.
_Avoid_: PIN (that is a code), widget, saved report

**Payroll**:
One organization's pay for one month, prepared, approved and paid together. It is the HR plan feature `hr.payroll`, behind a platform switch that starts off (see "Payroll" in `DESIGN.md`).
_Avoid_: Pay run, salary batch

**Payslip**:
One person's pay in one payroll: what they earned, what was taken off and what they take home. HR works on it in a draft; the person sees theirs once they are paid.
_Avoid_: Pay stub, salary statement

**Take-home pay**:
What a person is left with after PAYE, pension, housing fund and other deductions. The API calls it `net`.
_Avoid_: Net pay (on screen)

**Paid outside**:
Paid by the organization itself, not from the payroll wallet. The person still gets a payslip.
_Avoid_: Manual payment, excluded (someone left out of payroll gets no payslip)

**Pay again**:
A preparer's request to repeat payments that failed. It makes new payments, once someone other than the asker approves them.
_Avoid_: Retry

**On hold**:
A payroll being paid that is sending nothing for now, for a reason it names. It goes on by itself.
_Avoid_: Failed, paused

**Preparer / approver**:
The person who submits a payroll, and the different person who approves it. An owner may be both only while nobody else in the organization can approve.
_Avoid_: HR admin (that alone gives no access to pay)

**Bank change**:
A person's request to be paid into a different bank account. It waits until someone else with payroll access decides; until then the old account is paid.
_Avoid_: Profile edit

**Payroll wallet**:
An organization's own account at FairsurePay that its payrolls are paid from. The organization sends money to it by bank transfer; STECHAD never holds the money.
_Avoid_: Balance, STECHAD account

**Wallet application**:
The company, director, documents and company bank account that STECHAD checks before a payroll wallet is opened. An organization owner or admin submits it.
_Avoid_: KYC (on screen), onboarding, registration

**Company bank account**:
The one account that money left in the wallet can be sent back to. Only STECHAD changes it. The API calls it `withdrawal_account`.
_Avoid_: Withdrawal account (on screen)

**Withdrawal**:
Money sent from the payroll wallet back to the company bank account. One person asks for it and another approves it, in Payroll or, as an owner, in Organization settings. An owner may do both only while nobody else could approve it.
_Avoid_: Refund, payout

**Payroll fee**:
What an organization pays STECHAD for each person paid from its payroll wallet, on its next subscription invoice. FairsurePay's charge for each transfer is a transfer fee, and comes out of the wallet.
_Avoid_: Commission, transfer fee

**Frozen wallet**:
A payroll wallet STECHAD has stopped payments from. Money sent to it still arrives.
_Avoid_: Suspended (that is an organization), closed (that is for good)
