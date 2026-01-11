interface DifficultyBadgeProps {
  difficulty: string
}

export default function DifficultyBadge({ difficulty }: DifficultyBadgeProps) {
  const colors = {
    easy: 'bg-green-100 text-green-800 border-green-200',
    medium: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    hard: 'bg-red-100 text-red-800 border-red-200',
  }

  const color = colors[difficulty.toLowerCase() as keyof typeof colors] || colors.medium

  return (
    <span className={`px-2.5 py-0.5 text-xs font-medium rounded-full border ${color}`}>
      {difficulty.charAt(0).toUpperCase() + difficulty.slice(1)}
    </span>
  )
}
