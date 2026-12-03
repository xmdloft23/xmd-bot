const { sendHtml, sendHtmlPayload } = require('../../lib/htmlsend');
// commands/game/snake.js
'use strict';

// ============================================
// HTML SNAKE GAME
// ============================================
const snakeHtml = `
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
<style>
* { -webkit-tap-highlight-color: transparent; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; box-sizing: border-box; }
body { margin: 0; background: transparent; font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #eee; touch-action: manipulation; cursor: pointer; }
.game-container { width: 100%; max-width: 520px; margin: auto; padding: 12px; }
.card { background: rgba(15, 18, 30, 0.88); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); border: 1px solid rgba(0, 240, 255, 0.25); border-radius: 20px; overflow: hidden; box-shadow: 0 12px 40px rgba(0, 0, 0, 0.6), 0 0 25px rgba(0, 240, 255, 0.15); }
.header { padding: 14px 18px; border-bottom: 1px solid rgba(255, 255, 255, 0.08); display: flex; justify-content: space-between; align-items: center; background: rgba(0, 0, 0, 0.25); }
.title-sub { font-size: 10px; letter-spacing: 2px; color: #00f0ff; text-transform: uppercase; font-weight: 700; }
.title-main { font-size: 20px; font-weight: 800; color: #fff; text-shadow: 0 0 12px rgba(0, 240, 255, 0.6); }
.stats { display: flex; gap: 12px; align-items: center; }
.stat-box { text-align: right; }
.score-val { font-size: 20px; font-weight: 800; color: #00f0ff; text-shadow: 0 0 12px rgba(0, 240, 255, 0.7); }
.best-val { font-size: 11px; color: rgba(255, 255, 255, 0.6); margin-top: 2px; display: flex; align-items: center; justify-content: flex-end; gap: 3px; }
.btn-icon { background: rgba(255, 255, 255, 0.08); border: 1px solid rgba(0, 240, 255, 0.25); color: #00f0ff; width: 36px; height: 36px; border-radius: 10px; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: all 0.2s; box-shadow: 0 2px 8px rgba(0,0,0,0.3); font-size: 18px; }
.btn-icon:hover { background: rgba(0, 240, 255, 0.15); border-color: rgba(0, 240, 255, 0.5); }
.btn-icon:active { transform: scale(0.9); background: rgba(0, 240, 255, 0.25); }
.canvas-wrap { position: relative; padding: 14px; }
canvas { width: 100%; height: auto; background: #0a0c16; border: 1px solid rgba(0, 240, 255, 0.15); border-radius: 14px; display: block; box-shadow: inset 0 0 30px rgba(0, 0, 0, 0.8); }
.footer { margin-top: 12px; text-align: center; color: rgba(255,255,255,0.04); font-size: 9px; letter-spacing: 2px; }
</style>
</head>
<body>
<div class="game-container">
  <div class="card">
    <div class="header">
      <div style="display:flex;align-items:center;gap:10px">
        <div style="background:rgba(0,240,255,0.1);border:1px solid rgba(0,240,255,0.3);border-radius:10px;padding:6px;display:flex;align-items:center;justify-content:center;font-size:22px;">🐍</div>
        <div>
          <div class="title-sub">HIRARA ARCADE</div>
          <div class="title-main">SNAKE</div>
        </div>
      </div>
      <div class="stats">
        <div class="stat-box">
          <div id="scoreDisplay" class="score-val">0</div>
          <div id="bestDisplay" class="best-val">🏆 BEST 0</div>
        </div>
        <button id="pauseBtn" class="btn-icon">⏸️</button>
      </div>
    </div>
    <div class="canvas-wrap">
      <canvas id="gameCanvas" width="480" height="480"></canvas>
    </div>
  </div>
</div>

<script>
(function() {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const scoreDisplay = document.getElementById('scoreDisplay');
  const bestDisplay = document.getElementById('bestDisplay');
  const pauseBtn = document.getElementById('pauseBtn');

  const GRID_SIZE = 20;
  const CELL_SIZE = 24;
  const CANVAS_SIZE = GRID_SIZE * CELL_SIZE;

  canvas.width = CANVAS_SIZE;
  canvas.height = CANVAS_SIZE;

  let snake = [];
  let direction = 'right';
  let nextDirection = 'right';
  let food = {};
  let score = 0;
  let bestScore = 0;
  let gameState = 'START';
  let gameLoop = null;
  let speed = 150;

  // Load best score
  try {
    const saved = localStorage.getItem('snake_best');
    if (saved) bestScore = parseInt(saved, 10);
  } catch(e) {}

  function loadBest() {
    try {
      const saved = localStorage.getItem('snake_best');
      if (saved) bestScore = parseInt(saved, 10);
    } catch(e) {}
  }

  function saveBest(val) {
    try {
      localStorage.setItem('snake_best', String(val));
    } catch(e) {}
  }

  loadBest();
  updateUI();

  function init() {
    snake = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 }
    ];
    direction = 'right';
    nextDirection = 'right';
    score = 0;
    speed = 150;
    spawnFood();
    updateUI();
  }

  function spawnFood() {
    let pos;
    let attempts = 0;
    do {
      pos = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE)
      };
      attempts++;
    } while (snake.some(s => s.x === pos.x && s.y === pos.y) && attempts < 100);
    food = pos;
  }

  function updateUI() {
    scoreDisplay.textContent = score;
    bestDisplay.textContent = '🏆 BEST ' + bestScore;
    pauseBtn.textContent = gameState === 'PAUSED' ? '▶️' : '⏸️';
  }

  function draw() {
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // Grid
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.04)';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= GRID_SIZE; i++) {
      ctx.beginPath();
      ctx.moveTo(i * CELL_SIZE, 0);
      ctx.lineTo(i * CELL_SIZE, CANVAS_SIZE);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * CELL_SIZE);
      ctx.lineTo(CANVAS_SIZE, i * CELL_SIZE);
      ctx.stroke();
    }

    // Food
    ctx.shadowColor = '#ff4444';
    ctx.shadowBlur = 15;
    ctx.fillStyle = '#ff4444';
    ctx.beginPath();
    ctx.arc(food.x * CELL_SIZE + CELL_SIZE/2, food.y * CELL_SIZE + CELL_SIZE/2, CELL_SIZE/2 - 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Snake
    snake.forEach((segment, index) => {
      const isHead = index === 0;
      const x = segment.x * CELL_SIZE;
      const y = segment.y * CELL_SIZE;

      // Glow effect for head
      if (isHead) {
        ctx.shadowColor = '#00f0ff';
        ctx.shadowBlur = 12;
      }

      const hue = 190 + (index / snake.length) * 30;
      const grad = ctx.createRadialGradient(
        x + 4, y + 4, 2,
        x + CELL_SIZE/2, y + CELL_SIZE/2, CELL_SIZE/2
      );
      grad.addColorStop(0, 'hsl(' + hue + ', 90%, 75%)');
      grad.addColorStop(1, 'hsl(' + hue + ', 80%, 35%)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      const radius = isHead ? CELL_SIZE/2 - 2 : CELL_SIZE/2 - 3;
      ctx.roundRect(x + 2, y + 2, CELL_SIZE - 4, CELL_SIZE - 4, 4);
      ctx.fill();

      // Eyes on head
      if (isHead) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fff';
        let ex1, ey1, ex2, ey2;
        switch(direction) {
          case 'right': ex1 = x + 14; ey1 = y + 5; ex2 = x + 14; ey2 = y + 13; break;
          case 'left':  ex1 = x + 6; ey1 = y + 5; ex2 = x + 6; ey2 = y + 13; break;
          case 'up':    ex1 = x + 5; ey1 = y + 6; ex2 = x + 13; ey2 = y + 6; break;
          case 'down':  ex1 = x + 5; ey1 = y + 14; ex2 = x + 13; ey2 = y + 14; break;
        }
        ctx.beginPath();
        ctx.arc(ex1, ey1, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ex2, ey2, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0a0c16';
        ctx.beginPath();
        ctx.arc(ex1 + (direction === 'right' ? 2 : direction === 'left' ? -2 : 0), ey1 + (direction === 'down' ? 2 : direction === 'up' ? -2 : 0), 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ex2 + (direction === 'right' ? 2 : direction === 'left' ? -2 : 0), ey2 + (direction === 'down' ? 2 : direction === 'up' ? -2 : 0), 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    ctx.shadowBlur = 0;

    // Overlays
    if (gameState === 'START') {
      ctx.fillStyle = 'rgba(10, 12, 22, 0.82)';
      ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      ctx.save();
      ctx.textAlign = 'center';
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 20;
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 40px "Segoe UI", Arial, sans-serif';
      ctx.fillText('🐍 SNAKE', CANVAS_SIZE/2, 180);
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.font = '16px "Segoe UI", Arial, sans-serif';
      ctx.fillText('Eat the food. Grow longer. Don\'t crash.', CANVAS_SIZE/2, 220);
      ctx.fillStyle = '#00f0ff';
      ctx.font = '700 18px "Segoe UI", Arial, sans-serif';
      ctx.fillText('TAP TO START', CANVAS_SIZE/2, 320);
      ctx.restore();
    }

    if (gameState === 'GAMEOVER') {
      ctx.fillStyle = 'rgba(10, 12, 22, 0.85)';
      ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      ctx.save();
      ctx.textAlign = 'center';
      ctx.shadowColor = '#ff2a6d';
      ctx.shadowBlur = 20;
      ctx.fillStyle = '#ff2a6d';
      ctx.font = '900 36px "Segoe UI", Arial, sans-serif';
      ctx.fillText('GAME OVER', CANVAS_SIZE/2, 160);
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.font = '14px "Segoe UI", Arial, sans-serif';
      ctx.fillText('SCORE', CANVAS_SIZE/2, 210);
      ctx.fillStyle = '#00f0ff';
      ctx.font = '800 42px "Segoe UI", Arial, sans-serif';
      ctx.fillText(score, CANVAS_SIZE/2, 260);
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.font = '14px "Segoe UI", Arial, sans-serif';
      ctx.fillText('BEST: ' + bestScore, CANVAS_SIZE/2, 300);
      ctx.fillStyle = '#00f0ff';
      ctx.font = '700 16px "Segoe UI", Arial, sans-serif';
      ctx.fillText('TAP TO RESTART', CANVAS_SIZE/2, 360);
      ctx.restore();
    }

    if (gameState === 'PAUSED') {
      ctx.fillStyle = 'rgba(10, 12, 22, 0.85)';
      ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      ctx.save();
      ctx.textAlign = 'center';
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 15;
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 32px "Segoe UI", Arial, sans-serif';
      ctx.fillText('⏸ PAUSED', CANVAS_SIZE/2, 200);
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.font = '15px "Segoe UI", Arial, sans-serif';
      ctx.fillText('Tap anywhere to Resume', CANVAS_SIZE/2, 250);
      ctx.restore();
    }
  }

  function moveSnake() {
    if (gameState !== 'PLAYING') return;

    direction = nextDirection;

    const head = { ...snake[0] };
    switch(direction) {
      case 'right': head.x++; break;
      case 'left': head.x--; break;
      case 'up': head.y--; break;
      case 'down': head.y++; break;
    }

    // Check wall collision
    if (head.x < 0 || head.x >= GRID_SIZE || head.y < 0 || head.y >= GRID_SIZE) {
      gameOver();
      return;
    }

    // Check self collision
    if (snake.some(s => s.x === head.x && s.y === head.y)) {
      gameOver();
      return;
    }

    snake.unshift(head);

    // Check food
    if (head.x === food.x && head.y === food.y) {
      score++;
      if (score > bestScore) {
        bestScore = score;
        saveBest(bestScore);
      }
      speed = Math.max(70, 150 - score * 1.5);
      spawnFood();
      updateUI();
    } else {
      snake.pop();
    }

    draw();
  }

  function gameOver() {
    gameState = 'GAMEOVER';
    clearInterval(gameLoop);
    gameLoop = null;
    updateUI();
    draw();
  }

  function startGame() {
    init();
    gameState = 'PLAYING';
    updateUI();
    if (gameLoop) clearInterval(gameLoop);
    gameLoop = setInterval(moveSnake, speed);
    draw();
  }

  function togglePause() {
    if (gameState === 'PLAYING') {
      gameState = 'PAUSED';
      clearInterval(gameLoop);
      gameLoop = null;
    } else if (gameState === 'PAUSED') {
      gameState = 'PLAYING';
      gameLoop = setInterval(moveSnake, speed);
    }
    updateUI();
    draw();
  }

  function handleTap(e) {
    if (e && e.target && (e.target.id === 'pauseBtn' || e.target.closest('button'))) return;

    if (gameState === 'START') {
      startGame();
      return;
    }

    if (gameState === 'GAMEOVER') {
      startGame();
      return;
    }

    if (gameState === 'PAUSED') {
      togglePause();
      return;
    }
  }

  // Keyboard controls
  document.addEventListener('keydown', (e) => {
    if (gameState !== 'PLAYING') return;
    switch(e.key) {
      case 'ArrowUp': if (direction !== 'down') nextDirection = 'up'; break;
      case 'ArrowDown': if (direction !== 'up') nextDirection = 'down'; break;
      case 'ArrowLeft': if (direction !== 'right') nextDirection = 'left'; break;
      case 'ArrowRight': if (direction !== 'left') nextDirection = 'right'; break;
      case ' ': e.preventDefault(); handleTap(); break;
    }
  });

  // Touch controls for swipe
  let touchStartX = 0, touchStartY = 0;
  canvas.addEventListener('touchstart', (e) => {
    const touch = e.touches[0];
    touchStartX = touch.clientX;
    touchStartY = touch.clientY;
  });

  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (gameState !== 'PLAYING' || !touchStartX) return;

    const touch = e.touches[0];
    const dx = touch.clientX - touchStartX;
    const dy = touch.clientY - touchStartY;

    if (Math.abs(dx) < 20 && Math.abs(dy) < 20) return;

    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx > 0 && direction !== 'left') nextDirection = 'right';
      else if (dx < 0 && direction !== 'right') nextDirection = 'left';
    } else {
      if (dy > 0 && direction !== 'up') nextDirection = 'down';
      else if (dy < 0 && direction !== 'down') nextDirection = 'up';
    }

    touchStartX = 0;
    touchStartY = 0;
  });

  document.addEventListener('pointerdown', handleTap);
  pauseBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    togglePause();
  });

  init();
  gameState = 'START';
  draw();
  updateUI();
})();
</script>
</body>
</html>
`;

// ============================================
// BUILD SNAKE PAYLOAD
// ============================================
function buildSnakePayload(jid, resultText) {
    const responseId = 'loft-snake-' + Date.now();

    const payload = {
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
                                            "payload": snakeHtml,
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
// MAIN COMMAND
// ============================================
module.exports = {
    name: "snake",
    aliases: ["snakegame", "snakeclassic"],
    category: "game",
    permissions: {
        coin: 0
    },
    description: "🐍 Classic Snake Game",
    usage: ".snake",
    code: async (ctx) => {
        try {
            const payload = buildSnakePayload(ctx.id, '🐍 Classic Snake Game');
            await sendHtmlPayload(ctx.core, payload);
        } catch (error) {
            console.error('[SNAKE] Error:', error);
            await ctx.reply(
                `🐍 *Snake Game*\n\n` +
                `Use arrow keys or swipe to move the snake.\n` +
                `Eat the red food to grow longer.\n` +
                `Don't hit the walls or yourself!\n\n` +
                `📝 ${ctx.used.prefix}snake - Play now!`
            );
        }
    }
};