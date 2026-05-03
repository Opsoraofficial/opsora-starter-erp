import { friendlyError } from "@/lib/errors";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";

export default function Settings() {
  const { user } = useAuth();
  const [form, setForm] = useState({ business_name: "Opsora", email: "opsora.official@gmail.com", phone: "+8801516555300" });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase.from("business_settings").select("*").eq("user_id", user.id).maybeSingle().then(({ data }) => {
      if (data) setForm({ business_name: data.business_name, email: data.email || "", phone: data.phone || "" });
    });
  }, [user]);

  const save = async () => {
    setLoading(true);
    const { error } = await supabase.from("business_settings").upsert({ user_id: user!.id, ...form });
    setLoading(false);
    if (error) return toast.error(friendlyError(error));
    toast.success("Settings saved");
  };

  return (
    <div className="space-y-5 max-w-xl">
      <div>
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="text-sm text-muted-foreground">Business information.</p>
      </div>
      <div className="card-premium space-y-4">
        <div><Label>Business Name</Label><Input value={form.business_name} onChange={e => setForm({...form, business_name: e.target.value})} /></div>
        <div><Label>Email</Label><Input type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} /></div>
        <div><Label>Phone</Label><Input value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} /></div>
        <Button onClick={save} disabled={loading} className="gradient-bg border-0 hover:opacity-90">{loading ? "Saving..." : "Save changes"}</Button>
      </div>
    </div>
  );
}
