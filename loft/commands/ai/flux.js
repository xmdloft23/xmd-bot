module.exports = {
    name: "flux",
    aliases: ["flx"],
    category: "ai",
    permissions: {
        coin: 10
    },
    code: async (ctx) => {
        const input = ctx.text || ctx.quoted?.body;
        if (!input)
            return await ctx.reply(
                `${ctx.format.generateInstruction(["send"], ["text"])}\n` +
                ctx.format.generateCmdExample(ctx.used, "anime girl with short blue hair")
            );
        try {
            const result = await ctx.api.media(ctx.api.P.text("/ai/aiappgen", input, { model: "flux" }));
            await ctx.reply({
                image: result,
                caption: `❖ ${ctx.format.bold("Prompt")}: ${input}`,
                buttons: [{
                    text: "Generate Again",
                    id: `${ctx.used.prefix + ctx.used.command} ${input}`
                }]
            });
        } catch (error) {
            await ctx.helper.handleError(ctx, error, true);
        }
    }
};