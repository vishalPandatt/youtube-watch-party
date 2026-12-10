
import YouTube from "react-youtube";

function YouTubePlayer({ onReady }) {
  const videoId = "8QWwrmfh1Xc";

  const opts = {
    height: "390",
    width: "640",
    playerVars: {
      autoplay: 0,
      controls: 0,
      disablekb: 1,
      fs: 0,
      rel: 0,
      enablejsapi: 1,
    },
  };

  const handleReady = (event) => {
    console.log("YouTube player is ready!");

    // Pass the actual player instance to App.jsx
    onReady(event.target);
  };

  return (
    <div>
      <h2>Watch Party Video</h2>

      <div
        style={{
          position: "relative",
          width: "640px",
          maxWidth: "100%",
          margin: "auto",
        }}
      >
        <YouTube
          videoId={videoId}
          opts={opts}
          onReady={handleReady}
        />

        {/* Prevent direct interaction with YouTube */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 10,
            background: "transparent",
          }}
        />
      </div>
    </div>
  );
}

export default YouTubePlayer;
