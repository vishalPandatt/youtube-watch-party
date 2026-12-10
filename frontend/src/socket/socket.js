
import { io } from "socket.io-client";

const SERVER_URL =
  import.meta.env.VITE_SERVER_URL || "http://localhost:5000";

const socket = io(SERVER_URL, {
  transports: ["websocket", "polling"],
  reconnection: true,
});

export default socket;
