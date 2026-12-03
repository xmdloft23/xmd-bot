module.exports = {
    name: "nanobanana",
    aliases: ["nb", "nanob"],
    category: "ai",
    permissions: {
        premium: true
    },
    code: async (ctx) => {
        const input = ctx.text;
        if (!input)
            return await ctx.reply(
                `${ctx.format.generateInstruction(["send"], ["text"])}\n` +
                ctx.format.generateCmdExample(ctx.used, "make it evangelion art style")
            );
        if (!ctx.isMedia(["image"])) return await ctx.reply(ctx.format.generateInstruction(["send", "reply"], ["image"]));

        try {
            const uploadUrl = await ctx.msg.media.upload() || await ctx.quoted.media.upload();
            const result = await ctx.api.media(ctx.api.P.media("/ai/genigpt", uploadUrl, input));
            await ctx.reply({
                image: result,
                caption: `❖ ${ctx.format.bold("Prompt")}: ${input}`
            });
        } catch (error) {
            await ctx.helper.handleError(ctx, error, true);
        }
    }
};