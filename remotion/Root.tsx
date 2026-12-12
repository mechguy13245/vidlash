import { Composition } from "remotion";
import { Explainer } from "./Explainer";
import { FPS, HEIGHT, WIDTH, totalFrames, type ExplainerProps } from "./types";

const preview: ExplainerProps = {
  captionStyle: "pop",
  scenes: [
    {
      image: "https://res.cloudinary.com/acwduyhx/video/upload/so_3,w_540,h_960,c_fill,g_auto,q_auto,f_jpg/vidlash/showcase/5S0woo3yfyg.jpg",
      audio: null,
      words: "Your sky is lying to you".split(" ").map((text, i) => ({ text, start: 0.2 + i * 0.4, end: 0.55 + i * 0.4 })),
      seconds: 2.8,
      pauseAfterMs: 200,
      emphasis: ["sky"],
      title: "Why is the sky blue?",
      showCharacter: true,
    },
  ],
};

export const RemotionRoot: React.FC = () => (
  <Composition
    id="Explainer"
    component={Explainer}
    fps={FPS}
    width={WIDTH}
    height={HEIGHT}
    durationInFrames={totalFrames(preview.scenes)}
    defaultProps={preview}
    calculateMetadata={({ props }) => ({ durationInFrames: totalFrames(props.scenes) })}
  />
);
