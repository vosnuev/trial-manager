import { Toaster as Sonner } from 'sonner';

// shadcn-standard toaster — sonner 라이브러리 사용
// 사용: <Toaster /> 또는 <Toaster position="top-right" />
export function Toaster(props) {
  return (
    <Sonner
      theme="light"
      toastOptions={{
        classNames: {
          toast: 'bg-white border border-slate-200 text-slate-900',
          description: 'text-slate-500',
          actionButton: 'bg-orange-500 text-white',
          cancelButton: 'bg-slate-100 text-slate-700',
        },
      }}
      {...props}
    />
  );
}