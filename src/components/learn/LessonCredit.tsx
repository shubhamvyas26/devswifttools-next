import type { Source } from '@/lib/learn/types';

/** Required attribution for lessons built on an outside source. */
export default function LessonCredit({ source }: { source: Source }) {
  return (
    <aside className="learn-credit">
      Based on <a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a>
      {source.author ? ` by ${source.author}` : ''}, {source.licence}. Rewritten for DevSwiftTools.
    </aside>
  );
}
