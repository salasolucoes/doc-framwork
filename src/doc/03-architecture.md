# Arquitetura e Estrutura

## Visão Geral do Request Lifecycle

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            REQUEST LIFECYCLE                                │
└─────────────────────────────────────────────────────────────────────────────┘

  HTTP Request
      │
      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  public/index.php                                                           │
│  ├── session_start()                                                        │
│  ├── require bootstrap/app.php  ───► Retorna Container configurado         │
│  ├── $request = Request::capture()                                          │
│  ├── $container->instance('request', $request)                              │
│  ├── $router = $container->make('router')                                   │
│  ├── $router->getRoutes()->match($request)                                  │
│  └── $response = $router->dispatch($request)                                │
└─────────────────────────────────────────────────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  Controller / Closure                                                       │
│  ├── Lógica de negócio (Domain/Services)                                    │
│   │   ├── Eloquent Models                                                   │
│   │   ├── Repositories                                                      │
│   │   └── Validation                                                        │
│   │                                                                         │
│   ├── Retorna: View (BladeOne) | JSON | Redirect | Response                │
└─────────────────────────────────────────────────────────────────────────────┘
      │
      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  Response (Symfony HttpFoundation)                                          │
│  ├── sendHeaders()                                                          │
│  └── sendContent()                                                          │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Bootstrap (bootstrap/app.php) — O Coração

Ponto central de configuração. **Não é Laravel** — tudo manual, explícito, sem mágica.

```php
<?php
declare(strict_types=1);

use Illuminate\Container\Container;
use Illuminate\Config\Repository;
use Illuminate\Events\Dispatcher;
use Illuminate\Database\Capsule\Manager as Capsule;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Routing\Router;
use Illuminate\Routing\UrlGenerator;
use Illuminate\Http\Request;
use App\Core\Session\Session;
use App\Core\Session\FlashService;
use App\Core\View\BladeFactory;
use Illuminate\Support\Facades\Route;

// ─────────────────────────────────────────────────────────────────
// 1. CONTAINER (PSR-11)
// ─────────────────────────────────────────────────────────────────
$container = new Container();
Container::setInstance($container);

// ─────────────────────────────────────────────────────────────────
// 2. CONFIG (config/*.php → ConfigRepository)
// ─────────────────────────────────────────────────────────────────
$configData = [];
foreach (glob(__DIR__.'/../config/*.php') as $file) {
    $key = basename($file, '.php');
    $configData[$key] = require $file;
}
$config = new Repository($configData);
$container->instance('config', $config);

// ─────────────────────────────────────────────────────────────────
// 3. EVENT DISPATCHER
// ─────────────────────────────────────────────────────────────────
$events = new Dispatcher();
$container->instance('events', $events);

// ─────────────────────────────────────────────────────────────────
// 4. ELOQUENT CAPSULE (DATABASE)
// ─────────────────────────────────────────────────────────────────
$capsule = new Capsule($container);
$defaultConnection = $config->get('database.default', 'sqlite');
$capsule->addConnection($config->get("database.connections.{$defaultConnection}"));
$capsule->setEventDispatcher($events);
$capsule->setAsGlobal();        // Eloquent::resolve() global
$capsule->bootEloquent();       // Inicializa conexões
Model::setConnectionResolver($capsule->getDatabaseManager());
$container->instance('db', $capsule->getDatabaseManager());

// ─────────────────────────────────────────────────────────────────
// 5. SESSION + FLASH
// ─────────────────────────────────────────────────────────────────
$container->singleton('session', fn() => new Session());
$container->singleton('flash', fn() => new FlashService());

// ─────────────────────────────────────────────────────────────────
// 6. ROUTER + URL GENERATOR
// ─────────────────────────────────────────────────────────────────
$router = new Router($events, $container);
$router->group(['namespace' => 'App\Http\Controllers'], function ($router) {
    require __DIR__.'/../routes/web.php';
});
$container->instance('router', $router);

// UrlGenerator precisa do request context (criado no index.php)
$requestContext = $router->getRoutes()->getContext();
$container->instance('url', new UrlGenerator($router->getRoutes(), $requestContext));

// ─────────────────────────────────────────────────────────────────
// 7. VIEW (BLADEONE)
// ─────────────────────────────────────────────────────────────────
$container->singleton('view', fn() => BladeFactory::make());

// ─────────────────────────────────────────────────────────────────
// 8. FACADE ALIAS
// ─────────────────────────────────────────────────────────────────
Route::setFacadeApplication($container);

return $container;
```

