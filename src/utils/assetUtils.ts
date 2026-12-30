export interface MolangContext {
  animTime: number;
  lifeTime: number;
  distanceMoved: number;
  groundSpeed: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface BoneTransform {
  rotation: Vec3;
  position: Vec3;
  scale: Vec3;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// Safe recursive-descent Molang evaluator (no eval / new Function)
export function evaluateMolangExpr(input: string | number, ctx: MolangContext): number {
  if (typeof input === 'number') {
    return Number.isFinite(input) ? input : 0;
  }
  const raw = String(input).trim();
  if (!raw) return 0;

  const numDirect = Number(raw);
  if (Number.isFinite(numDirect)) return numDirect;

  const tokens = tokenizeMolang(raw);
  if (tokens.length === 0) return 0;

  let pos = 0;
  const peek = () => tokens[pos] ?? '';
  const consume = () => tokens[pos++] ?? '';

  function parseTernary(): number {
    const cond = parseAddSub();
    if (peek() === '?') {
      consume();
      const whenTrue = parseTernary();
      if (peek() === ':') consume();
      const whenFalse = parseTernary();
      return cond !== 0 ? whenTrue : whenFalse;
    }
    return cond;
  }

  function parseAddSub(): number {
    let left = parseMulDiv();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseMulDiv();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseMulDiv(): number {
    let left = parseUnary();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const right = parseUnary();
      if (op === '*') left *= right;
      else left = right === 0 ? 0 : left / right;
    }
    return left;
  }

  function parseUnary(): number {
    if (peek() === '-') {
      consume();
      return -parseUnary();
    }
    if (peek() === '+') {
      consume();
      return parseUnary();
    }
    return parsePrimary();
  }

  function parseArgs(): number[] {
    const args: number[] = [];
    if (peek() !== '(') return args;
    consume();
    if (peek() === ')') {
      consume();
      return args;
    }
    while (pos < tokens.length) {
      args.push(parseTernary());
      if (peek() === ',') {
        consume();
      } else {
        break;
      }
    }
    if (peek() === ')') consume();
    return args;
  }

  function parsePrimary(): number {
    const tok = peek();
    if (!tok) return 0;

    if (tok === '(') {
      consume();
      const val = parseTernary();
      if (peek() === ')') consume();
      return val;
    }

    if (/^[0-9]*\.?[0-9]+$/.test(tok)) {
      consume();
      return parseFloat(tok);
    }

    // Identifier / function call
    if (/^[a-zA-Z_][a-zA-Z0-9_.]*$/.test(tok)) {
      consume();
      const lower = tok.toLowerCase();
      if (peek() === '(') {
        const args = parseArgs();
        const a0 = args[0] ?? 0;
        const a1 = args[1] ?? 0;
        const a2 = args[2] ?? 0;
        // Bedrock Molang math.sin / math.cos use DEGREES!
        switch (lower) {
          case 'math.sin':
            return Math.sin((a0 * Math.PI) / 180);
          case 'math.cos':
            return Math.cos((a0 * Math.PI) / 180);
          case 'math.abs':
            return Math.abs(a0);
          case 'math.clamp':
            return Math.max(a1, Math.min(a2, a0));
          case 'math.min':
            return Math.min(a0, a1);
          case 'math.max':
            return Math.max(a0, a1);
          case 'math.sqrt':
            return Math.sqrt(Math.max(0, a0));
          case 'math.pow':
            return Math.pow(a0, a1);
          case 'math.floor':
            return Math.floor(a0);
          case 'math.ceil':
            return Math.ceil(a0);
          case 'math.round':
            return Math.round(a0);
          case 'math.mod':
            return a1 === 0 ? 0 : a0 % a1;
          default:
            return a0;
        }
      }

      switch (lower) {
        case 'math.pi':
          return Math.PI;
        case 'q.anim_time':
        case 'query.anim_time':
          return ctx.animTime;
        case 'q.life_time':
        case 'query.life_time':
          return ctx.lifeTime;
        case 'q.modified_distance_moved':
        case 'query.modified_distance_moved':
          return ctx.distanceMoved;
        case 'q.modified_move_speed':
        case 'query.modified_move_speed':
        case 'q.ground_speed':
        case 'query.ground_speed':
          return ctx.groundSpeed;
        case 'q.is_sprinting':
        case 'query.is_sprinting':
        case 'q.is_sneaking':
        case 'query.is_sneaking':
          return 1;
        default:
          return 0;
      }
    }

    consume();
    return 0;
  }

  const result = parseTernary();
  return Number.isFinite(result) ? result : 0;
}

function tokenizeMolang(expr: string): string[] {
  const tokens: string[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if ('+-*/(),?:'.includes(ch)) {
      tokens.push(ch);
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < expr.length && /[0-9.]/.test(expr[j])) j++;
      tokens.push(expr.slice(i, j));
      i = j;
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let j = i;
      while (j < expr.length && /[a-zA-Z0-9_.]/.test(expr[j])) j++;
      tokens.push(expr.slice(i, j));
      i = j;
      continue;
    }
    i++;
  }
  return tokens;
}

function evalVec3(arr: unknown, fallback: Vec3, ctx: MolangContext): Vec3 {
  if (Array.isArray(arr) && arr.length >= 3) {
    return {
      x: evaluateMolangExpr(arr[0] as string | number, ctx),
      y: evaluateMolangExpr(arr[1] as string | number, ctx),
      z: evaluateMolangExpr(arr[2] as string | number, ctx),
    };
  }
  if (typeof arr === 'number' || typeof arr === 'string') {
    const v = evaluateMolangExpr(arr, ctx);
    return { x: v, y: v, z: v };
  }
  return { ...fallback };
}

function sampleChannel(channel: unknown, time: number, fallback: Vec3, ctx: MolangContext): Vec3 {
  if (channel === undefined || channel === null) return { ...fallback };
  if (Array.isArray(channel) || typeof channel === 'number' || typeof channel === 'string') {
    return evalVec3(channel, fallback, ctx);
  }
  if (typeof channel !== 'object') return { ...fallback };

  const record = channel as Record<string, unknown>;
  const entries = Object.entries(record)
    .map(([k, v]) => ({ t: parseFloat(k), v }))
    .filter((item) => Number.isFinite(item.t))
    .sort((a, b) => a.t - b.t);

  if (entries.length === 0) return { ...fallback };

  const extractVal = (raw: unknown): Vec3 => {
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const kf = raw as Record<string, unknown>;
      return evalVec3(kf.post ?? kf.pre ?? fallback, fallback, ctx);
    }
    return evalVec3(raw, fallback, ctx);
  };

  if (time <= entries[0].t) return extractVal(entries[0].v);
  if (time >= entries[entries.length - 1].t) return extractVal(entries[entries.length - 1].v);

  for (let i = 0; i < entries.length - 1; i++) {
    const a = entries[i];
    const b = entries[i + 1];
    if (time >= a.t && time <= b.t) {
      const span = b.t - a.t;
      const alpha = span > 0 ? (time - a.t) / span : 0;
      const va = extractVal(a.v);
      const vb = extractVal(b.v);
      return {
        x: va.x + (vb.x - va.x) * alpha,
        y: va.y + (vb.y - va.y) * alpha,
        z: va.z + (vb.z - va.z) * alpha,
      };
    }
  }
  return extractVal(entries[entries.length - 1].v);
}

