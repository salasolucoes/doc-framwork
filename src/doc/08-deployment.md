# Deploy e Produção

## Checklist Pré-Deploy

### Configuração Obrigatória

- [ ] `APP_ENV=production` no `.env`
- [ ] `APP_DEBUG=false` no `.env`
- [ ] `APP_URL` correto (ex: `https://seu-dominio.com`)
- [ ] `APP_KEY` gerado (`php -r "echo base64_encode(random_bytes(32));"`)
- [ ] Database configurado (MySQL/PostgreSQL recomendado)
- [ ] `DATABASE_CONNECTION=mysql` ou `pgsql`
- [ ] `SESSION_DRIVER=database` ou `redis` (não `file` em multi-server)
- [ ] `npm run build` executado (assets em `public/assets/`)
- [ ] `composer install --no-dev --optimize-autoloader`
- [ ] Permissões: `storage/` e `bootstrap/cache/` graváveis
- [ ] HTTPS configurado (SSL/TLS)
- [ ] Queue worker configurado (se usar filas)

### Configuração Recomendada

- [ ] `LOG_CHANNEL=stack` + `LOG_LEVEL=error`
- [ ] `SESSION_SECURE_COOKIE=true`
- [ ] `SESSION_HTTP_ONLY=true`
- [ ] `SESSION_SAME_SITE=lax`
- [ ] `CACHE_DRIVER=database` ou `redis`
- [ ] `QUEUE_CONNECTION=database` ou `redis`
- [ ] Backup automático do banco configurado
- [ ] Monitoramento de logs ativo

---

## Build de Produção

```bash
# 1. Dependências PHP (sem dev, otimizado)
composer install --no-dev --optimize-autoloader --no-interaction

# 2. Dependências Node + Build
npm ci --ignore-scripts
npm run build

# 3. Otimizações (opcional - implementar se necessário)
# php console config:cache   # Cache config
# php console route:cache    # Cache rotas
# php console view:cache     # BladeOne já cacheia automaticamente

# 4. Migrações
php console migrate --force

# 5. Seeders (apenas se necessário - dados iniciais)
php console seed:run --force
```

### Script de Deploy Automatizado

```bash
#!/bin/bash
# deploy.sh

set -e  # Para em qualquer erro

echo "🚀 Iniciando deploy..."

# Variáveis
RELEASE_DIR="/var/www/releases/$(date +%Y%m%d-%H%M%S)"
CURRENT_DIR="/var/www/current"
SHARED_DIR="/var/www/shared"

# 1. Criar diretório da release
mkdir -p "$RELEASE_DIR"

# 2. Clone/copy código
git clone --depth 1 --branch main git@github.com:salasolucoes/framework.git "$RELEASE_DIR"
cd "$RELEASE_DIR"

# 3. Dependências PHP
composer install --no-dev --optimize-autoloader --no-interaction

# 4. Dependências Node + Build
npm ci --ignore-scripts
npm run build

# 5. Link shared directories
ln -nfs "$SHARED_DIR/storage" storage
ln -nfs "$SHARED_DIR/.env" .env
ln -nfs "$SHARED_DIR/bootstrap/cache" bootstrap/cache

# 6. Permissões
chmod -R 775 storage bootstrap/cache
chown -R www-data:www-data storage bootstrap/cache

# 7. Migrações
php console migrate --force

# 8. Switch atômico
ln -nfs "$RELEASE_DIR" "$CURRENT_DIR"

# 9. Reload PHP-FPM
systemctl reload php8.4-fpm

# 10. Limpar releases antigas (manter últimas 5)
cd /var/www/releases && ls -t | tail -n +6 | xargs rm -rf

echo "✅ Deploy concluído: $RELEASE_DIR"
```

---

## Servidor Web (Nginx + PHP-FPM)

### nginx.conf Completo

