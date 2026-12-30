/* ================================================================
   Воспроизводимый baseline headless-матчей (для сравнения этапов).
   Запуск:
     node scripts/ai/baseline.mjs scripts/ai/baselines/1a1-before.json
   ================================================================ */
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { провестиМатч } from './simulator.mjs';

const выход = resolve(process.argv[2] || 'scripts/ai/baselines/1a1-before.json');
const сиды = [101, 202, 303, 404];
const параметрыЗамера = { шагКадров: 3, максСекунд: 300 };
let commit = 'unknown';
try {
    commit = execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim();
} catch (e) {}

const началоВсего = performance.now();
const матчи = [];
for (const seed of сиды) {
    const t0 = performance.now();
    const r = провестиМатч({ seed, ...параметрыЗамера });
    матчи.push({
        seed,
        победитель: r.победитель,
        завершён: r.завершён,
        секунд: r.секунд,
        потери: r.потери,
        здания: r.здания,
        отряды: r.отряды,
        статистикаИИ: {
            gurun: r.параметрыИИ.gurun?.статистика,
            burun: r.параметрыИИ.burun?.статистика
        },
        времяРасчётаМс: Math.round(performance.now() - t0)
    });
}
const итог = {
    этап: '1A1-baseline',
    commit,
    node: process.version,
    времяСоздания: new Date().toISOString(),
    параметрыЗамера,
    матчи,
    общееВремяМс: Math.round(performance.now() - началоВсего)
};
mkdirSync(dirname(выход), { recursive: true });
writeFileSync(выход, JSON.stringify(итог, null, 2) + '\n', 'utf8');
console.log(`Baseline сохранён: ${выход}`);
for (const м of матчи) {
    console.log(`  seed ${м.seed}: ${м.победитель}, ${м.секунд}с, потери ${м.потери.gurun}/${м.потери.burun}, ${м.времяРасчётаМс} мс`);
}
console.log(`Всего: ${итог.общееВремяМс} мс`);
