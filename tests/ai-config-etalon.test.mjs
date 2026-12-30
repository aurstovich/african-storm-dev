import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { БАЗОВЫЕ_ПАРАМЕТРЫ_ИИ } from '../source/js/ai-config.js';
import {
    ЭТАЛОН, КЛЮЧИ_ЭТАЛОНА, БАЗА, БЕНЧМАРКИ, УСЛОВИЯ,
    дополнитьКандидатаПоЭталону, построитьЗадачиОценки
} from '../scripts/ai/benchmarks.mjs';
import { УРОВНИ_СЛОЖНОСТИ } from '../source/js/ai-profile.js';

const корень = process.cwd();

test('полный ЭТАЛОН содержит все 61 параметр без пропусков и лишних ключей', () => {
    const ключиБазы = Object.keys(БАЗОВЫЕ_ПАРАМЕТРЫ_ИИ);
    const ключиЭталона = Object.keys(ЭТАЛОН);
    assert.equal(ключиБазы.length, 61);
    assert.equal(ключиЭталона.length, 61);
    assert.equal(КЛЮЧИ_ЭТАЛОНА.length, 61);
    assert.deepEqual([...ключиЭталона].sort(), [...ключиБазы].sort());
    assert.deepEqual([...КЛЮЧИ_ЭТАЛОНА], ключиЭталона);
    assert.ok(Object.isFrozen(ЭТАЛОН), 'ЭТАЛОН должен быть заморожен');
    for (const [ключ, значение] of Object.entries(ЭТАЛОН)) {
        assert.equal(typeof значение, 'number', `ЭТАЛОН.${ключ} должен быть числом`);
        assert.ok(Number.isFinite(значение), `ЭТАЛОН.${ключ} должен быть конечным`);
    }
    const хеш = createHash('sha256').update(JSON.stringify(ЭТАЛОН)).digest('hex');
    assert.equal(хеш, '4f7a742df74dfae52ac2c274a0a9eb72264be00f20e0e77bd05d3f75cbe20ac8',
        'значения ЭТАЛОН зафиксированы и не должны меняться незаметно');
});

test('33 обучаемых гена входят в эталон, остальные 28 зафиксированы', () => {
    const train = readFileSync(join(корень, 'scripts/ai/train.mjs'), 'utf8');
    const блок = train.match(/const ГЕНЫ = \[([\s\S]*?)\n\];/);
    assert.ok(блок, 'в train.mjs найден блок ГЕНЫ');
    const гены = [...блок[1].matchAll(/имя:\s*'([^']+)'/g)].map(м => м[1]);
    assert.equal(гены.length, 33);
    assert.equal(new Set(гены).size, 33);
    for (const ген of гены) {
        assert.ok(Object.prototype.hasOwnProperty.call(ЭТАЛОН, ген), `ген ${ген} отсутствует в ЭТАЛОН`);
        assert.ok(Object.prototype.hasOwnProperty.call(БАЗОВЫЕ_ПАРАМЕТРЫ_ИИ, ген));
    }
    const неГены = Object.keys(ЭТАЛОН).filter(к => !гены.includes(к));
    assert.equal(неГены.length, 28);

    const best = JSON.parse(readFileSync(join(корень, 'scripts/ai/best-params.json'), 'utf8'));
    assert.equal(Object.keys(best).length, 33);
    assert.deepEqual(Object.keys(best).sort(), [...гены].sort());
    const полный = дополнитьКандидатаПоЭталону(best);
    assert.equal(Object.keys(полный).length, 61);
    for (const ген of гены) assert.equal(полный[ген], best[ген]);
    for (const ключ of неГены) assert.equal(полный[ключ], ЭТАЛОН[ключ]);
    assert.deepEqual(дополнитьКандидатаПоЭталону({}), ЭТАЛОН);
    const сЛишним = дополнитьКандидатаПоЭталону({ весПехоты: 5, лишнийКлюч: 123 });
    assert.equal(Object.keys(сЛишним).length, 61);
    assert.equal(сЛишним.весПехоты, 5);
    assert.ok(!Object.prototype.hasOwnProperty.call(сЛишним, 'лишнийКлюч'));
    for (const ключ of Object.keys(сЛишним)) {
        if (ключ === 'весПехоты') continue;
        assert.equal(сЛишним[ключ], ЭТАЛОН[ключ]);
    }
});

