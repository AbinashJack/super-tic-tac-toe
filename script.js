const gameContainer = document.getElementById('game-container');
const status = document.getElementById('status');
const resetBtn = document.getElementById('reset');
let currentPlayer = 'X';
let activeBoard = null;
let smallBoards = Array(9).fill(null).map(() => Array(9).fill(''));
let bigBoard = Array(9).fill('');
let gameOver = false;

// --- Computer opponent (plays O) ---
const modeSelect = document.getElementById('mode');
const COMPUTER = 'O';
const HUMAN = 'X';
let vsComputer = false;
let computerTimer = null;

const WIN_LINES = [
    [0,1,2], [3,4,5], [6,7,8], // Rows
    [0,3,6], [1,4,7], [2,5,8], // Columns
    [0,4,8], [2,4,6]           // Diagonals
];

function hasLine(cells, player) {
    return WIN_LINES.some(w => w.every(i => cells[i] === player));
}

// Would `player` win this small board by playing `cellIdx` in it?
function winsSmallBoard(boardIdx, cellIdx, player) {
    const cells = smallBoards[boardIdx].slice();
    cells[cellIdx] = player;
    return hasLine(cells, player);
}

// Can `player` win this small board in one move?
function canWinBoardNow(boardIdx, player) {
    if (bigBoard[boardIdx]) return false;
    return smallBoards[boardIdx].some((c, i) => c === '' && winsSmallBoard(boardIdx, i, player));
}

function legalMoves() {
    const moves = [];
    for (let b = 0; b < 9; b++) {
        if (isBoardFinished(b) || (activeBoard !== null && activeBoard !== b)) continue;
        for (let c = 0; c < 9; c++) {
            if (smallBoards[b][c] === '') moves.push([b, c]);
        }
    }
    return moves;
}

// Score a move with simple rules: win boards, block wins, and avoid
// sending the opponent somewhere good for them.
function scoreMove(b, c) {
    let score = Math.random(); // small tie-breaker so it isn't predictable
    const winsBoard = winsSmallBoard(b, c, COMPUTER);

    if (winsBoard) {
        const big = bigBoard.slice();
        big[b] = COMPUTER;
        if (hasLine(big, COMPUTER)) return 1e6;   // wins the whole game
        score += 100;
        if (b === 4) score += 20;                 // centre board is worth more
    }
    if (winsSmallBoard(b, c, HUMAN)) score += 60;  // block the human's board win

    // Prefer the centre and corners of a small board
    if (c === 4) score += 4;
    else if ([0, 2, 6, 8].includes(c)) score += 2;

    // Where does this move send the human?
    const targetFinished = c === b ? (winsBoard || smallBoards[b].filter(x => x === '').length === 1)
                                   : isBoardFinished(c);
    if (targetFinished) score -= 40;               // free choice for the human
    else if (canWinBoardNow(c, HUMAN)) score -= 80; // sends them to a board they can win

    return score;
}

function computerMove() {
    computerTimer = null;
    if (gameOver || currentPlayer !== COMPUTER) return;
    const moves = legalMoves();
    if (!moves.length) return;
    let best = moves[0], bestScore = -Infinity;
    for (const [b, c] of moves) {
        const s = scoreMove(b, c);
        if (s > bestScore) { bestScore = s; best = [b, c]; }
    }
    makeMove(best[0], best[1], true);
}

function isComputerTurn() {
    return vsComputer && currentPlayer === COMPUTER && !gameOver;
}

function turnText() {
    const where = activeBoard === null ? 'Any' : activeBoard + 1;
    const who = isComputerTurn() ? `${currentPlayer}'s turn (computer)` : `${currentPlayer}'s turn`;
    return `${who} | ${where}`;
}

// --- Simple sound helper using Web Audio API ---
const AudioCtx = window.AudioContext || window.webkitAudioContext;
const audioCtx = AudioCtx ? new AudioCtx() : null;

function playTone(frequency = 440, type = 'sine', duration = 0.08, gain = 0.08) {
    if (!audioCtx) return;
    // browsers start audio suspended until the user interacts with the page
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type;
    o.frequency.value = frequency;
    g.gain.value = gain;
    o.connect(g);
    g.connect(audioCtx.destination);
    o.start();
    o.stop(audioCtx.currentTime + duration);
}

function playMoveSound() { playTone(880, 'sine', 0.06, 0.06); }
function playInvalidSound() { playTone(220, 'square', 0.12, 0.06); }
function playSmallWinSound() { playTone(660, 'triangle', 0.18, 0.09); }
function playBigWinSound() { playTone(1320, 'sawtooth', 0.4, 0.14); }
function playResetSound() { playTone(520, 'sine', 0.12, 0.08); }

// Create the game board
function initBoard() {
    gameContainer.innerHTML = '';
    for (let i = 0; i < 9; i++) {
        const board = document.createElement('div');
        board.className = 'small-board';
        board.dataset.index = i;
        for (let j = 0; j < 9; j++) {
            const cell = document.createElement('div');
            cell.className = 'cell';
            cell.dataset.index = j;
            cell.onclick = () => makeMove(i, j);
            board.appendChild(cell);
        }
        gameContainer.appendChild(board);
    }
    updateBoards();
}

