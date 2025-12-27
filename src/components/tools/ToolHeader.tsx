/**
 * ToolHeader Component
 * Displays tool name and description
 */

interface ToolHeaderProps {
  title: string;
  description: string;
}

export function ToolHeader({ title, description }: ToolHeaderProps) {
  return (
    <div className="mb-4">
      <h1 className="text-2xl font-extrabold text-gray-900 dark:text-gray-100">
        {title}
      </h1>
      {/* <p className="text-gray-600 dark:text-gray-400">
        {description}
      </p> */}
    </div>
  );
}
