import { Check, Scale, Sparkle, Sparkles } from 'lucide-react';

export default function PaperArt() {
  return (
    <div className="paper-art" aria-hidden="true">
      <Sparkle className="star star-a" />
      <Sparkle className="star star-b" />
      <Sparkle className="star star-c" />
      <div className="notice">
        <Scale size={28} />
        <b>Notice of Hearing</b>
        <i /><i /><i /><i /><i />
        <span><Scale size={17} /></span>
      </div>
      <div className="summary">
        <b><Sparkles size={15} /> AI summary</b>
        <strong>A little more clarity.</strong>
        <i /><i />
        <span><Check size={13} /> Your next steps</span>
      </div>
    </div>
  );
}
