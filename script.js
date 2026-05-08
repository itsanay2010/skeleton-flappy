// ==================== GAME CONFIGURATION ====================

const CONFIG = {
    WIDTH: 800,
    HEIGHT: 600,
    GRAVITY: 0.4,
    FLAP_STRENGTH: -10,
    PIPE_WIDTH: 80,
    PIPE_SPEED: 4,
    PIPE_GAP: 130,
    SPAWN_RATE: 3000,
    MAX_FALL_SPEED: 12,
};

// ==================== BAT SKINS ====================

const SKINS = {
    skeleton: {
        name: 'Skeleton Bat',
        price: 0,
        color: '#ffffff',
        eyeColor: '#00ff41',
        wingColor: '#cccccc',
    },
    demon: {
        name: 'Red Demon Bat',
        price: 50,
        color: '#ff0000',
        eyeColor: '#ffff00',
        wingColor: '#cc0000',
    },
    ghost: {
        name: 'Ghost Bat',
        price: 75,
        color: '#e6e6fa',
        eyeColor: '#6b0080',
        wingColor: '#d0d0f0',
    },
    pumpkin: {
        name: 'Pumpkin Bat',
        price: 60,
        color: '#ff8c00',
        eyeColor: '#000000',
        wingColor: '#ff6b00',
    },
    vampire: {
        name: 'Vampire Bat',
        price: 80,
        color: '#1a1a1a',
        eyeColor: '#ff0000',
        wingColor: '#2a2a2a',
    },
    neon: {
        name: 'Neon Skeleton',
        price: 100,
        color: '#00ff00',
        eyeColor: '#0099ff',
        wingColor: '#00ffff',
    },
};

// ==================== GAME STATE ====================

let gameState = {
    isRunning: false,
    score: 0,
    coins: 0,
    coinsThisRound: 0,
    highScore: localStorage.getItem('highScore') ? parseInt(localStorage.getItem('highScore')) : 0,
    walletCoins: localStorage.getItem('walletCoins') ? parseInt(localStorage.getItem('walletCoins')) : 0,
    ownedSkins: localStorage.getItem('ownedSkins') ? JSON.parse(localStorage.getItem('ownedSkins')) : ['skeleton'],
    selectedSkin: localStorage.getItem('selectedSkin') || 'skeleton',
};

// ==================== CANVAS SETUP ====================

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
canvas.width = CONFIG.WIDTH;
canvas.height = CONFIG.HEIGHT;

// ==================== PLAYER OBJECT ====================

