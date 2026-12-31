# Instalação e Configuração

## Requisitos do Sistema

| Requisito | Versão Mínima | Recomendada | Notas |
|-----------|---------------|-------------|-------|
| **PHP** | 8.4.0 | 8.4.12+ | `declare(strict_types=1)` obrigatório |
| **Composer** | 2.6 | 2.7+ | Gerenciador de dependências PHP |
| **Node.js** | 20.0 | 22.x LTS | Para Vite, Tailwind, Alpine |
| **npm** | 10.0 | 10.8+ | Incluído no Node.js |
| **SQLite3 / PDO_SQLite** | — | 3.45+ | Default (MySQL/PostgreSQL opcional) |
| **Extensões PHP** | — | — | `pdo`, `pdo_sqlite`, `mbstring`, `xml`, `curl`, `zip`, `gd`, `intl`, `opcache` |

### Verificar Requisitos

```bash
# PHP
php -v
# PHP 8.4.12 (cli) (built: ...)

# Extensões obrigatórias
php -m | grep -E "pdo|sqlite|mbstring|xml|curl|zip|gd|intl|opcache"

# Composer
composer --version

# Node/npm
node --version && npm --version
```

---

## Criar Projeto Novo (Recomendado)

```bash
composer create-project sala/framework meu-projeto
cd meu-projeto
```

### O que acontece automaticamente (`post-create-project-cmd` no `composer.json`)

| Passo | Comando | Descrição |
|-------|---------|-----------|
| 1 | `cp vendor/sala/console/bin/console console` | Copia entry point executável |
| 2 | `cp .env.example .env` | Cria `.env` se não existir |
| 3 | `php console migrate --force` | Cria BD SQLite + migrações + seeds |
| 4 | `npm install --ignore-scripts` | Instala dependências Node |
| 5 | `npm run build` | Compila assets para `public/assets/` |

### Verificação Pós-Instalação

```bash
# Lista comandos disponíveis
php console list

# Status migrações
php console migrate:status

# Servidor dev
php console serve
# → http://127.0.0.1:8000
```

---

## Instalação Manual (Clone do Repo)

```bash
# 1. Clonar repositório
git clone git@github.com:salasolucoes/framework.git meu-projeto
cd meu-projeto

# 2. Dependências PHP
composer install

# 3. Copiar console
cp vendor/sala/console/bin/console console
chmod +x console

# 4. Environment
cp .env.example .env
# Editar .env conforme necessário

# 5. Banco de dados
php console migrate --force

# 6. Frontend
npm install --ignore-scripts
npm run build
```

---

## Variáveis de Ambiente (.env)

### Configuração Completa

```ini
# ─────────────────────────────────────────────
# App
# ─────────────────────────────────────────────
APP_NAME="Sala Framework"
APP_ENV=dev                    # dev | production | testing
APP_DEBUG=true                 # true | false
APP_URL=http://localhost:8000
APP_TIMEZONE=America/Sao_Paulo
APP_LOCALE=pt_BR

# ─────────────────────────────────────────────
# Database — SQLite (DEFAULT)
# ─────────────────────────────────────────────
DATABASE_CONNECTION=sqlite
DATABASE_SQLITE_PATH=storage/database/database.sqlite

# ─────────────────────────────────────────────
# Database — MySQL (descomente para usar)
# ─────────────────────────────────────────────
# DATABASE_CONNECTION=mysql
# DATABASE_HOST=127.0.0.1
# DATABASE_PORT=3306
# DATABASE_NAME=sala
# DATABASE_USERNAME=root
# DATABASE_PASSWORD=
# DATABASE_CHARSET=utf8mb4
# DATABASE_COLLATION=utf8mb4_unicode_ci

# ─────────────────────────────────────────────
# Database — PostgreSQL (descomente para usar)
# ─────────────────────────────────────────────
# DATABASE_CONNECTION=pgsql
# DATABASE_HOST=127.0.0.1
# DATABASE_PORT=5432
# DATABASE_NAME=sala
# DATABASE_USERNAME=postgres
# DATABASE_PASSWORD=
# DATABASE_CHARSET=utf8
# DATABASE_SCHEMA=public

# ─────────────────────────────────────────────
# Session
# ─────────────────────────────────────────────
SESSION_DRIVER=file            # file | database | redis
SESSION_LIFETIME=120           # minutos
SESSION_SECURE_COOKIE=false    # true em produção com HTTPS
SESSION_HTTP_ONLY=true
SESSION_SAME_SITE=lax

# ─────────────────────────────────────────────
# Cache / Queue (opcional)
# ─────────────────────────────────────────────
# CACHE_DRIVER=file
# QUEUE_CONNECTION=sync

# ─────────────────────────────────────────────
# Vite (dev)
# ─────────────────────────────────────────────
VITE_DEV_SERVER_URL=http://localhost:5173

# ─────────────────────────────────────────────
# Logs
# ─────────────────────────────────────────────
LOG_CHANNEL=stack
LOG_LEVEL=debug                # debug | info | notice | warning | error | critical | alert | emergency
```

### Variáveis por Adapter

| Adapter | Variáveis Obrigatórias | Variáveis Opcionais |
|---------|------------------------|---------------------|
| **sqlite** | `DATABASE_SQLITE_PATH` | — |
| **mysql** | `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USERNAME` | `DATABASE_PASSWORD`, `DATABASE_CHARSET` (default: `utf8mb4`), `DATABASE_COLLATION` (default: `utf8mb4_unicode_ci`) |
| **pgsql** | `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USERNAME`, `DATABASE_PASSWORD` | `DATABASE_CHARSET` (default: `utf8`), `DATABASE_SCHEMA` (default: `public`) |

