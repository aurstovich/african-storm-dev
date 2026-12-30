/* ================================================================
   Замер производительности профилей сложности (1A2).
   Запуск:
     node scripts/ai/profile-benchmark.mjs scripts/ai/baselines/1a2-profiles.json
   ================================================================ */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { провестиМатч } from './simulator.mjs';

const выход = resolve(process.argv[2] || 'scripts/ai/baselines/1a2-profiles.json');
const сиды = [101, 202];
const уровни = ['легкий', 'нормальный', 'сложный'];
const конфигурация = {
    методика: '1a2-profiles-v1',
    сиды,
    длительностьСек: 180,
    шагКадров: 3,
    стороны: ['gurun', 'burun']
};

const итоги = {};
for (const уровень of уровни) {
    const матчи = [];
    let всего = 0;
    for (const seed of сиды) {
        const t0 = performance.now();
        const r = провестиМатч({
            seed,
            максСекунд: конфигурация.длительностьСек,
            шагКадров: конфигурация.шагКадров,
            условия: { сложность: уровень }
        });
        const мс = Math.round(performance.now() - t0);
        всего += мс;
        матчи.push({
            seed,
            победитель: r.победитель,
            секунд: r.секунд,
            тиковИИ: {
                gurun: r.параметрыИИ.gurun.тик,
                burun: r.параметрыИИ.burun.тик
            },
            времяРасчётаМс: мс
        });
    }
    итоги[уровень] = {
        всего,
        среднеМс: Math.round(всего / матчи.length),
        матчи
    };
}

const результат = {
    этап: '1A2',
    методика: конфигурация.методика,
    времяСоздания: new Date().toISOString(),
    конфигурация,
    итоги
};
mkdirSync(dirname(выход), { recursive: true });
writeFileSync(выход, JSON.stringify(результат, null, 2) + '\n', 'utf8');
for (const уровень of уровни) {
    const и = итоги[уровень];
    console.log(`${уровень}: всего ${и.всего} мс, средне ${и.среднеМс} мс, ` +
        `тиков ${и.матчи.map(м => м.тиковИИ.gurun).join('/')}`);
}
console.log(`Сохранено: ${выход}`);
