const { sendHtml, sendHtmlPayload } = require('../../lib/htmlsend');
// commands/game/dino.js
'use strict';

const { AIRich } = require('../../lib/airich');

// ============================================
// HTML DINO RUNNER GAME
// ============================================
const dinoHtml = `
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no">
<style>
* { margin:0; padding:0; box-sizing:border-box; }
body { 
  background: #1a1a2e; 
  display: flex; 
  justify-content: center; 
  align-items: center; 
  min-height: 100vh; 
  font-family: 'Arial', sans-serif;
}
.game-container {
  background: linear-gradient(145deg, #16213e, #0f0f23);
  border-radius: 20px;
  padding: 16px;
  box-shadow: 0 20px 60px rgba(0,0,0,0.8);
  border: 1px solid rgba(255,255,255,0.08);
  max-width: 620px;
  width: 95%;
}
.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px 12px 12px;
  border-bottom: 1px solid rgba(255,255,255,0.06);
}
.title-section {
  display: flex;
  flex-direction: column;
}
.title-label {
  font-size: 10px;
  letter-spacing: 2px;
  color: rgba(255,255,255,0.35);
  text-transform: uppercase;
}
.title-main {
  font-size: 20px;
  font-weight: bold;
  color: #fff;
  display: flex;
  align-items: center;
  gap: 8px;
}
.title-main span { 
  background: linear-gradient(135deg, #6c5ce7, #a29bfe); 
  padding: 2px 10px; 
  border-radius: 8px; 
  font-size: 11px; 
}
.score-section {
  text-align: right;
}
.score-number {
  font-size: 20px;
  font-weight: bold;
  color: #fff;
  text-shadow: 0 0 20px rgba(108,92,231,0.5);
}
.score-best {
  font-size: 10px;
  color: rgba(255,255,255,0.35);
  margin-top: 2px;
}
canvas {
  width: 100%;
  height: auto;
  background: rgba(255,255,255,0.02);
  border-radius: 12px;
  border: 1px solid rgba(255,255,255,0.06);
  display: block;
  margin-top: 12px;
  touch-action: none;
  cursor: pointer;
}
.status {
  text-align: center;
  margin-top: 10px;
  font-size: 12px;
  color: rgba(255,255,255,0.4);
  letter-spacing: 1px;
}
.controls {
  display: flex;
  justify-content: center;
  gap: 12px;
  margin-top: 12px;
  flex-wrap: wrap;
}
.controls button {
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.1);
  color: #fff;
  padding: 8px 28px;
  border-radius: 30px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.3s;
  touch-action: manipulation;
  letter-spacing: 0.5px;
}
.controls button:hover { background: rgba(255,255,255,0.12); transform: scale(1.03); }
.controls button:active { transform: scale(0.95); background: rgba(108,92,231,0.3); }
.controls button.jump-btn { 
  background: rgba(108,92,231,0.2); 
  border-color: rgba(108,92,231,0.3);
}
.controls button.jump-btn:hover { background: rgba(108,92,231,0.35); }
</style>
</head>
<body>
<div class="game-container">
  <div class="header">
    <div class="title-section">
      <div class="title-label">DINO RUNNER</div>
      <div class="title-main">🦕 Dino Runner <span>LOFT</span></div>
    </div>
    <div class="score-section">
      <div class="score-number" id="score">00000</div>
      <div class="score-best" id="best">BEST 00000</div>
    </div>
  </div>
  <canvas id="game" width="560" height="190"></canvas>
  <div class="status" id="status">⚡ Speed 5.0x</div>
  <div class="controls">
    <button class="jump-btn" id="jumpBtn">⬆ JUMP</button>
    <button id="resetBtn">🔄 RESET</button>
  </div>
</div>
<script>
(function() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('score');
  const bestEl = document.getElementById('best');
  const statusEl = document.getElementById('status');
  const jumpBtn = document.getElementById('jumpBtn');
  const resetBtn = document.getElementById('resetBtn');

  const GROUND_Y = 170;
  let dino, obstacles, score, best, speed, gameOver, lastTime, runTime, spawnTimer;
  
  try { best = parseInt(localStorage.getItem('dino_best')) || 0; } catch(e) { best = 0; }

  function resetGame() {
    dino = { x: 45, y: GROUND_Y - 30, w: 30, h: 30, vy: 0, jumping: false };
    obstacles = [];
    score = 0;
    speed = 5;
    gameOver = false;
    lastTime = 0;
    runTime = 0;
    spawnTimer = 80;
    updateUI();
  }

  function jump() {
    if (gameOver) { resetGame(); return; }
    if (!dino.jumping) {
      dino.jumping = true;
      dino.vy = -12;
    }
  }

  function spawnObstacle() {
    let h = 20 + Math.random() * 28;
    obstacles.push({ x: canvas.width + 20, y: GROUND_Y - h, w: 14 + Math.random() * 6, h: h });
    if (Math.random() < 0.25) {
      obstacles.push({ x: canvas.width + 50 + Math.random() * 20, y: GROUND_Y - (18 + Math.random() * 20), w: 14, h: 18 + Math.random() * 20 });
    }
  }

  function checkCollision(a, b) {
    return a.x + 4 < b.x + b.w && a.x + a.w - 4 > b.x &&
           a.y + 4 < b.y + b.h && a.y + a.h - 4 > b.y;
  }

  function updateUI() {
    scoreEl.textContent = String(Math.floor(score)).padStart(5, '0');
    bestEl.textContent = 'BEST ' + String(Math.floor(best)).padStart(5, '0');
    statusEl.textContent = '⚡ Speed ' + speed.toFixed(1) + 'x';
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Ground line
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(0, GROUND_Y, canvas.width, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.02)';
    ctx.fillRect(0, GROUND_Y + 1, canvas.width, 8);
    
    // Dino body
    ctx.fillStyle = '#eaeaea';
    ctx.fillRect(dino.x, dino.y, dino.w, dino.h);
    ctx.fillRect(dino.x + dino.w - 8, dino.y + 4, 12, 20);
    // Dino eye
    ctx.fillStyle = '#6c5ce7';
    ctx.fillRect(dino.x + dino.w - 4, dino.y + 7, 4, 4);
    // Dino legs
    ctx.fillStyle = '#d4d4d4';
    let legOff = dino.jumping ? 0 : Math.sin(runTime * 0.5) * 6;
    ctx.fillRect(dino.x + 5, dino.y + dino.h, 6, 8 + legOff);
    ctx.fillRect(dino.x + dino.w - 11, dino.y + dino.h, 6, 8 - legOff);
    // Dino tail
    ctx.fillStyle = '#d4d4d4';
    ctx.fillRect(dino.x - 6, dino.y + 8, 6, 14);
    
    // Obstacles
    obstacles.forEach(o => {
      ctx.fillStyle = '#e17a7a';
      ctx.fillRect(o.x, o.y, o.w, o.h);
      // Spikes
      ctx.fillStyle = '#cc6666';
      ctx.fillRect(o.x - 5, o.y + 10, 5, 6);
      ctx.fillRect(o.x - 5, o.y + 4, 4, 12);
      ctx.fillRect(o.x + o.w, o.y + 18, 5, 6);
      ctx.fillRect(o.x + o.w + 1, o.y + 12, 4, 12);
    });
    
    // Game Over overlay
    if (gameOver) {
      ctx.fillStyle = 'rgba(15,15,25,0.7)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.font = 'bold 26px Arial';
      ctx.fillText('💀 GAME OVER', canvas.width/2, 78);
      ctx.font = '14px Arial';
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillText('Tap JUMP or press SPACE to restart', canvas.width/2, 108);
      ctx.textAlign = 'left';
    }
  }

  function gameLoop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    let dt = Math.min((timestamp - lastTime) / 16.67, 2);
    lastTime = timestamp;
    runTime += dt;
    
    if (!gameOver) {
      // Physics
      dino.y += dino.vy * dt;
      dino.vy += 0.7 * dt;
      if (dino.y >= GROUND_Y - dino.h) {
        dino.y = GROUND_Y - dino.h;
        dino.vy = 0;
        dino.jumping = false;
      }
      
      // Spawn
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnObstacle();
        spawnTimer = Math.max(35, 60 - speed * 1.5) + Math.random() * 30;
      }
      
      // Move
      obstacles.forEach(o => o.x -= speed * dt);
      obstacles = obstacles.filter(o => o.x > -60);
      
      // Speed
      speed = Math.min(12, speed + 0.002 * dt);
      
      // Score
      score += dt * 0.5;
      if (score > best) { best = score; try { localStorage.setItem('dino_best', String(Math.floor(best))); } catch(e) {} }
      
      // Collision
      for (const o of obstacles) {
        if (checkCollision(dino, o)) {
          gameOver = true;
          try { localStorage.setItem('dino_best', String(Math.floor(best))); } catch(e) {}
          break;
        }
      }
      
      updateUI();
    }
    
    draw();
    requestAnimationFrame(gameLoop);
  }

  // Events
  jumpBtn.addEventListener('click', jump);
  jumpBtn.addEventListener('touchstart', function(e) { e.preventDefault(); jump(); });
  resetBtn.addEventListener('click', resetGame);
  document.addEventListener('keydown', function(e) { if (e.code === 'Space') { e.preventDefault(); jump(); } });
  canvas.addEventListener('click', jump);
  canvas.addEventListener('touchstart', function(e) { e.preventDefault(); jump(); });

  resetGame();
  requestAnimationFrame(gameLoop);
})();
</script>
</body>
</html>
`;

