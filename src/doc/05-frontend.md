# Frontend (Vite + Tailwind + Alpine)

## Stack

| Ferramenta | Versão | Papel |
|------------|--------|-------|
| Vite | ^8.1 | Build + Dev server + HMR |
| Tailwind CSS | ^3.4 | Utility-first CSS |
| Alpine.js | ^3.15 | Reactive UI (lightweight, ~15KB) |

---

## Configuração Completa

### vite.config.js

```js
import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';

export default defineConfig({
    plugins: [
        laravel({
            input: [
                'resources/js/app.js',
                'resources/css/app.css'
            ],
            refresh: true,  // Full reload em .blade.php
        }),
    ],
    build: {
        outDir: 'public/assets',
        emptyOutDir: true,  // ⚠️ APAGA tudo a cada build
        manifest: true,
        rollupOptions: {
            output: {
                chunkFileNames: 'js/[name]-[hash].js',
                entryFileNames: 'js/[name]-[hash].js',
                assetFileNames: (assetInfo) => {
                    const info = assetInfo.name.split('.');
                    const ext = info[info.length - 1];
                    if (/\.(png|jpe?g|gif|svg|webp|avif)$/.test(assetInfo.name)) {
                        return `images/[name]-[hash].${ext}`;
                    }
                    if (/\.(woff2?|eot|ttf|otf)$/.test(assetInfo.name)) {
                        return `fonts/[name]-[hash].${ext}`;
                    }
                    return `css/[name]-[hash].${ext}`;
                },
            },
        },
    },
    server: {
        hmr: { host: 'localhost' },
        watch: {
            usePolling: true,  // Necessário em Docker/WSL
        },
    },
    resolve: {
        alias: {
            '@': '/resources/js',
        },
    },
});
```

> **⚠️ Crítico:** `emptyOutDir: true` → **NUNCA commitar** `public/assets/`. Logos/favicons em `public/`, uploads em `storage/`.

### tailwind.config.js

```js
/** @type {import('tailwindcss').Config} */
export default {
    darkMode: 'class',  // ou 'media' para prefers-color-scheme
    content: [
        './resources/views/**/*.blade.php',
        './resources/js/**/*.js',
        './public/*.php',
    ],
    theme: {
        extend: {
            colors: {
                primary: {
                    50: '#eff6ff',
                    100: '#dbeafe',
                    200: '#bfdbfe',
                    300: '#93c5fd',
                    400: '#60a5fa',
                    500: '#3b82f6',
                    600: '#2563eb',
                    700: '#1d4ed8',
                    800: '#1e40af',
                    900: '#1e3a8a',
                },
            },
            fontFamily: {
                sans: ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
                mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
            },
            animation: {
                'slide-in': 'slideIn 0.3s ease-out',
                'fade-in': 'fadeIn 0.2s ease-out',
            },
            keyframes: {
                slideIn: {
                    '0%': { transform: 'translateX(100%)', opacity: '0' },
                    '100%': { transform: 'translateX(0)', opacity: '1' },
                },
                fadeIn: {
                    '0%': { opacity: '0' },
                    '100%': { opacity: '1' },
                },
            },
        },
    },
    plugins: [],
};
```

### resources/js/app.js (Entry Point)

```js
import '../css/app.css';
import Alpine from 'alpinejs';

// Components personalizados
import './components/dropdown';
import './components/modal';
import './components/tabs';
import './components/toast';

window.Alpine = Alpine;
Alpine.start();

// Global stores (opcional)
Alpine.store('theme', {
    get current() {
        return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
    },
    toggle() {
        document.documentElement.classList.toggle('dark');
        document.cookie = `theme=${this.current}; path=/; max-age=31536000`;
    },
    init() {
        const saved = document.cookie.match(/theme=([^;]+)/);
        if (saved) {
            document.documentElement.classList.toggle('dark', saved[1] === 'dark');
        }
    },
});

// Inicializar store
document.addEventListener('alpine:init', () => {
    Alpine.store('theme').init();
});
```

### resources/css/app.css

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
    html {
        @apply antialiased;
    }
    
    body {
        @apply bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100;
    }
    
    * {
        @apply border-gray-200 dark:border-gray-700;
    }
}