### Fluxo de Criação do Container

```
bootstrap/app.php
      │
      ├── new Container()
      │       │
      │       ├── instance('config', ConfigRepository)
      │       ├── instance('events', Dispatcher)
      │       ├── instance('db', Capsule->getDatabaseManager())
      │       ├── singleton('session', Session::class)
      │       ├── singleton('flash', FlashService::class)
      │       ├── instance('router', Router)
      │       ├── instance('url', UrlGenerator)
      │       └── singleton('view', BladeFactory::make())
      │
      └── return $container
            │
            ▼
      public/index.php
            │
            ├── $container = require bootstrap/app.php
            ├── $request = Request::capture()
            ├── $container->instance('request', $request)
            ├── Re-bind UrlGenerator com request context real
            └── $response = $router->dispatch($request)
```

---

## Container (Illuminate\Container)

### Características

- **PSR-11 compatível** — `$container->get()`, `$container->has()`
- **Singleton vs Instance** — `singleton()` para serviços de estado (Session, Flash), `instance()` para config/router
- **Facades** — `Route::`, `Config::`, `Session::` via `Facade::setFacadeApplication($container)`
- **Acesso global** — `Container::getInstance()` ou helper `app()`

### Bindings Principais

| Binding | Tipo | Classe | Uso |
|---------|------|--------|-----|
| `config` | `instance` | `ConfigRepository` | `config('app.name')` |
| `events` | `instance` | `Dispatcher` | `event(new Event())` |
| `db` | `instance` | `DatabaseManager` | `DB::connection()` |
| `session` | `singleton` | `Session` | `session()->get('key')` |
| `flash` | `singleton` | `FlashService` | `flash()->success('msg')` |
| `router` | `instance` | `Router` | `Route::get(...)` |
| `url` | `instance` | `UrlGenerator` | `url()->route('name')` |
| `view` | `singleton` | `BladeOne` | `view('name', $data)` |

### Exemplos de Uso

```php
// Acesso direto
$container = Container::getInstance();
$router = $container->make('router');

// Via helper (definido em helpers.php)
$router = app('router');
$config = config('app.debug');
$session = session();
$flash = flash();

// Binding customizado
$container->singleton(MeuService::class, fn($c) => new MeuService(
    $c->get(OutroService::class)
));

// Resolução automática (se type-hintado no controller)
public function __construct(private MeuService $service) {}
```

---

## Configuração (config/*.php)

Arquivos PHP retornando arrays → `Illuminate\Config\Repository`

| Arquivo | Conteúdo Principal |
|---------|-------------------|
| `app.php` | `name`, `env`, `debug`, `url`, `timezone`, `locale`, `key` |
| `database.php` | `default`, `connections` (sqlite, mysql, pgsql) |
| `view.php` | `paths`, `compiled` (cache dir) |

### Acesso

```php
// Helper global
config('app.name');
config('database.connections.mysql.host');

// Ou via container
app('config')->get('app.name');
app('config')->get('database.connections.'.$default);
```

### Exemplo: config/database.php

```php
<?php
declare(strict_types=1);

return [
    'default' => env('DATABASE_CONNECTION', 'sqlite'),

    'connections' => [
        'sqlite' => [
            'driver' => 'sqlite',
            'url' => env('DATABASE_URL'),
            'database' => env('DATABASE_SQLITE_PATH', 'storage/database/database.sqlite'),
            'prefix' => '',
            'foreign_key_constraints' => true,
        ],

        'mysql' => [
            'driver' => 'mysql',
            'url' => env('DATABASE_URL'),
            'host' => env('DATABASE_HOST', '127.0.0.1'),
            'port' => env('DATABASE_PORT', '3306'),
            'database' => env('DATABASE_NAME', 'sala'),
            'username' => env('DATABASE_USERNAME', 'root'),
            'password' => env('DATABASE_PASSWORD', ''),
            'charset' => env('DATABASE_CHARSET', 'utf8mb4'),
            'collation' => env('DATABASE_COLLATION', 'utf8mb4_unicode_ci'),
            'prefix' => '',
            'strict' => true,
            'engine' => 'InnoDB',
            'options' => [
                PDO::ATTR_EMULATE_PREPARES => false,
                PDO::ATTR_STRINGIFY_FETCHES => false,
            ],
        ],

        'pgsql' => [
            'driver' => 'pgsql',
            'url' => env('DATABASE_URL'),
            'host' => env('DATABASE_HOST', '127.0.0.1'),
            'port' => env('DATABASE_PORT', '5432'),
            'database' => env('DATABASE_NAME', 'sala'),
            'username' => env('DATABASE_USERNAME', 'postgres'),
            'password' => env('DATABASE_PASSWORD', ''),
            'charset' => env('DATABASE_CHARSET', 'utf8'),
            'prefix' => '',
            'schema' => env('DATABASE_SCHEMA', 'public'),
            'sslmode' => env('DATABASE_SSLMODE', 'prefer'),
        ],
    ],
];
```

