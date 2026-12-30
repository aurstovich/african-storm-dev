/* ================================================================
   ЭТАП 2A-B — строгая нормализация сериализуемого плана смены стиля
   и флагов эксперимента. Только plain-объекты/массивы/примитивы,
   никаких функций/callback/getter'ов/неизвестных полей.
   ================================================================ */

function проверитьПлоскийОбъект(v, путь) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) {
        throw new Error(`${путь} должен быть обычным объектом`);
    }
    const прототип = Object.getPrototypeOf(v);
    if (прототип !== Object.prototype && прототип !== null) {
        throw new Error(`${путь} должен быть обычным объектом`);
    }
    if (Object.getOwnPropertySymbols(v).length) {
        throw new Error(`${путь} не должен содержать symbol-поля`);
    }
    for (const ключ of Object.getOwnPropertyNames(v)) {
        const дескриптор = Object.getOwnPropertyDescriptor(v, ключ);
        if (!дескриптор) throw new Error(`${путь}.${ключ}: недоступное поле`);
        if (дескриптор.get || дескриптор.set) {
            throw new Error(`${путь}.${ключ}: getter/setter недопустимы`);
        }
        if (typeof дескриптор.value === 'function') {
            throw new Error(`${путь}.${ключ}: функции/callback недопустимы`);
        }
    }
}

function дескрипторДанных(дескриптор) {
    return Boolean(дескриптор)
        && !('get' in дескриптор)
        && !('set' in дескриптор)
        && 'value' in дескриптор;
}

function индексМассива(ключ) {
    if (typeof ключ !== 'string' || !/^(?:0|[1-9]\d*)$/.test(ключ)) {
        return null;
    }
    if (ключ.length > 10) return null;
    const индекс = Number(ключ);
    if (!Number.isInteger(индекс) || индекс < 0 || индекс > 4294967294) {
        return null;
    }
    return String(индекс) === ключ ? индекс : null;
}

export function нормализоватьФлагиЭксперимента2A(сырые, команды = []) {
    if (сырые === null || сырые === undefined) return null;
    проверитьПлоскийОбъект(сырые, 'флагиТактики');
    const допустимые = Array.isArray(команды) ? команды : [];
    const результат = {};
    for (const ключ of Object.getOwnPropertyNames(сырые)) {
        if (!допустимые.includes(ключ)) {
            throw new Error(`флагиТактики: неизвестная команда ${ключ}`);
        }
        const значение = Object.getOwnPropertyDescriptor(сырые, ключ).value;
        if (typeof значение !== 'boolean') {
            throw new Error(`флагиТактики.${ключ}: ожидается boolean`);
        }
        результат[ключ] = значение;
    }
    return результат;
}