@layer components {
    .btn {
        @apply inline-flex items-center justify-center px-4 py-2 rounded-lg font-medium
               transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2
               disabled:opacity-50 disabled:cursor-not-allowed;
    }
    
    .btn-primary {
        @apply btn bg-primary-600 text-white hover:bg-primary-700 focus:ring-primary-500
               shadow-sm hover:shadow-md;
    }
    
    .btn-secondary {
        @apply btn bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100
               hover:bg-gray-200 dark:hover:bg-gray-700 focus:ring-gray-500
               border border-gray-300 dark:border-gray-600;
    }
    
    .btn-danger {
        @apply btn bg-red-600 text-white hover:bg-red-700 focus:ring-red-500;
    }
    
    .input {
        @apply w-full px-4 py-2.5 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600
               rounded-lg text-gray-900 dark:text-gray-100 placeholder-gray-400
               focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent
               transition-all duration-200;
    }
    
    .label {
        @apply block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5;
    }
    
    .card {
        @apply bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700
               rounded-xl shadow-sm overflow-hidden;
    }
    
    .badge {
        @apply inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium;
    }
    
    .badge-success { @apply badge bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200; }
    .badge-warning { @apply badge bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200; }
    .badge-danger  { @apply badge bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200; }
    .badge-info    { @apply badge bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200; }
}

@layer utilities {
    .scrollbar-thin {
        scrollbar-width: thin;
        scrollbar-color: theme('colors.gray.400') transparent;
    }
    
    .scrollbar-thin::-webkit-scrollbar {
        width: 6px;
        height: 6px;
    }
    
    .scrollbar-thin::-webkit-scrollbar-track {
        background: transparent;
    }
    
    .scrollbar-thin::-webkit-scrollbar-thumb {
        background-color: theme('colors.gray.400');
        border-radius: 3px;
    }
}
```

---

## Build e Desenvolvimento

| Comando | Ação |
|---------|------|
| `npm run dev` | `vite build --watch` (HMR) |
| `npm run build` | `vite build` (produção, minificado, hashed) |
| `php console serve` | PHP server + `npm run dev` automático |

### Desenvolvimento

```bash
# Terminal único (recomendado)
php console serve
# → PHP em :8000 + Vite HMR em :5173

# Ou terminais separados
# Terminal 1
php console serve --no-vite

# Terminal 2
npm run dev
```

### HMR - O que Recarrega

| Arquivo | Comportamento |
|---------|---------------|
| `.blade.php` | Full page reload (BladeOne não tem HMR nativo) |
| `.js` / `.ts` | HMR via Vite (mantém estado Alpine) |
| `.css` | HMR via Vite (injeta CSS) |
| Tailwind classes | JIT recompila automaticamente |

---

## Alpine.js Patterns (Padrões do Projeto)

### 1. Pesquisa Instantânea

```blade
<div x-data="{ q: '', items: @json($items) }" class="space-y-2">
    <label class="label">Pesquisar</label>
    <input type="search" 
           x-model="q" 
           placeholder="Digite para filtrar..."
           class="input"
           x-on:input.debounce.300ms="$dispatch('search', q)">
    
    <ul class="divide-y divide-gray-200 dark:divide-gray-700">
        <template x-for="item in filteredItems" :key="item.id">
            <li x-show="matches(item)" x-transition class="py-3">
                <div class="font-medium" x-text="item.nome"></div>
                <div class="text-sm text-gray-500 dark:text-gray-400" x-text="item.descricao"></div>
            </li>
        </template>
        <li x-show="filteredItems.length === 0" class="py-4 text-center text-gray-500">
            Nenhum resultado para "<span x-text="q"></span>"
        </li>
    </ul>
    
    <script>
        function filteredItems() {
            const q = this.q.toLowerCase().trim();
            if (!q) return this.items;
            return this.items.filter(i => 
                i.nome.toLowerCase().includes(q) || 
                i.descricao?.toLowerCase().includes(q)
            );
        }
        
        function matches(item) {
            const q = this.q.toLowerCase().trim();
            return !q || item.nome.toLowerCase().includes(q) || item.descricao?.toLowerCase().includes(q);
        }
    </script>
