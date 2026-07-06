// PDF text extraction, isolated behind a dynamic import so the rest of the
// import flow works even when the optional `pdf-parse` dependency is missing.
//
// Callers should catch PdfUnavailableError and fall back to asking the user to
// paste text. Only the "upload a resume PDF" path depends on this module; the
// JD-paste and interview-paste paths are pure text and never touch it.

export class PdfUnavailableError extends Error {
  constructor(message = "PDF 解析暂不可用，请改为粘贴文本") {
    super(message);
    this.name = "PdfUnavailableError";
  }
}

type PdfParseFn = (data: Buffer) => Promise<{ text: string }>;

export async function extractPdfText(buffer: Buffer): Promise<string> {
  let pdfParse: PdfParseFn;
  try {
    // Resolve the specifier at runtime so the bundler and type checker do not
    // statically require `pdf-parse` at build time. This keeps the package
    // optional: when it is absent the import throws here and is translated into
    // a clean, user-facing fallback error, while the paste-text paths keep
    // working. When it is installed, PDF upload works with no code change.
    const specifier = "pdf-parse";
    const mod = (await import(/* webpackIgnore: true */ specifier)) as unknown as
      | PdfParseFn
      | { default: PdfParseFn };
    pdfParse = typeof mod === "function" ? mod : mod.default;
  } catch {
    throw new PdfUnavailableError();
  }

  try {
    const result = await pdfParse(buffer);
    return result.text ?? "";
  } catch {
    throw new Error("PDF 内容解析失败，请确认文件未损坏或改为粘贴文本");
  }
}
