import { resolve } from 'node:path';
import inertia from '@inertiajs/vite';
import { wayfinder } from '@laravel/vite-plugin-wayfinder';
import babel from '@rolldown/plugin-babel';
import tailwindcss from '@tailwindcss/vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import { bunny } from 'laravel-vite-plugin/fonts';
import { defineConfig, lazyPlugins } from 'vite-plus';

export default defineConfig({
    plugins: lazyPlugins(() => [
        laravel({
            input: ['resources/css/app.css', 'resources/js/app.tsx'],
            refresh: true,
            fonts: [
                bunny('Instrument Sans', {
                    weights: [400, 500, 600],
                }),
                bunny('Oswald', {
                    weights: [500, 600, 700],
                }),
                bunny('Barlow', {
                    weights: [400, 500, 600, 700],
                }),
                bunny('Barlow Condensed', {
                    weights: [500, 600, 700],
                }),
            ],
        }),
        inertia(),
        react(),
        babel({
            presets: [reactCompilerPreset()],
        }),
        tailwindcss(),
        wayfinder({
            formVariants: true,
        }),
    ]),
    server: {
        watch: {
            ignored: [
                '**/.agents/**',
                // This checkout's own .claude only: a worktree lives under the
                // main checkout's .claude/worktrees, and `**/.claude/**` would
                // stop its dev server from seeing any change.
                `${resolve(import.meta.dirname, '.claude').replaceAll('\\', '/')}/**`,
                '**/.cursor/**',
                '**/.junie/**',
                '**/vendor/**',
            ],
        },
    },
    lint: {
        ignorePatterns: [
            'vendor/**',
            'node_modules/**',
            'public/**',
            'bootstrap/ssr/**',
            'tailwind.config.js',
            'resources/js/actions/**',
            'resources/js/components/ui/*',
            'resources/js/routes/**',
            'resources/js/wayfinder/**',
            'resources/js/types/enums.ts',
        ],
        options: {
            denyWarnings: true,
            typeAware: true,
        },
        // House rules (lint/house-rules.js): 2+ keys in an object, one per line.
        jsPlugins: ['./lint/house-rules.js'],
        rules: {
            'house/object-keys-per-line': 'error',
        },
    },
    // Runs from .vite-hooks/pre-commit, so commits are checked before CI.
    staged: {
        '*.{js,ts,tsx}': 'vp check --fix',
    },
    fmt: {
        printWidth: 80,
        tabWidth: 4,
        singleQuote: true,
        semi: true,
        singleAttributePerLine: false,
        htmlWhitespaceSensitivity: 'css',
        proseWrap: 'never',
        ignorePatterns: [
            '.github/**',
            'AGENTS.md',
            'CLAUDE.md',
            'composer.json',
            'resources/js/components/ui/*',
            'resources/views/mail/*',
            'resources/js/types/enums.ts',
        ],
        sortTailwindcss: {
            functions: ['clsx', 'cn', 'cva'],
            stylesheet: 'resources/css/app.css',
        },
    },
});
