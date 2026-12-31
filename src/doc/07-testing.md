# Testes e Qualidade

## Stack de Qualidade

| Ferramenta | Versão | Papel | Config |
|------------|--------|-------|--------|
| **Pest** | ^3.0 | Test framework (syntax expressiva) | `tests/Pest.php` |
| **PHPStan** | ^1.12 | Static analysis (level 5) | `phpstan.neon` |
| **Laravel Pint** | ^1.32 | Code style (PSR-12 + Laravel preset) | `pint.json` |
| **Faker** | ^1.21 | Fake data para seeds/tests | — |

---

## Estrutura de Testes

```
tests/
├── Feature/
│   ├── CoreTest.php           # Core services (Session, Validation, CSRF, Container)
│   ├── ExampleTest.php        # Router, Config loading
│   └── HttpTest.php           # Controllers, Middleware, Routes
├── Unit/
│   ├── ExampleTest.php        # Helpers (env coercion)
│   ├── HelpersTest.php        # env(), view(), session(), flash()
│   └── DomainTest.php         # Domain logic (CalculoPauta, etc.)
├── Integration/
│   └── DatabaseTest.php       # Migrations, Seeders, Eloquent
└── Pest.php                   # Configuração Pest (bootstrap)
```

---

## Pest Configuration (tests/Pest.php)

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
// Bootstrap por teste (container fresco)
// ─────────────────────────────────────────────────────────────────
uses()->beforeEach(function () {
    // Container limpo
    Container::setInstance(new Container());
    $container = Container::getInstance();
    
    // Config básica para testes
    $config = new Repository([
        'app' => [
            'name' => 'Test',
            'debug' => true,
            'env' => 'testing',
            'url' => 'http://localhost',
            'timezone' => 'UTC',
            'locale' => 'en',
        ],
        'database' => [
            'default' => 'sqlite',
            'connections' => [
                'sqlite' => [
                    'driver' => 'sqlite',
                    'database' => ':memory:',
                    'prefix' => '',
                ],
            ],
        ],
        'view' => [
            'paths' => [__DIR__.'/../resources/views'],
            'compiled' => __DIR__.'/../storage/framework/views',
        ],
        'session' => [
            'driver' => 'array',
            'lifetime' => 120,
        ],
    ]);
    $container->instance('config', $config);
    
    // Event dispatcher
    $events = new Dispatcher();
    $container->instance('events', $events);
    
    // Eloquent Capsule (SQLite :memory:)
    $capsule = new Capsule($container);
    $capsule->addConnection($config->get('database.connections.sqlite'));
    $capsule->setEventDispatcher($events);
    $capsule->setAsGlobal();
    $capsule->bootEloquent();
    Model::setConnectionResolver($capsule->getDatabaseManager());
    $container->instance('db', $capsule->getDatabaseManager());
    
    // Session + Flash
    $container->singleton('session', fn() => new Session());
    $container->singleton('flash', fn() => new FlashService());
    
    // Router
    $router = new Router($events, $container);
    $router->group(['namespace' => 'App\Http\Controllers'], function ($router) {
        require __DIR__.'/../routes/web.php';
    });
    $container->instance('router', $router);
    
    // UrlGenerator
    $requestContext = $router->getRoutes()->getContext();
    $container->instance('url', new UrlGenerator($router->getRoutes(), $requestContext));
    
    // View (BladeOne)
    $container->singleton('view', fn() => BladeFactory::make());
    
    // Facade alias
    Route::setFacadeApplication($container);
    
    // Helpers globais
    if (!function_exists('app')) {
        function app(string $abstract = null, array $parameters = []): mixed
        {
            $container = \Illuminate\Container\Container::getInstance();
            return $abstract ? $container->make($abstract, $parameters) : $container;
        }
    }
});

uses()->afterEach(function () {
    Container::setInstance(null);
});

// ─────────────────────────────────────────────────────────────────
// Helpers de teste
// ─────────────────────────────────────────────────────────────────
uses()->group('feature', 'unit', 'integration');

/**
 * Faz request GET simulado
 */
function get(string $uri, array $headers = []): \Symfony\Component\HttpFoundation\Response
{
    return request('GET', $uri, [], [], [], $headers);
}

/**
 * Faz request POST simulado
 */