// Handle a move
function makeMove(boardIdx, cellIdx, byComputer = false) {
    // no moves after the game ends, and no clicks while the computer is thinking
    if (gameOver || (isComputerTurn() && !byComputer)) return;
    // invalid move checks
    if (bigBoard[boardIdx] || smallBoards[boardIdx][cellIdx] || (activeBoard !== null && activeBoard !== boardIdx)) {
        playInvalidSound();
        return;
    }

    // place move
    smallBoards[boardIdx][cellIdx] = currentPlayer;
    updateCell(boardIdx, cellIdx);
    playMoveSound();

    // did this small board get won?
    if (checkSmallWin(boardIdx)) {
        bigBoard[boardIdx] = currentPlayer;
        // fill all cells in that small board with the winner char
        for (let k = 0; k < 9; k++) smallBoards[boardIdx][k] = currentPlayer;
        // update DOM for all cells in that board
        const boardEl = document.querySelectorAll('.small-board')[boardIdx];
        Array.from(boardEl.children).forEach((c, idx) => {
            c.textContent = currentPlayer;
            c.classList.remove('disabled');
        });
        boardEl.classList.add('won');
        playSmallWinSound();
    }

    // next active board logic: if the target board is already won or full, the next player may play anywhere
    activeBoard = isBoardFinished(cellIdx) ? null : cellIdx;

    // check for overall win
    if (checkBigWin()) {
        gameOver = true;
        status.textContent = vsComputer
            ? (currentPlayer === COMPUTER ? 'Computer wins!' : 'You win!')
            : `${currentPlayer} wins!`;
        // highlight big win boards
        highlightBigWin(currentPlayer);
        disableAll();
        playBigWinSound();
        return;
    }

    // every small board is won or full and nobody won the big board: draw
    if (bigBoard.every((_, i) => isBoardFinished(i))) {
        gameOver = true;
        status.textContent = "It's a draw!";
        disableAll();
        playResetSound();
        return;
    }

    // switch player
    currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
    status.textContent = turnText();
    updateBoards();

    if (isComputerTurn()) {
        computerTimer = setTimeout(computerMove, 500);
    }
}

// Update a cell’s display
function updateCell(boardIdx, cellIdx) {
    const board = gameContainer.children[boardIdx];
    const cell = board.children[cellIdx];
    cell.textContent = smallBoards[boardIdx][cellIdx];
}

// Check for a small board win
function checkSmallWin(boardIdx) {
    const b = smallBoards[boardIdx];
    const wins = [
        [0,1,2], [3,4,5], [6,7,8], // Rows
        [0,3,6], [1,4,7], [2,5,8], // Columns
        [0,4,8], [2,4,6]           // Diagonals
    ];
    return wins.some(w => w.every(i => b[i] === currentPlayer));
}

// Check for a big board win
function checkBigWin() {
    const wins = [
        [0,1,2], [3,4,5], [6,7,8], // Rows
        [0,3,6], [1,4,7], [2,5,8], // Columns
        [0,4,8], [2,4,6]           // Diagonals
    ];
    return wins.some(w => w.every(i => bigBoard[i] === currentPlayer));
}

// A small board is finished when someone has won it or every cell is filled
function isBoardFinished(boardIdx) {
    return Boolean(bigBoard[boardIdx]) || smallBoards[boardIdx].every(c => c !== '');
}

// Update playable boards
function updateBoards() {
    Array.from(gameContainer.children).forEach((board, idx) => {
        const cells = board.children;
        Array.from(cells).forEach(cell => {
            cell.classList.toggle('disabled', bigBoard[idx] || (activeBoard !== null && activeBoard !== idx));
        });
    });
}

// Disable all cells
function disableAll() {
    document.querySelectorAll('.cell').forEach(cell => cell.classList.add('disabled'));
}

function highlightBigWin(winner) {
    // add a class to the overall game container to allow CSS animation
    // each won small board keeps the letter of the player who actually won it
    document.getElementById('game').classList.add('big-win');
}

// Reset the game
function resetGame() {
    if (computerTimer) { clearTimeout(computerTimer); computerTimer = null; }
    currentPlayer = 'X';
    activeBoard = null;
    gameOver = false;
    smallBoards = Array(9).fill(null).map(() => Array(9).fill(''));
    bigBoard = Array(9).fill('');
    status.textContent = turnText();
    // clear big-win class if present
    document.getElementById('game').classList.remove('big-win');
    playResetSound();
    initBoard();
}

// Set up event listener and start
resetBtn.onclick = resetGame;
modeSelect.onchange = () => {
    vsComputer = modeSelect.value === 'computer';
    resetGame();
};
vsComputer = modeSelect.value === 'computer'; // browsers may keep the last choice on reload
initBoard();