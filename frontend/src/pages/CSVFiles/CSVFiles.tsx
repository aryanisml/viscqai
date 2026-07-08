import React, { useState } from 'react';
import { TopBar } from '../../components/layout/TopBar';
import { MOCK } from '../../services/mockData';
import { CsvFile } from '../../types';
import { formatDate, formatFileSize } from '../../utils';

export default function CSVFiles() {
  const [files, setFiles]     = useState<CsvFile[]>(MOCK.csvFiles);
  const [search, setSearch]   = useState('');
  const [vessel, setVessel]   = useState('');
  const [type,   setType]     = useState('');

  const filtered = files.filter(f => {
    if (search && !f.filename.toLowerCase().includes(search.toLowerCase())) return false;
    if (vessel && f.vessel_scope !== vessel && !f.vessel_scope.includes(vessel)) return false;
    if (type   && f.file_type !== type.toLowerCase().replace(/ /g,'_')) return false;
    return true;
  });

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const newFile: CsvFile = {
      file_id: 'f-' + Date.now(), filename: file.name,
      vessel_scope: 'All vessels', file_type: 'manual_upload',
      size_bytes: file.size, row_count: 0, tags: ['Manual upload'],
      uploaded_at: new Date().toISOString(), uploaded_by: 'Vijay R.',
    };
    setFiles(prev => [newFile, ...prev]);
  };

  const handleDelete = (id: string) => {
    if (window.confirm('Delete this file? This cannot be undone.')) {
      setFiles(prev => prev.filter(f => f.file_id !== id));
    }
  };

  const handleDownload = (f: CsvFile) => {
    const blob = new Blob([`vessel_id,timestamp,viscosity_cst\nSample data for ${f.filename}`], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = f.filename; a.click();
  };

  const typeLabels: Record<string, string> = { sensor_data: 'Sensor data', scenario_replay: 'Scenario replay', manual_upload: 'Manual upload', system_export: 'System export' };
  const typeColors: Record<string, string> = { sensor_data: '#378ADD', scenario_replay: '#E24B4A', manual_upload: '#E85D00', system_export: '#1D9E75' };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <TopBar title="Data — CSV files" badge={`${files.length} files`} />
      <div style={{ flex: 1, padding: 24, overflowY: 'auto' }}>

        {/* Upload zone */}
        <label style={{ display: 'block', border: '2px dashed #D5D5D5', borderRadius: 12, padding: 30, textAlign: 'center', cursor: 'pointer', transition: 'all .15s', marginBottom: 18, background: '#fff' }}
          onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = '#E85D00'; (e.currentTarget as HTMLElement).style.background = '#FFF3EB'; }}
          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = '#D5D5D5'; (e.currentTarget as HTMLElement).style.background = '#fff'; }}>
          <div style={{ width: 44, height: 44, background: '#F0F0F0', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 10px' }}>
            <svg viewBox="0 0 20 20" fill="none" stroke="#999" strokeWidth="1.5" width={20} height={20}><path d="M10 13V4M6 8l4-4 4 4"/><path d="M3 15h14"/></svg>
          </div>
          <p style={{ fontSize: 13, color: '#888', margin: '0 0 4px', fontWeight: 600 }}>Drop a CSV file here or click to upload</p>
          <span style={{ fontSize: 11, color: '#CCC' }}>Supported: .csv · Max 50 MB</span>
          <input type="file" accept=".csv" style={{ display: 'none' }} onChange={handleUpload} />
        </label>

        {/* Toolbar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
          <input className="filter-input" placeholder="Search file name…" value={search} onChange={e => setSearch(e.target.value)} style={{ minWidth: 200 }} />
          <select className="filter-input" value={vessel} onChange={e => setVessel(e.target.value)}>
            <option value="">All vessels</option>
            <option>VSL-001</option><option>VSL-002</option><option>VSL-003</option><option>All vessels</option>
          </select>
          <select className="filter-input" value={type} onChange={e => setType(e.target.value)}>
            <option value="">All types</option>
            <option>Sensor data</option><option>Scenario replay</option><option>Manual upload</option><option>System export</option>
          </select>
          <button className="btn btn-outline btn-sm" onClick={() => { setSearch(''); setVessel(''); setType(''); }}>Clear</button>
          <span style={{ fontSize: 12, color: '#AAA', marginLeft: 'auto', fontWeight: 500 }}>{filtered.length} of {files.length} files</span>
        </div>

        {/* File list */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filtered.length === 0 && (
            <div style={{ textAlign: 'center', padding: 40, color: '#CCC', fontSize: 13 }}>No files match the current filters.</div>
          )}
          {filtered.map(f => (
            <div key={f.file_id} className="card" style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 18px' }}
              onMouseEnter={e => (e.currentTarget as HTMLElement).style.borderColor = '#E85D00'}
              onMouseLeave={e => (e.currentTarget as HTMLElement).style.borderColor = '#E8E8E8'}>
              {/* Icon */}
              <div style={{ width: 42, height: 42, background: '#FFF3EB', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, border: '1px solid #FFBD94' }}>
                <svg viewBox="0 0 20 20" fill="none" stroke="#E85D00" strokeWidth="1.5" width={20} height={20}><path d="M4 2h8l4 4v12a1 1 0 01-1 1H4a1 1 0 01-1-1V3a1 1 0 011-1z"/><path d="M12 2v4h4"/><path d="M6 9h8M6 12h5"/></svg>
              </div>
              {/* Info */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#0A0A0A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: "'Space Grotesk',sans-serif" }}>{f.filename}</div>
                <div style={{ fontSize: 11, color: '#AAA', marginTop: 3, fontWeight: 500 }}>Uploaded: {formatDate(f.uploaded_at)} &nbsp;·&nbsp; {f.row_count > 0 ? f.row_count.toLocaleString() + ' rows' : '—'} &nbsp;·&nbsp; {formatFileSize(f.size_bytes)}</div>
                <div style={{ display: 'flex', gap: 5, marginTop: 6, flexWrap: 'wrap' }}>
                  {f.tags.map(t => <span key={t} style={{ fontSize: 10, padding: '2px 8px', borderRadius: 99, fontWeight: 600, background: '#FAFAFA', border: '1px solid #E8E8E8', color: '#666' }}>{t}</span>)}
                  <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 99, fontWeight: 700, background: typeColors[f.file_type] + '18', border: `1px solid ${typeColors[f.file_type]}40`, color: typeColors[f.file_type] }}>{typeLabels[f.file_type]}</span>
                </div>
              </div>
              {/* Size */}
              <div style={{ fontSize: 12, color: '#888', fontWeight: 600, flexShrink: 0, minWidth: 55, textAlign: 'right' }}>{formatFileSize(f.size_bytes)}</div>
              {/* Actions */}
              <div style={{ display: 'flex', gap: 7, flexShrink: 0 }}>
                <button className="btn btn-outline btn-sm" onClick={() => handleDownload(f)}>Download</button>
                <button className="btn btn-danger btn-sm" onClick={() => handleDelete(f.file_id)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
