const HOME_VIEWS = ['list', 'calendar', 'board'];
const CALENDAR_MODES = ['month', 'week', 'day'];
const visitDates = {
  1: '2026-11-10T14:00',
  2: '2026-11-12T13:00'
};
const completedCampaigns = new Set(JSON.parse(localStorage.getItem('completedCampaigns') || '[]'));
const visitState = JSON.parse(localStorage.getItem('visitState') || '{}');
const boardStates = JSON.parse(localStorage.getItem('boardStates') || '{}');
const campaignSources = JSON.parse(localStorage.getItem('campaignSources') || JSON.stringify({
  리뷰노트: '#a3dff1', 포포몬: '#9b8cf2', 서울오빠: '#428bff', 레뷰: '#222222', 디너의여왕: '#f28bb8', 강남맛집: '#f97316'
}));
let calendarMode = 'month';
let calendarAnchor = new Date('2026-11-10T12:00:00');

const calendarCampaigns = {
  1: { title: '더블샷 명동', station: '명동역', tone: '', time: '14:00', source: '리뷰노트' },
  2: { title: '홍대 피자바', station: '홍대입구역', tone: 'blue', time: '13:00', source: '서울오빠' }
};

function switchHomeView(view) {
  if (!HOME_VIEWS.includes(view)) return;

  document.querySelectorAll('[data-home-view]').forEach(function (section) {
    section.hidden = section.getAttribute('data-home-view') !== view;
  });

  document.querySelectorAll('.sidebar-nav .sidebar-link[data-view-link]').forEach(function (link) {
    link.classList.toggle('active', link.getAttribute('data-view-link') === view);
  });
}

function showSettingsPanel() {
  const sheet = document.createElement('div');
  sheet.className = 'settings-backdrop';
  const sources = Object.entries(campaignSources).map(([name, color]) => `<li><span class="settings-color" style="background:${color}"></span>${name}<code>${color}</code></li>`).join('');
  sheet.innerHTML = `<section class="settings-panel" role="dialog" aria-modal="true" aria-labelledby="settingsTitle"><header class="settings-head"><div><p class="eyebrow">환경 설정</p><h2 id="settingsTitle">체험단 관리 설정</h2></div><button class="modal-close" type="button" aria-label="닫기">×</button></header><div class="settings-section"><h3>체험단 색상</h3><ul class="settings-source-list">${sources}</ul><button type="button" class="btn btn-secondary" onclick="manageCampaignSources()">체험단 추가</button></div><div class="settings-section"><h3>연결</h3><button type="button" class="btn btn-secondary" onclick="showSiteLogin()">사이트 로그인 설정</button><p class="settings-note">Apple 캘린더는 캠페인 상세에서 .ics 파일로 가져옵니다.</p></div></section>`;
  document.body.appendChild(sheet);
  sheet.querySelector('.modal-close').addEventListener('click', () => sheet.remove());
  sheet.addEventListener('click', (event) => { if (event.target === sheet) sheet.remove(); });
}

function showCampaignDetail(id) {
  const campaignData = {
    1: { title: '더블샷 명동', deadline: '2026년 11월 15일 (일)' },
    2: { title: '홍대 피자바', deadline: '2026년 11월 18일 (수)' },
    3: { title: '강남 스시앤', deadline: '2026년 11월 20일 (금)' },
    4: { title: '이태원 카레 하우스', deadline: '2026년 11월 25일 (수)' }
  };

  const data = campaignData[id];
  if (!data) return;

  document.getElementById('campaignDetailTitle').textContent = data.title;
  document.getElementById('campaignDetailDeadline').textContent = data.deadline;

  const visitDate = document.querySelector('#campaignDetailModal input[type="date"]');
  const visitTime = document.querySelector('#campaignDetailModal input[type="time"]');
  if (visitDates[id]) {
    const [date, time] = visitDates[id].split('T');
    if (visitDate) visitDate.value = date;
    if (visitTime) visitTime.value = time;
  }

  document.getElementById('campaignDetailModal').classList.add('active');
}

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatDateLabel(date) {
  return `${date.getMonth() + 1}월 ${date.getDate()}일`;
}

