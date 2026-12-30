/* ================================================================
   Воспроизводимый baseline этапа 1A2.
   Запуск:
     node scripts/ai/baseline-1a2.mjs scripts/ai/baselines/1a2-before.json
   ================================================================ */
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { провестиМатч } from './simulator.mjs';

// Замороженный снимок 61 параметра ИИ на момент 1A2: будущие изменения
// ai-config.js не должны менять воспроизводимость baseline.
const файлПараметров = new URL('./baselines/1a2-default-params.json', import.meta.url);
const параметрыПоУмолчанию = JSON.parse(readFileSync(файлПараметров, 'utf8'));

const выход = resolve(process.argv[2] || 'scripts/ai/baselines/1a2-before.json');
const сиды = [101, 202, 303, 404];
const конфигурация = {
    методика: '1a2-v1',
    сиды,
    числоМатчей: сиды.length,
    длительностьСек: 300,
    шагКадров: 3,
    стороны: ['gurun', 'burun'],
    сложность: { gurun: 'нормальный', burun: 'нормальный' },
    условия: { сложность: { gurun: 'нормальный', burun: 'нормальный' } },
    ограничение: null,
    параметрыПоУмолчанию
};

let commit = 'unknown';
try {
    commit = execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim();
} catch (e) {}

const началоВсего = performance.now();
const матчи = [];
for (const seed of сиды) {
    const t0 = performance.now();
    const r = провестиМатч({
        seed,
        параметрыГурундии: параметрыПоУмолчанию,
        параметрыБурундии: параметрыПоУмолчанию,
        условия: конфигурация.условия,
        ограничение: конфигурация.ограничение,
        максСекунд: конфигурация.длительностьСек,
        шагКадров: конфигурация.шагКадров
    });
    матчи.push({
        seed,
        победитель: r.победитель,
        завершён: r.завершён,
        секунд: r.секунд,
        потери: r.потери,
        здания: r.здания,
        отряды: r.отряды,
        очки: r.очки,
        статистикаИИ: {
            gurun: r.параметрыИИ.gurun?.статистика,
            burun: r.параметрыИИ.burun?.статистика
        },
        времяРасчётаМс: Math.round(performance.now() - t0)
    });
}

const итог = {
    этап: '1A2',
    методика: конфигурация.методика,
    commit,
    node: process.version,
    времяСоздания: new Date().toISOString(),
    конфигурация,
    матчи,
    общееВремяМс: Math.round(performance.now() - началоВсего)
};

mkdirSync(dirname(выход), { recursive: true });
writeFileSync(выход, JSON.stringify(итог, null, 2) + '\n', 'utf8');
console.log(`Baseline 1A2 сохранён: ${выход}`);
for (const м of матчи) {
    console.log(`  seed ${м.seed}: ${м.победитель}, ${м.секунд}с, ` +
        `потери ${м.потери.gurun}/${м.потери.burun}, ${м.времяРасчётаМс} мс`);
}
console.log(`Всего: ${итог.общееВремяМс} мс`);
