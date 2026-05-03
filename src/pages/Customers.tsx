import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Pencil, Trash2, Plus } from "lucide-react";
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
    if (error) return toast.error(error.message);
    toast.success("Saved"); setOpen(false); load();
  };

  const del = async (id: string) => {
    if (!confirm("Delete?")) return;
    await supabase.from("customers").delete().eq("id", id); load();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Customers</h1>
          <p className="text-sm text-muted-foreground">Your customer list.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => { setEditing(null); setForm(empty); }} className="gradient-bg border-0 hover:opacity-90"><Plus className="h-4 w-4 mr-1" /> Add Customer</Button>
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
            <DialogFooter><Button onClick={save} className="gradient-bg border-0">Save</Button></DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="card-premium p-0 overflow-hidden">
        <Table>
          <TableHeader><TableRow>
            <TableHead>Name</TableHead><TableHead>Phone</TableHead><TableHead>Email</TableHead><TableHead>Address</TableHead><TableHead></TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {items.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">No customers yet</TableCell></TableRow>}
            {items.map(c => (
              <TableRow key={c.id}>
                <TableCell className="font-medium">{c.name}</TableCell>
                <TableCell>{c.phone}</TableCell><TableCell>{c.email}</TableCell><TableCell>{c.address}</TableCell>
                <TableCell className="text-right">
                  <Button size="icon" variant="ghost" onClick={() => { setEditing(c); setForm(c); setOpen(true); }}><Pencil className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => del(c.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
