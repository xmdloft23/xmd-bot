/*Must Run*/

let commands = [];

const tabCmds = [];

const evt = {
    events: {},
    on(event, callback) {
        if (!this.events[event]) {
            this.events[event] = [];
        }
        this.events[event].push(callback);
    },
    emit(event, data) {
        if (this.events[event]) {
            this.events[event].forEach((callback) => callback(data));
        }
    },
};


const randomEmojis = [
    "😊", "😎", "🔥", "⭐", "💫", "✨", "🌟", "💥", "🚀", "🎯",
    "💯", "❤️", "💕", "💖", "💝", "🎉", "🎊", "🏆", "👑", "💎",
    "📌", "📍", "🛎️", "🔔", "🎵", "🎶", "📢", "🔊", "👀", "👁️",
    "🧠", "💡", "🔋", "🔌", "💻", "📱", "⌚", "📷", "🎥", "📹",
    "☀️", "🌙", "⭐", "🌟", "🌈", "☁️", "⚡", "🔥", "💧", "🌊",
    "🎮", "👾", "🕹️", "🎲", "♠️", "♥️", "♦️", "♣️", "🃏", "🀄",
    "🏀", "⚽", "🎾", "🏐", "🎱", "⚾", "🏈", "🎯", "🏹", "⛳",
    "🚗", "🚓", "🚕", "🚙", "🚌", "🚎", "🏎️", "🚀", "✈️", "🛩️",
    "🍎", "🍌", "🍇", "🍓", "🍈", "🍒", "🍑", "🍍", "🥭", "🍉",
    "🍕", "🍔", "🍟", "🌭", "🍿", "🧁", "🎂", "🍰", "🍦", "🍩"
];


function getRandomEmoji() {
    return randomEmojis[Math.floor(Math.random() * randomEmojis.length)];
}


function loft(obj, functions) {
    let infoComs = obj;

    if (!obj.category) infoComs.category = "General";
    if (!obj.react) infoComs.react = getRandomEmoji();
    if (!obj.dontAddCommandList) infoComs.dontAddCommandList = false;

    infoComs.function = functions;

    // Robust filename extraction — never throw (was breaking all command registration)
    try {
        const stack = new Error().stack || '';
        const lines = stack.split('\n');
        let filePath = 'unknown';
        for (let i = 2; i < Math.min(lines.length, 8); i++) {
            const line = lines[i] || '';
            let m = line.match(/\(([^)]+\.js):\d+:\d+\)/);
            if (!m) m = line.match(/at\s+([^(\s]+\.js):\d+:\d+/);
            if (m && m[1] && !m[1].includes('commandHandler')) {
                filePath = m[1];
                break;
            }
        }
        infoComs.filename = filePath;
    } catch (_) {
        infoComs.filename = 'unknown';
    }

    // Normalize so matching always works
    if (infoComs.pattern) {
        infoComs.pattern = String(infoComs.pattern).toLowerCase().trim();
    }
    if (Array.isArray(infoComs.aliases)) {
        infoComs.aliases = infoComs.aliases.map(a => String(a).toLowerCase().trim());
    }

    commands.push(infoComs);
    return infoComs;
}

module.exports = { loft, commands, evt, getRandomEmoji };

evt.commands = commands;
