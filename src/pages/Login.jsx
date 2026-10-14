import React, { useState } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function Login() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      if (mode === 'signin') {
        await signIn(email, password);
      } else {
        await signUp(email, password);
        setMessage('가입 확인 메일을 보냈어요. 메일의 링크를 누른 뒤 로그인해 주세요.');
      }
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-orange-50 px-4">
      <form onSubmit={submit} className="bg-white rounded-xl shadow p-6 w-full max-w-sm space-y-3">
        <h1 className="text-xl font-bold text-orange-600">체험단 매니저</h1>
        <Input type="email" placeholder="이메일" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Input type="password" placeholder="비밀번호 (6자 이상)" value={password}
          onChange={(e) => setPassword(e.target.value)} required minLength={6} />
        <Button type="submit" disabled={busy} className="w-full bg-orange-500 hover:bg-orange-600">
          {mode === 'signin' ? '로그인' : '가입하기'}
        </Button>
        {message && <p className="text-sm text-slate-600">{message}</p>}
        <button type="button" className="text-xs text-slate-500 underline"
          onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}>
          {mode === 'signin' ? '처음이에요 (가입)' : '이미 계정이 있어요 (로그인)'}
        </button>
      </form>
    </div>
  );
}
