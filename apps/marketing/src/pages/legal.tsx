import { Mail } from 'lucide-react';
import { SmartLink } from '../components/ui';
import { eyebrow, textLink, wrap } from '../components/styles';
import { usePage } from '../lib/page';
import { brand } from '../content/site';
import { LEGAL_EFFECTIVE, TERMS_VERSION, privacy, terms, type LegalDocument } from '../content/legal';

// One reading page per legal document: a contents list beside the text on wide screens, above it on phones.
function LegalPage({ doc, other }: { doc: LegalDocument; other: { to: string; label: string } }) {
  usePage(`${doc.title} | ${brand.suite}`, doc.lead);
  const id = 'legal-title';
  return <article aria-labelledby={id} className={`${wrap} py-16 md:py-20`}>
    <header className="m-enter max-w-3xl">
      <p className={eyebrow}>{doc.kicker}</p>
      <h1 id={id} className="mt-4 font-montserrat text-4xl font-extrabold tracking-tight text-text-main md:text-5xl">{doc.title}</h1>
      <p className="mt-4 text-sm font-semibold text-text-muted">Version {TERMS_VERSION} · Effective {LEGAL_EFFECTIVE}</p>
      <p className="mt-6 text-lg leading-relaxed text-text-muted">{doc.lead}</p>
    </header>
    <div className="mt-12 grid gap-12 lg:grid-cols-[14rem_1fr]">
      <nav aria-label="On this page" className="lg:sticky lg:top-24 lg:self-start">
        <p className="text-sm font-semibold text-text-main">On this page</p>
        <ol className="mt-3 space-y-2 text-sm">{doc.sections.map((section) => <li key={section.id}><a className="text-text-muted hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" href={`#${section.id}`}>{section.title}</a></li>)}</ol>
        <p className="mt-6 text-sm"><SmartLink className={textLink} to={other.to}>{other.label}</SmartLink></p>
      </nav>
      <div className="max-w-3xl space-y-10">
        {doc.sections.map((section) => <section key={section.id} id={section.id} aria-labelledby={`${section.id}-heading`} className="scroll-mt-24">
          <h2 id={`${section.id}-heading`} className="font-montserrat text-2xl font-bold text-text-main">{section.title}</h2>
          {section.paragraphs.map((paragraph) => <p key={paragraph} className="mt-3 leading-relaxed text-text-muted">{paragraph}</p>)}
          {section.points && <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-text-muted marker:text-primary">{section.points.map((point) => <li key={point}>{point}</li>)}</ul>}
          {section.id === 'contact' && <p className="mt-3 flex items-center gap-2"><Mail className="h-4 w-4 text-primary" aria-hidden /><a className={textLink} href={`mailto:${brand.email}`}>{brand.email}</a></p>}
        </section>)}
      </div>
    </div>
  </article>;
}

export const TermsPage = () => <LegalPage doc={terms} other={{ to: '/privacy', label: 'Read the Privacy Policy' }} />;
export const PrivacyPage = () => <LegalPage doc={privacy} other={{ to: '/terms', label: 'Read the Terms and Conditions' }} />;
