import type { ReactNode } from 'react';

interface MarkdownDocumentProps {
  content: string;
  className?: string;
}

/**
 * Renders inline **bold**, *italic*, and `code` tokens safely as React nodes
 * without using dangerouslySetInnerHTML.
 */
function renderInline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key++} className="font-semibold text-ink">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key++}
          className="px-1 py-0.5 rounded-[4px] bg-surface-2 border border-line text-[12.5px] font-mono text-ink"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key++} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else {
      nodes.push(token);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

/**
 * Clean, zero-dependency Markdown renderer for SEKH compiled standups,
 * journal entries, and performance reports. Never shows raw ### or ** syntax.
 */
export function MarkdownDocument({ content, className = '' }: MarkdownDocumentProps) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    if (!line) {
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
      blocks.push(<hr key={key++} className="border-line my-4" />);
      i++;
      continue;
    }

    // Headings (# / ## / ### / ####)
    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingText = headingMatch[2].replace(/:$/, '').trim();

      if (level === 1) {
        blocks.push(
          <h2
            key={key++}
            className="text-[16px] font-semibold tracking-[-0.015em] text-ink pt-1 first:pt-0"
          >
            {renderInline(headingText)}
          </h2>
        );
      } else if (level === 2) {
        blocks.push(
          <h3
            key={key++}
            className="text-[14.5px] font-semibold tracking-[-0.01em] text-ink pt-2 first:pt-0"
          >
            {renderInline(headingText)}
          </h3>
        );
      } else {
        blocks.push(
          <h4
            key={key++}
            className="text-[13.5px] font-semibold text-ink pt-1.5 first:pt-0"
          >
            {renderInline(headingText)}
          </h4>
        );
      }
      i++;
      continue;
    }

    // Standalone bold label line like "**Key Accomplishments:**"
    const boldLabelMatch = line.match(/^\*\*([^*]+?):?\*\*$/);
    if (boldLabelMatch) {
      blocks.push(
        <h4
          key={key++}
          className="text-[12.5px] font-semibold tracking-[0.02em] text-ink pt-2 first:pt-0"
        >
          {boldLabelMatch[1].replace(/:$/, '').trim()}
        </h4>
      );
      i++;
      continue;
    }

    // Unordered list (- , * , • )
    if (/^[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul
          key={key++}
          className="list-disc pl-5 space-y-1.5 text-[13.5px] leading-relaxed text-ink-secondary"
        >
          {items.map((item, idx) => (
            <li key={idx} className="marker:text-accent">
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list (1. , 2. )
    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push(
        <ol
          key={key++}
          className="list-decimal pl-5 space-y-1.5 text-[13.5px] leading-relaxed text-ink-secondary"
        >
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph (combine consecutive plain text lines)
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

    blocks.push(
      <p key={key++} className="text-[13.5px] leading-relaxed text-ink-secondary">
        {renderInline(paraLines.join(' '))}
      </p>
    );
  }

  return <div className={`space-y-2.5 ${className}`}>{blocks}</div>;
}
