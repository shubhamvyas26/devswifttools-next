import { PageFrame } from '@/components/common/PageHead';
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
  const subjects = loadSubjects();
  const lessons = subjects.reduce((n, s) => n + s.modules.reduce((m, md) => m + md.lessons.length, 0), 0);
  return (
    <div className="dst">
      <PageFrame>
        <div className="catalog">
          <div className="cat-hero">
            <header className="cat-head">
              <div className="cat-title">
                <h1>Learn</h1>
                <span className="cat-count">{lessons} lessons</span>
              </div>
              <p>Free lessons and the best free resources on the web, by subject.</p>
            </header>
            <section className="cat-feat-wrap" aria-labelledby="learn-feat-h">
              <h2 id="learn-feat-h" className="cat-sec">Featured</h2>
              <LearnShowcase stops={interviewStops()} />
            </section>
          </div>
          <section className="cat-all" aria-labelledby="learn-all-h">
            <div className="cat-all-head"><h2 id="learn-all-h" className="cat-sec">All subjects</h2></div>
            <Shelves subjects={subjects} directories={loadDirectories()} />
          </section>
        </div>
      </PageFrame>
      <Footer />
    </div>
  );
}
