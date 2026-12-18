/** Álgebra linear mínima para o Método da Rigidez Direta. */

export type Matrix = number[][];

export function zeros(n: number, m = n): Matrix {
  return Array.from({ length: n }, () => new Array<number>(m).fill(0));
}

export function matVec(A: Matrix, x: number[]): number[] {
  return A.map((row) => row.reduce((s, a, k) => s + a * x[k], 0));
}

export function transpose(A: Matrix): Matrix {
  return A[0].map((_, j) => A.map((row) => row[j]));
}

export function matMul(A: Matrix, B: Matrix): Matrix {
  const n = A.length, m = B[0].length, p = B.length;
  const C = zeros(n, m);
  for (let i = 0; i < n; i++)
    for (let k = 0; k < p; k++) {
      const a = A[i][k];
      if (a === 0) continue;
      for (let j = 0; j < m; j++) C[i][j] += a * B[k][j];
    }
  return C;
}

export class SingularMatrixError extends Error {
  readonly pivotIndex: number;
  constructor(pivotIndex: number) {
    super('Matriz de rigidez singular');
    this.pivotIndex = pivotIndex;
  }
}

/**
 * Resolve A·x = b por eliminação de Gauss com pivotamento parcial.
 * Lança SingularMatrixError quando o pivô é desprezível (mecanismo).
 */
export function solve(Ain: Matrix, bin: number[]): number[] {
  const n = bin.length;
  const A = Ain.map((r) => r.slice());
  const b = bin.slice();
  let scale = 0;
  for (let i = 0; i < n; i++) scale = Math.max(scale, Math.abs(A[i][i]));
  const tol = Math.max(scale, 1) * 1e-13;

  for (let k = 0; k < n; k++) {
    let p = k;
    let max = Math.abs(A[k][k]);
    for (let i = k + 1; i < n; i++) {
      const v = Math.abs(A[i][k]);
      if (v > max) { max = v; p = i; }
    }
    if (max < tol) throw new SingularMatrixError(k);
    if (p !== k) {
      [A[k], A[p]] = [A[p], A[k]];
      [b[k], b[p]] = [b[p], b[k]];
    }
    const Akk = A[k][k];
    for (let i = k + 1; i < n; i++) {
      const f = A[i][k] / Akk;
      if (f === 0) continue;
      const Ai = A[i], Ak = A[k];
      for (let j = k; j < n; j++) Ai[j] -= f * Ak[j];
      b[i] -= f * b[k];
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i];
    for (let j = i + 1; j < n; j++) s -= A[i][j] * x[j];
    x[i] = s / A[i][i];
  }
  return x;
}

/** Inversa de matriz pequena (usada na condensação estática). */
export function invert(A: Matrix): Matrix {
  const n = A.length;
  const inv = zeros(n);
  for (let c = 0; c < n; c++) {
    const e = new Array<number>(n).fill(0);
    e[c] = 1;
    const col = solve(A, e);
    for (let r = 0; r < n; r++) inv[r][c] = col[r];
  }
  return inv;
}

/**
 * Resolve K·x = b para K simétrica positiva definida (matriz de rigidez já com
 * as condições de contorno) por eliminação de Gauss restrita à banda.
 * Custo ≈ n·w², onde w é a semilargura de banda — muito mais rápido que o
 * método denso para pórticos numerados pavimento a pavimento.
 */
export function solveBandedSPD(Ain: Matrix, bin: number[]): number[] {
  const n = bin.length;
  let w = 0;
  let scale = 0;
  for (let i = 0; i < n; i++) {
    scale = Math.max(scale, Math.abs(Ain[i][i]));
    const row = Ain[i];
    for (let j = n - 1; j > i + w; j--) if (row[j] !== 0) { w = j - i; break; }
  }
  const tol = Math.max(scale, 1) * 1e-11;
  const A = Ain.map((r) => r.slice());
  const b = bin.slice();
  for (let k = 0; k < n; k++) {
    const Akk = A[k][k];
    if (!(Akk > tol)) throw new SingularMatrixError(k);
    const iEnd = Math.min(n - 1, k + w);
    const Ak = A[k];
    for (let i = k + 1; i <= iEnd; i++) {
      const f = A[i][k] / Akk;
      if (f === 0) continue;
      const Ai = A[i];
      for (let j = k; j <= iEnd; j++) Ai[j] -= f * Ak[j];
      b[i] -= f * b[k];
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i];
    const jEnd = Math.min(n - 1, i + w);
    for (let j = i + 1; j <= jEnd; j++) s -= A[i][j] * x[j];
    x[i] = s / A[i][i];
  }
  return x;
}
