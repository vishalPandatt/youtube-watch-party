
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
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [videoId, setVideoId] = useState("8QWwrmfh1Xc");
  const [newVideoId, setNewVideoId] = useState("");

  const playerRef = useRef(null);

  // Store YouTube player
  const handlePlayerReady = (player) => {
    playerRef.current = player;
    setDuration(player.getDuration());
  };

  const changeVideo = () => {
  const id = newVideoId.trim();

  if (!/^[a-zA-Z0-9_-]{11}$/.test(id)) {
    setMessage("Please enter a valid YouTube video ID");
    return;
  }

  socket.emit("change_video", { videoId: id });
  setNewVideoId("");
};

  // Update video progress
  const updateVideoProgress = () => {
    if (playerRef.current) {
      setCurrentTime(playerRef.current.getCurrentTime());
      setDuration(playerRef.current.getDuration());
    }
  };

  // Seek video
  const seekVideo = (time) => {
    const newTime = Number(time);

    playerRef.current?.seekTo(newTime, true);
    setCurrentTime(newTime);

    socket.emit("seek", { time: newTime });
  };

  // Listen for server events
  useEffect(() => {
    const handleRoomCreated = (data) => {
      setCurrentRoom(data.roomId);
      setRoomId(data.roomId);
      setParticipants(data.participants);
      setMessage("Room created successfully!");
    };
    
    const handleChangeVideo = ({ videoId }) => {
  setVideoId(videoId);
  setCurrentTime(0);
  setPlaybackStatus("Paused");
  };

    const handleRemovedFromRoom = (data) => {
   setMessage(data);
   setCurrentRoom("");
   setParticipants([]);
   setPlaybackStatus("Paused");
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

    const handlePlay = () => {
      playerRef.current?.playVideo();
      setPlaybackStatus("Playing");
    };

    const handlePause = () => {
      playerRef.current?.pauseVideo();
      setPlaybackStatus("Paused");
    };

    const handleSeek = (data) => {
      playerRef.current?.seekTo(data.time, true);
      setCurrentTime(data.time);
    };

    socket.on("room_created", handleRoomCreated);
    socket.on("room_joined", handleRoomJoined);
    socket.on("participants_updated", handleParticipantsUpdated);
    socket.on("role_assigned", handleRoleAssigned);
    socket.on("error_message", handleError);
    socket.on("room_closed", handleRoomClosed);
    socket.on("play", handlePlay);
    socket.on("pause", handlePause);
    socket.on("seek", handleSeek);
    socket.on("removed_from_room", handleRemovedFromRoom);
    socket.on("change_video", handleChangeVideo);

    return () => {
      socket.off("room_created", handleRoomCreated);
      socket.off("room_joined", handleRoomJoined);
      socket.off("participants_updated", handleParticipantsUpdated);
      socket.off("role_assigned", handleRoleAssigned);
      socket.off("error_message", handleError);
      socket.off("room_closed", handleRoomClosed);
      socket.off("play", handlePlay);
      socket.off("pause", handlePause);
      socket.off("seek", handleSeek);
      socket.off("removed_from_room", handleRemovedFromRoom);
      socket.off("change_video", handleChangeVideo);
    };
  }, []);

  // Track video progress every second
  useEffect(() => {
    const interval = setInterval(() => {
      if (
        playerRef.current &&
        playerRef.current.getPlayerState() === 1
      ) {
        updateVideoProgress();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  // Create room
  const createRoom = () => {
    if (!username.trim()) {
      setMessage("Please enter your username");
      return;
    }

    socket.emit("create_room", {
      username: username.trim(),
    });
  };

  // Join room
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

  // Promote participant
  const assignModerator = (userId) => {
    socket.emit("assign_role", {
      userId,
      role: "Moderator",
    });
  };

  // Play video
  const playVideo = () => {
    playerRef.current?.playVideo();
    socket.emit("play");
  };

  // Pause video
  const pauseVideo = () => {
    playerRef.current?.pauseVideo();
    socket.emit("pause");
  };

  // Current user's role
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

          <button onClick={createRoom}>Create Room</button>

          <br />
          <br />

          <input
            placeholder="Enter Room ID"
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
          />

          <button onClick={joinRoom}>Join Room</button>

          <p>{message}</p>
        </div>
      ) : (
        <div>
          <h2>Room: {currentRoom}</h2>

          <YouTubePlayer
  videoId={videoId}
  onReady={handlePlayerReady}
/>

{canControl && (
  <div>
    <h3>Change Video</h3>

    <input
      type="text"
      placeholder="Enter YouTube Video ID"
      value={newVideoId}
      onChange={(e) => setNewVideoId(e.target.value)}
    />

    <button onClick={changeVideo}>
      Change Video
    </button>
  </div>
)}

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
                {currentRole === "Host" &&
                  user.userId !== socket.id && (
                  <button
                    onClick={() =>
                   socket.emit("remove_participant", {
                   userId: user.userId,
                  })
              }
                  >
                   Remove Participant
                 </button>
  )}
            </div>
          ))}

          <hr />

          <h3>Playback Controls</h3>

          <p>Status: {playbackStatus}</p>

          {canControl ? (
            <>
              <button onClick={playVideo}>Play</button>
              <button onClick={pauseVideo}>Pause</button>
            </>
          ) : (
            <p>You can watch, but cannot control playback.</p>
          )}

          <h3>Video Timeline</h3>

          <input
            type="range"
            min="0"
            max={duration || 0}
            value={Math.min(currentTime, duration || 0)}
            onChange={(e) => seekVideo(e.target.value)}
            disabled={!canControl || !duration}
          />

          <p>
            Current Position: {Math.floor(currentTime)} seconds /{" "}
            {Math.floor(duration)} seconds
          </p>
        </div>
      )}
    </div>
  );
}

export default App;
