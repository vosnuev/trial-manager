/** Campaign entity — 로컬 서버 경유 (테이블: campaigns) */
import { makeTable } from './table';

const t = makeTable('campaigns');
export const { list, filter, get, create, update, remove, subscribe } = t;
export const Campaign = t;
export default t;