function startOfWeek(date) {
  const result = new Date(date);
  const mondayOffset = (result.getDay() + 6) % 7;
  result.setDate(result.getDate() - mondayOffset);
  return result;
}

function createScheduleEvent(id) {
  const campaign = calendarCampaigns[id];
  const event = document.createElement('button');
  event.type = 'button';
  event.className = `schedule-event ${campaign.tone}`.trim();
  event.style.setProperty('--source-color', campaignSources[campaign.source] || '#f97316');
  event.draggable = true;
  event.dataset.campaignId = id;
  event.innerHTML = `${campaign.title}<span>방문 · ${campaign.station}</span>`;
  event.classList.toggle('visited', visitState[id] === 'visited');
  event.addEventListener('click', (clickEvent) => {
    clickEvent.stopPropagation();
    if (!visitState[id]) {
      visitState[id] = 'visited';
      localStorage.setItem('visitState', JSON.stringify(visitState));
      renderCalendar();
      return;
    }
    completeCampaign(id);
  });
  event.addEventListener('dragstart', (dragEvent) => {
    dragEvent.dataTransfer.setData('text/plain', String(id));
    dragEvent.dataTransfer.effectAllowed = 'move';
  });
  return event;
}

function scheduleDate(id) {
  return new Date(visitDates[id]);
}

function addDropTarget(cell, key, hour) {
  cell.dataset.dropDate = key;
  cell.dataset.dropHour = String(hour);
  cell.addEventListener('dragover', (event) => {
    event.preventDefault();
    cell.classList.add('drop-target');
  });
  cell.addEventListener('dragleave', () => cell.classList.remove('drop-target'));
  cell.addEventListener('drop', (event) => {
    event.preventDefault();
    cell.classList.remove('drop-target');
    const id = event.dataTransfer.getData('text/plain');
    if (!calendarCampaigns[id]) return;
    const current = scheduleDate(id);
    const next = `${key}T${String(hour).padStart(2, '0')}:${String(current.getMinutes()).padStart(2, '0')}`;
    visitDates[id] = next;
    renderCalendar();
  });
}

function renderCalendar() {
  const workspace = document.getElementById('calendarWorkspace');
  if (!workspace) return;
  workspace.className = `calendar-workspace calendar-${calendarMode}`;
  workspace.innerHTML = '';

  const title = document.getElementById('calendarTitle');
  document.querySelectorAll('[data-calendar-mode]').forEach((button) => {
    button.classList.toggle('active', button.dataset.calendarMode === calendarMode);
  });

  if (calendarMode === 'month') {
    title.textContent = `${calendarAnchor.getFullYear()}년 ${calendarAnchor.getMonth() + 1}월`;
    workspace.classList.add('calendar-month');
    const first = new Date(calendarAnchor.getFullYear(), calendarAnchor.getMonth(), 1);
    const start = new Date(first);
    start.setDate(1 - first.getDay());
    for (let i = 0; i < 42; i += 1) {
      const date = new Date(start);
      date.setDate(start.getDate() + i);
      const cell = document.createElement('div');
      cell.className = 'month-cell' + (date.getMonth() === calendarAnchor.getMonth() ? '' : ' other-month');
      cell.innerHTML = `<span class="month-date">${date.getDate()}</span>`;
      addDropTarget(cell, dateKey(date), scheduleDate(1).getHours());
      Object.keys(calendarCampaigns).filter((id) => !completedCampaigns.has(String(id))).forEach((id) => {
        if (dateKey(scheduleDate(id)) === dateKey(date)) cell.appendChild(createScheduleEvent(id));
      });
      workspace.appendChild(cell);
    }
    return;
  }

  const days = calendarMode === 'week' ? Array.from({ length: 7 }, (_, index) => {
    const day = startOfWeek(calendarAnchor);
    day.setDate(day.getDate() + index);
    return day;
  }) : [new Date(calendarAnchor)];
  title.textContent = calendarMode === 'week'
    ? `${formatDateLabel(days[0])} – ${formatDateLabel(days[6])}`
    : `${formatDateLabel(days[0])} 일정`;
  workspace.classList.add(calendarMode === 'week' ? 'calendar-week' : 'calendar-day-view');
  const hours = [10, 13, 14, 18];
  const timeHeader = document.createElement('div');
  timeHeader.className = 'schedule-cell header';
  timeHeader.textContent = '시간';
  workspace.appendChild(timeHeader);
  days.forEach((day) => {
    const header = document.createElement('div');
    header.className = 'schedule-cell header';
    header.innerHTML = `${['일','월','화','수','목','금','토'][day.getDay()]}<span class="day-num">${day.getMonth() + 1}/${day.getDate()}</span>`;
    workspace.appendChild(header);
  });
  hours.forEach((hour) => {
    const time = document.createElement('div');
    time.className = 'schedule-cell time';
    time.textContent = `${String(hour).padStart(2, '0')}:00`;
    workspace.appendChild(time);
    days.forEach((day) => {
      const cell = document.createElement('div');
      cell.className = 'schedule-cell';
      addDropTarget(cell, `${dateKey(day)}`, hour);
      Object.keys(calendarCampaigns).filter((id) => !completedCampaigns.has(String(id))).forEach((id) => {
        const scheduled = scheduleDate(id);
        if (dateKey(scheduled) === dateKey(day) && scheduled.getHours() === hour) cell.appendChild(createScheduleEvent(id));
      });
      workspace.appendChild(cell);
    });
  });
}