let player = {
    x: 100,
    y: CONFIG.HEIGHT / 2,
    width: 35,
    height: 35,
    velocity: 0,
    wingRotation: 0,
    wingSpeed: 0.3,
    particles: [],

    draw() {
        const skin = SKINS[gameState.selectedSkin];
        ctx.save();
        ctx.translate(this.x, this.y);

        // Wings
        ctx.fillStyle = skin.wingColor;
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        ctx.ellipse(-15, 0, 12, 25, Math.sin(this.wingRotation) * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(15, 0, 12, 25, -Math.sin(this.wingRotation) * 0.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 1;

        // Body
        ctx.fillStyle = skin.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, 10, 12, 0, 0, Math.PI * 2);
        ctx.fill();

        // Head
        ctx.beginPath();
        ctx.arc(0, -8, 8, 0, Math.PI * 2);
        ctx.fill();

        // Eyes with glow
        ctx.fillStyle = skin.eyeColor;
        ctx.shadowColor = skin.eyeColor;
        ctx.shadowBlur = 15;
        ctx.beginPath();
        ctx.arc(-3, -10, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(3, -10, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Teeth
        ctx.strokeStyle = skin.color;
        ctx.lineWidth = 1;
        for (let i = -4; i < 5; i += 2) {
            ctx.beginPath();
            ctx.moveTo(i, -2);
            ctx.lineTo(i, 2);
            ctx.stroke();
        }

        ctx.restore();

        // Update wing rotation
        this.wingRotation += this.wingSpeed;

        // Draw particles
        this.particles.forEach((p, i) => {
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.1;
            p.life -= 0.02;

            if (p.life <= 0) {
                this.particles.splice(i, 1);
            } else {
                ctx.fillStyle = `rgba(${p.color.r}, ${p.color.g}, ${p.color.b}, ${p.life})`;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
            }
        });
    },

    flap() {
        this.velocity = CONFIG.FLAP_STRENGTH;
        this.wingSpeed = 0.5;
        createFlapParticles(this.x, this.y);
        playSound('flap');
    },

    update() {
        this.velocity += CONFIG.GRAVITY;
        this.velocity = Math.min(this.velocity, CONFIG.MAX_FALL_SPEED);
        this.y += this.velocity;
        this.wingSpeed = Math.max(0.1, this.wingSpeed - 0.02);

        if (this.y - this.height / 2 < 0) {
            this.y = this.height / 2;
            this.velocity = 0;
        }
    },
};

// ==================== OBSTACLES ====================

let obstacles = [];
let lastSpawnTime = 0;

class Obstacle {
    constructor(x, gapStart) {
        this.x = x;
        this.gapStart = gapStart;
        this.gapEnd = gapStart + CONFIG.PIPE_GAP;
        this.width = CONFIG.PIPE_WIDTH;
        this.scored = false;
        this.coinX = this.x + this.width / 2;
        this.coinY = (this.gapStart + this.gapEnd) / 2;
        this.coinCollected = false;
        this.type = Math.floor(Math.random() * 4);
    }

    update() {
        this.x -= CONFIG.PIPE_SPEED;
    }

    draw() {
        this.drawPipe(0, this.gapStart, this.type);
        this.drawPipe(this.gapEnd, CONFIG.HEIGHT - this.gapEnd, this.type);
        if (!this.coinCollected) this.drawCoin();
    }

    drawPipe(y, height, type) {
        const colors = ['#8B0000', '#FF8C00', '#000000', '#00AA00'];
        const color = colors[type];
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 15;
        ctx.fillRect(this.x, y, this.width, height);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.fillRect(this.x, y, this.width, 5);
        ctx.shadowBlur = 0;
    }

    drawCoin() {
        const distance = Math.hypot(
            player.x - this.coinX,
            player.y - this.coinY
        );
        const pulse = Math.sin(Date.now() * 0.01) * 0.5 + 1;
        const size = 8 * pulse;
        ctx.fillStyle = '#FFD700';
        ctx.shadowColor = '#FFD700';
        ctx.shadowBlur = 20;
        ctx.beginPath();
        ctx.arc(this.coinX, this.coinY, size, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFA500';
        ctx.beginPath();
        ctx.arc(this.coinX, this.coinY, size * 0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        if (distance < 80 && !this.coinCollected) {
            this.coinX += (player.x - this.coinX) * 0.1;
            this.coinY += (player.y - this.coinY) * 0.1;
            if (distance < 15) {
                this.coinCollected = true;
                gameState.coins += 1;
                gameState.coinsThisRound += 1;
                gameState.walletCoins += 1;
                playSound('coin');
                createCoinParticles(this.coinX, this.coinY);
            }
        }
    }

    isOffScreen() {
        return this.x + this.width < 0;
    }

    checkCollision(player) {
        return (
            player.x + player.width / 2 > this.x &&
            player.x - player.width / 2 < this.x + this.width &&
            (player.y - player.height / 2 < this.gapStart ||
                player.y + player.height / 2 > this.gapEnd)
        );
    }
}

// ==================== PARTICLES ====================

function createFlapParticles(x, y) {
    const skin = SKINS[gameState.selectedSkin];
    const eyeRGB = hexToRgb(skin.eyeColor);
    for (let i = 0; i < 4; i++) {
        player.particles.push({
            x, y,
            vx: (Math.random() - 0.5) * 4,
            vy: (Math.random() - 0.5) * 3,
            size: Math.random() * 3 + 2,
            life: 1,
            color: eyeRGB,
        });
    }
}

function createCoinParticles(x, y) {
    for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        player.particles.push({
            x, y,
            vx: Math.cos(angle) * 3,
            vy: Math.sin(angle) * 3,
            size: Math.random() * 4 + 2,
            life: 1,
            color: { r: 255, g: 215, b: 0 },
        });
    }
}

function hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16),
    } : { r: 0, g: 255, b: 65 };
}

// ==================== BACKGROUND ====================

let backgroundOffset = 0;
let fogOffset = 0;

function drawBackground() {
    const gradient = ctx.createLinearGradient(0, 0, 0, CONFIG.HEIGHT);
    gradient.addColorStop(0, '#0a0a2e');
    gradient.addColorStop(0.5, '#16213e');
    gradient.addColorStop(1, '#0f1419');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);

    // Moon
    const moonGlow = Math.sin(Date.now() * 0.0005) * 20 + 40;
    ctx.fillStyle = '#ffff00';
    ctx.shadowColor = '#ffff00';
    ctx.shadowBlur = moonGlow;
    ctx.beginPath();
    ctx.arc(700, 80, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Fog
    fogOffset -= 0.5;
    if (fogOffset < -CONFIG.WIDTH) fogOffset = 0;
    ctx.fillStyle = 'rgba(100, 50, 150, 0.15)';
    ctx.fillRect(fogOffset, CONFIG.HEIGHT * 0.6, CONFIG.WIDTH, CONFIG.HEIGHT * 0.4);
    ctx.fillRect(fogOffset + CONFIG.WIDTH, CONFIG.HEIGHT * 0.6, CONFIG.WIDTH, CONFIG.HEIGHT * 0.4);

    // Mountains
    ctx.fillStyle = 'rgba(20, 10, 30, 0.6)';
    for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 160 - 50, CONFIG.HEIGHT);
        ctx.lineTo(i * 160 + 80, 250);
        ctx.lineTo(i * 160 + 210, CONFIG.HEIGHT);
        ctx.fill();
    }

    // Lightning
    if (Math.random() < 0.01) {
        ctx.fillStyle = 'rgba(255, 255, 200, 0.3)';
        ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
    }

    // Decorative elements
    drawDecorativeElements();
}

