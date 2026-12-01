export async function downloadBillingPdf(element, filename) {
  if (!element) throw new Error("Document preview is not available.");
  const { default: html2pdf } = await import("html2pdf.js");
  const exportDocument = element.cloneNode(true);
  exportDocument.style.width = "210mm";
  exportDocument.style.maxWidth = "none";
  await html2pdf()
    .set({
      filename,
      margin: 0,
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",
        windowWidth: 794,
      },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
      pagebreak: { mode: ["css", "legacy"] },
    })
    .from(exportDocument)
    .save();
}

export function printBillingDocument() {
  document.body.classList.add("billing-document-printing");
  const finish = () => {
    document.body.classList.remove("billing-document-printing");
    window.removeEventListener("afterprint", finish);
  };
  window.addEventListener("afterprint", finish);
  window.print();
}