function closeCampaignDetail() {
  document.getElementById('campaignDetailModal').classList.remove('active');
}

function showBlogWorkspace() {
  document.getElementById('blogWorkspaceModal').classList.add('active');
}

function closeBlogWorkspace() {
  document.getElementById('blogWorkspaceModal').classList.remove('active');
}

function switchBlogStep(step) {
  for (let i = 1; i <= 4; i++) {
    document.getElementById(`blogStep${i}`).style.display = 'none';
  }

  document.getElementById(`blogStep${step}`).style.display = 'block';

  const steps = document.querySelectorAll('.blog-step');
  steps.forEach((s, index) => {
    s.classList.toggle('active', index + 1 === step);
  });
}

function publishBlog() {
  alert('게시글이 Naver Blog에 발행되었습니다.\n\nURL: https://blog.naver.com/yourname/123456');
  closeBlogWorkspace();
}

function showLinkImport() {
  const sheet = document.createElement('div');
  sheet.className = 'import-sheet-backdrop';
  sheet.innerHTML = `<section class="import-sheet" role="dialog" aria-modal="true" aria-labelledby="importTitle">
    <div class="import-sheet-head"><div><p class="eyebrow">새 캠페인</p><h2 id="importTitle">링크 또는 모집 글 붙여넣기</h2></div><button type="button" class="modal-close" aria-label="닫기">×</button></div>
    <p class="import-help">Grok이 주소, 가능 요일·시간, 키워드와 보상 정보를 읽어 빈칸에 채울 준비를 합니다.</p>
    <textarea class="import-input" placeholder="캠페인 링크 또는 복사한 텍스트를 붙여넣으세요"></textarea>
    <div class="import-sheet-actions"><span class="import-status">Grok 자동 분석 대기</span><button type="button" class="btn btn-primary import-submit">정보 채우기</button></div>
  </section>`;
  document.body.appendChild(sheet);
  const close = () => sheet.remove();
  sheet.querySelector('.modal-close').addEventListener('click', close);
  sheet.addEventListener('click', (event) => { if (event.target === sheet) close(); });
  sheet.querySelector('.import-submit').addEventListener('click', () => {
    const parsed = parseCampaignText(sheet.querySelector('.import-input').value);
    sheet.querySelector('.import-status').textContent = `주소 ${parsed.address ? '✓' : '—'} · 요일 ${parsed.days ? '✓' : '—'} · 시간 ${parsed.time ? '✓' : '—'}`;
  });
}

