import { useEffect } from "react";
import socket from "./socket/socket";

function App() {

  useEffect(() => {

    socket.on("connect", () => {
      console.log("Connected to server:", socket.id);
    });

    return () => {
      socket.off("connect");
    };

  }, []);

  return (
    <div>
      <h1>YouTube Watch Party</h1>
      <p>Socket.IO Connection Testing</p>
    </div>
  );
}

export default App;