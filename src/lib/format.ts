const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export const fmt = (v: number) => (v === 0 ? "Grátis" : brl.format(v));
