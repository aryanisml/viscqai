import React, { useState } from 'react';
import { TopBar } from '../../components/layout/TopBar';
import { MOCK } from '../../services/mockData';

function RetrainModal({ onClose }: { onClose: () => void }) {
  const [progress, setProgress] = useState(0);
  const [msg, setMsg]           = useState('');
  const [started, setStarted]   = useState(false);
  const [done, setDone]         = useState(false);

  const steps = ['Loading dataset…','Engineering features…','Training model…','Evaluating on test set…','Saving model artefact…','Complete.'];

  const startRetrain = () => {
    setStarted(true); setDone(false); setProgress(0);
    let i = 0;
    const iv = setInterval(() => {
      setMsg(steps[i]);
      setProgress(Math.round((i + 1) / steps.length * 100));
      i++;
      if (i >= steps.length) { clearInterval(iv); setDone(true); }
    }, 700);
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 480 }}>
        <div className="modal-header"><h3 className="modal-title">Re-train model</h3><button className="modal-close" onClick={onClose}>✕</button></div>
        <div className="modal-body">
          <p style={{ fontSize: 13, color: '#666', marginBottom: 14, lineHeight: 1.6 }}>The model will be retrained on the current dataset. This typically takes 30–90 seconds.</p>
          <div className="info-box info-box-amber">
            <strong>What happens during retraining:</strong><br/>
            1. Dataset loaded from the data store<br/>
            2. Features re-engineered (rolling averages, rate-of-change, cross-parameter terms)<br/>
            3. Model trained with configured hyperparameters<br/>
            4. Evaluation metrics updated<br/>
            5. New model artefact saved and activated
          </div>
          {started && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 12, color: '#666', marginBottom: 8, fontWeight: 500 }}>{msg}</div>
              <div className="progress-track"><div className="progress-fill" style={{ width: `${progress}%` }} /></div>
            </div>
          )}
          {done && <div className="info-box info-box-green" style={{ marginBottom: 14 }}>✓ Model retrained successfully. Metrics updated. New version is now active.</div>}
          <div style={{ display: 'flex', gap: 8 }}>
            {!done && <button className="btn btn-primary" onClick={startRetrain} disabled={started && !done}>{started && !done ? 'Training…' : 'Start retraining'}</button>}
            {done  && <button className="btn btn-primary" onClick={onClose}>Close</button>}
            {!done && <button className="btn btn-outline" onClick={onClose}>Cancel</button>}
          </div>
        </div>
      </div>
    </div>
  );
}

function ConfusionMatrixModal({ onClose }: { onClose: () => void }) {
  const cells = [
    { label: 'True positive', value: 2482, sub: 'Correctly predicted Replace', bg: '#EAF3DE', col: '#27500A' },
    { label: 'False negative', value: 355,  sub: 'Missed replacements',         bg: '#FCEBEB', col: '#791F1F' },
    { label: 'False positive', value: 55,   sub: 'Unnecessary alerts',          bg: '#FFF3EB', col: '#633806' },
    { label: 'True negative', value: 2526, sub: 'Correctly predicted OK',       bg: '#EAF3DE', col: '#27500A' },
  ];
  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 480 }}>
        <div className="modal-header"><h3 className="modal-title">Confusion matrix — classifier</h3><button className="modal-close" onClick={onClose}>✕</button></div>
        <div className="modal-body">
          <p style={{ fontSize: 13, color: '#666', marginBottom: 14, lineHeight: 1.6 }}>Results on the held-out test set (Q2–Q4 2025 — data the model never saw during training).</p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 16 }}>
            {cells.map(c => (
              <div key={c.label} style={{ background: c.bg, borderRadius: 10, padding: '14px', textAlign: 'center' }}>
                <div style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 28, fontWeight: 700, color: c.col }}>{c.value.toLocaleString()}</div>
                <div style={{ fontSize: 11, fontWeight: 700, color: c.col, marginTop: 4 }}>{c.label}</div>
                <div style={{ fontSize: 10, color: c.col, opacity: 0.8, marginTop: 2 }}>{c.sub}</div>
              </div>
            ))}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8, marginBottom: 14 }}>
            {[['Precision','0.978'],['Recall','0.875'],['F1 score','0.924']].map(([l,v]) => (
              <div key={l} className="card" style={{ padding: 12, textAlign: 'center' }}><div style={{ fontSize: 11, color: '#AAA', textTransform: 'uppercase', letterSpacing: .5, marginBottom: 4 }}>{l}</div><div style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 20, fontWeight: 700 }}>{v}</div></div>
            ))}
          </div>
          <div className="info-box info-box-blue">The model correctly identified 2,482 of 2,837 genuine replacement cases (87.5% recall). 55 false positives means 55 unnecessary alerts — acceptable since the cost of a missed replacement far exceeds an unnecessary one.</div>
        </div>
      </div>
    </div>
  );
}

