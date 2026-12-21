import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AdminPage, logAdmin, Panel } from "@/components/admin/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { faqsQuery, settingsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/admin/settings")({ component: SettingsPage });

const SOCIALS = ["discord", "x", "youtube", "instagram"] as const;

function Faqs({ canEdit }: { canEdit: boolean }) {
  const qc = useQueryClient();
  const { data } = useQuery(faqsQuery);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const refresh = () => void qc.invalidateQueries({ queryKey: ["faqs"] });
  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("faqs").insert({ question: question.trim(), answer: answer.trim(), sort_order: (data?.length ?? 0) + 1 });
      if (error) throw error;
    },
    onSuccess: () => {
      setQuestion("");
      setAnswer("");
      refresh();
    },
    onError: () => toast.error("The question couldn't be added"),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("faqs").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: () => toast.error("The question couldn't be removed"),
  });
  return (
    <Panel title="FAQ">
      {(data ?? []).length === 0 && <p className="mb-4 text-sm text-muted-foreground">No questions published.</p>}
      <ul className="mb-5 divide-y">
        {(data ?? []).map((f) => (
          <li key={f.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-3">
            <div className="min-w-0">
              <p className="font-semibold">{f.question}</p>
              <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{f.answer}</p>
            </div>
            {canEdit && (
              <Button variant="ghost" size="icon-sm" aria-label={`Remove question: ${f.question}`} onClick={() => remove.mutate(f.id)}>
                <Trash2 />
              </Button>
            )}
          </li>
        ))}
      </ul>
      {canEdit && (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (question.trim().length < 5 || answer.trim().length < 5) {
              toast.error("Enter both a question and an answer");
              return;
            }
            add.mutate();
          }}
        >
          <Input value={question} maxLength={200} placeholder="Question" aria-label="Question" onChange={(e) => setQuestion(e.target.value)} />
          <Textarea value={answer} rows={3} maxLength={3000} placeholder="Answer" aria-label="Answer" onChange={(e) => setAnswer(e.target.value)} />
          <Button type="submit" variant="outline" disabled={add.isPending}>Add question</Button>
        </form>
      )}
    </Panel>
  );
}

function SettingsPage() {
  const { isAdmin } = useAuth();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery(settingsQuery);
  const [f, setF] = useState({
    store_name: "",
    hero_title: "",
    hero_subtitle: "",
    about: "",
    announcement: "",
    announcement_enabled: false,
    support_email: "",
    default_currency: "USD",
    maintenance_mode: false,
  });
  const [social, setSocial] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!data) return;
    setF({
      store_name: data.store_name,
      hero_title: data.hero_title,
      hero_subtitle: data.hero_subtitle,
      about: data.about,
      announcement: data.announcement,
      announcement_enabled: data.announcement_enabled,
      support_email: data.support_email,
      default_currency: data.default_currency,
      maintenance_mode: data.maintenance_mode,
    });
    const links = (data.social_links ?? {}) as Record<string, unknown>;
    setSocial(Object.fromEntries(SOCIALS.map((s) => [s, typeof links[s] === "string" ? (links[s] as string) : ""])));
  }, [data]);
  const save = useMutation({
    mutationFn: async () => {
      if (f.store_name.trim().length < 2) throw new Error("Enter a store name");
      if (f.support_email && !/^\S+@\S+\.\S+$/.test(f.support_email)) throw new Error("The support email isn't valid");
      if (!/^[A-Z]{3}$/.test(f.default_currency)) throw new Error("Currency is a 3-letter code, such as USD");
      const links = Object.fromEntries(Object.entries(social).filter(([, v]) => v.trim()));
      if (Object.values(links).some((v) => !/^https?:\/\//.test(v))) throw new Error("Social links must start with https://");
      const { error } = await supabase.from("store_settings").update({ ...f, social_links: links }).eq("id", true);
      if (error) throw new Error("Settings couldn't be saved");
      await logAdmin("settings.changed", "store_settings", "store");
    },
    onSuccess: () => {
      toast.success("Settings saved");
      void qc.invalidateQueries({ queryKey: ["store-settings"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Settings couldn't be saved"),
  });
  const text = (key: "store_name" | "hero_title" | "hero_subtitle" | "announcement" | "support_email" | "default_currency", label: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={key}>{label}</Label>
      <Input id={key} value={f[key]} disabled={!isAdmin} onChange={(e) => setF((p) => ({ ...p, [key]: e.target.value }))} />
    </div>
  );
  return (
    <AdminPage title="Settings" lead="Store name, homepage content, announcement bar, support details and FAQ.">
      <div className="space-y-6">
        <Panel title="Store">
          {isLoading ? (
            <Skeleton className="h-64" />
          ) : (
            <form
              className="grid gap-4 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault();
                save.mutate();
              }}
            >
              {text("store_name", "Store name")}
              {text("default_currency", "Default currency")}
              <div className="sm:col-span-2">{text("hero_title", "Homepage headline")}</div>
              <div className="sm:col-span-2">{text("hero_subtitle", "Homepage sub-headline")}</div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="about">About text</Label>
                <Textarea id="about" rows={4} value={f.about} disabled={!isAdmin} onChange={(e) => setF((p) => ({ ...p, about: e.target.value }))} />
              </div>
              <div className="sm:col-span-2">{text("announcement", "Announcement bar text")}</div>
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={f.announcement_enabled} disabled={!isAdmin} onCheckedChange={(v) => setF((p) => ({ ...p, announcement_enabled: v }))} /> Show announcement bar
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={f.maintenance_mode} disabled={!isAdmin} onCheckedChange={(v) => setF((p) => ({ ...p, maintenance_mode: v }))} /> Maintenance mode (pauses checkout)
              </label>
              {text("support_email", "Support email")}
              {SOCIALS.map((s) => (
                <div key={s} className="space-y-1.5">
                  <Label htmlFor={`social-${s}`} className="capitalize">{s} link</Label>
                  <Input id={`social-${s}`} value={social[s] ?? ""} disabled={!isAdmin} placeholder="https://" onChange={(e) => setSocial((p) => ({ ...p, [s]: e.target.value }))} />
                </div>
              ))}
              <div className="sm:col-span-2">
                {isAdmin ? <Button type="submit" disabled={save.isPending}>Save settings</Button> : <p className="text-sm text-muted-foreground">Only the owner and administrators can change settings.</p>}
              </div>
            </form>
          )}
        </Panel>
        <Faqs canEdit={isAdmin} />
      </div>
    </AdminPage>
  );
}
