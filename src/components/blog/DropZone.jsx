import React, { useRef, useState } from 'react';
import { Loader2, Upload } from 'lucide-react';

/** 끌어다 놓기 + 눌러서 고르기 업로드 칸. accept에 맞지 않는 파일은 걸러낸다. */
export default function DropZone({ accept, label, hint, busy, onFiles }) {
  const input = useRef(null);
  const [over, setOver] = useState(false);
  const kind = accept.split('/')[0]; // image | video

  const take = (fileList) => {
    const files = [...fileList].filter((f) => f.type.startsWith(`${kind}/`) || (kind === 'image' && /\.hei[cf]$/i.test(f.name)));
    if (files.length) onFiles(files);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => !busy && input.current?.click()}
      onKeyDown={(e) => e.key === 'Enter' && !busy && input.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); if (!busy) take(e.dataTransfer.files); }}
      className={`border-2 border-dashed rounded-lg p-4 text-center cursor-pointer transition-colors
        ${over ? 'border-orange-500 bg-orange-50' : 'border-slate-200 hover:border-orange-300'} ${busy ? 'opacity-60' : ''}`}
    >
      {busy ? <Loader2 className="w-5 h-5 mx-auto animate-spin text-orange-500" /> : <Upload className="w-5 h-5 mx-auto text-slate-400" />}
      <p className="text-sm mt-1">{label}</p>
      {hint && <p className="text-[11px] text-slate-500">{hint}</p>}
      <input ref={input} type="file" accept={accept} multiple hidden
        onChange={(e) => { take(e.target.files); e.target.value = ''; }} />
    </div>
  );
}
