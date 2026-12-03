const { sendHtml, sendHtmlPayload } = require('../../lib/htmlsend');
// commands/game/coinflip.js
'use strict';

const { AIRich } = require('../../lib/airich');

// ============================================
// HTML COIN FLIP GAME - Single Coin
// ============================================
const coinHtml = `
<style>
*{
  box-sizing:border-box;
  -webkit-tap-highlight-color:transparent;
  -webkit-user-select:none;
  user-select:none;
  -webkit-touch-callout:none
}

html,body{
  margin:0;
  padding:0;
  width:100%;
  min-height:100%;
  background:transparent;
  font-family:Arial,Helvetica,sans-serif;
  color:#fff;
  overflow:hidden;
  touch-action:manipulation
}

.wrap{
  width:100%;
  max-width:620px;
  margin:auto;
  padding:7px
}

.card{
  position:relative;
  overflow:hidden;
  border-radius:24px;
  background:linear-gradient(180deg,#1a0a0a 0%,#100505 100%);
  border:1px solid rgba(255,200,100,.13);
  box-shadow:0 20px 55px rgba(0,0,0,.55),inset 0 1px rgba(255,200,100,.08)
}

.glow{
  position:absolute;
  width:220px;
  height:220px;
  left:50%;
  top:160px;
  transform:translateX(-50%);
  background:rgba(255,200,100,.10);
  filter:blur(65px);
  pointer-events:none
}

.header{
  position:relative;
  z-index:2;
  display:flex;
  align-items:center;
  justify-content:space-between;
  padding:13px 15px;
  border-bottom:1px solid rgba(255,200,100,.08);
  background:rgba(255,255,255,.025)
}

.brand{
  display:flex;
  align-items:center
}

.logo{
  width:43px;
  height:43px;
  display:flex;
  align-items:center;
  justify-content:center;
  border-radius:14px;
  margin-right:10px;
  font-size:14px;
  font-weight:900;
  letter-spacing:-1px;
  background:linear-gradient(145deg,#ffcc00,#cc9900);
  box-shadow:0 7px 25px rgba(255,200,0,.3),inset 0 1px rgba(255,255,255,.25)
}

.mini{
  font-size:8px;
  letter-spacing:2px;
  color:#aa8844;
  margin-bottom:4px
}

.title{
  font-size:18px;
  font-weight:800
}

.balance{
  text-align:right
}

.balance-label{
  font-size:8px;
  letter-spacing:1.3px;
  color:#aa8844
}

.balance-value{
  margin-top:4px;
  font-size:18px;
  font-weight:800
}

.main{
  position:relative;
  z-index:1;
  padding:15px 12px 13px
}

.jackpot{
  text-align:center;
  margin-bottom:13px
}

.jackpot-label{
  font-size:8px;
  letter-spacing:2.4px;
  color:#aa8844;
  margin-bottom:4px
}

.jackpot-value{
  font-size:25px;
  font-weight:900;
  letter-spacing:3px;
  text-shadow:0 0 12px rgba(255,200,0,.6),0 0 30px rgba(200,150,0,.35)
}

.machine{
  position:relative;
  padding:13px 10px 14px;
  border-radius:21px;
  background:linear-gradient(180deg,#1a100a,#0d0805);
  border:1px solid rgba(255,200,100,.14);
  box-shadow:inset 0 1px rgba(255,200,100,.1),inset 0 -15px 35px rgba(0,0,0,.35),0 13px 35px rgba(0,0,0,.35)
}

.machine-light{
  display:flex;
  justify-content:center;
  gap:7px;
  margin-bottom:10px
}

.light{
  width:6px;
  height:6px;
  border-radius:50%;
  background:#ffcc00;
  box-shadow:0 0 10px rgba(255,200,0,.9)
}

.reels{
  display:flex;
  gap:7px;
  justify-content:center;
  padding:11px 8px;
  border-radius:17px;
  background:#0a0805;
  border:1px solid rgba(255,200,100,.09);
  box-shadow:inset 0 7px 18px rgba(0,0,0,.7),inset 0 -7px 18px rgba(0,0,0,.7)
}

.reel{
  position:relative;
  width:100%;
  height:180px;
  overflow:hidden;
  display:flex;
  align-items:center;
  justify-content:center;
  border-radius:50%;
  background:linear-gradient(180deg,#1a100a,#0d0805);
  border:3px solid rgba(255,200,100,.25);
  box-shadow:inset 0 0 18px rgba(0,0,0,.6),0 4px 10px rgba(0,0,0,.4)
}

.reel:before{
  content:"";
  position:absolute;
  left:0;
  right:0;
  top:0;
  height:34%;
  z-index:3;
  background:linear-gradient(180deg,rgba(0,0,0,.65),transparent)
}

.reel:after{
  content:"";
  position:absolute;
  left:0;
  right:0;
  bottom:0;
  height:34%;
  z-index:3;
  background:linear-gradient(0deg,rgba(0,0,0,.7),transparent)
}

.symbol{
  position:relative;
  z-index:2;
  font-size:80px;
  line-height:1;
  filter:drop-shadow(0 6px 8px rgba(0,0,0,.55))
}

.reel.spinning .symbol{
  animation:coinspin .09s linear infinite
}

@keyframes coinspin{
  0%{transform:translateY(-20px) scale(0.8);filter:blur(4px)}
  50%{transform:translateY(20px) scale(1.2);filter:blur(4px)}
  100%{transform:translateY(-20px) scale(0.8);filter:blur(4px)}
}

.reel.win{
  animation:winner .65s ease-in-out
}

@keyframes winner{
  0%{transform:scale(1)}
  30%{transform:scale(1.08)}
  60%{transform:scale(.97)}
  100%{transform:scale(1)}
}

.payline{
  height:3px;
  margin:-2px 21px 0;
  position:relative;
  z-index:5;
  border-radius:10px;
  background:#ffcc00;
  box-shadow:0 0 10px rgba(255,200,0,.9),0 0 22px rgba(200,150,0,.5)
}

.paytable{
  display:flex;
  justify-content:space-between;
  align-items:center;
  margin-top:12px;
  padding:0 4px;
  font-size:8px;
  color:#aa8844
}

.paytable strong{
  color:#fff
}

.button{
  width:100%;
  height:51px;
  margin-top:12px;
  border:0;
  border-radius:15px;
  font-size:13px;
  font-weight:900;
  letter-spacing:1.5px;
  color:#fff;
  background:linear-gradient(135deg,#ffcc00,#cc9900);
  box-shadow:0 9px 27px rgba(255,200,0,.35),inset 0 1px rgba(255,255,255,.2);
  transition:.15s
}

.button:active{
  transform:scale(.97)
}

.button.disabled{
  opacity:.45
}

.result{
  min-height:44px;
  display:flex;
  align-items:center;
  justify-content:center;
  text-align:center;
  margin-top:10px;
  padding:10px;
  border-radius:13px;
  background:rgba(255,255,255,.035);
  border:1px solid rgba(255,200,100,.07);
  font-size:10px;
  line-height:15px;
  color:#aa8844
}

.result.win{
  color:#fff;
  background:rgba(255,200,0,.1);
  border-color:rgba(255,200,0,.38);
  box-shadow:0 0 20px rgba(255,200,0,.08)
}

.footer{
  position:relative;
  z-index:2;
  display:flex;
  align-items:center;
  justify-content:center;
  gap:7px;
  padding:0 0 13px;
  font-size:8px;
  letter-spacing:1px;
  color:#aa8844
}

.dot{
  width:5px;
  height:5px;
  border-radius:50%;
  background:#ffcc00;
  box-shadow:0 0 9px rgba(255,200,0,.9)
}
</style>

<div class="wrap">
  <div class="card">
    <div class="glow"></div>
    
    <div class="header">
      <div class="brand">
        <div class="logo">🪙</div>
        <div>
          <div class="mini">LOFT-XMD COIN</div>
          <div class="title">Coin Flip</div>
        </div>
      </div>
      <div class="balance">
        <div class="balance-label">COINS</div>
        <div id="balance" class="balance-value">1,000</div>
      </div>
    </div>

    <div class="main">
      <div class="jackpot">
        <div class="jackpot-label">CURRENT BET</div>
        <div id="jackpot" class="jackpot-value">🪙 500</div>
      </div>

      <div class="machine">
        <div class="machine-light">
          <div class="light"></div>
          <div class="light"></div>
          <div class="light"></div>
          <div class="light"></div>
          <div class="light"></div>
          <div class="light"></div>
          <div class="light"></div>
        </div>

        <div class="reels">
          <div id="reel1" class="reel">
            <div id="symbol1" class="symbol">🪙</div>
          </div>
        </div>

        <div class="payline"></div>

        <div class="paytable">
          <span>BET <strong>500</strong></span>
          <span>WIN <strong>1,000</strong></span>
        </div>

        <button id="spin" class="button">🪙 FLIP COIN</button>

        <div id="result" class="result">Press FLIP to start</div>
      </div>
    </div>

    <div class="footer">
      <span class="dot"></span>
      <span>LOFT-XMD</span>
      <span>•</span>
      <span>COIN FLIP</span>
    </div>
  </div>
</div>

<script>
(function(){
  var symbols = ["🦅","🌿"];
  var reel1 = document.getElementById("reel1");
  var symbol1 = document.getElementById("symbol1");
  var button = document.getElementById("spin");
  var result = document.getElementById("result");
  var balanceEl = document.getElementById("balance");
  var jackpotEl = document.getElementById("jackpot");
  
  var balance = 1000;
  var cost = 500;
  var jackpot = 500;
  var spinning = false;

  function format(n){
    return String(Math.floor(n)).replace(/\\B(?=(\\d{3})+(?!\\d))/g,",");
  }

  function update(){
    balanceEl.textContent = format(balance);
    jackpotEl.textContent = '🪙 ' + format(jackpot);
  }

  function randomSymbol(){
    return symbols[Math.floor(Math.random() * symbols.length)];
  }

  function animateReel(reel, symbol, delay){
    setTimeout(function(){
      reel.classList.add("spinning");
      var count = 0;
      var timer = setInterval(function(){
        symbol.textContent = randomSymbol();
        count++;
        if(count >= 17){
          clearInterval(timer);
          reel.classList.remove("spinning");
        }
      }, 70);
    }, delay);
  }

  function spin(){
    if(spinning) return;
    if(balance < cost){
      result.className = "result";
      result.textContent = "Insufficient balance!";
      return;
    }

    spinning = true;
    balance -= cost;
    jackpot = cost;
    update();

    button.className = "button disabled";
    button.textContent = "FLIPPING...";
    result.className = "result";
    result.textContent = "Flipping coin...";

    animateReel(reel1, symbol1, 0);

    setTimeout(finish, 1550);
  }

  function finish(){
    var a = randomSymbol();

    symbol1.textContent = a;

    reel1.classList.add("win");

    setTimeout(function(){
      reel1.classList.remove("win");
    }, 700);

    var reward = 0;
    var message = "";
    var win = false;

    if(a === "🦅"){
      reward = 1000;
      message = "🦅 GARUDA! +1,000 coins";
      win = true;
    } else if(a === "🌿"){
      reward = 1000;
      message = "🌿 MELATI! +1,000 coins";
      win = true;
    } else {
      message = "❌ You lost! -500 coins";
      win = false;
    }

    if(win){
      balance += reward;
    }

    update();

    result.className = win ? "result win" : "result";
    result.textContent = message;

    spinning = false;
    button.className = "button";
    button.textContent = "🪙 FLIP COIN";
  }

  button.addEventListener("click", function(e){
    e.preventDefault();
    spin();
  });

  update();
})();
</script>
`;