</div>
```

### 2. Formulário com Validação Client-Side

```blade
<form x-data="formulario()" @submit.prevent="submit()" class="space-y-4 max-w-md mx-auto">
    <div>
        <label for="nome" class="label">Nome</label>
        <input type="text" 
               id="nome" 
               name="nome"
               x-model="form.nome"
               @blur="validate('nome')"
               :class="['input', errors.nome ? 'border-red-500' : '']"
               class="input">
        <span x-show="errors.nome" x-text="errors.nome" class="text-sm text-red-500 mt-1 block"></span>
    </div>
    
    <div>
        <label for="email" class="label">Email</label>
        <input type="email" 
               id="email" 
               name="email"
               x-model="form.email"
               @blur="validate('email')"
               :class="['input', errors.email ? 'border-red-500' : '']"
               class="input">
        <span x-show="errors.email" x-text="errors.email" class="text-sm text-red-500 mt-1 block"></span>
    </div>
    
    <div class="flex justify-end gap-3 pt-4">
        <button type="button" @click="reset()" class="btn-secondary">Limpar</button>
        <button type="submit" :disabled="submitting" class="btn-primary">
            <span x-show="!submitting">Salvar</span>
            <span x-show="submitting" class="flex items-center gap-2">
                <svg class="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none"/><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
                Salvando...
            </span>
        </button>
    </div>
    
    <script>
        function formulario() {
            return {
                form: { nome: '', email: '' },
                errors: {},
                submitting: false,
                
                validate(field) {
                    this.errors = { ...this.errors };
                    switch(field) {
                        case 'nome':
                            if (!this.form.nome.trim()) this.errors.nome = 'Nome é obrigatório';
                            else if (this.form.nome.length > 255) this.errors.nome = 'Máximo 255 caracteres';
                            else delete this.errors.nome;
                            break;
                        case 'email':
                            if (!this.form.email.trim()) this.errors.email = 'Email é obrigatório';
                            else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.form.email)) this.errors.email = 'Email inválido';
                            else delete this.errors.email;
                            break;
                    }
                },
                
                async submit() {
                    Object.keys(this.form).forEach(f => this.validate(f));
                    if (Object.keys(this.errors).length > 0) return;
                    
                    this.submitting = true;
                    try {
                        const response = await fetch('{{ route("api.users.store") }}', {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').content,
                            },
                            body: JSON.stringify(this.form),
                        });
                        
                        if (response.ok) {
                            this.$dispatch('toast', { type: 'success', message: 'Salvo com sucesso!' });
                            this.reset();
                        } else {
                            const data = await response.json();
                            if (data.errors) {
                                this.errors = data.errors;
                            }
                        }
                    } catch (e) {
                        this.$dispatch('toast', { type: 'error', message: 'Erro de conexão' });
                    } finally {
                        this.submitting = false;
                    }
                },
                
                reset() {
                    this.form = { nome: '', email: '' };
                    this.errors = {};
                },
            };
        }
    </script>
</form>
```

### 3. Modal / Dropdown / Toast (Components Reutilizáveis)

```js
// resources/js/components/modal.js
document.addEventListener('alpine:init', () => {
    Alpine.data('modal', (initialOpen = false) => ({
        open: initialOpen,
        show() { this.open = true; document.body.style.overflow = 'hidden'; },
        hide() { this.open = false; document.body.style.overflow = ''; },
        toggle() { this.open ? this.hide() : this.show(); },
        handleKeydown(e) { if (e.key === 'Escape') this.hide(); },
    }));
});
```

```blade
{{-- Uso do Modal --}}
<div x-data="modal()" @keydown.escape.window="handleKeydown">
    <button @click="show()" class="btn-primary">Abrir Modal</button>
    
    <div x-show="open" x-transition:enter="transition ease-out duration-200" 
         x-transition:enter-start="opacity-0" x-transition:enter-end="opacity-100"
         x-transition:leave="transition ease-in duration-150" x-transition:leave-start="opacity-100" x-transition:leave-end="opacity-0"
         class="fixed inset-0 z-50 overflow-y-auto" @click.self="hide()">
        <div class="flex min-h-full items-center justify-center p-4">
            <div class="bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-lg w-full p-6">
                <h3 class="text-lg font-semibold mb-4">Título do Modal</h3>
                <p class="text-gray-600 dark:text-gray-300 mb-6">Conteúdo do modal...</p>
                <div class="flex justify-end gap-3">
                    <button @click="hide()" class="btn-secondary">Cancelar</button>
                    <button @click="confirm()" class="btn-primary">Confirmar</button>
                </div>
            </div>
        </div>
    </div>
