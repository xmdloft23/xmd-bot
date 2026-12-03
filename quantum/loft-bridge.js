// Loads the LOFT-XMD (aaa) style commands from /loft/commands into this bot.
// Each module exports { name, aliases, category, permissions, code(ctx) }.
const fs = require('fs');
const path = require('path');
const { loft, commands } = require('../xmd/commandHandler');

require('../loft/lib/config');
const { makeCtx } = require('../loft/lib/ctx');
const db = require('../loft/lib/db');

const ROOT = path.join(__dirname, '..', 'loft', 'commands');
// Ported commands that should replace an existing command of the same name.
const OVERRIDE = new Set(['ping']);

const taken = () => {
    const set = new Set();
    for (const c of commands) {
        if (c.pattern) set.add(String(c.pattern).toLowerCase());
        (c.aliases || []).forEach(a => set.add(String(a).toLowerCase()));
    }
    return set;
};

function files(dir) {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
        e.isDirectory() ? files(path.join(dir, e.name)) : e.name.endsWith('.js') ? [path.join(dir, e.name)] : []);
}

let loaded = 0;
let skipped = [];

try {
    for (const file of files(ROOT)) {
        let exported;
        try {
            exported = require(file);
        } catch (e) {
            console.error('[LOFT] failed to load ' + path.relative(ROOT, file) + ': ' + e.message);
            continue;
        }
        for (const mod of (Array.isArray(exported) ? exported : [exported])) {
        if (!mod?.name || typeof mod.code !== 'function') continue;

        const name = mod.name.toLowerCase();
        if (OVERRIDE.has(name)) {
            for (let i = commands.length - 1; i >= 0; i--) {
                const c = commands[i];
                if (String(c.pattern).toLowerCase() === name || (c.aliases || []).map(a => String(a).toLowerCase()).includes(name)) commands.splice(i, 1);
            }
        }

        const used = taken();
        if (used.has(name)) { skipped.push(name); continue; }
        const aliases = (Array.isArray(mod.aliases) ? mod.aliases : mod.aliases ? [mod.aliases] : [])
            .map(a => String(a).toLowerCase()).filter(a => !used.has(a));

        const perms = mod.permissions || {};

        loft({
            pattern: name,
            aliases,
            category: mod.category || 'general',
            description: mod.description || ''
        }, async (from, client, conText) => {
            const ctx = makeCtx({ from, client, conText, cmd: mod });
            const isOwner = ctx.sender.isOwner();
            const user = ctx.db.user;

            if (perms.owner && !isOwner) return ctx.reply(ctx.format.info(config.msg.owner));
            if (perms.group && !ctx.isGroup()) return ctx.reply(ctx.format.info(config.msg.group));
            if (perms.private && ctx.isGroup()) return ctx.reply(ctx.format.info(config.msg.private));
            if (perms.premium && !user?.premium && !isOwner) return ctx.reply(ctx.format.info(config.msg.premium));
            if (perms.admin && ctx.isGroup() && !conText.isAdmin && !isOwner) return ctx.reply(ctx.format.info(config.msg.admin));
            if (perms.coin && config.system.useCoin && !isOwner && !user?.premium) {
                if ((user?.coin || 0) < perms.coin) return ctx.reply(ctx.format.info(`${config.msg.coin} (needs ${perms.coin} coins, you have ${user?.coin || 0})`));
                user.coin -= perms.coin;
                user.save();
            }

            try {
                await mod.code(ctx);
            } catch (e) {
                console.error('[LOFT] ' + name + ' error:', e?.stack || e);
                const msg = e?.code === 'AIRICH_UNSUPPORTED'
                    ? 'This feature needs a WhatsApp library build that supports rich messages (AIRich). Please update Baileys.'
                    : config.msg.error;
                await ctx.reply(ctx.format.info(msg)).catch(() => {});
            }
        });
        loaded++;
        }
    }
    console.log('[LOFT] ported commands loaded: ' + loaded + (skipped.length ? ' (skipped existing: ' + skipped.join(', ') + ')' : ''));
} catch (e) {
    console.error('[LOFT] bridge error:', e.message);
}
