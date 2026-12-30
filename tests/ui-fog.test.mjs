import test from 'node:test';
import assert from 'node:assert/strict';

import {
    сброситьМир, выполнитьСГПСЧ, юниты, здания, fog, perception,
    ui, match, economy, garrison
} from './helpers/game-scene.mjs';

function создатьДокументЗаглушку() {
    const элементы = new Map();
    function получить(id) {
        if (!элементы.has(id)) {
            элементы.set(id, {
                id,
                textContent: '',
                innerHTML: '',
                style: {},
                dataset: {},
                classList: { toggle() {}, add() {}, remove() {} },
                querySelector() { return { innerHTML: '', textContent: '' }; }
            });
        }
        return элементы.get(id);
    }
    return {
        getElementById: получить,
        querySelectorAll: () => [],
        body: { classList: { toggle() {} } },
        _элементы: элементы
    };
}

function обновитьСнимокДля(команда) {
    perception.сброситьСнимкиКоманд();
    return perception.обновитьСнимокКоманды(команда, 0, юниты, здания);
}

test('HUD классики не показывает скрытые владения, потери и мораль противника', () => {
    выполнитьСГПСЧ(515, () => {
        сброситьМир({ режим: 'симуляция', карта: 'gurun', очки: 20 });
        match.установитьРежим('классика');
        garrison.обновитьВладельцевЗданий(здания);
        fog.обновитьТуман(юниты);
        const глобальноБурундия = здания.filter(з => з.владелец === 'burun').length;
        assert.ok(глобальноБурундия >= 1, 'спавнер Бурундии существует в мире');

        обновитьСнимокДля('gurun');
        const документ = создатьДокументЗаглушку();
        globalThis.document = документ;
        try {
            ui.подключитьИнтерфейс(
                юниты, economy.получитьОчки, economy.получитьСостояниеСпавна,
                economy.получитьПесочницу, economy.получитьДоход, economy.получитьСодержание, null
            );
            ui.обновитьИнтерфейс();
        } finally {
            delete globalThis.document;
        }

        const el = (id) => документ._элементы.get(id);
        assert.equal(el('val-burun').textContent, 0,
            'скрытые вражеские здания не должны отображаться в счётчике');
        assert.notEqual(el('val-burun').textContent, глобальноБурундия);
        assert.equal(el('loss-burun').textContent, '—');
        assert.equal(el('morale-burun-text').textContent, '—');
        assert.equal(el('morale-gurun-text').textContent.includes('%'), true);
        assert.ok(Number(el('val-gurun').textContent) >= 1);
    });
});

test('HUD симуляции: наблюдатель видит всё, управляющий игрок — только своё и известное', () => {
    выполнитьСГПСЧ(516, () => {
        сброситьМир({ режим: 'симуляция', карта: 'gurun', очки: 20 });
        garrison.обновитьВладельцевЗданий(здания);
        fog.обновитьТуман(юниты);
        const глобальноБурундия = здания.filter(з => з.владелец === 'burun').length;
        const документ = создатьДокументЗаглушку();
        globalThis.document = документ;
        try {
            ui.подключитьИнтерфейс(
                юниты, economy.получитьОчки, economy.получитьСостояниеСпавна,
                economy.получитьПесочницу, economy.получитьДоход, economy.получитьСодержание, null
            );

            // Наблюдатель (нет команды игрока) — полная сводка.
            ui.обновитьИнтерфейс();
            const el = (id) => документ._элементы.get(id);
            assert.equal(Number(el('sim-burun-buildings').textContent), глобальноБурундия);

            // Игрок берёт управление Гурундией — сводка по Бурундии маскируется.
            match.взятьУправление('gurun');
            обновитьСнимокДля('gurun');
            ui.обновитьИнтерфейс();
            assert.equal(el('sim-burun-points').textContent, '—');
            assert.equal(el('sim-burun-income').textContent, '—');
            assert.equal(el('sim-burun-upkeep').textContent, '—');
            assert.equal(el('sim-burun-losses').textContent, '—');
            assert.equal(el('sim-burun-morale-text').textContent, '—');
            assert.equal(Number(el('sim-burun-buildings').textContent), 0);
            assert.ok(el('sim-gurun-points').textContent !== '—');
            assert.ok(Number(el('sim-gurun-buildings').textContent) >= 1);
        } finally {
            delete globalThis.document;
        }
    });
});