---

## Banco de Dados (Eloquent + Capsule)

### Capsule Manager — Como Funciona

```php
$capsule = new Capsule($container);

// Adiciona conexão baseada no default do config
$capsule->addConnection($config->get('database.connections.'.$default));

// Event dispatcher para query log, observers, etc.
$capsule->setEventDispatcher($events);

// Torna Eloquent disponível globalmente (Model::all(), etc.)
$capsule->setAsGlobal();

// Inicializa conexões (lazy connection até primeira query)
$capsule->bootEloquent();

// Resolver para Model::setConnectionResolver()
Model::setConnectionResolver($capsule->getDatabaseManager());
```

### Padrões Obrigatórios

| Prática | Exemplo | Por que |
|---------|---------|---------|
| **Sempre `with()`** | `User::with('turma','disciplina')->get()` | Evita N+1 |
| **Scopes para multi-tenant** | `GlobalScope` adiciona `escola_id` automaticamente | Segurança, isolamento |
| **Validação anti-IDOR** | `exists:turmas,id,escola_id,{$id}` | Impede acesso a dados de outra escola |
| **Transações** | `Capsule::transaction(fn() => ...)` | Atomicidade |
| **Não usar `DB::table`** | Use `Model::query()` ou `$capsule->getDatabaseManager()` | Consistência, type-hints |

### Exemplo: Model com GlobalScope (Multi-tenant)

```php
<?php
declare(strict_types=1);

namespace App\Infrastructure\Persistence\Eloquent;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Scope;

class EscolaScope implements Scope
{
    public function apply(Builder $builder, Model $model): void
    {
        $escolaId = session()->get('escola_id');
        if ($escolaId) {
            $builder->where('escola_id', $escolaId);
        }
    }
}

class Turma extends Model
{
    protected $table = 'turmas';
    protected $fillable = ['nome', 'escola_id', 'ano_letivo'];
    protected $guarded = ['id'];

    // Aplica scope automaticamente em todas as queries
    protected static function booted(): void
    {
        static::addGlobalScope(new EscolaScope());
    }

    // Relacionamentos
    public function disciplina(): BelongsTo
    {
        return $this->belongsTo(Disciplina::class);
    }

    public function alunos(): HasMany
    {
        return $this->hasMany(Aluno::class);
    }

    // Scope customizado
    public function scopeAtivas(Builder $query): void
    {
        $query->where('ano_letivo', date('Y'))->where('ativa', true);
    }
}
```

### Transações

```php
use Illuminate\Database\Capsule\Manager as Capsule;

Capsule::transaction(function () {
    $aluno = Aluno::create($dados);
    $matricula = Matricula::create([
        'aluno_id' => $aluno->id,
        'turma_id' => $turmaId,
        'data' => now(),
    ]);
    $propinas = PropinaService::gerar($matricula);
    
    // Se qualquer um falhar, tudo faz rollback
});

// Ou manual
try {
    Capsule::beginTransaction();
    // ... operações
    Capsule::commit();
} catch (\Throwable $e) {
    Capsule::rollBack();
    throw $e;
}
```

### Conexões Suportadas

| Adapter | Config Key | Driver PDO | Variáveis .env |
|---------|------------|------------|----------------|
| SQLite | `sqlite` | `sqlite` | `DATABASE_SQLITE_PATH` |
| MySQL | `mysql` | `mysql` | `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USERNAME`, `DATABASE_PASSWORD` |
| PostgreSQL | `pgsql` | `pgsql` | `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USERNAME`, `DATABASE_PASSWORD` |

---

## Roteamento (Illuminate\Routing)

### Definição de Rotas (routes/web.php)

