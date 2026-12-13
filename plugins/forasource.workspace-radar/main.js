const sources = [{api: foradeck.workspaces, read: space => space}];
let emptyOnly = false;
let ranked, empty;

function prepare() {
    const spaces = sources[0].data.sort((a, b) => b.itemCount - a.itemCount);
    ranked = spaces.map(s => s.itemCount + "  ·  " + s.name);
    empty = spaces.filter(s => s.itemCount === 0).map(s => s.name);
}

function show() {
    label(t("Total: ", "Всего: ") + ranked.length + t("   Empty: ", "   Пустых: ") + empty.length);
    button("toggle", emptyOnly ? t("Show all", "Показать все") : t("Empty only", "Только пустые"));
    if (!emptyOnly) label(t("Items per workspace", "Элементов в рабочем пространстве"));
    rows(emptyOnly ? empty : ranked, t("No matching workspaces.", "Нет подходящих рабочих пространств."));
}

const panels = foradeck.ui.panels;
let russian = false;
let busy = false;
let stale = false;
let page = 0;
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

function rows(list, empty) {
    if (!list.length) return label(empty);
    const pages = Math.ceil(list.length / 8);
    page = Math.min(page, pages - 1);
    list.slice(page * 8, page * 8 + 8).forEach(label);
    if (pages > 1) label((page + 1) + " / " + pages);
    if (page > 0) button("prev", t("Previous", "Назад"));
    if (page + 1 < pages) button("next", t("Next", "Далее"));
}

function render() {
    elements = [];
    if (state === "ready") show();
    else if (state === "more") {
        label(t("Records loaded: ", "Загружено записей: ") + sources.reduce((n, s) => n + s.data.length, 0));
        button("more", t("Continue loading", "Загрузить ещё"));
    } else if (state === "permission_denied") {
        label(t("Allow Workspaces — Read.", "Разрешите чтение рабочих пространств."));
    } else {
        label(t("Could not load data. Refresh to retry. ", "Не удалось загрузить данные. Обновите для повтора. ") + state);
    }
    button("refresh", t("Refresh", "Обновить"));
    button("language", russian ? "EN" : "RU");
    return panels.publish({title: t("Workspace Radar", "Обзор рабочих пространств"), elements});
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
    source = page = 0;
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
            if (id === "prev" && page > 0) page--;
            if (id === "next") page++;
            if (id === "toggle") { emptyOnly = !emptyOnly; page = 0; }
        }
        return render();
    });
});

sources.forEach(s => s.api.onChanged(() => {
    if (busy) stale = true;
    else run(refresh);
}));
run(refresh);