```nginx
# /etc/nginx/sites-available/seu-dominio.com
# Rate limiting
limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;
limit_req_zone $binary_remote_addr zone=login:10m rate=1r/s;

server {
    listen 80;
    listen [::]:80;
    server_name seu-dominio.com www.seu-dominio.com;
    
    # Redirect HTTP → HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name seu-dominio.com www.seu-dominio.com;

    root /var/www/current/public;
    index index.php;

    # ─────────────────────────────────────────────
    # SSL (Let's Encrypt recomendado)
    # ─────────────────────────────────────────────
    ssl_certificate /etc/letsencrypt/live/seu-dominio.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/seu-dominio.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 10m;

    # ─────────────────────────────────────────────
    # Security Headers
    # ─────────────────────────────────────────────
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self';" always;

    # ─────────────────────────────────────────────
    # Gzip Compression
    # ─────────────────────────────────────────────
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/css application/javascript application/json image/svg+xml text/xml application/xml;

    # ─────────────────────────────────────────────
    # Assets Estáticos (Cache Longo - 1 ano)
    # ─────────────────────────────────────────────
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|webp|avif)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
        add_header Vary Accept-Encoding;
        try_files $uri =404;
    }

    # ─────────────────────────────────────────────
    # PHP Processing
    # ─────────────────────────────────────────────
    location / {
        try_files $uri $uri/ /index.php?$query_string;
    }

    location ~ \.php$ {
        fastcgi_pass unix:/var/run/php/php8.4-fpm.sock;
        fastcgi_param SCRIPT_FILENAME $realpath_root$fastcgi_script_name;
        include fastcgi_params;
        fastcgi_hide_header X-Powered-By;
        
        # Timeouts
        fastcgi_connect_timeout 60s;
        fastcgi_send_timeout 60s;
        fastcgi_read_timeout 60s;
        
        # Buffer
        fastcgi_buffer_size 128k;
        fastcgi_buffers 4 256k;
        fastcgi_busy_buffers_size 256k;
    }

    # ─────────────────────────────────────────────
    # Rate Limiting - API
    # ─────────────────────────────────────────────
    location /api/ {
        limit_req zone=api burst=20 nodelay;
        try_files $uri $uri/ /index.php?$query_string;
    }

    # ─────────────────────────────────────────────
    # Rate Limiting - Login
    # ─────────────────────────────────────────────
    location /login {
        limit_req zone=login burst=5 nodelay;
        try_files $uri $uri/ /index.php?$query_string;
    }

    # ─────────────────────────────────────────────
    # Negar Acesso a Arquivos Sensíveis
    # ─────────────────────────────────────────────
    location ~ /\.(env|git|htaccess|htpasswd) {
        deny all;
        return 404;
    }

    location ~ /storage/ {
        deny all;
        return 404;
    }

    location ~ /tests/ {
        deny all;
        return 404;
    }

    location ~ /\. {
        deny all;
        return 404;
    }

    # ─────────────────────────────────────────────
    # Health Check (sem log)
    # ─────────────────────────────────────────────
    location = /health {
        access_log off;
        return 200 "OK\n";
        add_header Content-Type text/plain;
    }

    # ─────────────────────────────────────────────
    # Logs
    # ─────────────────────────────────────────────
    access_log /var/log/nginx/seu-dominio.com-access.log;
    error_log /var/log/nginx/seu-dominio.com-error.log;
}
```

### Ativar Site

```bash
# Link para sites-enabled
sudo ln -s /etc/nginx/sites-available/seu-dominio.com /etc/nginx/sites-enabled/

# Testar config
sudo nginx -t

# Reload
sudo systemctl reload nginx
```

### PHP-FPM Pool (www.conf)

