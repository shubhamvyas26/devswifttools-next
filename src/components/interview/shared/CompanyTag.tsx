interface CompanyTagProps {
  company: {
    name: string
    role?: string
    year?: number
  }
}

export default function CompanyTag({ company }: CompanyTagProps) {
  return (
    <span className="px-2.5 py-0.5 text-xs font-medium rounded-full bg-purple-100 text-purple-800 border border-purple-200">
      {company.name}
      {company.role && ` - ${company.role}`}
      {company.year && ` (${company.year})`}
    </span>
  )
}