export type CompiledMolangFn = (ctx: MolangContext) => number;

type CompiledVec3Fn = [CompiledMolangFn, CompiledMolangFn, CompiledMolangFn];

interface CompiledKeyframe {
  t: number;
  fn: CompiledVec3Fn;
}

interface CompiledChannel {
  isStatic: boolean;
  staticX: number;
  staticY: number;
  staticZ: number;
  directFn: CompiledVec3Fn | null;
  keyframes: CompiledKeyframe[] | null;
}

export interface CompiledBone {
  rotation: CompiledChannel | null;
  position: CompiledChannel | null;
  scale: CompiledChannel | null;
}

export type CompiledAnimationBones = Map<string, CompiledBone>;

const CONST_ZERO: CompiledMolangFn = () => 0;
const CONST_ONE: CompiledMolangFn = () => 1;

/**
 * Compiles a Molang expression ONCE into a fast closure (zero regex/tokenization/allocations per frame!).
 */
export function compileMolangExpr(input: string | number): CompiledMolangFn {
  if (typeof input === 'number') {
    const v = Number.isFinite(input) ? input : 0;
    return () => v;
  }
  const raw = String(input).trim();
  if (!raw) return CONST_ZERO;

  const numDirect = Number(raw);
  if (Number.isFinite(numDirect)) {
    return () => numDirect;
  }

  const tokens = tokenizeMolang(raw);
  if (tokens.length === 0) return CONST_ZERO;

  let pos = 0;
  const peek = () => tokens[pos] ?? '';
  const consume = () => tokens[pos++] ?? '';
  const DEG = Math.PI / 180;

  function parseTernary(): CompiledMolangFn {
    const cond = parseAddSub();
    if (peek() === '?') {
      consume();
      const whenTrue = parseTernary();
      if (peek() === ':') consume();
      const whenFalse = parseTernary();
      return (ctx) => (cond(ctx) !== 0 ? whenTrue(ctx) : whenFalse(ctx));
    }
    return cond;
  }

  function parseAddSub(): CompiledMolangFn {
    let left = parseMulDiv();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseMulDiv();
      const prev = left;
      left = op === '+' ? (ctx) => prev(ctx) + right(ctx) : (ctx) => prev(ctx) - right(ctx);
    }
    return left;
  }

  function parseMulDiv(): CompiledMolangFn {
    let left = parseUnary();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const right = parseUnary();
      const prev = left;
      left =
        op === '*'
          ? (ctx) => prev(ctx) * right(ctx)
          : (ctx) => {
              const r = right(ctx);
              return r === 0 ? 0 : prev(ctx) / r;
            };
    }
    return left;
  }

  function parseUnary(): CompiledMolangFn {
    if (peek() === '-') {
      consume();
      const inner = parseUnary();
      return (ctx) => -inner(ctx);
    }
    if (peek() === '+') {
      consume();
      return parseUnary();
    }
    return parsePrimary();
  }

  function parseArgs(): CompiledMolangFn[] {
    const args: CompiledMolangFn[] = [];
    if (peek() !== '(') return args;
    consume();
    if (peek() === ')') {
      consume();
      return args;
    }
    while (pos < tokens.length) {
      args.push(parseTernary());
      if (peek() === ',') consume();
      else break;
    }
    if (peek() === ')') consume();
    return args;
  }

  function parsePrimary(): CompiledMolangFn {
    const tok = peek();
    if (!tok) return CONST_ZERO;

    if (tok === '(') {
      consume();
      const inner = parseTernary();
      if (peek() === ')') consume();
      return inner;
    }

    if (/^[0-9]*\.?[0-9]+$/.test(tok)) {
      consume();
      const val = parseFloat(tok);
      return () => val;
    }

    if (/^[a-zA-Z_][a-zA-Z0-9_.]*$/.test(tok)) {
      consume();
      const lower = tok.toLowerCase();
      if (peek() === '(') {
        const args = parseArgs();
        const f0 = args[0] ?? CONST_ZERO;
        const f1 = args[1] ?? CONST_ZERO;
        const f2 = args[2] ?? CONST_ZERO;
        switch (lower) {
          case 'math.sin':
            return (ctx) => Math.sin(f0(ctx) * DEG);
          case 'math.cos':
            return (ctx) => Math.cos(f0(ctx) * DEG);
          case 'math.abs':
            return (ctx) => Math.abs(f0(ctx));
          case 'math.clamp':
            return (ctx) => Math.max(f1(ctx), Math.min(f2(ctx), f0(ctx)));
          case 'math.min':
            return (ctx) => Math.min(f0(ctx), f1(ctx));
          case 'math.max':
            return (ctx) => Math.max(f0(ctx), f1(ctx));
          case 'math.sqrt':
            return (ctx) => Math.sqrt(Math.max(0, f0(ctx)));
          case 'math.pow':
            return (ctx) => Math.pow(f0(ctx), f1(ctx));
          case 'math.floor':
            return (ctx) => Math.floor(f0(ctx));
          case 'math.ceil':
            return (ctx) => Math.ceil(f0(ctx));
          case 'math.round':
            return (ctx) => Math.round(f0(ctx));
          case 'math.mod':
            return (ctx) => {
              const b = f1(ctx);
              return b === 0 ? 0 : f0(ctx) % b;
            };
          default:
            return f0;
        }
      }
      switch (lower) {
        case 'math.pi':
          return () => Math.PI;
        case 'q.anim_time':
        case 'query.anim_time':
          return (ctx) => ctx.animTime;
        case 'q.life_time':
        case 'query.life_time':
          return (ctx) => ctx.lifeTime;
        case 'q.modified_distance_moved':
        case 'query.modified_distance_moved':
          return (ctx) => ctx.distanceMoved;
        case 'q.modified_move_speed':
        case 'query.modified_move_speed':
        case 'q.ground_speed':
        case 'query.ground_speed':
          return (ctx) => ctx.groundSpeed;
        case 'q.is_sprinting':
        case 'query.is_sprinting':
        case 'q.is_sneaking':
        case 'query.is_sneaking':
          return CONST_ONE;
        default:
          return CONST_ZERO;
      }
    }

    consume();
    return CONST_ZERO;
  }

  const compiled = parseTernary();
  return (ctx) => {
    const val = compiled(ctx);
    return Number.isFinite(val) ? val : 0;
  };
}

