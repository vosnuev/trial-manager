const HOME_VIEWS = ['list', 'calendar', 'board'];
const CALENDAR_MODES = ['month', 'week', 'day'];
const visitDates = {
  1: '2026-11-10T14:00',
  2: '2026-11-12T13:00'
};
let calendarMode = 'month';
let calendarAnchor = new Date('2026-11-10T12:00:00');

const calendarCampaigns = {
  1: { title: '더블샷 명동', station: '명동역', tone: '', time: '14:00' },
  2: { title: '홍대 피자바', station: '홍대입구역', tone: 'blue', time: '13:00' }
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

  const visitInput = document.querySelector('#campaignDetailModal input[type="datetime-local"]');
  if (visitInput && visitDates[id]) visitInput.value = visitDates[id];

  document.getElementById('campaignDetailModal').classList.add('active');
}

function dateKey(date) {
  return date.toISOString().slice(0, 10);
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
  event.draggable = true;
  event.dataset.campaignId = id;
  event.innerHTML = `${campaign.title}<span>방문 · ${campaign.station}</span>`;
  event.addEventListener('click', () => showCampaignDetail(id));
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
      Object.keys(calendarCampaigns).forEach((id) => {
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
      Object.keys(calendarCampaigns).forEach((id) => {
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
  alert('캠페인 링크를 입력하면 자동으로 정보가 가져와집니다');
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
    if (action.getAttribute('data-action') === 'delete') {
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

document.getElementById('blogWorkspaceModal').addEventListener('click', function (event) {
  if (event.target === this) closeBlogWorkspace();
});

document.addEventListener('keydown', function (event) {
  if (event.key !== 'Escape') return;
  closeCampaignDetail();
  closeBlogWorkspace();
});

syncCounts();
renderCalendar();
switchHomeView('list');
