# Dependências — Mapa Completo

## PHP (composer.json)

### Produção (`require`)

| Pacote | Versão | Tipo | Descrição | Por que |
|--------|--------|------|-----------|---------|
| `php` | ^8.4 | Runtime | PHP 8.4+ obrigatório | Strict types, readonly, enums |
| `illuminate/container` | ^12.0 | Library | Container PSR-11 + Facades | IoC container manual |
| `illuminate/config` | ^12.0 | Library | ConfigRepository | Configuração centralizada |
| `illuminate/database` | ^12.0 | Library | Eloquent + Capsule + Query Builder | ORM + DB abstraction |
| `illuminate/events` | ^12.0 | Library | Dispatcher | Event system |
| `illuminate/filesystem` | ^12.0 | Library | Filesystem adapter | Storage abstraction |
| `illuminate/http` | ^12.0 | Library | Request, Response, UploadedFile | HTTP layer |
| `illuminate/pagination` | ^12.0 | Library | Paginator + LengthAwarePaginator | Paginação |
| `illuminate/routing` | ^12.0 | Library | Router, UrlGenerator, Controller | Routing |
| `illuminate/validation` | ^12.0 | Library | Factory, Validator, Rules | Validação |
| `illuminate/view` | ^12.0 | Library | View Factory | Não usado (BladeOne) |
| `eftec/bladeone` | ^4.9 | Library | Template engine (MODE_AUTO) | Blade-like, standalone |
| `robmorgan/phinx` | ^0.13 | Library | Migrations (creation order) | DB migrations |
| `vlucas/phpdotenv` | ^5.6 | Library | .env loading | Environment config |
| `filp/whoops` | ^2.18 | Library | Error handler (dev) | Pretty errors |
| `symfony/config` | ^8.1 | Library | Config component | Phinx dependency |
| `symfony/filesystem` | ^8.1 | Library | Filesystem utilities | File operations |
| `symfony/psr-http-message-bridge` | ^7.4 | Library | PSR-7 ↔ Symfony HttpFoundation | Interop |
| `symfony/var-dumper` | ^7.4 | Library | `dump()` / `dd()` | Debugging |
| `nyholm/psr7` | ^1.8 | Library | PSR-17 factories | PSR-7 messages |
| `league/flysystem` | ^3.36 | Library | Filesystem abstraction | Storage drivers |
| `dompdf/dompdf` | ^3.1 | Library | PDF generation | Relatórios PDF |
| `sala/console` | ^1.1 | Library | Console commands (`php console`) | CLI framework |

### Desenvolvimento (`require-dev`)

| Pacote | Versão | Tipo | Descrição |
|--------|--------|------|-----------|
| `fakerphp/faker` | ^1.21 | Library | Fake data para seeds/tests |
| `laravel/pint` | ^1.32 | Tool | Code style (PSR-12 + Laravel preset) |
| `pestphp/pest` | ^3.0 | Tool | Test framework |
| `phpstan/phpstan` | ^1.12 | Tool | Static analysis (level 5) |

### Platform Config (composer.json)

```json
{
    "config": {
        "platform": {
            "php": "8.4.12"
        },
        "allow-plugins": {
            "pestphp/pest-plugin": true
        },
        "optimize-autoloader": true,
        "preferred-install": "dist",
        "sort-packages": true
    }
}
```

---

## Node.js (package.json)

### Produção (`dependencies`)

| Pacote | Versão | Descrição |
|--------|--------|-----------|
| `alpinejs` | ^3.15 | Reactive UI (~15KB gzipped) |
| `@salasolucoes/mcp` | ^1.0.0 | MCP Server (opcional, para IA) |

### Desenvolvimento (`devDependencies`)

| Pacote | Versão | Descrição |
|--------|--------|-----------|
| `vite` | ^8.1 | Build tool + dev server + HMR |
| `tailwindcss` | ^3.4 | Utility-first CSS framework |
| `postcss` | ^8.4 | CSS processor |
| `autoprefixer` | ^10.4 | Vendor prefixes automáticos |
| `laravel-vite-plugin` | ^1.0 | Integração Vite + Blade |

