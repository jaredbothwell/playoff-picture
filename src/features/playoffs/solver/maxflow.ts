export class FlowNetwork {
  private readonly head: Int32Array;
  private readonly to: number[] = [];
  private readonly next: number[] = [];
  private readonly cap: number[] = [];
  private readonly original: number[] = [];
  private readonly level: Int32Array;
  private readonly iter: Int32Array;

  constructor(nodes: number) {
    this.head = new Int32Array(nodes).fill(-1);
    this.level = new Int32Array(nodes);
    this.iter = new Int32Array(nodes);
  }

  addEdge(from: number, to: number, capacity: number): number {
    const id = this.to.length;
    this.push(from, to, capacity);
    this.push(to, from, 0);
    return id;
  }

  flowOn(edge: number): number {
    return this.original[edge] - this.cap[edge];
  }

  maxFlow(source: number, sink: number): number {
    let total = 0;
    while (this.bfs(source, sink)) {
      this.iter.set(this.head);
      let pushed = this.dfs(source, sink, Infinity);
      while (pushed > 0) {
        total += pushed;
        pushed = this.dfs(source, sink, Infinity);
      }
    }
    return total;
  }

  private push(from: number, to: number, capacity: number): void {
    this.to.push(to);
    this.cap.push(capacity);
    this.original.push(capacity);
    this.next.push(this.head[from]);
    this.head[from] = this.to.length - 1;
  }

  private bfs(source: number, sink: number): boolean {
    this.level.fill(-1);
    this.level[source] = 0;
    const queue = [source];
    for (let qi = 0; qi < queue.length; qi++) {
      const v = queue[qi];
      for (let e = this.head[v]; e !== -1; e = this.next[e]) {
        const w = this.to[e];
        if (this.cap[e] > 0 && this.level[w] < 0) {
          this.level[w] = this.level[v] + 1;
          queue.push(w);
        }
      }
    }
    return this.level[sink] >= 0;
  }

  private dfs(v: number, sink: number, limit: number): number {
    if (v === sink) return limit;
    for (; this.iter[v] !== -1; this.iter[v] = this.next[this.iter[v]]) {
      const e = this.iter[v];
      const w = this.to[e];
      if (this.cap[e] > 0 && this.level[w] === this.level[v] + 1) {
        const d = this.dfs(w, sink, Math.min(limit, this.cap[e]));
        if (d > 0) {
          this.cap[e] -= d;
          this.cap[e ^ 1] += d;
          return d;
        }
      }
    }
    return 0;
  }
}
