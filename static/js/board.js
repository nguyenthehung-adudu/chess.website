function renderBoard(type) {
    const board = document.getElementById("board");
    board.innerHTML = ""; // clear cũ

    if (type === "caro") {
        board.className = "caro-board";
        for (let i = 0; i < 15 * 15; i++) {
            const cell = document.createElement("div");
            cell.className = "cell";
            board.appendChild(cell);
        }
    } else if (type === "chess") {
        board.className = "chess-board";
        for (let i = 0; i < 8 * 8; i++) {
            const cell = document.createElement("div");
            cell.className = "cell";
            board.appendChild(cell);
        }
    } else if (type === "xiangqi") {
        board.className = "xiangqi-board";
        for (let i = 0; i < 9 * 10; i++) {
            const cell = document.createElement("div");
            cell.className = "cell";
            board.appendChild(cell);
        }
    }
}
