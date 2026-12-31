# Console (php console)

O console é um **Symfony Console Application** customizado (`Sala\Console\ConsoleApplication`), não `artisan`. Entry point: `console` (copiado de `vendor/sala/console/bin/console`).

---

## Comandos Disponíveis

```bash
php console list
```

### Servidor

| Comando | Descrição |
|---------|-----------|
| `serve [--host=] [--port=]` | Servidor PHP built-in + Vite watch |

### Scaffold (Make)

| Comando | Descrição | Arquivos Criados |
|---------|-----------|------------------|
| `make:controller <Nome>` | Controller + resource routes | `app/Http/Controllers/{Nome}Controller.php` |
| `make:model <Nome>` | Model Eloquent + migration | `app/Models/{Nome}.php` + `database/migrations/...` |
| `make:service <Nome>` | Service class | `app/Application/Services/{Nome}.php` |
| `make:middleware <Nome>` | Middleware PSR-15 | `app/Http/Middleware/{Nome}.php` |
| `make:repository <Nome>` | Repository + interface | `app/Infrastructure/Persistence/Eloquent/{Nome}Repository.php` |
| `make:view <Nome>` | View Blade | `resources/views/{nome}.blade.php` |

### Migrações (Phinx)

| Comando | Descrição |
|---------|-----------|
| `make:migration <nome>` | Cria migration Phinx |
| `migrate [--seed] [--target=] [--date=] [--dry-run] [--fake]` | Executa migrações pendentes |
| `migrate:status` | Status das migrações |
| `migrate:rollback [--target=] [--force] [--dry-run] [--fake]` | Rollback |
| `migrate:breakpoint [--set] [--unset] [--remove-all]` | Breakpoints |
| `migrate:fresh [--seed] [--force]` | Drop all + migrate + seed |
| `migrate:refresh [--seed]` | Rollback all + migrate + seed |
| `migrate:reset [--force]` | Rollback all |

### Seeders

| Comando | Descrição |
|---------|-----------|
| `make:seed <nome>` | Cria seeder Phinx |
| `seed:run [--seed=] [--class=] [--dry-run]` | Executa seeders |

### Banco de Dados

| Comando | Descrição |
|---------|-----------|
| `db:create` | Cria database (MySQL/PostgreSQL) |
| `db:drop` | Remove database |
| `db:export [-o file.sql]` | Exporta schema + data |

---

## Servidor de Desenvolvimento

```bash
# Padrão: 127.0.0.1:8000
php console serve

# Custom
php console serve --host=0.0.0.0 --port=8080

# O que faz internamente:
# 1. Inicia PHP built-in server (public/index.php)
# 2. Detecta package.json → roda `npm run dev` (vite build --watch) em background
# 3. Hot reload: altera .blade.php / .js / .css → browser atualiza
```

**Windows:** usa `npm.cmd run dev` automaticamente.

### Opções Avançadas

```bash
# Sem Vite watch (apenas PHP server)
php console serve --no-vite

# Host/port customizados
php console serve --host=192.168.1.100 --port=3000

# Verbose (mostra output do Vite)
php console serve -v
```

---

## Migrações (Phinx)

### Criar Migration

```bash
php console make:migration create_users_table
# Cria: database/migrations/YYYYMMDDHHMMSS_create_users_table.php
```

### Template Phinx (Padrão do Projeto)

```php
<?php
declare(strict_types=1);

use Phinx\Migration\AbstractMigration;

final class CreateUsersTable extends AbstractMigration
{
    public function change(): void
    {
        $this->table('users', ['id' => 'id', 'primary_key' => 'id'])
            ->addColumn('name', 'string', ['limit' => 255])
            ->addColumn('email', 'string', ['limit' => 255])
            ->addColumn('password', 'string', ['limit' => 255])
            ->addColumn('email_verified_at', 'datetime', ['null' => true])
            ->addColumn('remember_token', 'string', ['limit' => 100, 'null' => true])
            ->addColumn('created_at', 'datetime', ['null' => true])
            ->addColumn('updated_at', 'datetime', ['null' => true])
            ->addIndex(['email'], ['unique' => true, 'name' => 'users_email_unique'])
            ->create();
    }
}
```