function post(string $uri, array $data = [], array $headers = []): \Symfony\Component\HttpFoundation\Response
{
    return request('POST', $uri, $data, [], [], $headers);
}

/**
 * Request genérico
 */
function request(string $method, string $uri, array $data = [], array $cookies = [], array $files = [], array $headers = []): \Symfony\Component\HttpFoundation\Response
{
    $request = \Illuminate\Http\Request::create($uri, $method, $data, $cookies, $files, $headers);
    $container = Container::getInstance();
    $container->instance('request', $request);
    
    $router = $container->make('router');
    return $router->dispatch($request);
}

/**
 * Cria usuário de teste
 */
function createTestUser(array $overrides = []): \App\Infrastructure\Persistence\Eloquent\User
{
    return \App\Infrastructure\Persistence\Eloquent\User::create(array_merge([
        'name' => 'Test User',
        'email' => 'test'.uniqid().'@example.com',
        'password' => bcrypt('password'),
        'email_verified_at' => now(),
    ], $overrides));
}

/**
 * Login como usuário (set session)
 */
function actingAs(\App\Infrastructure\Persistence\Eloquent\User $user): void
{
    session()->set('user_id', $user->id);
    session()->set('escola_id', $user->escola_id ?? 1);
}
```

---

## Rodar Testes

```bash
# Todos os testes (CI mode - sem cores, exit code)
php vendor/bin/pest --ci

# Com cobertura de código
php vendor/bin/pest --coverage

# Cobertura com relatório HTML
php vendor/bin/pest --coverage --coverage-html=coverage

# Paralelo (mais rápido em CI)
php vendor/bin/pest --parallel

# Filtro por nome
php vendor/bin/pest --filter=Session
php vendor/bin/pest --filter="user can be created"

# Filtro por arquivo
php vendor/bin/pest tests/Feature/CoreTest.php

# Apenas um grupo
php vendor/bin/pest --group=unit
php vendor/bin/pest --group=feature

# Watch mode (re-executa ao salvar)
php vendor/bin/pest --watch

# Verbose (mostra cada teste)
php vendor/bin/pest -v

# Parar na primeira falha
php vendor/bin/pest --stop-on-failure
```

---

## Testes Existentes (9 testes, 28 assertions)

### Unit\ExampleTest (2 testes)

| Teste | Descrição |
|-------|-----------|
| `it validates helper env() coercion` | `env()` converte "true"/"false"/"null"/"empty" corretamente |
| `it passes a trivial unit assertion` | Sanity check |

### Feature\CoreTest (5 testes)

| Teste | Descrição |
|-------|-----------|
| `it registers csrf middleware group on router` | Middleware `web` contém `VerifyCsrfToken` |
| `it session supports get, set, has, pull, remove, flush and flash` | Session API completa |
| `it resolves core services from the container` | `view`, `session`, `flash`, `router`, `config`, `validation` |
| `it csrf middleware generates token and blocks mismatched tokens` | Token gerado + bloqueio 418 |
| `it validation service validates valid data and rejects invalid data` | `validate()` lança, `validator()` retorna instância |

### Feature\ExampleTest (2 testes)

| Teste | Descrição |
|-------|-----------|
| `it resolves the router` | `app('router')` retorna Router |
| `it loads the application config` | `config('app.name')` funciona |

---

## Escrever Testes (Pest Syntax)

### Test Básico

```php
<?php
declare(strict_types=1);

use function Pest\Laravel\{get, post};

test('welcome page loads', function () {
    $response = get('/');
    expect($response->getStatusCode())->toBe(200);
    expect($response->getContent())->toContain('Sala Framework');
});

test('dashboard requires authentication', function () {
    $response = get('/dashboard');
    expect($response->getStatusCode())->toBe(302); // Redirect to login
    expect($response->headers->get('Location'))->toContain('/login');
});
```

### Test com Database (SQLite :memory:)

```php
<?php
declare(strict_types=1);

use App\Infrastructure\Persistence\Eloquent\User;
use Illuminate\Support\Facades\Hash;

uses()->group('database');

test('user can be created', function () {
    $user = User::create([
        'name' => 'Test User',
        'email' => 'test@local',
        'password' => Hash::make('secret'),
    ]);
    
    expect($user->id)->toBeInt()
        ->and($user->name)->toBe('Test User')
        ->and($user->email)->toBe('test@local')
        ->and($user->password)->not->toBe('secret'); // hashed
});