```php
<?php
declare(strict_types=1);

use Illuminate\Support\Facades\Route;

// ─────────────────────────────────────────────
// Rotas básicas
// ─────────────────────────────────────────────
Route::get('/', fn() => view('welcome'));
Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');

// ─────────────────────────────────────────────
// Resource Controller (CRUD completo)
// ─────────────────────────────────────────────
Route::resource('produtos', ProdutoController::class);

// ─────────────────────────────────────────────
// Grupos com middleware
// ─────────────────────────────────────────────
Route::middleware('web')->group(function () {
    Route::get('/perfil', [PerfilController::class, 'show'])->name('perfil');
    Route::put('/perfil', [PerfilController::class, 'update']);
    
    Route::prefix('admin')->name('admin.')->group(function () {
        Route::get('/users', [Admin\UserController::class, 'index'])->name('users.index');
        Route::resource('roles', Admin\RoleController::class);
    });
});

// ─────────────────────────────────────────────
// Rotas nomeadas + URL generation
// ─────────────────────────────────────────────
Route::get('/produtos/{produto}', [ProdutoController::class, 'show'])
    ->name('produtos.show')
    ->where('produto', '[0-9]+');

// No controller/view:
url()->route('produtos.show', ['produto' => $produto->id]);
// ou
route('produtos.show', $produto);
```

### Middleware Groups (bootstrap/app.php)

```php
$router->middlewareGroup('web', [
    \App\Http\Middleware\VerifyCsrfToken::class,
    // \App\Http\Middleware\Authenticate::class,
    // \App\Http\Middleware\EncryptCookies::class,
]);

$router->middlewareGroup('api', [
    // \App\Http\Middleware\ApiAuth::class,
    // \Illuminate\Routing\Middleware\ThrottleRequests::class.':60,1',
]);

// Middleware global (executa em TODAS as rotas)
$router->pushMiddlewareToGroup('web', \App\Http\Middleware\TrimStrings::class);
$router->pushMiddlewareToGroup('web', \App\Http\Middleware\ConvertEmptyStringsToNull::class);
```

### Criar Middleware Customizado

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
        
        return $handler->handle($request);
    }
}
```

**Registrar:**
```php
// No bootstrap/app.php ou routes/web.php
$router->pushMiddlewareToGroup('web', \App\Http\Middleware\EnsureEscolaContext::class);
// Ou em rota específica
Route::get('/turmas', [TurmaController::class, 'index'])
    ->middleware(\App\Http\Middleware\EnsureEscolaContext::class);
```

---

## Views (BladeOne)

### Factory Configuration

```php
// app/Core/View/BladeFactory.php
class BladeFactory
{
    public static function make(): \BladeOne
    {
        $viewsPath = config('view.paths')[0] ?? base_path('resources/views');
        $cachePath = config('view.compiled') ?? base_path('storage/framework/views');
        
        // Garante que diretório de cache existe
        if (!is_dir($cachePath)) {
            mkdir($cachePath, 0775, true);
        }
        
        return new \BladeOne($viewsPath, $cachePath, \BladeOne::MODE_AUTO);
    }
}
```

### Helpers Globais

```php
// view('nome', $data) → HTML string
view('welcome', ['title' => 'Bem-vindo']);

// blade() → instância BladeOne (para directives customizadas)
blade()->directive('money', fn($expr) => "<?php echo number_format($expr, 2, ',', '.'); ?>");

// @extends('layouts.app')
// @section('content') ... @endsection
// @component('components.card', ['title' => 'X']) ... @endcomponent
// @csrf → <input type="hidden" name="_token" value="{{ session()->token() }}">
// @method('PUT') → <input type="hidden" name="_method" value="PUT">
```

### Layout Principal (resources/views/layouts/app.blade.php)

```blade
<!DOCTYPE html>
<html lang="{{ config('app.locale', 'pt_BR') }}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{ $title ?? config('app.name') }}</title>
    
    @vite(['resources/js/app.js', 'resources/css/app.css'])
    
    <!-- Meta tags para SEO -->
    <meta name="description" content="{{ $description ?? '' }}">
    <meta name="robots" content="index, follow">
</head>
<body class="min-h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 antialiased">
    
    <!-- Flash Messages -->
    @if(flash()->hasSuccess())
        <div class="fixed top-4 right-4 z-50 bg-green-500 text-white px-4 py-3 rounded-lg shadow-lg animate-slide-in">
            {{ flash()->getSuccess() }}
        </div>
    @endif
    
    @if(flash()->hasError())
        <div class="fixed top-4 right-4 z-50 bg-red-500 text-white px-4 py-3 rounded-lg shadow-lg animate-slide-in">
            {{ flash()->getError() }}
        </div>
    @endif
    
    <!-- Content -->
    <main class="flex-1">
        @yield('content')
    </main>
    
    <!-- Footer -->
    <footer class="border-t border-gray-200 dark:border-gray-700 py-8">
        <div class="container mx-auto px-4 text-center text-sm text-gray-500 dark:text-gray-400">
            &copy; {{ date('Y') }} {{ config('app.name') }}
        </div>
    </footer>
