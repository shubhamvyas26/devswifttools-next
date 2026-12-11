import type { Metadata } from 'next';
import { PageHead, PageFrame } from '@/components/common/PageHead';
import { Footer } from '@/components/common/Footer';
import InterviewMap, { type MapSubject, type LessonRef } from '@/components/learn/InterviewMap';
import { interviewStops, loadSubjects } from '@/lib/learn/load';

export const metadata: Metadata = {
  title: 'Interview path',
  description: 'Everything interviews test, in the order to learn it: your language, DSA, LLD, system design, databases, networking, OS and concurrency, APIs, security and testing.',
  alternates: { canonical: 'https://www.devswifttools.com/interview' },
};

export default function InterviewPage() {
  const all = loadSubjects();
  const subjects: Record<string, MapSubject> = Object.fromEntries(all.map((s) => [
    s.id, { id: s.id, title: s.title, href: s.href, lessons: s.modules.flatMap((m) => m.lessons.map((l) => l.href)) },
  ]));
  // Titles for "Continue", "In progress" and "Recently read"; read state itself stays in the browser.
  const lessons: Record<string, LessonRef> = Object.fromEntries(all.flatMap((s) => s.modules.flatMap((m) => m.lessons.map((l) => [l.href, { title: l.title, subject: s.title }]))));
  return (
    <div className="dst">
      <PageFrame>
        <PageHead title="Interview path" claim="Everything interviews test, in the order to learn it." />
        <InterviewMap stops={interviewStops()} subjects={subjects} lessons={lessons} />
      </PageFrame>
      <Footer />
    </div>
  );
}
