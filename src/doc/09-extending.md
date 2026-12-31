# Extendendo o Framework

## Visão Geral de Extensibilidade

O Sala Framework foi desenhado para ser **explícito e extensível**. Não há "mágica" — tudo é configurado manualmente no `bootstrap/app.php` ou via Service Providers.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         PONTOS DE EXTENSÃO                                  │
└─────────────────────────────────────────────────────────────────────────────┘

bootstrap/app.php
      │
      ├── Container Bindings      → Services, Repositories, Interfaces
      ├── Middleware Groups       → Auth, CSRF, Rate Limit, Custom
      ├── Route Groups            → API, Web, Admin, Multi-tenant
      ├── Event Listeners         → Domain Events → Actions
      ├── Blade Directives        → @datetime, @money, @svg, custom
      ├── Validation Rules        → Custom Rules (TelefoneBr, CPF, CNPJ)
      ├── Console Commands        → php console meu:comando
      ├── Database Connections    → Multi-DB, Read/Write, Tenant
      └── Schedule (Cron)         → Jobs agendados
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
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

#[AsCommand(
    name: 'app:sync-escolas',
    description: 'Sincroniza escolas do sistema externo'
)]
class SyncEscolasCommand extends BaseCommand
{
    protected function configure(): void
    {
        $this
            ->addArgument('codigo', InputArgument::OPTIONAL, 'Código da escola específica')
            ->addOption('force', 'f', InputOption::VALUE_NONE, 'Força sincronização completa (ignora cache)')
            ->addOption('dry-run', 'd', InputOption::VALUE_NONE, 'Simula sem salvar alterações')
            ->addOption('batch', 'b', InputOption::VALUE_REQUIRED, 'Tamanho do lote', '100')
            ->setHelp('Sincroniza dados de escolas da API externa.
            
Exemplos:
  php console app:sync-escolas              # Todas as escolas
  php console app:sync-escolas 12345        # Escola específica
  php console app:sync-escolas --force      # Força sincronização completa
  php console app:sync-escolas --dry-run    # Simula apenas');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        
        $codigo = $input->getArgument('codigo');
        $force = $input->getOption('force');
        $dryRun = $input->getOption('dry-run');
        $batchSize = (int) $input->getOption('batch');

        $io->title('Sincronização de Escolas');
        
        if ($dryRun) {
            $io->warning('MODO DRY-RUN: nenhuma alteração será salva');
        }

        $service = app(\App\Application\Services\EscolaSyncService::class);
        
        $progress = $io->createProgressBar(0);
        $progress->setFormat(' %current%/%max% [%bar%] %percent:3s%% %elapsed:6s%/%estimated:-6s% %memory:6s%');

        $result = $service->sync($codigo, $force, $dryRun, $batchSize, function ($current, $total) use ($progress, $io) {
            if ($progress->getMaxSteps() !== $total) {
                $progress->setMaxSteps($total);
            }
            $progress->setProgress($current);
        });

        $progress->finish();
        $io->newLine(2);

        // Tabela de resultados
        $io->table(
            ['Escola', 'Status', 'Alunos', 'Turmas', 'Atualizados'],
            array_map(fn($r) => [
                $r['nome'],
                $r['status'],
                $r['alunos'],
                $r['turmas'],
                $r['atualizados'],
            ], $result['details'])
        );

        $io->success(sprintf(
            'Sincronização concluída! %d escolas, %d criadas, %d atualizadas, %d erros',
            $result['total'],
            $result['created'],
            $result['updated'],
            $result['errors']
        ));

        return self::SUCCESS;
    }
}
```

### 2. Registrar no ConsoleApplication

**Opção A: Direto no `console` (após criar `$app`)**

```php
// console (entry point)
$app->addCommand(new \App\Console\Commands\SyncEscolasCommand());
```

**Opção B: Service Provider Style (Recomendado para muitos comandos)**

```php
// app/Console/CommandsProvider.php
<?php
declare(strict_types=1);

namespace App\Console;

use Sala\Console\ConsoleApplication;

class CommandsProvider
{
    public static function register(ConsoleApplication $app): void
    {
        $commands = [
            \App\Console\Commands\SyncEscolasCommand::class,
            \App\Console\Commands\BackupCommand::class,
            \App\Console\Commands\RelatorioCommand::class,
            \App\Console\Commands\LimpezaCommand::class,
        ];
        
        foreach ($commands as $command) {
            $app->addCommand(new $command());
        }
    }
}
```

```php
// No console entry point:
\App\Console\CommandsProvider::register($app);
```

---

## Criar Middleware

### Base Middleware (PSR-15)

```php
<?php
declare(strict_types=1);

namespace App\Http\Middleware;

use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Server\MiddlewareInterface;
use Psr\Http\Server\RequestHandlerInterface;

class EnsureEscolaContext implements MiddlewareInterface
{
    public function process(ServerRequestInterface $request, RequestHandlerInterface $handler): ResponseInterface
    {
        // Verifica se usuário tem escola_id na session
        if (!session()->has('escola_id')) {
            return redirect('/selecionar-escola')
                ->with('error', 'Selecione uma escola para continuar');
        }
        
        // Adiciona escola_id aos atributos do request para uso posterior
        $request = $request->withAttribute('escola_id', session()->get('escola_id'));
        
        return $handler->handle($request);
    }
}
```

### Middleware com Parâmetros

```php
<?php
declare(strict_types=1);

namespace App\Http\Middleware;

use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Server\MiddlewareInterface;
use Psr\Http\Server\RequestHandlerInterface;

class RoleMiddleware implements MiddlewareInterface
{
    public function __construct(
        private array $allowedRoles
    ) {}

