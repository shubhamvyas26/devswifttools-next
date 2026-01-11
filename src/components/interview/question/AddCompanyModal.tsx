'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { toast } from 'sonner'
import { X, Plus, Building2 } from 'lucide-react'
import CompanyAutocomplete from '../shared/CompanyAutocomplete'

interface AddCompanyModalProps {
  questionId: string
  currentCompanies: any[]
  onClose: () => void
  onSuccess?: (companies: any[]) => void
}

export default function AddCompanyModal({
  questionId,
  currentCompanies,
  onClose,
  onSuccess
}: AddCompanyModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [companyName, setCompanyName] = useState('')
  const [role, setRole] = useState('')
  const [year, setYear] = useState(new Date().getFullYear())
  const { data: session } = useSession()
  const router = useRouter()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!session?.user) {
      toast.error('Please sign in to add companies')
      router.push('/login')
      return
    }

    if (!companyName.trim()) {
      toast.error('Please select a company')
      return
    }

    setIsSubmitting(true)

    try {
      const response = await fetch(`/api/interview/questions/${questionId}/companies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          company: {
            name: companyName.trim(),
            role: role.trim() || undefined,
            year: year
          }
        })
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to add company')
      }

      const data = await response.json()

      toast.success('Company added successfully!')

      if (onSuccess) {
        onSuccess(data.companies)
      }

      // Refresh the page to show updated companies
      router.refresh()

      // Close modal after short delay
      setTimeout(() => {
        onClose()
      }, 500)

    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to add company')
      console.error(error)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-50 dark:bg-indigo-900/30 rounded-lg">
              <Building2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-gray-100">
                Add Company
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Add a company where this question was asked
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-slate-600 dark:text-slate-400" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Company Name */}
          <div>
            <label htmlFor="company" className="block text-sm font-medium text-slate-900 dark:text-gray-100 mb-2">
              Company Name *
            </label>
            <CompanyAutocomplete
              value={companyName}
              onChange={setCompanyName}
              placeholder="Search for a company..."
            />
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
              Start typing to search from popular companies
            </p>
          </div>

          {/* Role */}
          <div>
            <label htmlFor="role" className="block text-sm font-medium text-slate-900 dark:text-gray-100 mb-2">
              Role / Position (Optional)
            </label>
            <input
              id="role"
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors text-slate-900 dark:text-gray-100"
              placeholder="e.g., Software Engineer, Product Manager"
            />
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
              The role this question was asked for
            </p>
          </div>

          {/* Year */}
          <div>
            <label htmlFor="year" className="block text-sm font-medium text-slate-900 dark:text-gray-100 mb-2">
              Year
            </label>
            <input
              id="year"
              type="number"
              min={2000}
              max={2100}
              value={year}
              onChange={(e) => setYear(parseInt(e.target.value))}
              className="w-full px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors text-slate-900 dark:text-gray-100"
            />
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
              When was this question asked?
            </p>
          </div>

          {/* Current Companies Info */}
          {currentCompanies && currentCompanies.length > 0 && (
            <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700">
              <p className="text-sm font-medium text-slate-900 dark:text-gray-100 mb-2">
                Companies already added:
              </p>
              <div className="flex flex-wrap gap-2">
                {currentCompanies.map((company: any, idx: number) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-3 py-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-full text-xs text-slate-700 dark:text-slate-300"
                  >
                    <Building2 className="w-3 h-3" />
                    {company.name || company}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !companyName.trim()}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Adding...
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  Add Company
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
