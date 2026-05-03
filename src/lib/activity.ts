import { supabase } from "@/integrations/supabase/client";

export async function logActivity(args: {
  user_id: string;
  action_type: string;
  module_name: string;
  reference_id?: string | null;
  reference_number?: string | null;
  changed_by?: string | null;
  details?: string | null;
}) {
  await supabase.from("activity_logs").insert(args);
}