test('user can be found by email', function () {
    $user = createTestUser(['email' => 'findme@test.com']);
    
    $found = User::where('email', 'findme@test.com')->first();
    
    expect($found)->not->toBeNull()
        ->and($found->id)->toBe($user->id);
});

test('user password verification works', function () {
    $user = createTestUser(['password' => Hash::make('mysecret')]);
    
    expect(Hash::check('mysecret', $user->password))->toBeTrue();
    expect(Hash::check('wrong', $user->password))->toBeFalse();
});
```

### Test Controller

```php
<?php
declare(strict_types=1);

use App\Infrastructure\Persistence\Eloquent\User;
use function Pest\Laravel\{get, post, put, delete};

uses()->group('feature');

test('user index returns view with users', function () {
    createTestUser(['name' => 'User 1']);
    createTestUser(['name' => 'User 2']);
    
    $response = get('/users');
    
    expect($response->getStatusCode())->toBe(200);
    expect($response->getContent())->toContain('User 1');
    expect($response->getContent())->toContain('User 2');
});

test('user store validates required fields', function () {
    $response = post('/users', []);
    
    expect($response->getStatusCode())->toBe(302); // Redirect back with errors
    expect(session()->has('errors'))->toBeTrue();
    expect(session()->get('errors')->has('name'))->toBeTrue();
    expect(session()->get('errors')->has('email'))->toBeTrue();
});

test('user store creates user with valid data', function () {
    $response = post('/users', [
        'name' => 'Novo Usuário',
        'email' => 'novo@test.com',
        'password' => 'password123',
        'password_confirmation' => 'password123',
    ]);
    
    expect($response->getStatusCode())->toBe(302); // Redirect to index
    expect(session()->get('success'))->toContain('criado');
    
    $user = User::where('email', 'novo@test.com')->first();
    expect($user)->not->toBeNull();
});

test('user update validates ownership', function () {
    $user = createTestUser();
    $other = createTestUser();
    
    actingAs($user);
    
    // Tentar atualizar outro usuário (deve falhar se houver policy)
    $response = put("/users/{$other->id}", [
        'name' => 'Hacked',
    ]);
    
    // Depende da implementação - 403 ou 302
    expect($response->getStatusCode())->not->toBe(200);
});

test('user destroy removes user', function () {
    $user = createTestUser();
    
    $response = delete("/users/{$user->id}");
    
    expect($response->getStatusCode())->toBe(302);
    expect(User::find($user->id))->toBeNull();
});
```

### Test Middleware

```php
<?php
declare(strict_types=1);

use function Pest\Laravel\get;

test('csrf middleware blocks request without token', function () {
    $response = post('/users', ['name' => 'Test'], [
        'HTTP_X_CSRF_TOKEN' => 'invalid',
    ]);
    
    expect($response->getStatusCode())->toBe(418); // Page Expired
});

test('csrf middleware allows valid token', function () {
    // Primeiro GET para obter token
    $getResponse = get('/users/create');
    $token = extractCsrfToken($getResponse->getContent());
    
    $response = post('/users', [
        'name' => 'Test',
        '_token' => $token,
    ]);
    
    expect($response->getStatusCode())->toBe(302); // Sucesso (redirect)
});

function extractCsrfToken(string $html): string
{
    if (preg_match('/name="_token" value="([^"]+)"/', $html, $matches)) {
        return $matches[1];
    }
    throw new Exception('CSRF token not found');
}
```

### Test API (JSON)

```php
<?php
declare(strict_types=1);

use function Pest\Laravel\{get, post};

test('api users returns json', function () {
    createTestUser(['name' => 'API User']);
    
    $response = get('/api/users', [], [
        'Accept' => 'application/json',
        'HTTP_AUTHORIZATION' => 'Bearer test-token',
    ]);
    
    expect($response->getStatusCode())->toBe(200);
    expect($response->headers->get('Content-Type'))->toContain('application/json');
    
    $data = json_decode($response->getContent(), true);
    expect($data)->toHaveKey('data');
    expect($data['data'])->toBeArray();
});

