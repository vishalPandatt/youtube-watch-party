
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

// Generate unique room ID
function generateRoomId() {
  let roomId;

  do {
    roomId = Math.random()
      .toString(36)
      .substring(2, 8)
      .toUpperCase();
  } while (rooms[roomId]);

  return roomId;
}

// Check playback permission
function canControlPlayback(socket) {
  const room = rooms[socket.data.roomId];

  if (!room) return false;

  const participant = room.participants.find(
    (user) => user.userId === socket.id
  );

  return (
    participant &&
    (participant.role === "Host" ||
      participant.role === "Moderator")
  );
}

// SOCKET CONNECTION
io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  // 1. CREATE ROOM
  socket.on("create_room", ({ username }) => {
    if (socket.data.roomId) return;

    if (typeof username !== "string" || !username.trim()) {
      socket.emit("error_message", "Invalid username");
      return;
    }

    const roomId = generateRoomId();

    rooms[roomId] = {
      host: socket.id,
      participants: [
        {
          userId: socket.id,
          username: username.trim(),
          role: "Host",
        },
      ],
    };

    socket.join(roomId);

    socket.data.roomId = roomId;
    socket.data.username = username.trim();
    socket.data.role = "Host";

    socket.emit("room_created", {
      roomId,
      participants: rooms[roomId].participants,
    });

    console.log(`${username} created room ${roomId}`);
  });

  // 2. JOIN ROOM
  socket.on("join_room", ({ roomId, username }) => {
    if (socket.data.roomId) return;

    if (
      typeof username !== "string" ||
      !username.trim() ||
      typeof roomId !== "string"
    ) {
      socket.emit("error_message", "Invalid username or room ID");
      return;
    }

    roomId = roomId.trim().toUpperCase();

    const room = rooms[roomId];

    if (!room) {
      socket.emit("error_message", "Room not found!");
      return;
    }

    const participant = {
      userId: socket.id,
      username: username.trim(),
      role: "Participant",
    };

    room.participants.push(participant);

    socket.join(roomId);

    socket.data.roomId = roomId;
    socket.data.username = username.trim();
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

  // 3. HOST ASSIGNS ROLE
  socket.on("assign_role", ({ userId, role }) => {
    const roomId = socket.data.roomId;
    const room = rooms[roomId];

    if (!room || room.host !== socket.id) {
      socket.emit(
        "error_message",
        "Only Host can assign roles"
      );
      return;
    }

    if (!["Moderator", "Participant"].includes(role)) {
      socket.emit("error_message", "Invalid role");
      return;
    }

    const participant = room.participants.find(
      (user) => user.userId === userId
    );

    if (!participant || userId === room.host) {
      socket.emit("error_message", "Invalid participant");
      return;
    }

    participant.role = role;

    const targetSocket = io.sockets.sockets.get(userId);

    if (targetSocket) {
      targetSocket.data.role = role;
    }

    io.to(roomId).emit("role_assigned", {
      userId,
      role,
      participants: room.participants,
    });

    console.log(`${participant.username} is now ${role}`);
  });

  // 4. PLAY VIDEO
  socket.on("play", () => {
    if (!canControlPlayback(socket)) {
      socket.emit("error_message", "Permission denied");
      return;
    }

    io.to(socket.data.roomId).emit("play");
  });

  // 5. PAUSE VIDEO
  socket.on("pause", () => {
    if (!canControlPlayback(socket)) {
      socket.emit("error_message", "Permission denied");
      return;
    }

    io.to(socket.data.roomId).emit("pause");
  });

  // 6. SEEK VIDEO
  socket.on("seek", ({ time }) => {
    if (!canControlPlayback(socket)) {
      socket.emit("error_message", "Permission denied");
      return;
    }

    if (!Number.isFinite(time) || time < 0) {
      socket.emit("error_message", "Invalid seek position");
      return;
    }

    io.to(socket.data.roomId).emit("seek", { time });
  });

  // 7. CHANGE VIDEO
  socket.on("change_video", ({ videoId }) => {
    if (!canControlPlayback(socket)) {
      socket.emit("error_message", "Permission denied");
      return;
    }

    if (
      typeof videoId !== "string" ||
      !/^[a-zA-Z0-9_-]{11}$/.test(videoId)
    ) {
      socket.emit("error_message", "Invalid YouTube video ID");
      return;
    }

    io.to(socket.data.roomId).emit("change_video", {
      videoId,
    });
  });

  // 8. DISCONNECT
  socket.on("disconnect", () => {
    const roomId = socket.data.roomId;

    if (roomId && rooms[roomId]) {
      const room = rooms[roomId];

      if (room.host === socket.id) {
        io.to(roomId).emit(
          "room_closed",
          "Host disconnected. Room closed."
        );

        delete rooms[roomId];

        console.log(`Room ${roomId} closed`);
      } else {
        room.participants = room.participants.filter(
          (user) => user.userId !== socket.id
        );

        io.to(roomId).emit(
          "participants_updated",
          room.participants
        );

        console.log(`${socket.data.username} left ${roomId}`);
      }
    }

    console.log("User disconnected:", socket.id);
  });

  socket.on("seek", (data) => {
  if (!canControlPlayback(socket)) {
    socket.emit("error_message", "You cannot control playback");
    return;
  }

  const time = Number(data?.time);

  if (!Number.isFinite(time) || time < 0) {
    return;
  }

  const roomId = socket.data.roomId;

  socket.to(roomId).emit("seek", { time });
});

});

// START SERVER
const PORT = 5000;

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
