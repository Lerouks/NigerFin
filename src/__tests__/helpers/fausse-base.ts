/**
 * Une fausse base Supabase en mémoire, pour les essais de la newsletter : les
 * filtres, les écritures et les limites dont src/lib/newsletter se sert, avec
 * le même comportement que l'API de Supabase (1 000 lignes au plus par
 * lecture, sans le dire ; une erreur rendue, jamais levée).
 */
export type Ligne = Record<string, unknown>;
type Erreur = { code: string; message: string };
type Operation = 'select' | 'update' | 'insert' | 'delete' | 'rpc';

export class FausseBase {
  tables: Record<string, Ligne[]> = {};
  /** Colonnes uniques, par table : une valeur déjà là est refusée (23505). */
  uniques: Record<string, string[]> = {};
  /** Rend une erreur pour faire échouer une demande. */
  panne: (table: string, operation: Operation, valeurs: Ligne) => Erreur | null | void = () => null;
  private compteur = 0;

  from = (table: string) => new Requete(this, table);

  rpc = async (nom: string, args: Ligne) => {
    const erreur = this.panne(nom, 'rpc', args);
    if (erreur) return { data: null, error: erreur };
    if (nom === 'ranger_avis_newsletter') {
      // Comme la fonction de 00047 : l'avis et le compteur de son numéro, d'un seul geste.
      const evenements = this.lignes('newsletter_events');
      if (args.p_avis_id != null && evenements.some((e) => e.avis_id === args.p_avis_id)) return { data: 'doublon', error: null };
      evenements.push({
        id: this.nouvelId(), issue_id: args.p_issue_id, subscriber_id: args.p_subscriber_id,
        event_type: args.p_event_type, avis_id: args.p_avis_id, meta: args.p_meta ?? {},
      });
      const champ = ({ delivered: 'delivered_count', opened: 'opened_count', clicked: 'clicked_count', bounced: 'bounced_count' } as Record<string, string>)[String(args.p_event_type)];
      const ligne = this.lignes('newsletter_issues').find((l) => l.id === args.p_issue_id);
      if (champ && ligne) ligne[champ] = Number(ligne[champ] ?? 0) + 1;
      return { data: 'enregistre', error: null };
    }
    return { data: null, error: null };
  };

  lignes(table: string): Ligne[] {
    return (this.tables[table] ??= []);
  }

  nouvelId(): string {
    return `00000000-0000-4000-9000-${String(++this.compteur).padStart(12, '0')}`;
  }
}

class Requete implements PromiseLike<{ data: unknown; error: Erreur | null }> {
  private filtres: ((l: Ligne) => boolean)[] = [];
  private operation: Operation = 'select';
  private valeurs: Ligne = {};
  private tri: string | null = null;
  private limite = 1000;
  private rendLesLignes = false;

  constructor(private base: FausseBase, private table: string) {}

  private filtrer(f: (l: Ligne) => boolean): this {
    this.filtres.push(f);
    return this;
  }
  select(_colonnes?: string): this { this.rendLesLignes = true; return this; }
  update(v: Ligne): this { this.operation = 'update'; this.valeurs = v; return this; }
  insert(v: Ligne): this { this.operation = 'insert'; this.valeurs = v; return this; }
  delete(): this { this.operation = 'delete'; return this; }
  eq(c: string, v: unknown): this { return this.filtrer((l) => l[c] === v); }
  neq(c: string, v: unknown): this { return this.filtrer((l) => l[c] !== v && l[c] != null); }
  in(c: string, v: unknown[]): this { return this.filtrer((l) => v.includes(l[c])); }
  is(c: string, v: null): this { return this.filtrer((l) => (l[c] ?? null) === v); }
  gt(c: string, v: string): this { return this.filtrer((l) => l[c] != null && String(l[c]) > v); }
  lt(c: string, v: string): this { return this.filtrer((l) => l[c] != null && String(l[c]) < v); }
  lte(c: string, v: string): this { return this.filtrer((l) => l[c] != null && String(l[c]) <= v); }
  /** Seulement la forme « a.eq.x,b.eq.y ». */
  or(expression: string): this {
    const choix = expression.split(',').map((e) => {
      const lu = /^(\w+)\.eq\.([\w-]+)$/.exec(e);
      if (!lu) throw new Error(`filtre non prévu : ${expression}`);
      return [lu[1]!, lu[2]!] as const;
    });
    return this.filtrer((l) => choix.some(([c, v]) => l[c] === v));
  }
  order(c: string): this { this.tri = c; return this; }
  limit(n: number): this { this.limite = Math.min(n, 1000); return this; }

  private async executer(): Promise<{ data: Ligne[] | null; error: Erreur | null }> {
    const erreur = this.base.panne(this.table, this.operation, this.valeurs);
    if (erreur) return { data: null, error: erreur };
    const toutes = this.base.lignes(this.table);
    if (this.operation === 'insert') {
      for (const c of this.base.uniques[this.table] ?? []) {
        if (this.valeurs[c] != null && toutes.some((l) => l[c] === this.valeurs[c])) {
          return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint' } };
        }
      }
      const ligne = { id: this.base.nouvelId(), ...this.valeurs };
      toutes.push(ligne);
      return { data: [ligne], error: null };
    }
    let lues = toutes.filter((l) => this.filtres.every((f) => f(l)));
    if (this.operation === 'update') for (const l of lues) Object.assign(l, this.valeurs);
    if (this.operation === 'delete') this.base.tables[this.table] = toutes.filter((l) => !lues.includes(l));
    if (this.tri) lues = [...lues].sort((a, b) => (String(a[this.tri!]) < String(b[this.tri!]) ? -1 : 1));
    return { data: lues.slice(0, this.limite).map((l) => ({ ...l })), error: null };
  }

  async maybeSingle(): Promise<{ data: Ligne | null; error: Erreur | null }> {
    const { data, error } = await this.executer();
    if (!error && (data?.length ?? 0) > 1) return { data: null, error: { code: 'PGRST116', message: 'multiple rows returned' } };
    return { data: data?.[0] ?? null, error };
  }
  async single(): Promise<{ data: Ligne | null; error: Erreur | null }> {
    const r = await this.maybeSingle();
    return r.error || r.data ? r : { data: null, error: { code: 'PGRST116', message: 'no rows returned' } };
  }
  then<A, B>(
    ok?: ((v: { data: unknown; error: Erreur | null }) => A | PromiseLike<A>) | null,
    ko?: ((e: unknown) => B | PromiseLike<B>) | null,
  ): PromiseLike<A | B> {
    return this.executer()
      .then((r) => ({ data: this.operation === 'select' || this.rendLesLignes ? r.data : null, error: r.error }))
      .then(ok, ko);
  }
}