function isStaticNumberOrNumericString(v: unknown): boolean {
  if (typeof v === 'number') return Number.isFinite(v);
  if (typeof v === 'string') {
    const s = v.trim();
    return s !== '' && Number.isFinite(Number(s));
  }
  return false;
}

function compileVec3(arr: unknown, fallback: number): CompiledVec3Fn {
  if (Array.isArray(arr) && arr.length >= 3) {
    return [
      compileMolangExpr(arr[0] as string | number),
      compileMolangExpr(arr[1] as string | number),
      compileMolangExpr(arr[2] as string | number),
    ];
  }
  if (typeof arr === 'number' || typeof arr === 'string') {
    const f = compileMolangExpr(arr);
    return [f, f, f];
  }
  const c: CompiledMolangFn = () => fallback;
  return [c, c, c];
}

function compileChannel(channel: unknown, fallback: number): CompiledChannel | null {
  if (channel === undefined || channel === null) return null;
  if (Array.isArray(channel)) {
    if (
      channel.length >= 3 &&
      isStaticNumberOrNumericString(channel[0]) &&
      isStaticNumberOrNumericString(channel[1]) &&
      isStaticNumberOrNumericString(channel[2])
    ) {
      return {
        isStatic: true,
        staticX: Number(channel[0]),
        staticY: Number(channel[1]),
        staticZ: Number(channel[2]),
        directFn: null,
        keyframes: null,
      };
    }
    return {
      isStatic: false,
      staticX: fallback,
      staticY: fallback,
      staticZ: fallback,
      directFn: compileVec3(channel, fallback),
      keyframes: null,
    };
  }
  if (typeof channel === 'number' || typeof channel === 'string') {
    if (isStaticNumberOrNumericString(channel)) {
      const n = Number(channel);
      return {
        isStatic: true,
        staticX: n,
        staticY: n,
        staticZ: n,
        directFn: null,
        keyframes: null,
      };
    }
    return {
      isStatic: false,
      staticX: fallback,
      staticY: fallback,
      staticZ: fallback,
      directFn: compileVec3(channel, fallback),
      keyframes: null,
    };
  }
  if (typeof channel !== 'object') return null;

  const record = channel as Record<string, unknown>;
  const kfs: CompiledKeyframe[] = [];
  for (const k of Object.keys(record)) {
    const t = parseFloat(k);
    if (!Number.isFinite(t)) continue;
    const raw = record[k];
    const target =
      raw && typeof raw === 'object' && !Array.isArray(raw)
        ? ((raw as Record<string, unknown>).post ?? (raw as Record<string, unknown>).pre ?? fallback)
        : raw;
    kfs.push({ t, fn: compileVec3(target, fallback) });
  }
  if (kfs.length === 0) return null;
  kfs.sort((a, b) => a.t - b.t);
  return {
    isStatic: false,
    staticX: fallback,
    staticY: fallback,
    staticZ: fallback,
    directFn: null,
    keyframes: kfs,
  };
}