function parseCampaignText(text) {
  const address = text.match(/(?:주소|위치)\s*[:：]?\s*([^\n]+)/i)?.[1]?.trim() || '';
  const days = text.match(/(월|화|수|목|금|토|일)(?:요일)?(?:\s*[~,-]?\s*(월|화|수|목|금|토|일)(?:요일)?)?/i)?.[0] || '';
  const time = text.match(/\d{1,2}\s*[:시]\s*\d{0,2}\s*(?:~|-|부터)\s*\d{1,2}\s*[:시]\s*\d{0,2}/i)?.[0] || '';
  return { address, days, time };
}

function manageCampaignSources() {
  const name = window.prompt('새 체험단 이름을 입력하세요');
  if (!name) return;
  const color = window.prompt('색상 HEX를 입력하세요', '#7c6cf2');
  if (!color) return;
  campaignSources[name.trim()] = color.trim();
  localStorage.setItem('campaignSources', JSON.stringify(campaignSources));
  alert(`${name.trim()} 색상을 저장했습니다.`);
}

function showSiteLogin() {
  alert('Naver Blog와 캠페인 사이트에 로그인합니다');
}

function syncCounts() {
  const listCount = document.getElementById('listCount');
  const campaignCount = document.getElementById('campaignCount');
  const list = document.getElementById('campaignList');
  const rowCount = list ? list.querySelectorAll('.campaign-row').length : 0;

  if (listCount) {
    listCount.textContent = String(rowCount);
  }

  if (campaignCount) {
    campaignCount.textContent = String(rowCount);
  }

  document.querySelectorAll('.kanban-column').forEach(function (column) {
    const count = column.querySelectorAll('.board-card').length;
    const countEl = column.querySelector('.column-count');

    if (countEl) {
      countEl.textContent = String(count);
      countEl.setAttribute('aria-label', count + '개');
    }
  });

  if (list && !list.querySelector('.campaign-row') && !list.querySelector('.empty-state')) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = '표시할 캠페인이 없습니다. 링크로 추가해 보세요.';
    list.appendChild(empty);
  }
}

function completeCampaign(id) {
  document.querySelectorAll(`.complete-toggle[data-campaign-id="${id}"]`).forEach((button) => { button.textContent = '✓'; button.classList.add('checked'); });
  completedCampaigns.add(String(id));
  localStorage.setItem('completedCampaigns', JSON.stringify([...completedCampaigns]));
  document.querySelectorAll(`[data-campaign-id="${id}"]`).forEach((node) => node.remove());
  syncCounts();
}

function enableBoardDrag() {
  Object.entries(boardStates).forEach(([id, columnId]) => {
    const card = document.querySelector(`.board-card[data-campaign-id="${id}"]`);
    const column = document.getElementById(columnId);
    if (card && column) column.insertBefore(card, column.querySelector('.drop-zone'));
  });
  document.querySelectorAll('.board-card').forEach((card) => {
    card.draggable = true;
    card.addEventListener('dragstart', (event) => {
      event.dataTransfer.setData('text/plain', card.dataset.campaignId);
      card.classList.add('dragging');
    });
    card.addEventListener('dragend', () => card.classList.remove('dragging'));
  });
  document.querySelectorAll('.kanban-column').forEach((column) => {
    column.addEventListener('dragover', (event) => { event.preventDefault(); column.classList.add('drag-over'); });
    column.addEventListener('dragleave', () => column.classList.remove('drag-over'));
    column.addEventListener('drop', (event) => {
      event.preventDefault();
      column.classList.remove('drag-over');
      const id = event.dataTransfer.getData('text/plain');
      const card = document.querySelector(`.board-card[data-campaign-id="${id}"]`);
      if (!card || !column.contains(card)) column.insertBefore(card, column.querySelector('.drop-zone'));
      boardStates[id] = column.id;
      localStorage.setItem('boardStates', JSON.stringify(boardStates));
      syncCounts();
    });
  });
}