export function нормализоватьПланСменыСтиля(сырой, {
    активныеКоманды = [],
    допустимыеПараметры = null
} = {}) {
    if (сырой === null || сырой === undefined) return [];
    if (!Array.isArray(сырой)) {
        throw new Error('планСменыСтиля должен быть массивом');
    }
    // Собственные свойства массива проверяются через дескрипторы до чтения
    // записей: getter/setter индекса не должен выполниться при отклонении.
    // Для обычных массивов это гарантируется; произвольный Proxy может
    // выполнить код уже в ловушках ownKeys/getOwnPropertyDescriptor — это
    // ограничение JavaScript, а не обходимая проверка.
    const дескрипторДлины = Object.getOwnPropertyDescriptor(сырой, 'length');
    if (!дескрипторДанных(дескрипторДлины)) {
        throw new Error('планСменыСтиля: недопустимый дескриптор length');
    }
    const длина = дескрипторДлины.value;
    if (!Number.isInteger(длина) || длина < 0 || длина > 4294967295) {
        throw new Error('планСменыСтиля: некорректная длина массива');
    }
    const дескрипторыПоИндексу = new Map();
    for (const ключ of Reflect.ownKeys(сырой)) {
        if (typeof ключ === 'symbol') {
            throw new Error('планСменыСтиля: symbol-поля недопустимы');
        }
        if (ключ === 'length') continue;
        const индекс = индексМассива(ключ);
        if (индекс === null) {
            throw new Error(`планСменыСтиля: дополнительное собственное свойство ${ключ}`);
        }
        if (индекс >= длина) {
            throw new Error(`планСменыСтиля: индекс ${ключ} вне диапазона length`);
        }
        const дескриптор = Object.getOwnPropertyDescriptor(сырой, ключ);
        if (!дескриптор) {
            throw new Error(`планСменыСтиля[${ключ}]: недоступное поле`);
        }
        if (!дескрипторДанных(дескриптор)) {
            throw new Error(`планСменыСтиля[${ключ}]: getter/setter недопустимы`);
        }
        дескрипторыПоИндексу.set(индекс, дескриптор);
    }
    if (дескрипторыПоИндексу.size !== длина) {
        throw new Error('планСменыСтиля: разреженный массив недопустим');
    }
    const активные = Array.isArray(активныеКоманды) ? активныеКоманды : [];
    const допустимые = Array.isArray(допустимыеПараметры)
        ? new Set(допустимыеПараметры)
        : null;
    const записи = [];
    for (let и = 0; и < длина; и++) {
        const запись = дескрипторыПоИндексу.get(и).value;
        const путь = `планСменыСтиля[${и}]`;
        проверитьПлоскийОбъект(запись, путь);
        const ключиЗаписи = Object.getOwnPropertyNames(запись);
        for (const ключ of ключиЗаписи) {
            if (!['кадр', 'команда', 'параметры'].includes(ключ)) {
                throw new Error(`${путь}: лишнее поле ${ключ}`);
            }
        }
        for (const обязательный of ['кадр', 'команда', 'параметры']) {
            if (!Object.prototype.hasOwnProperty.call(запись, обязательный)) {
                throw new Error(`${путь}: отсутствует поле ${обязательный}`);
            }
        }
        const кадр = Object.getOwnPropertyDescriptor(запись, 'кадр').value;
        if (typeof кадр !== 'number' || !Number.isFinite(кадр) || кадр < 0) {
            throw new Error(`${путь}.кадр должен быть конечным >= 0`);
        }
        const команда = Object.getOwnPropertyDescriptor(запись, 'команда').value;
        if (typeof команда !== 'string' || !активные.includes(команда)) {
            throw new Error(`${путь}.команда должна быть активной командой`);
        }
        const параметрыВход = Object.getOwnPropertyDescriptor(запись, 'параметры').value;
        проверитьПлоскийОбъект(параметрыВход, `${путь}.параметры`);
        const ключиПараметров = Object.getOwnPropertyNames(параметрыВход);
        if (!ключиПараметров.length) {
            throw new Error(`${путь}.параметры пусты`);
        }
        const параметры = {};
        for (const ключ of ключиПараметров) {
            if (допустимые && !допустимые.has(ключ)) {
                throw new Error(`${путь}.параметры: неизвестный параметр ${ключ}`);
            }
            const значение = Object.getOwnPropertyDescriptor(параметрыВход, ключ).value;
            if (typeof значение !== 'number' || !Number.isFinite(значение)) {
                throw new Error(
                    `${путь}.параметры.${ключ} должен быть конечным числом`
                );
            }
            параметры[ключ] = значение;
        }
        // Сериализуемость через structured clone (как pool/postMessage).
        if (typeof structuredClone === 'function') {
            structuredClone({ кадр, команда, параметры });
        }
        записи.push({ кадр, команда, параметры, _индекс: и });
    }
    записи.sort((а, б) => (а.кадр - б.кадр) || (а._индекс - б._индекс));
    return записи.map(з => ({ кадр: з.кадр, команда: з.команда, параметры: з.параметры }));
}