```ini
; /etc/php/8.4/fpm/pool.d/www.conf
[www]
user = www-data
group = www-data
listen = /var/run/php/php8.4-fpm.sock
listen.owner = www-data
listen.group = www-data
listen.mode = 0660

; Process Manager
pm = dynamic
pm.max_children = 50
pm.start_servers = 5
pm.min_spare_servers = 5
pm.max_spare_servers = 35
pm.max_requests = 500

; Status page (para monitoramento)
pm.status_path = /status
ping.path = /ping

; Logging
php_admin_value[error_log] = /var/log/php8.4-fpm.log
php_admin_flag[log_errors] = on

; Session
php_value[session.save_handler] = files
php_value[session.save_path] = /var/lib/php/sessions

; Security
php_admin_value[disable_functions] = exec,passthru,shell_exec,system,proc_open,popen,curl_exec,curl_multi_exec,parse_ini_file,show_source
php_admin_flag[expose_php] = off

; OPcache
php_admin_flag[opcache.enable] = on
php_admin_value[opcache.memory_consumption] = 256
php_admin_value[opcache.max_accelerated_files] = 20000
php_admin_value[opcache.validate_timestamps] = off  ; Produção: off
php_admin_value[opcache.save_comments] = on
```

---

## Docker (Produção)

### Dockerfile Multi-stage

```dockerfile
# Dockerfile
# ─────────────────────────────────────────────
# Stage 1: Build Frontend
# ─────────────────────────────────────────────
FROM node:22-alpine AS frontend-builder

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

COPY vite.config.js tailwind.config.js postcss.config.js ./
COPY resources/ ./resources/
RUN npm run build

# ─────────────────────────────────────────────
# Stage 2: PHP Dependencies
# ─────────────────────────────────────────────
FROM composer:2 AS php-deps

WORKDIR /app
COPY composer.json composer.lock ./
RUN composer install --no-dev --optimize-autoloader --no-interaction --no-scripts

# ─────────────────────────────────────────────
# Stage 3: Production Image
# ─────────────────────────────────────────────
FROM php:8.4-fpm-alpine

# ─────────────────────────────────────────────
# Extensões PHP
# ─────────────────────────────────────────────
RUN apk add --no-cache \
    linux-headers \
    $PHPIZE_DEPS \
    oniguruma-dev \
    libzip-dev \
    libpng-dev \
    libjpeg-turbo-dev \
    freetype-dev \
    sqlite-dev \
    postgresql-dev \
    libpq-dev \
    && docker-php-ext-configure gd --with-freetype --with-jpeg \
    && docker-php-ext-install -j$(nproc) \
    pdo_mysql pdo_pgsql pdo_sqlite \
    mbstring zip gd bcmath opcache \
    && pecl install redis \
    && docker-php-ext-enable redis \
    && apk del $PHPIZE_DEPS linux-headers

# ─────────────────────────────────────────────
# OPcache Config
# ─────────────────────────────────────────────
RUN echo "opcache.enable=1" >> /usr/local/etc/php/conf.d/opcache.ini \
    && echo "opcache.memory_consumption=256" >> /usr/local/etc/php/conf.d/opcache.ini \
    && echo "opcache.max_accelerated_files=20000" >> /usr/local/etc/php/conf.d/opcache.ini \
    && echo "opcache.validate_timestamps=0" >> /usr/local/etc/php/conf.d/opcache.ini \
    && echo "opcache.save_comments=1" >> /usr/local/etc/php/conf.d/opcache.ini

# ─────────────────────────────────────────────
# Copy Application
# ─────────────────────────────────────────────
WORKDIR /var/www/html

# Vendor
COPY --from=php-deps /app/vendor ./vendor

# App code
COPY . .

# Built assets
COPY --from=frontend-builder /app/public/assets ./public/assets

# ─────────────────────────────────────────────
# Permissions
# ─────────────────────────────────────────────
RUN chown -R www-data:www-data storage bootstrap/cache \
    && chmod -R 775 storage bootstrap/cache

USER www-data

EXPOSE 9000
CMD ["php-fpm"]
```

### docker-compose.yml (Produção)

