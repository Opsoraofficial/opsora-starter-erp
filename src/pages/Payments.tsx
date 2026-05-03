import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Wallet, CreditCard, Banknote, AlertCircle } from "lucide-react";

type P = {
  id: string; payment_method: string; payment_status: string;
  paid_amount: number; due_amount: number; payment_date: string;
  invoice_id: string | null;
};

const StatCard = ({ label, value, icon: Icon, tint }: any) => (
  <div className="card-premium flex items-center gap-4">
    <div className={`h-11 w-11 rounded-lg flex items-center justify-center ${tint}`}><Icon className="h-5 w-5" /></div>
    <div>
      <p className="text-xs text-muted-foreground uppercase tracking-wide">{label}</p>
      <p className="text-2xl font-bold">${value.toFixed(2)}</p>
    </div>
  </div>
);

export default function Payments() {
  const [items, setItems] = useState<P[]>([]);
  const [invMap, setInvMap] = useState<Record<string, string>>({});

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("payments").select("*").order("payment_date", { ascending: false });
      setItems((data ?? []) as P[]);
      const ids = Array.from(new Set((data ?? []).map((p: any) => p.invoice_id).filter(Boolean)));
      if (ids.length) {
        const { data: invs } = await supabase.from("invoices").select("id,invoice_number").in("id", ids as string[]);
        const map: Record<string, string> = {};
        (invs ?? []).forEach((i: any) => map[i.id] = i.invoice_number);
        setInvMap(map);
      }
    })();
  }, []);

  const sumBy = (key: string, val: string) => items.filter(i => (i as any)[key] === val).reduce((a, b) => a + Number(b.paid_amount || 0), 0);
  const totalPaid = items.reduce((a, b) => a + Number(b.paid_amount || 0), 0);
  const totalDue = items.reduce((a, b) => a + Number(b.due_amount || 0), 0);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Payments</h1>
        <p className="text-sm text-muted-foreground">Payment summary across all invoices.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Cash" value={sumBy("payment_method", "Cash")} icon={Banknote} tint="bg-success/15 text-success" />
        <StatCard label="Total Bank" value={sumBy("payment_method", "Bank")} icon={Wallet} tint="bg-primary/15 text-primary" />
        <StatCard label="Total Card" value={sumBy("payment_method", "Card")} icon={CreditCard} tint="bg-accent text-primary" />
        <StatCard label="Total Due" value={totalDue} icon={AlertCircle} tint="bg-destructive/15 text-destructive" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Total Paid" value={totalPaid} icon={Banknote} tint="bg-success/15 text-success" />
        <StatCard label="Partial Paid" value={sumBy("payment_status", "Partial Paid")} icon={Wallet} tint="bg-warning/15 text-warning" />
        <StatCard label="Fully Paid" value={sumBy("payment_status", "Paid")} icon={Wallet} tint="bg-success/15 text-success" />
      </div>

      <div className="card-premium p-0 overflow-hidden">
        <Table>
          <TableHeader><TableRow className="bg-muted">
            <TableHead>Date</TableHead><TableHead>Invoice #</TableHead><TableHead>Method</TableHead>
            <TableHead>Status</TableHead><TableHead className="text-right">Paid</TableHead><TableHead className="text-right">Due</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {items.length === 0 && <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-10">No payments yet</TableCell></TableRow>}
            {items.map(p => (
              <TableRow key={p.id}>
                <TableCell>{new Date(p.payment_date).toLocaleString()}</TableCell>
                <TableCell className="font-mono">{p.invoice_id ? invMap[p.invoice_id] || "—" : "—"}</TableCell>
                <TableCell>{p.payment_method}</TableCell>
                <TableCell><Badge variant="outline">{p.payment_status}</Badge></TableCell>
                <TableCell className="text-right font-medium">${Number(p.paid_amount).toFixed(2)}</TableCell>
                <TableCell className="text-right text-destructive">${Number(p.due_amount).toFixed(2)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
