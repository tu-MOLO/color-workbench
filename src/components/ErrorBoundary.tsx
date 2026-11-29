import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('配色工作台界面异常', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{ maxWidth: 620, margin: '40px auto', padding: '0 20px' }}>
          <div className="card">
            <div className="card-head">
              <div>
                <h1 className="page-title" style={{ fontSize: 22 }}>界面出现异常</h1>
                <p className="page-desc">本地数据未受影响，已保存的内容仍保留在 IndexedDB 中。</p>
              </div>
            </div>
            <pre className="code-block">{this.state.error.message}</pre>
            <div className="flex mt-12">
              <button
                className="btn btn-primary"
                onClick={() => {
                  this.setState({ error: null });
                  window.location.reload();
                }}
              >
                重新加载
              </button>
              <button
                className="btn"
                onClick={() => this.setState({ error: null })}
              >
                仅关闭错误
              </button>
            </div>
            <p className="tiny faint mt-12">
              若问题重复出现，可先在「设置与数据」导出 JSON 备份，再清空本地数据后重试。
            </p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}