```yaml
# docker-compose.yml
version: '3.8'

services:
  app:
    build: .
    container_name: sala-app
    restart: unless-stopped
    volumes:
      - ./storage:/var/www/html/storage
      - ./bootstrap/cache:/var/www/html/bootstrap/cache
      - ./storage/logs:/var/www/html/storage/logs
    environment:
      - APP_ENV=production
      - APP_DEBUG=false
      - DATABASE_CONNECTION=mysql
      - DATABASE_HOST=db
      - DATABASE_PORT=3306
      - DATABASE_NAME=sala
      - DATABASE_USERNAME=sala
      - DATABASE_PASSWORD=${DB_PASSWORD}
      - SESSION_DRIVER=database
      - CACHE_DRIVER=database
      - QUEUE_CONNECTION=database
    depends_on:
      - db
    networks: [app-network]
    healthcheck:
      test: ["CMD", "php", "-r", "echo 'OK';"]
      interval: 30s
      timeout: 10s
      retries: 3

  web:
    image: nginx:alpine
    container_name: sala-web
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/conf.d/default.conf:ro
      - ./public:/var/www/html/public:ro
      - ./storage:/var/www/html/storage:ro
      - ./certbot/conf:/etc/letsencrypt:ro
      - ./certbot/www:/var/www/certbot:ro
    depends_on:
      - app
    networks: [app-network]

  db:
    image: mysql:8.0
    container_name: sala-db
    restart: unless-stopped
    environment:
      MYSQL_DATABASE: sala
      MYSQL_USER: sala
      MYSQL_PASSWORD: ${DB_PASSWORD}
      MYSQL_ROOT_PASSWORD: ${DB_ROOT_PASSWORD}
    volumes:
      - db-data:/var/lib/mysql
    networks: [app-network]
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "localhost"]
      interval: 10s
      timeout: 5s
      retries: 5

  # Queue Worker (se usar filas)
  queue:
    build: .
    container_name: sala-queue
    restart: unless-stopped
    command: php console queue:work --sleep=3 --tries=3 --timeout=60
    volumes:
      - ./storage:/var/www/html/storage
      - ./bootstrap/cache:/var/www/html/bootstrap/cache
    environment:
      - APP_ENV=production
      - DATABASE_CONNECTION=mysql
      - DATABASE_HOST=db
      - DATABASE_NAME=sala
      - DATABASE_USERNAME=sala
      - DATABASE_PASSWORD=${DB_PASSWORD}
      - QUEUE_CONNECTION=database
    depends_on:
      - db
    networks: [app-network]
    deploy:
      replicas: 2

  # Scheduler (cron)
  scheduler:
    build: .
    container_name: sala-scheduler
    restart: unless-stopped
    command: sh -c "while true; do php console schedule:run; sleep 60; done"
    volumes:
      - ./storage:/var/www/html/storage
    environment:
      - APP_ENV=production
    depends_on:
      - db
    networks: [app-network]

volumes:
  db-data:

networks:
  app-network:
    driver: bridge
```

### .env.docker (Exemplo)

```ini
# Docker Environment
APP_ENV=production
APP_DEBUG=false
APP_URL=https://seu-dominio.com
APP_KEY=base64:XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX

DATABASE_CONNECTION=mysql
DATABASE_HOST=db
DATABASE_PORT=3306
DATABASE_NAME=sala
DATABASE_USERNAME=sala
DATABASE_PASSWORD=senha_segura_aqui
DATABASE_CHARSET=utf8mb4

SESSION_DRIVER=database
SESSION_LIFETIME=120
SESSION_SECURE_COOKIE=true
SESSION_HTTP_ONLY=true
SESSION_SAME_SITE=lax

CACHE_DRIVER=database
QUEUE_CONNECTION=database

LOG_CHANNEL=stack
LOG_LEVEL=error

# SSL (Let's Encrypt via certbot)
# Certificados em ./certbot/conf/live/seu-dominio.com/
```

---

## Variáveis de Produção (.env.production)

