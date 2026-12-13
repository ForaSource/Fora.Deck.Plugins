const palette = {
    background: "#0b1120",
    surface: "#142238",
    text: "#e2f1ff",
    accent: "#80d7ff",
    accentText: "#07192b",
    selectionMarker: "#214568",
    favorite: "#ffcb72"
};

function layer(background, surface) {
    return {palette: Object.assign({}, palette, {background, surface})};
}

foradeck.ui.themes.publish({
    palette,
    icons: {
        color: "#a5bdd7",
        selectedColor: palette.accentText,
        colors: {library: palette.accent, favorite: palette.favorite, plugin: "#54bfff"}
    },
    branding: {
        mark: "fora-deck",
        color: "#54bfff",
        wordmarkDotColor: palette.accent,
        wordmarkTextColor: palette.text
    },
    surfaces: {
        main: {},
        popups: layer("#101c31", "#192c45"),
        menus: layer("#101c31", "#1b304a"),
        tooltips: layer("#203654", "#203654")
    }
}).catch(error => foradeck.ui.panels.publish({
    title: "Midnight Ice",
    elements: [{type: "label", text: "Theme error / Ошибка темы: " + error.code}]
}));
