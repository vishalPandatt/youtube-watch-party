
import { useEffect, useState } from "react";
import socket from "./socket/socket";

function App() {
  const [username, setUsername] = useState("");
  const [roomId, setRoomId] = useState("");
  const [currentRoom, setCurrentRoom] = useState("");
  const [participants, setParticipants] = useState([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    socket.on("room_created", (data) => {
      setCurrentRoom(data.roomId);
      setRoomId(data.roomId);
      setParticipants(data.participants);
      setMessage("Room created successfully!");
    });

    socket.on("room_joined", (data) => {
      setCurrentRoom(data.roomId);
      setParticipants(data.participants);
      setMessage("Joined room successfully!");
    });

    socket.on("participants_updated", (data) => {
      setParticipants(data);
    });

    socket.on("error_message", (data) => {
      setMessage(data);
    });

    socket.on("room_closed", (data) => {
      setMessage(data);
      setCurrentRoom("");
      setParticipants([]);
    });

    return () => {
      socket.off("room_created");
      socket.off("room_joined");
      socket.off("participants_updated");
      socket.off("error_message");
      socket.off("room_closed");
    };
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

          <br /><br />

          <button onClick={createRoom}>
            Create Room
          </button>

          <br /><br />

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

          <p>{message}</p>

          <h3>Participants ({participants.length})</h3>

          {participants.map((user) => (
            <p key={user.userId}>
              {user.username} - {user.role}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

export default App;
