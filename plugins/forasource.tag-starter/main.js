const sources = [{api: foradeck.catalog.tags, read: tag => tag.name.toLowerCase()}];
const packs = [
    ["Code", "IDE", "Terminal", "Git", "Database", "Testing"],
    ["Games", "Launcher", "Multiplayer", "Singleplayer", "Mods", "Streaming"],
    ["Design", "Photo", "Video", "Audio", "Drawing", "3D"]
];
let selected = 0;
let existing;
let notice = null;

function prepare() {
    existing = new Set(sources[0].data);
}

function show() {
    const titles = [t("Development", "Разработка"), t("Gaming", "Игры"), t("Creative", "Творчество")];
    titles.forEach((title, i) => {
        if (selected === i) label(title);
        else button("pack" + i, title);
    });
    if (notice) {
        const prefix = notice.created ? t("Created: ", "Создан тег: ") : t("Cancelled: ", "Отменено: ");
        label(prefix + notice.name);
    }
    let missing = 0;
    packs[selected].forEach(name => {
        if (existing.has(name.toLowerCase())) return;
        missing++;
        button("add." + name, t("Propose ", "Предложить тег ") + name);
    });
    if (!missing) label(t("All tags in this pack exist.", "Все теги набора уже есть."));
}

function propose(name) {
    if (packs[selected].indexOf(name) < 0 || existing.has(name.toLowerCase())) return render();
    return sources[0].api.proposeCreate({name}).then(result => {
        notice = {name, created: result.status === "applied"};
        if (notice.created) existing.add(name.toLowerCase());
        return render();
    });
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
        label(t("Allow Tags — Read and Edit.", "Разрешите чтение и изменение тегов."));
    } else {
        label(t("Could not load data. Refresh to retry. ", "Не удалось загрузить данные. Обновите для повтора. ") + state);
    }
    button("refresh", t("Refresh", "Обновить"));
    button("language", russian ? "EN" : "RU");
    return panels.publish({title: t("Tag Starter", "Наборы тегов"), elements});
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
            if (/^pack[012]$/.test(id)) { selected = Number(id.slice(-1)); notice = null; }
            if (id.indexOf("add.") === 0) return propose(id.slice(4));
        }
        return render();
    });
});

sources.forEach(s => s.api.onChanged(() => {
    if (busy) stale = true;
    else run(refresh);
}));
run(refresh);