    public function process(ServerRequestInterface $request, RequestHandlerInterface $handler): ResponseInterface
    {
        $user = session()->get('user');
        
        if (!$user) {
            return redirect('/login')->with('error', 'Faça login para continuar');
        }
        
        if (!in_array($user->role, $this->allowedRoles, true)) {
            return redirect('/')->with('error', 'Acesso negado')->withStatus(403);
        }
        
        return $handler->handle($request);
    }
}
```

### Registrar Middleware

```php
// bootstrap/app.php

// 1. Grupo customizado
$router->middlewareGroup('escola', [
    \App\Http\Middleware\EnsureEscolaContext::class,
    \App\Http\Middleware\VerifyCsrfToken::class,
]);

$router->middlewareGroup('admin', [
    \App\Http\Middleware\EnsureEscolaContext::class,
    \App\Http\Middleware\RoleMiddleware::class, // Precisa de factory para parâmetros
    \App\Http\Middleware\VerifyCsrfToken::class,
]);

// 2. Adicionar ao grupo 'web' existente
$router->pushMiddlewareToGroup('web', \App\Http\Middleware\TrimStrings::class);
$router->pushMiddlewareToGroup('web', \App\Http\Middleware\ConvertEmptyStringsToNull::class);

// 3. Em rota específica
$router->get('/turmas', [TurmaController::class, 'index'])
    ->middleware(\App\Http\Middleware\EnsureEscolaContext::class);

$router->group(['middleware' => 'escola'], function ($router) {
    $router->resource('turmas', TurmaController::class);
    $router->resource('alunos', AlunoController::class);
});

// 4. Middleware global (todas as rotas)
$router->pushMiddlewareToGroup('web', \App\Http\Middleware\AddSecurityHeaders::class);
```

### Factory para Middleware com Parâmetros

```php
// bootstrap/app.php
$router->middleware('role', function ($roles) {
    return new \App\Http\Middleware\RoleMiddleware(explode(',', $roles));
});

// Uso na rota
$router->get('/admin/users', [Admin\UserController::class, 'index'])
    ->middleware('role:admin,supervisor');
```

---

## Criar Service

### Service Básico

```php
<?php
declare(strict_types=1);

namespace App\Application\Services;

use App\Infrastructure\Persistence\Eloquent\UserRepository;
use App\Domain\Contracts\UserRepositoryInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\Hash;

class UserService
{
    public function __construct(
        private UserRepositoryInterface $users
    ) {}

    public function all(): Collection
    {
        return $this->users->all();
    }

    public function find(int $id): ?\App\Infrastructure\Persistence\Eloquent\User
    {
        return $this->users->find($id);
    }

    public function create(array $data): \App\Infrastructure\Persistence\Eloquent\User
    {
        $data['password'] = Hash::make($data['password']);
        return $this->users->create($data);
    }