</body>
</html>
```

### Componentes Reutilizáveis

```blade
{{-- resources/views/components/card.blade.php --}}
<div class="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-6 shadow-sm {{ $attributes->class ?? '' }}">
    @if($title)
        <header class="mb-4">
            <h3 class="text-lg font-semibold text-gray-900 dark:text-gray-100">{{ $title }}</h3>
            @if($description)
                <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">{{ $description }}</p>
            @endif
        </header>
    @endif
    
    <div class="card-content">
        {{ $slot }}
    </div>
</div>

{{-- Uso --}}
@component('components.card', ['title' => 'Estatísticas', 'description' => 'Visão geral'])
    <div class="grid grid-cols-3 gap-4">
        <div class="text-center p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
            <p class="text-2xl font-bold text-blue-600">{{ $totalUsers }}</p>
            <p class="text-sm text-gray-500">Usuários</p>
        </div>
        ...
    </div>
@endcomponent
```

### Variáveis Globais Disponíveis nas Views

| Variável | Tipo | Descrição |
|----------|------|-----------|
| `session` | `Session` | `session()->get('key')` |
| `flash` | `FlashService` | `flash()->success()`, `flash()->getError()` |
| `errors` | `MessageBag` | `flash()->getError()` (para compatibilidade) |
| `success` | `string|null` | `flash()->getSuccess()` |
| `old` | `Closure` | `old('field', 'default')` |
| `app` | `Container` | `app('router')`, `app(MeuService::class)` |
| `config` | `Closure` | `config('app.name')` |
| `url` | `Closure` | `url()->route('name')` |
| `route` | `Closure` | `route('name', $params)` |

---

## Session e Flash

### Session (app/Core/Session/Session.php)

```php
// Set / Get
session()->set('key', $value);
session()->get('key', $default);
session()->has('key');

// Pull (get + remove) — útil para flash data
$value = session()->pull('key', $default);

// Remove / Flush
session()->remove('key');
session()->flush();           // Limpa tudo

// Regeneração (importante no login)
session()->regenerate();      // Novo ID, mantém dados
session()->getId();           // ID atual

// Token CSRF
session()->token();           // Gera/retorna _token
```

### Flash (app/Core/Session/FlashService.php)

```php
// Definir mensagens
flash()->success('Operação realizada com sucesso!');
flash()->error('Algo deu errado.');
flash()->info('Informação importante.');
flash()->warning('Atenção!');

// Recuperar (auto-limpa após leitura)
flash()->getSuccess();   // string|null
flash()->getError();     // string|null
flash()->getInfo();      // string|null
flash()->getWarning();   // string|null

// Repopular formulários (old input)
flash()->old($request->all());  // Guarda todos os inputs
old('email', 'default@email.com');  // Recupera no Blade
```

### Exemplo Completo: Formulário com Validação

```php
// Controller
public function store(Request $request)
{
    $validator = validator($request->all(), [
        'nome' => 'required|string|max:255',
        'email' => 'required|email|unique:users,email',
        'password' => 'required|min:8|confirmed',
    ]);
    
    if ($validator->fails()) {
        flash()->old($request->all());
        flash()->error('Corrija os erros abaixo.');
        return redirect()->back();
    }
    
    User::create($validator->validated());
    flash()->success('Usuário criado!');
    return redirect()->route('users.index');
}
```

```blade
{{-- View --}}
<form method="POST" action="{{ route('users.store') }}" class="max-w-md mx-auto">
    @csrf
    
    <div class="space-y-4">
        <div>
            <label for="nome" class="block text-sm font-medium mb-1">Nome</label>
            <input type="text" name="nome" id="nome" 
                   value="{{ old('nome') }}"
                   class="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg 
                          bg-white dark:bg-gray-800 focus:ring-2 focus:ring-blue-500
                          {{ flash()->hasError() ? 'border-red-500' : '' }}">
            @if($errors->has('nome'))
                <p class="mt-1 text-sm text-red-500">{{ $errors->first('nome') }}</p>
            @endif
        </div>
        
        <div>
            <label for="email" class="block text-sm font-medium mb-1">Email</label>
            <input type="email" name="email" id="email" 
                   value="{{ old('email') }}"
                   class="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg
                          bg-white dark:bg-gray-800 focus:ring-2 focus:ring-blue-500">
            @if($errors->has('email'))
                <p class="mt-1 text-sm text-red-500">{{ $errors->first('email') }}</p>
            @endif
        </div>
        
        <button type="submit" class="w-full bg-blue-600 text-white py-2 px-4 rounded-lg 
                      hover:bg-blue-700 transition-colors">
            Salvar
        </button>
    </div>