/**
 * Compiles an entire animation's bones map once so per-frame updates allocate ZERO objects.
 */
export function compileAnimationBones(
  animationBones?: Record<string, unknown> | null
): CompiledAnimationBones | null {
  if (!animationBones || typeof animationBones !== 'object') return null;
  const map: CompiledAnimationBones = new Map();
  for (const bName of Object.keys(animationBones)) {
    const boneData = animationBones[bName];
    if (!boneData || typeof boneData !== 'object') continue;
    const obj = boneData as Record<string, unknown>;
    const keys = Object.keys(obj);
    const isDirectKeyframes = keys.length > 0 && keys.every((k) => Number.isFinite(parseFloat(k)));
    if (isDirectKeyframes) {
      map.set(bName, {
        rotation: compileChannel(obj, 0),
        position: null,
        scale: null,
      });
    } else {
      map.set(bName, {
        rotation: compileChannel(obj.rotation, 0),
        position: compileChannel(obj.position, 0),
        scale: compileChannel(obj.scale, 1),
      });
    }
  }
  return map;
}

function evalCompiledChannelInto(
  ch: CompiledChannel | null,
  time: number,
  ctx: MolangContext,
  fallback: number,
  out: Vec3
): void {
  if (!ch) {
    out.x = fallback;
    out.y = fallback;
    out.z = fallback;
    return;
  }
  if (ch.isStatic) {
    out.x = ch.staticX;
    out.y = ch.staticY;
    out.z = ch.staticZ;
    return;
  }
  if (ch.directFn) {
    out.x = ch.directFn[0](ctx);
    out.y = ch.directFn[1](ctx);
    out.z = ch.directFn[2](ctx);
    return;
  }
  const kfs = ch.keyframes!;
  if (time <= kfs[0].t) {
    const fn = kfs[0].fn;
    out.x = fn[0](ctx);
    out.y = fn[1](ctx);
    out.z = fn[2](ctx);
    return;
  }
  const last = kfs[kfs.length - 1];
  if (time >= last.t) {
    out.x = last.fn[0](ctx);
    out.y = last.fn[1](ctx);
    out.z = last.fn[2](ctx);
    return;
  }
  for (let i = 0; i < kfs.length - 1; i++) {
    const a = kfs[i];
    const b = kfs[i + 1];
    if (time >= a.t && time <= b.t) {
      const span = b.t - a.t;
      const alpha = span > 0 ? (time - a.t) / span : 0;
      const ax = a.fn[0](ctx);
      const ay = a.fn[1](ctx);
      const az = a.fn[2](ctx);
      out.x = ax + (b.fn[0](ctx) - ax) * alpha;
      out.y = ay + (b.fn[1](ctx) - ay) * alpha;
      out.z = az + (b.fn[2](ctx) - az) * alpha;
      return;
    }
  }
  out.x = last.fn[0](ctx);
  out.y = last.fn[1](ctx);
  out.z = last.fn[2](ctx);
}