    public function update(int $id, array $data): bool
    {
        $user = $this->find($id);
        if (!$user) return false;
        
        if (isset($data['password'])) {
            $data['password'] = Hash::make($data['password']);
        }
        
        return $user->update($data);
    }

    public function delete(int $id): bool
    {
        $user = $this->find($id);
        if (!$user) return false;
        return $user->delete();
    }
    
    // Business logic
    public function activate(int $id): bool
    {
        return $this->update($id, ['ativo' => true]);
    }
    
    public function deactivate(int $id): bool
    {
        return $this->update($id, ['ativo' => false]);
    }
}
```

### Registrar no Container (bootstrap/app.php)

```php
// Singleton (instância única compartilhada)
$container->singleton(
    \App\Application\Services\UserService::class,
    fn($c) => new \App\Application\Services\UserService(
        $c->get(\App\Infrastructure\Persistence\Eloquent\UserRepository::class)
    )
);

// Ou binding simples (nova instância a cada resolução)
$container->bind(
    \App\Application\Services\UserService::class,
    fn() => new \App\Application\Services\UserService(
        app(\App\Infrastructure\Persistence\Eloquent\UserRepository::class)
    )
);

// Interface binding (para injeção por interface)
$container->bind(
    \App\Domain\Contracts\UserServiceInterface::class,
    \App\Application\Services\UserService::class
);
```

### Usar no Controller

```php
<?php
declare(strict_types=1);

namespace App\Http\Controllers;

use App\Application\Services\UserService;
use Illuminate\Http\Request;

class UserController extends Controller
{
    // Injeção automática via container (se type-hintado)
    public function __construct(private UserService $userService) {}

    public function index(): string
    {
        $users = $this->userService->all();
        return view('users.index', compact('users'));
    }

    public function store(Request $request): \Symfony\Component\HttpFoundation\RedirectResponse
    {
        $data = validate($request->all(), [
            'name' => 'required|string|max:255',
            'email' => 'required|email|unique:users,email',
            'password' => 'required|min:8|confirmed',
        ]);
        
        $this->userService->create($data);
        flash()->success('Usuário criado!');
        return redirect()->route('users.index');
    }
}
```

---

## Criar Repository

### Interface (Domain)

```php
<?php
declare(strict_types=1);

namespace App\Domain\Contracts;

use App\Infrastructure\Persistence\Eloquent\User;
use Illuminate\Database\Eloquent\Collection;

interface UserRepositoryInterface
{
    public function all(): Collection;
    public function find(int $id): ?User;
    public function findByEmail(string $email): ?User;
    public function create(array $data): User;
    public function update(int $id, array $data): bool;
    public function delete(int $id): bool;
    public function getAtivos(): Collection;
}
```

### Implementação (Eloquent)

```php
<?php
declare(strict_types=1);

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\Contracts\UserRepositoryInterface;
use Illuminate\Database\Eloquent\Collection;

class UserRepository implements UserRepositoryInterface
{
    public function all(): Collection
    {
        return User::query()->orderBy('nome')->get();
    }

    public function find(int $id): ?User
    {
        return User::find($id);
    }

    public function findByEmail(string $email): ?User
    {
        return User::where('email', $email)->first();
    }

    public function create(array $data): User
    {
        return User::create($data);
    }

    public function update(int $id, array $data): bool
    {
        $user = $this->find($id);
        if (!$user) return false;
        return $user->update($data);
    }

    public function delete(int $id): bool
    {
        $user = $this->find($id);
        if (!$user) return false;
        return $user->delete();
    }

