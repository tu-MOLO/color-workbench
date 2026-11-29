import { useEffect, useState } from 'react';
import { useApp } from '../store';
import { clearAllData, storageEstimate } from '../lib/storage';
import { Modal } from '../components/ui';

export default function SettingsPage() {
  const { theme, setTheme, iaMode, setIaMode, memoryMode, reloadFavorites, toast } = useApp();
  const [usage, setUsage] = useState<{ usage: number; quota: number } | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');

  useEffect(() => {
    void storageEstimate().then(setUsage);
  }, []);

  const clear = async () => {
    if (confirmText !== 'DELETE') return;
    await clearAllData();
    await reloadFavorites();
    setConfirmOpen(false);
    setConfirmText('');
    toast('本地数据已清空', 'success');
  };

  const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(2)} MB`;

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">设置与数据</h1>
          <p className="page-desc">存储用量、备份与隐私。所有数据仅保存在本机浏览器，不上传服务器。</p>
        </div>
      </div>

      <section className="card">
        <div className="card-head">
          <div>
            <h3 className="card-title">外观</h3>
            <p className="card-sub">主题偏好保存到本机，不会上传</p>
          </div>
          <span className="badge">{theme === 'system' ? '跟随系统' : theme === 'light' ? '浅色' : '深色'}</span>
        </div>
        <div className="segmented">
          <button className={theme === 'dark' ? 'active' : ''} onClick={() => setTheme('dark')}>深色</button>
          <button className={theme === 'light' ? 'active' : ''} onClick={() => setTheme('light')}>浅色</button>
          <button className={theme === 'system' ? 'active' : ''} onClick={() => setTheme('system')}>跟随系统</button>
        </div>
        <p className="tiny faint mt-8">主题只改变工作台界面；方案色、审查结果与导出内容不受影响。</p>
      </section>

      <section className="card mt-16">
        <div className="card-head">
          <div>
            <h3 className="card-title">布局</h3>
            <p className="card-sub">极简只保留配色、我的与设置；经典保留取色与颜色清单</p>
          </div>
          <span className="badge">{iaMode === 'minimal' ? '极简' : '经典'}</span>
        </div>
        <div className="segmented">
          <button className={iaMode === 'minimal' ? 'active' : ''} onClick={() => setIaMode('minimal')}>极简</button>
          <button className={iaMode === 'classic' ? 'active' : ''} onClick={() => setIaMode('classic')}>经典</button>
        </div>
        <p className="tiny faint mt-8">两种布局共用同一份配色与颜色清单数据，切换不会改动内容。</p>
      </section>

      <div className="grid-2 mt-16">
        <section className="card">
          <div className="card-head">
            <h3 className="card-title">本地存储</h3>
            <span className={`badge ${memoryMode ? 'warn' : 'ok'}`}>{memoryMode ? '内存降级模式' : 'IndexedDB 正常'}</span>
          </div>
          {memoryMode ? (
            <p className="small" style={{ color: 'var(--warn)' }}>
              当前浏览器无法使用 IndexedDB（可能处于无痕模式或被策略禁用），数据仅保存在内存中，关闭页面后会丢失。建议导出 JSON 备份。
            </p>
          ) : null}
          <div className="stat-row">
            <div className="stat">
              <div className="stat-label">已用空间</div>
              <div className="stat-value">{usage ? mb(usage.usage) : '—'}</div>
            </div>
            <div className="stat">
              <div className="stat-label">配额上限</div>
              <div className="stat-value">{usage ? mb(usage.quota) : '—'}</div>
            </div>
          </div>
          <p className="tiny faint mt-12">
            图片在写入前会压缩为最长边 1600px、WebP 0.82（失败回退 JPEG 0.85），目标单张 ≤ 800KB。建议图片总量不超过 100MB。
          </p>
        </section>

        <section className="card">
          <div className="card-head">
            <h3 className="card-title">隐私与算法说明</h3>
          </div>
          <ul className="small muted" style={{ paddingLeft: 18, lineHeight: 1.9, margin: 0 }}>
            <li>无网络请求、无埋点、无第三方脚本；图片只在内存与本地 Blob 中处理。</li>
            <li>对比度依据 WCAG 2.1；APCA 为参考值，不作为合规结论。</li>
            <li>色盲模拟采用 Machado et al. (2009) 矩阵，仅用于设计预览。</li>
            <li>CMYK 为设备无关近似值，印刷请以 ICC 打样为准。</li>
            <li>导出 PNG 不包含原始照片的 EXIF / GPS 元数据。</li>
          </ul>
        </section>
      </div>

      <section className="card mt-16">
        <div className="card-head">
          <div>
            <h3 className="card-title">数据处理</h3>
            <p className="card-sub">清空操作不可撤销，请先导出备份</p>
          </div>
          <button className="btn btn-danger" onClick={() => setConfirmOpen(true)}>清空本地数据</button>
        </div>
        <p className="tiny faint">
          清空范围：方案快照、收藏夹、日历记录、图片 Blob、UI 偏好。清空后刷新页面会恢复默认示例配色。
        </p>
      </section>

      <Modal
        open={confirmOpen}
        title="确认清空本地数据"
        description="此操作不可撤销。请输入 DELETE 以确认。"
        onClose={() => { setConfirmOpen(false); setConfirmText(''); }}
        actions={
          <>
            <button className="btn" onClick={() => { setConfirmOpen(false); setConfirmText(''); }}>取消</button>
            <button className="btn btn-danger" onClick={clear} disabled={confirmText !== 'DELETE'}>确认清空</button>
          </>
        }
      >
        <input className="input mono" value={confirmText} onChange={(event) => setConfirmText(event.target.value)} placeholder="DELETE" autoFocus />
      </Modal>
    </div>
  );
}