
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

const app = express();

const allowedOrigins = [
  "http://localhost:5173",
  process.env.CLIENT_URL,
].filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
    methods: ["GET", "POST"],
  })
);

app.use(express.json());

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"],
  },
});

// Temporary in-memory room storage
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

// Socket connection
io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  // 1. CREATE ROOM
  socket.on("create_room", (data) => {
    if (socket.data.roomId) return;

    const username = data?.username;

    if (typeof username !== "string" || !username.trim()) {
      socket.emit("error_message", "Invalid username");
      return;
    }

    const cleanUsername = username.trim();
    const roomId = generateRoomId();

    rooms[roomId] = {
      host: socket.id,
      participants: [
        {
          userId: socket.id,
          username: cleanUsername,
          role: "Host",
        },
      ],
    };

    socket.join(roomId);

    socket.data.roomId = roomId;
    socket.data.username = cleanUsername;
    socket.data.role = "Host";

    socket.emit("room_created", {
      roomId,
      participants: rooms[roomId].participants,
    });

    console.log(`${cleanUsername} created room ${roomId}`);
  });

  // 2. JOIN ROOM
  socket.on("join_room", (data) => {
    if (socket.data.roomId) return;

    const username = data?.username;
    let roomId = data?.roomId;

    if (
      typeof username !== "string" ||
      !username.trim() ||
      typeof roomId !== "string"
    ) {
      socket.emit("error_message", "Invalid username or room ID");
      return;
    }

    roomId = roomId.trim().toUpperCase();

    const cleanUsername = username.trim();
    const room = rooms[roomId];

    if (!room) {
      socket.emit("error_message", "Room not found!");
      return;
    }

    const participant = {
      userId: socket.id,
      username: cleanUsername,
      role: "Participant",
    };

    room.participants.push(participant);

    socket.join(roomId);

    socket.data.roomId = roomId;
    socket.data.username = cleanUsername;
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

    console.log(`${cleanUsername} joined room ${roomId}`);
  });

  // 3. HOST ASSIGNS ROLE
  socket.on("assign_role", (data) => {
    const userId = data?.userId;
    const role = data?.role;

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

  // 4. REMOVE PARTICIPANT
  socket.on("remove_participant", (data) => {
    const userId = data?.userId;
    const roomId = socket.data.roomId;
    const room = rooms[roomId];

    if (!room || room.host !== socket.id) {
      socket.emit(
        "error_message",
        "Only Host can remove participants"
      );
      return;
    }

    if (!userId || userId === socket.id) {
      socket.emit("error_message", "Invalid participant");
      return;
    }

    const participant = room.participants.find(
      (user) => user.userId === userId
    );

    if (!participant) {
      socket.emit("error_message", "Participant not found");
      return;
    }

    const targetSocket = io.sockets.sockets.get(userId);

    room.participants = room.participants.filter(
      (user) => user.userId !== userId
    );

    if (targetSocket) {
      targetSocket.emit(
        "removed_from_room",
        "Host removed you from the room."
      );

      targetSocket.leave(roomId);
      targetSocket.data.roomId = null;
      targetSocket.data.role = null;
    }

    io.to(roomId).emit(
      "participants_updated",
      room.participants
    );

    console.log(`${participant.username} was removed from ${roomId}`);
  });

  // 5. PLAY VIDEO
  socket.on("play", () => {
    if (!canControlPlayback(socket)) {
      socket.emit("error_message", "Permission denied");
      return;
    }

    socket.to(socket.data.roomId).emit("play");
  });

  // 6. PAUSE VIDEO
  socket.on("pause", () => {
    if (!canControlPlayback(socket)) {
      socket.emit("error_message", "Permission denied");
      return;
    }

    socket.to(socket.data.roomId).emit("pause");
  });

  // 7. SEEK VIDEO
  socket.on("seek", (data) => {
    if (!canControlPlayback(socket)) {
      socket.emit("error_message", "Permission denied");
      return;
    }

    const time = Number(data?.time);

    if (!Number.isFinite(time) || time < 0) {
      socket.emit("error_message", "Invalid seek position");
      return;
    }

    socket.to(socket.data.roomId).emit("seek", { time });
  });

  // 8. CHANGE VIDEO
  socket.on("change_video", (data) => {
    if (!canControlPlayback(socket)) {
      socket.emit("error_message", "Permission denied");
      return;
    }

    const videoId = data?.videoId;

    if (
      typeof videoId !== "string" ||
      !/^[a-zA-Z0-9_-]{11}$/.test(videoId)
    ) {
      socket.emit("error_message", "Invalid YouTube video ID");
      return;
    }

    // Broadcast to everyone, including the Host
    io.to(socket.data.roomId).emit("change_video", {
      videoId,
    });

    console.log(`Video changed to: ${videoId}`);
  });

  // 9. DISCONNECT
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
});

// Render PORT
const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