    public function getAtivos(): Collection
    {
        return User::query()->where('ativo', true)->orderBy('nome')->get();
    }
}
```

### Registrar no Container

```php
// bootstrap/app.php
$container->bind(
    \App\Domain\Contracts\UserRepositoryInterface::class,
    \App\Infrastructure\Persistence\Eloquent\UserRepository::class
);

// Ou singleton se o repository tiver estado
$container->singleton(
    \App\Domain\Contracts\UserRepositoryInterface::class,
    \App\Infrastructure\Persistence\Eloquent\UserRepository::class
);
```

---

## Adicionar Nova Conexão DB

### 1. config/database.php

```php
'connections' => [
    // ... existentes
    
    'minha_db' => [
        'driver' => 'mysql',
        'host' => env('MINHA_DB_HOST', '127.0.0.1'),
        'port' => env('MINHA_DB_PORT', 3306),
        'database' => env('MINHA_DB_NAME', 'minha_db'),
        'username' => env('MINHA_DB_USER', 'root'),
        'password' => env('MINHA_DB_PASS', ''),
        'charset' => 'utf8mb4',
        'collation' => 'utf8mb4_unicode_ci',
        'prefix' => '',
        'strict' => true,
        'engine' => 'InnoDB',
        'options' => [
            PDO::ATTR_EMULATE_PREPARES => false,
        ],
    ],
    
    // Read/Write replica (se suportado)
    'mysql_read' => [
        'driver' => 'mysql',
        'host' => env('DB_READ_HOST', '127.0.0.1'),
        // ... mesmo user/pass/database
    ],
    'mysql_write' => [
        'driver' => 'mysql',
        'host' => env('DB_WRITE_HOST', '127.0.0.1'),
        // ... mesmo user/pass/database
    ],
],
```

### 2. .env

```ini
MINHA_DB_HOST=127.0.0.1
MINHA_DB_PORT=3306
MINHA_DB_NAME=minha_db
MINHA_DB_USER=usuario
MINHA_DB_PASS=senha
```

### 3. Usar no Model

```php
<?php
declare(strict_types=1);

namespace App\Infrastructure\Persistence\Eloquent;

use Illuminate\Database\Eloquent\Model;

class MinhaTabela extends Model
{
    protected $connection = 'minha_db';
    protected $table = 'minha_tabela';
    protected $fillable = ['campo1', 'campo2'];
}
```

### 4. Usar em Query

```php
// Via DB facade (se configurado)
DB::connection('minha_db')->table('tabela')->get();

// Via Capsule
$capsule = app('db');
$capsule->connection('minha_db')->table('tabela')->get();

// Transação em conexão específica
$capsule->connection('minha_db')->transaction(function () {
    // ...
});
```

---

## Custom Blade Directives

### Registrar no bootstrap/app.php

```php
// Após criar o container e view
$blade = $container->make('view');

// @datetime($date) → "31/12/2026 14:30"
$blade->directive('datetime', function ($expression) {
    return "<?php echo \\Carbon\\Carbon::parse($expression)->format('d/m/Y H:i'); ?>";
});

// @date($date) → "31/12/2026"
$blade->directive('date', function ($expression) {
    return "<?php echo \\Carbon\\Carbon::parse($expression)->format('d/m/Y'); ?>";
});

// @money($value) → "R$ 1.234,56"
$blade->directive('money', function ($expression) {
    return "<?php echo 'R$ ' . number_format($expression, 2, ',', '.'); ?>";
});

// @cpf($value) → "123.456.789-00"
$blade->directive('cpf', function ($expression) {
    return "<?php 
        \$v = preg_replace('/\\D/', '', $expression);
        echo preg_replace('/(\\d{3})(\\d{3})(\\d{3})(\\d{2})/', '\$1.\$2.\$3-\$4', \$v);
    ?>";
});

// @cnpj($value) → "12.345.678/0001-90"
$blade->directive('cnpj', function ($expression) {
    return "<?php 
        \$v = preg_replace('/\\D/', '', $expression);
        echo preg_replace('/(\\d{2})(\\d{3})(\\d{3})(\\d{4})(\\d{2})/', '\$1.\$2.\$3/\$4-\$5', \$v);
    ?>";
});

// @svg('icon-name') → Inline SVG
$blade->directive('svg', function ($expression) {
    return "<?php echo file_get_contents(resource_path('svg/'.$expression.'.svg')); ?>";
});

// @env('KEY') → valor do .env
$blade->directive('env', function ($expression) {
    return "<?php echo env($expression); ?>";
});
```

### Uso nas Views

```blade
<p>Criado em: @datetime($user->created_at)</p>
<p>Valor: @money($produto->preco)</p>
<p>CPF: @cpf($cliente->cpf)</p>
<p>CNPJ: @cnpj($empresa->cnpj)</p>

<svg class="w-6 h-6">@svg('heroicon-check')</svg>

@env('APP_URL')
```

---

## Custom Validation Rules

### Rule Class

```php
<?php
declare(strict_types=1);

namespace App\Http\Validation\Rules;

use Illuminate\Contracts\Validation\Rule;

class TelefoneBr implements Rule
{
    public function __construct(
        private bool $withDdd = true,
        private bool $mobileOnly = false
    ) {}

