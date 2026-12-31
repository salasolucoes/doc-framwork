import { memo } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

interface MarkdownViewProps {
  source: string
}

// Links internos no formato (03-architecture.html) são convertidos
// para o hash da SPA, ex.: (#/03-architecture)
function normalizeHtmlLinks(source: string): string {
  return source.replace(/\]\(([^)#]+?)\.html\)/g, '](#/$1)')
}

export const MarkdownView = memo(function MarkdownView({
  source,
}: MarkdownViewProps) {
  return (
    <div className="markdown-body">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>
        {normalizeHtmlLinks(source)}
      </ReactMarkdown>
    </div>
  )
})
