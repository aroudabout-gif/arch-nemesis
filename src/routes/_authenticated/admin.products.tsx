import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { AdminPage, logAdmin, Panel } from "@/components/admin/shared";
import { EmptyPanel } from "@/components/store/product-card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { formatMoney, slugify } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/products")({ component: ProductsAdmin });

const TEN_YEARS = 60 * 60 * 24 * 365 * 10;
const CURRENCIES = ["USD", "EUR", "GBP", "ZAR", "CAD", "AUD"];
const NONE = "none";

const FormSchema = z.object({
  name: z.string().trim().min(2, "Give the product a name").max(120),
  price: z.number({ error: "Enter a price" }).min(0, "Price can't be negative").max(1_000_000),
  currency: z.string().length(3),
});

interface Draft {
  id: string;
  isNew: boolean;
  name: string;
  short_description: string;
  description: string;
  price: string;
  currency: string;
  category_id: string;
  image_url: string | null;
  is_published: boolean;
  is_featured: boolean;
  delivery_type: string;
  delivery_method: string;
  instructions: string;
  file_path: string | null;
  newKeys: string;
}

const emptyDraft = (): Draft => ({
  id: crypto.randomUUID(),
  isNew: true,
  name: "",
  short_description: "",
  description: "",
  price: "",
  currency: "USD",
  category_id: NONE,
  image_url: null,
  is_published: false,
  is_featured: false,
  delivery_type: "manual",
  delivery_method: "instructions",
  instructions: "",
  file_path: null,
  newKeys: "",
});

