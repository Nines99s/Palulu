import { useMemo, useState } from 'react';
import { useFavoritesContext } from '../context/FavoritesContext';
import { mergeProfile, normalize, reviewFavorite, type Profile } from '../lib/personalData';
import type { BreedingContext } from '../lib/breeding';

export function BackupPanel({ ctx }: { ctx: BreedingContext }) {
  const { profile, previous, error, damaged, replaceWithBackup } = useFavoritesContext();
  const [incoming, setIncoming] = useState<Profile>();
  const [message, setMessage] = useState('');
  const [undo, setUndo] = useState(false);
  const preview = useMemo(() => incoming && mergeProfile(profile, incoming), [incoming, profile]);
  const changed = useMemo(() => incoming?.favorites.filter((f) => reviewFavorite(f, ctx).length).length, [incoming, ctx]);

  function download() {
    const text = damaged ?? JSON.stringify(profile);
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Palulu-' + (damaged !== undefined ? '原始存储-' : '个人备份-') + Date.now() + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  async function read(file: File) {
    setIncoming(undefined);
    setUndo(false);
    setMessage('');
    try {
      if (file.size > 8 * 1024 * 1024) throw Error('备份超过 8 MB');
      const value = JSON.parse(await file.text());
      setIncoming(normalize(value));
    } catch (e) {
      setMessage(e instanceof SyntaxError ? '文件不是有效的 JSON' : String(e));
    }
  }

  function confirm(next: Profile) {
    if (!undo && JSON.stringify(next) === JSON.stringify(profile)) {
      setIncoming(undefined);
      setMessage('没有需要合并的记录，原快照已保留。');
      return;
    }
    if (!replaceWithBackup(next)) return;
    setMessage(undo ? '已恢复快照，可再次切换。' : '已合并，导入前的数据已保留。');
    setIncoming(undefined);
    setUndo(false);
  }

  return <details className="backup-panel">
    <summary>备份与恢复{profile.pending.length > 0 && ' · 待核 ' + profile.pending.length}</summary>
    <p>收藏 {profile.favorites.length} 条 · 已获取 {profile.collected.length} 处</p>
    <div className="profile-actions">
      <button onClick={download}>{damaged !== undefined ? '导出原文' : '导出备份'}</button>
      {damaged === undefined && <label>导入文件<input type="file" accept=".json,application/json"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void read(file);
        }} /></label>}
      {previous && <button onClick={() => { setIncoming(undefined); setUndo(true); setMessage(''); }}>恢复快照</button>}
    </div>
    {preview && <div className="import-preview">
      <p>新增收藏 {preview.newFavorites} 条、点位 {preview.newMarkers} 处。重复 {preview.repeated}，冲突 {preview.conflicts}，未匹配 {preview.unmatched}，需复核配方 {changed}。</p>
      <p>冲突保留本地值，冲突原文与未匹配记录随备份导出。</p>
      <div className="profile-actions">
        <button onClick={() => confirm(preview.profile)}>确认合并</button>
        <button onClick={() => setIncoming(undefined)}>取消</button>
      </div>
    </div>}
    {undo && previous && <>
      <p>恢复为 {previous.favorites.length} 条收藏、{previous.collected.length} 处已获取。现有数据将保存为可切回的快照。</p>
      <div className="profile-actions">
        <button onClick={() => confirm(previous)}>确认恢复</button>
        <button onClick={() => setUndo(false)}>取消</button>
      </div>
    </>}
    {profile.pending.length > 0 && <details><summary>查看待核原文</summary>
      <pre>{JSON.stringify(profile.pending, null, 2)}</pre></details>}
    {(message || error) && <p role="status">{error || message}</p>}
  </details>;
}
