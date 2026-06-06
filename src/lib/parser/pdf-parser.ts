// PDF 文件解析器 - 使用 unpdf
import { getDocumentProxy } from 'unpdf';

export async function parsePdfContent(file: File | Buffer): Promise<string> {
  let buffer: ArrayBuffer;

  if (file instanceof File) {
    buffer = await file.arrayBuffer();
  } else {
    buffer = (file as Buffer).buffer.slice(
      (file as Buffer).byteOffset,
      (file as Buffer).byteOffset + (file as Buffer).byteLength
    ) as ArrayBuffer;
  }

  try {
    const pdf = await getDocumentProxy(new Uint8Array(buffer));
    let fullText = '';

    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const items = textContent.items as any[];

      // 按 Y 轴坐标（垂直位置）对文本项进行分组
      // 这里的 translateY 是 transform[5]
      const linesMap = new Map<number, any[]>();
      for (const item of items) {
        if (!item.str || item.str.trim() === '') continue;
        
        const translateY = Math.round(item.transform[5] * 10) / 10;
        
        // 查找是否有极其相近的 Y 坐标（允许 2 个单位以内的微弱误差，归入同一行）
        let foundKey = translateY;
        for (const key of linesMap.keys()) {
          if (Math.abs(key - translateY) < 2) {
            foundKey = key;
            break;
          }
        }
        
        if (!linesMap.has(foundKey)) {
          linesMap.set(foundKey, []);
        }
        linesMap.get(foundKey)!.push(item);
      }

      // 将行按照 Y 轴从大到小（自顶向下）进行排序
      const sortedYKeys = Array.from(linesMap.keys()).sort((a, b) => b - a);

      let pageText = '';
      for (const yKey of sortedYKeys) {
        const lineItems = linesMap.get(yKey)!;
        // 在同一行内，按照 X 轴（从左到右）进行排序
        lineItems.sort((a, b) => a.transform[4] - b.transform[4]);
        
        // 拼接该行所有文本项
        const lineText = lineItems.map(item => item.str).join(' ').replace(/\s+/g, ' ').trim();
        if (lineText) {
          pageText += lineText + '\n';
        }
      }
      
      fullText += pageText + '\n';
    }

    return fullText.trim();
  } catch (error) {
    console.error('PDF 解析失败:', error);
    throw new Error('PDF 文件解析失败，请确认文件格式正确');
  }
}
