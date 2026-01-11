interface TopicBadgeProps {
  topic: string
  subTopic?: string | null
}

export default function TopicBadge({ topic, subTopic }: TopicBadgeProps) {
  return (
    <span className="px-2.5 py-0.5 text-xs font-medium rounded-full bg-blue-100 text-blue-800 border border-blue-200">
      {topic}
      {subTopic && ` / ${subTopic}`}
    </span>
  )
}