</div>
```

```js
// resources/js/components/toast.js
document.addEventListener('alpine:init', () => {
    Alpine.store('toast', {
        toasts: [],
        add(message, type = 'info', duration = 4000) {
            const id = Date.now();
            this.toasts.push({ id, message, type });
            setTimeout(() => this.remove(id), duration);
        },
        remove(id) {
            this.toasts = this.toasts.filter(t => t.id !== id);
        },
    });
});
```

```blade
{{-- Toast Container (no layout) --}}
<div x-data="{ $store: Alpine.store('toast') }" class="fixed top-4 right-4 z-50 space-y-2">
    <template x-for="toast in $store.toasts" :key="toast.id">
        <div x-show="toast" x-transition 
             :class="['px-4 py-3 rounded-lg shadow-lg flex items-center gap-3 min-w-[280px] max-w-md',
                toast.type === 'success' ? 'bg-green-600 text-white' : '',
                toast.type === 'error' ? 'bg-red-600 text-white' : '',
                toast.type === 'warning' ? 'bg-yellow-600 text-white' : '',
                toast.type === 'info' ? 'bg-blue-600 text-white' : '']">
            <span x-text="toast.message" class="flex-1"></span>
            <button @click="$store.toast.remove(toast.id)" class="text-white/80 hover:text-white">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
                </svg>
            </button>
        </div>
    </template>
</div>

{{-- Disparar toast de qualquer lugar --}}
<script>
    // No componente Alpine
    this.$dispatch('toast', { type: 'success', message: 'Operação realizada!' });
    
    // Ou direto na store
    Alpine.store('toast').add('Erro ao salvar', 'error');
</script>
```

### 4. Tabs Acessíveis

```blade
<div x-data="{ tab: 'perfil' }" class="border-b border-gray-200 dark:border-gray-700" role="tablist">
    <nav class="flex gap-1" aria-label="Abas do perfil">
        <button role="tab" 
                :class="['px-4 py-2 rounded-t-lg text-sm font-medium transition-colors', 
                    tab === 'perfil' ? 'bg-primary-100 dark:bg-primary-900 text-primary-700 dark:text-primary-300' : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200']"
                @click="tab = 'perfil'"
                :aria-selected="tab === 'perfil'"
                aria-controls="panel-perfil">
            Perfil
        </button>
        <button role="tab" 
                :class="['px-4 py-2 rounded-t-lg text-sm font-medium transition-colors', 
                    tab === 'config' ? 'bg-primary-100 dark:bg-primary-900 text-primary-700 dark:text-primary-300' : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200']"
                @click="tab = 'config'"
                :aria-selected="tab === 'config'"
                aria-controls="panel-config">
            Configurações
        </button>
    </nav>
</div>

<div role="tabpanel" id="panel-perfil" x-show="tab === 'perfil'" x-transition class="py-4">
    <h3 class="text-lg font-medium mb-2">Perfil do Usuário</h3>
    {{-- Conteúdo --}}
</div>

<div role="tabpanel" id="panel-config" x-show="tab === 'config'" x-transition class="py-4">
    <h3 class="text-lg font-medium mb-2">Configurações</h3>
    {{-- Conteúdo --}}
</div>
```

---

## Tailwind Patterns (Padrões do Projeto)

### Layout Base

```blade
{{-- Container padrão --}}
<div class="min-h-screen flex flex-col">
    {{-- Header --}}
    <header class="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-40">
        <div class="container mx-auto px-4 py-3 flex items-center justify-between">
            <a href="{{ route('home') }}" class="text-xl font-bold text-primary-600 dark:text-primary-400">
                {{ config('app.name') }}
            </a>
            <nav class="flex items-center gap-4">
                {{-- Links navegação --}}
            </nav>
        </div>
    </header>
    
    {{-- Main --}}
    <main class="flex-1 container mx-auto px-4 py-8 w-full">
        @yield('content')
    </main>
    
    {{-- Footer --}}
    <footer class="bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 py-8">
        <div class="container mx-auto px-4 text-center text-sm text-gray-500 dark:text-gray-400">
            &copy; {{ date('Y') }} {{ config('app.name') }}
        </div>
    </footer>