### Regras de Ouro

| Regra | Explicação |
|-------|------------|
| **`version_order: creation`** | Prefixo timestamp define ordem (config em `phinx.php`) |
| **Aditivas apenas** | Nunca `DROP`/`removeColumn` em tabelas com dados sem migration de dados |
| **`change()` preferível** | Phinx calcula up/down automaticamente para operações reversíveis |
| **`up()`/`down()`** | Apenas quando irreversível (ex: `renameTable`, `dropTable`) |
| **Índices nomeados** | `addIndex(['col'], ['name' => 'custom_name'])` para rollback confiável |

### Operações Comuns

```php
// Criar tabela
$this->table('posts')
    ->addColumn('title', 'string', ['limit' => 255])
    ->addColumn('content', 'text')
    ->addColumn('user_id', 'integer')
    ->addColumn('published_at', 'datetime', ['null' => true])
    ->addColumn('created_at', 'datetime')
    ->addColumn('updated_at', 'datetime')
    ->addForeignKey('user_id', 'users', 'id', ['delete' => 'CASCADE', 'update' => 'CASCADE'])
    ->addIndex(['user_id'])
    ->create();

// Adicionar coluna
$this->table('users')
    ->addColumn('phone', 'string', ['limit' => 20, 'null' => true, 'after' => 'email'])
    ->save();

// Renomear coluna (irreversível - use up/down)
public function up(): void
{
    $this->execute("ALTER TABLE users RENAME COLUMN phone TO telefone");
}
public function down(): void
{
    $this->execute("ALTER TABLE users RENAME COLUMN telefone TO phone");
}

// Adicionar índice único
$this->table('users')
    ->addIndex(['email'], ['unique' => true, 'name' => 'users_email_unique'])
    ->save();
```

### Executar Migrações

```bash
# Pendentes
php console migrate

# Até versão específica (timestamp)
php console migrate --target=20261016000000

# Até data
php console migrate --date=2026-10-16

# Dry-run (mostra SQL sem executar)
php console migrate --dry-run

# Fake (marca como executado sem rodar SQL)
php console migrate --fake

# Migrar + seeders
php console migrate --seed

# Recriar tudo (CUIDADO: perde dados!)
php console migrate:fresh --seed --force

# Rollback último batch
php console migrate:rollback

# Rollback até versão
php console migrate:rollback --target=20261016000000

# Status
php console migrate:status
```

---

## Seeders

### Criar Seeder

```bash
php console make:seed UserSeeder
# Cria: database/seeds/UserSeeder.php
```

### Template Seeder (Idempotente — Seguro para Rodar Múltiplas Vezes)

```php
<?php
declare(strict_types=1);

use Phinx\Seed\AbstractSeed;

final class UserSeeder extends AbstractSeed
{
    public function run(): void
    {
        $users = [
            [
                'name' => 'Administrador',
                'email' => 'admin@local',
                'password' => password_hash('secret', PASSWORD_DEFAULT),
                'email_verified_at' => date('Y-m-d H:i:s'),
                'created_at' => date('Y-m-d H:i:s'),
                'updated_at' => date('Y-m-d H:i:s'),
            ],
            [
                'name' => 'Usuário Teste',
                'email' => 'teste@local',
                'password' => password_hash('secret', PASSWORD_DEFAULT),
                'email_verified_at' => date('Y-m-d H:i:s'),
                'created_at' => date('Y-m-d H:i:s'),
                'updated_at' => date('Y-m-d H:i:s'),
            ],
        ];

        // IDEMPOTENTE: não duplica se rodar 2x
        $existing = $this->fetchAll('SELECT email FROM users');
        $existingEmails = array_column($existing, 'email');

        $data = array_filter($users, fn($u) => !in_array($u['email'], $existingEmails, true));

        if ($data) {
            $this->table('users')->insert($data)->save();
            $this->log(sprintf('Inseridos %d usuários', count($data)));
        } else {
            $this->log('Usuários já existem, pulando...');
        }
    }
}
```

### Seeder com Dependências (Foreign Keys)

