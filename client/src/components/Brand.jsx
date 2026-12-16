import { Scale } from 'lucide-react';

export default function Brand() {
  return (
    <span className="brand">
      <span className="brand-icon"><Scale size={27} /></span>
      <span>NyaySeva<small lang="hi">न्याय सेवा</small></span>
      <span className="brand-tag">AI</span>
    </span>
  );
}