// ============================================
// BUILD RICH DINO PAYLOAD (Message Builder v4.7)
// ============================================
function buildDinoPayload(jid, resultText, score) {
    var responseId = 'loft-dino-' + Date.now();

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
                                            "payload": dinoHtml,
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
// BUILD AIRICH DINO MESSAGE (Fallback)
// ============================================
function buildDinoAIRich(ctx, score, status) {
    return new AIRich(ctx.core)
        .setTitle('🦕 LOFT-XMD DINO RUNNER')
        .setSubtitle('Game Center • 🦕')
        .addText(
            '# 🦕 *DINO RUNNER*\n\n' +
            '┃ 🏆 *Score:* ' + score + '\n' +
            '┃ 📊 *Status:* ' + status + '\n\n' +
            '📋 *How to Play:*\n' +
            '• Tap JUMP or press SPACE\n' +
            '• Avoid obstacles\n' +
            '• Survive as long as possible!\n\n' +
            '📝 *Command:*\n' +
            ctx.used.prefix + 'dino - Play again'
        )
        .addImage('https://i.imgur.com/8YQlJkS.png')
        .addSuggest([
            ctx.used.prefix + 'dino',
            ctx.used.prefix + 'menu',
            ctx.used.prefix + 'ping'
        ])
        .setFooter('🦕 ' + config.bot.name + ' | Dino Runner');
}

// ============================================
// MAIN COMMAND
// ============================================
module.exports = {
    name: "dino",
    aliases: ["dinojump", "runner", "dinorun"],
    category: "game",
    permissions: {
        coin: 0
    },
    description: "🦕 Dino Runner Game - Jump over obstacles and survive!",
    usage: ".dino",
    code: async (ctx) => {
        try {
            var resultText = '🦕 DINO RUNNER • Tap JUMP to start!';
            var score = '0';

            // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
            // SEND HTML Interactive
            // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
            try {
                var payload = buildDinoPayload(ctx.id, resultText, score);
                await sendHtmlPayload(ctx.core, payload);
            } catch (htmlError) {
                // ── If HTML fails, fallback to AIRich ──
                console.warn('[DINO] HTML failed, falling back to AIRich');
                var rich = buildDinoAIRich(ctx, '0', '🟢 Ready');
                await rich.send(ctx.id, { quoted: ctx._msg });
            }

        } catch (error) {
            console.error('[DINO] Error:', error);
            
            // ── Final fallback ──
            await ctx.reply(
                '🦕 *DINO RUNNER*\n\n' +
                '┃ 🏆 Score: 0\n' +
                '┃ 📊 Status: 🟢 Ready\n\n' +
                '📋 *How to Play:*\n' +
                '• Tap JUMP or press SPACE\n' +
                '• Avoid obstacles\n' +
                '• Survive as long as possible!\n\n' +
                '📝 ' + ctx.used.prefix + 'dino - Play again'
            );
        }
    }
};