```php
<?php
declare(strict_types=1);

use Phinx\Seed\AbstractSeed;

final class TurmaSeeder extends AbstractSeed
{
    public function run(): void
    {
        // Garante que escolas existem primeiro
        $escolas = $this->fetchAll('SELECT id FROM escolas');
        if (empty($escolas)) {
            $this->log('Nenhuma escola encontrada. Rode EscolaSeeder primeiro.');
            return;
        }

        $turmas = [];
        foreach ($escolas as $escola) {
            $turmas[] = [
                'nome' => '1º Ano A',
                'escola_id' => $escola['id'],
                'ano_letivo' => date('Y'),
                'ativa' => true,
                'created_at' => date('Y-m-d H:i:s'),
                'updated_at' => date('Y-m-d H:i:s'),
            ];
        }

        $existing = $this->fetchAll('SELECT nome, escola_id FROM turmas');
        $existingKeys = array_map(fn($t) => $t['nome'].'|'.$t['escola_id'], $existing);

        $data = array_filter($turmas, fn($t) => !in_array($t['nome'].'|'.$t['escola_id'], $existingKeys, true));

        if ($data) {
            $this->table('turmas')->insert($data)->save();
        }
    }
}
```

### Executar Seeders

```bash
# Todos (ordem alfabética)
php console seed:run

# Específico
php console seed:run --seed=UserSeeder
php console seed:run --class=UserSeeder  # Alias

# Dry-run
php console seed:run --dry-run

# Com migrate
php console migrate --seed
```

---

## Banco de Dados (MySQL/PostgreSQL)

```bash
# Cria database (lê DATABASE_NAME do .env)
php console db:create

# Remove database (pergunta confirmação)
php console db:drop

# Exporta para arquivo
php console db:export -o backup.sql
php console db:export  # stdout
```

**SQLite:** `db:create`/`db:drop` criam/removem o arquivo automaticamente. MySQL/PostgreSQL precisam servidor rodando.

---

## Make Commands (Scaffold) — Detalhado

### Controller

```bash
php console make:controller ProdutoController
```

**Gera:**
```php
<?php
declare(strict_types=1);

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Application\Services\ProdutoService;

class ProdutoController extends Controller
{
    public function __construct(private ProdutoService $service) {}

    public function index(): string
    {
        $produtos = $this->service->all();
        return view('produtos.index', compact('produtos'));
    }

    public function create(): string
    {
        return view('produtos.create');
    }

    public function store(Request $request): \Symfony\Component\HttpFoundation\RedirectResponse
    {
        $data = validate($request->all(), [
            'nome' => 'required|string|max:255',
            'preco' => 'required|numeric|min:0',
        ]);
        
        $this->service->create($data);
        flash()->success('Produto criado!');
        return redirect()->route('produtos.index');
    }

    public function show(int $id): string
    {
        $produto = $this->service->find($id);
        return view('produtos.show', compact('produto'));
    }

    public function edit(int $id): string
    {
        $produto = $this->service->find($id);
        return view('produtos.edit', compact('produto'));
    }

    public function update(Request $request, int $id): \Symfony\Component\HttpFoundation\RedirectResponse
    {
        $data = validate($request->all(), [
            'nome' => 'required|string|max:255',
            'preco' => 'required|numeric|min:0',
        ]);
        
        $this->service->update($id, $data);
        flash()->success('Produto atualizado!');
        return redirect()->route('produtos.index');
    }

    public function destroy(int $id): \Symfony\Component\HttpFoundation\RedirectResponse
    {
        $this->service->delete($id);
        flash()->success('Produto removido!');
        return redirect()->route('produtos.index');
    }
}
```

### Model + Migration

```bash
php console make:model Produto
```

**Gera Model:**
```php
<?php
declare(strict_types=1);

namespace App\Infrastructure\Persistence\Eloquent;

use Illuminate\Database\Eloquent\Model;

class Produto extends Model
{
    protected $table = 'produtos';
    protected $fillable = ['nome', 'preco', 'descricao', 'ativo'];
    protected $casts = [
        'preco' => 'decimal:2',
        'ativo' => 'boolean',
    ];
    
    // Scopes
    public function scopeAtivos($query)
    {
        return $query->where('ativo', true);
    }
}
```