function drawDecorativeElements() {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    for (let i = 0; i < 3; i++) {
        ctx.fillRect(20 + i * 60, 400, 30, 200);
        ctx.beginPath();
        ctx.moveTo(35 + i * 60, 400);
        ctx.lineTo(20 + i * 60, 380);
        ctx.lineTo(50 + i * 60, 380);
        ctx.fill();
    }
    ctx.fillStyle = '#FF6B00';
    for (let i = 0; i < 2; i++) {
        ctx.beginPath();
        ctx.arc(750 + i * 40, 420, 15, 0, Math.PI * 2);
        ctx.fill();
    }
}

// ==================== DRAWING ====================

function draw() {
    drawBackground();
    obstacles.forEach((o) => o.draw());
    player.draw();
}

// ==================== UPDATE ====================

function update() {
    if (!gameState.isRunning) return;
    player.update();

    if (Date.now() - lastSpawnTime > CONFIG.SPAWN_RATE) {
        const gapStart = Math.random() * (CONFIG.HEIGHT - CONFIG.PIPE_GAP - 100) + 50;
        obstacles.push(new Obstacle(CONFIG.WIDTH, gapStart));
        lastSpawnTime = Date.now();
    }

    obstacles = obstacles.filter((o) => {
        o.update();
        if (!o.scored && o.x + o.width < player.x) {
            o.scored = true;
            gameState.score += 1;
            playSound('score');
        }
        return !o.isOffScreen();
    });

    if (player.y + player.height / 2 > CONFIG.HEIGHT) {
        endGame();
    }
    obstacles.forEach((o) => {
        if (o.checkCollision(player)) endGame();
    });

    updateUI();
}

// ==================== GAME LOOP ====================

function gameLoop() {
    update();
    draw();
    requestAnimationFrame(gameLoop);
}

// ==================== GAME FUNCTIONS ====================

function startGame() {
    gameState.isRunning = true;
    gameState.score = 0;
    gameState.coins = 0;
    gameState.coinsThisRound = 0;
    player.y = CONFIG.HEIGHT / 2;
    player.velocity = 0;
    obstacles = [];
    lastSpawnTime = Date.now();
    document.getElementById('startScreen').classList.remove('active');
    document.getElementById('gameOverScreen').classList.remove('active');
    document.getElementById('shopScreen').classList.remove('active');
}

function endGame() {
    gameState.isRunning = false;
    playSound('death');
    if (gameState.score > gameState.highScore) {
        gameState.highScore = gameState.score;
        localStorage.setItem('highScore', gameState.highScore);
    }
    localStorage.setItem('walletCoins', gameState.walletCoins);
    updateLeaderboard(gameState.score);
    document.getElementById('finalScore').textContent = gameState.score;
    document.getElementById('coinsEarned').textContent = gameState.coinsThisRound;
    document.getElementById('highScoreDisplay').textContent = gameState.highScore;
    document.getElementById('gameOverScreen').classList.add('active');
}

function updateUI() {
    document.getElementById('score').textContent = gameState.score;
    document.getElementById('coins').textContent = gameState.coins;
}

// ==================== LEADERBOARD ====================

function updateLeaderboard(score) {
    let leaderboard = localStorage.getItem('leaderboard')
        ? JSON.parse(localStorage.getItem('leaderboard'))
        : [];
    leaderboard.push(score);
    leaderboard.sort((a, b) => b - a);
    leaderboard = leaderboard.slice(0, 5);
    localStorage.setItem('leaderboard', JSON.stringify(leaderboard));
}

