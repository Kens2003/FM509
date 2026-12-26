/** Options de ligne de commande : --nom=valeur ou --nom. */
export const options = (l = process.argv.slice(2)) =>
  Object.fromEntries(
    l.map((x) => {
      const m = /^--([a-z-]+)(?:=(.*))?$/.exec(x);
      if (!m) throw new Error(`Option inconnue : ${x}`);
      return [m[1], m[2] ?? true];
    }),
  );
