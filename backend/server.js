
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

const app = express();

const allowedOrigins = [
  "http://localhost:5173",
  process.env.CLIENT_URL,
].filter(Boolean);

app.use(cors({ origin: allowedOrigins, methods: ["GET", "POST"] }));
app.use(express.json());

const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: allowedOrigins, methods: ["GET", "POST"] },
});

// Temporary in-memory room storage
const rooms = {};

app.get("/", (req, res) => {
  res.send("Watch Party Server Running!");
});

function generateRoomId() {
  let roomId;

  do {
    roomId = Math.random().toString(36).substring(2, 8).toUpperCase();
  } while (rooms[roomId]);

  return roomId;
}

function canControlPlayback(socket) {
  const room = rooms[socket.data.roomId];
  if (!room) return false;

  const participant = room.participants.find(
    (user) => user.userId === socket.id
  );

  return (
    participant &&
    (participant.role === "Host" || participant.role === "Moderator")
  );
}

function isValidVideoId(videoId) {
  return (
    typeof videoId === "string" &&
    /^[a-zA-Z0-9_-]{11}$/.test(videoId)
  );
}

function performApprovedAction(roomId, action, payload) {
  if (action === "play" || action === "pause") {
    io.to(roomId).emit(action);
  } else if (action === "seek") {
    io.to(roomId).emit("seek", { time: payload.time });
  } else if (action === "change_video") {
    io.to(roomId).emit("change_video", {
      videoId: payload.videoId,
    });
  }
}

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
        { userId: socket.id, username: cleanUsername, role: "Host" },
      ],
      pendingRequests: [],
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
    io.to(roomId).emit("participants_updated", room.participants);

    console.log(`${cleanUsername} joined room ${roomId}`);
  });

  // 3. HOST ASSIGNS ROLE
  socket.on("assign_role", (data) => {
    const userId = data?.userId;
    const role = data?.role;
    const roomId = socket.data.roomId;
    const room = rooms[roomId];

    if (!room || room.host !== socket.id) {
      socket.emit("error_message", "Only Host can assign roles");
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
    if (targetSocket) targetSocket.data.role = role;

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
      socket.emit("error_message", "Only Host can remove participants");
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

    room.pendingRequests = room.pendingRequests.filter(
      (request) => request.userId !== userId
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

    io.to(roomId).emit("participants_updated", room.participants);
    io.to(roomId).emit("pending_requests_updated", room.pendingRequests);

    console.log(`${participant.username} was removed from ${roomId}`);
  });

  // 5. PARTICIPANT REQUESTS AN ACTION
  socket.on("request_action", (data) => {
    const roomId = socket.data.roomId;
    const room = rooms[roomId];

    if (!room || socket.data.role !== "Participant") {
      socket.emit("error_message", "Only Participants need to request approval");
      return;
    }

    const action = data?.action;
    const payload = data?.payload || {};

    if (!["play", "pause", "seek", "change_video"].includes(action)) {
      socket.emit("error_message", "Invalid requested action");
      return;
    }

    if (action === "seek") {
      const time = Number(payload.time);

      if (!Number.isFinite(time) || time < 0) {
        socket.emit("error_message", "Invalid seek position");
        return;
      }

      payload.time = time;
    }

    if (action === "change_video" && !isValidVideoId(payload.videoId)) {
      socket.emit("error_message", "Invalid YouTube video ID");
      return;
    }

    const request = {
      requestId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      userId: socket.id,
      username: socket.data.username,
      action,
      payload,
    };

    room.pendingRequests.push(request);

    io.to(roomId).emit("pending_requests_updated", room.pendingRequests);
    socket.emit("request_sent", "Your request was sent for approval.");

    console.log(
      `${socket.data.username} requested ${action} in room ${roomId}`
    );
  });

  // 6. HOST OR MODERATOR APPROVES / REJECTS
  socket.on("respond_to_request", (data) => {
    const roomId = socket.data.roomId;
    const room = rooms[roomId];

    if (!room || !canControlPlayback(socket)) {
      socket.emit("error_message", "Only Host or Moderator can respond");
      return;
    }

    const requestId = data?.requestId;
    const approved = data?.approved;

    if (typeof approved !== "boolean") {
      socket.emit("error_message", "Invalid approval response");
      return;
    }

    const requestIndex = room.pendingRequests.findIndex(
      (request) => request.requestId === requestId
    );

    if (requestIndex === -1) {
      socket.emit("error_message", "Request not found");
      return;
    }

    const [request] = room.pendingRequests.splice(requestIndex, 1);

    if (approved) {
      performApprovedAction(roomId, request.action, request.payload);

      io.to(request.userId).emit(
        "request_result",
        `Your ${request.action} request was approved.`
      );
    } else {
      io.to(request.userId).emit(
        "request_result",
        `Your ${request.action} request was rejected.`
      );
    }

    io.to(roomId).emit("pending_requests_updated", room.pendingRequests);

    console.log(
      `${request.action} request ${approved ? "approved" : "rejected"}`
    );
  });

  // 7. PLAY VIDEO
  socket.on("play", () => {
    if (!canControlPlayback(socket)) {
      socket.emit("error_message", "Permission denied");
      return;
    }

    socket.to(socket.data.roomId).emit("play");
  });

  // 8. PAUSE VIDEO
  socket.on("pause", () => {
    if (!canControlPlayback(socket)) {
      socket.emit("error_message", "Permission denied");
      return;
    }

    socket.to(socket.data.roomId).emit("pause");
  });

  // 9. SEEK VIDEO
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

  // 10. CHANGE VIDEO
  socket.on("change_video", (data) => {
    if (!canControlPlayback(socket)) {
      socket.emit("error_message", "Permission denied");
      return;
    }

    const videoId = data?.videoId;

    if (!isValidVideoId(videoId)) {
      socket.emit("error_message", "Invalid YouTube video ID");
      return;
    }

    io.to(socket.data.roomId).emit("change_video", { videoId });
    console.log(`Video changed to: ${videoId}`);
  });

  // 11. DISCONNECT
  socket.on("disconnect", () => {
    const roomId = socket.data.roomId;

    if (roomId && rooms[roomId]) {
      const room = rooms[roomId];

      if (room.host === socket.id) {
        io.to(roomId).emit("room_closed", "Host disconnected. Room closed.");
        delete rooms[roomId];
        console.log(`Room ${roomId} closed`);
      } else {
        room.participants = room.participants.filter(
          (user) => user.userId !== socket.id
        );

        room.pendingRequests = room.pendingRequests.filter(
          (request) => request.userId !== socket.id
        );

        io.to(roomId).emit("participants_updated", room.participants);
        io.to(roomId).emit("pending_requests_updated", room.pendingRequests);

        console.log(`${socket.data.username} left ${roomId}`);
      }
    }

    console.log("User disconnected:", socket.id);
  });
});

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
