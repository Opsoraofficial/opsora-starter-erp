import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowLeft, Printer, Download, Pencil } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { buildInvoicePdf } from "@/lib/invoicePdf";

export default function InvoiceView() {
  const { id } = useParams();
  const { user } = useAuth();
  const [inv, setInv] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [cust, setCust] = useState<any>(null);
  const [biz, setBiz] = useState({ name: "Opsora", email: "opsora.official@gmail.com", phone: "+8801516555300" });

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("invoices").select("*").eq("id", id).single();
      setInv(data);
      const { data: it } = await supabase.from("invoice_items").select("*").eq("invoice_id", id);
      setItems(it ?? []);
      if (data?.customer_id) {
        const { data: c } = await supabase.from("customers").select("*").eq("id", data.customer_id).maybeSingle();
        setCust(c);
      }
    })();
    if (user) supabase.from("business_settings").select("*").eq("user_id", user.id).maybeSingle().then(({ data }) => {
      if (data) setBiz({ name: data.business_name, email: data.email || biz.email, phone: data.phone || biz.phone });
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user]);

  if (!inv) return <p className="text-muted-foreground">Loading...</p>;

  const pdfData = () => ({
    invoice_number: inv.invoice_number, invoice_date: inv.invoice_date,
    customer_name: inv.customer_name, customer_phone: cust?.phone, customer_email: cust?.email, customer_address: cust?.address,
    subtotal: Number(inv.subtotal), discount_value: Number(inv.discount_value), discount_type: inv.discount_type,
    grand_total: Number(inv.grand_total), paid_amount: Number(inv.paid_amount), due_amount: Number(inv.due_amount),
    payment_method: inv.payment_method, payment_status: inv.payment_status, notes: inv.notes,
    authorized_by: inv.authorized_by,
    items: items.map(it => ({
      product_name: it.product_name, part_number: it.part_number,
      unit_price: Number(it.unit_price || it.price), quantity: it.quantity,
      discount: Number(it.discount || 0), line_total: Number(it.line_total || it.subtotal),
    })),
    business: biz,
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between no-print">
        <div className="flex items-center gap-3">
          <Button asChild variant="ghost" size="icon"><Link to="/invoices"><ArrowLeft className="h-4 w-4" /></Link></Button>
          <h1 className="text-2xl font-semibold">{inv.invoice_number}</h1>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild><Link to={`/invoices/${id}/edit`}><Pencil className="h-4 w-4 mr-1" />Edit</Link></Button>
          <Button variant="outline" onClick={() => buildInvoicePdf(pdfData(), "print")}><Printer className="h-4 w-4 mr-1" />Print</Button>
          <Button onClick={() => buildInvoicePdf(pdfData(), "save")}><Download className="h-4 w-4 mr-1" />Download PDF</Button>
        </div>
      </div>

      <div className="card-premium print-area">
        <div className="flex justify-between flex-wrap gap-4 pb-4 border-b border-border">
          <div>
            <h2 className="text-2xl font-bold gradient-text">{biz.name}</h2>
            <p className="text-xs text-muted-foreground">{biz.email}</p>
            <p className="text-xs text-muted-foreground">{biz.phone}</p>
          </div>
          <div className="text-right">
            <h3 className="text-xl font-bold">INVOICE</h3>
            <p className="font-mono text-sm">{inv.invoice_number}</p>
            <p className="text-xs text-muted-foreground">{new Date(inv.invoice_date).toLocaleDateString()}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4">
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Bill To</p>
            <p className="font-semibold">{inv.customer_name || "Walk-in"}</p>
            {cust?.phone && <p className="text-sm">{cust.phone}</p>}
            {cust?.email && <p className="text-sm">{cust.email}</p>}
            {cust?.address && <p className="text-sm text-muted-foreground">{cust.address}</p>}
          </div>
          <div className="md:text-right space-y-1">
            <p className="text-sm">Status: <Badge variant="outline">{inv.payment_status}</Badge></p>
            <p className="text-sm">Method: <span className="font-medium">{inv.payment_method}</span></p>
          </div>
        </div>

        <Table>
          <TableHeader>
            <TableRow className="bg-muted">
              <TableHead>#</TableHead><TableHead>Product</TableHead><TableHead>Part #</TableHead>
              <TableHead className="text-right">Unit Price</TableHead>
              <TableHead className="text-right">Qty</TableHead>
              <TableHead className="text-right">Discount</TableHead>
              <TableHead className="text-right">Line Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((it, i) => (
              <TableRow key={it.id}>
                <TableCell>{i + 1}</TableCell>
                <TableCell className="font-medium">{it.product_name}</TableCell>
                <TableCell className="text-muted-foreground">{it.part_number || "-"}</TableCell>
                <TableCell className="text-right">${Number(it.unit_price || it.price).toFixed(2)}</TableCell>
                <TableCell className="text-right">{it.quantity}</TableCell>
                <TableCell className="text-right">${Number(it.discount || 0).toFixed(2)}</TableCell>
                <TableCell className="text-right font-medium">${Number(it.line_total || it.subtotal).toFixed(2)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        <div className="flex justify-end pt-4">
          <div className="w-full max-w-xs space-y-1 text-sm">
            <div className="flex justify-between"><span>Subtotal</span><span>${Number(inv.subtotal).toFixed(2)}</span></div>
            <div className="flex justify-between text-muted-foreground"><span>Discount ({inv.discount_type})</span><span>-${Number(inv.discount_value).toFixed(2)}</span></div>
            <div className="flex justify-between text-base font-bold pt-2 border-t border-border"><span>Grand Total</span><span className="gradient-text">${Number(inv.grand_total).toFixed(2)}</span></div>
            <div className="flex justify-between"><span>Paid</span><span>${Number(inv.paid_amount).toFixed(2)}</span></div>
            <div className="flex justify-between font-semibold"><span>Due</span><span className="text-destructive">${Number(inv.due_amount).toFixed(2)}</span></div>
          </div>
        </div>

        {inv.notes && <div className="pt-4 border-t border-border mt-4 text-sm">
          <p className="text-xs text-muted-foreground uppercase mb-1">Notes</p>
          <p>{inv.notes}</p>
        </div>}

        <div className="flex justify-between items-center pt-6 mt-4 border-t border-border text-xs text-muted-foreground">
          <span>Authorized by: {inv.authorized_by || "-"}</span>
          <span>Thank you for your business.</span>
        </div>
      </div>
    </div>
  );
}
