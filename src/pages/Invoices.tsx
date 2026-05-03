import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Plus, Eye, Pencil, Printer, Download, Trash2, Search } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { buildInvoicePdf } from "@/lib/invoicePdf";
import { logActivity } from "@/lib/activity";

type Inv = {
  id: string; invoice_number: string; invoice_date: string; customer_id: string | null; customer_name: string | null;
  grand_total: number; paid_amount: number; due_amount: number; payment_status: string; payment_method: string;
  authorized_by: string | null;
};

const statusColor: Record<string, string> = {
  Paid: "bg-success/15 text-success border-success/30",
  Due: "bg-destructive/10 text-destructive border-destructive/30",
  "Partial Paid": "bg-warning/15 text-warning border-warning/30",
};

export default function Invoices() {
  const { user } = useAuth();
  const [list, setList] = useState<Inv[]>([]);
  const [biz, setBiz] = useState({ name: "Opsora", email: "opsora.official@gmail.com", phone: "+8801516555300" });
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [methodFilter, setMethodFilter] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [delTarget, setDelTarget] = useState<Inv | null>(null);

  const load = async () => {
    const { data } = await supabase.from("invoices").select("*").order("invoice_date", { ascending: false });
    setList((data ?? []) as Inv[]);
  };
  useEffect(() => {
    load();
    if (user) supabase.from("business_settings").select("*").eq("user_id", user.id).maybeSingle().then(({ data }) => {
      if (data) setBiz({ name: data.business_name, email: data.email || biz.email, phone: data.phone || biz.phone });
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const filtered = useMemo(() => list.filter(i => {
    if (statusFilter !== "all" && i.payment_status !== statusFilter) return false;
    if (methodFilter !== "all" && i.payment_method !== methodFilter) return false;
    if (q && !`${i.invoice_number} ${i.customer_name ?? ""}`.toLowerCase().includes(q.toLowerCase())) return false;
    const d = new Date(i.invoice_date).getTime();
    if (from && d < new Date(from).getTime()) return false;
    if (to && d > new Date(to).getTime() + 86400000) return false;
    return true;
  }), [list, q, statusFilter, methodFilter, from, to]);

  const downloadOrPrint = async (inv: Inv, action: "save" | "print") => {
    const { data: items } = await supabase.from("invoice_items").select("*").eq("invoice_id", inv.id);
    let cust: any = null;
    if (inv.customer_id) {
      const { data } = await supabase.from("customers").select("*").eq("id", inv.customer_id).maybeSingle();
      cust = data;
    }
    const { data: full } = await supabase.from("invoices").select("*").eq("id", inv.id).single();
    buildInvoicePdf({
      invoice_number: full!.invoice_number, invoice_date: full!.invoice_date,
      customer_name: full!.customer_name, customer_phone: cust?.phone, customer_email: cust?.email, customer_address: cust?.address,
      subtotal: Number(full!.subtotal), discount_value: Number(full!.discount_value), discount_type: full!.discount_type,
      grand_total: Number(full!.grand_total), paid_amount: Number(full!.paid_amount), due_amount: Number(full!.due_amount),
      payment_method: full!.payment_method, payment_status: full!.payment_status, notes: full!.notes,
      authorized_by: full!.authorized_by,
      items: (items ?? []).map((it: any) => ({
        product_name: it.product_name, part_number: it.part_number,
        unit_price: Number(it.unit_price || it.price), quantity: it.quantity,
        discount: Number(it.discount || 0), line_total: Number(it.line_total || it.subtotal),
      })),
      business: biz,
    }, action);
  };

  const confirmDelete = async () => {
    if (!delTarget) return;
    // Restore stock
    const { data: items } = await supabase.from("invoice_items").select("product_id,quantity").eq("invoice_id", delTarget.id);
    for (const it of items ?? []) {
      if (!it.product_id) continue;
      const { data: p } = await supabase.from("products").select("stock_quantity").eq("id", it.product_id).maybeSingle();
      if (p) await supabase.from("products").update({ stock_quantity: p.stock_quantity + it.quantity }).eq("id", it.product_id);
    }
    await supabase.from("invoices").delete().eq("id", delTarget.id);
    if (user) await logActivity({ user_id: user.id, action_type: "delete", module_name: "invoice", reference_id: delTarget.id, reference_number: delTarget.invoice_number, changed_by: user.email, details: "Invoice deleted, stock restored" });
    toast.success("Invoice deleted, stock restored");
    setDelTarget(null); load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Invoices</h1>
          <p className="text-sm text-muted-foreground">Manage all invoices and payments.</p>
        </div>
        <Button asChild className="gap-2"><Link to="/invoices/new"><Plus className="h-4 w-4" />New Invoice</Link></Button>
      </div>

      <div className="card-premium space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <div className="relative md:col-span-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input className="pl-9" placeholder="Search invoice # or customer" value={q} onChange={e => setQ(e.target.value)} />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="Paid">Paid</SelectItem>
              <SelectItem value="Partial Paid">Partial Paid</SelectItem>
              <SelectItem value="Due">Due</SelectItem>
            </SelectContent>
          </Select>
          <Select value={methodFilter} onValueChange={setMethodFilter}>
            <SelectTrigger><SelectValue placeholder="Method" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All methods</SelectItem>
              <SelectItem value="Cash">Cash</SelectItem>
              <SelectItem value="Bank">Bank</SelectItem>
              <SelectItem value="Card">Card</SelectItem>
              <SelectItem value="Due">Due</SelectItem>
            </SelectContent>
          </Select>
          <div className="flex gap-2">
            <Input type="date" value={from} onChange={e => setFrom(e.target.value)} />
            <Input type="date" value={to} onChange={e => setTo(e.target.value)} />
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-border">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted">
                <TableHead>Invoice #</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Created By</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 && <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-10">No invoices found</TableCell></TableRow>}
              {filtered.map(i => (
                <TableRow key={i.id} className="hover:bg-accent/40">
                  <TableCell className="font-mono font-medium">{i.invoice_number}</TableCell>
                  <TableCell>{new Date(i.invoice_date).toLocaleDateString()}</TableCell>
                  <TableCell>{i.customer_name || "Walk-in"}</TableCell>
                  <TableCell className="text-right font-semibold">${Number(i.grand_total).toFixed(2)}</TableCell>
                  <TableCell><Badge variant="outline" className={statusColor[i.payment_status] || ""}>{i.payment_status}</Badge></TableCell>
                  <TableCell>{i.payment_method}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{i.authorized_by || "-"}</TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex gap-1">
                      <Button asChild size="icon" variant="ghost" title="View"><Link to={`/invoices/${i.id}`}><Eye className="h-4 w-4" /></Link></Button>
                      <Button asChild size="icon" variant="ghost" title="Edit"><Link to={`/invoices/${i.id}/edit`}><Pencil className="h-4 w-4" /></Link></Button>
                      <Button size="icon" variant="ghost" title="Print" onClick={() => downloadOrPrint(i, "print")}><Printer className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" title="Download" onClick={() => downloadOrPrint(i, "save")}><Download className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" title="Delete" onClick={() => setDelTarget(i)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      <AlertDialog open={!!delTarget} onOpenChange={(o) => !o && setDelTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete invoice?</AlertDialogTitle>
            <AlertDialogDescription>Are you sure you want to delete this invoice? Product stock will be restored.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
