// .apicheck - owner command: tests every AI provider the bot uses and shows which ones work right now.
const { loft } = require('../xmd/commandHandler');
const { probeAll, status } = require('../xmd/lib/apiPool');

loft({
  pattern: 'apicheck',
  aliases: ['apistatus', 'apitest'],
  category: 'Owner',
  description: 'Test the AI providers (owner only)'
}, async (from, client, conText) => {
  const { reply, react, isSuperUser } = conText;
  if (!isSuperUser) return reply('❌ Owner only command');

  await react('⏳');
  try {
    const results = await probeAll();
    const ok = results.filter(r => r.ok);
    const bad = results.filter(r => !r.ok);

    const lines = [
      `🧪 *AI PROVIDERS*  (${ok.length}/${results.length} working)`,
      '',
      ...ok.sort((a, b) => a.ms - b.ms).map(r => `✅ ${r.name} — ${r.ms}ms`),
      ...bad.map(r => `❌ ${r.name} — ${String(r.error).slice(0, 40)}`),
      '',
      ok.length
        ? '_The bot now tries the working ones first and skips the dead ones automatically._'
        : '_No AI provider answered. Check the server internet connection (hosting firewall / DNS)._',
      '',
      '💡 For ALL other APIs run on the server:  `node tools/check-apis.js`'
    ];
    await reply(lines.join('\n'));
    await react(ok.length ? '✅' : '❌');
  } catch (e) {
    await react('❌');
    await reply('❌ apicheck failed: ' + (e.message || e));
  }
});
