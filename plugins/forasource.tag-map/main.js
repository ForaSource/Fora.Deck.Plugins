function assignments(app) {
    if (!Array.isArray(app.tags)) throw {code: "permission_denied"};
    return {name: app.name, tags: app.tags};
}

const sources = [
    {api: foradeck.catalog.tags, read: tag => tag.name},
    {api: foradeck.catalog.applications, read: assignments}
];
let view = "usage";
let usage, unused, untagged;

function prepare() {
    const counts = new Map();
    sources[0].data.forEach(name => counts.set(name.toLowerCase(), {name, count: 0}));
    untagged = [];
    sources[1].data.forEach(app => {
        if (!app.tags.length) untagged.push(app.name);
        const seen = new Set();
        app.tags.forEach(name => {
            const key = name.toLowerCase();
            if (seen.has(key)) return;
            seen.add(key);
            if (!counts.has(key)) counts.set(key, {name, count: 0});
            counts.get(key).count++;
        });
    });
    const tags = Array.from(counts.values()).sort((a, b) => b.count - a.count);
    usage = tags.map(tag => tag.count + "  ·  " + tag.name);
    unused = tags.filter(tag => !tag.count).map(tag => tag.name);
}

function show() {
    const lists = {usage, unused, untagged};
    const titles = {usage: t("Tags", "Теги"), unused: t("Unused", "Без приложений"), untagged: t("Untagged apps", "Без тегов")};
    Object.keys(lists).forEach(id => {
        const text = titles[id] + " (" + lists[id].length + ")";
        if (id === view) label(text);
        else button(id, text);
    });
    rows(lists[view], t("No entries.", "Список пуст."));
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
        label(t("Allow Applications — Read and Read sensitive data. Tags — Read.", "Разрешите чтение тегов, приложений и дополнительных полей приложений."));
    } else {
        label(t("Could not load data. Refresh to retry. ", "Не удалось загрузить данные. Обновите для повтора. ") + state);
    }
    button("refresh", t("Refresh", "Обновить"));
    button("language", russian ? "EN" : "RU");
    return panels.publish({title: t("Tag Map", "Карта тегов"), elements});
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
    const options = {limit: 25};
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
    return load(5);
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
        else if (id === "more" && state === "more") return load(5);
        else if (state === "ready") {
            if (id === "prev" && page > 0) page--;
            if (id === "next") page++;
            if (["usage", "unused", "untagged"].indexOf(id) >= 0) { view = id; page = 0; }
        }
        return render();
    });
});

sources.forEach(s => s.api.onChanged(() => {
    if (busy) stale = true;
    else run(refresh);
}));
run(refresh);
