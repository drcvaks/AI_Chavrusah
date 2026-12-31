import { beforeEach, describe, expect, it, vi } from 'vitest';
import { rememberLastSession, resolveReaderSession } from '../src/services/learning/quick-reader';
const mocks=vi.hoisted(()=>({get:vi.fn(),set:vi.fn(),list:vi.fn(),create:vi.fn()}));
vi.mock('@react-native-async-storage/async-storage',()=>({default:{getItem:mocks.get,setItem:mocks.set}}));
vi.mock('../src/services/learning/index',()=>({listSessions:mocks.list,createLearningSession:mocks.create}));
beforeEach(()=>{vi.resetAllMocks();mocks.get.mockResolvedValue(null);mocks.set.mockResolvedValue(undefined);mocks.create.mockResolvedValue({id:'created'});});
describe('reader entry session selection',()=>{
 it('reuses a remembered session only when it is in the authenticated user’s list',async()=>{
  mocks.get.mockResolvedValue('foreign');mocks.list.mockResolvedValue([{id:'open',ended_at:null}]);
  expect(await resolveReaderSession('learner')).toBe('open');expect(mocks.create).not.toHaveBeenCalled();
 });
 it('continues the remembered owned session rather than silently opening another one',async()=>{
  mocks.get.mockResolvedValue('remembered');mocks.list.mockResolvedValue([{id:'newer',ended_at:null},{id:'remembered',ended_at:'ended'}]);
  expect(await resolveReaderSession('learner')).toBe('remembered');
 });
 it('creates a starter session with the learner identity and selected depth when none exist',async()=>{
  mocks.list.mockResolvedValue([]);expect(await resolveReaderSession('learner','BE_IYUN')).toBe('created');
  expect(mocks.create).toHaveBeenCalledWith('learner',expect.objectContaining({title:'Personal Learning',depth_mode:'BE_IYUN'}));
  expect(mocks.set).toHaveBeenCalledWith('last-reader-session:v1:learner','created');
 });
 it('keeps device storage failure separate from the authenticated session list',async()=>{
  mocks.get.mockRejectedValue(new Error('unavailable'));mocks.set.mockRejectedValue(new Error('unavailable'));mocks.list.mockResolvedValue([{id:'owned',ended_at:null}]);
  expect(await resolveReaderSession('learner')).toBe('owned');await expect(rememberLastSession('learner','owned')).resolves.toBeUndefined();
 });
});
