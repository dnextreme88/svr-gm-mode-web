import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

/** Runs oxlint with only the house rule on `code`, and returns what it reports. */
function lint(code: string): string {
    const dir = mkdtempSync(join(tmpdir(), 'house-rules-'));
    const config = join(dir, '.oxlintrc.json');
    writeFileSync(
        config,
        JSON.stringify({
            jsPlugins: [resolve('lint/house-rules.js')],
            rules: {
                'house/object-keys-per-line': 'error',
            },
        }),
    );
    writeFileSync(join(dir, 'probe.ts'), code);

    try {
        return execFileSync(
            resolve('node_modules/.bin/oxlint'),
            ['-c', config, join(dir, 'probe.ts')],
            {
                encoding: 'utf8',
                shell: process.platform === 'win32',
            },
        );
    } catch (error) {
        return (error as { stdout: string }).stdout;
    }
}

describe('house/object-keys-per-line', () => {
    it('flags 2 or more keys that start on the { line', () => {
        expect(lint("export const a = { kind: 'new', text: 'x' };\n")).toMatch(
            /object-keys-per-line/,
        );
    });

    it('allows one key, spreads, and objects already split', () => {
        const report = lint(
            [
                'const x = {};',
                'export const a = { only: 1 };',
                'export const b = { ...x, only: 1 };',
                'export const c = {',
                '    kind: 1,',
                '    text: 2,',
                '};',
                '',
            ].join('\n'),
        );

        expect(report).not.toMatch(/object-keys-per-line/);
    });
});
