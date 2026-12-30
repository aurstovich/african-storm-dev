import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const корень = join(process.cwd(), 'source', 'js');
const папкаИИ = join(корень, 'ai');

function кодБезКомментариев(текст) {
    return текст
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

test('тактические модули ИИ не импортируют глобальные world/fog/units и не читают _юниты', () => {
    const файлы = readdirSync(папкаИИ).filter(ф => ф.endsWith('.js'));
    assert.ok(файлы.length >= 7);
    for (const файл of файлы) {
        const исходник = кодБезКомментариев(readFileSync(join(папкаИИ, файл), 'utf8'));
        assert.ok(!/from\s+['"]\.\.\/world\.js['"]/.test(исходник), `${файл} импортирует world.js`);
        assert.ok(!/from\s+['"]\.\.\/fog\.js['"]/.test(исходник), `${файл} импортирует fog.js`);
        assert.ok(!/from\s+['"]\.\.\/units\.js['"]/.test(исходник), `${файл} импортирует units.js`);
        assert.ok(!/_юниты/.test(исходник), `${файл} обращается к _юниты`);
        assert.ok(!/\b(globalThis|window)\b/.test(исходник), `${файл} читает глобальный объект`);
        assert.ok(!/\bdocument\b/.test(исходник), `${файл} зависит от DOM`);
        assert.ok(!/виднаТочка\s*\(/.test(исходник), `${файл} сам проверяет туман`);
        assert.ok(!/разведанаТочка\s*\(/.test(исходник), `${файл} сам проверяет разведанность`);
    }
});

test('ядро восприятия не зависит от глобальных массивов мира', () => {
    const исходник = кодБезКомментариев(readFileSync(join(корень, 'perception.js'), 'utf8'));
    assert.ok(!/from\s+['"]\.\/world\.js['"]/.test(исходник));
    assert.ok(!/from\s+['"]\.\/units\.js['"]/.test(исходник));
    assert.ok(!/from\s+['"]\.\/ai\.js['"]/.test(исходник));
    assert.ok(!/_юниты/.test(исходник));
});

test('ai.js — единственный композиционный корень, передающий источники в восприятие', () => {
    const исходник = кодБезКомментариев(readFileSync(join(корень, 'ai.js'), 'utf8'));
    assert.ok(/from\s+['"]\.\/ai\/perception\.js['"]/.test(исходник));
    assert.ok(/собратьСнимокИИ\s*\(/.test(исходник));
    assert.ok(/наблюдатьМирИИ\s*\(/.test(исходник));
});
