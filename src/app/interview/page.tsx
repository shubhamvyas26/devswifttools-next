import type { Metadata } from 'next';
import { PageHead, PageFrame } from '@/components/common/PageHead';
import { Footer } from '@/components/common/Footer';
import OptIn from '@/components/prep/OptIn';
import HubSections from '@/components/prep/HubSections';
import Downloads from '@/components/prep/Downloads';
import { getPrep } from '@/lib/prep/load.ts';

export const metadata: Metadata = {
  title: 'Interview prep',
  description: 'Data structures, algorithms and system design for interviews, taught from zero with code you can watch run.',
  alternates: { canonical: 'https://devswifttools.com/interview' },
};

export default function InterviewHub() {
  const sections = getPrep().sections
    .map((s) => ({ id: s.id, title: s.title, blurb: s.blurb, stops: s.stops, count: Object.keys(s.articles).length }))
    .filter((s) => s.count > 0);
  return (
    <div className="dst">
      <PageFrame>
        <PageHead title="Interview prep" claim="Data structures, algorithms and system design, explained from zero, one chapter at a time." />
        <OptIn />
        {sections.length > 0 && (
          <section aria-labelledby="sections-h">
            <div className="section-h"><h2 id="sections-h">Sections</h2></div>
            <HubSections sections={sections} />
          </section>
        )}
        <Downloads />
      </PageFrame>
      <Footer />
    </div>
  );
}
