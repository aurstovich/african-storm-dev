/* Общий headless-стенд для интеграционных тестов (без DOM/Canvas). */
globalThis.window = globalThis;
globalThis.__ОТКЛЮЧИТЬ_ЭФФЕКТЫ = true;

export const config = await import('../../source/js/config.js');
export const world = await import('../../source/js/world.js');
export const fog = await import('../../source/js/fog.js');
export const effects = await import('../../source/js/effects.js');
export const units = await import('../../source/js/units.js');
export const garrison = await import('../../source/js/garrison.js');
export const economy = await import('../../source/js/economy.js');
export const ui = await import('../../source/js/ui.js');
export const ai = await import('../../source/js/ai.js');
export const aiConfig = await import('../../source/js/ai-config.js');
export const match = await import('../../source/js/match.js');
export const factions = await import('../../source/js/factions.js');
export const perception = await import('../../source/js/perception.js');
export const aiProfile = await import('../../source/js/ai-profile.js');

export const { НАСТРОЙКИ } = config;
export const { здания, полевые_тела, построитьГород } = world;
export const { юниты, Отряд } = units;
export const { эффекты } = effects;
export const { потери, учестьПотери } = ui;

const отложенныеВзрывы = [];

function добавитьОтложенныйВзрыв(отряд, точка, задержка) {
    отложенныеВзрывы.push({ отряд, точка, жизнь: задержка });
}

export function создатьОтряд(x, y, команда, тип) {
    const отряд = new Отряд(x, y, команда, тип);
    юниты.push(отряд);
    return отряд;
}

let модулиПодключены = false;
function подготовитьМодули() {
    if (модулиПодключены) return;
    units.подключитьЗависимости({
        учестьПотери,
        обновитьИнтерфейс: null,
        войтиВГарнизон: garrison.войтиВГарнизон,
        выйтиИзГарнизона: garrison.выйтиИзГарнизона,
        добавитьОтложенныйВзрыв
    });
    garrison.подключитьГарнизон(юниты, null);
    economy.подключитьЭкономику(юниты, null, создатьОтряд);
    ai.подключитьИИ(юниты, создатьОтряд, null);
    globalThis.__создатьОтрядДляСпавнера = (x, y, команда, тип) =>
        создатьОтряд(x, y, команда, тип);
    модулиПодключены = true;
}

export function создатьГПСЧ(seed) {
    let a = seed >>> 0;
    return function () {
        a |= 0;
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function выполнитьСГПСЧ(seed, fn) {
    const исходный = Math.random;
    Math.random = создатьГПСЧ(seed);
    try {
        return fn();
    } finally {
        Math.random = исходный;
    }
}

const СТАРТОВЫЕ_ТОЧКИ = {
    gurun: [[230, 820], [230, 890], [230, 960], [230, 1030], [245, 760], [250, 1110]],
    burun: [[1770, 820], [1770, 890], [1770, 960], [1770, 1030], [1755, 760], [1750, 1110]],
    tanzania: [[860, 250], [930, 250], [1000, 250], [1070, 250], [1140, 250], [1000, 300]],
    zambia: [[860, 1750], [930, 1750], [1000, 1750], [1070, 1750], [1140, 1750], [1000, 1700]]
};

/**
 * Сбрасывает мир и создаёт стартовые силы.
 * @param {{режим?: string, карта?: string, составы?: Record<string,string[]>, очки?: number}} опции
 */
export function сброситьМир({
    режим = 'симуляция',
    карта = 'gurun',
    составы = null,
    очки = 20
} = {}) {
    подготовитьМодули();
    perception.сброситьВосприятие();
    юниты.length = 0;
    здания.length = 0;
    полевые_тела.length = 0;
    эффекты.length = 0;
    отложенныеВзрывы.length = 0;

    for (const команда of factions.ВСЕ_КОМАНДЫ) {
        потери[команда] = 0;
        ai.установитьАктивностьИИ(команда, false);
    }
    match.установитьРежим(режим);
    match.сброситьСерия();
    match.сброситьВремяБоя();

    economy.установитьПесочницу(false);
    aiProfile.установитьСложность('нормальный');
    aiProfile.сброситьСложностьИИ();
    economy.сброситьЭкономику();
    aiConfig.сброситьПараметрыИИ();

    fog.установитьТуман(true);
    fog.сброситьТуман();

    построитьГород(карта);
    garrison.обновитьВладельцевЗданий(здания);

    const команды = match.получитьКоманды();
    const стандартный = ['infantry', 'infantry', 'infantry', 'infantry', 'sniper', 'rpg'];
    for (const команда of команды) {
        const типы = составы?.[команда] || стандартный;
        const точки = СТАРТОВЫЕ_ТОЧКИ[команда] || [];
        for (let и = 0; и < типы.length; и++) {
            const [x, y] = точки[и % точки.length];
            создатьОтряд(x, y, команда, типы[и]);
        }
    }

    for (const команда of команды) {
        const дельта = очки - economy.получитьОчки(команда);
        if (дельта) economy.добавитьОчки(команда, дельта);
    }

    ai.установитьРостерМатча(команды);
    ai.сброситьИИ();
    for (const команда of команды) {
        ai.установитьАктивностьИИ(команда, true);
    }
    fog.обновитьТуман(юниты);
    return команды;
}

export function шагЛогики(кадровПрошло = 1, { обновлятьИИ = true, обновлятьЭкономику = true } = {}) {
    for (const ю of юниты) ю.обновить(юниты, кадровПрошло);
    if (обновлятьИИ) ai.обновитьИИ(кадровПрошло);
    garrison.обновитьВладельцевЗданий(здания);
    fog.обновитьТуман(юниты);
    if (обновлятьЭкономику) economy.обновитьЭкономику(кадровПрошло, false);
    match.добавитьВремяБоя(кадровПрошло);

    for (let i = отложенныеВзрывы.length - 1; i >= 0; i--) {
        const э = отложенныеВзрывы[i];
        э.жизнь -= кадровПрошло;
        if (э.жизнь <= 0) {
            э.отряд.взорватьГранату(э.точка.x, э.точка.y, юниты);
            отложенныеВзрывы.splice(i, 1);
        }
    }
    if (эффекты.length) эффекты.length = 0;
}

export function сводкаПриказов(команда) {
    return юниты
        .filter(ю => ю.команда === команда)
        .map(ю => ({
            тип: ю.тип,
            жив: ю.жив,
            вГарнизоне: !!ю.вГарнизоне,
            цель: ю.цель ? { x: ю.цель.x, y: ю.цель.y } : null,
            цельАтаки: ю.цельАтаки ? true : false,
            приказВойтиВ: ю.приказВойтиВ
                ? { x: ю.приказВойтиВ.x, y: ю.приказВойтиВ.y, тип: ю.приказВойтиВ.тип }
                : null,
            разведчик: !!ю.ИИРазведчик
        }));
}

export function сводкаЭкономики(команда) {
    const типы = ['infantry', 'sniper', 'rpg', 'tank'];
    const спавн = {};
    for (const тип of типы) {
        const с = economy.получитьСостояниеСпавна(команда, тип);
        спавн[тип] = с ? { осталось: с.осталось, всего: с.всего } : null;
    }
    return { очки: economy.получитьОчки(команда), спавн };
}

export function снимокКоманды(команда, кадр) {
    const память = perception.создатьПамятьНаблюдения();
    return perception.собратьСнимокМира({
        команда, кадр, юниты, здания, память,
        параметры: { памятьВрагаКадров: 900, памятьЗданияКадров: 1800 }
    });
}
