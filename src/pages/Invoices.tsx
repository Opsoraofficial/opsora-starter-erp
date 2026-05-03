import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";

type Inv = { id: string; invoice_number: string; customer_name: string | null; total: number; date: string };
type Prod = { id: string; name: string; selling_price: number; stock_quantity: number };
type Cust = { id: string; name: string };
type Line = { product_id: string; product_name: string; quantity: number; price: number };

export default function Invoices() {
  const { user } = useAuth();
  const [list, setList] = useState<Inv[]>([]);
  const [products, setProducts] = useState<Prod[]>([]);
  const [customers, setCustomers] = useState<Cust[]>([]);
  const [open, setOpen] = useState(false);
  const [customerId, setCustomerId] = useState<string>("");
  const [lines, setLines] = useState<Line[]>([]);

  const load = async () => {
    const { data } = await supabase.from("invoices").select("*").order("date", { ascending: false });
    setList((data ?? []) as Inv[]);
  };
  useEffect(() => {
    load();
    supabase.from("products").select("id,name,selling_price,stock_quantity").then(({ data }) => setProducts((data ?? []) as Prod[]));
    supabase.from("customers").select("id,name").then(({ data }) => setCustomers((data ?? []) as Cust[]));
  }, []);

  const addLine = () => setLines([...lines, { product_id: "", product_name: "", quantity: 1, price: 0 }]);
  const updateLine = (i: number, patch: Partial<Line>) => {
    const next = [...lines]; next[i] = { ...next[i], ...patch };
    if (patch.product_id) {
      const p = products.find(x => x.id === patch.product_id);
      if (p) { next[i].product_name = p.name; next[i].price = Number(p.selling_price); }
    }
    setLines(next);
  };
  const removeLine = (i: number) => setLines(lines.filter((_, idx) => idx !== i));
  const total = lines.reduce((a, l) => a + l.quantity * l.price, 0);

  const save = async () => {
    if (lines.length === 0) return toast.error("Add at least one product");
    if (lines.some(l => !l.product_id || l.quantity <= 0)) return toast.error("Check line items");

    const cust = customers.find(c => c.id === customerId);
    const { data: inv, error: e1 } = await supabase.from("invoices").insert({
      user_id: user!.id, customer_id: customerId || null, customer_name: cust?.name || "Walk-in", total
    }).select().single();
    if (e1) return toast.error(e1.message);

    const items = lines.map(l => ({
      invoice_id: inv.id, user_id: user!.id, product_id: l.product_id, product_name: l.product_name,
      quantity: l.quantity, price: l.price, subtotal: l.quantity * l.price,
    }));
    const { error: e2 } = await supabase.from("invoice_items").insert(items);
    if (e2) return toast.error(e2.message);

    // Reduce stock
    for (const l of lines) {
      const p = products.find(x => x.id === l.product_id);
      if (p) await supabase.from("products").update({ stock_quantity: Math.max(0, p.stock_quantity - l.quantity) }).eq("id", l.product_id);
    }

    toast.success("Invoice created");
    setOpen(false); setLines([]); setCustomerId(""); load();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Invoices</h1>
          <p className="text-sm text-muted-foreground">Create and manage invoices.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => { setLines([]); setCustomerId(""); }} className="gradient-bg border-0 hover:opacity-90"><Plus className="h-4 w-4 mr-1" /> New Invoice</Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader><DialogTitle>Create Invoice</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div>
                <Label className="text-xs">Customer</Label>
                <Select value={customerId} onValueChange={setCustomerId}>
                  <SelectTrigger><SelectValue placeholder="Walk-in customer" /></SelectTrigger>
                  <SelectContent>
                    {customers.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <Label>Items</Label>
                  <Button size="sm" variant="outline" onClick={addLine}><Plus className="h-3 w-3 mr-1" />Add line</Button>
                </div>
                {lines.map((l, i) => (
                  <div key={i} className="grid grid-cols-12 gap-2 items-end">
                    <div className="col-span-6">
                      <Select value={l.product_id} onValueChange={v => updateLine(i, { product_id: v })}>
                        <SelectTrigger><SelectValue placeholder="Select product" /></SelectTrigger>
                        <SelectContent>
                          {products.map(p => <SelectItem key={p.id} value={p.id}>{p.name} (stock: {p.stock_quantity})</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <Input className="col-span-2" type="number" min={1} value={l.quantity} onChange={e => updateLine(i, { quantity: Number(e.target.value) })} />
                    <Input className="col-span-3" type="number" value={l.price} onChange={e => updateLine(i, { price: Number(e.target.value) })} />
                    <Button size="icon" variant="ghost" className="col-span-1" onClick={() => removeLine(i)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                  </div>
                ))}
                {lines.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">No items yet</p>}
              </div>
              <div className="flex justify-between items-center text-lg font-bold pt-3 border-t border-border">
                <span>Total</span><span className="gradient-text">${total.toFixed(2)}</span>
              </div>
            </div>
            <DialogFooter><Button onClick={save} className="gradient-bg border-0">Save Invoice</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="card-premium p-0 overflow-hidden">
        <Table>
          <TableHeader><TableRow>
            <TableHead>Invoice #</TableHead><TableHead>Customer</TableHead><TableHead>Date</TableHead><TableHead className="text-right">Total</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {list.length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-8">No invoices yet</TableCell></TableRow>}
            {list.map(i => (
              <TableRow key={i.id}>
                <TableCell className="font-mono font-medium">{i.invoice_number}</TableCell>
                <TableCell>{i.customer_name || "Walk-in"}</TableCell>
                <TableCell>{new Date(i.date).toLocaleDateString()}</TableCell>
                <TableCell className="text-right font-semibold">${Number(i.total).toFixed(2)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