```ini
APP_NAME="Sala Framework"
APP_ENV=production
APP_DEBUG=false
APP_URL=https://seu-dominio.com
APP_KEY=base64:XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
APP_TIMEZONE=America/Sao_Paulo
APP_LOCALE=pt_BR

DATABASE_CONNECTION=mysql
DATABASE_HOST=db
DATABASE_PORT=3306
DATABASE_NAME=sala
DATABASE_USERNAME=sala
DATABASE_PASSWORD=senha_segura_aqui
DATABASE_CHARSET=utf8mb4
DATABASE_COLLATION=utf8mb4_unicode_ci

SESSION_DRIVER=database
SESSION_LIFETIME=120
SESSION_SECURE_COOKIE=true
SESSION_HTTP_ONLY=true
SESSION_SAME_SITE=lax

CACHE_DRIVER=database
QUEUE_CONNECTION=database

LOG_CHANNEL=stack
LOG_LEVEL=error
LOG_DEPRECATIONS_CHANNEL=null
LOG_DEPRECATIONS_TRACE=false

# Opcional: Redis
# REDIS_HOST=redis
# REDIS_PASSWORD=null
# REDIS_PORT=6379

# Opcional: Mail
# MAIL_MAILER=smtp
# MAIL_HOST=smtp.seu-provedor.com
# MAIL_PORT=587
# MAIL_USERNAME=seu-usuario
# MAIL_PASSWORD=senha
# MAIL_ENCRYPTION=tls
# MAIL_FROM_ADDRESS=noreply@seu-dominio.com
# MAIL_FROM_NAME="${APP_NAME}"
```

---

## Permissões de Arquivo

```bash
# Diretórios graváveis
chmod -R 775 storage/
chmod -R 775 bootstrap/cache/

# Owner (ajuste para seu user/web server)
chown -R www-data:www-data storage/
chown -R www-data:www-data bootstrap/cache/
chown -R www-data:www-data public/assets/

# SELinux (se aplicável)
chcon -R -t httpd_sys_rw_content_t storage/
chcon -R -t httpd_sys_rw_content_t bootstrap/cache/
```

---

## Health Check

### Endpoint Simples

```php
// routes/web.php
Route::get('/health', function () {
    return response('OK', 200)
        ->header('Content-Type', 'text/plain');
})->name('health');
```

### No Nginx

```nginx
location = /health {
    access_log off;
    return 200 "OK";
    add_header Content-Type text/plain;
}
```

### Monitoramento Externo

```bash
# Uptime monitoring (ex: UptimeRobot, Pingdom)
curl -f https://seu-dominio.com/health || exit 1

# Com timeout
curl -f --max-time 10 https://seu-dominio.com/health
```

---

## Rollback Strategy

### Estrutura de Releases

```
/var/www/
├── releases/
│   ├── 20261231-120000/
│   ├── 20261230-120000/
│   └── 20261229-120000/
├── current -> releases/20261231-120000
└── shared/
    ├── storage/
    ├── .env
    └── bootstrap/cache/
```

### Deploy Novo Release

```bash
# 1. Criar nova release
RELEASE_DIR="/var/www/releases/$(date +%Y%m%d-%H%M%S)"
mkdir -p "$RELEASE_DIR"
git clone --depth 1 --branch main git@github.com:salasolucoes/framework.git "$RELEASE_DIR"
cd "$RELEASE_DIR"

# 2. Build
composer install --no-dev --optimize-autoloader --no-interaction
npm ci --ignore-scripts && npm run build

# 3. Link shared
ln -nfs /var/www/shared/storage storage
ln -nfs /var/www/shared/.env .env
ln -nfs /var/www/shared/bootstrap/cache bootstrap/cache

# 4. Permissões
chmod -R 775 storage bootstrap/cache
chown -R www-data:www-data storage bootstrap/cache

# 5. Migrações
php console migrate --force

# 6. Switch atômico
ln -nfs "$RELEASE_DIR" /var/www/current

# 7. Reload PHP-FPM
systemctl reload php8.4-fpm

# 8. Verificar health
curl -f https://seu-dominio.com/health
```