---

## Ecossistema Sala (Pacotes Externos)

| Pacote | Registry | GitHub | Tipo |
|--------|----------|--------|------|
| `sala/console` | Packagist `sala/console` ^1.0 | `salasolucoes/console` | PHP Console |
| `@salasolucoes/mcp` | npm `@salasolucoes/mcp` ^1.0.0 | `salasolucoes/mcp` | MCP Server |
| `sala/framework` | `composer create-project` | `salasolucoes/framework` | Boilerplate (este repo) |

### Instalação dos Pacotes Sala

```bash
# PHP Console (já incluído no framework)
composer require sala/console:^1.0

# MCP Server (opcional)
npm install -D @salasolucoes/mcp

# Configure em opencode.json / .mcp.json:
# "command": ["node", "node_modules/@salasolucoes/mcp/dist/index.js"]
```

---

## Árvore de Dependências (Resumida)

```
sala/framework
├── illuminate/container
│   └── psr/container (^1.1 | ^2.0)
├── illuminate/config
├── illuminate/database
│   ├── illuminate/container
│   ├── illuminate/contracts
│   ├── illuminate/events
│   ├── illuminate/support
│   └── nesbot/carbon (^2.0 | ^3.0)
├── illuminate/events
├── illuminate/filesystem
│   ├── illuminate/container
│   ├── illuminate/contracts
│   ├── illuminate/support
│   └── league/flysystem (^3.0)
├── illuminate/http
│   ├── illuminate/container
│   ├── illuminate/contracts
│   ├── illuminate/support
│   ├── illuminate/session
│   └── symfony/http-foundation
├── illuminate/pagination
│   ├── illuminate/container
│   ├── illuminate/contracts
│   ├── illuminate/support
│   └── illuminate/view
├── illuminate/routing
│   ├── illuminate/container
│   ├── illuminate/contracts
│   ├── illuminate/events
│   ├── illuminate/http
│   ├── illuminate/session
│   ├── illuminate/support
│   └── illuminate/view
├── illuminate/validation
│   ├── illuminate/container
│   ├── illuminate/contracts
│   ├── illuminate/support
│   ├── illuminate/translation
│   └── egulias/email-validator
├── eftec/bladeone (standalone, zero deps)
├── robmorgan/phinx
│   ├── symfony/console
│   ├── symfony/config
│   └── symfony/yaml
├── vlucas/phpdotenv
├── filp/whoops
├── symfony/config
├── symfony/filesystem
├── symfony/psr-http-message-bridge
├── symfony/var-dumper
├── nyholm/psr7
├── league/flysystem
├── dompdf/dompdf
└── sala/console
    ├── symfony/console
    ├── symfony/filesystem
    └── illuminate/* (mesmas versões)
```

### Tamanho Estimado vendor/

| Ecossistema | Tamanho aproximado |
|-------------|-------------------|
| Laravel 11 completo | ~150 MB |
| **Sala Framework** | **~40 MB** |
| Symfony 7 mínimo | ~60 MB |

---

## Versões Fixadas (Lockfile)

> Ver `composer.lock` e `package-lock.json` para versões exatas instaladas.

```bash
# Ver versões instaladas
composer show --installed
npm list --depth=0

# Ver desatualizadas
composer outdated
npm outdated

# Ver árvore de dependência específica
composer why robmorgan/phinx
npm ls alpinejs
```

---

## Atualizações

### PHP (Composer)

```bash
# Atualiza todas as libs (não o esqueleto)
composer update

# Específico
composer update sala/console
composer update "illuminate/*"
composer update --with-dependencies robmorgan/phinx

# Ver o que mudaria (dry-run)
composer update --dry-run

# Atualizar apenas patch/minor (sem major)
composer update --no-major
```

