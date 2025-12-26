export interface EditorPanelProps {
  title: string;
  codeSnippet: JSX.Element;
  buttonsDiv?: JSX.Element;
  showButtons?: boolean;
}

export function EditorPanel({ title, codeSnippet, buttonsDiv, showButtons }: EditorPanelProps) {
  return (
    <div className="flex flex-col h-full border border-slate-200/60 dark:border-white/15 rounded-xl bg-card overflow-hidden hover:shadow-sm transition-shadow duration-200">
      {/* Panel Header */}
      <div className="flex h-10 items-center justify-between px-4 py-2 border-b border-slate-200/60 dark:border-white/15">
        <span className="font-semibold text-muted-foreground uppercase tracking-wide">
          {title}
        </span>
        {showButtons && <div className="flex items-center gap-2">{buttonsDiv}</div>}
      </div>

      {/* Editor Area */}
      <div className="flex-1 relative">{codeSnippet}</div>
    </div>
  );
}