**Gera Migration:**
```php
// database/migrations/YYYYMMDDHHMMSS_create_produtos_table.php
$this->table('produtos')
    ->addColumn('nome', 'string', ['limit' => 255])
    ->addColumn('preco', 'decimal', ['precision' => 10, 'scale' => 2])
    ->addColumn('descricao', 'text', ['null' => true])
    ->addColumn('ativo', 'boolean', ['default' => true])
    ->addColumn('created_at', 'datetime')
    ->addColumn('updated_at', 'datetime')
    ->create();
```

### Service

```bash
php console make:service ProdutoService
```

**Gera:**
```php
<?php
declare(strict_types=1);

namespace App\Application\Services;

use App\Infrastructure\Persistence\Eloquent\Produto;
use Illuminate\Database\Eloquent\Collection;

class ProdutoService
{
    public function all(): Collection
    {
        return Produto::query()->orderBy('nome')->get();
    }

    public function find(int $id): ?Produto
    {
        return Produto::find($id);
    }

    public function create(array $data): Produto
    {
        return Produto::create($data);
    }

    public function update(int $id, array $data): bool
    {
        $produto = $this->find($id);
        if (!$produto) return false;
        return $produto->update($data);
    }

    public function delete(int $id): bool
    {
        $produto = $this->find($id);
        if (!$produto) return false;
        return $produto->delete();
    }
}
```

### Middleware

```bash
php console make:middleware ApiAuth
```

**Gera:**
```php
<?php
declare(strict_types=1);

namespace App\Http\Middleware;

use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Server\MiddlewareInterface;
use Psr\Http\Server\RequestHandlerInterface;

class ApiAuth implements MiddlewareInterface
{
    public function process(ServerRequestInterface $request, RequestHandlerInterface $handler): ResponseInterface
    {
        // Valida token API
        $token = $request->getHeaderLine('Authorization');
        // ... lógica
        
        return $handler->handle($request);
    }
}
```

### Repository

```bash
php console make:repository ProdutoRepository
```

**Gera:**
```php
<?php
declare(strict_types=1);

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\Contracts\ProdutoRepositoryInterface;
use Illuminate\Database\Eloquent\Collection;

class ProdutoRepository implements ProdutoRepositoryInterface
{
    public function all(): Collection
    {
        return Produto::all();
    }

    public function find(int $id): ?Produto
    {
        return Produto::find($id);
    }

    public function create(array $data): Produto
    {
        return Produto::create($data);
    }
}
```

### View

```bash
php console make:view produtos/index
```

**Gera:** `resources/views/produtos/index.blade.php` com template básico.

---

## Stubs Personalizados

Stubs originais em: `vendor/sala/console/src/Stubs/`

Para sobrescrever, crie em `app/Console/Stubs/`:

```
app/Console/Stubs/
├── controller.stub
├── model.stub
├── service.stub
├── middleware.stub
├── repository.stub
└── view.stub
```

**Exemplo: controller.stub personalizado**
```php
<?php
declare(strict_types=1);

namespace {{ namespace }};

use Illuminate\Http\Request;
use App\Application\Services\{{ service }};

class {{ class }} extends Controller
{
    public function __construct(private {{ service }} $service) {}

    public function index(): string
    {
        {{#items}}
        $items = $this->service->all();
        return view('{{ view_path }}.index', compact('items'));
        {{/items}}
    }
    // ... métodos resource
}
```

---

## Phinx Direto (vendor/bin/phinx)

```bash
# Mesmos comandos, saída mais verbosa
php vendor/bin/phinx migrate -e dev
php vendor/bin/phinx status -e dev
php vendor/bin/phinx rollback -e dev -t 0
php vendor/bin/phinx seed:run -e dev

# Opções globais
-c, --configuration=    # Arquivo config (default: phinx.php)
-p, --parser=           # Parser (php, yaml, json)
-e, --environment=      # Ambiente (dev, production, testing)
--no-info               # Oculta info de debug (adapter, database, etc.)
-q, --quiet             # Apenas erros
--silent                # Nada (nem erros)
-v|vv|vvv               # Verbosidade
```

---

## DatabaseManager (Interno — Como Funciona)

Duas implementações baseadas no adapter:

