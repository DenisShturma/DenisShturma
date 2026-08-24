import { Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from "docx";

function bodyParagraphs(text: string): Paragraph[] {
  return text.split("\n").map((line) =>
    line.trim()
      ? new Paragraph({ children: [new TextRun(line)], spacing: { after: 120 } })
      : new Paragraph({ text: "", spacing: { after: 120 } })
  );
}

function cell(text: string, bold = false) {
  return new TableCell({
    children: [new Paragraph({ children: [new TextRun({ text, bold })] })],
    margins: { top: 80, bottom: 80, left: 100, right: 100 },
  });
}

/** Plain templated document: a title heading followed by the rendered body text. */
export async function renderTextDocx(title: string, bodyText: string): Promise<Buffer> {
  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({ text: title, heading: HeadingLevel.HEADING_1, spacing: { after: 240 } }),
          ...bodyParagraphs(bodyText),
        ],
      },
    ],
  });
  return Packer.toBuffer(doc);
}

/** Templated document plus a frozen table of charge lines and a total — used for utility invoices. */
export async function renderInvoiceDocx(
  title: string,
  bodyText: string,
  columns: string[],
  rows: string[][],
  totalLabel: string,
  totalValue: string
): Promise<Buffer> {
  const headerRow = new TableRow({ children: columns.map((c) => cell(c, true)) });
  const dataRows = rows.map((r) => new TableRow({ children: r.map((v) => cell(v)) }));
  const totalRow = new TableRow({
    children: [
      ...columns.slice(0, -1).map((_c, i) => cell(i === 0 ? totalLabel : "", i === 0)),
      cell(totalValue, true),
    ],
  });

  const table = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [headerRow, ...dataRows, totalRow],
  });

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({ text: title, heading: HeadingLevel.HEADING_1, spacing: { after: 240 } }),
          ...bodyParagraphs(bodyText),
          new Paragraph({ text: "", spacing: { before: 120, after: 120 } }),
          table,
        ],
      },
    ],
  });
  return Packer.toBuffer(doc);
}
