import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Package, Users, Boxes, TrendingUp } from "lucide-react";

type Stats = { sales: number; products: number; customers: number; stock: number };

const Card = ({ label, value, icon: Icon, accent }: any) => (
  <div className="card-premium relative overflow-hidden group">
    <div className="absolute -top-10 -right-10 h-32 w-32 rounded-full opacity-20 blur-2xl gradient-bg" />
    <div className="flex items-start justify-between">
      <div>
        <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
        <p className="text-3xl font-bold mt-2 gradient-text">{value}</p>
      </div>
      <div className="h-11 w-11 rounded-xl gradient-bg flex items-center justify-center shadow-[var(--shadow-elegant)]">
        <Icon className="h-5 w-5 text-primary-foreground" />
      </div>
    </div>
  </div>
);

export default function Dashboard() {
  const [s, setS] = useState<Stats>({ sales: 0, products: 0, customers: 0, stock: 0 });

  useEffect(() => {
    (async () => {
      const start = new Date(); start.setHours(0,0,0,0);
      const [{ data: invoices }, { count: pc }, { count: cc }, { data: prods }] = await Promise.all([
        supabase.from("invoices").select("total").gte("date", start.toISOString()),
        supabase.from("products").select("*", { count: "exact", head: true }),
        supabase.from("customers").select("*", { count: "exact", head: true }),
        supabase.from("products").select("stock_quantity"),
      ]);
      setS({
        sales: (invoices ?? []).reduce((a, b) => a + Number(b.total || 0), 0),
        products: pc ?? 0,
        customers: cc ?? 0,
        stock: (prods ?? []).reduce((a, b) => a + Number(b.stock_quantity || 0), 0),
      });
    })();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground text-sm">Overview of your business today.</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card label="Today Sales" value={`$${s.sales.toFixed(2)}`} icon={TrendingUp} />
        <Card label="Total Products" value={s.products} icon={Package} />
        <Card label="Total Customers" value={s.customers} icon={Users} />
        <Card label="Total Stock" value={s.stock} icon={Boxes} />
      </div>
      <div className="card-premium">
        <h2 className="font-semibold mb-2">Welcome to Opsora 👋</h2>
        <p className="text-sm text-muted-foreground">Use the sidebar to manage products, stock, customers and invoices. This is the Starter Plan — fast and simple.</p>
      </div>
    </div>
  );
}
