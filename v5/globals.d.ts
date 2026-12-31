/* Declarações do que o app usa e NÃO vem das partes v5/*.ts (todas em TypeScript desde a 0.44.5): o que vem de arquivos
   JavaScript que ficam como estão (shared/exchanges.js, v5/account-guard.js, v5/icons.js, compilador Pine embutido),
   do app de computador/Android e das partes que se publicam em window. As partes são juntadas num só index.html (escopo global). */

/** resposta das chamadas à API da conta (tmAuth.authed) */
interface ApiRes<T = any> { ok: boolean; status: number; data: T }
interface ApiOpt { method?: "GET" | "POST" | "PUT" | "DELETE"; body?: unknown; keepalive?: boolean; cache?: RequestCache }
interface TmAuthApi {
  user: { id: string; email?: string; displayName?: string; avatarUrl?: string; photoURL?: string; picture?: string; avatar?: string } | null;
  authed<T = any>(path: string, opt?: ApiOpt): Promise<ApiRes<T>>;
  dirty(): void;
  [k: string]: any;
}
/** ponte do app Android (MainActivity.JsBridge) */
interface TmAndroidApi { [k: string]: any; readCancel?(key: string): void; pushLocalTest?(title: string, body: string): boolean }
interface Window { tmAuth?: TmAuthApi; TmAndroid?: TmAndroidApi; mgApi?: any; tmPushToken?: any; tmListApply?: (d: unknown) => boolean; tmQuietApply?: (d: unknown) => boolean; tmStateJoin?: (app: unknown, v: number, uid: string) => boolean; tmMerge?: any }
declare const tmAuth: TmAuthApi;
declare const TmAndroid: TmAndroidApi;
declare const mgApi: any;
declare const tmNews: any;

/* estado do app (06.js) e utilidades (00–24) */
declare function ph(name: string): string;
/** 25.ts troca o save() para também sincronizar os alertas da nuvem */
declare function closeSheets(): void;

/* alertas (17.js, 17b.js) */
declare function tmListApply(d: unknown): boolean;

/* usados por 26.ts / 27.ts (0.44.4) */
interface Window { _tmSynthClick?: number }

/* fora das partes .ts */
declare const TM_EX: any;                 /* shared/exchanges.js */
declare const tmMerge: any;               /* v5/merge.js (também testado no node) */
declare const tmAcct: any;                /* v5/account-guard.js (também testado no node) */
declare const tmCom: any;                 /* v5/31.ts */
declare const tmUpd: any;                 /* v5/19.ts (atualização) */
declare const Pineapple: any;           /* compilador Pine embutido (tools/bundle-pineapple.js) */
/* partes que se publicam em window e são chamadas sem o "window." em outras partes */
declare const tmAdmin: any, pnTouchRecent: any, pnSnapshot: any, pnSynErr: any, pnSynOf: any, pnNameMenu: any, pineLibSrc: any;
declare function tmQuietApply(d: unknown): boolean;
/* a migração deixou propriedades livres em window e no DOM (o código era JavaScript: e.target, querySelector e childNodes
   sem conversão). Aperte parte a parte. */
interface Window { [k: string]: any }
interface EventTarget { [k: string]: any }
interface Element { [k: string]: any }
interface ChildNode { [k: string]: any }
interface Event { [k: string]: any }