test('api user store validates json', function () {
    $response = post('/api/users', [], [], [], [], [
        'Accept' => 'application/json',
        'Content-Type' => 'application/json',
    ]);
    
    expect($response->getStatusCode())->toBe(422);
    
    $data = json_decode($response->getContent(), true);
    expect($data)->toHaveKey('errors');
});
```

### Data Providers (Datasets)

```php
<?php
declare(strict_types=1);

dataset('emails_validos', [
    'simples' => 'user@example.com',
    'com_subdominio' => 'user@mail.example.com',
    'com_mais' => 'user+tag@example.com',
    'dominio_longo' => 'user@exemplo-dominio.com.br',
]);

dataset('emails_invalidos', [
    'sem_arroba' => 'invalido',
    'vazio' => '',
    'so_dominio' => '@dominio.com',
    'sem_tld' => 'user@dominio',
    'espacos' => ' user@example.com ',
]);

test('email validation accepts valid emails', function (string $email) {
    $validator = validator(['email' => $email], ['email' => 'required|email']);
    expect($validator->passes())->toBeTrue();
})->with('emails_validos');

test('email validation rejects invalid emails', function (string $email) {
    $validator = validator(['email' => $email], ['email' => 'required|email']);
    expect($validator->fails())->toBeTrue();
})->with('emails_invalidos');

dataset('precos_validos', [
    'inteiro' => '100',
    'decimal' => '99.99',
    'zero' => '0',
    'centavos' => '0.01',
]);

dataset('precos_invalidos', [
    'negativo' => '-10',
    'letras' => 'abc',
    'vazio' => '',
    'dois_pontos' => '10.99.99',
]);

test('preco validation accepts valid prices', function (string $preco) {
    $validator = validator(['preco' => $preco], ['preco' => 'required|numeric|min:0']);
    expect($validator->passes())->toBeTrue();
})->with('precos_validos');
```

### Test com Faker

```php
<?php
declare(strict_types=1);

use Faker\Factory;

test('create multiple users with faker', function () {
    $faker = Factory::create('pt_BR');
    
    $users = [];
    for ($i = 0; $i < 10; $i++) {
        $users[] = [
            'name' => $faker->name(),
            'email' => $faker->unique()->safeEmail(),
            'password' => bcrypt('password'),
            'email_verified_at' => now(),
        ];
    }
    
    \App\Infrastructure\Persistence\Eloquent\User::insert($users);
    
    expect(\App\Infrastructure\Persistence\Eloquent\User::count())->toBe(10);
});
```

---

## Static Analysis (PHPStan)

### Configuração (phpstan.neon)

```neon
includes:
    - vendor/phpstan/phpstan/conf/bleedingEdge.neon

parameters:
    level: 5
    paths:
        - app/
    excludePaths:
        - app/Console/Commands/*  # vendor stubs
        - bootstrap/app.php       # Container setup dinâmico
    checkMissingIterableValueType: false
    treatPhpDocTypesAsCertain: true
    ignoreErrors:
        - '#Parameter .+ of method .+ has no value type specified in iterable type#'
```

### Rodar PHPStan

```bash
# Análise completa
php vendor/bin/phpstan analyse --memory-limit=1G

# Com baseline (ignore errors conhecidos)
php vendor/bin/phpstan analyse --baseline=phpstan-baseline.neon

# Apenas arquivos modificados (rápido)
php vendor/bin/phpstan analyse --memory-limit=1G $(git diff --name-only HEAD~1 -- '*.php')

# Gerar baseline
php vendor/bin/phpstan analyse --generate-baseline
```

### Níveis PHPStan

| Nível | Verificações | Recomendado para |
|-------|--------------|------------------|
| 0 | Básico (tipos, existência) | Início |
| 1 | + chamadas, propriedades | Básico |
| 2 | + PHPDoc, return types | Padrão |
| 3 | + strict types | Recomendado |
| 4 | + generics, templates | Avançado |
| **5** | **+ tudo (max strict)** | **Produção** |
| 6-10 | Experimental, bleeding edge | Especialistas |

### Corrigir Erros Comuns

```php
// ❌ Erro: Parameter $items of method has no value type specified in iterable type
public function process(array $items): void { }

// ✅ Correto: Tipar array
public function process(array<string, mixed> $items): void { }
// Ou
public function process(iterable $items): void { }

// ❌ Erro: Access to undefined property
$user->name

// ✅ Correto: @property no model
/**
 * @property string $name
 * @property string $email
 */
