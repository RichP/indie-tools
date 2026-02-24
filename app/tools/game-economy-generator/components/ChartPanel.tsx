"use client";
import React, { useMemo, useRef } from 'react';
import Panel from '@/components/ui/Panel';
import Button from '@/components/ui/Button';
import { Line } from 'react-chartjs-2';
import { exportCSV as exportCSVHelper } from '../exporters';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { CHART_PALETTE, CHART_OVERLAY_PALETTE } from '../constants';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend);

type Overlay = { label:string; history: Array<{ t:number; stocks: Record<string, number> }>; };
type Marker = { t:number; label:string };
type Props = {
  history: Array<{ t:number; stocks: Record<string, number> }>;
  stocks: string[];
  nodes: Array<{ id:string; name:string }>;
  overlays?: Overlay[];
  marker?: Marker;
};

export default function ChartPanel({ history, stocks, nodes, overlays, marker }: Props){
  const chartRef = useRef<any>(null);
  const chartData = useMemo(()=>{
    const labels = history.map(h=> h.t);
  const palette = CHART_PALETTE as readonly string[];
    const datasets: any[] = stocks.map((id, i)=> ({
      label: nodes.find(n=> n.id===id)?.name || id,
      data: history.map(h=> h.stocks[id]||0),
      fill: false,
      borderColor: palette[i%palette.length],
      tension: 0.2,
      pointRadius: 0
    }));
    if(overlays && overlays.length){
  const overlayColors = CHART_OVERLAY_PALETTE as readonly string[];
      overlays.forEach((ov, oi)=>{
        stocks.forEach((id, si)=>{
          datasets.push({
            label: `${nodes.find(n=> n.id===id)?.name || id} (${ov.label})`,
            data: ov.history.map(h=> h.stocks[id]||0),
            fill: false,
            borderDash: [4,2],
            borderColor: overlayColors[(oi+si)%overlayColors.length],
            tension: 0.2,
            pointRadius: 0
          });
        });
      });
    }
    if(marker){
      const tIndex = labels.findIndex(x=> x===marker.t);
      if(tIndex>=0){
        datasets.push({
          label: `Marker: ${marker.label}`,
          data: labels.map((_,i)=> i===tIndex? Math.max(...datasets.flatMap(d=> d.data || [0])) : null),
          borderColor: '#f97316',
          pointRadius: 0,
          spanGaps: true,
          borderWidth: 1,
          stepped: false,
        } as any);
      }
    }
    return { labels, datasets };
  }, [history, stocks, nodes, overlays, marker]);
  function exportPNG(){ try { const chart=chartRef.current; if(chart && typeof chart.toBase64Image==='function'){ const url=chart.toBase64Image(); const a=document.createElement('a'); a.href=url; a.download='economy-chart.png'; document.body.appendChild(a); a.click(); a.remove(); } } catch(_){}}
  function exportOverlayCSV(){
    try{
      if(!overlays || !overlays.length) return;
      const lines: string[] = [];
      overlays.forEach(ov=>{
        const header = ['t', ...stocks.map(id=> (nodes.find(n=> n.id===id)?.name||id) + ` (${ov.label})`)].join(',');
        lines.push(header);
        ov.history.forEach(h=>{ lines.push([h.t, ...stocks.map(id=> h.stocks[id]??0)].join(',')); });
        lines.push('');
      });
      exportCSVHelper(lines, 'economy-overlays.csv');
    }catch(_){ }
  }

  return (
    <Panel className="w-[520px] max-h-[60%] overflow-hidden p-2">
      <div className="uppercase text-[10px] opacity-70 mb-1">Currency Over Time</div>
      <div className="w-full h-48">
        <Line ref={chartRef} data={chartData} options={{ responsive:true, maintainAspectRatio:false, animation:false, scales:{ x:{ ticks:{ font:{ family:'monospace', size:10 } } }, y:{ ticks:{ font:{ family:'monospace', size:10 } } } }, plugins:{ legend:{ labels:{ font:{ family:'monospace', size:10 } } } } }} />
      </div>
      <div className="mt-2 flex items-center gap-2">
        <Button size="sm" onClick={exportPNG}>Export Chart PNG</Button>
        {overlays && overlays.length>0 && <Button size="sm" onClick={exportOverlayCSV}>Export Sensitivity CSV</Button>}
      </div>
      {marker && (
        <div className="mt-1 text-[10px] opacity-70">Marker at t={marker.t}: {marker.label}</div>
      )}
    </Panel>
  );
}
