import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import * as модель from '../source/js/ai/enemy-model.js';
import * as восприятие from '../source/js/ai/perception.js';

const корень = join(process.cwd(), 'source', 'js');
const файлМодели = join(корень, 'ai', 'enemy-model.js');

function безКомментариевИСтрок(текст) {
    let результат = '';
    let состояние = 'код';
    for (let и = 0; и < текст.length; и++) {
        const с = текст[и];
        const след = текст[и + 1];
        if (состояние === 'код') {
            if (с === '/' && след === '/') { состояние = 'строка_коммент'; результат += ' '; и++; continue; }
            if (с === '/' && след === '*') { состояние = 'блок_коммент'; результат += ' '; и++; continue; }
            if (с === '"' || с === "'") { состояние = с; результат += ' '; continue; }
            if (с === '`') { состояние = 'шаблон'; результат += ' '; continue; }
            результат += с;
        } else if (состояние === 'строка_коммент') {
            if (с === '\n') { состояние = 'код'; результат += '\n'; }
            else результат += ' ';
        } else if (состояние === 'блок_коммент') {
            if (с === '*' && след === '/') { состояние = 'код'; результат += '  '; и++; }
            else результат += с === '\n' ? '\n' : ' ';
        } else if (состояние === '"' || состояние === "'") {
            if (с === '\\') { результат += '  '; и++; }
            else if (с === состояние) { состояние = 'код'; результат += ' '; }
            else результат += с === '\n' ? '\n' : ' ';
        } else if (состояние === 'шаблон') {
            if (с === '\\') { результат += '  '; и++; }
            else if (с === '`') { состояние = 'код'; результат += ' '; }
            else результат += с === '\n' ? '\n' : ' ';
        }
    }
    return результат;
}

test('модель противника: ноль импортов, чистота и детерминизм на уровне исходника', () => {
    const исходник = readFileSync(файлМодели, 'utf8');
    const код = безКомментариевИСтрок(исходник);
    assert.equal(/\bimport\b/.test(код), false, 'в enemy-model.js не должно быть import');
    assert.equal(/\bimport\s*\(/.test(код), false);
    assert.equal(/\brequire\s*\(/.test(код), false);
    assert.equal(/\beval\s*\(/.test(код), false);
    assert.equal(/\bnew\s+Function\b/.test(код), false);
    assert.equal(/\bFunction\s*\(/.test(код), false);
    for (const запрещённое of [
        'Math.random', 'Date', 'performance', 'setTimeout', 'setInterval',
        'globalThis', 'window', 'document', '_юниты', 'виднаТочка', 'разведанаТочка',
        'localStorage', 'fetch', 'XMLHttpRequest'
    ]) {
        assert.equal(код.includes(запрещённое), false,
            `enemy-model.js не должен использовать ${запрещённое}`);
    }
    // Нет изменяемого состояния на верхнем уровне модуля.
    assert.equal(/^(let|var)\b/m.test(исходник), false, 'нет top-level let/var');
    assert.equal(/^const\s+\w+\s*=\s*new\s+(Map|Set|WeakMap)\b/m.test(исходник), false,
        'нет top-level Map/Set');
    assert.equal(/^export\s+let\b/m.test(исходник), false);
    // Экспортируемый API и замороженные константы.
    for (const имя of [
        'ВЕРСИЯ_МОДЕЛИ_ПРОТИВНИКА', 'КОНСТАНТЫ_МОДЕЛИ', 'создатьМодельПротивника',
        'обновитьМодельПротивника', 'оценитьМодельПротивника',
        'получитьДиагностикуМодели', 'отметитьВыбытиеПротивника'
    ]) {
        assert.ok(имя in модель, `экспорт ${имя}`);
    }
    assert.ok(Object.isFrozen(модель.КОНСТАНТЫ_МОДЕЛИ));
    assert.equal(модель.ВЕРСИЯ_МОДЕЛИ_ПРОТИВНИКА, 1);
    for (const имя of ['создатьРеестрТокенов', 'спроецироватьСнимокДляМодели']) {
        assert.equal(typeof восприятие[имя], 'function', `экспорт ${имя}`);
    }
});

test('проекция DTO: в исходнике нет чтения запрещённых полей снимка', () => {
    const исходник = readFileSync(join(корень, 'ai', 'perception.js'), 'utf8');
    const начало = исходник.indexOf('export function спроецироватьСнимокДляМодели');
    assert.ok(начало > 0);
    const конец = исходник.indexOf('\nexport function найтиТочкуПоиска', начало);
    const фрагмент = исходник.slice(начало, конец > начало ? конец : undefined);
    // В самом теле проекции и её локальных функциях не должно быть прямых
    // обращений к живым ссылкам/псевдонимам/поИд/гарнизону.
    assert.equal(/\.своиОтряды\b/.test(фрагмент), false);
    assert.equal(/\.поИд\b/.test(фрагмент), false);
    assert.equal(/\.гарнизон\b/.test(фрагмент), false);
    assert.equal(/\.враги\b/.test(фрагмент), false);
    assert.equal(/\.вражескиеЗдания\b/.test(фрагмент), false);
    assert.equal(/\.моиЗдания\b/.test(фрагмент), false);
});
