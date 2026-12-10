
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

  // Approval request state
  const [pendingRequests, setPendingRequests] = useState([]);
  const [requestedVideoId, setRequestedVideoId] = useState("");
  const [requestedSeekTime, setRequestedSeekTime] = useState("");

  const playerRef = useRef(null);

  const handlePlayerReady = (player) => {
    playerRef.current = player;
    setCurrentTime(0);
    setDuration(player.getDuration());
  };

  const updateVideoProgress = () => {
    if (playerRef.current) {
      setCurrentTime(playerRef.current.getCurrentTime());
      setDuration(playerRef.current.getDuration());
    }
  };

  const changeVideo = () => {
    const id = newVideoId.trim();

    if (!/^[a-zA-Z0-9_-]{11}$/.test(id)) {
      setMessage("Please enter a valid YouTube video ID");
      return;
    }

    socket.emit("change_video", { videoId: id });
    setNewVideoId("");
    setMessage("Changing video...");
  };

  const seekVideo = (time) => {
    const newTime = Number(time);

    playerRef.current?.seekTo(newTime, true);
    setCurrentTime(newTime);
    socket.emit("seek", { time: newTime });
  };

  // Participant sends an action for approval
  const requestAction = (action, payload = {}) => {
    socket.emit("request_action", { action, payload });
  };

  // Host or Moderator approves/rejects a request
  const respondToRequest = (requestId, approved) => {
    socket.emit("respond_to_request", {
      requestId,
      approved,
    });
  };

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

    const handlePendingRequestsUpdated = (data) => {
      setPendingRequests(data);
    };

    const handleRequestSent = (data) => {
      setMessage(data);
    };

    const handleRequestResult = (data) => {
      setMessage(data);
    };

    const handleError = (data) => {
      setMessage(data);
    };

    const handleRoomClosed = (data) => {
      setMessage(data);
      setCurrentRoom("");
      setParticipants([]);
      setPendingRequests([]);
      setPlaybackStatus("Paused");
    };

    const handleRemovedFromRoom = (data) => {
      setMessage(data);
      setCurrentRoom("");
      setParticipants([]);
      setPendingRequests([]);
      setPlaybackStatus("Paused");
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

    const handleChangeVideo = (data) => {
      setVideoId(data.videoId);
      setCurrentTime(0);
      setDuration(0);
      setPlaybackStatus("Paused");
      setMessage("Video changed successfully!");
      playerRef.current = null;
    };

    socket.on("room_created", handleRoomCreated);
    socket.on("room_joined", handleRoomJoined);
    socket.on("participants_updated", handleParticipantsUpdated);
    socket.on("role_assigned", handleRoleAssigned);
    socket.on("pending_requests_updated", handlePendingRequestsUpdated);
    socket.on("request_sent", handleRequestSent);
    socket.on("request_result", handleRequestResult);
    socket.on("error_message", handleError);
    socket.on("room_closed", handleRoomClosed);
    socket.on("removed_from_room", handleRemovedFromRoom);
    socket.on("play", handlePlay);
    socket.on("pause", handlePause);
    socket.on("seek", handleSeek);
    socket.on("change_video", handleChangeVideo);

    return () => {
      socket.off("room_created", handleRoomCreated);
      socket.off("room_joined", handleRoomJoined);
      socket.off("participants_updated", handleParticipantsUpdated);
      socket.off("role_assigned", handleRoleAssigned);
      socket.off("pending_requests_updated", handlePendingRequestsUpdated);
      socket.off("request_sent", handleRequestSent);
      socket.off("request_result", handleRequestResult);
      socket.off("error_message", handleError);
      socket.off("room_closed", handleRoomClosed);
      socket.off("removed_from_room", handleRemovedFromRoom);
      socket.off("play", handlePlay);
      socket.off("pause", handlePause);
      socket.off("seek", handleSeek);
      socket.off("change_video", handleChangeVideo);
    };
  }, []);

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

  const createRoom = () => {
    if (!username.trim()) {
      setMessage("Please enter your username");
      return;
    }

    socket.emit("create_room", {
      username: username.trim(),
    });
  };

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

  const assignModerator = (userId) => {
    socket.emit("assign_role", {
      userId,
      role: "Moderator",
    });
  };

  const playVideo = () => {
    playerRef.current?.playVideo();
    socket.emit("play");
  };

  const pauseVideo = () => {
    playerRef.current?.pauseVideo();
    socket.emit("pause");
  };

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
            key={videoId}
            videoId={videoId}
            onReady={handlePlayerReady}
          />

          <p>{message}</p>

          <h3>Your Role: {currentRole}</h3>

          {/* Host and Moderator approval panel */}
          {canControl && (
            <div>
              <hr />
              <h3>Participant Approval Requests</h3>

              {pendingRequests.length === 0 ? (
                <p>No pending requests.</p>
              ) : (
                pendingRequests.map((request) => (
                  <div
                    key={request.requestId}
                    style={{
                      border: "1px solid gray",
                      padding: "10px",
                      marginBottom: "10px",
                    }}
                  >
                    <p>
                      <strong>{request.username}</strong> requested{" "}
                      <strong>{request.action}</strong>
                      {request.action === "seek" &&
                        ` to ${request.payload.time} seconds`}
                      {request.action === "change_video" &&
                        ` to video ${request.payload.videoId}`}
                    </p>

                    <button
                      onClick={() =>
                        respondToRequest(request.requestId, true)
                      }
                    >
                      Approve
                    </button>

                    <button
                      onClick={() =>
                        respondToRequest(request.requestId, false)
                      }
                    >
                      Reject
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Host and Moderator video change */}
          {canControl && (
            <div>
              <h3>Change Video</h3>

              <input
                type="text"
                placeholder="Enter YouTube Video ID"
                value={newVideoId}
                onChange={(e) => setNewVideoId(e.target.value)}
              />

              <button onClick={changeVideo}>Change Video</button>
            </div>
          )}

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
          ) : currentRole === "Participant" ? (
            <div>
              <p>Request Host or Moderator approval to control playback.</p>

              <button onClick={() => requestAction("play")}>
                Request Play
              </button>

              <button onClick={() => requestAction("pause")}>
                Request Pause
              </button>

              <div style={{ marginTop: "10px" }}>
                <input
                  type="number"
                  min="0"
                  placeholder="Seek to seconds"
                  value={requestedSeekTime}
                  onChange={(e) => setRequestedSeekTime(e.target.value)}
                />

                <button
                  onClick={() => {
                    if (
                      requestedSeekTime === "" ||
                      !Number.isFinite(Number(requestedSeekTime)) ||
                      Number(requestedSeekTime) < 0
                    ) {
                      setMessage("Enter a valid seek time");
                      return;
                    }

                    requestAction("seek", {
                      time: Number(requestedSeekTime),
                    });
                    setRequestedSeekTime("");
                  }}
                >
                  Request Seek
                </button>
              </div>

              <div style={{ marginTop: "10px" }}>
                <input
                  type="text"
                  placeholder="YouTube Video ID"
                  value={requestedVideoId}
                  onChange={(e) => setRequestedVideoId(e.target.value)}
                />

                <button
                  onClick={() => {
                    const id = requestedVideoId.trim();

                    if (!/^[a-zA-Z0-9_-]{11}$/.test(id)) {
                      setMessage("Please enter a valid YouTube video ID");
                      return;
                    }

                    requestAction("change_video", { videoId: id });
                    setRequestedVideoId("");
                  }}
                >
                  Request Video Change
                </button>
              </div>
            </div>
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
