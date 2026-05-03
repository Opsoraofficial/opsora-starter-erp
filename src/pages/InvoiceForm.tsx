import { friendlyError } from "@/lib/errors";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Trash2, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { logActivity } from "@/lib/activity";

type Prod = { id: string; name: string; part_number: string | null; selling_price: number; stock_quantity: number };
type Cust = { id: string; name: string; phone: string | null; email: string | null; address: string | null };
type Line = { product_id: string; product_name: string; part_number: string | null; quantity: number; unit_price: number; discount: number };

const blankLine: Line = { product_id: "", product_name: "", part_number: null, quantity: 1, unit_price: 0, discount: 0 };

export default function InvoiceForm() {
  const { id } = useParams();
  const editing = !!id;
  const nav = useNavigate();
  const { user } = useAuth();

  const [products, setProducts] = useState<Prod[]>([]);
  const [customers, setCustomers] = useState<Cust[]>([]);
  const [customerId, setCustomerId] = useState<string>("");
  const [customer, setCustomer] = useState<Cust | null>(null);
  const [lines, setLines] = useState<Line[]>([{ ...blankLine }]);
  const [discountType, setDiscountType] = useState<"fixed" | "percent">("fixed");
  const [discountValue, setDiscountValue] = useState(0);
  const [paidAmount, setPaidAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [paymentStatus, setPaymentStatus] = useState("Paid");
  const [notes, setNotes] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().slice(0, 10));
  const [originalItems, setOriginalItems] = useState<{ product_id: string | null; quantity: number }[]>([]);
  const [savedNumber, setSavedNumber] = useState<string>("");

  useEffect(() => {
    supabase.from("products").select("id,name,part_number,selling_price,stock_quantity").then(({ data }) => setProducts((data ?? []) as Prod[]));
    supabase.from("customers").select("*").order("name").then(({ data }) => setCustomers((data ?? []) as Cust[]));
  }, []);

  useEffect(() => {
    if (!editing) return;
    (async () => {
      const { data: inv } = await supabase.from("invoices").select("*").eq("id", id).single();
      if (!inv) return;
      setSavedNumber(inv.invoice_number);
      setCustomerId(inv.customer_id || "");
      setDiscountType(inv.discount_type as any);
      setDiscountValue(Number(inv.discount_value));
      setPaidAmount(Number(inv.paid_amount));
      setPaymentMethod(inv.payment_method);
      setPaymentStatus(inv.payment_status);
      setNotes(inv.notes || "");
      setInvoiceDate(new Date(inv.invoice_date).toISOString().slice(0, 10));
      const { data: items } = await supabase.from("invoice_items").select("*").eq("invoice_id", id);
      setLines((items ?? []).map((it: any) => ({
        product_id: it.product_id || "", product_name: it.product_name, part_number: it.part_number,
        quantity: it.quantity, unit_price: Number(it.unit_price || it.price), discount: Number(it.discount || 0),
      })));
      setOriginalItems((items ?? []).map((it: any) => ({ product_id: it.product_id, quantity: it.quantity })));
    })();
  }, [editing, id]);

  useEffect(() => {
    setCustomer(customers.find(c => c.id === customerId) || null);
  }, [customerId, customers]);

  const updateLine = (i: number, patch: Partial<Line>) => {
    const next = [...lines]; next[i] = { ...next[i], ...patch };
    if (patch.product_id) {
      const p = products.find(x => x.id === patch.product_id);
      if (p) { next[i].product_name = p.name; next[i].part_number = p.part_number; next[i].unit_price = Number(p.selling_price); }
    }
    setLines(next);
  };

  const lineTotal = (l: Line) => Math.max(0, l.unit_price * l.quantity - l.discount);
  const subtotal = useMemo(() => lines.reduce((a, l) => a + lineTotal(l), 0), [lines]);
  const discountAmount = discountType === "percent" ? subtotal * (discountValue / 100) : discountValue;
  const grandTotal = Math.max(0, subtotal - discountAmount);
  const dueAmount = Math.max(0, grandTotal - paidAmount);

  const stockOf = (pid: string) => products.find(p => p.id === pid)?.stock_quantity ?? 0;

  const save = async () => {
    if (!user) return;
    if (lines.length === 0 || lines.some(l => !l.product_id)) return toast.error("Add at least one product");

    // stock check (account for restoring originals when editing)
    for (const l of lines) {
      const orig = originalItems.find(o => o.product_id === l.product_id)?.quantity || 0;
      const available = stockOf(l.product_id) + (editing ? orig : 0);
      if (l.quantity > available) return toast.error(`Not enough stock available for ${l.product_name}`);
    }

    const payload = {
      user_id: user.id,
      customer_id: customerId || null,
      customer_name: customer?.name || "Walk-in",
      invoice_date: new Date(invoiceDate).toISOString(),
      subtotal, discount_type: discountType, discount_value: discountValue,
      grand_total: grandTotal, total: grandTotal,
      paid_amount: paidAmount, due_amount: dueAmount,
      payment_method: paymentMethod, payment_status: paymentStatus,
      notes, authorized_by: user.email,
    };

    let invoiceId = id;
    let invoiceNumber = savedNumber;

    if (editing) {
      const { error } = await supabase.from("invoices").update(payload).eq("id", id);
      if (error) return toast.error(friendlyError(error));
      // restore old stock
      for (const o of originalItems) {
        if (!o.product_id) continue;
        const { data: p } = await supabase.from("products").select("stock_quantity").eq("id", o.product_id).maybeSingle();
        if (p) await supabase.from("products").update({ stock_quantity: p.stock_quantity + o.quantity }).eq("id", o.product_id);
      }
      await supabase.from("invoice_items").delete().eq("invoice_id", id);
    } else {
      const { data, error } = await supabase.from("invoices").insert(payload).select().single();
      if (error) return toast.error(friendlyError(error));
      invoiceId = data.id; invoiceNumber = data.invoice_number;
    }

    const items = lines.map(l => ({
      invoice_id: invoiceId, user_id: user.id, product_id: l.product_id, product_name: l.product_name,
      part_number: l.part_number, quantity: l.quantity, unit_price: l.unit_price, price: l.unit_price,
      discount: l.discount, line_total: lineTotal(l), subtotal: lineTotal(l),
    }));
    const { error: e2 } = await supabase.from("invoice_items").insert(items);
    if (e2) return toast.error(friendlyError(e2));

    // deduct fresh stock
    for (const l of lines) {
      const { data: p } = await supabase.from("products").select("stock_quantity").eq("id", l.product_id).maybeSingle();
      if (p) await supabase.from("products").update({ stock_quantity: Math.max(0, p.stock_quantity - l.quantity) }).eq("id", l.product_id);
    }

    // payment record
    if (paidAmount > 0) {
      await supabase.from("payments").insert({
        user_id: user.id, invoice_id: invoiceId, customer_id: customerId || null,
        payment_method: paymentMethod, payment_status: paymentStatus,
        paid_amount: paidAmount, due_amount: dueAmount, notes,
      });
    }

    await logActivity({
      user_id: user.id, action_type: editing ? "update" : "create", module_name: "invoice",
      reference_id: invoiceId, reference_number: invoiceNumber, changed_by: user.email,
      details: `Grand total $${grandTotal.toFixed(2)}, status ${paymentStatus}`,
    });

    toast.success(editing ? "Invoice updated" : "Invoice created");
    nav("/invoices");
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button asChild variant="ghost" size="icon"><Link to="/invoices"><ArrowLeft className="h-4 w-4" /></Link></Button>
          <div>
            <h1 className="text-2xl font-semibold">{editing ? `Edit ${savedNumber}` : "New Invoice"}</h1>
            <p className="text-sm text-muted-foreground">Fill in invoice details below.</p>
          </div>
        </div>
        <Button onClick={save}>Save Invoice</Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="card-premium space-y-3 lg:col-span-2">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Customer</Label>
              <Select value={customerId} onValueChange={setCustomerId}>
                <SelectTrigger><SelectValue placeholder="Walk-in customer" /></SelectTrigger>
                <SelectContent>
                  {customers.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div><Label className="text-xs">Invoice Date</Label><Input type="date" value={invoiceDate} onChange={e => setInvoiceDate(e.target.value)} /></div>
            <div><Label className="text-xs">Phone</Label><Input value={customer?.phone || ""} disabled /></div>
            <div><Label className="text-xs">Email</Label><Input value={customer?.email || ""} disabled /></div>
            <div className="md:col-span-2"><Label className="text-xs">Address</Label><Input value={customer?.address || ""} disabled /></div>
          </div>

          <div className="pt-3 border-t border-border">
            <div className="flex items-center justify-between mb-2">
              <Label>Items</Label>
              <Button size="sm" variant="outline" onClick={() => setLines([...lines, { ...blankLine }])}><Plus className="h-3 w-3 mr-1" />Add Product</Button>
            </div>
            <div className="overflow-x-auto rounded-lg border border-border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted">
                    <TableHead>Product</TableHead><TableHead>Part #</TableHead>
                    <TableHead className="text-right">Unit Price</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Discount</TableHead>
                    <TableHead className="text-right">Line Total</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lines.map((l, i) => (
                    <TableRow key={i}>
                      <TableCell className="min-w-[180px]">
                        <Select value={l.product_id} onValueChange={v => updateLine(i, { product_id: v })}>
                          <SelectTrigger><SelectValue placeholder="Select product" /></SelectTrigger>
                          <SelectContent>
                            {products.map(p => <SelectItem key={p.id} value={p.id}>{p.name} (stock: {p.stock_quantity})</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{l.part_number || "-"}</TableCell>
                      <TableCell><Input className="text-right" type="number" value={l.unit_price} onChange={e => updateLine(i, { unit_price: Number(e.target.value) })} /></TableCell>
                      <TableCell><Input className="text-right" type="number" min={1} value={l.quantity} onChange={e => updateLine(i, { quantity: Number(e.target.value) })} /></TableCell>
                      <TableCell><Input className="text-right" type="number" min={0} value={l.discount} onChange={e => updateLine(i, { discount: Number(e.target.value) })} /></TableCell>
                      <TableCell className="text-right font-medium">${lineTotal(l).toFixed(2)}</TableCell>
                      <TableCell>
                        <Button size="icon" variant="ghost" onClick={() => setLines(lines.filter((_, idx) => idx !== i))}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>

          <div>
            <Label className="text-xs">Notes</Label>
            <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3} />
          </div>
        </div>

        <div className="card-premium space-y-3 h-fit">
          <h3 className="font-semibold">Summary</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between"><span>Subtotal</span><span className="font-medium">${subtotal.toFixed(2)}</span></div>
            <div className="grid grid-cols-2 gap-2 items-end">
              <div>
                <Label className="text-xs">Discount</Label>
                <Select value={discountType} onValueChange={(v: any) => setDiscountType(v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fixed">Fixed ($)</SelectItem>
                    <SelectItem value="percent">Percent (%)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Input type="number" min={0} value={discountValue} onChange={e => setDiscountValue(Number(e.target.value))} />
            </div>
            <div className="flex justify-between text-muted-foreground"><span>Discount Amount</span><span>-${discountAmount.toFixed(2)}</span></div>
            <div className="flex justify-between text-base font-bold pt-2 border-t border-border"><span>Grand Total</span><span className="gradient-text">${grandTotal.toFixed(2)}</span></div>

            <div className="pt-2"><Label className="text-xs">Payment Method</Label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Cash">Cash</SelectItem>
                  <SelectItem value="Bank">Bank</SelectItem>
                  <SelectItem value="Card">Card</SelectItem>
                  <SelectItem value="Due">Due</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div><Label className="text-xs">Payment Status</Label>
              <Select value={paymentStatus} onValueChange={setPaymentStatus}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Paid">Paid</SelectItem>
                  <SelectItem value="Partial Paid">Partial Paid</SelectItem>
                  <SelectItem value="Due">Due</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div><Label className="text-xs">Paid Amount</Label><Input type="number" min={0} value={paidAmount} onChange={e => setPaidAmount(Number(e.target.value))} /></div>
            <div className="flex justify-between font-semibold"><span>Due</span><span className="text-destructive">${dueAmount.toFixed(2)}</span></div>
          </div>
        </div>
      </div>
    </div>
  );
}
