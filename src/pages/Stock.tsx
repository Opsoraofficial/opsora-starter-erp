import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type P = { id: string; name: string; brand: string | null; stock_quantity: number; low_stock_threshold: number };

export default function Stock() {
  const [items, setItems] = useState<P[]>([]);
  useEffect(() => {
    supabase.from("products").select("id,name,brand,stock_quantity,low_stock_threshold")
      .order("stock_quantity", { ascending: true })
      .then(({ data }) => setItems((data ?? []) as P[]));
  }, []);

  const status = (q: number, t: number) => {
    if (q <= 0) return { label: "Out of Stock", cls: "bg-destructive/20 text-destructive border-destructive/30" };
    if (q <= t) return { label: "Low Stock", cls: "bg-warning/20 text-warning border-warning/30" };
    return { label: "In Stock", cls: "bg-success/20 text-success border-success/30" };
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-bold">Stock</h1>
        <p className="text-sm text-muted-foreground">Current inventory status.</p>
      </div>
      <div className="card-premium p-0 overflow-hidden">
        <Table>
          <TableHeader><TableRow>
            <TableHead>Product</TableHead><TableHead>Brand</TableHead>
            <TableHead className="text-right">Quantity</TableHead><TableHead>Status</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {items.length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-8">No products</TableCell></TableRow>}
            {items.map(p => {
              const s = status(p.stock_quantity, p.low_stock_threshold);
              return (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{p.name}</TableCell>
                  <TableCell>{p.brand}</TableCell>
                  <TableCell className="text-right">{p.stock_quantity}</TableCell>
                  <TableCell><Badge variant="outline" className={s.cls}>{s.label}</Badge></TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
