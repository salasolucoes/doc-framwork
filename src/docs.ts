const modules = import.meta.glob('./doc/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
})

export interface DocEntry {
  slug: string
  title: string
  content: string
}

function extractTitle(content: string): string {
  const match = content.match(/^#\s+(.+)$/m)
  return match ? match[1].trim() : 'Documentação'
}

export const docs: DocEntry[] = Object.entries(modules)
  .map(([path, content]) => {
    const slug = path.replace(/^.*\/doc\//, '').replace(/\.md$/, '')
    return { slug, title: extractTitle(content), content }
  })
  .sort((a, b) => a.slug.localeCompare(b.slug))
