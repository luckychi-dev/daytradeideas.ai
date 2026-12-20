export interface CsvTable {
  headers: string[];
  rows: Record<string, string>[];
}

export function parseCsv(text: string): CsvTable {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === "\"") {
      if (quoted && text[index + 1] === "\"") {
        field += "\"";
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (character === "," && !quoted) {
      record.push(field);
      field = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      record.push(field);
      field = "";
      if (record.some((value) => value.length > 0)) records.push(record);
      record = [];
    } else {
      field += character;
    }
  }
  record.push(field);
  if (record.some((value) => value.length > 0)) records.push(record);
  if (quoted) throw new Error("CSV ends inside a quoted field.");
  const [headers, ...values] = records;
  if (!headers) return { headers: [], rows: [] };
  return {
    headers,
    rows: values.map((row) => Object.fromEntries(
      headers.map((header, index) => [header, row[index] ?? ""]),
    )),
  };
}

function quote(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replaceAll("\"", "\"\"")}"` : value;
}

export function serializeCsv(headers: string[], rows: Record<string, string>[]): string {
  const lines = [
    headers.map(quote).join(","),
    ...rows.map((row) => headers.map((header) => quote(row[header] ?? "")).join(",")),
  ];
  return `${lines.join("\r\n")}\r\n`;
}