### Rollback (Se Necessário)

```bash
# Listar releases
ls -la /var/www/releases/

# Rollback para release anterior
ln -nfs /var/www/releases/20261230-120000 /var/www/current

# Reload
systemctl reload php8.4-fpm nginx

# Verificar
curl -f https://seu-dominio.com/health
```

### Script de Rollback Automatizado

```bash
#!/bin/bash
# rollback.sh

CURRENT=$(readlink /var/www/current)
CURRENT_NAME=$(basename "$CURRENT")

echo "Release atual: $CURRENT_NAME"

# Listar releases ordenadas
RELEASES=($(ls -t /var/www/releases/))
echo "Releases disponíveis:"
for i in "${!RELEASES[@]}"; do
    echo "  [$i] ${RELEASES[$i]}"
done

read -p "Escolher release para rollback (número): " CHOICE

if [[ $CHOICE -ge 0 && $CHOICE -lt ${#RELEASES[@]} ]]; then
    TARGET="/var/www/releases/${RELEASES[$CHOICE]}"
    echo "Fazendo rollback para: ${RELEASES[$CHOICE]}"
    
    ln -nfs "$TARGET" /var/www/current
    systemctl reload php8.4-fpm nginx
    
    # Verificar
    if curl -f -s https://seu-dominio.com/health > /dev/null; then
        echo "✅ Rollback bem-sucedido!"
    else
        echo "❌ Health check falhou!"
        exit 1
    fi
else
    echo "Escolha inválida"
    exit 1
fi
```

---

## Monitoramento Básico

### Logs

```bash
# Logs PHP-FPM
tail -f /var/log/php8.4-fpm.log

# Logs Nginx
tail -f /var/log/nginx/seu-dominio.com-access.log
tail -f /var/log/nginx/seu-dominio.com-error.log

# Logs App
tail -f /var/www/current/storage/logs/laravel.log

# Filtrar erros
tail -f /var/www/current/storage/logs/laravel.log | grep -i error
```

### Métricas PHP-FPM

```bash
# Habilitar em www.conf: pm.status_path = /status
curl http://localhost:9000/status

# Ou via Nginx
location ~ ^/(status|ping)$ {
    access_log off;
    allow 127.0.0.1;
    deny all;
    fastcgi_pass unix:/var/run/php/php8.4-fpm.sock;
    include fastcgi_params;
}
```

### Métricas Importantes

| Métrica | Alerta se |
|---------|-----------|
| `active processes` | > 80% de `max_children` |
| `max children reached` | > 0 |
| `slow requests` | > 10/min |
| `listen queue` | > 0 |
| `memory usage` | > 80% RAM |

---

## Backup Database

### MySQL

```bash
# Backup completo
mysqldump -u sala -p sala > backup_$(date +%F_%H-%M).sql

# Backup comprimido
mysqldump -u sala -p sala | gzip > backup_$(date +%F_%H-%M).sql.gz

# Apenas estrutura
mysqldump -u sala -p --no-data sala > schema_$(date +%F).sql

# Restore
gunzip < backup_2026-12-31_12-00.sql.gz | mysql -u sala -p sala
```

### PostgreSQL

```bash
# Backup completo
pg_dump -U sala sala > backup_$(date +%F_%H-%M).sql

# Backup comprimido
pg_dump -U sala sala | gzip > backup_$(date +%F_%H-%M).sql.gz

# Restore
gunzip < backup_2026-12-31_12-00.sql.gz | psql -U sala sala
```

### SQLite

```bash
# Backup (copia arquivo)
cp storage/database/database.sqlite backup_$(date +%F_%H-%M).sqlite

# Backup consistente (com .backup)
sqlite3 storage/database/database.sqlite ".backup backup_$(date +%F_%H-%M).sqlite"
```

