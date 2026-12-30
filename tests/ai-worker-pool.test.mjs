import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { ПулВоркеров } from '../scripts/ai/pool.mjs';

const КОРЕНЬ = fileURLToPath(new URL('..', import.meta.url));

test('2A-B.2: ПулВоркеров отклоняет некорректное число воркеров до создания пула', async () => {
    for (const плохое of [
        0, -1, -7, NaN, Infinity, -Infinity, 1.5, 0.5, '1', null, true
    ]) {
        assert.throws(
            () => new ПулВоркеров(плохое),
            /Количество воркеров должно быть конечным положительным целым числом/
        );
    }

    const пул = new ПулВоркеров(1);
    try {
        assert.equal(пул.воркеры.length, 1);
    } finally {
        await пул.закрыть();
    }

    const пулПоУмолчанию = new ПулВоркеров();
    try {
        assert.ok(Number.isInteger(пулПоУмолчанию.воркеры.length));
        assert.ok(пулПоУмолчанию.воркеры.length >= 1);
    } finally {
        await пулПоУмолчанию.закрыть();
    }
});

test('2A-B.2: CLI пула отклоняет явно некорректное количество воркеров', () => {
    const скрипты = [
        {
            путь: fileURLToPath(new URL('../scripts/ai/four-way.mjs', import.meta.url)),
            аргументы: ['--scenarios=равные_четыре', '--seeds=101']
        },
        {
            путь: fileURLToPath(new URL('../scripts/ai/evaluate.mjs', import.meta.url)),
            аргументы: []
        },
        {
            путь: fileURLToPath(new URL('../scripts/ai/train.mjs', import.meta.url)),
            аргументы: []
        }
    ];
    const плохиеЗначения = ['0', '-1', '1.5', 'NaN', 'Infinity', 'abc', ''];
    for (const скрипт of скрипты) {
        for (const значение of плохиеЗначения) {
            const р = spawnSync(process.execPath, [
                скрипт.путь, ...скрипт.аргументы, `--workers=${значение}`
            ], { cwd: КОРЕНЬ, encoding: 'utf8', timeout: 30000 });
            assert.equal(р.status, 1, `--workers=${значение}: ${р.stderr}`);
            assert.match(р.stderr, /--workers|воркер/i);
        }
        const безЗначения = spawnSync(process.execPath, [
            скрипт.путь, ...скрипт.аргументы, '--workers'
        ], { cwd: КОРЕНЬ, encoding: 'utf8', timeout: 30000 });
        assert.equal(безЗначения.status, 1, `--workers без значения: ${безЗначения.stderr}`);
        assert.match(безЗначения.stderr, /--workers|воркер/i);
    }
});
