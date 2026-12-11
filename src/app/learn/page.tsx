import { PageHead, PageFrame } from '@/components/common/PageHead';
import { Footer } from '@/components/common/Footer';
import Shelves from '@/components/learn/Shelves';
import LearnShowcase from '@/components/learn/LearnShowcase';
import { loadDirectories, loadSubjects, interviewStops } from '@/lib/learn/load';

export const metadata = {
  title: 'Learn',
  description: 'Free lessons and the best free resources on the web, by subject: DSA, system design, Go, JavaScript, networking, databases and more.',
  alternates: { canonical: '/learn' },
};

export default function LearnPage() {
  return (
    <div className="dst">
      <PageFrame>
        <PageHead title="Learn" claim="Free lessons and the best free resources on the web, by subject." />
        <LearnShowcase stops={interviewStops()} />
        <Shelves subjects={loadSubjects()} directories={loadDirectories()} />
      </PageFrame>
      <Footer />
    </div>
  );
}
