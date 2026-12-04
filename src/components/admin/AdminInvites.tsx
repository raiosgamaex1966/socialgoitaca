import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Check, Copy, Link2, MessageCircle, Plus, Power, Ticket, Trash2 } from "lucide-react";
import { toast } from "sonner";

interface InviteRow {
  id: string;
  code: string;
  note: string | null;
  max_uses: number;
  uses_count: number;
  is_active: boolean;
  expires_at: string | null;
  created_at: string;
}

function generateInviteCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 6; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `SG-${suffix}`;
}

const AdminInvites = () => {
  const { user } = useAuth();
  const [invites, setInvites] = useState<InviteRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [inviteOnly, setInviteOnly] = useState(true);
  const [savingToggle, setSavingToggle] = useState(false);

  const [note, setNote] = useState("");
  const [maxUses, setMaxUses] = useState("1");
  const [expiresDays, setExpiresDays] = useState("");
  const [creating, setCreating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fetchInvites = useCallback(async () => {
    setLoading(true);
    try {
      const [{ data: inviteData, error }, { data: settingData }] = await Promise.all([
        (supabase as unknown as {
          from: (t: string) => {
            select: (c: string) => {
              order: (col: string, opts: { ascending: boolean }) => Promise<{ data: InviteRow[] | null; error: { message: string } | null }>;
            };
          };
        })
          .from("community_invites")
          .select("*")
          .order("created_at", { ascending: false }),
        (supabase as unknown as {
          from: (t: string) => {
            select: (c: string) => {
              eq: (col: string, v: string) => {
                maybeSingle: () => Promise<{ data: { setting_value: { enabled?: boolean } } | null }>;
              };
            };
          };
        })
          .from("site_settings")
          .select("setting_value")
          .eq("setting_key", "invite_only_mode")
          .maybeSingle(),
      ]);

      if (error) {
        toast.error(error.message || "Erro ao carregar convites");
      } else {
        setInvites(inviteData ?? []);
      }

      if (settingData?.setting_value && typeof settingData.setting_value.enabled === "boolean") {
        setInviteOnly(settingData.setting_value.enabled);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInvites();
  }, [fetchInvites]);

  const handleToggleInviteOnly = async (enabled: boolean) => {
    setSavingToggle(true);
    setInviteOnly(enabled);
    try {
      const { error } = await (supabase as unknown as {
        from: (t: string) => {
          upsert: (
            val: Record<string, unknown>,
            opts: { onConflict: string }
          ) => Promise<{ error: { message: string } | null }>;
        };
      })
        .from("site_settings")
        .upsert(
          {
            setting_key: "invite_only_mode",
            setting_value: { enabled },
            updated_at: new Date().toISOString(),
            updated_by: user?.id ?? null,
          },
          { onConflict: "setting_key" }
        );

      if (error) {
        setInviteOnly(!enabled);
        toast.error(error.message || "Falha ao atualizar configuração");
        return;
      }
      toast.success(enabled ? "Cadastro fechado: apenas por convite." : "Cadastro aberto para qualquer pessoa.");
    } finally {
      setSavingToggle(false);
    }
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedMax = Math.max(1, parseInt(maxUses, 10) || 1);
    const parsedDays = expiresDays ? parseInt(expiresDays, 10) : 0;
    const expiresAt = parsedDays > 0 ? new Date(Date.now() + parsedDays * 86400 * 1000).toISOString() : null;
    const code = generateInviteCode();

    setCreating(true);
    try {
      const { data, error } = await (supabase as unknown as {
        from: (t: string) => {
          insert: (val: Record<string, unknown>) => {
            select: () => {
              single: () => Promise<{ data: InviteRow | null; error: { message: string } | null }>;
            };
          };
        };
      })
        .from("community_invites")
        .insert({
          code,
          note: note.trim() || null,
          max_uses: parsedMax,
          expires_at: expiresAt,
          created_by: user?.id ?? null,
        })
        .select()
        .single();

      if (error || !data) {
        toast.error(error?.message || "Erro ao criar convite");
        return;
      }

      setInvites((prev) => [data, ...prev]);
      setNote("");
      setMaxUses("1");
      setExpiresDays("");

      const link = `${window.location.origin}/auth?invite=${data.code}`;
      await navigator.clipboard.writeText(link).catch(() => {});
      toast.success(`Convite ${data.code} criado e link copiado!`);
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (invite: InviteRow) => {
    const { error } = await (supabase as unknown as {
      from: (t: string) => {
        update: (val: Record<string, unknown>) => {
          eq: (col: string, v: string) => Promise<{ error: { message: string } | null }>;
        };
      };
    })
      .from("community_invites")
      .update({ is_active: !invite.is_active })
      .eq("id", invite.id);

    if (error) {
      toast.error("Falha ao atualizar status do convite");
      return;
    }
    setInvites((prev) => prev.map((i) => (i.id === invite.id ? { ...i, is_active: !i.is_active } : i)));
  };

  const handleDelete = async (id: string) => {
    const { error } = await (supabase as unknown as {
      from: (t: string) => {
        delete: () => {
          eq: (col: string, v: string) => Promise<{ error: { message: string } | null }>;
        };
      };
    })
      .from("community_invites")
      .delete()
      .eq("id", id);

    if (error) {
      toast.error("Falha ao excluir convite");
      return;
    }
    setInvites((prev) => prev.filter((i) => i.id !== id));
    toast.success("Convite removido");
  };

  const copyInviteLink = async (invite: InviteRow, withMessage = false) => {
    const link = `${window.location.origin}/auth?invite=${invite.code}`;
    const text = withMessage
      ? `Olá! Seu acesso à comunidade foi liberado. Entre pelo link abaixo para criar sua conta:\n${link}\n\nCódigo de convite: ${invite.code}`
      : link;

    await navigator.clipboard.writeText(text);
    setCopiedId(invite.id);
    toast.success(withMessage ? "Mensagem para WhatsApp copiada!" : "Link de convite copiado!");
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getStatusBadge = (invite: InviteRow) => {
    if (!invite.is_active) return <Badge variant="secondary">Desativado</Badge>;
    if (invite.expires_at && new Date(invite.expires_at) <= new Date()) {
      return <Badge variant="outline">Expirado</Badge>;
    }
    if (invite.uses_count >= invite.max_uses) {
      return <Badge variant="outline">Esgotado</Badge>;
    }
    return <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white">Disponível</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Ticket className="w-5 h-5 text-primary" />
            Convites de Acesso
          </h2>
          <p className="text-sm text-muted-foreground">
            Controle quem pode criar conta gerando links exclusivos (ideal após confirmação de Pix).
          </p>
        </div>

        <div className="flex items-center gap-3 rounded-lg border border-border bg-card px-4 py-2.5">
          <div className="text-right">
            <p className="text-sm font-medium text-foreground">Exigir convite no cadastro</p>
            <p className="text-xs text-muted-foreground">
              {inviteOnly ? "Apenas convidados criam conta" : "Cadastro público aberto"}
            </p>
          </div>
          <Switch checked={inviteOnly} disabled={savingToggle} onCheckedChange={handleToggleInviteOnly} />
        </div>
      </div>

      {/* Create invite form */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Plus className="w-4 h-4 text-primary" />
            Gerar Novo Convite
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateInvite} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="invite-note">Identificação / Observação</Label>
              <Input
                id="invite-note"
                placeholder="Ex.: Maria Silva - Pix confirmado"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={120}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invite-uses">Limite de usos</Label>
              <Input
                id="invite-uses"
                type="number"
                min={1}
                max={1000}
                value={maxUses}
                onChange={(e) => setMaxUses(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invite-days">Expira em (dias, opc.)</Label>
              <div className="flex gap-2">
                <Input
                  id="invite-days"
                  type="number"
                  min={1}
                  max={365}
                  placeholder="Sem limite"
                  value={expiresDays}
                  onChange={(e) => setExpiresDays(e.target.value)}
                />
                <Button type="submit" disabled={creating} className="shrink-0 gap-1.5">
                  <Link2 className="w-4 h-4" />
                  Gerar
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Invites table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Convites Gerados ({invites.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Código</TableHead>
                <TableHead>Observação</TableHead>
                <TableHead>Usos</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invites.length > 0 ? (
                invites.map((invite) => (
                  <TableRow key={invite.id}>
                    <TableCell className="font-mono font-semibold text-xs">{invite.code}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {invite.note || "Sem observação"}
                    </TableCell>
                    <TableCell className="text-sm">
                      {invite.uses_count} / {invite.max_uses}
                    </TableCell>
                    <TableCell>{getStatusBadge(invite)}</TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => copyInviteLink(invite, false)}
                          title="Copiar link de convite"
                          className="h-8 gap-1 text-xs"
                        >
                          {copiedId === invite.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          Link
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => copyInviteLink(invite, true)}
                          title="Copiar mensagem pronta para WhatsApp"
                          className="h-8 gap-1 text-xs"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          Zap
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleToggleActive(invite)}
                          title={invite.is_active ? "Desativar" : "Reativar"}
                          className="h-8 w-8"
                        >
                          <Power className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(invite.id)}
                          title="Excluir"
                          className="h-8 w-8 text-destructive hover:text-destructive"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-sm text-muted-foreground py-6">
                    {loading ? "Carregando convites..." : "Nenhum convite gerado ainda."}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminInvites;
