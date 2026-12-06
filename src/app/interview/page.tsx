import type { Metadata } from 'next';
import { PageHead, PageFrame } from '@/components/common/PageHead';
import { Footer } from '@/components/common/Footer';
import InterviewMap, { type MapSubject } from '@/components/learn/InterviewMap';
import { interviewStops, loadSubjects } from '@/lib/learn/load';

export const metadata: Metadata = {
  title: 'Interview path',
  description: 'Everything interviews test, in the order to learn it: your language, DSA, LLD, system design, databases, networking, OS and concurrency.',
  alternates: { canonical: 'https://devswifttools.com/interview' },
};

export default function InterviewPage() {
  const subjects: Record<string, MapSubject> = Object.fromEntries(loadSubjects().map((s) => [
    s.id, { id: s.id, title: s.title, href: s.href, lessons: s.modules.flatMap((m) => m.lessons.map((l) => l.href)) },
  ]));
  return (
    <div className="dst">
      <PageFrame>
        <PageHead title="Interview path" claim="Everything interviews test, in the order to learn it." />
        <InterviewMap stops={interviewStops()} subjects={subjects} />
      </PageFrame>
      <Footer />
    </div>
  );
}
