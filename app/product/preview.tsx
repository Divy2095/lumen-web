import { Link } from "react-router";
import { ArrowDown, FileVideo, Image as ImageIcon, ListVideo } from "lucide-react";
import { basePath } from "../../site.config";

const media = `${basePath}contact-sheet/`;

export function ProductPreview() {
  return <section id="product-preview" className="contact-specimen" aria-labelledby="preview-title">
    <header className="preview-heading"><h2 id="preview-title">One upload, three outputs</h2></header>
    <figure className="contact-sheet">
      <figcaption className="contact-slate">
        <span><FileVideo size={15} aria-hidden="true" /> Sample input</span>
        <a href="https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4">flower.mp4</a>
      </figcaption>
      <video className="contact-video" controls muted playsInline preload="none"
        poster={`${media}frame-2.webp`} aria-label="Silent source footage of a red flower opening">
        <source src={`${media}flower.mp4`} type="video/mp4" />
        <a href={`${media}flower.mp4`}>Download the source clip</a>
      </video>
    </figure>
    <div className="preview-divider"><ArrowDown size={14} aria-hidden="true" /> Outputs you can request</div>
    <div className="contact-records">
      <div><h3><ListVideo size={15} aria-hidden="true" /> Metadata</h3><p>Read the video dimensions, duration, and codecs.</p></div>
      <div><h3><ImageIcon size={15} aria-hidden="true" /> Thumbnail</h3>
        <img src={`${media}frame-2.webp`} width={320} height={180} alt="Example thumbnail taken 2 seconds into the sample video" />
        <p>A still image for previews.</p>
      </div>
      <div><h3><FileVideo size={15} aria-hidden="true" /> Renditions</h3><p>Smaller MP4 versions for playback or delivery.</p></div>
    </div>
    <p className="contact-caption">
      Sample footage from MDN (CC0).
      {" "}<Link to="/docs/guides/processing/#explore-the-flow">Explore the detailed processing flow</Link>
    </p>
  </section>;
}
