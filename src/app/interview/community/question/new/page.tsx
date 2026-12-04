import QuestionForm from '@/components/interview/question/QuestionForm'
import { PageHead, PageFrame } from '@/components/common/PageHead'

export const metadata = {
  title: 'Ask a Question - Interview Prep | DevSwiftTools',
  description: 'Submit a new interview question to the community',
}

export default function NewQuestionPage() {
  return (
    <PageFrame>
      <PageHead
        crumbs={[
          { href: '/interview', label: 'Interview board' },
          { href: '/interview/community', label: 'Community questions' },
          { href: '/interview/community/question/new', label: 'Post a question' },
        ]}
        title="Post a question"
        claim="Share a question you were asked. An answer is optional; Markdown and code blocks work."
      />
      <QuestionForm />
      <section className="tool-notes" aria-label="Guidelines">
        <h2>Before you submit</h2>
        <div className="notes">
          <div><h3>A clear title</h3><p>Write it the way the interviewer asked it, in one line.</p></div>
          <div><h3>Context helps</h3><p>Say what the interviewer was probing for, and use Markdown for code.</p></div>
          <div><h3>Tags find readers</h3><p>Add a few precise tags so people preparing for the same topic find it.</p></div>
        </div>
      </section>
    </PageFrame>
  )
}