### Script de Backup Automatizado (Cron)

```bash
# /etc/cron.daily/backup-sala
#!/bin/bash

BACKUP_DIR="/var/backups/sala"
DATE=$(date +%F_%H-%M)
DB_NAME="sala"
DB_USER="sala"
DB_PASS="senha_segura_aqui"

mkdir -p "$BACKUP_DIR"

# MySQL
mysqldump -u "$DB_USER" -p"$DB_PASS" "$DB_NAME" | gzip > "$BACKUP_DIR/db_$DATE.sql.gz"

# Manter últimos 30 dias
find "$BACKUP_DIR" -name "db_*.sql.gz" -mtime +30 -delete

# Log
echo "[$(date)] Backup concluído: db_$DATE.sql.gz" >> "$BACKUP_DIR/backup.log"
```

---

## SSL/TLS (Let's Encrypt)

### Certbot com Nginx

```bash
# Instalar certbot
sudo apt install certbot python3-certbot-nginx

# Obter certificado
sudo certbot --nginx -d seu-dominio.com -d www.seu-dominio.com

# Auto-renovação (já configurado via systemd timer)
sudo certbot renew --dry-run
```

### Docker + Certbot

```yaml
# docker-compose.yml (adicionar)
  certbot:
    image: certbot/certbot
    container_name: sala-certbot
    volumes:
      - ./certbot/conf:/etc/letsencrypt
      - ./certbot/www:/var/www/certbot
    command: certonly --webroot -w /var/www/certbot --force-renewal --email admin@seu-dominio.com -d seu-dominio.com -d www.seu-dominio.com

# Renovação automática (cron no host)
# 0 3 * * * docker run --rm -v /path/certbot/conf:/etc/letsencrypt -v /path/certbot/www:/var/www/certbot certbot/certbot renew --quiet
```

---

## Troubleshooting Produção

### ❌ 500 Internal Server Error

```bash
# 1. Verificar logs
tail -f /var/log/nginx/seu-dominio.com-error.log
tail -f /var/www/current/storage/logs/laravel.log

# 2. Verificar permissões
ls -la /var/www/current/storage/
ls -la /var/www/current/bootstrap/cache/

# 3. Verificar .env
cat /var/www/current/.env | grep -E "APP_|DATABASE_|SESSION_"

# 4. Testar PHP
php -r "require '/var/www/current/bootstrap/app.php'; echo 'OK';"
```

### ❌ Assets não carregam (404)

```bash
# 1. Verificar se build existe
ls -la /var/www/current/public/assets/

# 2. Verificar nginx config (location assets)
grep -A10 "Assets Estáticos" /etc/nginx/sites-enabled/seu-dominio.com

# 3. Verificar manifest
cat /var/www/current/public/assets/.vite/manifest.json
```

### ❌ Migrações falham

```bash
# 1. Verificar status
php console migrate:status

# 2. Verificar conexão DB
php -r "
\$pdo = new PDO('mysql:host=db;dbname=sala', 'sala', 'senha');
echo 'Conexão OK';
"

# 3. Executar manualmente
php console migrate --force -v
```

### ❌ Session não persiste (multi-server)

```bash
# Verificar SESSION_DRIVER
grep SESSION_DRIVER /var/www/current/.env

# Deve ser 'database' ou 'redis', NÃO 'file'
# Se file, cada server tem seu próprio arquivo de sessão
```

### ❌ Queue worker para de processar

```bash
# Verificar se worker roda
ps aux | grep queue:work

# Verificar logs
tail -f /var/www/current/storage/logs/laravel.log | grep -i queue

# Restart worker
systemctl restart sala-queue
# ou docker
docker-compose restart queue
```

---

## Próximos Passos

1. **[Extendendo →](09-extending.html)** — Comandos, middleware, services, repositories, events
2. Configurar monitoramento avançado (Prometheus + Grafana)
3. Implementar CI/CD completo com zero-downtime deploy