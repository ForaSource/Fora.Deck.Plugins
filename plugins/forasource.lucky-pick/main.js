const sources = [{api: foradeck.catalog.applications, read: app => app}];
let favorites = false;
let decks;

function deck(items) {
    return {items, remaining: items.slice(), last: null};
}

function prepare() {
    const apps = sources[0].data;
    decks = [deck(apps), deck(apps.filter(app => app.favorite))];
}

function draw() {
    const pool = decks[favorites ? 1 : 0];
    if (!pool.items.length) return;
    if (!pool.remaining.length) pool.remaining = pool.items.slice();
    const i = Math.floor(Math.random() * pool.remaining.length);
    pool.last = pool.remaining[i];
    pool.remaining[i] = pool.remaining[pool.remaining.length - 1];
    pool.remaining.pop();
}

function show() {
    const pool = decks[favorites ? 1 : 0];
    label(favorites ? t("Favorites", "Избранное") : t("Library", "Библиотека"));
    if (pool.last) label("#" + pool.last.id + "  " + pool.last.name);
    if (!pool.items.length) label(t("No applications here.", "Здесь нет приложений."));
    else {
        label(t("Remaining: ", "Осталось: ") + pool.remaining.length + " / " + pool.items.length);
        button("draw", pool.remaining.length ? t("Draw", "Выбрать") : t("New round", "Новый раунд"));
    }
    button("toggle", favorites ? t("Use library", "Из всей библиотеки") : t("Favorites only", "Только избранное"));
}

const panels = foradeck.ui.panels;
let russian = false;
let busy = false;
let stale = false;
let state = "loading";
let elements;
let source;
let cursor;
const t = (en, ru) => russian ? ru : en;

function label(value) {
    // Catalog strings can contain characters that the host rejects in panel text.
    let text = String(value).replace(/[\x00-\x1f\x7f-\x9f\u00ad\u0600-\u0605\u061c\u06dd\u070f\u0890-\u0891\u08e2\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff\ufff9-\ufffb]/g, " ").trim();
    if (text.length > 500) text = text.slice(0, 499).replace(/[\ud800-\udbff]$/, "") + "…";
    elements.push({type: "label", text: text || "—"});
}

function button(id, text) {
    elements.push({type: "button", id, text});
}


function render() {
    elements = [];
    if (state === "ready") show();
    else if (state === "more") {
        label(t("Records loaded: ", "Загружено записей: ") + sources.reduce((n, s) => n + s.data.length, 0));
        button("more", t("Continue loading", "Загрузить ещё"));
    } else if (state === "permission_denied") {
        label(t("Allow Applications — Read.", "Разрешите чтение приложений."));
    } else {
        label(t("Could not load data. Refresh to retry. ", "Не удалось загрузить данные. Обновите для повтора. ") + state);
    }
    button("refresh", t("Refresh", "Обновить"));
    button("language", russian ? "EN" : "RU");
    return panels.publish({title: t("Lucky Pick", "Случайный выбор"), elements});
}

// Bound the number of requests per interaction. Never report partial results as complete.
function load(remaining) {
    if (source === sources.length) {
        prepare();
        state = "ready";
        return render();
    }
    if (!remaining) {
        state = "more";
        return render();
    }
    const current = sources[source];
    const options = {limit: 100};
    if (cursor) options.cursor = cursor;
    return current.api.list(options).then(result => {
        current.data.push(...result.items.map(current.read));
        cursor = result.nextCursor;
        if (!cursor) source++;
        return load(remaining - 1);
    });
}

function refresh() {
    source = 0;
    cursor = null;
    sources.forEach(s => { s.data = []; });
    return load(10);
}

function run(action) {
    if (busy) return;
    busy = true;
    function finish() {
        busy = false;
        if (stale) {
            stale = false;
            run(refresh);
        }
    }
    action().catch(error => {
        state = error.code || "error";
        return render();
    }).then(finish, finish);
}

panels.onInteraction(event => {
    const id = event.id;
    run(() => {
        if (id === "language") russian = !russian;
        else if (id === "refresh") return refresh();
        else if (id === "more" && state === "more") return load(10);
        else if (state === "ready") {
            if (id === "toggle") favorites = !favorites;
            if (id === "draw") draw();
        }
        return render();
    });
});

sources.forEach(s => s.api.onChanged(() => {
    if (busy) stale = true;
    else run(refresh);
}));
run(refresh);
