import Toast from "../components/Toast";

const ROW1 = [
  "/images/animal-01-lion.svg",
  "/images/plant-01-cactus.svg",
  "/images/animal-02-bee.svg",
  "/images/plant-02-sunflower.svg",
  "/images/animal-03-ladybug.svg",
  "/images/plant-03-fern.svg",
  "/images/animal-04-cat.svg",
  "/images/plant-04-tulip.svg",
  "/images/animal-05-rabbit.svg",
  "/images/plant-05-palm.svg",
  "/images/animal-06-beetle.svg",
];

const ROW2 = [
  "/images/plant-06-succulent.svg",
  "/images/animal-07-fox.svg",
  "/images/plant-07-rose.svg",
  "/images/animal-08-ant.svg",
  "/images/plant-08-oak.svg",
  "/images/animal-09-butterfly.svg",
  "/images/plant-09-lotus.svg",
  "/images/animal-10-turtle.svg",
  "/images/plant-10-plumeria.svg",
  "/images/animal-11-owl.svg",
  "/images/plant-11-moss.svg",
];

export default function LandingPage({ toast, setView }) {
  return (
    <div className="landing-root">
      <div className="blob blob-1" /><div className="blob blob-2" /><div className="blob blob-3" />
      <Toast message={toast.message} type={toast.type} />

      {/* TOP NAV */}
      <div className="landing-nav">
        <div className="topbar-logo"><span>🐾</span>ORYXEYE</div>
        <div className="landing-nav-btns">
          <button className="btn-nav-login" onClick={() => setView("login")}>Sign In</button>
          <button className="btn-nav-signup" onClick={() => setView("signup")}>Sign Up 🌿</button>
        </div>
      </div>

      {/* HERO */}
      <div className="landing-hero">
        <div className="floating-emojis">
          {["🦁","🌴","🦋","🐢","🌸","🦔","🐦","🌵","🐠","🦎","🌿","🐪"].map((e, i) => (
            <span key={i} className={"float-emoji fe-" + i}>{e}</span>
          ))}
        </div>
        <div className="hero-content">
          <h1 className="hero-title">Discover Nature<br />Around You!</h1>
          <p className="hero-sub">Take photos, learn about animals and plants, play games and become a nature explorer!</p>
          <button className="btn-hero" onClick={() => setView("signup")}>Start Exploring 🚀</button>
        </div>
      </div>

      {/* SCROLLING PHOTO STRIPS */}
      <div className="photo-strips-container">
        <div className="photo-strip-wrapper">
          <div className="photo-strip scroll-left">
            {[...ROW1, ...ROW1].map((src, i) => (
              <div key={i} className="strip-photo"><img src={src} alt="nature" /></div>
            ))}
          </div>
        </div>
        <div className="photo-strip-wrapper">
          <div className="photo-strip scroll-right">
            {[...ROW2, ...ROW2].map((src, i) => (
              <div key={i} className="strip-photo"><img src={src} alt="nature" /></div>
            ))}
          </div>
        </div>
      </div>

      {/* FEATURES */}
      <div className="landing-features">
        <div className="feature-card">
          <div className="feature-icon">📷</div>
          <h3>Identify Nature</h3>
          <p>Upload a photo of any animal, plant, or insect and learn all about it instantly!</p>
        </div>
        <div className="feature-card">
          <div className="feature-icon">🤖</div>
          <h3>Ask Oryx</h3>
          <p>Chat with Oryx, your personal AI nature guide who answers any nature question!</p>
        </div>
        <div className="feature-card">
          <div className="feature-icon">🌟</div>
          <h3>Daily Challenge</h3>
          <p>Learn about a new Gulf creature every day and test your knowledge with fun quizzes!</p>
        </div>
        <div className="feature-card">
          <div className="feature-icon">🕵️</div>
          <h3>Guess the Nature</h3>
          <p>Get mysterious clues and guess what plant or animal is hiding!</p>
        </div>
      </div>

      {/* EMOJI STRIP */}
      <div className="animal-strip">
        {["🦌","🐦","🌴","🦋","🐢","🦔","🐠","🌸","🦎","🐪","🦭","🌵","🐝","🦜","🌊"].map((e, i) => (
          <span key={i} className="strip-emoji">{e}</span>
        ))}
      </div>

      {/* FOOTER CTA */}
      <div className="landing-cta">
        <h2>Ready to explore Qatar nature? 🌿</h2>
        <button className="btn-hero" onClick={() => setView("signup")}>Join ORYXEYE Free!</button>
      </div>
    </div>
  );
}