| Classe | Adapter | Comportamento |
|--------|---------|---------------|
| `DatabaseManager` | mysql/pgsql | Pergunta `Y/n` para criar DB, usa `INFORMATION_SCHEMA` |
| `SqliteDatabaseManager` | sqlite | Cria arquivo silenciosamente, usa `PRAGMA` |

**Detecção automática no `console`:**
```php
$isSqlite = ($defaultConnection === 'sqlite' || ($dbConfig['driver'] ?? null) === 'sqlite');
$dbManager = $isSqlite
    ? new \App\Console\SqliteDatabaseManager($dbConfig)
    : new DatabaseManager($dbConfig);
```

---

## Criar Comando Customizado

### 1. Classe do Comando

```php
<?php
declare(strict_types=1);

namespace App\Console\Commands;

use Sala\Console\Console\Commands\BaseCommand;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;

#[AsCommand(name: 'app:sync-escolas', description: 'Sincroniza escolas do sistema externo')]
class SyncEscolasCommand extends BaseCommand
{
    protected function configure(): void
    {
        $this
            ->addOption('escola-id', 'e', InputOption::VALUE_REQUIRED, 'ID da escola específica')
            ->addOption('force', 'f', InputOption::VALUE_NONE, 'Força sincronização completa')
            ->addOption('dry-run', 'd', InputOption::VALUE_NONE, 'Simula sem salvar');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $escolaId = $input->getOption('escola-id');
        $force = $input->getOption('force');
        $dryRun = $input->getOption('dry-run');

        $this->info('Iniciando sincronização de escolas...');
        
        if ($dryRun) {
            $this->warn('MODO DRY-RUN: nenhuma alteração será salva');
        }

        $service = app(\App\Application\Services\EscolaSyncService::class);
        $result = $service->sync($escolaId, $force, $dryRun);

        $this->table(
            ['Escola', 'Status', 'Alunos', 'Turmas'],
            array_map(fn($r) => [$r['nome'], $r['status'], $r['alunos'], $r['turmas']], $result)
        );

        $this->success('Sincronização concluída!');
        return self::SUCCESS;
    }
}
```

### 2. Registrar no ConsoleApplication

No `bootstrap/app.php` ou `console` (após criar o `$app`):

```php
$app->addCommand(new \App\Console\Commands\SyncEscolasCommand());
```

Ou Service Provider style:

```php
// app/Console/CommandsProvider.php
class CommandsProvider
{
    public static function register(\Sala\Console\ConsoleApplication $app): void
    {
        $commands = [
            \App\Console\Commands\SyncEscolasCommand::class,
            \App\Console\Commands\BackupCommand::class,
            \App\Console\Commands\RelatorioCommand::class,
        ];
        
        foreach ($commands as $command) {
            $app->addCommand(new $command());
        }
    }
}

// No console:
CommandsProvider::register($app);
```

---

## Troubleshooting Console

### ❌ `php console` → "Could not open input file: console"

```bash
# Copiar entry point
cp vendor/sala/console/bin/console console
chmod +x console
```

### ❌ `php console serve` → Vite não inicia

```bash
# Verificar se package.json existe e tem script dev
cat package.json | grep -A2 '"dev"'

# Rebuild assets
npm run build

# Tentar Vite direto
npm run dev
```

### ❌ `php console migrate` → "Connection refused" (MySQL)

```bash
# Verificar se MySQL está rodando
mysqladmin ping -h 127.0.0.1 -u root -p

# Verificar .env
grep DATABASE_ .env

# Testar conexão manual
php -r "
\$pdo = new PDO('mysql:host=127.0.0.1;dbname=sala', 'root', '');
echo 'OK';
"
```

### ❌ `php console make:migration` → "Class not found"

```bash
# Atualizar autoloader
composer dump-autoload

# Verificar se Phinx está instalado
composer show robmorgan/phinx
```

---

## Próximos Passos

1. **[Frontend →](05-frontend.html)** — Vite, Tailwind, Alpine patterns
2. **[Dependências →](06-dependencies.html)** — Mapa completo de pacotes
3. **[Testes →](07-testing.html)** — Pest, PHPStan, Pint, CI