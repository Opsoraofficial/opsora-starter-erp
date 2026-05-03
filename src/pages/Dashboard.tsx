import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Package, Users, Boxes, TrendingUp, FileText, Wallet } from "lucide-react";

type Stats = { sales: number; products: number; customers: number; stock: number; invoices: number; due: number };

const Card = ({ label, value, icon: Icon, tint }: any) => (
  <div className="card-premium flex items-center gap-4">
    <div className={`h-12 w-12 rounded-xl flex items-center justify-center ${tint}`}>
      <Icon className="h-5 w-5" />
    </div>
    <div>
      <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="text-2xl font-bold">{value}</p>
    </div>
  </div>
);

export default function Dashboard() {
  const [s, setS] = useState<Stats>({ sales: 0, products: 0, customers: 0, stock: 0, invoices: 0, due: 0 });

  useEffect(() => {
    (async () => {
      const start = new Date(); start.setHours(0,0,0,0);
      const [{ data: today }, { count: pc }, { count: cc }, { data: prods }, { data: invs }] = await Promise.all([
        supabase.from("invoices").select("grand_total").gte("invoice_date", start.toISOString()),
        supabase.from("products").select("*", { count: "exact", head: true }),
        supabase.from("customers").select("*", { count: "exact", head: true }),
        supabase.from("products").select("stock_quantity"),
        supabase.from("invoices").select("due_amount"),
      ]);
      setS({
        sales: (today ?? []).reduce((a, b: any) => a + Number(b.grand_total || 0), 0),
        products: pc ?? 0,
        customers: cc ?? 0,
        stock: (prods ?? []).reduce((a, b) => a + Number(b.stock_quantity || 0), 0),
        invoices: (invs ?? []).length,
        due: (invs ?? []).reduce((a, b: any) => a + Number(b.due_amount || 0), 0),
      });
    })();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-muted-foreground text-sm">Overview of your business today.</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card label="Today Sales" value={`$${s.sales.toFixed(2)}`} icon={TrendingUp} tint="bg-success/15 text-success" />
        <Card label="Total Invoices" value={s.invoices} icon={FileText} tint="bg-primary/15 text-primary" />
        <Card label="Total Due" value={`$${s.due.toFixed(2)}`} icon={Wallet} tint="bg-destructive/15 text-destructive" />
        <Card label="Products" value={s.products} icon={Package} tint="bg-accent text-primary" />
        <Card label="Customers" value={s.customers} icon={Users} tint="bg-warning/15 text-warning" />
        <Card label="Total Stock" value={s.stock} icon={Boxes} tint="bg-primary/15 text-primary" />
      </div>
      <div className="card-premium">
        <h2 className="font-semibold mb-1">Welcome to Opsora 👋</h2>
        <p className="text-sm text-muted-foreground">Use the sidebar to manage products, stock, customers, invoices and payments.</p>
      </div>
    </div>
  );
}
