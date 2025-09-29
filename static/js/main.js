(function(){
  var socket = io();
  var game = new Chess();
  var board = null;
  var room = window.ROOM_ID || null;

  if (room) {
    socket.emit("join", {room: room});
  }

  socket.on("status", function(data){
    document.getElementById("status").innerText = data.msg;
  });

  socket.on("move", function(data){
    game.load(data.fen);
    board.position(game.fen());
  });

  socket.on("chat", function(data){
    var box = document.getElementById("chat-box");
    var li = document.createElement("li");
    li.innerText = data.msg;
    box.appendChild(li);
  });

  function onDrop(source, target) {
    var move = game.move({from: source, to: target});
    if (move === null) return "snapback";
    socket.emit("move", {room: room, move: source+target});
  }

  board = Chessboard("board", {
    draggable: true,
    position: "start",
    onDrop: onDrop
  });

  document.getElementById("chat-btn").onclick = function(){
    var msg = document.getElementById("chat-input").value;
    socket.emit("chat", {room: room, msg: msg});
    document.getElementById("chat-input").value = "";
  };
})();
