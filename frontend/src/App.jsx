
import { useEffect, useState, useRef } from "react";
import socket from "./socket/socket";
import YouTubePlayer from "./components/YouTubePlayer";

function App() {
  const [username, setUsername] = useState("");
  const [roomId, setRoomId] = useState("");
  const [currentRoom, setCurrentRoom] = useState("");
  const [participants, setParticipants] = useState([]);
  const [message, setMessage] = useState("");
  const [playbackStatus, setPlaybackStatus] = useState("Paused");

  const playerRef = useRef(null);

  // Store YouTube player instance
  const handlePlayerReady = (player) => {
    playerRef.current = player;
  };

  // Listen for server events
  useEffect(() => {
    const handleRoomCreated = (data) => {
      setCurrentRoom(data.roomId);
      setRoomId(data.roomId);
      setParticipants(data.participants);
      setMessage("Room created successfully!");
    };

    const handleRoomJoined = (data) => {
      setCurrentRoom(data.roomId);
      setParticipants(data.participants);
      setMessage("Joined room successfully!");
    };

    const handleParticipantsUpdated = (data) => {
      setParticipants(data);
    };

    const handleRoleAssigned = (data) => {
      setParticipants(data.participants);
      setMessage("Participant role updated successfully!");
    };

    const handleError = (data) => {
      setMessage(data);
    };

    const handleRoomClosed = (data) => {
      setMessage(data);
      setCurrentRoom("");
      setParticipants([]);
    };

    // Receive playback events from server
    // IMPORTANT: Do not emit events from these handlers.
    const handlePlay = () => {
      playerRef.current?.playVideo();
      setPlaybackStatus("Playing");
    };

    const handlePause = () => {
      playerRef.current?.pauseVideo();
      setPlaybackStatus("Paused");
    };

    socket.on("play", handlePlay);
    socket.on("pause", handlePause);
    socket.on("room_created", handleRoomCreated);
    socket.on("room_joined", handleRoomJoined);
    socket.on("participants_updated", handleParticipantsUpdated);
    socket.on("role_assigned", handleRoleAssigned);
    socket.on("error_message", handleError);
    socket.on("room_closed", handleRoomClosed);

    return () => {
      socket.off("play", handlePlay);
      socket.off("pause", handlePause);
      socket.off("room_created", handleRoomCreated);
      socket.off("room_joined", handleRoomJoined);
      socket.off("participants_updated", handleParticipantsUpdated);
      socket.off("role_assigned", handleRoleAssigned);
      socket.off("error_message", handleError);
      socket.off("room_closed", handleRoomClosed);
    };
  }, []);

  // CREATE ROOM
  const createRoom = () => {
    if (!username.trim()) {
      setMessage("Please enter your username");
      return;
    }

    socket.emit("create_room", {
      username: username.trim(),
    });
  };

  // JOIN ROOM
  const joinRoom = () => {
    if (!username.trim() || !roomId.trim()) {
      setMessage("Enter username and room ID");
      return;
    }

    socket.emit("join_room", {
      username: username.trim(),
      roomId: roomId.trim().toUpperCase(),
    });
  };

  // PROMOTE PARTICIPANT
  const assignModerator = (userId) => {
    socket.emit("assign_role", {
      userId,
      role: "Moderator",
    });
  };

  // PLAY VIDEO
  const playVideo = () => {
    // Play immediately in the current browser
    playerRef.current?.playVideo();

    // Notify other users through server
    socket.emit("play");
  };

  // PAUSE VIDEO
  const pauseVideo = () => {
    // Pause immediately in the current browser
    playerRef.current?.pauseVideo();

    // Notify other users through server
    socket.emit("pause");
  };

  // Get current user's role
  const currentUser = participants.find(
    (user) => user.userId === socket.id
  );

  const currentRole = currentUser?.role;

  const canControl =
    currentRole === "Host" || currentRole === "Moderator";

  return (
    <div style={{ padding: "30px", fontFamily: "Arial" }}>
      <h1>YouTube Watch Party</h1>

      {!currentRoom ? (
        <div>
          <input
            placeholder="Enter your username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />

          <br />
          <br />

          <button onClick={createRoom}>
            Create Room
          </button>

          <br />
          <br />

          <input
            placeholder="Enter Room ID"
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
          />

          <button onClick={joinRoom}>
            Join Room
          </button>

          <p>{message}</p>
        </div>
      ) : (
        <div>
          <h2>Room: {currentRoom}</h2>

          <YouTubePlayer onReady={handlePlayerReady} />

          <p>{message}</p>

          <h3>Your Role: {currentRole}</h3>

          <h3>Participants ({participants.length})</h3>

          {participants.map((user) => (
            <div key={user.userId}>
              <p>
                {user.username} - {user.role}
              </p>

              {currentRole === "Host" &&
                user.role === "Participant" &&
                user.userId !== socket.id && (
                  <button
                    onClick={() => assignModerator(user.userId)}
                  >
                    Promote to Moderator
                  </button>
                )}
            </div>
          ))}

          <hr />

          <h3>Playback Controls</h3>

          <p>Status: {playbackStatus}</p>

          {canControl ? (
            <>
              <button onClick={playVideo}>
                Play
              </button>

              <button onClick={pauseVideo}>
                Pause
              </button>
            </>
          ) : (
            <p>You can watch, but cannot control playback.</p>
          )}
        </div>
      )}
    </div>
  );
}

export default App;