// ============================================
// BUILD RICH COIN PAYLOAD (Message Builder v4.7)
// ============================================
function buildCoinPayload(jid, resultText, prize) {
    var responseId = 'loft-coin-' + Date.now();

    var payload = {
        messageContextInfo: {
            deviceListMetadata: {},
            deviceListMetadataVersion: 2,
            messageSecret: "0cCzjnQ5ERoqM2QrQ7KjmMfxsyeWYu+61/chr2wioyE=",
            botMetadata: {
                messageDisclaimerText: "",
                botResponseId: responseId
            }
        },
        botForwardedMessage: {
            message: {
                richResponseMessage: {
                    messageType: 1,
                    submessages: [
                        {
                            messageType: 2,
                            messageText: resultText
                        }
                    ],
                    unifiedResponse: {
                        data: Buffer.from(JSON.stringify({
                            "response_id": responseId,
                            "sections": [
                                {
                                    "view_model": {
                                        "primitive": {
                                            "__typename": "MBNixelhdreamwhHtml",
                                            "payload": coinHtml,
                                            "trusted_sources": ["nixel.dev"]
                                        },
                                        "__typename": "GenAISingleLayoutViewModel"
                                    }
                                }
                            ]
                        })).toString('base64')
                    },
                    contextInfo: {
                        forwardingScore: 1,
                        isForwarded: true,
                        forwardedAiBotMessageInfo: {
                            botJid: "867051314767696@bot"
                        },
                        forwardOrigin: 4
                    }
                }
            }
        }
    };

    return { jid: jid, content: payload };
}

