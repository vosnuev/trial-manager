import React, { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';
import { localServer } from '@/api/localServer';

/** 체험단 사이트·네이버 로그인 창을 맥 화면에 띄운다 (로그인은 사용자가 직접) */
export default function SiteLogin({ open, onOpenChange }) {
  const [sites, setSites] = useState([]);
  const [picked, setPicked] = useState([]);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) localServer.loginSites().then(setSites).catch((e) => setError(e.message));
  }, [open]);

  const toggle = (k) => setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));

  const run = async () => {
    setBusy(true); setError(''); setLog([]);
    try {
      await localServer.openLoginWindow(picked, setLog);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>사이트 로그인</DialogTitle></DialogHeader>
        <p className="text-sm text-slate-500">
          링크를 읽거나 네이버에 올리려면 한 번 로그인해 두어야 해요. 로그인 창은 <b>맥 화면</b>에 떠요.
          비밀번호는 앱이 보지 않아요.
        </p>
        <div className="flex flex-wrap gap-2">
          {sites.map((s) => (
            <button key={s.key} onClick={() => toggle(s.key)} disabled={busy}
              className={`px-3 py-1 rounded-full border text-sm ${picked.includes(s.key) ? 'bg-orange-500 text-white border-orange-500' : 'bg-white'}`}>
              {s.name}
            </button>
          ))}
        </div>
        <Button onClick={run} disabled={busy || !picked.length} className="bg-orange-500 hover:bg-orange-600">
          {busy ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />맥에서 로그인 후 탭을 모두 닫아 주세요</> : '로그인 창 열기'}
        </Button>
        {log.length > 0 && <ul className="text-xs text-slate-500">{log.map((l, i) => <li key={i}>· {l}</li>)}</ul>}
        {error && <p className="text-sm text-red-600">{error}</p>}
      </DialogContent>
    </Dialog>
  );
}