### Node (npm)

```bash
# Atualiza devDependencies (patch/minor)
npm update

# Específico
npm update tailwindcss vite alpinejs

# Major versions (cuidado - breaking changes)
npm install tailwindcss@latest vite@latest alpinejs@latest

# Ver changelog antes de major
npm view tailwindcss@latest version
npm view vite@latest version
```

---

## Vulnerabilidades e Auditoria

```bash
# Composer (PHP)
composer audit
# Saída: Found 0 vulnerabilities

# NPM (Node)
npm audit
npm audit fix            # Corrige automático (patch)
npm audit fix --force    # Inclui breaking changes
```

### CI Integration

```yaml
# .github/workflows/ci.yml
- name: Security Audit
  run: |
    composer audit --no-dev --format=json > composer-audit.json || true
    npm audit --json > npm-audit.json || true
    
- name: Check Vulnerabilities
  run: |
    php -r "
    \$composer = json_decode(file_get_contents('composer-audit.json'), true);
    \$npm = json_decode(file_get_contents('npm-audit.json'), true);
    
    \$total = (\$composer['metadata']['vulnerabilities'] ?? 0) + (\$npm['metadata']['vulnerabilities'] ?? 0);
    if (\$total > 0) {
        echo \"Found \$total vulnerabilities!\n\";
        exit(1);
    }
    echo 'No vulnerabilities found.';
    "
```

**Meta do projeto:** `composer audit: 0 vulns` e `npm audit: 0 high/critical` — mantido no CI.

---

## Licenças

```bash
# Ver licenças PHP
composer licenses --format=json > licenses.json

# Ver licenças Node
npm list --json --long | jq '.dependencies[] | {name: .name, license: .license}'
```

| Pacote | Licença |
|--------|---------|
| illuminate/* | MIT |
| eftec/bladeone | MIT |
| robmorgan/phinx | MIT |
| vlucas/phpdotenv | MIT |
| filp/whoops | MIT |
| symfony/* | MIT |
| league/flysystem | MIT |
| dompdf/dompdf | LGPL-2.1 |
| sala/console | Proprietária |
| alpinejs | MIT |
| tailwindcss | MIT |
| vite | MIT |

---

## Adicionar Nova Dependência

### PHP

```bash
# Biblioteca
composer require vendor/package

# Biblioteca de desenvolvimento
composer require --dev vendor/package

# Versão específica
composer require vendor/package:^2.0

# Do GitHub (branch/tag)
composer require vendor/package:dev-main
composer require vendor/package:v1.2.3
```

### Node

```bash
# Produção
npm install pacote

# Desenvolvimento
npm install -D pacote

# Versão específica
npm install pacote@^2.0

# Do GitHub
npm install usuario/repo#branch
```

---

## Resolução de Conflitos Comuns

### Conflito illuminate/support versions

```bash
# Problema: illuminate/database requer illuminate/support ^11.0
# Mas illuminate/routing requer ^12.0

# Solução: alinhar todas illuminate/* na mesma versão
composer require "illuminate/*:^12.0" --update-with-dependencies
```

### Conflito symfony/console (Phinx vs Sala Console)

```bash
# Phinx usa symfony/console ^6.0|^7.0
# Sala Console usa ^7.0
# Geralmente compatíveis

# Se houver conflito:
composer why symfony/console
composer update symfony/console --with-dependencies
```

### Node: peer dependency warnings

```bash
# Tailwind 3.4 requer postcss ^8.4
# Vite 8 requer postcss ^8.4
# Geralmente OK

# Se warning persistir:
npm install --legacy-peer-deps
# Ou alinhar versões manualmente
```

---

## Próximos Passos

1. **[Testes →](07-testing.html)** — Pest, PHPStan, Pint, CI
2. **[Deploy →](08-deployment.html)** — Produção, Nginx, Docker, rollback
3. **[Extendendo →](09-extending.html)** — Comandos, middleware, services, events