test('все бенчмарки используют полный эталон, а кандидат дополняется из него', () => {
    for (const б of [БАЗА, ...БЕНЧМАРКИ]) {
        assert.equal(Object.keys(б.параметры).length, 61, `бенчмарк ${б.имя}`);
        for (const ключ of Object.keys(ЭТАЛОН)) {
            assert.ok(Object.prototype.hasOwnProperty.call(б.параметры, ключ));
        }
    }
    const best = JSON.parse(readFileSync(join(корень, 'scripts/ai/best-params.json'), 'utf8'));
    const задачи = построитьЗадачиОценки(best, {
        бенчмарки: [БАЗА],
        условия: [{ имя: 'равные', условия: { сложность: 'нормальный' } }],
        ограничения: [{ имя: 'нет', ограничение: null }],
        сиды: [101]
    });
    assert.equal(задачи.length, 2);
    for (const задача of задачи) {
        const п = задача.параметры;
        const кандидат = задача.мета.сторонаКандидата === 'gurun'
            ? п.параметрыГурундии : п.параметрыБурундии;
        const соперник = задача.мета.сторонаКандидата === 'gurun'
            ? п.параметрыБурундии : п.параметрыГурундии;
        assert.equal(Object.keys(кандидат).length, 61);
        assert.equal(Object.keys(соперник).length, 61);
        for (const ключ of Object.keys(ЭТАЛОН)) {
            assert.ok(Object.prototype.hasOwnProperty.call(кандидат, ключ));
            assert.equal(соперник[ключ], ЭТАЛОН[ключ]);
        }
        assert.equal(кандидат.весПехоты, best.весПехоты);
        assert.equal(кандидат.радиусПомощи, ЭТАЛОН.радиусПомощи);
    }
});

test('условия бенчмарков переработаны под честные профили сложности', () => {
    const имена = УСЛОВИЯ.map(у => у.имя);
    assert.ok(имена.includes('сложный_профиль'));
    assert.ok(имена.includes('легкий_профиль'));
    assert.ok(!имена.includes('сложный_мир'));
    assert.ok(!имена.includes('легкий_мир'));
    for (const условие of УСЛОВИЯ) {
        const у = условие.условия || {};
        const текст = JSON.stringify(у);
        for (const запрещённое of ['МОДИФИКАТОР', 'БОНУС_ОЧКОВ', 'АГРЕССИВНОСТЬ_ИИ']) {
            assert.ok(!текст.includes(запрещённое));
        }
        if (у.сложность !== undefined) {
            if (typeof у.сложность === 'string') {
                assert.ok(УРОВНИ_СЛОЖНОСТИ.includes(у.сложность));
            } else {
                const значения = Object.values(у.сложность);
                assert.ok(значения.every(з => УРОВНИ_СЛОЖНОСТИ.includes(з)));
                assert.equal(new Set(значения).size, 1, 'сложность в условии должна быть одинаковой для сторон');
            }
        }
        if (условие.имя === 'асимметрия') continue;
        if (у.очки !== undefined) assert.equal(typeof у.очки, 'number');
        if (у.состав !== undefined) assert.ok(Array.isArray(у.состав));
    }
    assert.equal(УСЛОВИЯ.find(у => у.имя === 'сложный_профиль').условия.сложность, 'сложный');
    assert.equal(УСЛОВИЯ.find(у => у.имя === 'легкий_профиль').условия.сложность, 'легкий');
});
