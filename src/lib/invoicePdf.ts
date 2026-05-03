import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export type PdfInvoice = {
  invoice_number: string;
  invoice_date: string;
  customer_name?: string | null;
  customer_phone?: string | null;
  customer_email?: string | null;
  customer_address?: string | null;
  subtotal: number;
  discount_value: number;
  discount_type: string;
  grand_total: number;
  paid_amount: number;
  due_amount: number;
  payment_method: string;
  payment_status: string;
  notes?: string | null;
  authorized_by?: string | null;
  items: Array<{
    product_name: string;
    part_number?: string | null;
    unit_price: number;
    quantity: number;
    discount: number;
    line_total: number;
  }>;
  business: { name: string; email: string; phone: string };
};

export function buildInvoicePdf(inv: PdfInvoice, action: "save" | "print" = "save") {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();

  // Header band
  doc.setFillColor(79, 70, 229);
  doc.rect(0, 0, W, 70, "F");
  doc.setTextColor(255);
  doc.setFontSize(22).setFont("helvetica", "bold");
  doc.text(inv.business.name, 40, 35);
  doc.setFontSize(10).setFont("helvetica", "normal");
  doc.text(`${inv.business.email}  •  ${inv.business.phone}`, 40, 54);

  doc.setFontSize(20).setFont("helvetica", "bold");
  doc.text("INVOICE", W - 40, 35, { align: "right" });
  doc.setFontSize(10).setFont("helvetica", "normal");
  doc.text(inv.invoice_number, W - 40, 54, { align: "right" });

  // Meta
  doc.setTextColor(17, 24, 39);
  doc.setFontSize(10);
  doc.text(`Date: ${new Date(inv.invoice_date).toLocaleDateString()}`, 40, 100);
  doc.text(`Status: ${inv.payment_status}`, W - 40, 100, { align: "right" });
  doc.text(`Method: ${inv.payment_method}`, W - 40, 115, { align: "right" });

  // Bill to
  doc.setFont("helvetica", "bold").text("Bill To", 40, 130);
  doc.setFont("helvetica", "normal");
  doc.text(inv.customer_name || "Walk-in", 40, 146);
  if (inv.customer_phone) doc.text(inv.customer_phone, 40, 160);
  if (inv.customer_email) doc.text(inv.customer_email, 40, 174);
  if (inv.customer_address) doc.text(inv.customer_address, 40, 188);

  // Items table
  autoTable(doc, {
    startY: 210,
    head: [["#", "Product", "Part #", "Unit Price", "Qty", "Discount", "Line Total"]],
    body: inv.items.map((it, i) => [
      i + 1,
      it.product_name,
      it.part_number || "-",
      `$${it.unit_price.toFixed(2)}`,
      it.quantity,
      `$${it.discount.toFixed(2)}`,
      `$${it.line_total.toFixed(2)}`,
    ]),
    headStyles: { fillColor: [243, 244, 246], textColor: [17, 24, 39], fontStyle: "bold" },
    styles: { fontSize: 9, cellPadding: 6 },
    columnStyles: { 3: { halign: "right" }, 4: { halign: "right" }, 5: { halign: "right" }, 6: { halign: "right" } },
  });

  const endY = (doc as any).lastAutoTable.finalY + 20;
  const right = W - 40;
  const labelX = right - 150;
  doc.setFontSize(10);
  const row = (y: number, l: string, v: string, bold = false) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.text(l, labelX, y);
    doc.text(v, right, y, { align: "right" });
  };
  row(endY, "Subtotal", `$${inv.subtotal.toFixed(2)}`);
  row(endY + 16, `Discount (${inv.discount_type})`, `-$${inv.discount_value.toFixed(2)}`);
  doc.setDrawColor(229, 231, 235);
  doc.line(labelX, endY + 24, right, endY + 24);
  row(endY + 40, "Grand Total", `$${inv.grand_total.toFixed(2)}`, true);
  row(endY + 56, "Paid", `$${inv.paid_amount.toFixed(2)}`);
  row(endY + 72, "Due", `$${inv.due_amount.toFixed(2)}`, true);

  if (inv.notes) {
    doc.setFont("helvetica", "bold").text("Notes", 40, endY);
    doc.setFont("helvetica", "normal").text(doc.splitTextToSize(inv.notes, 280), 40, endY + 16);
  }

  // Footer
  const pageH = doc.internal.pageSize.getHeight();
  doc.setFontSize(9).setTextColor(107, 114, 128);
  doc.text(`Authorized by: ${inv.authorized_by || "-"}`, 40, pageH - 40);
  doc.text("Thank you for your business.", W - 40, pageH - 40, { align: "right" });

  if (action === "print") {
    doc.autoPrint();
    window.open(doc.output("bloburl"), "_blank");
  } else {
    doc.save(`${inv.invoice_number}.pdf`);
  }
}
