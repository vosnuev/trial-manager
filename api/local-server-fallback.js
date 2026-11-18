export default function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.status(503).json({
    detail: '이 기능(블로그 발행/사진 업로드·모자이크/초안 생성)은 맥 로컬 서버(local-server)가 실행 중일 때만 동작합니다. 맥에서 로컬 서버를 켜고 접속해 주세요.'
  });
}