function displayLeaderboard() {
    const leaderboard = localStorage.getItem('leaderboard')
        ? JSON.parse(localStorage.getItem('leaderboard'))
        : [];
    const el = document.getElementById('leaderboard');
    el.innerHTML = '';
    if (leaderboard.length === 0) {
        el.innerHTML = '<p style="color: #999; padding: 20px;">No scores yet!</p>';
        return;
    }
    leaderboard.forEach((score, i) => {
        const entry = document.createElement('div');
        entry.className = 'leaderboard-entry';
        entry.innerHTML = `<span class="leaderboard-rank">#${i + 1}</span><span class="leaderboard-score">${score} pts</span>`;
        el.appendChild(entry);
    });
}

// ==================== SHOP ====================

function displayShop() {
    const grid = document.getElementById('skinsGrid');
    grid.innerHTML = '';
    document.getElementById('walletCoins').textContent = gameState.walletCoins;
    Object.entries(SKINS).forEach(([key, skin]) => {
        const card = document.createElement('div');
        card.className = 'skin-card';
        if (gameState.ownedSkins.includes(key)) card.classList.add('owned');
        if (gameState.selectedSkin === key) card.classList.add('selected');
        const isOwned = gameState.ownedSkins.includes(key);
        let btnText = 'Buy', btnClass = '';
        if (isOwned && gameState.selectedSkin === key) {
            btnText = '✓ Selected';
            btnClass = 'selected';
        } else if (isOwned) {
            btnText = 'Select';
            btnClass = 'owned';
        }
        card.innerHTML = `
            <div class="skin-name">${skin.name}</div>
            <div class="skin-price">${isOwned ? '✓ Owned' : '💰 ' + skin.price}</div>
            <div class="skin-preview" style="background: ${skin.color}; box-shadow: 0 0 15px ${skin.eyeColor};"></div>
            <button class="skin-btn ${btnClass}" onclick="handleSkinAction('${key}', ${isOwned})">${btnText}</button>
        `;
        grid.appendChild(card);
    });
}

function handleSkinAction(skinKey, isOwned) {
    if (isOwned) {
        gameState.selectedSkin = skinKey;
        localStorage.setItem('selectedSkin', skinKey);
        displayShop();
    } else {
        const price = SKINS[skinKey].price;
        if (gameState.walletCoins >= price) {
            gameState.walletCoins -= price;
            gameState.ownedSkins.push(skinKey);
            gameState.selectedSkin = skinKey;
            localStorage.setItem('walletCoins', gameState.walletCoins);
            localStorage.setItem('ownedSkins', JSON.stringify(gameState.ownedSkins));
            localStorage.setItem('selectedSkin', skinKey);
            displayShop();
        } else {
            alert('❌ Not enough coins! Keep playing to earn more.');
        }
    }
}

// ==================== AUDIO ====================

const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
const sounds = {
    flap: { freq: 800, dur: 0.1 },
    coin: { freq: 1200, dur: 0.15 },
    score: { freq: 600, dur: 0.2 },
    death: { freq: 300, dur: 0.3 },
};

function playSound(name) {
    if (!sounds[name]) return;
    const s = sounds[name];
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.frequency.value = s.freq;
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + s.dur);
    osc.start(audioCtx.currentTime);
    osc.stop(audioCtx.currentTime + s.dur);
}

// ==================== EVENT LISTENERS ====================

document.getElementById('startBtn').addEventListener('click', startGame);
document.getElementById('restartBtn').addEventListener('click', () => {
    document.getElementById('gameOverScreen').classList.remove('active');
    startGame();
});
document.getElementById('menuBtn').addEventListener('click', () => {
    document.getElementById('gameOverScreen').classList.remove('active');
    document.getElementById('startScreen').classList.add('active');
});
document.getElementById('shopBtn').addEventListener('click', () => {
    displayShop();
    document.getElementById('startScreen').classList.remove('active');
    document.getElementById('shopScreen').classList.add('active');
});
document.getElementById('backBtn').addEventListener('click', () => {
    document.getElementById('shopScreen').classList.remove('active');
    document.getElementById('startScreen').classList.add('active');
    displayLeaderboard();
    document.getElementById('startHighScore').textContent = gameState.highScore;
    document.getElementById('startWallet').textContent = gameState.walletCoins;
});

document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && gameState.isRunning) {
        e.preventDefault();
        player.flap();
    }
});

canvas.addEventListener('click', () => {
    if (gameState.isRunning) player.flap();
});

document.addEventListener('touchstart', () => {
    if (gameState.isRunning) player.flap();
});

// ==================== INIT ====================

canvas.width = CONFIG.WIDTH;
canvas.height = CONFIG.HEIGHT;
displayLeaderboard();
document.getElementById('startHighScore').textContent = gameState.highScore;
document.getElementById('startWallet').textContent = gameState.walletCoins;
gameLoop();
