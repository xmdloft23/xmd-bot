module.exports = {
    name: "gamble",
    aliases: ["bet"],
    category: "game",
    code: async (ctx) => {
        const input = parseInt(ctx.args[0], 10);
        if (!input)
            return await ctx.reply(
                `${ctx.format.generateInstruction(["send"], ["text"])}\n` +
                ctx.format.generateCmdExample(ctx.used, "18")
            );

        const senderDb = ctx.db.user;
        const isUnlimited = ctx.sender.isOwner() || senderDb?.premium;
        if (input < 10) return await ctx.reply(ctx.format.info("Bet amount cannot be less than 10!"));
        if (!isUnlimited && senderDb?.coin < input) return await ctx.reply(ctx.format.info("Insufficient coins!"));

        try {
            const jackpotPrize = Math.ceil(input * 5);
            const winPrize = Math.ceil(input * 2);
            const emojis = ["🍏", "🍎", "🍊", "🍋", "🍑", "🪙", "🍅", "🍐", "🍒", "🥥", "🍌"];

            const topRow = Array.from({
                length: 3
            }, () => emojis[Math.floor(Math.random() * emojis.length)]);
            const middleRow = Array.from({
                length: 3
            }, () => emojis[Math.floor(Math.random() * emojis.length)]);
            const bottomRow = Array.from({
                length: 3
            }, () => emojis[Math.floor(Math.random() * emojis.length)]);

            const isJackpot = middleRow.every(v => v === middleRow[0]);
            const isWin = middleRow[0] === middleRow[1] || middleRow[0] === middleRow[2] || middleRow[1] === middleRow[2];

            const slotText = `${topRow[0]} | ${middleRow[0]} | ${bottomRow[0]}\n` +
                `${topRow[1]} | ${middleRow[1]} | ${bottomRow[1]} <===\n` +
                `${topRow[2]} | ${middleRow[2]} | ${bottomRow[2]}`;

            let responseText = "";
            if (isJackpot) {
                responseText = `Jackpot! +${jackpotPrize} coins (5x multiplier)`;
                if (!isUnlimited) senderDb.coin += jackpotPrize;
            } else if (isWin) {
                responseText = `You won! +${winPrize} coins (2x multiplier)`;
                if (!isUnlimited) senderDb.coin += winPrize;
            } else {
                responseText = `You lost! Better luck next time. -${input} coins`;
                if (!isUnlimited) senderDb.coin -= input;
            }

            if (!isUnlimited) senderDb.save();
            await ctx.reply(
                `${ctx.format.info(responseText)}\n` +
                slotText
            );
        } catch (error) {
            await ctx.helper.handleError(ctx, error);
        }
    }
};