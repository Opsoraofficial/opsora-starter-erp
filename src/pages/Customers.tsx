import { friendlyError } from "@/lib/errors";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Pencil, Trash2, Plus, User } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";

type C = { id: string; name: string; phone: string | null; email: string | null; address: string | null };
const empty = { name: "", phone: "", email: "", address: "" };

export default function Customers() {
  const { user } = useAuth();
  const [items, setItems] = useState<C[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<C | null>(null);
  const [form, setForm] = useState<any>(empty);
  const [profile, setProfile] = useState<C | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [stats, setStats] = useState({ total: 0, amount: 0, paid: 0, due: 0 });

  const load = async () => {
    const { data } = await supabase.from("customers").select("*").order("created_at", { ascending: false });
    setItems((data ?? []) as C[]);
  };
  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!form.name.trim()) return toast.error("Name required");
    const payload = { ...form, user_id: user!.id };
    const { error } = editing
      ? await supabase.from("customers").update(payload).eq("id", editing.id)
      : await supabase.from("customers").insert(payload);
    if (error) return toast.error(friendlyError(error));
    toast.success("Saved"); setOpen(false); load();
  };

  const del = async (id: string) => {
    if (!confirm("Delete?")) return;
    await supabase.from("customers").delete().eq("id", id); load();
  };

  const openProfile = async (c: C) => {
    setProfile(c);
    const { data } = await supabase.from("invoices").select("*").eq("customer_id", c.id).order("invoice_date", { ascending: false });
    const list = data ?? [];
    setHistory(list);
    setStats({
      total: list.length,
      amount: list.reduce((a, b) => a + Number(b.grand_total || 0), 0),
      paid: list.reduce((a, b) => a + Number(b.paid_amount || 0), 0),
      due: list.reduce((a, b) => a + Number(b.due_amount || 0), 0),
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Customers</h1>
          <p className="text-sm text-muted-foreground">Your customer list and history.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => { setEditing(null); setForm(empty); }} className="gap-2"><Plus className="h-4 w-4" /> Add Customer</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>{editing ? "Edit" : "Add"} Customer</DialogTitle></DialogHeader>
            <div className="space-y-3">
              {[["name","Name"],["phone","Phone"],["email","Email"],["address","Address"]].map(([k,l]) => (
                <div key={k}><Label className="text-xs">{l}</Label>
                  <Input value={form[k] ?? ""} onChange={e => setForm({...form, [k]: e.target.value})} />
                </div>
              ))}
            </div>
            <DialogFooter><Button onClick={save}>Save</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="card-premium p-0 overflow-hidden">
        <Table>
          <TableHeader><TableRow className="bg-muted">
            <TableHead>Name</TableHead><TableHead>Phone</TableHead><TableHead>Email</TableHead><TableHead>Address</TableHead><TableHead className="text-right">Actions</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {items.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-10">No customers yet</TableCell></TableRow>}
            {items.map(c => (
              <TableRow key={c.id} className="hover:bg-accent/40">
                <TableCell className="font-medium">{c.name}</TableCell>
                <TableCell>{c.phone}</TableCell><TableCell>{c.email}</TableCell><TableCell>{c.address}</TableCell>
                <TableCell className="text-right">
                  <Button size="icon" variant="ghost" onClick={() => openProfile(c)} title="Profile"><User className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => { setEditing(c); setForm(c); setOpen(true); }}><Pencil className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => del(c.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={!!profile} onOpenChange={(o) => !o && setProfile(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader><DialogTitle>{profile?.name} — Customer Profile</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="card-premium p-3"><p className="text-xs text-muted-foreground">Invoices</p><p className="text-xl font-bold">{stats.total}</p></div>
            <div className="card-premium p-3"><p className="text-xs text-muted-foreground">Total Purchase</p><p className="text-xl font-bold">${stats.amount.toFixed(2)}</p></div>
            <div className="card-premium p-3"><p className="text-xs text-muted-foreground">Total Paid</p><p className="text-xl font-bold text-success">${stats.paid.toFixed(2)}</p></div>
            <div className="card-premium p-3"><p className="text-xs text-muted-foreground">Total Due</p><p className="text-xl font-bold text-destructive">${stats.due.toFixed(2)}</p></div>
          </div>
          <div className="rounded-lg border border-border overflow-hidden max-h-80 overflow-y-auto">
            <Table>
              <TableHeader><TableRow className="bg-muted">
                <TableHead>Invoice #</TableHead><TableHead>Date</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Total</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {history.length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-6">No invoices yet</TableCell></TableRow>}
                {history.map(h => (
                  <TableRow key={h.id}>
                    <TableCell className="font-mono">{h.invoice_number}</TableCell>
                    <TableCell>{new Date(h.invoice_date).toLocaleDateString()}</TableCell>
                    <TableCell><Badge variant="outline">{h.payment_status}</Badge></TableCell>
                    <TableCell className="text-right font-medium">${Number(h.grand_total).toFixed(2)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
