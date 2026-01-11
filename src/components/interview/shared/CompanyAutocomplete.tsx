'use client'

import { useState, useRef, useEffect } from 'react'
import { searchCompanies, type Company } from '@/lib/companies'
import { Building2, X } from 'lucide-react'
import Image from 'next/image'

interface CompanyAutocompleteProps {
  value: string
  onChange: (company: string) => void
  onCompanySelect?: (company: Company) => void
  placeholder?: string
  className?: string
}

export default function CompanyAutocomplete({
  value,
  onChange,
  onCompanySelect,
  placeholder = 'Search companies...',
  className = '',
}: CompanyAutocompleteProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState(value)
  const [filteredCompanies, setFilteredCompanies] = useState<Company[]>([])
  const [selectedIndex, setSelectedIndex] = useState(0)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Filter companies based on search query
  useEffect(() => {
    const companies = searchCompanies(searchQuery)
    setFilteredCompanies(companies)
  }, [searchQuery])

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setSearchQuery(value)
    onChange(value)
    setIsOpen(true)
    setSelectedIndex(0)
  }

  const handleSelectCompany = (company: Company) => {
    setSearchQuery(company.name)
    onChange(company.name)
    onCompanySelect?.(company)
    setIsOpen(false)
  }

  const handleClear = () => {
    setSearchQuery('')
    onChange('')
    setIsOpen(false)
    inputRef.current?.focus()
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen) {
      if (e.key === 'ArrowDown') {
        setIsOpen(true)
      }
      return
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setSelectedIndex(prev =>
          prev < filteredCompanies.length - 1 ? prev + 1 : 0
        )
        break
      case 'ArrowUp':
        e.preventDefault()
        setSelectedIndex(prev =>
          prev > 0 ? prev - 1 : filteredCompanies.length - 1
        )
        break
      case 'Enter':
        e.preventDefault()
        if (filteredCompanies[selectedIndex]) {
          handleSelectCompany(filteredCompanies[selectedIndex])
        }
        break
      case 'Escape':
        setIsOpen(false)
        break
    }
  }

  return (
    <div ref={wrapperRef} className={`relative ${className}`}>
      <div className="relative">
        <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
        <input
          ref={inputRef}
          type="text"
          value={searchQuery}
          onChange={handleInputChange}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full pl-10 pr-10 py-2 border border-slate-200/60 dark:border-white/15 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={handleClear}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Dropdown */}
      {isOpen && filteredCompanies.length > 0 && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-64 overflow-y-auto">
          {filteredCompanies.map((company, index) => (
            <button
              key={company.name}
              type="button"
              onClick={() => handleSelectCompany(company)}
              className={`w-full px-4 py-3 flex items-center gap-3 hover:bg-gray-50 transition-colors ${
                index === selectedIndex ? 'bg-blue-50' : ''
              }`}
            >
              {/* Company Logo */}
              <div className="flex-shrink-0 w-8 h-8 rounded-lg border border-gray-200 overflow-hidden bg-white flex items-center justify-center">
                {/* {
                  company.logo && <Image
                  src={company.logo}
                  alt={company.name}
                  width={32}
                  height={32}
                  className="object-contain"
                  onError={(e) => {
                    // Fallback to initials if logo fails to load
                    const target = e.target as HTMLImageElement
                    target.style.display = 'none'
                    target.nextElementSibling?.classList.remove('hidden')
                  }}
                />
                } */}
                <span className="hidden text-xs font-semibold text-gray-600">
                  {company.name.substring(0, 2).toUpperCase()}
                </span>
              </div>

              {/* Company Name */}
              <div className="flex-1 text-left">
                <p className="text-sm font-medium text-gray-900">
                  {company.name}
                </p>
                <p className="text-xs text-gray-500 capitalize">
                  {company.category}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* No results */}
      {isOpen && searchQuery && filteredCompanies.length === 0 && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg p-4">
          <p className="text-sm text-gray-600 text-center">
            No companies found for "{searchQuery}"
          </p>
          <p className="text-xs text-gray-500 text-center mt-1">
            You can still type and use this company name
          </p>
        </div>
      )}
    </div>
  )
}
