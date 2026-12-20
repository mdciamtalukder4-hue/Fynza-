import { IoPlayCircle, IoCompass } from 'react-icons/io5';
import { Head } from './more.jsx';
import { playIntro } from './intro.jsx';
import { startSpotlight } from './spotlight.jsx';

// "About FYNZA": the company picture, the name, and two shortcuts. Only plain facts about this app; nothing is promised that the app does not do.
export function CompanyPage() {
  return (
    <div className="stack">
      <Head title="About FYNZA" />
      <section className="card co-card">
        <img className="co-pic" src="/company.webp" width="1200" height="675" alt="The FYNZA company building at dusk, with the FYNZA logo on the front and on the flags" />
        <div className="co-body">
          <img className="co-logo" src="/logo-f-color-sm.png" width="56" height="56" alt="" />
          <h2>FYNZA</h2>
          <p className="co-tag">A Global Technology Company</p>
          <p>FYNZA is a social platform where you can share posts, stories and reels, chat in private or in groups, learn, work with a team and explore the world, with privacy controls that stay in your hands.</p>
          <small className="muted">Version {process.env.FYNZA_VER}</small>
        </div>
      </section>
      <button className="btn ghost" onClick={() => playIntro()}><IoPlayCircle size={18} /> Watch the opening video</button>
      <button className="btn ghost" onClick={() => startSpotlight()}><IoCompass size={18} /> Open Fynza Features Explore</button>
    </div>
  );
}
