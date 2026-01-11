import QuestionForm from '@/components/interview/question/QuestionForm'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'

export const metadata = {
  title: 'Ask a Question - Interview Prep | DevSwiftTools',
  description: 'Submit a new interview question to the community',
}

export default function NewQuestionPage() {
  return (
    <div className="max-w-360 mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-4">
        <Link
          href="/interview/community"
          className="inline-flex items-center gap-2 text-sm text-gray-600 hover:text-indigo-700 mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Community</span>
        </Link>
        <h1 className="text-3xl font-bold ">Ask a Question</h1>
        <p className="text-gray-600 mt-2">
          Share an interview question with the community. Your question will be reviewed by moderators before being published.
        </p>
      </div>

      {/* Form */}
      <div className="">
        <QuestionForm />
      </div>

      {/* Guidelines */}
      <div className="mt-8 bg-blue-50 border border-blue-200 rounded-lg p-6">
        <h2 className="text-lg font-semibold text-blue-900 mb-2">
          Guidelines
        </h2>
        <ul className="space-y-2 text-sm text-blue-800">
          <li>• Write a clear and concise question title</li>
          <li>• Provide context and details in the description</li>
          <li>• Use markdown formatting for code examples</li>
          <li>• Add relevant tags to help others find your question</li>
          <li>• Be respectful and professional</li>
        </ul>
      </div>
    </div>
  )
}
