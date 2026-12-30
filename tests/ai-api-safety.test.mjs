import test from 'node:test';
import assert from 'node:assert/strict';

import {
    выполнитьСГПСЧ, сброситьМир, ai
} from './helpers/game-scene.mjs';
import { ВСЕ_КОМАНДЫ, этоКоманда } from '../source/js/factions.js';

const КОМАНДЫ = ['gurun', 'burun', 'tanzania', 'zambia'];
const ОПАСНЫЕ = [
    '__proto__', 'constructor', 'toString', 'prototype',
    'hasOwnProperty', 'valueOf', 'mars', '',
    0, 123, true, Symbol('x'), {}, []
];

function снимокСостояний() {
    const снимок = {};
    for (const команда of КОМАНДЫ) {
        снимок[команда] = JSON.parse(JSON.stringify(ai.получитьСостояниеИИ(команда)));
    }
    return снимок;
}

function снимокЗащищённыхОбъектов() {
    return {
        ключиПрототипа: Reflect.ownKeys(Object.prototype).map(String).sort(),
        ключиObject: Reflect.ownKeys(Object).map(String).sort(),
        ключиToString: Reflect.ownKeys(Object.prototype.toString).map(String).sort(),
        ограничениеПрототипа: Object.prototype.ограничение,
        активенПрототипа: Object.prototype.активен,
        toStringОграничение: Object.prototype.toString.ограничение,
        objectОграничение: Object.ограничение,
        constructorПрототипа: Object.prototype.constructor
    };
}

test('2A-B.2: публичные API AI работают с допустимыми командами и сохраняют контракты null/undefined', () => {
    выполнитьСГПСЧ(2210, () => {
        сброситьМир({ режим: 'симуляция4', карта: 'четыре', очки: 20 });
        try {
            assert.deepEqual(ВСЕ_КОМАНДЫ, КОМАНДЫ);
            for (const команда of КОМАНДЫ) {
                assert.equal(этоКоманда(команда), true);

                assert.equal(ai.установитьИспользованиеМоделиВТактике(true, команда), true);
                assert.equal(ai.получитьИспользованиеМоделиВТактике(команда), true);
                ai.сброситьИспользованиеМоделиВТактике(команда);
                assert.equal(ai.получитьИспользованиеМоделиВТактике(команда), false);

                ai.установитьОграничениеИИ(команда, { тип: 'лимит', срокСек: 60 });
                const состояние = ai.получитьСостояниеИИ(команда);
                assert.ok(состояние && typeof состояние === 'object');
                assert.equal(состояние.активен, true);
                assert.ok(ai.получитьМодельПротивника(команда));
                const противник = команда === 'burun' ? 'gurun' : 'burun';
                assert.ok(ai.получитьОценкуПротивника(команда, противник));
                const диагностика = ai.получитьДиагностикуТактикиПротивника(команда);
                assert.ok(диагностика && typeof диагностика === 'object');
                assert.equal(диагностика.команда, команда);

                ai.установитьАктивностьИИ(команда, false);
                assert.equal(ai.получитьСостояниеИИ(команда).активен, false);
                ai.установитьАктивностьИИ(команда, true);
                assert.equal(ai.получитьСостояниеИИ(команда).активен, true);
            }

            // Отсутствующая команда у флагов 2A по-прежнему означает «все команды».
            ai.установитьИспользованиеМоделиВТактике(true);
            assert.deepEqual(ai.получитьИспользованиеМоделиВТактике(), {
                gurun: true, burun: true, tanzania: true, zambia: true
            });
            ai.сброситьИспользованиеМоделиВТактике();
            assert.deepEqual(ai.получитьИспользованиеМоделиВТактике(null), {
                gurun: false, burun: false, tanzania: false, zambia: false
            });
            assert.equal(ai.установитьИспользованиеМоделиВТактике(true, null), true);
            assert.equal(ai.получитьИспользованиеМоделиВТактике('gurun'), true);
            ai.сброситьИспользованиеМоделиВТактике(undefined);
            assert.equal(ai.получитьИспользованиеМоделиВТактике('gurun'), false);

            // Для остальных API null/undefined — некорректная команда (без побочных эффектов).
            for (const отсутствующая of [null, undefined]) {
                assert.equal(ai.получитьМодельПротивника(отсутствующая), null);
                assert.equal(ai.получитьОценкуПротивника(отсутствующая, 'burun'), null);
                assert.equal(ai.получитьСостояниеИИ(отсутствующая), null);
                assert.equal(ai.получитьДиагностикуТактикиПротивника(отсутствующая), null);
                assert.equal(ai.отметитьВыбытиеКоманды(отсутствующая), false);
                ai.установитьАктивностьИИ(отсутствующая, false);
                ai.установитьОграничениеИИ(отсутствующая, { test: 1 });
            }
            assert.ok(ai.получитьСостояниеИИ('gurun').активен);

            const неудачноеВыбытие = ai.отметитьВыбытиеКоманды('tanzania');
            assert.equal(typeof неудачноеВыбытие, 'boolean');
        } finally {
            ai.сброситьИспользованиеМоделиВТактике();
        }
    });
});

