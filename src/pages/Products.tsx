import { friendlyError } from "@/lib/errors";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Pencil, Trash2, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";

type Product = {
  id: string; name: string; brand: string | null; category: string | null;
  part_number: string | null; buying_price: number; selling_price: number; stock_quantity: number;
};

const empty = { name: "", brand: "", category: "", part_number: "", buying_price: 0, selling_price: 0, stock_quantity: 0 };

export default function Products() {
  const { user } = useAuth();
  const [items, setItems] = useState<Product[]>([]);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<any>(empty);

  const load = async () => {
    const { data, error } = await supabase.from("products").select("*").order("created_at", { ascending: false });
    if (error) toast.error(friendlyError(error)); else setItems(data as Product[]);
  };
  useEffect(() => { load(); }, []);

  const openNew = () => { setEditing(null); setForm(empty); setOpen(true); };
  const openEdit = (p: Product) => { setEditing(p); setForm({ ...p }); setOpen(true); };

  const save = async () => {
    if (!form.name.trim()) return toast.error("Name required");
    const payload = {
      ...form,
      buying_price: Number(form.buying_price), selling_price: Number(form.selling_price),
      stock_quantity: Number(form.stock_quantity), user_id: user!.id,
    };
    const { error } = editing
      ? await supabase.from("products").update(payload).eq("id", editing.id)
      : await supabase.from("products").insert(payload);
    if (error) return toast.error(friendlyError(error));
    toast.success(editing ? "Updated" : "Added");
    setOpen(false); load();
  };

  const del = async (id: string) => {
    if (!confirm("Delete this product?")) return;
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) return toast.error(friendlyError(error));
    load();
  };

  const filtered = items.filter(p =>
    [p.name, p.brand, p.category, p.part_number].filter(Boolean).join(" ").toLowerCase().includes(q.toLowerCase())
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Products</h1>
          <p className="text-sm text-muted-foreground">Manage your catalog.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button onClick={openNew} className="gradient-bg border-0 hover:opacity-90"><Plus className="h-4 w-4 mr-1" /> Add Product</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>{editing ? "Edit" : "Add"} Product</DialogTitle></DialogHeader>
            <div className="grid grid-cols-2 gap-3">
              {[
                ["name","Product Name", "text", true],
                ["brand","Brand"], ["category","Category"], ["part_number","Part Number"],
                ["buying_price","Buying Price","number"], ["selling_price","Selling Price","number"],
                ["stock_quantity","Stock Quantity","number"],
              ].map(([k,l,t,full]: any) => (
                <div key={k} className={full ? "col-span-2" : ""}>
                  <Label className="text-xs">{l}</Label>
                  <Input type={t || "text"} value={form[k] ?? ""} onChange={e => setForm({...form, [k]: t === "number" ? e.target.value : e.target.value})} />
                </div>
              ))}
            </div>
            <DialogFooter><Button onClick={save} className="gradient-bg border-0">Save</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="card-premium p-0 overflow-hidden">
        <div className="p-4 flex items-center gap-2 border-b border-border">
          <Search className="h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search products..." value={q} onChange={e => setQ(e.target.value)} className="border-0 bg-transparent focus-visible:ring-0" />
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead><TableHead>Brand</TableHead><TableHead>Category</TableHead>
              <TableHead>Part #</TableHead><TableHead className="text-right">Buy</TableHead>
              <TableHead className="text-right">Sell</TableHead><TableHead className="text-right">Qty</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-8">No products yet</TableCell></TableRow>}
            {filtered.map(p => (
              <TableRow key={p.id}>
                <TableCell className="font-medium">{p.name}</TableCell>
                <TableCell>{p.brand}</TableCell><TableCell>{p.category}</TableCell><TableCell>{p.part_number}</TableCell>
                <TableCell className="text-right">${Number(p.buying_price).toFixed(2)}</TableCell>
                <TableCell className="text-right">${Number(p.selling_price).toFixed(2)}</TableCell>
                <TableCell className="text-right">{p.stock_quantity}</TableCell>
                <TableCell className="text-right">
                  <Button size="icon" variant="ghost" onClick={() => openEdit(p)}><Pencil className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => del(p.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