// ============================================
// BUILD AIRICH COIN MESSAGE (Fallback)
// ============================================
function buildCoinAIRich(ctx, result, isWin, prize) {
    var flip = result === '🦅' ? '🦅 GARUDA' : '🌿 MELATI';
    var statusIcon = isWin ? '✅' : '❌';
    var statusText = isWin ? '*YOU WIN!*' : '*YOU LOST!*';

    return new AIRich(ctx.core)
        .setTitle('🪙 LOFT-XMD COIN FLIP')
        .setSubtitle('Game Center • 🪙')
        .addText(
            '# 🪙 *COIN FLIP RESULT*\n\n' +
            '┃ *' + result + '*\n' +
            '┃ ──────────────\n' +
            '┃ ' + statusIcon + ' ' + statusText + '\n' +
            '┃ Result: ' + flip + '\n' +
            '┃\n' +
            '┃ 🏆 *Prize:* ' + (isWin ? '+' + prize : '0') + ' coins\n\n' +
            '📋 *Command:*\n' +
            ctx.used.prefix + 'coinflip - Flip again'
        )
        .addImage('https://i.imgur.com/8YQlJkS.png')
        .addSuggest([
            ctx.used.prefix + 'coinflip',
            ctx.used.prefix + 'menu',
            ctx.used.prefix + 'dice'
        ])
        .setFooter('🪙 ' + config.bot.name + ' | Coin Flip');
}

