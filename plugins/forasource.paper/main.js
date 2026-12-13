const palette = {
    background: "#faf7ef",
    surface: "#efece2",
    text: "#252d29",
    accent: "#176047",
    accentText: "#ffffff",
    selectionMarker: "#c3efcd",
    favorite: "#875707"
};

function layer(background, surface) {
    return {palette: Object.assign({}, palette, {background, surface})};
}

foradeck.ui.themes.publish({
    palette,
    icons: {
        color: "#52645a",
        selectedColor: palette.accentText,
        colors: {library: palette.accent, favorite: palette.favorite, plugin: "#20563e"}
    },
    branding: {
        mark: "fora-deck",
        color: "#20563e",
        wordmarkDotColor: palette.accent,
        wordmarkTextColor: palette.text
    },
    surfaces: {
        main: {},
        popups: layer("#fffdf7", "#f4f0e5"),
        menus: layer("#fffdf7", "#e7e3d6"),
        tooltips: layer("#e1e9df", "#e1e9df")
    }
}).catch(error => foradeck.ui.panels.publish({
    title: "Paper",
    elements: [{type: "label", text: "Theme error / Ошибка темы: " + error.code}]
}));