    public function passes($attribute, $value): bool
    {
        if (!is_string($value)) return false;
        
        // Remove formatação
        $numbers = preg_replace('/\D/', '', $value);
        
        // Validar DDD (11-99)
        if ($this->withDdd) {
            if (strlen($numbers) < 10 || strlen($numbers) > 11) return false;
            $ddd = (int) substr($numbers, 0, 2);
            if ($ddd < 11 || $ddd > 99) return false;
        } else {
            if (strlen($numbers) < 8 || strlen($numbers) > 9) return false;
        }
        
        // Mobile only: 9º dígito deve ser 9
        if ($this->mobileOnly && strlen($numbers) === 11) {
            $nonMobileDigit = (int) substr($numbers, 2, 1);
            if ($nonMobileDigit !== 9) return false;
        }
        
        return true;
    }

    public function message(): string
    {
        $msg = 'O :attribute deve ser um telefone brasileiro válido';
        if ($this->withDdd) $msg .= ' com DDD';
        if ($this->mobileOnly) $msg .= ' (apenas celular)';
        $msg .= ' (ex: (11) 99999-9999).';
        return $msg;
    }
}
```

### Rule: CPF

```php
<?php
declare(strict_types=1);

namespace App\Http\Validation\Rules;

use Illuminate\Contracts\Validation\Rule;

class Cpf implements Rule
{
    public function passes($attribute, $value): bool
    {
        if (!is_string($value)) return false;
        
        $cpf = preg_replace('/\D/', '', $value);
        
        if (strlen($cpf) !== 11) return false;
        if (preg_match('/^(\d)\1+$/', $cpf)) return false; // Todos dígitos iguais
        
        // Validar dígitos verificadores
        for ($t = 9; $t < 11; $t++) {
            $sum = 0;
            for ($i = 0; $i < $t; $i++) {
                $sum += (int)$cpf[$i] * ($t + 1 - $i);
            }
            $digit = (($sum * 10) % 11) % 10;
            if ((int)$cpf[$t] !== $digit) return false;
        }
        
        return true;
    }

    public function message(): string
    {
        return 'O :attribute deve ser um CPF válido.';
    }
}
```

### Rule: CNPJ

```php
<?php
declare(strict_types=1);

namespace App\Http\Validation\Rules;

use Illuminate\Contracts\Validation\Rule;

class Cnpj implements Rule
{
    public function passes($attribute, $value): bool
    {
        if (!is_string($value)) return false;
        
        $cnpj = preg_replace('/\D/', '', $value);
        
        if (strlen($cnpj) !== 14) return false;
        if (preg_match('/^(\d)\1+$/', $cnpj)) return false;
        
        // Validar dígitos verificadores
        $weights1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
        $weights2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
        
        for ($t = 12, $w = 0; $t < 14; $t++, $w++) {
            $sum = 0;
            $weights = $t === 12 ? $weights1 : $weights2;
            for ($i = 0; $i < $t; $i++) {
                $sum += (int)$cnpj[$i] * $weights[$i + $w];
            }
            $digit = $sum % 11;
            $digit = $digit < 2 ? 0 : 11 - $digit;
            if ((int)$cnpj[$t] !== $digit) return false;
        }
        
        return true;
    }

