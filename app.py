from flask import Flask, render_template, request, redirect, url_for, session
from flask_socketio import SocketIO, join_room, leave_room, emit
import chess   # thư viện kiểm tra luật cờ vua

app = Flask(__name__)
app.secret_key = "supersecretkey"
socketio = SocketIO(app)

# Bộ nhớ tạm
users = {}   # {username: password}
rooms = {}   # {room_id: {"players": [], "roles": {}, "chat": [], "moves": [], "game_type": str, "board": chess.Board() | None}}

# ---------------- Trang chủ ----------------
@app.route("/")
def index():
    if "username" in session:
        return redirect(url_for("lobby"))
    return redirect(url_for("login"))

# ---------------- Đăng ký ----------------
@app.route("/register", methods=["GET", "POST"])
def register():
    if request.method == "POST":
        username = request.form["username"]
        password = request.form["password"]
        if username in users:
            return "Tài khoản đã tồn tại!"
        users[username] = password
        return redirect(url_for("login"))
    return render_template("register.html")

# ---------------- Đăng nhập ----------------
@app.route("/login", methods=["GET", "POST"])
def login():
    if request.method == "POST":
        username = request.form["username"]
        password = request.form["password"]
        if username in users and users[username] == password:
            session["username"] = username
            return redirect(url_for("lobby"))
        return "Sai tài khoản hoặc mật khẩu!"
    return render_template("login.html")

# ---------------- Đăng xuất ----------------
@app.route("/logout")
def logout():
    session.pop("username", None)
    return redirect(url_for("login"))

# ---------------- Sảnh ----------------
@app.route("/lobby")
def lobby():
    if "username" not in session:
        return redirect(url_for("login"))
    return render_template("lobby.html", rooms=rooms)

# ---------------- Tạo phòng ----------------
@app.route("/create_room", methods=["GET", "POST"])
def create_room():
    if "username" not in session:
        return redirect(url_for("login"))

    if request.method == "POST":
        room_id = request.form["room_id"]
        game_type = request.form["game_type"]

        if room_id not in rooms:
            roles = {}
            if game_type == "chess":
                roles = {"Trắng": session["username"], "Đen": None}
            elif game_type == "xiangqi":
                roles = {"Đỏ": session["username"], "Đen": None}

            rooms[room_id] = {
                "players": [session["username"]],
                "roles": roles,
                "chat": [],
                "moves": [],
                "game_type": game_type,
                "board": chess.Board() if game_type == "chess" else None
            }
            return redirect(url_for("room", room_id=room_id))
        else:
            return "Phòng đã tồn tại!"
    return render_template("create_room.html")

# ---------------- Join phòng ----------------
@app.route("/join_room", methods=["GET", "POST"])
def join_room_page():
    if request.method == "POST":
        room_id = request.form.get("room_id")
        if room_id:
            return redirect(url_for("room", room_id=room_id))
    return render_template("join_room.html")

# ---------------- Trang phòng ----------------
@app.route("/room/<room_id>")
def room(room_id):
    if "username" not in session:
        return redirect(url_for("login"))
    if room_id not in rooms:
        return "Phòng không tồn tại!"

    current_user = session["username"]
    room_data = rooms[room_id]
    players = room_data["players"]
    roles = room_data["roles"]

    if current_user not in players:
        players.append(current_user)
        for k in roles:
            if roles[k] is None:
                roles[k] = current_user
                break

    role = "guest"
    for k, v in roles.items():
        if v == current_user:
            role = k

    # chọn template
    if room_data["game_type"] == "chess":
        template = "room_chess.html"
    elif room_data["game_type"] == "xiangqi":
        template = "room_xiangqi.html"
    else:
        template = "room.html"

    return render_template(
        template,
        room_id=room_id,
        username=current_user,
        role=role
    )

# ---------------- SocketIO ----------------
@socketio.on("join_room")
def handle_join(data):
    room_id = data["room"]
    user = data["username"]
    join_room(room_id)

    emit("chat", {"user": "SYSTEM", "msg": f"{user} đã vào phòng."}, to=room_id)

    room = rooms[room_id]
    if room["game_type"] == "chess":
        board = room["board"]
        emit("board_state", {
            "fen": board.fen() if board else None,
            "moves": room["moves"],
            "turn": "Trắng" if board and board.turn else "Đen"
        }, to=request.sid)
    elif room["game_type"] == "xiangqi":
        emit("board_state", {"moves": room["moves"]}, to=request.sid)

@socketio.on("chat")
def handle_chat(data):
    room_id = data["room"]
    msg = {"user": data["user"], "msg": data["msg"]}
    rooms[room_id]["chat"].append(msg)
    emit("chat", msg, to=room_id)

@socketio.on("move")
def handle_move(data):
    room_id = data["room"]
    game_type = rooms[room_id]["game_type"]

    if game_type == "chess":
        board = rooms[room_id]["board"]
        move_uci = data["from"] + data["to"]
        try:
            move = chess.Move.from_uci(move_uci)
            current_turn = "Trắng" if board.turn else "Đen"
            if data.get("role") != current_turn:
                emit("chat", {"user": "SYSTEM", "msg": f"Không phải lượt của bạn ({current_turn} đi)."}, to=request.sid)
                return

            if move in board.legal_moves:
                board.push(move)
                move_data = {
                    "from": data["from"],
                    "to": data["to"],
                    "fen": board.fen(),
                    "turn": "Trắng" if board.turn else "Đen"
                }
                rooms[room_id]["moves"].append(move_data)
                emit("move", move_data, to=room_id)

                if board.is_checkmate():
                    emit("chat", {"user": "SYSTEM", "msg": "Chiếu hết!"}, to=room_id)
                elif board.is_stalemate():
                    emit("chat", {"user": "SYSTEM", "msg": "Hòa cờ!"}, to=room_id)
            else:
                emit("chat", {"user": "SYSTEM", "msg": "Nước đi không hợp lệ!"}, to=request.sid)
        except Exception as e:
            emit("chat", {"user": "SYSTEM", "msg": f"Lỗi: {str(e)}"}, to=request.sid)

    elif game_type == "xiangqi":
        from_idx = data["from"]
        to_idx = data["to"]
        role = data.get("role")
        moves = rooms[room_id]["moves"]

        current_turn = "Đỏ" if len(moves) % 2 == 0 else "Đen"
        if role != current_turn:
            emit("chat", {"user": "SYSTEM", "msg": f"Không phải lượt của bạn ({current_turn} đi)."}, to=request.sid)
            return

        move_data = {
            "from": from_idx,
            "to": to_idx,
            "turn": "Đỏ" if current_turn == "Đen" else "Đen"
        }
        moves.append(move_data)
        emit("move", move_data, to=room_id)

@socketio.on("leave")
def handle_leave(data):
    room_id = data["room"]
    user = data["user"]
    if user in rooms[room_id]["players"]:
        rooms[room_id]["players"].remove(user)
        roles = rooms[room_id]["roles"]
        for k in list(roles.keys()):
            if roles[k] == user:
                roles[k] = None
    leave_room(room_id)
    emit("chat", {"user": "SYSTEM", "msg": f"{user} đã rời phòng."}, to=room_id)

if __name__ == "__main__":
    socketio.run(app, debug=True)