class User extends Model { }

// ❌ Erro: Method not found in class
$service->method()

// ✅ Correto: Interface ou @method
interface ServiceInterface {
    public function method(): string;
}
```

---

## Code Style (Laravel Pint)

### Configuração (pint.json)

```json
{
    "preset": "laravel",
    "rules": {
        "declare_strict_types": true,
        "final_class": true,
        "final_internal_class": true,
        "no_unused_imports": true,
        "ordered_imports": true,
        "php_unit_test_case_static_method_calls": {
            "call_type": "this"
        },
        "single_line_empty_body": true,
        "trailing_comma_in_multiline": true
    },
    "exclude": [
        "vendor",
        "storage",
        "bootstrap/cache",
        "public/assets",
        "docs/dist"
    ]
}
```

### Rodar Pint

```bash
# Verificar (CI)
php vendor/bin/pint --test

# Corrigir automaticamente
php vendor/bin/pint

# Verificar apenas arquivos modificados
php vendor/bin/pint --dirty

# Verbose
php vendor/bin/pint -v
```

### Regras Principais Aplicadas

| Regra | Efeito |
|-------|--------|
| `declare_strict_types` | Adiciona `declare(strict_types=1);` |
| `final_class` | Classes `final` por padrão |
| `no_unused_imports` | Remove `use` não utilizados |
| `ordered_imports` | Ordena imports (PHP, depois third-party) |
| `trailing_comma_in_multiline` | Vírgula final em arrays multiline |
| `single_line_empty_body` | `{}` em uma linha para métodos vazios |

---

## CI Pipeline (GitHub Actions)

```yaml
# .github/workflows/ci.yml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  lint:
    name: Code Style (Pint)
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: shivammathur/setup-php@v2
        with:
          php-version: '8.4'
          extensions: pdo_sqlite, mbstring, xml, curl, zip, gd
          tools: composer:v2
      - run: composer install --prefer-dist --no-progress
      - run: php vendor/bin/pint --test

  test:
    name: Tests (Pest)
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: shivammathur/setup-php@v2
        with:
          php-version: '8.4'
          extensions: pdo_sqlite, mbstring, xml, curl, zip, gd
          tools: composer:v2
      - run: composer install --prefer-dist --no-progress
      - run: php vendor/bin/pest --ci --parallel

  analyse:
    name: Static Analysis (PHPStan)
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: shivammathur/setup-php@v2
        with:
          php-version: '8.4'
          extensions: pdo_sqlite, mbstring, xml, curl, zip, gd
          tools: composer:v2
      - run: composer install --prefer-dist --no-progress
      - run: php vendor/bin/phpstan analyse --memory-limit=1G

  build:
    name: Frontend Build
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
          cache: 'npm'
      - run: npm ci --ignore-scripts
      - run: npm run build

  audit:
    name: Security Audit
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: shivammathur/setup-php@v2
        with:
          php-version: '8.4'
          tools: composer:v2
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
      - run: composer install --prefer-dist --no-progress
      - run: npm ci --ignore-scripts
      - run: composer audit --no-dev
      - run: npm audit --audit-level=high

  docs:
    name: Build Documentation
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '22'
      - run: npm ci --ignore-scripts
      - run: npm run docs:build

  deploy-docs:
    name: Deploy to GitHub Pages
    needs: [lint, test, analyse, build, audit, docs]
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    permissions:
      pages: write
      id-token: write
    steps:
      - uses: actions/download-artifact@v4
        with:
          name: docs-dist
          path: docs/dist
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v7
        with:
          path: docs/dist
      - uses: actions/deploy-pages@v7
```

---

## Métricas de Qualidade

### Coverage Targets

| Métrica | Target | Atual |
|---------|--------|-------|
| Line Coverage | > 80% | — |
| Branch Coverage | > 70% | — |
| Function Coverage | > 90% | — |

### PHPStan Level

| Nível | Status |
|-------|--------|
| Level 5 | ✅ Passando |
| Level 6 | ⚠️ Alguns erros |
| Level 8 | ❌ Muitos erros |

---

## Próximos Passos

1. **[Deploy →](08-deployment.html)** — Produção, Nginx, Docker, rollback
2. **[Extendendo →](09-extending.html)** — Comandos, middleware, services, events