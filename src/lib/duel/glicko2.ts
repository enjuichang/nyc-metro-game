/**
 * Glicko-2 rating update (Glickman, "Example of the Glicko-2 system", 2013). Ratings are on the Glicko
 * scale (1500 / 350); conversion to the internal scale happens here. Doc 09 §5.
 */
export type Rating = { rating: number; rd: number; vol: number };
export const DEFAULT_RATING: Rating = { rating: 1500, rd: 350, vol: 0.06 };
const SCALE = 173.7178;
const TAU = 0.5;

const g = (phi: number) => 1 / Math.sqrt(1 + (3 * phi * phi) / (Math.PI * Math.PI));
const E = (mu: number, muj: number, phij: number) => 1 / (1 + Math.exp(-g(phij) * (mu - muj)));

/** Update one player's rating after a period with these games (score 1 win, 0.5 tie, 0 loss). */
export function updateRating(p: Rating, games: { opp: Rating; score: number }[]): Rating {
  const mu = (p.rating - 1500) / SCALE;
  const phi = p.rd / SCALE;
  if (games.length === 0) {
    const phiStar = Math.sqrt(phi * phi + p.vol * p.vol);
    return { ...p, rd: Math.min(350, phiStar * SCALE) };
  }
  const opps = games.map((x) => ({ mu: (x.opp.rating - 1500) / SCALE, phi: x.opp.rd / SCALE, s: x.score }));
  const v = 1 / opps.reduce((acc, o) => acc + g(o.phi) ** 2 * E(mu, o.mu, o.phi) * (1 - E(mu, o.mu, o.phi)), 0);
  const deltaSum = opps.reduce((acc, o) => acc + g(o.phi) * (o.s - E(mu, o.mu, o.phi)), 0);
  const delta = v * deltaSum;

  // New volatility via the Illinois algorithm (step 5 of the paper).
  const a = Math.log(p.vol * p.vol);
  const f = (x: number) => {
    const ex = Math.exp(x);
    return (ex * (delta * delta - phi * phi - v - ex)) / (2 * (phi * phi + v + ex) ** 2) - (x - a) / (TAU * TAU);
  };
  let A = a;
  let B: number;
  if (delta * delta > phi * phi + v) B = Math.log(delta * delta - phi * phi - v);
  else {
    let k = 1;
    while (f(a - k * TAU) < 0) k++;
    B = a - k * TAU;
  }
  let fA = f(A), fB = f(B);
  for (let i = 0; i < 100 && Math.abs(B - A) > 1e-6; i++) {
    const C = A + ((A - B) * fA) / (fB - fA);
    const fC = f(C);
    if (fC * fB <= 0) { A = B; fA = fB; } else fA /= 2;
    B = C; fB = fC;
  }
  const vol = Math.exp(A / 2);
  const phiStar = Math.sqrt(phi * phi + vol * vol);
  const phiNew = 1 / Math.sqrt(1 / (phiStar * phiStar) + 1 / v);
  const muNew = mu + phiNew * phiNew * deltaSum;
  return { rating: muNew * SCALE + 1500, rd: phiNew * SCALE, vol };
}
