import type { Metadata } from 'next';
import { PageHead, PageFrame } from '@/components/common/PageHead';
import { Footer } from '@/components/common/Footer';
import Link from '@/components/common/Link';
import QuizApp from '@/components/quiz/QuizApp';
import { QUIZ_REPO } from '@/lib/quiz/data';

export const metadata: Metadata = {
  title: 'Quiz: Go, JavaScript, Node.js, system design and everyday topics',
  description: 'Free quiz rounds on Go, JavaScript, Node.js, system design, LLD, networking, databases, cloud and AI, plus general knowledge, science, history, geography and sports. Code questions, hints and detailed explanations.',
  alternates: { canonical: 'https://www.devswifttools.com/quiz' },
};

// Static on purpose: the questions come from jsDelivr and scores stay in the browser, so a visit costs no Worker request.
export default function QuizPage() {
  return (
    <div className="dst">
      <PageFrame>
        <PageHead title="Quiz" claim="Ten questions, easy to hard. Hints when you need them, and the why after every answer." />
        <QuizApp />
        <section className="qz-about" aria-labelledby="qz-about">
          <h2 id="qz-about">How it works</h2>
          <p>Pick a category and you get ten questions drawn at random from its whole pool: three easy, four medium, then three hard. Questions you have already seen come up last, and the answers are shuffled every time.</p>
          <p>Tech categories include code: work out what a snippet prints, or spot what&apos;s wrong with it. Every &quot;what does this print&quot; question is run before it is published, so its answer is the real output.</p>
          <p>Stuck? Show the hint: a correct answer after a hint is worth half a point. After each answer you get a detailed explanation, and a link to the matching lesson when there is one.</p>
          <p>Your scores, best rounds and streak stay in this browser. Nothing about you is sent anywhere.</p>
          <h2>Add your own questions</h2>
          <p>Every question lives in the <a href={QUIZ_REPO} target="_blank" rel="noopener noreferrer">public GitHub repository</a>. Add one with a pull request and your GitHub name appears under it. <Link href="/contribute">How to contribute</Link>.</p>
        </section>
      </PageFrame>
      <Footer />
    </div>
  );
}
