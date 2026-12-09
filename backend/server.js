
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

const app = express();

app.use(cors());
app.use(express.json());

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST"],
  },
});

// Temporary room storage
const rooms = {};

app.get("/", (req, res) => {
  res.send("Watch Party Server Running!");
});

// Generate unique room code
function generateRoomId() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  // CREATE ROOM
  socket.on("create_room", ({ username }) => {
    if (socket.data.roomId) return;

    const roomId = generateRoomId();

    rooms[roomId] = {
      host: socket.id,
      participants: [
        {
          userId: socket.id,
          username,
          role: "Host",
        },
      ],
    };

    socket.join(roomId);

    socket.data.roomId = roomId;
    socket.data.username = username;
    socket.data.role = "Host";

    socket.emit("room_created", {
      roomId,
      participants: rooms[roomId].participants,
    });

    console.log(`${username} created room ${roomId}`);
  });

  // JOIN ROOM
  socket.on("join_room", ({ roomId, username }) => {
    if (socket.data.roomId) return;

    const room = rooms[roomId];

    if (!room) {
      socket.emit("error_message", "Room not found!");
      return;
    }

    const participant = {
      userId: socket.id,
      username,
      role: "Participant",
    };

    room.participants.push(participant);

    socket.join(roomId);

    socket.data.roomId = roomId;
    socket.data.username = username;
    socket.data.role = "Participant";

    socket.emit("room_joined", {
      roomId,
      participants: room.participants,
    });

    socket.to(roomId).emit("user_joined", participant);

    io.to(roomId).emit(
      "participants_updated",
      room.participants
    );

    console.log(`${username} joined room ${roomId}`);
  });

  // DISCONNECT
  socket.on("disconnect", () => {
    const roomId = socket.data.roomId;

    if (roomId && rooms[roomId]) {
      const room = rooms[roomId];

      if (room.host === socket.id) {
        io.to(roomId).emit("room_closed", "Host disconnected");
        delete rooms[roomId];
      } else {
        room.participants = room.participants.filter(
          (user) => user.userId !== socket.id
        );

        io.to(roomId).emit(
          "participants_updated",
          room.participants
        );
      }
    }

    console.log("User disconnected:", socket.id);
  });
});

const PORT = 5000;

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
