'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { toast } from 'sonner'
import { Building2, Plus, X } from 'lucide-react'
import AddCompanyModal from './AddCompanyModal'
import CompanyTag from '../shared/CompanyTag'

interface CompanyManagementProps {
  questionId: string
  initialCompanies: any[]
  isAuthor?: boolean
}

export default function CompanyManagement({
  questionId,
  initialCompanies,
  isAuthor = false
}: CompanyManagementProps) {
  const [companies, setCompanies] = useState(initialCompanies)
  const [showAddModal, setShowAddModal] = useState(false)
  const [removingCompany, setRemovingCompany] = useState<string | null>(null)
  const { data: session } = useSession()
  const router = useRouter()

  const canManage = session?.user && (isAuthor || session.user.role === 'admin')

  const handleRemoveCompany = async (companyName: string) => {
    if (!canManage) {
      toast.error('You do not have permission to remove companies')
      return
    }

    if (!confirm(`Remove ${companyName} from this question?`)) {
      return
    }

    setRemovingCompany(companyName)

    try {
      const response = await fetch(`/api/interview/questions/${questionId}/companies`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ companyName })
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to remove company')
      }

      const data = await response.json()

      setCompanies(data.companies)
      toast.success('Company removed successfully')
      router.refresh()

    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to remove company')
      console.error(error)
    } finally {
      setRemovingCompany(null)
    }
  }

  const handleAddSuccess = (newCompanies: any[]) => {
    setCompanies(newCompanies)
  }

  return (
    <div className="space-y-3">
      {/* Companies List */}
      {companies && companies.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {companies.map((company: any, idx: number) => {
            const companyName = company.name || company
            const isRemoving = removingCompany === companyName

            return (
              <div key={idx} className="relative group">
                <CompanyTag company={company} />

                {/* Remove button (only for author/admin) */}
                {canManage && (
                  <button
                    onClick={() => handleRemoveCompany(companyName)}
                    disabled={isRemoving}
                    className="absolute -top-2 -right-2 p-1 bg-red-500 hover:bg-red-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-50 shadow-lg"
                    title="Remove company"
                  >
                    {isRemoving ? (
                      <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <X className="w-3 h-3" />
                    )}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Add Company Button */}
      {session?.user && (
        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium rounded-lg transition-colors border border-slate-200 dark:border-slate-700"
        >
          <Plus className="w-4 h-4" />
          Add Company
        </button>
      )}

      {!session?.user && (
        <div className="text-sm text-slate-500 dark:text-slate-400 italic">
          Sign in to add companies where this question was asked
        </div>
      )}

      {/* Add Company Modal */}
      {showAddModal && (
        <AddCompanyModal
          questionId={questionId}
          currentCompanies={companies}
          onClose={() => setShowAddModal(false)}
          onSuccess={handleAddSuccess}
        />
      )}
    </div>
  )
}