    public function message(): string
    {
        return 'O :attribute deve ser um CNPJ válido.';
    }
}
```

### Uso no Controller

```php
use App\Http\Validation\Rules\TelefoneBr;
use App\Http\Validation\Rules\Cpf;
use App\Http\Validation\Rules\Cnpj;

$validator = validator($data, [
    'telefone' => ['required', new TelefoneBr(withDdd: true, mobileOnly: true)],
    'cpf' => ['required', new Cpf()],
    'cnpj' => ['required', new Cnpj()],
]);

// Ou com validate() que lança exception
$validated = validate($data, [
    'telefone' => ['required', new TelefoneBr()],
]);
```

---

## Event System

### 1. Criar Evento

```php
<?php
declare(strict_types=1);

namespace App\Events;

use App\Infrastructure\Persistence\Eloquent\User;

class UsuarioCadastrado
{
    public function __construct(
        public readonly User $user,
        public readonly string $ip,
    ) {}
}
```

### 2. Criar Listener

```php
<?php
declare(strict_types=1);

namespace App\Listeners;

use App\Events\UsuarioCadastrado;
use App\Application\Services\EmailService;

class EnviarEmailBoasVindas
{
    public function __construct(private EmailService $email) {}

    public function handle(UsuarioCadastrado $event): void
    {
        $this->email->send(
            $event->user->email,
            'Bem-vindo ao Sala Framework!',
            view('emails.boas-vindas', ['user' => $event->user])
        );
        
        // Log
        activity()->log("Email de boas-vindas enviado para {$event->user->email}");
    }
}
```

### 3. Registrar no bootstrap/app.php

```php
$events = $container->make('events');

// Listener simples
$events->listen(
    \App\Events\UsuarioCadastrado::class,
    \App\Listeners\EnviarEmailBoasVindas::class
);

// Múltiplos listeners para mesmo evento
$events->listen(\App\Events\UsuarioCadastrado::class, [
    \App\Listeners\EnviarEmailBoasVindas::class,
    \App\Listeners\CriarPastaUsuario::class,
    \App\Listeners\LogAuditoria::class,
]);

// Listener com closure
$events->listen(\App\Events\PedidoCriado::class, function ($event) {
    // Lógica inline
    $event->pedido->itens->each->reservarEstoque();
});

// Subscriber (classe com múltiplos listeners)
$events->subscribe(\App\Listeners\UsuarioEventSubscriber::class);
```

### 4. Disparar Evento

```php
// No Service/Controller
use App\Events\UsuarioCadastrado;

public function store(Request $request)
{
    $user = $this->userService->create($data);
    
    // Via helper global
    event(new UsuarioCadastrado($user, $request->ip()));
    
    // Ou via container
    app('events')->dispatch(new UsuarioCadastrado($user, $request->ip()));
    
    flash()->success('Usuário criado!');
    return redirect()->route('users.index');
}
```

### 5. Event Subscriber (Agrupado)

```php
<?php
declare(strict_types=1);

namespace App\Listeners;

use App\Events\UsuarioCadastrado;
use App\Events\UsuarioAtualizado;
use App\Events\UsuarioExcluido;
use Illuminate\Events\Dispatcher;

class UsuarioEventSubscriber
{
    public function subscribe(Dispatcher $events): void
    {
        $events->listen(UsuarioCadastrado::class, [self::class, 'onCadastrado']);
        $events->listen(UsuarioAtualizado::class, [self::class, 'onAtualizado']);
        $events->listen(UsuarioExcluido::class, [self::class, 'onExcluido']);
    }
    
    public function onCadastrado(UsuarioCadastrado $event): void
    {
        // Log, email, notificação, etc.
    }
    
    public function onAtualizado(UsuarioAtualizado $event): void
    {
        // Cache clear, log, etc.
    }
    
