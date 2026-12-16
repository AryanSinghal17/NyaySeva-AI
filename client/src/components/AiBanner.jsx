import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles, UploadCloud } from 'lucide-react';
import PaperArt from './PaperArt';

function AiBanner() {
  return (
    <section className="hero">
      <div>
        <p className="eyebrow"><Sparkles size={16} /> Your AI legal companion</p>
        <h2>Legal papers can be complex.<br />Your next step doesn’t have to be.</h2>
        <p>Turn a notice, bill or complaint into a clear explanation.</p>
        <div className="actions">
          <Link to="/ai" className="btn warm"><UploadCloud /> Understand a document</Link>
          <Link to="/cases?new=1" className="text-link">
            Tell us your story <ArrowRight size={16} />
          </Link>
        </div>
      </div>
      <PaperArt />
    </section>
  );
}

export default AiBanner;
