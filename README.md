# doc-framwork

App de visualização da documentação do projeto
[salasolucoes/framework](https://github.com/salasolucoes/framework).

As páginas markdown ficam em `src/doc` e são carregadas via
`import.meta.glob` (com a query `?raw`). A navegação usa hash
(`#/01-introduction`), e links internos do markdown (ex.:
`02-installation.html`) são convertidos automaticamente para o hash.

Stack: React 19 + TypeScript + Vite, `react-markdown` + `remark-gfm`.

## Scripts

- `npm run dev` — dev server
- `npm run build` — build de produção
- `npm run preview` — preview da build
- `npm run lint` — ESLint
