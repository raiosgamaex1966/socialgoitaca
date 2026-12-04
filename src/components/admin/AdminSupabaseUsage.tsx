import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  CalendarDays,
  Database,
  FileArchive,
  HardDrive,
  MessageSquare,
  Package,
  RefreshCw,
  Users,
} from "lucide-react";
import { toast } from "sonner";

interface TopTableStat {
  table_name: string;
  total_bytes: number;
  row_estimate: number;
}

interface SupabaseUsageStats {
  db_size_bytes: number;
  storage_bytes: number;
  storage_files: number;
  auth_users: number;
  profiles_count: number;
  posts_count: number;
  messages_count: number;
  groups_count: number;
  events_count: number;
  listings_count: number;
  top_tables: TopTableStat[];
  checked_at: string;
}

type PlanTier = "free" | "pro";

const PLAN_LIMITS: Record<
  PlanTier,
  { label: string; dbBytes: number; storageBytes: number; mauUsers: number }
> = {
  free: {
    label: "Plano Free",
    dbBytes: 500 * 1024 * 1024, // 500 MB
    storageBytes: 1024 * 1024 * 1024, // 1 GB
    mauUsers: 50_000,
  },
  pro: {
    label: "Plano Pro",
    dbBytes: 8 * 1024 * 1024 * 1024, // 8 GB
    storageBytes: 100 * 1024 * 1024 * 1024, // 100 GB
    mauUsers: 100_000,
  },
};

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value.toFixed(idx === 0 ? 0 : 2)} ${units[idx]}`;
}

function getUsageStatus(percent: number): { label: string; variant: "secondary" | "outline" | "destructive" } {
  if (percent >= 90) return { label: "Crítico", variant: "destructive" };
  if (percent >= 70) return { label: "Atenção", variant: "outline" };
  return { label: "Saudável", variant: "secondary" };
}

const AdminSupabaseUsage = () => {
  const [stats, setStats] = useState<SupabaseUsageStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [plan, setPlan] = useState<PlanTier>("free");

  const fetchUsage = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await (supabase as unknown as {
        rpc: (fn: string) => Promise<{ data: SupabaseUsageStats | null; error: { message: string } | null }>;
      }).rpc("get_supabase_usage_stats");

      if (error) {
        toast.error(error.message || "Falha ao consultar uso do Supabase");
        return;
      }
      if (data) setStats(data);
    } catch {
      toast.error("Erro ao carregar métricas do Supabase");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsage();
  }, [fetchUsage]);

  const limits = PLAN_LIMITS[plan];
  const dbPercent = stats ? Math.min((stats.db_size_bytes / limits.dbBytes) * 100, 100) : 0;
  const storagePercent = stats ? Math.min((stats.storage_bytes / limits.storageBytes) * 100, 100) : 0;
  const usersPercent = stats ? Math.min((stats.auth_users / limits.mauUsers) * 100, 100) : 0;

  const dbStatus = getUsageStatus(dbPercent);
  const storageStatus = getUsageStatus(storagePercent);
  const usersStatus = getUsageStatus(usersPercent);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Database className="w-5 h-5 text-primary" />
            Uso do Supabase & Limites
          </h2>
          <p className="text-sm text-muted-foreground">
            Monitoramento em tempo real de banco de dados, armazenamento e crescimento da comunidade.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-border bg-card p-0.5">
            <Button
              type="button"
              size="sm"
              variant={plan === "free" ? "default" : "ghost"}
              onClick={() => setPlan("free")}
              className="h-7 px-2.5 text-xs"
            >
              Free (500 MB / 1 GB)
            </Button>
            <Button
              type="button"
              size="sm"
              variant={plan === "pro" ? "default" : "ghost"}
              onClick={() => setPlan("pro")}
              className="h-7 px-2.5 text-xs"
            >
              Pro (8 GB / 100 GB)
            </Button>
          </div>

          <Button variant="outline" size="sm" onClick={fetchUsage} disabled={loading} className="gap-1.5">
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            Atualizar
          </Button>
        </div>
      </div>

      {/* Main Quota Bars */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Database className="w-4 h-4 text-primary" />
                Banco de Dados (PostgreSQL)
              </CardTitle>
              <Badge variant={dbStatus.variant}>{dbStatus.label}</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-bold text-foreground">
                {stats ? formatBytes(stats.db_size_bytes) : "—"}
              </span>
              <span className="text-xs text-muted-foreground">de {formatBytes(limits.dbBytes)}</span>
            </div>
            <Progress value={dbPercent} className="h-2" />
            <p className="text-xs text-muted-foreground">{dbPercent.toFixed(1)}% utilizado ({limits.label})</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-primary" />
                Storage (Mídias & Arquivos)
              </CardTitle>
              <Badge variant={storageStatus.variant}>{storageStatus.label}</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-bold text-foreground">
                {stats ? formatBytes(stats.storage_bytes) : "—"}
              </span>
              <span className="text-xs text-muted-foreground">de {formatBytes(limits.storageBytes)}</span>
            </div>
            <Progress value={storagePercent} className="h-2" />
            <p className="text-xs text-muted-foreground">
              {storagePercent.toFixed(1)}% utilizado · {stats?.storage_files ?? 0} arquivo(s)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Users className="w-4 h-4 text-primary" />
                Usuários Registrados (Auth)
              </CardTitle>
              <Badge variant={usersStatus.variant}>{usersStatus.label}</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-bold text-foreground">
                {stats ? stats.auth_users.toLocaleString("pt-BR") : "—"}
              </span>
              <span className="text-xs text-muted-foreground">
                ref. {limits.mauUsers.toLocaleString("pt-BR")} MAU
              </span>
            </div>
            <Progress value={usersPercent} className="h-2" />
            <p className="text-xs text-muted-foreground">
              {stats?.profiles_count ?? 0} perfil(s) públicos ativos
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Entity Volume Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <Card>
          <CardContent className="pt-4 pb-3 flex items-center gap-3">
            <MessageSquare className="w-5 h-5 text-primary shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Publicações</p>
              <p className="text-lg font-bold text-foreground">{stats?.posts_count ?? 0}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 flex items-center gap-3">
            <MessageSquare className="w-5 h-5 text-primary shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Mensagens</p>
              <p className="text-lg font-bold text-foreground">{stats?.messages_count ?? 0}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 flex items-center gap-3">
            <Users className="w-5 h-5 text-primary shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Grupos</p>
              <p className="text-lg font-bold text-foreground">{stats?.groups_count ?? 0}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 flex items-center gap-3">
            <CalendarDays className="w-5 h-5 text-primary shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Eventos</p>
              <p className="text-lg font-bold text-foreground">{stats?.events_count ?? 0}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 flex items-center gap-3">
            <Package className="w-5 h-5 text-primary shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground">Anúncios</p>
              <p className="text-lg font-bold text-foreground">{stats?.listings_count ?? 0}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Top Tables */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <FileArchive className="w-4 h-4 text-primary" />
            Maiores Tabelas do Banco
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tabela</TableHead>
                <TableHead className="text-right">Registros (est.)</TableHead>
                <TableHead className="text-right">Tamanho Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stats?.top_tables?.length ? (
                stats.top_tables.map((row) => (
                  <TableRow key={row.table_name}>
                    <TableCell className="font-mono text-xs">{row.table_name}</TableCell>
                    <TableCell className="text-right text-sm">
                      {Number(row.row_estimate).toLocaleString("pt-BR")}
                    </TableCell>
                    <TableCell className="text-right text-sm font-medium">
                      {formatBytes(Number(row.total_bytes))}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={3} className="text-center text-sm text-muted-foreground py-6">
                    {loading ? "Carregando estatísticas..." : "Nenhum dado disponível."}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          {stats?.checked_at && (
            <p className="text-[11px] text-muted-foreground mt-3">
              Última verificação: {new Date(stats.checked_at).toLocaleString("pt-BR")} · Métricas de banda (egress) e
              Edge Functions continuam disponíveis no painel oficial do Supabase.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminSupabaseUsage;