</div>
```

### Formulário Centralizado

```blade
<form class="max-w-[640px] mx-auto card p-8 space-y-6">
    <header class="text-center">
        <h1 class="text-2xl font-bold text-gray-900 dark:text-gray-100">{{ $title }}</h1>
        @if($description)
            <p class="text-gray-500 dark:text-gray-400 mt-1">{{ $description }}</p>
        @endif
    </header>
    
    <div class="space-y-5">
        {{-- Campos --}}
        <div>
            <label for="campo" class="label">Label</label>
            <input type="text" id="campo" name="campo" class="input" value="{{ old('campo') }}">
            @error('campo')
                <p class="text-sm text-red-500 mt-1">{{ $message }}</p>
            @enderror
        </div>
    </div>
    
    <div class="mt-8 flex justify-center">
        <button type="submit" class="btn-primary px-8">Salvar</button>
    </div>
</form>
```

### Card Grid Responsivo

```blade
<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
    @foreach($items as $item)
        <article class="card p-5 hover:shadow-md transition-shadow group">
            <div class="flex items-start gap-3">
                <div class="w-12 h-12 bg-primary-100 dark:bg-primary-900 rounded-lg flex items-center justify-center flex-shrink-0">
                    <svg class="w-6 h-6 text-primary-600 dark:text-primary-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"/>
                    </svg>
                </div>
                <div class="flex-1 min-w-0">
                    <h3 class="font-medium text-gray-900 dark:text-gray-100 truncate">{{ $item->nome }}</h3>
                    <p class="text-sm text-gray-500 dark:text-gray-400 truncate">{{ $item->descricao }}</p>
                </div>
            </div>
            <div class="mt-4 flex items-center justify-between">
                <span class="badge-success">{{ $item->status }}</span>
                <a href="{{ $item->url }}" class="text-sm text-primary-600 hover:text-primary-700 font-medium group">
                    Ver detalhes
                    <svg class="w-4 h-4 inline ml-1 transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/>
                    </svg>
                </a>
            </div>
        </article>
    @endforeach
</div>
```

### Tabela Responsiva

```blade
<div class="overflow-x-auto card">
    <table class="w-full">
        <thead class="bg-gray-50 dark:bg-gray-800/50">
            <tr>
                <th class="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Nome</th>
                <th class="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Email</th>
                <th class="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
                <th class="px-4 py-3 text-right text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Ações</th>
            </tr>
        </thead>
        <tbody class="divide-y divide-gray-200 dark:divide-gray-700">
            @foreach($users as $user)
                <tr class="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                    <td class="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{{ $user->nome }}</td>
                    <td class="px-4 py-3 text-gray-600 dark:text-gray-300">{{ $user->email }}</td>
                    <td class="px-4 py-3">
                        <span :class="['badge', $user->ativo ? 'badge-success' : 'badge-warning']">
                            {{ $user->ativo ? 'Ativo' : 'Inativo' }}
                        </span>
                    </td>
                    <td class="px-4 py-3 text-right">
                        <div class="flex items-center justify-end gap-2">
                            <a href="{{ route('users.show', $user) }}" class="text-sm text-primary-600 hover:text-primary-700">Ver</a>
                            <a href="{{ route('users.edit', $user) }}" class="text-sm text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100">Editar</a>
                            <form action="{{ route('users.destroy', $user) }}" method="POST" class="inline" onsubmit="return confirm('Excluir?')">
                                @method('DELETE')
                                @csrf
                                <button type="submit" class="text-sm text-red-600 hover:text-red-900 dark:text-red-400 dark:hover:text-red-300">Excluir</button>
                            </form>
                        </div>
                    </td>
                </tr>
            @endforeach
        </tbody>
    </table>
</div>
```

---

## Dark Mode

### Configuração (tailwind.config.js)

```js
export default {
    darkMode: 'class',  // Controlado via classe no <html>
    // ...
};
```

### Implementação no Layout

```blade
{{-- resources/views/layouts/app.blade.php --}}
<html class="{{ request()->cookie('theme') ?? 'light' }}" lang="{{ config('app.locale') }}">

{{-- Toggle Button --}}
<button @click="$store.theme.toggle()" 
        class="p-2 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
        aria-label="Alternar tema">
    <span x-show="$store.theme.current === 'light'" class="block">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"/>
        </svg>
    </span>
    <span x-show="$store.theme.current === 'dark'" class="block">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"/>
        </svg>
    </span>
