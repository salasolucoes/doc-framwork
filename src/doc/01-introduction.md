# Sala Framework — Documentação Completa

> **Boilerplate PHP 8.4+** com componentes Illuminate desacoplados, BladeOne, Phinx, Vite + Tailwind + Alpine. Console próprio (`php console`). Zero mágica, estrutura clara, pronto para produção.

---

## Visão Rápida

| Item | Valor |
|------|-------|
| **Nome** | Sala Framework |
| **Versão** | 1.3.0 |
| **PHP** | ^8.4 |
| **Tipo** | `project` (esqueleto / boilerplate) |
| **Licença** | Proprietária |
| **Autor** | Abraão Sala (Nsimba Engenharia) |
| **Repositório** | [github.com/salasolucoes/framework](https://github.com/salasolucoes/framework) |
| **Issues** | [github.com/salasolucoes/framework/issues](https://github.com/salasolucoes/framework/issues) |
| **Documentação** | [salasolucoes.github.io/framework](https://salasolucoes.github.io/framework) |

---

## Stack Principal

```
PHP ^8.4
├── illuminate/container       ^12.0   # Container PSR-11 manual
├── illuminate/config          ^12.0   # ConfigRepository
├── illuminate/database        ^12.0   # Eloquent + Capsule
├── illuminate/events          ^12.0   # Dispatcher
├── illuminate/filesystem      ^12.0   # Filesystem adapter
├── illuminate/http            ^12.0   # Request/Response
├── illuminate/pagination      ^12.0   # Paginator
├── illuminate/routing         ^12.0   # Router + UrlGenerator
├── illuminate/validation      ^12.0   # Factory + Validator
├── illuminate/view            ^12.0   # View factory (não usado — BladeOne)
├── eftec/bladeone             ^4.9    # Template engine (MODE_AUTO)
├── robmorgan/phinx            ^0.13   # Migrations (creation order)
├── vlucas/phpdotenv             ^5.6   # .env loading
└── filp/whoops                  ^2.18  # Error handler (dev)

Frontend (Node)
├── vite                        ^8.1    # Build + HMR
├── tailwindcss                 ^3.4    # Utility CSS
├── alpinejs                    ^3.15   # Reactive UI
└── @salasolucoes/mcp           ^1.0.0  # MCP server (opcional)
```

### Dependências de Desenvolvimento

| Pacote | Versão | Finalidade |
|--------|--------|------------|
| `laravel/pint` | ^1.32 | Code style (PSR-12 + Laravel preset) |
| `pestphp/pest` | ^3.0 | Test framework expressivo |
| `phpstan/phpstan` | ^1.12 | Static analysis (level 5) |
| `fakerphp/faker` | ^1.21 | Dados fake para seeds/tests |

---

## Princípios de Design

1. **Sem `laravel/framework`** — apenas componentes `illuminate/*` necessários, desacoplados
2. **Container manual** — `bootstrap/app.php` cria e configura tudo explicitamente
3. **SQLite por padrão** — zero config para começar; MySQL/PostgreSQL via `.env`
4. **Migrations aditivas** — Phinx com `version_order: creation`, nunca `DROP` em produção
5. **Assets efémeros** — `public/assets/` é apagado a cada build (`emptyOutDir: true`)
6. **Console próprio** — `php console` (Symfony Console), não `artisan`
7. **Helpers com guard** — `function_exists('env')` antes de definir
8. **Strict types everywhere** — `declare(strict_types=1);` em todo arquivo PHP

### Por que não Laravel completo?

| Aspecto | Laravel | Sala Framework |
|---------|---------|----------------|
| **Tamanho vendor/** | ~150 MB | ~40 MB |
| **Boot time** | ~200ms | ~50ms |
| **Memória base** | ~15 MB | ~5 MB |
| **Container** | Auto-wiring mágico | Manual, explícito |
| **Config** | 50+ arquivos | 4 arquivos essenciais |
| **Curva de aprendizagem** | Alta | Baixa (PHP puro) |

---

## Estrutura de Pastas

```
sala-framework/
├── app/
│   ├── Console/                    # DatabaseManager, PhinxRunner, StubService
│   ├── Core/
│   │   ├── Session/Session.php     # Session wrapper (flash, pull, regenerate)
│   │   └── View/BladeFactory.php   # BladeOne factory (MODE_AUTO + cache)
│   ├── Domain/                     # Lógica de negócio (ex: CalculoPauta)
│   ├── Http/
│   │   ├── Controllers/            # Controllers (ex: ProdutoController)
│   │   └── Middleware/             # VerifyCsrfToken, base Middleware
│   ├── Infrastructure/
│   │   └── Persistence/Eloquent/   # Models (User, etc.)
│   ├── Application/
│   │   └── Services/               # ValidationService
│   └── Helpers/helpers.php         # env(), view(), session(), flash(), redirect()
├── bootstrap/app.php               # Container + Config + Capsule + Router + bindings
├── config/
│   ├── app.php                     # name, debug, env
│   ├── database.php                # sqlite (default), mysql, pgsql
│   └── view.php                    # paths, cache dir
├── database/
│   ├── migrations/                 # Phinx (timestamp prefix)
│   └── seeds/                      # Seeders idempotentes
├── public/
│   ├── index.php                   # Front controller (session_start → bootstrap → dispatch)
│   └── assets/                     # Build Vite (efémero — não commitar)
├── resources/
│   ├── views/
│   │   ├── layouts/                # app.blade.php
│   │   ├── components/             # componentes Blade
│   │   └── welcome.blade.php       # Página inicial
│   ├── js/app.js                   # Entry Vite + Alpine
│   └── css/app.css                 # Tailwind directives
├── routes/
│   ├── web.php                     # Rotas web + middleware groups
│   └── console.php                 # Rotas console (se houver)
├── storage/
│   ├── framework/views/            # Cache BladeOne (deve ser gravável)
│   └── database/                   # SQLite file (se usado)
├── tests/                          # Pest tests
├── .ai/guidelines/                 # Guidelines para agents (core, php-strict, illuminate, etc.)
├── console                         # Entry point (copiado de vendor/sala/console/bin/console)
├── phinx.php                       # Config Phinx (lê config/database.php)
├── vite.config.js                  # Vite config (outDir: public/assets, emptyOutDir: true)
├── tailwind.config.js              # Tailwind config (content: views, js, public)
├── composer.json
├── package.json
└── README.md
```

---

## Início Rápido

```bash
# Criar projeto novo
composer create-project sala/framework meu-projeto
cd meu-projeto

# Já vem configurado:
# - .env copiado de .env.example
# - Migrações rodadas (sqlite)
# - Assets compilados
# - Vendor + node_modules instalados

# Servidor de desenvolvimento
php console serve
# → http://127.0.0.1:8000 (PHP + Vite watch)

# Ou separadamente
php console serve --host=0.0.0.0 --port=8000
npm run dev  # em outro terminal
```

### Primeiros Passos Pós-Instalação

```bash
# 1. Verificar se tudo funciona
php console list

# 2. Ver status do banco
php console migrate:status

# 3. Abrir no browser
php console serve
# Acesse http://127.0.0.1:8000

# 4. Criar primeira feature
php console make:controller ProdutoController
php console make:model Produto
php console make:migration create_produtos_table
```

---

## Comparação: Sala vs Laravel vs Symfony

| Critério | Laravel | Symfony | Sala Framework |
|----------|---------|---------|----------------|
| **Filosofia** | Convenção > Configuração | Configuração explícita | Explícito, minimalista |
| **Bootstrap** | Automágico | Manual (Flex) | Manual (`bootstrap/app.php`) |
| **ORM** | Eloquent (tight) | Doctrine | Eloquent (Capsule) |
| **Templates** | Blade | Twig | BladeOne |
| **Migrations** | Próprias | Doctrine Migrations | Phinx |
| **Console** | Artisan | Console Component | Sala Console (Symfony) |
| **Frontend** | Vite (Laravel Mix) | Webpack Encore | Vite nativo |
| **Testes** | Pest/PHPUnit | PHPUnit | Pest |
| **Static Analysis** | Larastan | PHPStan | PHPStan (level 5) |
| **Code Style** | Pint | CS Fixer | Pint |
| **Deploy** | Forge/Vapor/Qualquer | Platform.sh/Qualquer | Qualquer (Nginx/PHP-FPM/Docker) |

---

## Quando Usar Sala Framework

✅ **Ideal para:**
- APIs RESTful / GraphQL
- Aplicações multi-tenant (escolas, SaaS)
- Projetos que precisam controle total sobre dependências
- Times que preferem PHP explícito a "mágica"
- Migração gradual de legacy PHP
- Microserviços leves

❌ **Não ideal para:**
- Projetos que precisam ecossistema Laravel (Nova, Spark, Telescope, etc.)
- Times sem experiência em container/boot manual
- Projetos que dependem de pacotes `laravel/*` específicos
- Aplicações que precisam Octane/Swoole nativo

---

## Próximos Passos

1. **[Instalação e Configuração →](02-installation.html)** — Requisitos, `.env`, variáveis por adapter
2. **[Arquitetura e Estrutura →](03-architecture.html)** — Bootstrap, Container, DB, Routing, Views, Session
3. **[Console (php console) →](04-console.html)** — Todos comandos, migrações, seeders, scaffold
4. **[Frontend (Vite + Tailwind + Alpine) →](05-frontend.html)** — Config, patterns, componentes, dark mode
5. **[Dependências — Mapa Completo →](06-dependencies.html)** — Árvore completa, versões, vulnerabilidades
6. **[Testes e Qualidade →](07-testing.html)** — Pest, PHPStan, Pint, CI, escrever testes
7. **[Deploy e Produção →](08-deployment.html)** — Checklist, Nginx, Docker, rollback, monitoramento
8. **[Extendendo o Framework →](09-extending.html)** — Comandos, middleware, services, repositories, events