test('2A-B.2: опасные ключи и неизвестные команды не загрязняют Object.prototype и состояния', () => {
    выполнитьСГПСЧ(2211, () => {
        сброситьМир({ режим: 'симуляция4', карта: 'четыре', очки: 20 });
        try {
            ai.сброситьИспользованиеМоделиВТактике();
            ai.установитьИспользованиеМоделиВТактике(true, 'gurun');

            const защищённыеДо = снимокЗащищённыхОбъектов();
            const состоянияДо = снимокСостояний();

            for (const плохая of ОПАСНЫЕ) {
                assert.equal(этоКоманда(плохая), false);
                assert.equal(ai.установитьИспользованиеМоделиВТактике(true, плохая), false);
                assert.equal(ai.получитьИспользованиеМоделиВТактике(плохая), false);
                ai.сброситьИспользованиеМоделиВТактике(плохая);

                ai.установитьАктивностьИИ(плохая, false);
                ai.установитьАктивностьИИ(плохая, true);
                assert.equal(ai.получитьМодельПротивника(плохая), null);
                assert.equal(ai.получитьОценкуПротивника(плохая, 'burun'), null);
                assert.equal(ai.получитьСостояниеИИ(плохая), null);
                assert.equal(ai.получитьДиагностикуТактикиПротивника(плохая), null);
                assert.equal(ai.отметитьВыбытиеКоманды(плохая), false);
                ai.установитьОграничениеИИ(плохая, { test: 1 });
            }

            // Некорректный порядок обновления не создаёт и не меняет состояния.
            ai.обновитьИИ(120, ['__proto__', 'constructor', 'toString', 'prototype', 'mars']);

            assert.deepEqual(снимокЗащищённыхОбъектов(), защищённыеДо);
            assert.equal(Object.prototype.hasOwnProperty.call(Object.prototype, 'ограничение'), false);
            assert.equal(Object.prototype.hasOwnProperty.call(Object.prototype, 'активен'), false);
            assert.equal(({}).ограничение, undefined);
            assert.equal(({}).активен, undefined);
            assert.deepEqual(снимокСостояний(), состоянияДо);
            assert.equal(ai.получитьИспользованиеМоделиВТактике('gurun'), true,
                'неудачные вызовы не сбрасывают флаг другой команды');
            for (const команда of ['burun', 'tanzania', 'zambia']) {
                assert.equal(ai.получитьИспользованиеМоделиВТактике(команда), false);
            }

            // Ростер с опасными ключами не добавляет их и не ломает валидные команды.
            ai.установитьРостерМатча(['gurun', '__proto__', 'burun', 'constructor']);
            assert.deepEqual(снимокЗащищённыхОбъектов(), защищённыеДо);
            assert.ok(ai.получитьСостояниеИИ('gurun'));
            assert.ok(ai.получитьСостояниеИИ('burun'));
            assert.equal(ai.получитьСостояниеИИ('__proto__'), null);
            assert.equal(ai.получитьМодельПротивника('constructor'), null);
            assert.equal(ai.получитьИспользованиеМоделиВТактике('gurun'), false,
                'смена ростера штатно сбрасывает флаги 2A');
        } finally {
            ai.сброситьИспользованиеМоделиВТактике();
        }
    });
});