---

## Troubleshooting Comum

### ❌ `pdo_sqlite` não encontrado

```bash
# Ubuntu/Debian
sudo apt-get install php8.4-sqlite3

# Alpine
apk add php84-pdo_sqlite

# Windows (XAMPP/WAMP)
# Descomente em php.ini:
# extension=pdo_sqlite
# extension=sqlite3
```

### ❌ `composer create-project` falha com "Could not find package"

```bash
# Verificar se o pacote existe no Packagist
composer show sala/framework --all

# Ou instalar versão específica
composer create-project sala/framework:1.3.0 meu-projeto
```

### ❌ `php console migrate` falha: "Database file not found"

```bash
# Verificar se storage/database existe e é gravável
mkdir -p storage/database
chmod 775 storage/database

# Verificar .env
grep DATABASE_SQLITE_PATH .env
# Deve apontar para storage/database/database.sqlite
```

### ❌ `npm run build` falha: "ENOENT: no such file or directory"

```bash
# Garantir que node_modules existe
npm install --ignore-scripts

# Limpar cache se necessário
npm cache clean --force
rm -rf node_modules package-lock.json
npm install --ignore-scripts
```

### ❌ `vite` não encontrado no `php console serve`

```bash
# Verificar se build foi feito
ls -la public/assets/

# Rebuild
npm run build

# Verificar se Vite dev server sobe
npm run dev
# Deve mostrar: VITE v8.x.x ready in xxx ms
```

### ❌ Permissão negada em `storage/framework/views`

```bash
# BladeOne precisa escrever cache compilado
chmod -R 775 storage/framework/views
# Ou no Linux:
sudo chown -R www-data:www-data storage/framework/views
```

---

## Estrutura .gitignore (Importante)

```gitignore
# ─────────────────────────────────────────────
# Dependencies
# ─────────────────────────────────────────────
/vendor/
/node_modules/

# ─────────────────────────────────────────────
# Build output (efémero — regenerado no build)
# ─────────────────────────────────────────────
/public/assets/
/public/build/
/public/hot

# ─────────────────────────────────────────────
# Environment
# ─────────────────────────────────────────────
.env
.env.local
.env.*.local

# ─────────────────────────────────────────────
# SQLite database
# ─────────────────────────────────────────────
/storage/database/*.sqlite
/storage/database/*.sqlite-journal

# ─────────────────────────────────────────────
# Cache
# ─────────────────────────────────────────────
/storage/framework/views/*.php
/bootstrap/cache/*.php

# ─────────────────────────────────────────────
# IDE
# ─────────────────────────────────────────────
/.idea/
/.vscode/
/*.swp
/*.swo

# ─────────────────────────────────────────────
# OS
# ─────────────────────────────────────────────
.DS_Store
Thumbs.db

# ─────────────────────────────────────────────
# Logs
# ─────────────────────────────────────────────
/storage/logs/*.log

# ─────────────────────────────────────────────
# Testing
# ─────────────────────────────────────────────
/phpunit.xml
/coverage/
```

> **Nota crítica:** `public/assets/` está no `.gitignore` porque `Vite` usa `emptyOutDir: true` — **apaga tudo a cada build**. Logos/favicons vão em `public/`, uploads em `storage/`.

---

## Ambientes Múltiplos

### Desenvolvimento Local

```bash
# .env (já configurado pelo create-project)
APP_ENV=dev
APP_DEBUG=true
DATABASE_CONNECTION=sqlite
```

### Staging / Homologação

```bash
# .env.staging
APP_ENV=staging
APP_DEBUG=false
APP_URL=https://staging.seu-dominio.com
DATABASE_CONNECTION=mysql
DATABASE_HOST=db-staging
DATABASE_NAME=sala_staging
# ... credenciais do staging
```

### Produção

```bash
# .env.production
APP_ENV=production
APP_DEBUG=false
APP_URL=https://seu-dominio.com
APP_KEY=base64:XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
DATABASE_CONNECTION=mysql
DATABASE_HOST=db-prod
DATABASE_NAME=sala_prod
SESSION_DRIVER=database
SESSION_SECURE_COOKIE=true
LOG_LEVEL=error
# ... credenciais de produção
```

### Docker Compose (Desenvolvimento com MySQL)

```yaml
# docker-compose.yml
version: '3.8'

services:
  app:
    build: .
    volumes:
      - .:/var/www/html
    environment:
      - DATABASE_CONNECTION=mysql
      - DATABASE_HOST=db
      - DATABASE_NAME=sala
      - DATABASE_USERNAME=sala
      - DATABASE_PASSWORD=secret
    ports:
      - "8000:8000"
      - "5173:5173"  # Vite HMR
    depends_on:
      - db

  db:
    image: mysql:8.0
    environment:
      MYSQL_DATABASE: sala
      MYSQL_USER: sala
      MYSQL_PASSWORD: secret
      MYSQL_ROOT_PASSWORD: rootsecret
    volumes:
      - db-data:/var/lib/mysql
    ports:
      - "3306:3306"

volumes:
  db-data:
```

```bash
# Subir ambiente
docker-compose up -d

# Instalar deps + migrar
docker-compose exec app composer install
docker-compose exec app php console migrate --force
docker-compose exec app npm install --ignore-scripts
docker-compose exec app npm run build

# Acessar: http://localhost:8000
```

---

## Próximos Passos

1. **[Arquitetura e Estrutura →](03-architecture.html)** — Entenda o bootstrap, container, DB, routing
2. **[Console (php console) →](04-console.html)** — Domine todos os comandos disponíveis
3. **[Frontend →](05-frontend.html)** — Configure Vite, Tailwind, Alpine para sua UI