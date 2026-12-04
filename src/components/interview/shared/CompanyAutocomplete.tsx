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
        <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: "var(--dim)" }} />
        <input
          ref={inputRef}
          type="text"
          value={searchQuery}
          onChange={handleInputChange}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="ctl" style={{ paddingLeft: 36, paddingRight: 36 }}
        />
        {searchQuery && (
          <button
            type="button"
            onClick={handleClear}
            className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: "var(--dim)" }} aria-label="Clear company"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Dropdown */}
      {isOpen && filteredCompanies.length > 0 && (
        <div className="absolute z-50 w-full mt-1 max-h-64 overflow-y-auto menu-pop" role="listbox" aria-label="Companies">
          {filteredCompanies.map((company, index) => (
            <button
              key={company.name}
              type="button"
              onClick={() => handleSelectCompany(company)}
              role="option"
              aria-selected={index === selectedIndex}
              className="w-full px-4 py-3 flex items-center gap-3 menu-item transition-colors"
            >
              {/* Company Logo */}
              <div className="flex-shrink-0 w-8 h-8 rounded-lg overflow-hidden bg-white flex items-center justify-center">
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
                <span className="hidden text-xs font-semibold" style={{ color: "#333" }}>
                  {company.name.substring(0, 2).toUpperCase()}
                </span>
              </div>

              {/* Company Name */}
              <div className="flex-1 text-left">
                <p className="text-sm font-semibold">
                  {company.name}
                </p>
                <p className="text-xs capitalize" style={{ color: "var(--dim)" }}>
                  {company.category}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* No results */}
      {isOpen && searchQuery && filteredCompanies.length === 0 && (
        <div className="absolute z-50 w-full mt-1 p-4 menu-pop">
          <p className="text-sm text-center" style={{ color: "var(--mute)" }}>
            No companies found for "{searchQuery}"
          </p>
          <p className="text-xs text-center mt-1" style={{ color: "var(--dim)" }}>
            You can still type and use this company name
          </p>
        </div>
      )}
    </div>
  )
}
