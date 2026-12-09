
import YouTube from "react-youtube";

function YouTubePlayer() {
  const videoId = "8QWwrmfh1Xc";

  const opts = {
    height: "390",
    width: "640",
    playerVars: {
      autoplay: 0,
    },
  };

  return (
    <div>
      <h2>Watch Party Video</h2>

      <YouTube
        videoId={videoId}
        opts={opts}
      />
    </div>
  );
}

export default YouTubePlayer;