    public function onExcluido(UsuarioExcluido $event): void
    {
        // Cleanup, log, etc.
    }
}
```

---

## Queue (Filas) — Se Implementar

### Configuração (config/queue.php)

```php
<?php
declare(strict_types=1);

return [
    'default' => env('QUEUE_CONNECTION', 'sync'),
    
    'connections' => [
        'sync' => [
            'driver' => 'sync',
        ],
        
        'database' => [
            'driver' => 'database',
            'table' => 'jobs',
            'queue' => 'default',
            'retry_after' => 90,
            'after_commit' => false,
        ],
        
        'redis' => [
            'driver' => 'redis',
            'connection' => 'default',
            'queue' => 'default',
            'retry_after' => 90,
            'block_for' => null,
            'after_commit' => false,
        ],
    ],
    
    'failed' => [
        'driver' => env('QUEUE_FAILED_DRIVER', 'database'),
        'database' => env('DB_DATABASE', 'sala'),
        'table' => 'failed_jobs',
    ],
];
```

### Migration para Jobs

```bash
php console make:migration create_jobs_table
```

```php
$this->table('jobs')
    ->addColumn('queue', 'string')
    ->addColumn('payload', 'text')
    ->addColumn('attempts', 'integer', ['default' => 0])
    ->addColumn('reserved_at', 'integer', ['null' => true])
    ->addColumn('available_at', 'integer', ['null' => true])
    ->addColumn('created_at', 'integer')
    ->addIndex(['queue', 'reserved_at'])
    ->create();

$this->table('failed_jobs')
    ->addColumn('uuid', 'string', ['limit' => 36])
    ->addColumn('connection', 'text')
    ->addColumn('queue', 'string')
    ->addColumn('payload', 'text')
    ->addColumn('exception', 'text')
    ->addColumn('failed_at', 'timestamp', ['default' => 'CURRENT_TIMESTAMP'])
    ->addIndex(['uuid'], ['unique' => true])
    ->create();
```

### Job Class

```php
<?php
declare(strict_types=1);

namespace App\Jobs;

use App\Application\Services\RelatorioService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

class GerarRelatorioMensal implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;
    
    public int $tries = 3;
    public int $timeout = 120;
    public string $queue = 'relatorios';
    
    public function __construct(
        public readonly int $escolaId,
        public readonly string $mes, // Y-m
    ) {}
    
    public function handle(RelatorioService $service): void
    {
        $service->gerarMensal($this->escolaId, $this->mes);
    }
    
    public function failed(\Throwable $exception): void
    {
        // Notificar admin
        \App\Listeners\NotificarFalhaJob::handle($this, $exception);
    }
}
```

### Dispatch

```php
// No Controller/Service
use App\Jobs\GerarRelatorioMensal;

dispatch(new GerarRelatorioMensal($escolaId, '2026-12'))
    ->onQueue('relatorios')
    ->delay(now()->addMinutes(5));

// Ou async closure
dispatch(function () {
    processarRelatorio($dados);
})->onQueue('relatorios');
```

### Worker

```bash
# Foreground
php console queue:work --queue=relatorios,default --sleep=3 --tries=3 --timeout=60

# Daemon (systemd/supervisor)
php console queue:work --daemon --queue=relatorios,default

# Ver filas
php console queue:monitor relatorios,default
```

---

## Schedule (Cron Jobs)

### Configuração no bootstrap/app.php

```php
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Console\Scheduling\Event;

// Registrar scheduler no container
$container->singleton(Schedule::class, fn() => new Schedule(
    $container->make('events'),
    $container->make('db')
));

// Agendar comandos
$schedule = $container->make(Schedule::class);

// Diário às 02:00
$schedule->command('app:sync-escolas')->dailyAt('02:00');

// Semanal - segundas às 03:00
$schedule->command('backup:db')->weekly()->mondays()->at('03:00');

// A cada hora
$schedule->command('limpeza:temp')->hourly();

// A cada 15 minutos (dias úteis)
$schedule->command('verificar:pendencias')
    ->cron('*/15 * * * 1-5')
    ->timezone('America/Sao_Paulo');

// Closure
$schedule->call(function () {
    \App\Application\Services\CacheService::flush();
})->daily()->at('04:00')->timezone('America/Sao_Paulo');

// Com saída para log
$schedule->command('relatorio:diario')
    ->dailyAt('06:00')
    ->sendOutputTo(storage_path('logs/scheduler.log'))
    ->emailOutputTo('admin@seu-dominio.com')
    ->before(fn() => \Log::info('Iniciando relatório diário'))
    ->after(fn() => \Log::info('Relatório diário concluído'))
    ->onSuccess(fn() => \Log::info('Sucesso'))
    ->onFailure(fn() => \Log::error('Falha'));
```

### Crontab do Sistema

```bash
# Editar crontab do usuário www-data
sudo crontab -u www-data -e

# Adicionar:
* * * * * cd /var/www/current && php console schedule:run >> /dev/null 2>&1
```

### Systemd Service (Alternativa ao Cron)

```ini
# /etc/systemd/system/sala-scheduler.service
[Unit]
Description=Sala Framework Scheduler
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/var/www/current
ExecStart=/usr/bin/php console schedule:run --no-interaction
Restart=always
RestartSec=60

