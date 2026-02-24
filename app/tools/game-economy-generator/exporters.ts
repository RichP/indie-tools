export function downloadBlob(content: BlobPart, mime: string, filename: string){
  const blob = new Blob([content], { type:mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}

export function exportJSON(data: unknown, filename='economy.json'){
  downloadBlob(JSON.stringify(data, null, 2), 'application/json', filename);
}

export function exportCSV(rows: string[], filename='economy.csv'){
  downloadBlob(rows.join('\n'), 'text/csv', filename);
}