function ProductForm({ draft, categories, onDone }: { draft: Draft; categories: { id: string; name: string }[]; onDone: () => void }) {
  const [d, setD] = useState(draft);
  const [image, setImage] = useState<File | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }));

  const save = useMutation({
    mutationFn: async () => {
      const parsed = FormSchema.safeParse({ name: d.name, price: d.price === "" ? Number.NaN : Number(d.price), currency: d.currency });
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Check the form");
      let imageUrl = d.image_url;
      if (image) {
        const path = `${d.id}/${Date.now()}-${image.name.replace(/[^\w.-]/g, "_")}`;
        const up = await supabase.storage.from("product-images").upload(path, image, { upsert: true });
        if (up.error) throw new Error("The image couldn't be uploaded");
        const signed = await supabase.storage.from("product-images").createSignedUrl(path, TEN_YEARS);
        if (signed.error) throw new Error("The image couldn't be prepared");
        imageUrl = signed.data.signedUrl;
      }
      let filePath = d.file_path;
      if (file) {
        filePath = `${d.id}/${file.name.replace(/[^\w.-]/g, "_")}`;
        const up = await supabase.storage.from("product-files").upload(filePath, file, { upsert: true });
        if (up.error) throw new Error("The product file couldn't be uploaded");
      }
      const row = {
        id: d.id,
        name: parsed.data.name,
        short_description: d.short_description.trim(),
        description: d.description.trim(),
        price_cents: Math.round(parsed.data.price * 100),
        currency: d.currency,
        category_id: d.category_id === NONE ? null : d.category_id,
        image_url: imageUrl,
        is_published: d.is_published,
        is_featured: d.is_featured,
      };
      if (d.isNew) {
        const { error } = await supabase.from("products").insert({ ...row, slug: `${slugify(row.name)}-${d.id.slice(0, 6)}` });
        if (error) throw new Error("The product couldn't be created");
      } else {
        const { error } = await supabase.from("products").update(row).eq("id", d.id);
        if (error) throw new Error("The product couldn't be saved");
      }
      const { error: delError } = await supabase.from("product_delivery").upsert({
        product_id: d.id,
        delivery_type: d.delivery_type,
        delivery_method: d.delivery_method,
        instructions: d.instructions.trim(),
        file_path: filePath,
      });
      if (delError) throw new Error("Delivery settings couldn't be saved");
      const keys = [...new Set(d.newKeys.split("\n").map((k) => k.trim()).filter(Boolean))];
      if (keys.length > 0) {
        const { error } = await supabase
          .from("license_keys")
          .upsert(keys.map((k) => ({ product_id: d.id, key_value: k })), { onConflict: "product_id,key_value", ignoreDuplicates: true });
        if (error) throw new Error("License keys couldn't be saved");
      }
      await logAdmin(d.isNew ? "product.created" : "product.updated", "product", d.id, { name: row.name });
    },
    onSuccess: () => {
      toast.success("Product saved");
      onDone();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "The product couldn't be saved"),
  });

  return (
    <form
      className="grid max-h-[75vh] gap-4 overflow-y-auto pr-1"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="p-name">Name</Label>
        <Input id="p-name" value={d.name} maxLength={120} onChange={(e) => set("name", e.target.value)} />
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="p-price">Price</Label>
          <Input id="p-price" type="number" min="0" step="0.01" inputMode="decimal" value={d.price} onChange={(e) => set("price", e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Currency</Label>
          <Select value={d.currency} onValueChange={(v) => set("currency", v)}>
            <SelectTrigger aria-label="Currency"><SelectValue /></SelectTrigger>
            <SelectContent>{CURRENCIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Category</Label>
          <Select value={d.category_id} onValueChange={(v) => set("category_id", v)}>
            <SelectTrigger aria-label="Category"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>None</SelectItem>
              {categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="p-short">Short description</Label>
        <Input id="p-short" value={d.short_description} maxLength={200} onChange={(e) => set("short_description", e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="p-desc">Full description</Label>
        <Textarea id="p-desc" rows={4} value={d.description} maxLength={8000} onChange={(e) => set("description", e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="p-image">Product image {d.image_url && <span className="text-muted-foreground">(one is set — choose a file to replace it)</span>}</Label>
        <Input id="p-image" type="file" accept="image/*" onChange={(e) => setImage(e.target.files?.[0] ?? null)} />
      </div>
      <div className="flex flex-wrap gap-6">
        <label className="flex items-center gap-2 text-sm"><Switch checked={d.is_published} onCheckedChange={(v) => set("is_published", v)} /> Published</label>
        <label className="flex items-center gap-2 text-sm"><Switch checked={d.is_featured} onCheckedChange={(v) => set("is_featured", v)} /> Featured</label>
      </div>
      <div className="rounded-lg border p-4">
        <p className="mb-3 text-sm font-semibold">Digital delivery</p>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>When</Label>
            <Select value={d.delivery_type} onValueChange={(v) => set("delivery_type", v)}>
              <SelectTrigger aria-label="Delivery timing"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="automatic">Automatic, on verified payment</SelectItem>
                <SelectItem value="manual">Manual, by staff</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>What</Label>
            <Select value={d.delivery_method} onValueChange={(v) => set("delivery_method", v)}>
              <SelectTrigger aria-label="Delivery method"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="file">A file</SelectItem>
                <SelectItem value="license_key">A license key</SelectItem>
                <SelectItem value="instructions">Instructions only</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        {d.delivery_method === "file" && (
          <div className="mt-3 space-y-1.5">
            <Label htmlFor="p-file">Product file {d.file_path && <span className="text-muted-foreground">(current: {d.file_path.split("/").pop()})</span>}</Label>
            <Input id="p-file" type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </div>
        )}
        {d.delivery_method === "license_key" && (
          <div className="mt-3 space-y-1.5">
            <Label htmlFor="p-keys">Add license keys, one per line</Label>
            <Textarea id="p-keys" rows={3} value={d.newKeys} onChange={(e) => set("newKeys", e.target.value)} />
          </div>
        )}
        <div className="mt-3 space-y-1.5">
          <Label htmlFor="p-instr">Delivery instructions shown to the buyer</Label>
          <Textarea id="p-instr" rows={2} value={d.instructions} maxLength={4000} onChange={(e) => set("instructions", e.target.value)} />
        </div>
      </div>
      <Button type="submit" disabled={save.isPending}>
        {save.isPending && <Loader2 className="animate-spin" />} Save product
      </Button>
    </form>
  );
}

function Categories({ categories, canEdit, refresh }: { categories: { id: string; name: string }[]; canEdit: boolean; refresh: () => void }) {
  const [name, setName] = useState("");
  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("categories").insert({ name: name.trim(), slug: slugify(name) });
      if (error) throw error;
    },
    onSuccess: () => {
      setName("");
      refresh();
    },
    onError: () => toast.error("That category couldn't be added — the name may already exist."),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("categories").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: () => toast.error("The category couldn't be removed"),
  });
  return (
    <Panel title="Categories">
      {categories.length === 0 && <p className="mb-3 text-sm text-muted-foreground">No categories yet.</p>}
      <div className="flex flex-wrap gap-2">
        {categories.map((c) => (
          <span key={c.id} className="inline-flex items-center gap-1 rounded-full border bg-background py-1 pl-3 pr-1 text-sm">
            {c.name}
            {canEdit && (
              <Button variant="ghost" size="icon-xs" aria-label={`Remove ${c.name}`} onClick={() => remove.mutate(c.id)}>
                <Trash2 />
              </Button>
            )}
          </span>
        ))}
      </div>
      {canEdit && (
        <form
          className="mt-4 flex max-w-sm gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim().length < 2) {
              toast.error("Enter a category name");
              return;
            }
            add.mutate();
          }}
        >
          <Input value={name} maxLength={60} placeholder="New category" aria-label="New category name" onChange={(e) => setName(e.target.value)} />
          <Button type="submit" variant="outline" disabled={add.isPending}>Add</Button>
        </form>
      )}
    </Panel>
  );
}

function ProductsAdmin() {
  const { isAdmin } = useAuth();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Draft | null>(null);
  const [deleting, setDeleting] = useState<{ id: string; name: string } | null>(null);
  const products = useQuery({
    queryKey: ["admin-products"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("*, product_delivery(delivery_type, delivery_method, instructions, file_path)")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data;
    },
  });
  const categories = useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("id, name").order("name");
      if (error) throw error;
      return data;
    },
  });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["admin-products"] });
    void qc.invalidateQueries({ queryKey: ["categories"] });
    void qc.invalidateQueries({ queryKey: ["products"] });
    void qc.invalidateQueries({ queryKey: ["admin-stats"] });
  };
  const remove = useMutation({
    mutationFn: async (p: { id: string; name: string }) => {
      const { error } = await supabase.from("products").delete().eq("id", p.id);
      if (error) throw error;
      await logAdmin("product.deleted", "product", p.id, { name: p.name });
    },
    onSuccess: () => {
      toast.success("Product deleted");
      setDeleting(null);
      refresh();
    },
    onError: () => toast.error("The product couldn't be deleted"),
  });
  const toggle = useMutation({
    mutationFn: async (p: { id: string; is_published: boolean }) => {
      const { error } = await supabase.from("products").update({ is_published: p.is_published }).eq("id", p.id);
      if (error) throw error;
      await logAdmin(p.is_published ? "product.published" : "product.unpublished", "product", p.id);
    },
    onSuccess: refresh,
    onError: () => toast.error("Couldn't change the published state"),
  });

  return (
    <AdminPage
      title="Products"
      lead="Everything customers can buy. Unpublished products are hidden from the store."
      actions={isAdmin ? <Button onClick={() => setEditing(emptyDraft())}><Plus /> New product</Button> : undefined}
    >
      <div className="space-y-6">
        {products.isLoading ? (
          <Skeleton className="h-48" />
        ) : (products.data ?? []).length === 0 ? (
          <EmptyPanel title="No products yet" body="Create your first product and publish it to put it on sale.">
            {isAdmin && <Button onClick={() => setEditing(emptyDraft())}><Plus /> New product</Button>}
          </EmptyPanel>
        ) : (
          <ul className="divide-y rounded-xl border bg-card">
            {(products.data ?? []).map((p) => (
              <li key={p.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 p-3">
                <div className="size-12 overflow-hidden rounded-md bg-muted">
                  {p.image_url && <img src={p.image_url} alt="" className="size-full object-cover" loading="lazy" />}
                </div>
                <div className="min-w-0">
                  <p className="truncate font-semibold">{p.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatMoney(p.price_cents, p.currency)} · {p.product_delivery?.delivery_type ?? "manual"} delivery
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    checked={p.is_published}
                    disabled={!isAdmin}
                    aria-label={`${p.name} published`}
                    onCheckedChange={(v) => toggle.mutate({ id: p.id, is_published: v })}
                  />
                  {isAdmin && (
                    <>
                      <Button
                        variant="outline"
                        size="icon-sm"
                        aria-label={`Edit ${p.name}`}
                        onClick={() =>
                          setEditing({
                            id: p.id,
                            isNew: false,
                            name: p.name,
                            short_description: p.short_description,
                            description: p.description,
                            price: (p.price_cents / 100).toFixed(2),
                            currency: p.currency,
                            category_id: p.category_id ?? NONE,
                            image_url: p.image_url,
                            is_published: p.is_published,
                            is_featured: p.is_featured,
                            delivery_type: p.product_delivery?.delivery_type ?? "manual",
                            delivery_method: p.product_delivery?.delivery_method ?? "instructions",
                            instructions: p.product_delivery?.instructions ?? "",
                            file_path: p.product_delivery?.file_path ?? null,
                            newKeys: "",
                          })
                        }
                      >
                        <Pencil />
                      </Button>
                      <Button variant="outline" size="icon-sm" aria-label={`Delete ${p.name}`} onClick={() => setDeleting({ id: p.id, name: p.name })}>
                        <Trash2 />
                      </Button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        <Categories categories={categories.data ?? []} canEdit={isAdmin} refresh={refresh} />
      </div>

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{editing?.isNew ? "New product" : "Edit product"}</DialogTitle></DialogHeader>
          {editing && (
            <ProductForm
              key={editing.id}
              draft={editing}
              categories={categories.data ?? []}
              onDone={() => {
                setEditing(null);
                refresh();
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleting !== null} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleting?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              The product, its delivery settings and unused license keys are removed. Past orders keep the product name.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleting && remove.mutate(deleting)}>Delete product</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminPage>
  );
}
