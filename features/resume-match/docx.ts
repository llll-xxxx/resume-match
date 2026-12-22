export function arrayBufferToBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

export function base64ToArrayBuffer(base64: string) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes.buffer;
}

export function replaceTextInWordXml(xml: string, replacements: { before: string; after: string }[]) {
  const documentXml = new DOMParser().parseFromString(xml, "application/xml");
  if (documentXml.getElementsByTagName("parsererror").length) throw new Error("Word 文档结构无法解析");
  const paragraphs = Array.from(documentXml.getElementsByTagName("w:p"));

  for (const { before, after } of replacements) {
    const needle = before.trim();
    if (!needle || before === after) continue;
    const paragraph = paragraphs.find((item) => Array.from(item.getElementsByTagName("w:t")).map((node) => node.textContent || "").join("").includes(needle));
    if (!paragraph) continue;
    const textNodes = Array.from(paragraph.getElementsByTagName("w:t"));
    const paragraphText = textNodes.map((node) => node.textContent || "").join("");
    let prefix = 0;
    while (prefix < needle.length && prefix < after.length && needle[prefix] === after[prefix]) prefix++;
    let suffix = 0;
    while (suffix < needle.length - prefix && suffix < after.length - prefix && needle[needle.length - 1 - suffix] === after[after.length - 1 - suffix]) suffix++;
    const start = paragraphText.indexOf(needle) + prefix;
    const end = paragraphText.indexOf(needle) + needle.length - suffix;
    const replacement = after.slice(prefix, after.length - suffix);
    const spans: { node: Element; start: number; end: number; value: string }[] = [];
    let offset = 0;
    for (const node of textNodes) {
      const value = node.textContent || "";
      spans.push({ node, start: offset, end: offset + value.length, value });
      offset += value.length;
    }
    const overlapping = spans.filter((span) => start === end ? span.start <= start && start < span.end : span.end > start && span.start < end);
    const affected = overlapping.length ? overlapping : spans.slice(-1);
    const insertion = affected.reduce((best, span) => Math.min(span.end, end) - Math.max(span.start, start) >= Math.min(best.end, end) - Math.max(best.start, start) ? span : best);
    for (const span of affected) {
      const left = span.start < start ? span.value.slice(0, Math.min(span.value.length, start - span.start)) : "";
      const right = span.end > end ? span.value.slice(Math.max(0, end - span.start)) : "";
      span.node.textContent = `${left}${span === insertion ? replacement : ""}${right}`;
    }
  }

  return new XMLSerializer().serializeToString(documentXml);
}
