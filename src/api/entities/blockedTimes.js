/** BlockedTime entity — 로컬 서버 경유 (테이블: blocked_times) */
import { makeTable } from './table';

const t = makeTable('blocked_times');
export const { list, filter, get, create, update, remove, subscribe } = t;
export const BlockedTime = t;
export default t;
