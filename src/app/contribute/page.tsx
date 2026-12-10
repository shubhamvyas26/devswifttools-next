import type { Metadata } from 'next';
import { Footer } from '@/components/common/Footer';
import { PageHead, PageFrame } from '@/components/common/PageHead';
import Link from '@/components/common/Link';
import { ISSUES_URL, COFFEE_URL } from '@/data/site-tools';
import { QUIZ_REPO } from '@/lib/quiz/data';
import { SCHEMAS_REPO } from '@/lib/mock/schemas';

export const metadata: Metadata = {
  title: 'Contribute',
  description: 'Help build DevSwiftTools: add quiz questions and mock-data schemas on GitHub, report bugs, suggest tools, or buy me a coffee.',
  alternates: { canonical: 'https://www.devswifttools.com/contribute' },
};

const REPO = 'https://github.com/shubhamvyas26/devswifttools';
const EXAMPLE = `id: nil-channel-send
category: go
difficulty: medium            # easy | medium | hard
type: output                  # choice | output | bug
question: What happens when this program runs?
code: |
  package main

  func main() {
  	var ch chan int
  	ch <- 1
  }
lang: go
options:
  - Panics with "send on nil channel"
  - "Blocks forever (fatal error: all goroutines are asleep - deadlock!)"
  - Compile error
  - Sends 1 and exits
answer: 1                     # position of the right option, counting from 0
hint: A nil channel is never ready for anything.
explanation: |
  A nil channel is never ready, so the send blocks forever...
learn: /learn/go              # optional: a lesson on this site
author: your-github-name`;

// Static on purpose (see scripts/static-pages.ts MUST_BE_STATIC).
export default function ContributePage() {
  return (
    <div className="dst">
      <PageFrame>
        <PageHead title="Contribute" claim="DevSwiftTools is built in the open. Here's how to help." />
        <div className="read solo">
          <article className="prose">
            <h2 style={{ marginTop: 0 }}>Add quiz questions</h2>
            <p>Every question in the <Link href="/quiz">quiz</Link> is a small YAML file in the <a href={QUIZ_REPO} target="_blank" rel="noopener noreferrer">public GitHub repository</a>. Add one with a pull request and it goes live on the site once it is merged, with your GitHub name under it.</p>
            <h3>Three kinds of question</h3>
            <ul>
              <li><b>choice</b>: a question and four answers.</li>
              <li><b>output</b>: a code snippet; the answers are what it might print. Go and JavaScript snippets are run before merging, so the marked answer must be the real output.</li>
              <li><b>bug</b>: a code snippet; the answers describe what might be wrong with it.</li>
            </ul>
            <h3>One file per question</h3>
            <p>Put it at <code>quiz/&lt;tech|everyday&gt;/&lt;category&gt;/&lt;id&gt;.yaml</code>. The file name is the id: lowercase words joined by <code>-</code>.</p>
            <pre><code>{EXAMPLE}</code></pre>
            <h3>Steps</h3>
            <ol>
              <li>Fork <a href={REPO} target="_blank" rel="noopener noreferrer">the repository</a> and add your file.</li>
              <li>Check it: <code>npm install</code>, then <code>npm test</code> and <code>npm run quiz:check</code>. For code questions, <code>npm run quiz:run</code> runs them (needs Go and Node).</li>
              <li>Open a pull request. The same checks run there. Don&apos;t edit <code>quiz/dist/</code>: it is rebuilt when your pull request is merged.</li>
            </ol>
            <h3>What makes a good question</h3>
            <ul>
              <li>One clearly right answer, and wrong ones that are tempting, not silly.</li>
              <li>No trick wording. The difficulty is in the subject, not the sentence.</li>
              <li>Current versions: today&apos;s Go, JavaScript and Node.js behaviour.</li>
              <li>Short code, under about 15 lines.</li>
              <li>A hint that nudges without giving the answer away.</li>
              <li>An explanation that says why the answer is right and why the tempting wrong one is wrong.</li>
              <li>Your own words. Don&apos;t copy questions from other quiz sites or books.</li>
            </ul>
            <p>Found a wrong answer? Use <b>Wrong? Report it</b> under the question, or <a href={`${REPO}/issues/new?template=wrong-quiz-answer.yml`} target="_blank" rel="noopener noreferrer">open an issue</a>.</p>

            <h2>Add a mock-data schema</h2>
            <p>The ready-made schemas in the <Link href="/tools/mock-data-generator">Mock Data Generator</Link> and <Link href="/tools/sample-data">Sample Data Files</Link> also live on GitHub. A schema is one JSON record with <code>{'{{token}}'}</code> placeholders, such as <code>{'"email": "{{email}}"'}</code>. Add a file under <a href={SCHEMAS_REPO} target="_blank" rel="noopener noreferrer"><code>schemas/</code></a>, rebuild the index as <code>CONTRIBUTING.md</code> describes, and open a pull request.</p>

            <h2>Other ways to help</h2>
            <ul>
              <li><a href={ISSUES_URL} target="_blank" rel="noopener noreferrer">Report a bug</a>: say which page, what you did and what happened.</li>
              <li><Link href="/feedback">Suggest a tool</Link> you wish existed.</li>
              <li>Star the <a href={REPO} target="_blank" rel="noopener noreferrer">repository</a> and share the site with a friend.</li>
              <li><a href={COFFEE_URL} target="_blank" rel="noopener noreferrer">Buy me a coffee</a>. The site is free and stays free; every cup pays for hosting and a few more tools :)</li>
            </ul>
          </article>
        </div>
      </PageFrame>
      <Footer />
    </div>
  );
}
