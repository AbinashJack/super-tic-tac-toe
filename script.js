const gameContainer = document.getElementById('game-container');
const status = document.getElementById('status');
const resetBtn = document.getElementById('reset');
let currentPlayer = 'X';
let activeBoard = null;
let smallBoards = Array(9).fill(null).map(() => Array(9).fill(''));
let bigBoard = Array(9).fill('');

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
function makeMove(boardIdx, cellIdx) {
    if (bigBoard[boardIdx] || smallBoards[boardIdx][cellIdx] || 
        (activeBoard !== null && activeBoard !== boardIdx)) {
        return;
    }

    smallBoards[boardIdx][cellIdx] = currentPlayer;
    updateCell(boardIdx, cellIdx);

    if (checkSmallWin(boardIdx)) {
        bigBoard[boardIdx] = currentPlayer;
        document.querySelectorAll('.small-board')[boardIdx].classList.add('won');
    }

    activeBoard = bigBoard[cellIdx] ? null : cellIdx;

    if (checkBigWin()) {
        status.textContent = `${currentPlayer} wins!`;
        disableAll();
        return;
    }

    currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
    status.textContent = `${currentPlayer}'s turn | ${activeBoard === null ? 'Any' : activeBoard + 1}`;
    updateBoards();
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

// Reset the game
function resetGame() {
    currentPlayer = 'X';
    activeBoard = null;
    smallBoards = Array(9).fill(null).map(() => Array(9).fill(''));
    bigBoard = Array(9).fill('');
    status.textContent = `${currentPlayer}'s turn | Any`;
    initBoard();
}

// Set up event listener and start
resetBtn.onclick = resetGame;
initBoard();