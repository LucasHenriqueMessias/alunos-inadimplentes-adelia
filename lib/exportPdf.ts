import html2canvas from "html2canvas";
import jsPDF from "jspdf";

async function fetchImageAsDataURL(url: string): Promise<string | null> {
  try {
    const resp = await fetch(url, { mode: "cors" });
    if (!resp.ok) return null;
    const blob = await resp.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (err) {
    console.warn("Não foi possível buscar imagem para inlining:", url, err);
    return null;
  }
}

export async function exportElementToPdf(element: HTMLElement | null, fileName?: string) {
  if (!element) throw new Error("Elemento inválido para exportar PDF");

  // Inline external images (convert to data URLs) so html2canvas can render them regardless of CORS.
  const imgs = Array.from(element.querySelectorAll('img')) as HTMLImageElement[];
  const originals: { img: HTMLImageElement; src: string }[] = [];

  for (const img of imgs) {
    if (!img.src) continue;
    // skip data URLs
    if (img.src.startsWith("data:")) continue;
    originals.push({ img, src: img.src });
    const dataUrl = await fetchImageAsDataURL(img.src);
    if (dataUrl) {
      img.src = dataUrl;
    } else {
      // If we couldn't fetch, try setting crossOrigin and hope for the best
      try {
        img.crossOrigin = "anonymous";
      } catch (e) {
        // ignore
      }
    }
  }

  // Capture the container with html2canvas
  const canvas = await html2canvas(element, { scale: 2, useCORS: true });
  const imgData = canvas.toDataURL("image/png");
  const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const imgProps = (pdf as any).getImageProperties(imgData);
  const imgWidth = pageWidth - 40; // margin
  const imgHeight = (imgProps.height * imgWidth) / imgProps.width;
  let position = 20;
  pdf.addImage(imgData, "PNG", 20, position, imgWidth, imgHeight);
  // If overflow (very long), add pages (simple approach)
  let remaining = imgHeight - (pageHeight - 40);
  while (remaining > -1) {
    pdf.addPage();
    position = 20 - (imgHeight - remaining);
    pdf.addImage(imgData, "PNG", 20, position, imgWidth, imgHeight);
    remaining -= pageHeight - 40;
  }

  // restore original image src attributes
  for (const o of originals) {
    try {
      o.img.src = o.src;
    } catch (e) {
      // ignore
    }
  }

  const name = fileName || `relatorio-dashboard-${new Date().toISOString().slice(0, 10)}.pdf`;
  pdf.save(name);
}