/**
 * Evaluates a pre-compiled bone directly into a reusable scratch BoneTransform (0 allocations!).
 */
export function applyCompiledBoneTransform(
  compiled: CompiledBone,
  time: number,
  ctx: MolangContext,
  out: BoneTransform
): void {
  evalCompiledChannelInto(compiled.rotation, time, ctx, 0, out.rotation);
  evalCompiledChannelInto(compiled.position, time, ctx, 0, out.position);
  evalCompiledChannelInto(compiled.scale, time, ctx, 1, out.scale);
}

export function sampleBoneTransform(
  boneData: unknown,
  time: number,
  ctx: MolangContext
): BoneTransform {
  const zero: Vec3 = { x: 0, y: 0, z: 0 };
  const one: Vec3 = { x: 1, y: 1, z: 1 };
  if (!boneData || typeof boneData !== 'object') {
    return { rotation: zero, position: zero, scale: one };
  }
  const obj = boneData as Record<string, unknown>;
  // Detect shorthand combat keyframes where keys are numeric timestamps directly on the bone object
  const keys = Object.keys(obj);
  const isDirectKeyframes = keys.length > 0 && keys.every((k) => Number.isFinite(parseFloat(k)));
  if (isDirectKeyframes) {
    return {
      rotation: sampleChannel(obj, time, zero, ctx),
      position: zero,
      scale: one,
    };
  }
  return {
    rotation: sampleChannel(obj.rotation, time, zero, ctx),
    position: sampleChannel(obj.position, time, zero, ctx),
    scale: sampleChannel(obj.scale, time, one, ctx),
  };
}