</button>
```

---

## Assets Estáticos

| Tipo | Local | Acesso via URL |
|------|-------|----------------|
| Logos / Favicons | `public/` | `/logo.svg`, `/favicon.ico` |
| Uploads usuários | `storage/app/public/` | Link: `php console storage:link` (se implementar) |
| Build JS/CSS | `public/assets/` | `/assets/js/app.[hash].js`, `/assets/css/app.[hash].css` (efémero) |

> **Never** commit `public/assets/` — é gerado no build.

### Link Storage (para uploads)

```bash
# Criar link simbólico
php -r "symlink('storage/app/public', 'public/storage');"

# Ou criar comando customizado
php console make:command StorageLinkCommand
```

---

## Produção

```bash
npm run build
```

**Gera:**
```
public/assets/
├── js/
│   ├── app-[hash].js
│   └── app-[hash].js.map
├── css/
│   ├── app-[hash].css
│   └── app-[hash].css.map
├── images/
│   └── ...
├── fonts/
│   └── ...
└── .vite/
    └── manifest.json
```

### No Layout Blade (Produção)

```blade
{{-- Usando helper Vite (se configurado) --}}
@vite(['resources/js/app.js', 'resources/css/app.css'])

{{-- Ou manual (recomendado para controle total) --}}
@php
    $manifest = json_decode(file_get_contents(public_path('assets/.vite/manifest.json')), true);
    $js = $manifest['resources/js/app.js']['file'] ?? 'assets/js/app.js';
    $css = $manifest['resources/css/app.css']['file'] ?? 'assets/css/app.css';
@endphp

<link rel="stylesheet" href="/{{ $css }}">
<script type="module" src="/{{ $js }}"></script>

{{-- Preload crítico --}}
<link rel="preload" href="/{{ $js }}" as="script">
<link rel="preload" href="/{{ $css }}" as="style">
```

---

## Otimizações de Performance

### 1. Code Splitting (Vite)

```js
// vite.config.js
build: {
    rollupOptions: {
        output: {
            manualChunks: {
                vendor: ['alpinejs'],
                // Separa bibliotecas grandes
            },
        },
    },
}
```

### 2. Preload Critical CSS

```blade
<head>
    {{-- Inline critical CSS --}}
    <style>
        {{ file_get_contents(public_path('assets/critical.css')) }}
    </style>
    
    {{-- Preload resto --}}
    <link rel="preload" href="/{{ $css }}" as="style" onload="this.onload=null;this.rel='stylesheet'">
    <noscript><link rel="stylesheet" href="/{{ $css }}"></noscript>
</head>
```

### 3. Compressão (Nginx)

```nginx
gzip on;
gzip_vary on;
gzip_min_length 1024;
gzip_types text/css application/javascript application/json image/svg+xml;

# Cache assets hasheados
location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2)$ {
    expires 1y;
    add_header Cache-Control "public, immutable";
}
```

---

## Troubleshooting Frontend

### ❌ `npm run dev` → "vite: not found"

```bash
npm install --ignore-scripts
# Ou
npx vite build --watch
```

### ❌ Tailwind classes não aplicam

```bash
# Verificar content paths no tailwind.config.js
# Deve incluir:
content: [
    './resources/views/**/*.blade.php',
    './resources/js/**/*.js',
    './public/*.php',
]

# Rebuild
npm run build
```

### ❌ Alpine não funciona (`Alpine is not defined`)

```bash
# Verificar se Alpine.start() está no app.js
# Verificar se script carrega antes dos componentes
# No layout:
<script type="module" src="/assets/js/app.js"></script>
<!-- Componentes inline funcionam porque Alpine é global -->
```

### ❌ HMR não atualiza .blade.php

```bash
# Normal - BladeOne não tem HMR nativo
# Full reload é esperado
# Para desenvolvimento mais rápido, separe:
# Terminal 1: php console serve --no-vite
# Terminal 2: npm run dev
```

### ❌ Dark mode não persiste

```js
// Verificar se cookie está sendo salvo
// No console do browser:
document.cookie
// Deve mostrar: theme=dark (ou light)

// Verificar SameSite/Lax em produção com HTTPS
```

---

## Próximos Passos

1. **[Dependências →](06-dependencies.html)** — Mapa completo de pacotes PHP e Node
2. **[Testes →](07-testing.html)** — Pest, PHPStan, Pint, CI
3. **[Deploy →](08-deployment.html)** — Produção, Nginx, Docker, rollback