function ThresholdModal({ onClose }: { onClose: () => void }) {
  const [val, setVal] = useState(5);
  const contamination = (val / 100).toFixed(2);
  const catchRate   = Math.min(98, 70 + val * 1.4);
  const falseSupp   = Math.max(1, val * 0.6);
  const advice = val <= 5 ? 'Well-balanced for demo environments. Recommended.' : val <= 12 ? 'Moderate. Higher suppression — watch for masked genuine alerts.' : 'Aggressive. Risk of suppressing real degradation. Use with caution.';

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 480 }}>
        <div className="modal-header"><h3 className="modal-title">Adjust false alarm threshold</h3><button className="modal-close" onClick={onClose}>✕</button></div>
        <div className="modal-body">
          <p style={{ fontSize: 13, color: '#666', marginBottom: 14, lineHeight: 1.6 }}>The contamination parameter controls how aggressively the Isolation Forest suppresses anomalies. Lower = more conservative. Higher = more aggressive.</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 4 }}>
            <span style={{ fontSize: 12, color: '#AAA', fontWeight: 600 }}>Conservative</span>
            <input type="range" min="1" max="20" value={val} onChange={e => setVal(+e.target.value)} style={{ flex: 1, accentColor: '#E85D00' }} />
            <span style={{ fontSize: 12, color: '#AAA', fontWeight: 600 }}>Aggressive</span>
            <span style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 14, fontWeight: 700, color: '#E85D00', minWidth: 36 }}>{contamination}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8, margin: '14px 0' }}>
            {[['Catch rate', `${Math.round(catchRate)}%`, '#1D9E75'], ['False suppression', `${Math.round(falseSupp)}%`, '#E85D00'], ['Net reduction', `${Math.round(catchRate - falseSupp)}%`, '#378ADD']].map(([l,v,c]) => (
              <div key={l} className="card" style={{ padding: 12, textAlign: 'center' }}><div style={{ fontSize: 10, color: '#AAA', textTransform: 'uppercase', letterSpacing: .5, marginBottom: 4 }}>{l}</div><div style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 20, fontWeight: 700, color: c }}>{v}</div></div>
            ))}
          </div>
          <div className="info-box info-box-amber" style={{ marginBottom: 14 }}>{advice}</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-primary" onClick={() => { window.alert('Threshold saved.'); onClose(); }}>Save threshold</button>
            <button className="btn btn-outline" onClick={onClose}>Cancel</button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Models() {
  const [modal, setModal] = useState<string | null>(null);
  const models = MOCK.models;

  const modelMeta = [
    { type: 'classifier' as const, title: 'Oil degradation classifier', desc: 'Gradient Boosting (scikit-learn). Predicts whether oil will require replacement within 14 days. Trained on 5 vessels × 24 months across all three scenario types.', conf: 91, actions: [['Re-train','retrain'],['Confusion matrix','cm']], metrics: [['F1 score','0.924'],['Precision','0.978'],['Recall','0.875'],['Last trained','Today']] },
    { type: 'regressor' as const,  title: 'Remaining useful life — regression model', desc: 'Gradient Boosting Regressor. Predicts days-to-replacement as a continuous value. Directly feeds the day-count chips on vessel cards.', conf: 97, actions: [['Re-train','retrain'],['Threshold','threshold']], metrics: [['MAE','3.86 days'],['RMSE','5.43 days'],['R²','0.974'],['Last trained','Today']] },
    { type: 'anomaly' as const,    title: 'False alarm detector — anomaly model', desc: 'Isolation Forest trained on normal-operation data only. Suppresses single-parameter spikes when cross-parameter signals remain stable — powers the alert suppression layer.', conf: 89, actions: [['Re-train','retrain'],['Adjust threshold','threshold']], metrics: [['Catch rate','94.8%'],['False suppression','3.6%'],['Contamination','0.05'],['Last trained','Today']] },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <TopBar title="Models" badge="3 models loaded" />
      <div style={{ flex: 1, padding: 24, overflowY: 'auto' }}>

        {/* Continuous learning status */}
        <div className="info-box info-box-blue" style={{ marginBottom: 20 }}>
          <strong>Continuous learning enabled.</strong> {MOCK.clStatus.verified_count} of {MOCK.clStatus.trigger_at} verified readings accumulated. Model retrain triggers automatically when {MOCK.clStatus.trigger_at} lab or SME-verified readings are received via the ingestion pipeline.
        </div>

        {modelMeta.map(m => {
          const mdl = models.find(x => x.model_type === m.type)!;
          return (
            <div key={m.type} className="card" style={{ marginBottom: 14 }}>
              <div style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 14, fontWeight: 700, color: '#1A1A2E', marginBottom: 5, letterSpacing: -.2 }}>{m.title}</div>
              <p style={{ fontSize: 12, color: '#666', marginBottom: 14, lineHeight: 1.6 }}>{m.desc}</p>

              <div style={{ display: 'flex', gap: 18, marginBottom: 14, flexWrap: 'wrap' }}>
                {m.metrics.map(([l, v]) => (
                  <div key={l}>
                    <div style={{ fontSize: 11, color: '#AAA', fontWeight: 700, textTransform: 'uppercase', letterSpacing: .5 }}>{l}</div>
                    <div style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 16, fontWeight: 700, color: '#0A0A0A', marginTop: 3 }}>{v}</div>
                  </div>
                ))}
              </div>

              <div style={{ fontSize: 11, color: '#AAA', fontWeight: 600, marginBottom: 4 }}>Model confidence</div>
              <div className="progress-track"><div className="progress-fill" style={{ width: `${m.conf}%` }} /></div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button className="btn btn-primary btn-sm" onClick={() => setModal('retrain')}>Re-train</button>
                {m.type === 'classifier' && <button className="btn btn-outline btn-sm" onClick={() => setModal('cm')}>View confusion matrix</button>}
                {m.type === 'anomaly'    && <button className="btn btn-outline btn-sm" onClick={() => setModal('threshold')}>Adjust threshold</button>}
                <button className="btn btn-outline btn-sm" onClick={() => window.alert(`Exported: model_${m.type}_v1.pkl`)}>Export model</button>
              </div>
            </div>
          );
        })}
      </div>

      {modal === 'retrain'   && <RetrainModal onClose={() => setModal(null)} />}
      {modal === 'cm'        && <ConfusionMatrixModal onClose={() => setModal(null)} />}
      {modal === 'threshold' && <ThresholdModal onClose={() => setModal(null)} />}
    </div>
  );
}