export interface MarkdownBlock {
  type: 'h1' | 'h2' | 'h3' | 'p' | 'ul';
  text?: string;
  items?: string[];
}

export function parseMarkdownBlocks(md: string): MarkdownBlock[] {
  const lines = md.split(/\r?\n/);
  const blocks: MarkdownBlock[] = [];
  let listItems: string[] = [];

  const flushList = () => {
    if (listItems.length > 0) {
      blocks.push({ type: 'ul', items: [...listItems] });
      listItems = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      continue;
    }
    if (line.startsWith('### ')) {
      flushList();
      blocks.push({ type: 'h3', text: line.slice(4) });
    } else if (line.startsWith('## ')) {
      flushList();
      blocks.push({ type: 'h2', text: line.slice(3) });
    } else if (line.startsWith('# ')) {
      flushList();
      blocks.push({ type: 'h1', text: line.slice(2) });
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      listItems.push(line.slice(2));
    } else {
      flushList();
      blocks.push({ type: 'p', text: line });
    }
  }
  flushList();
  return blocks;
}

export function getTextureCategoryLabel(cat: string): string {
  switch (cat) {
    case 'items':
      return 'Vật phẩm';
    case 'blocks':
      return 'Khối';
    case 'armor':
      return 'Giáp & Trang phục';
    case 'entity':
      return 'Thực thể & Skin';
    default:
      return 'Khác';
  }
}

export function getItemCategoryLabel(cat: string): string {
  switch (cat) {
    case 'weapon':
      return 'Vũ khí';
    case 'armor':
      return 'Giáp & Trang phục';
    case 'akatsuki_ring':
      return 'Nhẫn Akatsuki';
    case 'special':
      return 'Cuộn & Đạo cụ';
    case 'consumable':
      return 'Ẩm thực & Đan dược';
    case 'currency':
      return 'Tiền Ryo';
    default:
      return 'Nguyên liệu';
  }
}

export function getModelCategoryLabel(cat: string): string {
  switch (cat) {
    case 'armor':
      return 'Giáp & Trang phục';
    case 'weapon':
      return 'Vũ khí';
    default:
      return 'Trang bị';
  }
}
