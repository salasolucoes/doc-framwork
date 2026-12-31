import { useEffect, useState } from 'react'
import { docs } from './docs'
import { MarkdownView } from './components/MarkdownView'
import './App.css'

function slugFromHash(): string | null {
  const match = /#\/?([a-z0-9-]+)/.exec(window.location.hash)
  return match ? match[1] : null
}

export default function App() {
  const [slug, setSlug] = useState<string>(
    () => slugFromHash() ?? docs[0]?.slug ?? '',
  )

  useEffect(() => {
    const onHashChange = () => {
      const next = slugFromHash()
      if (next && docs.some((d) => d.slug === next)) {
        setSlug(next)
      }
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const current = docs.find((d) => d.slug === slug) ?? docs[0]

  if (!current) {
    return (
      <main className="docs-content">
        <p>Nenhum documento encontrado.</p>
      </main>
    )
  }

  return (
    <div className="docs-layout">
      <aside className="docs-sidebar">
        <a
          className="docs-sidebar__brand"
          href="https://github.com/salasolucoes/framework"
        >
          <span className="docs-sidebar__logo">SF</span>
          <span>Sala Framework Docs</span>
        </a>
        <nav className="docs-sidebar__nav">
          {docs.map((d) => (
            <a
              key={d.slug}
              href={`#/${d.slug}`}
              className={d.slug === current.slug ? 'active' : undefined}
            >
              {d.title}
            </a>
          ))}
        </nav>
      </aside>
      <main className="docs-content">
        <MarkdownView source={current.content} />
      </main>
    </div>
  )
}