</form>
```

---

## Helpers Globais (app/Helpers/helpers.php)

Carregados via `composer.json` → `autoload.files`.

```php
<?php
declare(strict_types=1);

// ─────────────────────────────────────────────
// Environment
// ─────────────────────────────────────────────
if (!function_exists('env')) {
    function env(string $key, mixed $default = null): mixed
    {
        $value = $_ENV[$key] ?? $_SERVER[$key] ?? $default;
        
        // Coerção de tipos comuns
        if (is_string($value)) {
            return match (strtolower($value)) {
                'true' => true,
                'false' => false,
                'null' => null,
                'empty' => '',
                default => $value,
            };
        }
        return $value;
    }
}

// ─────────────────────────────────────────────
// View / Blade
// ─────────────────────────────────────────────
if (!function_exists('view')) {
    function view(string $name, array $data = []): string
    {
        return app('view')->run($name, $data);
    }
}

if (!function_exists('blade')) {
    function blade(): \BladeOne
    {
        return app('view');
    }
}

// ─────────────────────────────────────────────
// Session / Flash
// ─────────────────────────────────────────────
if (!function_exists('session')) {
    function session(): \App\Core\Session\Session
    {
        return app('session');
    }
}

if (!function_exists('flash')) {
    function flash(): \App\Core\Session\FlashService
    {
        return app('flash');
    }
}

if (!function_exists('old')) {
    function old(string $field, mixed $default = null): mixed
    {
        return flash()->old($field, $default);
    }
}

// ─────────────────────────────────────────────
// Redirect
// ─────────────────────────────────────────────
if (!function_exists('redirect')) {
    function redirect(string $url = '', int $status = 302): \Symfony\Component\HttpFoundation\RedirectResponse
    {
        return new \Symfony\Component\HttpFoundation\RedirectResponse($url, $status);
    }
}

// ─────────────────────────────────────────────
// Container / Config
// ─────────────────────────────────────────────
if (!function_exists('app')) {
    function app(string $abstract = null, array $parameters = []): mixed
    {
        $container = \Illuminate\Container\Container::getInstance();
        return $abstract ? $container->make($abstract, $parameters) : $container;
    }
}

if (!function_exists('config')) {
    function config(string $key, mixed $default = null): mixed
    {
        return app('config')->get($key, $default);
    }
}

// ─────────────────────────────────────────────
// URL / Route
// ─────────────────────────────────────────────
if (!function_exists('url')) {
    function url(): \Illuminate\Routing\UrlGenerator
    {
        return app('url');
    }
}

if (!function_exists('route')) {
    function route(string $name, array $params = [], bool $absolute = true): string
    {
        return url()->route($name, $params, $absolute);
    }
}

// ─────────────────────────────────────────────
// Validation
// ─────────────────────────────────────────────
if (!function_exists('validator')) {
    function validator(array $data, array $rules, array $messages = [], array $attributes = []): \Illuminate\Validation\Validator
    {
        return app('validation')->make($data, $rules, $messages, $attributes);
    }
}

if (!function_exists('validate')) {
    function validate(array $data, array $rules, array $messages = [], array $attributes = []): array
    {
        return validator($data, $rules, $messages, $attributes)->validate();
    }
}
```

---

## Debug e Error Handling

### Whoops (Development)

Configurado automaticamente no `public/index.php` quando `APP_DEBUG=true`:

```php
// public/index.php
if (config('app.debug') && class_exists(\Whoops\Run::class)) {
    $whoops = new \Whoops\Run();
    $whoops->pushHandler(new \Whoops\Handler\PrettyPageHandler());
    $whoops->register();
}
```

### Logs

```php
// Storage path: storage/logs/laravel.log
// Configurado via Monolog (se implementar) ou error_log nativo

// Exemplo manual
error_log('[INFO] ' . json_encode($data), 3, storage_path('logs/app.log'));
```

---

## Próximos Passos

1. **[Console (php console) →](04-console.html)** — Domine migrações, seeders, scaffolding
2. **[Frontend →](05-frontend.html)** — Vite, Tailwind, Alpine patterns
3. **[Dependências →](06-dependencies.html)** — Mapa completo de pacotes