module.exports = {
    name: "dice",
    aliases: ["dado"],
    category: "game",
    code: async (ctx) => {
        const input = parseInt(ctx.args[0]);
        if (isNaN(input) || input < 1 || input > 6)
            return await ctx.reply(
                `${ctx.format.generateInstruction(["send"], ["text"])}\n` +
                `${ctx.format.generateCmdExample(ctx.used, "4")}\n` +
                ctx.format.generateNotes([
                    "Guess the dice number between 1-6."
                ])
            );

        const senderDb = ctx.db.user;
        const isUnlimited = ctx.sender.isOwner() || senderDb?.premium;
        if (!isUnlimited && senderDb?.coin < 500) return await ctx.reply(ctx.format.info("Insufficient coins! You need at least 500 coins to play."));

        try {
            const result = Math.floor(Math.random() * 6) + 1;
            const isWin = input === result;
            let responseText = "";
            let prizeText = "";

            if (isWin) {
                const prize = 1000;
                if (!isUnlimited) senderDb.coin += prize;
                responseText = "Congratulations!";
                prizeText = `+${prize} coins`;
            } else {
                const forfeit = 500;
                if (!isUnlimited) senderDb.coin -= forfeit;
                responseText = "You lost!";
                prizeText = `-${forfeit} coins`;
            }

            if (!isUnlimited) senderDb.save();
            await ctx.reply(ctx.format.info(`${responseText} The dice shows ${result}. ${prizeText}`));
        } catch (error) {
            await ctx.helper.handleError(ctx, error);
        }
    }
};