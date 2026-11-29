import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useApp } from '../store';

export function Toasts() {
  const { toasts } = useApp();
  return (
    <div className="toast-stack" aria-live="polite">
      {toasts.map((item) => (
        <div key={item.id} className={`toast ${item.tone}`}>
          {item.message}
        </div>
      ))}
    </div>
  );
}

export function CopyButton({
  text,
  label = '复制',
  small = true,
  style
}: {
  text: string;
  label?: string;
  small?: boolean;
  style?: CSSProperties;
}) {
  const { toast } = useApp();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        textarea.remove();
      }
      setCopied(true);
      toast('已复制到剪贴板', 'success');
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast('复制失败，请手动选择文本', 'error');
    }
  };

  return (
    <button className={`btn ${small ? 'btn-sm' : ''} btn-ghost`} onClick={copy} type="button" style={style}>
      {copied ? '已复制' : label}
    </button>
  );
}

export function Modal({
  open,
  title,
  description,
  children,
  onClose,
  actions
}: {
  open: boolean;
  title: string;
  description?: string;
  children?: ReactNode;
  onClose: () => void;
  actions?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(event) => event.stopPropagation()}>
        <h3 className="modal-title">{title}</h3>
        {description ? <p className="modal-desc">{description}</p> : null}
        {children}
        <div className="modal-actions">
          {actions ?? <button className="btn" onClick={onClose}>关闭</button>}
        </div>
      </div>
    </div>
  );
}

export function Dot({ hex, size = 14, radius = 50 }: { hex: string; size?: number; radius?: number }) {
  return (
    <span
      className="dot"
      style={{ background: hex, width: size, height: size, borderRadius: radius, display: 'inline-block' }}
    />
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="empty-state">{children}</div>;
}

export function useDebounced<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function useMountedRef() {
  const ref = useRef(true);
  useEffect(() => {
    ref.current = true;
    return () => {
      ref.current = false;
    };
  }, []);
  return ref;
}