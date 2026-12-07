import { useEffect, useRef, useState } from 'react';
import { Archive, ChevronDown, Download, FolderOpen, Link2, Save, Upload } from 'lucide-react';
import { decodeState, MAX_STATE_LENGTH, shareState, type AtlasState } from '../domain/state';

const storageKey = 'energy-atlas.v1';

export function StorageControls({ state, onRestore, initialMessage }: {
  state: AtlasState; onRestore: (state: AtlasState) => void; initialMessage: string;
}) {
  const [open, setOpen] = useState(Boolean(initialMessage));
  const [message, setMessage] = useState(initialMessage);
  const [shared, setShared] = useState<{ url: string; snapshot: AtlasState } | null>(null);
  const url = shared?.snapshot === state ? shared.url : '';
  const fileInput = useRef<HTMLInputElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const storage = useRef<HTMLDivElement>(null);
  const fileRequest = useRef(0);

  useEffect(() => {
    if (!open) return;
    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !storage.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', dismissOutside);
    return () => document.removeEventListener('pointerdown', dismissOutside);
  }, [open]);

  function serializeState(formatted = false) {
    const serialized = JSON.stringify(state, null, formatted ? 2 : undefined);
    if (new Blob([serialized]).size > MAX_STATE_LENGTH) throw new Error('1 MB를 넘는 상태는 파일이나 브라우저에 저장할 수 없습니다.');
    return serialized;
  }

  function report(error: unknown, fallback: string) {
    setMessage(error instanceof Error ? error.message : fallback);
  }

  function restore(serialized: string) {
    const next = decodeState(serialized);
    onRestore(next);
    setShared(null);
    setMessage('저장한 상태를 불러왔습니다.');
  }

  async function importFile(file: File) {
    const request = ++fileRequest.current;
    try {
      if (file.size > MAX_STATE_LENGTH) throw new Error('상태 파일은 1 MB 이하여야 합니다.');
      const contents = await file.text();
      if (request === fileRequest.current) restore(contents);
    } catch (error) {
      if (request === fileRequest.current) report(error, '파일을 읽지 못했습니다.');
    }
  }

  function exportFile() {
    let serialized: string;
    try { serialized = serializeState(true); }
    catch (error) { report(error, 'JSON 상태 파일을 만들지 못했습니다.'); return; }
    const blob = new Blob([serialized], { type: 'application/json' });
    const address = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = address;
    link.download = 'energy-atlas.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(address), 1000);
    setMessage('JSON 상태 파일을 내보냈습니다.');
  }

  return (
    <div className="storage" ref={storage} onBlur={(event) => {
      if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }} onKeyDown={(event) => {
      if (event.key !== 'Escape' || !open) return;
      setOpen(false);
      toggle.current?.focus();
    }}>
      <button type="button" className="storage-toggle" ref={toggle} aria-expanded={open} aria-controls="storage-actions"
        onClick={() => setOpen((value) => !value)}><Archive aria-hidden="true" />저장 및 공유<ChevronDown className="storage-chevron" aria-hidden="true" /></button>
      {open && <div className="storage-actions panel" id="storage-actions">
        <span className="storage-group full-row">브라우저 저장소</span>
        <button type="button" onClick={() => {
          try {
            localStorage.setItem(storageKey, serializeState());
            setMessage('현재 상태를 이 브라우저에 저장했습니다.');
          } catch (error) { report(error, '브라우저 저장소를 사용할 수 없습니다. JSON으로 내보내세요.'); }
        }}><Save aria-hidden="true" />이 브라우저에 저장</button>
        <button type="button" onClick={() => {
          ++fileRequest.current;
          try {
            const saved = localStorage.getItem(storageKey);
            if (saved === null) throw new Error('이 브라우저에 저장한 상태가 없습니다.');
            restore(saved);
          } catch (error) { report(error, '브라우저에서 불러오지 못했습니다.'); }
        }}><FolderOpen aria-hidden="true" />브라우저에서 불러오기</button>
        <span className="storage-group full-row">파일과 링크</span>
        <button type="button" onClick={() => fileInput.current?.click()}><Upload aria-hidden="true" />JSON 불러오기</button>
        <input type="file" accept=".json,application/json" ref={fileInput} aria-label="JSON 상태 파일"
          className="visually-hidden" tabIndex={-1} onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void importFile(file);
          }} />
        <button type="button" onClick={exportFile}><Download aria-hidden="true" />JSON 내보내기</button>
        <button type="button" className="full-row" onClick={() => {
          const address = shareState(state, window.location.href);
          setShared(address ? { url: address, snapshot: state } : null);
          setMessage(address ? '공유 주소를 만들었습니다.' : '공유 주소가 너무 깁니다. JSON으로 내보내세요.');
        }}><Link2 aria-hidden="true" />공유 주소 만들기</button>
        {url && <div className="full-row share-output">
          <label>공유 주소<input readOnly value={url} onFocus={(event) => event.target.select()} /></label>
          <button type="button" onClick={() => {
            if (!navigator.clipboard) {
              setMessage('공유 주소 입력란에서 주소를 선택해 복사하세요.');
              return;
            }
            void navigator.clipboard.writeText(url)
              .then(() => setMessage('공유 주소를 복사했습니다.'))
              .catch(() => setMessage('공유 주소 입력란에서 주소를 선택해 복사하세요.'));
          }}>복사</button>
        </div>}
        <p role="status" className="full-row storage-status">
          {shared && !url ? '입력이 바뀌었습니다. 최신 상태의 공유 주소를 다시 만드세요.' : message}
        </p>
      </div>}
    </div>
  );
}
