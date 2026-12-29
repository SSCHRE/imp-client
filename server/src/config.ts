function seconds(name: string, fallback: number) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value * 1000 : fallback * 1000;
}

export const config = {
  hintMs: seconds('HINT_SECONDS', 30),
  voteMs: seconds('VOTE_SECONDS', 60),
  guessMs: seconds('GUESS_SECONDS', 25),
  graceMs: seconds('OFFLINE_GRACE_SECONDS', 30),
  hostGraceMs: seconds('HOST_GRACE_SECONDS', 300),
};