// ============================================
// MAIN COMMAND
// ============================================
module.exports = {
    name: "coinflip",
    aliases: ["cf", "flip"],
    category: "game",
    permissions: {
        coin: 0
    },
    description: "🪙 Coin Flip Game - Bet 500 coins, win 1000!",
    usage: ".coinflip",
    code: async (ctx) => {
        try {
            var senderDb = ctx.db.user;
            var isUnlimited = ctx.sender.isOwner() || senderDb?.premium;
            
            if (!isUnlimited && senderDb?.coin < 500) {
                return await ctx.reply('❌ Insufficient coins! You need at least 500 coins to play.');
            }

            // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
            // GAME LOGIC - Single Coin
            // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
            var symbols = ['🦅', '🌿'];
            var result = symbols[Math.floor(Math.random() * symbols.length)];

            var isWin = false;
            var prize = 0;
            var resultText = '';

            if(result === '🦅'){
                isWin = true;
                prize = 1000;
                resultText = '🦅 GARUDA! +1,000 coins';
            } else if(result === '🌿'){
                isWin = true;
                prize = 1000;
                resultText = '🌿 MELATI! +1,000 coins';
            } else {
                prize = -500;
                resultText = '❌ You lost! -500 coins';
            }

            // Deduct or add coins
            if (isWin) {
                if (!isUnlimited) senderDb.coin += prize;
            } else {
                if (!isUnlimited) senderDb.coin -= 500;
            }
            if (!isUnlimited) senderDb.save();

            // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
            // SEND HTML Interactive
            // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
            try {
                var finalText = isWin ? '🪙 WIN! +1000 coins' : '🪙 LOST! -500 coins';
                var payload = buildCoinPayload(ctx.id, finalText, isWin ? 1000 : -500);
                await sendHtmlPayload(ctx.core, payload);
            } catch (htmlError) {
                // ── If HTML fails, fallback to AIRich ──
                console.warn('[COINFLIP] HTML failed, falling back to AIRich');
                var rich = buildCoinAIRich(ctx, result, isWin, prize);
                await rich.send(ctx.id, { quoted: ctx._msg });
            }

        } catch (error) {
            console.error('[COINFLIP] Error:', error);
            await ctx.reply('❌ Coin flip error. Try again.');
        }
    }
};