[Install]
WantedBy=multi-user.target
```

```ini
# /etc/systemd/system/sala-scheduler.timer
[Unit]
Description=Run Sala Scheduler every minute

[Timer]
OnBootSec=1min
OnUnitActiveSec=1min
Persistent=true

[Install]
WantedBy=timers.target
```

```bash
sudo systemctl enable --now sala-scheduler.timer
```

---

## Service Providers (Organização)

Para projetos maiores, organize bindings em Service Providers:

```php
// app/Providers/AppServiceProvider.php
<?php
declare(strict_types=1);

namespace App\Providers;

use Illuminate\Container\Container;
use Illuminate\Contracts\Foundation\Application;

class AppServiceProvider
{
    public static function register(Container $container): void
    {
        // Repositories
        $container->bind(
            \App\Domain\Contracts\UserRepositoryInterface::class,
            \App\Infrastructure\Persistence\Eloquent\UserRepository::class
        );
        
        $container->bind(
            \App\Domain\Contracts\ProdutoRepositoryInterface::class,
            \App\Infrastructure\Persistence\Eloquent\ProdutoRepository::class
        );
        
        // Services
        $container->singleton(
            \App\Application\Services\UserService::class,
            fn($c) => new \App\Application\Services\UserService(
                $c->get(\App\Domain\Contracts\UserRepositoryInterface::class)
            )
        );
        
        $container->singleton(
            \App\Application\Services\ProdutoService::class,
            fn($c) => new \App\Application\Services\ProdutoService(
                $c->get(\App\Domain\Contracts\ProdutoRepositoryInterface::class)
            )
        );
        
        // Events
        $events = $container->make('events');
        $events->subscribe(\App\Listeners\UsuarioEventSubscriber::class);
    }
    
    public static function boot(Container $container): void
    {
        // Blade directives
        $blade = $container->make('view');
        $blade->directive('datetime', fn($expr) => "<?php echo \\Carbon\\Carbon::parse($expr)->format('d/m/Y H:i'); ?>");
        $blade->directive('money', fn($expr) => "<?php echo 'R$ ' . number_format($expr, 2, ',', '.'); ?>");
        
        // Global scopes
        \App\Infrastructure\Persistence\Eloquent\Turma::addGlobalScope(new \App\Scopes\EscolaScope());
    }
}
```

```php
// bootstrap/app.php
// ... após criar container

// Registrar providers
\App\Providers\AppServiceProvider::register($container);
\App\Providers\AppServiceProvider::boot($container);
```

---

## Testando Extensões

### Testar Comando

```php
test('sync escolas command runs successfully', function () {
    $command = new \App\Console\Commands\SyncEscolasCommand();
    $tester = new \Symfony\Component\Console\Tester\CommandTester($command);
    
    $exitCode = $tester->execute([
        '--dry-run' => true,
    ]);
    
    expect($exitCode)->toBe(0);
    expect($tester->getDisplay())->toContain('Sincronização concluída');
});
```

### Testar Middleware

```php
test('escola context middleware redirects when no escola_id', function () {
    $response = get('/turmas');
    
    expect($response->getStatusCode())->toBe(302);
    expect($response->headers->get('Location'))->toContain('/selecionar-escola');
});

test('escola context middleware allows with escola_id', function () {
    session()->set('escola_id', 1);
    
    $response = get('/turmas');
    
    expect($response->getStatusCode())->toBe(200);
});
```

### Testar Service

```php
test('user service creates user with hashed password', function () {
    $service = app(\App\Application\Services\UserService::class);
    
    $user = $service->create([
        'name' => 'Test',
        'email' => 'test@service.com',
        'password' => 'password123',
    ]);
    
    expect($user->name)->toBe('Test')
        ->and($user->email)->toBe('test@service.com')
        ->and($user->password)->not->toBe('password123');
});
```

---

## Próximos Passos

1. Explore a **[Introdução →](01-introduction.html)** para visão geral
2. Veja **[Arquitetura →](03-architecture.html)** para entender o bootstrap
3. Consulte **[Console →](04-console.md)** para comandos de scaffold
4. Configure **[Deploy →](08-deployment.html)** para produção