function removeCampaign(id) {
  const row = document.querySelector(`.campaign-row[data-campaign-id="${id}"]`);
  const source = row || document.querySelector(`[data-campaign-id="${id}"]`);
  if (!source) return;

  const titleEl = source.querySelector('.row-title, h3');
  const title = titleEl ? titleEl.textContent.trim() : '이 캠페인';

  if (!window.confirm(`'${title}' 캠페인을 삭제할까요? 이 작업은 되돌릴 수 없습니다.`)) {
    return;
  }

  document.querySelectorAll(`[data-campaign-id="${id}"]`).forEach(function (node) {
    node.remove();
  });

  syncCounts();
}

document.addEventListener('click', function (event) {
  const action = event.target.closest('[data-action]');
  if (action) {
    event.stopPropagation();
    const id = action.getAttribute('data-campaign-id');
    if (action.getAttribute('data-action') === 'complete') {
      completeCampaign(id);
    } else if (action.getAttribute('data-action') === 'delete') {
      removeCampaign(id);
    } else {
      showCampaignDetail(id);
    }
    return;
  }

  const item = event.target.closest('[data-campaign-id][role="button"]');
  if (item) {
    showCampaignDetail(item.getAttribute('data-campaign-id'));
  }
});

document.addEventListener('keydown', function (event) {
  if (event.key !== 'Enter' && event.key !== ' ') return;

  const item = event.target.closest('[data-campaign-id][role="button"]');
  if (!item || event.target.closest('[data-action]')) return;

  event.preventDefault();
  showCampaignDetail(item.getAttribute('data-campaign-id'));
});

document.querySelectorAll('[data-calendar-mode]').forEach(function (button) {
  button.addEventListener('click', function () {
    const mode = button.getAttribute('data-calendar-mode');
    if (!CALENDAR_MODES.includes(mode)) return;
    calendarMode = mode;
    renderCalendar();
  });
});

document.getElementById('campaignDetailModal').addEventListener('click', function (event) {
  if (event.target === this) closeCampaignDetail();
});

document.querySelector('#campaignDetailModal .campaign-detail-inline-edit .btn-primary').addEventListener('click', function () {
  const date = document.querySelector('#campaignDetailModal input[type="date"]').value;
  const time = document.querySelector('#campaignDetailModal input[type="time"]').value;
  if (!date || !time) return;
  const title = document.getElementById('campaignDetailTitle').textContent;
  const id = Object.entries({1:'더블샷 명동',2:'홍대 피자바',3:'강남 스시앤',4:'이태원 카레 하우스'}).find(([, value]) => value === title)?.[0];
  if (id) visitDates[id] = `${date}T${time}`;
  renderCalendar();
});

document.getElementById('appleCalendarFile').addEventListener('change', async function () {
  const file = this.files[0];
  if (!file) return;
  const text = await file.text();
  const date = text.match(/DTSTART(?:;[^:]*)?:(\d{8})T(\d{4})/) || text.match(/DTSTART(?:;[^:]*)?:(\d{8})/);
  if (!date) return alert('Apple 캘린더 파일에서 시작 날짜를 찾지 못했습니다.');
  const formatted = `${date[1].slice(0,4)}-${date[1].slice(4,6)}-${date[1].slice(6,8)}`;
  const time = date[2] ? `${date[2].slice(0,2)}:${date[2].slice(2,4)}` : '12:00';
  document.querySelector('#campaignDetailModal input[type="date"]').value = formatted;
  document.querySelector('#campaignDetailModal input[type="time"]').value = time;
});

document.getElementById('blogWorkspaceModal').addEventListener('click', function (event) {
  if (event.target === this) closeBlogWorkspace();
});

document.addEventListener('keydown', function (event) {
  if (event.key !== 'Escape') return;
  closeCampaignDetail();
  closeBlogWorkspace();
});

document.querySelectorAll('[data-campaign-id]').forEach((node) => {
  if (completedCampaigns.has(node.dataset.campaignId)) node.remove();
});
syncCounts();
enableBoardDrag();
renderCalendar();
switchHomeView('list');
