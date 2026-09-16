import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';

// Kakao Maps SDK 동적 로드
// useKakaoLoader hook이 자동으로 로드하지만, 환경변수 안전 주입을 위해 여기서 처리
const kakaoJsKey = import.meta.env.VITE_KAKAO_JS_KEY;

if (kakaoJsKey && kakaoJsKey !== 'your-kakao-javascript-key') {
  const script = document.createElement('script');
  script.src = `//dapi.kakao.com/v2/maps/sdk.js?appkey=${kakaoJsKey}&autoload=false&libraries=services,clusterer,drawing`;
  script.async = true;
  document.head.appendChild(script);
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);