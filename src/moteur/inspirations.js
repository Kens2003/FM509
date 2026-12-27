/**
 * Éclairs : de temps en temps, un joueur voit ce que personne n'attendait. Le moteur lui rend l'idée tentante et lui
 * prête un geste plus sûr pendant quelques secondes ; l'adversaire, le gardien et le ballon restent les mêmes, donc
 * l'éclair peut très bien finir dans les tribunes. Rien n'est décidé d'avance et personne n'est désigné par son nom.
 */
import { CONFIG as C } from './config.js';
import { clamp } from './outils.js';

export const Inspirations = (Base) =>
  class extends Base {
    /** Une idée germe. Le talent aide, la confiance du soir et le besoin de marquer aussi ; tout le monde y a droit. */
    songer(p) {
      const I = C.inspiration;
      if (p.idee || this.t < (p.prochaine ?? 0)) return;
      const talent = Math.max(0, Math.max(p.tec, p.dri, p.vis) - 14),
        /* celui qui allie vitesse et dribble au plus haut niveau fait exploser une aile à lui seul */
        explosif = clamp((p.vit + p.dri) / 2 - 18, 0, 2),
        retard = this.score[1 - p.team] - this.score[p.team],
        moment =
          (retard === 1 ? 1.35 : retard === 0 && this.minute() > 70 ? 1.25 : 1) *
          (1 + 0.25 * Math.min(2, p.s.key + p.s.goal * 2)) *
          (0.5 + 0.5 * p.st);
      if (this.R() < (I.base + I.talent * talent + I.explosif * explosif) * moment * (2 - p.forme))
        p.idee = this.t + I.attente;
    }
    /** Il vient de recevoir le ballon : si l'endroit s'y prête, l'idée devient un geste. */
    eclore(p) {
      if (!p.idee) return;
      if (this.t > p.idee) p.idee = 0;
      else if (this.fx(p.team, p.x) > 48 && !this.rs) {
        p.idee = 0;
        p.prochaine = this.t + 240;
        p.eclair = this.t + C.inspiration.duree;
        p.flair = Math.max(p.flair, p.eclair);
        this.noterGeste(p, 'eclair');
        this.ev('eclair', p.name, p.team);
      }
    }
    eclaire(p) {
      return this.t < p.eclair;
    }
    /** Dos au but, ballon en l'air, seul ou presque : le retourné plutôt que la remise. */
    retourne(p, solo) {
      const envie = clamp((p.q.volee + p.q.detente - 27) * 0.035, 0, 0.3) + (this.eclaire(p) ? 0.35 : 0);
      return this.R() < envie * (solo ? 1 : 0.5);
    }
  };
