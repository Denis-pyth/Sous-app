import type { WorkLogDTO } from '../features/journal/types';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatInlineHtml(text: string): string {
  return escapeHtml(text)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
}

/**
 * Safely converts Markdown text into semantic HTML for PDF print view and Word (.doc) export.
 */
export function markdownToCleanHtml(markdown: string): string {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const html: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      i++;
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
      html.push('<hr />');
      i++;
      continue;
    }

    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = Math.min(4, Math.max(1, headingMatch[1].length));
      const text = headingMatch[2].replace(/:$/, '').trim();
      html.push(`<h${level}>${formatInlineHtml(text)}</h${level}>`);
      i++;
      continue;
    }

    const boldLabelMatch = line.match(/^\*\*([^*]+?):?\*\*$/);
    if (boldLabelMatch) {
      const text = boldLabelMatch[1].replace(/:$/, '').trim();
      html.push(`<h4>${escapeHtml(text)}</h4>`);
      i++;
      continue;
    }

    if (/^[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(`<li>${formatInlineHtml(lines[i].trim().replace(/^[-*•]\s+/, ''))}</li>`);
        i++;
      }
      html.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(`<li>${formatInlineHtml(lines[i].trim().replace(/^\d+\.\s+/, ''))}</li>`);
        i++;
      }
      html.push(`<ol>${items.join('')}</ol>`);
      continue;
    }

    const paraLines: string[] = [];
    while (i < lines.length) {
      const next = lines[i].trim();
      if (
        !next ||
        /^(#{1,4})\s+/.test(next) ||
        /^[-*•]\s+/.test(next) ||
        /^\d+\.\s+/.test(next) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(next) ||
        /^\*\*([^*]+?):?\*\*$/.test(next)
      ) {
        break;
      }
      paraLines.push(next);
      i++;
    }
    html.push(`<p>${formatInlineHtml(paraLines.join(' '))}</p>`);
  }

  return html.join('\n');
}

function formatDateHeading(logDate: string): string {
  const parsed = new Date(`${logDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return logDate;
  return parsed.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function buildJournalMarkdown(logs: WorkLogDTO[]): string {
  if (logs.length === 0) return '# SEKH Work Journal\n\nNo entries recorded yet.';
  return logs
    .map((entry) => {
      const source = entry.source === 'voice' ? 'Voice capture' : 'Text note';
      return `# ${formatDateHeading(entry.logDate)}\n\n*${source}*\n\n${entry.statusUpdate.trim()}`;
    })
    .join('\n\n---\n\n');
}

function buildPrintableDocument(options: {
  title: string;
  subtitle?: string;
  markdown: string;
  forWord?: boolean;
}): string {
  const bodyHtml = markdownToCleanHtml(options.markdown);
  const generatedOn = new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const wordNs = options.forWord
    ? ' xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"'
    : '';

  return `<!DOCTYPE html>
<html lang="en"${wordNs}>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(options.title)}</title>
  <style>
    @page { margin: 18mm 16mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
      color: #202522;
      background: #FFFFFF;
      font-size: 10.5pt;
      line-height: 1.55;
      margin: 0;
      padding: ${options.forWord ? '24px' : '0'};
    }
    .doc-header {
      border-bottom: 1.5px solid #14583D;
      padding-bottom: 12px;
      margin-bottom: 20px;
    }
    .brand {
      font-size: 9pt;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #14583D;
      margin-bottom: 6px;
    }
    .doc-title {
      font-size: 19pt;
      font-weight: 700;
      letter-spacing: -0.02em;
      margin: 0;
      color: #202522;
    }
    .doc-subtitle {
      font-size: 9.5pt;
      color: #555E58;
      margin: 5px 0 0 0;
    }
    h1 {
      font-size: 14pt;
      font-weight: 700;
      color: #202522;
      margin: 20px 0 6px 0;
      page-break-after: avoid;
    }
    h2 {
      font-size: 12.5pt;
      font-weight: 700;
      color: #14583D;
      margin: 16px 0 6px 0;
      page-break-after: avoid;
    }
    h3, h4 {
      font-size: 10.5pt;
      font-weight: 700;
      color: #202522;
      margin: 12px 0 4px 0;
      page-break-after: avoid;
    }
    p {
      margin: 0 0 8px 0;
      color: #2F3632;
    }
    ul, ol {
      margin: 4px 0 10px 0;
      padding-left: 20px;
      color: #2F3632;
    }
    li {
      margin-bottom: 4px;
    }
    code {
      font-family: ui-monospace, Menlo, Consolas, monospace;
      font-size: 9.5pt;
      background: #F3F4F0;
      padding: 1px 4px;
      border-radius: 3px;
    }
    hr {
      border: 0;
      border-top: 1px solid #E3E6E1;
      margin: 18px 0;
    }
    .doc-footer {
      border-top: 1px solid #E3E6E1;
      margin-top: 28px;
      padding-top: 8px;
      font-size: 8.5pt;
      color: #5F6963;
    }
  </style>
</head>
<body>
  <header class="doc-header">
    <div class="brand">SEKH · Your work. Documented.</div>
    <h1 class="doc-title">${escapeHtml(options.title)}</h1>
    ${options.subtitle ? `<p class="doc-subtitle">${escapeHtml(options.subtitle)}</p>` : ''}
  </header>
  <main>
    ${bodyHtml}
  </main>
  <footer class="doc-footer">
    Exported from SEKH on ${escapeHtml(generatedOn)}
  </footer>
</body>
</html>`;
}

/**
 * Opens the browser's vector Save-as-PDF print dialog using an isolated hidden iframe.
 */
export function exportAsPdf(options: {
  title: string;
  subtitle?: string;
  markdown: string;
}): void {
  const html = buildPrintableDocument({ ...options, forWord: false });
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const cleanup = () => {
    window.setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 1000);
  };

  iframe.onload = () => {
    const win = iframe.contentWindow;
    if (!win) {
      cleanup();
      return;
    }
    try {
      win.focus();
      win.onafterprint = cleanup;
      win.print();
    } catch {
      cleanup();
    }
  };

  iframe.srcdoc = html;
}

/**
 * Downloads a clean .doc file that opens directly in Microsoft Word, Google Docs, or Apple Pages.
 */
export function exportAsWordDoc(options: {
  filename: string;
  title: string;
  subtitle?: string;
  markdown: string;
}): void {
  const html = buildPrintableDocument({ ...options, forWord: true });
  const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = options.filename.endsWith('.doc') ? options.filename : `${options.filename}.doc`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportAsMarkdown(filename: string, markdown: string): void {
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.md') ? filename : `${filename}.md`;
  a.click();
  URL.revokeObjectURL(url);
}
